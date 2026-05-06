  import admin from 'firebase-admin'
  import { getRoutingConfig } from './configService'
  import { submitSensitive } from './ccApiService'
  import { ResponsePayload, ChainRef } from '../models/Response'
  import { Questionnaire, FieldDef } from '../models/Forms'
  import { drainOutbox, enqueueOutbox } from './chainOutbox'

  const MAX_IMMEDIATE_RETRIES = 2

  export async function submitResponse(
    payload: {
      questionnaireId: string
      userId: string
      encryptedSensitive?: string
      nonSensitiveResponses: Record<string, any>
    }
  ): Promise<{ id: string; chainRefs: Array<{ secretName: string; txId: string; timestamp: string }> }> {

    await drainOutbox({ limit: 2 })

    const useBackendRouting = await getRoutingConfig()
    if (!useBackendRouting) throw new Error('Backend routing disabled')

    // 1) Gera timestamp e monta o responseId no padrão "<questionnaireId>_<timestamp>"
    const createdAt = admin.firestore.Timestamp.now()
    const responseId = `${payload.questionnaireId}_${createdAt.seconds}`

    // 2) Prepara dados iniciais
    const responseData = {
      questionnaireId: payload.questionnaireId,
      userId: payload.userId,
      responses: payload.nonSensitiveResponses,
      createdAt,
      onChain: false,
      chainRefs: [] as Array<{ secretName: string; txId: string; timestamp: string }>,
    }

    // 3) Cria o documento no Firestore usando o responseId gerado
    const docRef = admin.firestore().collection('responses_test').doc(responseId)
    console.log('DEBUG writing initial to Firestore:', responseId, responseData)
    await docRef.set(responseData)

    // 4) Se houver blob sensível, envia para a blockchain usando o mesmo responseId
    const chainRefs: Array<{ secretName: string; txId: string; timestamp: string }> = []
    if (payload.encryptedSensitive) {
      const ts = new Date().toISOString()
      const secretName = `${payload.userId}_${payload.questionnaireId}_sensitive_${responseId}`
      const secretPayload = {
        userId: payload.userId,
        questionnaireId: payload.questionnaireId,
        encryptedData: payload.encryptedSensitive,
        timestamp: ts,
      }
      try {
        let lastErr;
        for (let i = 0; i < MAX_IMMEDIATE_RETRIES; i++) {
          await new Promise(r => setTimeout(r, 500 * Math.pow(2, i))) // 500ms, 1s
          try {
            const txId = await submitSensitive(secretName, secretPayload)
            chainRefs.push({ secretName, txId, timestamp: ts })
            await docRef.update({ onChain: true, chainRefs })
            lastErr = null
            break
          } catch (e:any) {
            lastErr = e
          }
        }

        if (lastErr) {
          console.warn('WARN submitSensitive failed after immediate retries, enqueueing outbox:', lastErr?.message ?? lastErr)
          await enqueueOutbox({ responseId, secretName, secretPayload })
        }
      
    }catch (err: any) {
        console.warn('WARN submitSensitive failed, enqueueing outbox:', err?.message ?? err)
        // Enfileira para retry futuro:
        await enqueueOutbox({ responseId, secretName, secretPayload })
        // Mantém onChain=false; a próxima request (ou várias) tentará reenviar via drainOutbox
      }
  }

    // 6) Retorna o responseId (que também foi usado como chave no Firestore e na blockchain)
    return { id: responseId, chainRefs }
  }

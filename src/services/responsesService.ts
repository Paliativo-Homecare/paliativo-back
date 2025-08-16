import admin from 'firebase-admin'
import { getRoutingConfig } from './configService'
import { submitSensitive } from './ccApiService'
import { ResponsePayload, ChainRef } from '../models/Response'
import { Questionnaire, FieldDef } from '../models/Forms'

export async function submitResponse(
  payload: {
    questionnaireId: string
    userId: string
    encryptedSensitive?: string
    nonSensitiveResponses: Record<string, any>
  }
): Promise<{ id: string; chainRefs: Array<{ secretName: string; txId: string; timestamp: string }> }> {
  console.log('DEBUG submitResponse start', payload)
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
  const docRef = admin.firestore().collection('responses').doc(responseId)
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
    console.log('DEBUG submitting encrypted blob to blockchain:', secretName, secretPayload)
    const txId = await submitSensitive(secretName, secretPayload)
    chainRefs.push({ secretName, txId, timestamp: ts })

    // 5) Atualiza o mesmo documento no Firestore com onChain e chainRefs
    await docRef.update({ onChain: true, chainRefs })
    console.log('DEBUG updated Firestore with chainRefs')
  }

  // 6) Retorna o responseId (que também foi usado como chave no Firestore e na blockchain)
  return { id: responseId, chainRefs }
}

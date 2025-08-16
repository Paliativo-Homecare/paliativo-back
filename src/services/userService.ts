import admin from 'firebase-admin'
import { getResponsesByUser } from './ccApiService'
import { log } from 'console'

export interface UserQuestionnaire {
  questionnaireId: string
  nonSensitiveResponses: Record<string, any>
  createdAt: string      
  sensitiveResponses: Array<{
    encryptedPayload: string
    timestamp: string
  }>
  responseId: string
}

export async function getUserQuestionnaires(userId: string): Promise<UserQuestionnaire[]> {
  const snap = await admin.firestore()
    .collection('responses')
    .where('userId','==', userId)
    .get()

   const results = await Promise.all(
    snap.docs.map(async (doc) => {
      const data = doc.data()
      const { questionnaireId, responses: nonSensitiveResponses, onChain } = data

      // 2) extrai e formata o createdAt
      const createdAt = (data.createdAt as admin.firestore.Timestamp)
        .toDate()
        .toISOString()

      // 3) busca da blockchain, se necessário
      let sensitiveResponses: UserQuestionnaire['sensitiveResponses'] = []
      if (onChain) {
        const assets = await getResponsesByUser(userId, questionnaireId)
        sensitiveResponses = assets.map((a: any) => ({
          encryptedPayload: a.encryptedPayload,
          timestamp: a.timestamp,
        }))
      }

      return {
        questionnaireId,
        responseId: doc.id,
        createdAt,                   // ← incluído aqui
        nonSensitiveResponses,
        sensitiveResponses,
      }
    })
  )

  // 4) ordena do mais recente para o mais antigo
  results.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  return results
}

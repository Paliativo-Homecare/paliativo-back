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

export type SensitiveResponse = {
  encryptedPayload: string
  timestamp: string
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
  console.log("oie", results)
  return results
}

export async function getUserQuestionnaireById(
  userId: string,
  questionnaireId: string
): Promise<UserQuestionnaire | null> {
  const db = admin.firestore()
  const INCLUDE_SENSITIVE = true // mude para false se não quiser chamar a Fabric para este endpoint

  // 1) Tenta a query “ideal” (requer índice composto: userId + questionnaireId + createdAt desc)
  let snap
  try {
    snap = await db
      .collection('responses')
      .where('userId', '==', userId)
      .where('questionnaireId', '==', questionnaireId)
      .orderBy('createdAt', 'desc')
      .limit(1)
      .get()
  } catch (e) {
    // 2) Fallback sem orderBy(createdAt) caso índice não exista
    snap = await db
      .collection('responses')
      .where('userId', '==', userId)
      .where('questionnaireId', '==', questionnaireId)
      .limit(1)
      .get()
  }

  if (snap.empty) return null

  const doc = snap.docs[0]
  const data = doc.data() as any

  const nonSensitiveResponses: Record<string, any> = data?.responses ?? {}

  // Normaliza createdAt -> ISO
  const createdAtISO =
    data?.createdAt?.toDate?.()?.toISOString?.() ??
    (typeof data?.createdAt === 'string'
      ? data.createdAt
      : new Date().toISOString())

  let sensitiveResponses: SensitiveResponse[] = []

  if (INCLUDE_SENSITIVE && data?.onChain) {
    try {
      // mesma assinatura que você usa no mobile, mas versão backend
      const assets = await getResponsesByUser(userId, questionnaireId)
      sensitiveResponses = (assets || []).map((a: any) => ({
        encryptedPayload: a.encryptedPayload,
        timestamp: a.timestamp,
      }))
    } catch (err) {
      // não falha o endpoint por causa da Fabric; degrade com vazio
      sensitiveResponses = []
    }
  }

  const out: UserQuestionnaire = {
    questionnaireId: String(data?.questionnaireId || questionnaireId),
    responseId: doc.id,
    createdAt: createdAtISO,
    nonSensitiveResponses,
    sensitiveResponses,
  }

  return out
}

export async function getUserLatestQuestionnaire(userId: string) {
  const db = admin.firestore()
  // tenta ordenar por createdAt desc; se não houver índice, cai no fallback
  let snap
  try {
    snap = await db
      .collection('responses')
      .orderBy('createdAt', 'desc')
      .limit(1)
      .get();
  } catch {
    // fallback sem orderBy
    snap = await db.collection('responses')
      .where('userId', '==', userId)
      .limit(1)
      .get()
  }
  console.log("snap", snap)
  if (snap.empty) return null
  const doc = snap.docs[0]
  const data: any = doc.data()
  console.log("data", data)
  const createdAtISO =
    data?.createdAt?.toDate?.()?.toISOString?.() ??
    (typeof data?.createdAt === 'string' ? data.createdAt : new Date().toISOString())

  let sensitiveResponses: Array<{ encryptedPayload: string; timestamp: string }> = []
  if (data?.onChain) {
    try {
      const qid = String(data?.questionnaireId ?? doc.id);
      const assets = await getResponsesByUser(userId, qid);
      // ✅ garanta o formato exato: [{ encryptedPayload, timestamp }]
      sensitiveResponses = (Array.isArray(assets) ? assets : [])
        .map((a: any) => ({
          encryptedPayload: String(a.encryptedPayload ?? a.payload ?? ""),
          timestamp: String(a.timestamp ?? a.ts ?? "")
        }))
        .filter(it => it.encryptedPayload.length > 0);
    } catch {
      sensitiveResponses = [];
    }
  } else {
    // ✅ mesmo quando não onChain, devolva o campo (vazio) para ser consistente
    sensitiveResponses = [];
  }
  console.log("sensitive", sensitiveResponses)
  return {
    responseId: doc.id,
    questionnaireId: String(data?.questionnaireId ?? doc.id),
    createdAt: createdAtISO,
    nonSensitiveResponses: data?.responses ?? {},
    sensitiveResponses,
  }
}
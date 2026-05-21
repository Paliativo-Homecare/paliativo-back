// src/services/dashboardService.ts
import admin from "firebase-admin";
import { getResponsesByUser } from "./ccApiService"; // ajuste o path se necessário
import { log } from "console";

type SensitiveResp = { encryptedPayload: string; timestamp: string };

export type UserQuestionnaire = {
  questionnaireId: string;
  responseId: string;
  createdAt: string; // ISO
  nonSensitiveResponses: Record<string, any>;
  sensitiveResponses: SensitiveResp[];
};

export type QuestionnaireResponseDTO = UserQuestionnaire & {
  userId: string;
};

export async function getDashboardUserQuestionnaires(userId: string): Promise<UserQuestionnaire[]> {
  console.log("entrou aqui")
  const snap = await admin
    .firestore()
    .collection("responses")
    .where("userId", "==", userId)
    .get();

  const results = await Promise.all(
    snap.docs.map(async (doc) => {
      const data = doc.data();
      const { questionnaireId, responses: nonSensitiveResponses, onChain } = data;

      const createdAt = (
        data.createdAt as admin.firestore.Timestamp
      ).toDate().toISOString();

      let sensitiveResponses: SensitiveResp[] = [];
      if (onChain) {
        const assets = await getResponsesByUser(userId, questionnaireId);
        sensitiveResponses = assets.map((a: any) => ({
          encryptedPayload: a.encryptedPayload,
          timestamp: a.timestamp,
        }));
      }

      return {
        questionnaireId,
        responseId: doc.id,
        createdAt,
        nonSensitiveResponses,
        sensitiveResponses,
      };
    })
  );

  results.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return results;
}

type GetByQuestionnaireParams = {
  questionnaireBaseId: string;  // ex.: "TEST-QST-SINT-001"
  userId?: string;              // opcional
  startDate?: string;           // YYYY-MM-DD
  endDate?: string;             // YYYY-MM-DD
  limit?: number;
};

/**
 * Busca respostas por questionário base (prefixo), agrega dados sensíveis (on-chain)
 * e retorna para o front descriptografar.
 *
 * Para evitar índices compostos:
 *  - filtro principal é "prefixo" via orderBy('questionnaireId') + startAt/endAt
 *  - userId/data são filtrados em memória.
 */
export async function getDashboardQuestionnaireResponses(
  params: GetByQuestionnaireParams
): Promise<QuestionnaireResponseDTO[]> {
  const { questionnaireBaseId, userId, startDate, endDate, limit } = params;
  const firestore = admin.firestore();
  const col = firestore.collection("responses");

  // range por prefixo "<baseId>_"
  const prefix = `${questionnaireBaseId}_`;
  const q = col.orderBy("questionnaireId").startAt(prefix).endAt(prefix + "\uf8ff");

  const snap = await q.get();
  let rows = snap.docs.map((doc) => {
    const data = doc.data();
    const created =
      (data.createdAt as admin.firestore.Timestamp | undefined)?.toDate?.() ??
      (data.createdAt ? new Date(String(data.createdAt)) : undefined);

    return {
      docId: doc.id,
      questionnaireId: String(data.questionnaireId || doc.id),
      userId: String(data.userId || ""),
      createdAtDate: created,
      createdAtISO: created ? created.toISOString() : new Date(0).toISOString(),
      responses: (data.responses as Record<string, any>) || {},
      onChain: Boolean(data.onChain),
    };
  });

  // filtros em memória
  if (userId) {
    rows = rows.filter((r) => r.userId === userId);
  }
  if (startDate || endDate) {
    const min = startDate ? new Date(startDate).getTime() : -Infinity;
    const max = endDate ? new Date(endDate + "T23:59:59").getTime() : Infinity;
    rows = rows.filter((r) => {
      const t = r.createdAtDate ? r.createdAtDate.getTime() : 0;
      return t >= min && t <= max;
    });
  }

  // ordena (mais recente primeiro)
  rows.sort((a, b) => {
    const ta = a.createdAtDate ? a.createdAtDate.getTime() : 0;
    const tb = b.createdAtDate ? b.createdAtDate.getTime() : 0;
    return tb - ta;
  });

  if (limit && Number.isFinite(limit) && limit > 0) {
    rows = rows.slice(0, limit);
  }
  // agrega sensíveis via Hyperledger (se onChain)
  const results: QuestionnaireResponseDTO[] = await Promise.all(
    rows.map(async (r) => {
      let sensitiveResponses: SensitiveResp[] = [];
      // if (r.onChain) {
      //   const assets = await getResponsesByUser(r.userId, r.questionnaireId);
      //   sensitiveResponses = assets.map((a: any) => ({
      //     encryptedPayload: a.encryptedPayload,
      //     timestamp: a.timestamp,
      //   }));
      // }

      return {
        questionnaireId: r.questionnaireId,
        responseId: r.docId,
        userId: r.userId,
        createdAt: r.createdAtISO,
        nonSensitiveResponses: r.responses,
        sensitiveResponses,
      };
    })
  );
  return results;
}

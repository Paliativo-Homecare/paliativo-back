// src/routes/dashboards.ts
import { Router, Request, Response, NextFunction } from "express";
import {
  getDashboardUserQuestionnaires,
  getDashboardQuestionnaireResponses,
} from "../services/dashboardService";

const router = Router();


/**
 * GET /dashboards/questionnaires/:baseId/responses
 * Query params:
 *   - userId?: string ("all" ou um uid)
 *   - startDate?: YYYY-MM-DD
 *   - endDate?: YYYY-MM-DD
 *   - limit?: number
 *
 * Retorna respostas de um questionário base (prefixo), agregando sensíveis (on-chain)
 */
router.get(
  "/questionnaires/:baseId/responses",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { baseId } = req.params;
      const { userId, startDate, endDate, limit } = req.query;

      const list = await getDashboardQuestionnaireResponses({
        questionnaireBaseId: String(baseId),
        userId: userId && userId !== "all" ? String(userId) : undefined,
        startDate: startDate ? String(startDate) : undefined,
        endDate: endDate ? String(endDate) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      return res.json(list);
    } catch (err) {
      next(err);
    }
  }
);


/**
 * GET /dashboards/users/:userId/questionnaires
 * Retorna as respostas de um usuário, agregando sensíveis (on-chain)
 * Igual ao seu endpoint atual, só que namespaced sob /dashboards
 */
router.get(
  "/users/:userId/questionnaires",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId } = req.params;
      const list = await getDashboardUserQuestionnaires(userId);
      return res.json(list);
    } catch (err) {
      next(err);
    }
  }
);


export default router;

import { Router, Request, Response, NextFunction } from 'express'
import { getUserQuestionnaires } from '../services/userService'

const router = Router()

/**
 * @swagger
 * tags:
 *   - name: Users
 *     description: Operações de usuário
 *
 * components:
 *   schemas:
 *     SensitiveResponse:
 *       type: object
 *       required:
 *         - encryptedPayload
 *         - timestamp
 *       properties:
 *         encryptedPayload:
 *           type: string
 *           description: Blob Base64 com dados sensíveis encriptados
 *         timestamp:
 *           type: string
 *           format: date-time
 *           description: Timestamp de gravação na blockchain
 *
 *     UserQuestionnaire:
 *       type: object
 *       required:
 *         - questionnaireId
 *         - responseId
 *         - createdAt
 *         - nonSensitiveResponses
 *         - sensitiveResponses
 *       properties:
 *         questionnaireId:
 *           type: string
 *           description: ID do questionário respondido
 *         responseId:
 *           type: string
 *           description: ID do documento de resposta no Firestore
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Timestamp de criação no Firestore
 *         nonSensitiveResponses:
 *           type: object
 *           additionalProperties:
 *             type: integer
 *           description: Respostas não sensíveis armazenadas no Firestore
 *         sensitiveResponses:
 *           type: array
 *           description: Respostas sensíveis recuperadas da blockchain
 *           items:
 *             $ref: '#/components/schemas/SensitiveResponse'
 *
 * /users/{userId}/questionnaires:
 *   get:
 *     tags: [Users]
 *     summary: Lista todos os questionários respondidos por um usuário
 *     description: Retorna questionários com timestamps de criação, respostas não-sensíveis e, se houver, respostas sensíveis da blockchain.
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID do usuário
 *     responses:
 *       '200':
 *         description: Array de UserQuestionnaire
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/UserQuestionnaire'
 *       '500':
 *         description: Erro interno
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/:userId/questionnaires',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId } = req.params
      const list = await getUserQuestionnaires(userId)
      return res.json(list)
    } catch (err) {
      next(err)
    }
  }
)

export default router

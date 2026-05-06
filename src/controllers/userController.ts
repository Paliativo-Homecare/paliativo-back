import { Router, Request, Response, NextFunction } from 'express'
import { getUserQuestionnaires, getUserQuestionnaireById, getUserLatestQuestionnaire } from '../services/userService'
import { log } from 'console'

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
 *
 * /users/{userId}/questionnaires/{questionnaireId}:
 *   get:
 *     tags: [Users]
 *     summary: Obtém um único questionário pelo questionnaireId
 *     description: Retorna exatamente um questionário do usuário informado. Envia cabeçalhos anti-cache e aceita um parâmetro `cb` para cache-busting.
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID do usuário
 *       - in: path
 *         name: questionnaireId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID do questionário (questionnaireId)
 *       - in: query
 *         name: cb
 *         required: false
 *         schema:
 *           type: string
 *         description: Token de cache-busting (qualquer string aleatória)
 *     responses:
 *       '200':
 *         description: Um UserQuestionnaire
 *         headers:
 *           Cache-Control:
 *             schema:
 *               type: string
 *             description: Cabeçalhos anti-cache aplicados
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserQuestionnaire'
 *       '404':
 *         description: Questionário não encontrado
 *       '500':
 *         description: Erro interno
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */


/**
 * @swagger
 * /users/{userId}/questionnaires/one:
 *   get:
 *     tags: [Users]
 *     summary: Retorna um único questionário do usuário (o mais recente)
 *     description: Retorna exatamente 1 questionário do usuário. Aplica cabeçalhos anti-cache e aceita ?cb para cache-busting.
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: cb
 *         required: false
 *         schema: { type: string }
 *         description: Token aleatório para cache-busting
 *     responses:
 *       '200':
 *         description: Um UserQuestionnaire
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserQuestionnaire'
 *       '404':
 *         description: Não encontrado
 *       '500':
 *         description: Erro interno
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


router.get(
  '/:userId/questionnaires/one',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId } = req.params
      // anti-cache
      res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate')
      res.setHeader('Pragma', 'no-cache')
      console.log("ok?")
      const item = await getUserLatestQuestionnaire(userId)
      if (!item) return res.status(404).json({ error: 'not_found' })
      return res.json(item)
    } catch (err) {
      next(err)
    }
  }
)



// novo endpoint: GET /users/:userId/questionnaires/:questionnaireId
router.get(
  '/:userId/questionnaires/:questionnaireId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId, questionnaireId } = req.params
      // opcional: forçar no-store em todos os proxies
      res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate')
      res.setHeader('Pragma', 'no-cache')

      const item = await getUserQuestionnaireById(userId, questionnaireId)

      if (!item) {
        return res.status(404).json({ error: 'not_found' })
      }
      return res.json(item)
    } catch (err) {
      next(err)
    }
  }
)



export default router


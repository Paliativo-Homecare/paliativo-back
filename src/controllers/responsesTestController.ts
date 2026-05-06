import { Router, Request, Response, NextFunction } from 'express'
import { submitResponse } from '../services/responsesTestService'
import { getRoutingConfig } from '../services/configService'
import { log } from 'console'

const router = Router()

/**
 * @swagger
 * tags:
 *   - name: Responses
 *     description: Submissão de respostas de questionários
 *
 * components:
 *   schemas:
 *     ResponseItem:
 *       type: object
 *       properties:
 *         fieldTag:
 *           type: string
 *         value:
 *           type: object
 *         sensitive:
 *           type: boolean
 *     SubmitResponse:
 *       type: object
 *       required: [questionnaireId, userId, responses]
 *       properties:
 *         questionnaireId:
 *           type: string
 *         userId:
 *           type: string
 *         responses:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/ResponseItem'
 */

/**
 * @swagger
 * /responses:
 *   post:
 *     tags: [Responses]
 *     summary: Submete respostas de um questionário
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SubmitResponse'
 *     responses:
 *       201:
 *         description: Respostas registradas com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 chainRefs:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       fieldTag:
 *                         type: string
 *                       secretName:
 *                         type: string
 *                       txId:
 *                         type: string
 *       403:
 *         description: Roteamento backend desabilitado
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const useBackendRouting = await getRoutingConfig()
    if (!useBackendRouting) return res.status(403).json({ error: 'Backend routing disabled' })
    const {
      questionnaireId,
      userId,
      encryptedSensitive,
      nonSensitiveResponses
    } = req.body
    const result = await submitResponse({
      questionnaireId,
      userId,
      encryptedSensitive,
      nonSensitiveResponses
    })
    res.status(201).json(result)
  } catch (err) {
    next(err)
  }
})

export default router
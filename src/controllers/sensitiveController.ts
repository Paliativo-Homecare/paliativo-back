import { Router, Request, Response, NextFunction } from 'express'

const router = Router()

/**
 * @swagger
 * tags:
 *   - name: Sensitive
 *     description: Consulta de dados sensíveis armazenados na blockchain via cc-tools
 *
 * components:
 *   schemas:
 *     SensitiveResponse:
 *       type: object
 *       properties:
 *         secretName:
 *           type: string
 *         userId:
 *           type: string
 *         questionnaireId:
 *           type: string
 *         fieldTag:
 *           type: string
 *         responses:
 *           type: object
 *         timestamp:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /sensitive:
 *   get:
 *     tags: [Sensitive]
 *     summary: Lista todos os registros sensíveis
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filtra pelo ID do usuário
 *       - in: query
 *         name: questionnaireId
 *         schema:
 *           type: string
 *         description: Filtra pelo ID do questionário
 *     responses:
 *       200:
 *         description: Array de registros sensíveis
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/SensitiveResponse'
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  // try {
  //   const all = await getSensitiveResponses()
  //   const parsed = all.map((item: any) => {
  //     const payload = typeof item.secret === 'string'
  //       ? JSON.parse(item.secret)
  //       : item
  //     return { secretName: item.secretName, ...payload }
  //   })
  //   const { userId, questionnaireId } = req.query as Record<string, string>
  //   const filtered = parsed.filter(i => {
  //     return (!userId || i.userId === userId)
  //         && (!questionnaireId || i.questionnaireId === questionnaireId)
  //   })
  //   res.json(filtered)
  // } catch (err) {
  //   next(err)
  // }
})

export default router

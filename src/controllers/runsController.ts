import { Router, Request, Response, NextFunction } from 'express'
import { exportRunsToCsvStream } from '../services/runsExportService'

const router = Router()

/**
 * @swagger
 * tags:
 *   - name: Runs
 *     description: Exportação de execuções de testes
 */

/**
 * @swagger
 * /runs/export.csv:
 *   get:
 *     tags: [Runs]
 *     summary: Exporta os runs para CSV (download)
 *     parameters:
 *       - in: query
 *         name: kind
 *         schema: { type: string, enum: [write, read] }
 *         description: Filtra por tipo do run
 *       - in: query
 *         name: mode
 *         schema: { type: string, enum: [backend, direct] }
 *         description: Filtra por modo (derivado de hasBackend/endpoint)
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *         description: Ordenação por startedAt (se disponível)
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 5000 }
 *         description: Limita quantidade de runs
 *     responses:
 *       200:
 *         description: CSV
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *       401:
 *         description: Não autorizado
 *       500:
 *         description: Erro interno
 */
router.get('/export.csv',
  // (opcional) seu middleware de auth aqui, ex.: verifyFirebaseToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const kind = typeof req.query.kind === 'string' ? (req.query.kind as any) : undefined
      const mode = typeof req.query.mode === 'string' ? (req.query.mode as any) : undefined
      const order = req.query.order === 'desc' ? 'desc' : 'asc'
      const limit = req.query.limit ? Number(req.query.limit) : undefined

      const csvStream = await exportRunsToCsvStream({ kind, mode, order, limit })

      const now = new Date().toISOString().replace(/[:.]/g, '-')
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="runs_export_${now}.csv"`)

      csvStream.on('error', (err) => next(err))
      csvStream.pipe(res)
    } catch (err) {
      next(err)
    }
  }
)

export default router

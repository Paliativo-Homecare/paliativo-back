import { Router, Request, Response, NextFunction } from 'express'
import { getRoutingConfig, setRoutingConfig, toggleRoutingConfig } from '../services/configService'
import { log } from 'console'

const router = Router()

/**
 * @swagger
 * tags:
 *   - name: Config
 *     description: Configuração dinâmica de roteamento backend
 *
 * components:
 *   schemas:
 *     RoutingConfig:
 *       type: object
 *       properties:
 *         useBackendRouting:
 *           type: boolean
 */

/**
 * @swagger
 * /config/routing:
 *   get:
 *     tags: [Config]
 *     summary: Obtém o estado atual da flag de roteamento
 *     responses:
 *       200:
 *         description: Configuração de roteamento
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RoutingConfig'
 */
router.get('/routing', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const useBackendRouting = await getRoutingConfig()
    res.json({ useBackendRouting })
  } catch (err) {
    console.log("err", err)
    next(err,)
  }
})

/**
 * @swagger
 * /config/routing:
 *   put:
 *     tags: [Config]
 *     summary: Atualiza a flag de roteamento backend
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RoutingConfig'
 *     responses:
 *       204:
 *         description: Atualização realizada com sucesso
 */
router.put('/routing', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { useBackendRouting } = req.body
    await setRoutingConfig(useBackendRouting)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

/**
 * @swagger
 * /config/routing/toggle:
 *   post:
 *     tags: [Config]
 *     summary: Inverte o valor da flag de roteamento backend
 *     description: Se true torna false e vice-versa, e persiste essa mudança no banco de dados
 *     responses:
 *       200:
 *         description: Novo estado da flag de roteamento
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RoutingConfig'
 */
router.post('/routing/toggle', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const newValue = await toggleRoutingConfig()
    res.json({ useBackendRouting: newValue })
  } catch (err) {
    next(err)
  }
})

export default router

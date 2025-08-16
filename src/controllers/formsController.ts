import { Router, Request, Response, NextFunction } from 'express'
import * as formsService from '../services/formsService'

const router = Router()
/**
 * @swagger
 * tags:
 *   - name: Forms
 *     description: Operações de CRUD em questionários
 *
 * components:
 *   schemas:
 *     Questionnaire:
 *       type: object
 *       properties:
 *         formType:
 *           type: string
 *           enum: [register, questionnaire]
 *         quizName:
 *           type: string
 *         fields:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/FieldDef'
 *         questionsPerPage:
 *           type: integer
 *     FieldDef:
 *       type: object
 *       properties:
 *         variableName:
 *           type: string
 *         displayText:
 *           type: string
 *         type:
 *           type: string
 *           enum: [text, number, select, date, slider, checkbox]
 *         options:
 *           type: array
 *           items:
 *             type: string
 *         required:
 *           type: boolean
 *         isSensitive:
 *           type: boolean
 *         min:
 *           type: number
 *         max:
 *           type: number
 *         page:
 *           type: number
 */

/**
 * @swagger
 * /forms:
 *   get:
 *     tags: [Forms]
 *     summary: Lista todos os questionários
 *     responses:
 *       200:
 *         description: Retorna um array de questionários
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Questionnaire'
 */
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const forms = await formsService.getForms()
    res.json(forms)
  } catch (err) {
    next(err)
  }
})

/**
 * @swagger
 * /forms/{id}:
 *   get:
 *     tags: [Forms]
 *     summary: Retorna um questionário pelo ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Questionário encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Questionnaire'
 *       404:
 *         description: Questionário não encontrado
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const form = await formsService.getFormById(req.params.id)
    if (!form) return res.status(404).json({ error: 'Form not found' })
    res.json(form)
  } catch (err) {
    next(err)
  }
})

/**
 * @swagger
 * /forms:
 *   post:
 *     tags: [Forms]
 *     summary: Cria um novo questionário
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Questionnaire'
 *     responses:
 *       201:
 *         description: Questionário criado com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = await formsService.createForm(req.body)
    res.status(201).json({ id })
  } catch (err) {
    next(err)
  }
})

/**
 * @swagger
 * /forms/{id}:
 *   put:
 *     tags: [Forms]
 *     summary: Atualiza um questionário existente
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Questionnaire'
 *     responses:
 *       204:
 *         description: Atualização realizada com sucesso
 */
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await formsService.updateForm(req.params.id, req.body)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

/**
 * @swagger
 * /forms/{id}:
 *   delete:
 *     tags: [Forms]
 *     summary: Exclui um questionário pelo ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Exclusão realizada com sucesso
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await formsService.deleteForm(req.params.id)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

export default router

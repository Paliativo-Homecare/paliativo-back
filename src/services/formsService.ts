// src/services/formsService.ts
import admin from 'firebase-admin'
import { Questionnaire } from '../models/Forms'

function getFormsCollection() {
  return admin.firestore().collection('forms')
}

export async function createForm(data: Questionnaire): Promise<string> {
  const collection = getFormsCollection()
  const docRef = await collection.add(data)
  return docRef.id
}

export async function getForms(): Promise<(Questionnaire & { id: string })[]> {
  const collection = getFormsCollection()
  const snapshot = await collection.get()
  return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as Questionnaire) }))
}

export async function getFormById(id: string): Promise<(Questionnaire & { id: string }) | null> {
  const collection = getFormsCollection()
  const doc = await collection.doc(id).get()
  if (!doc.exists) return null
  return { id: doc.id, ...(doc.data() as Questionnaire) }
}

export async function updateForm(id: string, data: Partial<Questionnaire>): Promise<void> {
  const collection = getFormsCollection()
  await collection.doc(id).update(data)
}

export async function deleteForm(id: string): Promise<void> {
  const collection = getFormsCollection()
  await collection.doc(id).delete()
}

// src/controllers/formsController.ts
import { Router, Request, Response, NextFunction } from 'express'
import * as formsService from '../services/formsService'

const router = Router()

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const forms = await formsService.getForms()
    res.json(forms)
  } catch (err) {
    next(err)
  }
})

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const form = await formsService.getFormById(req.params.id)
    if (!form) return res.status(404).json({ error: 'Form not found' })
    res.json(form)
  } catch (err) {
    next(err)
  }
})

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = await formsService.createForm(req.body)
    res.status(201).json({ id })
  } catch (err) {
    next(err)
  }
})

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await formsService.updateForm(req.params.id, req.body)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await formsService.deleteForm(req.params.id)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

export default router

import { log } from 'console'
import { Request, Response, NextFunction } from 'express'
import admin from 'firebase-admin'

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: { message: 'Unauthorized' } })
  }
  const idToken = authHeader.split(' ')[1]
  try {
    const decoded = await admin.auth().verifyIdToken(idToken)
    ;(req as any).user = decoded
    next()
  } catch (err) {
    return res.status(401).json({ success: false, error: { message: 'Invalid or expired token' } })
  }
}

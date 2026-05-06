import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import initFirebase from './config/firebase'
import routes from './routes'
import { authMiddleware } from './middlewares/auth'
import { setupSwagger } from './config/swagger'
import { errorHandler } from './middlewares/errorHandler'

async function bootstrap() {
  await initFirebase()

  const app = express()
  app.use(cors())
  app.use(express.json())

  setupSwagger(app)
  app.use('/api', authMiddleware, routes)

  app.get('/health', (_req, res) => res.json({ status: 'ok' }))
  app.use(errorHandler)

  const port = process.env.PORT || 4001
  app.listen(port, () => console.log(`🚀 Server listening on http://localhost:${port}`))
}

bootstrap().catch(err => {
  console.error('Failed to start server:', err)
  process.exit(1)
})

import { Router } from 'express'
import formsController from '../controllers/formsController'
import responsesController from '../controllers/responsesController'
import sensitiveController from '../controllers/sensitiveController'
import configController from '../controllers/configController'
import userController from '../controllers/userController'

const router = Router()
router.use('/forms', formsController)
router.use('/responses', responsesController)
router.use('/sensitive', sensitiveController)
router.use('/config', configController)
router.use('/users', userController)
export default router

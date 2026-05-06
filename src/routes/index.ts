// routes/index.ts
import { Router } from 'express'
import formsController from '../controllers/formsController'
import responsesController from '../controllers/responsesController'
import responsesControllerTeste from '../controllers/responsesTestController'
import sensitiveController from '../controllers/sensitiveController'
import configController from '../controllers/configController'
import userController from '../controllers/userController'
import runsExport from '../controllers/runsController'
import dashboardsRouter from '../controllers/dashboards'
import { log } from 'console'

const router = Router()

console.log("router", router)

router.use('/forms', formsController)
router.use('/responses', responsesController)
router.use('/responses-teste', responsesControllerTeste)
router.use('/sensitive', sensitiveController)
router.use('/config', configController)
router.use('/users', userController)
router.use("/dashboards", dashboardsRouter);

// router.use("/runs", runsExport);
export default router

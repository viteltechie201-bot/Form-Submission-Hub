import { Router, type IRouter } from "express";
import healthRouter from "./health";
import submissionsRouter from "./submissions";
import telegramRouter from "./telegram";

const router: IRouter = Router();

router.use(healthRouter);
router.use(submissionsRouter);
router.use(telegramRouter);

export default router;

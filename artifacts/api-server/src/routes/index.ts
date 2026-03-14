import { Router, type IRouter } from "express";
import healthRouter from "./health";
import emergenciesRouter from "./emergencies";
import volunteersRouter from "./volunteers";
import tasksRouter from "./tasks";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/emergencies", emergenciesRouter);
router.use("/volunteers", volunteersRouter);
router.use("/tasks", tasksRouter);

export default router;

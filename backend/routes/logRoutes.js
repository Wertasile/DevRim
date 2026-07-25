import { logUserAction, getActivityHistory, getUserReadingHistory, getBlogStats, getPeriodStats } from "../controllers/logController.js";
import authenticateUser from "../functions/auth.js";

import express from 'express';
const router = express.Router();

// post any log
router.post('/', authenticateUser, logUserAction);
router.get('/history/:userId', authenticateUser, getUserReadingHistory);
router.get('/activity/:userId', authenticateUser, getActivityHistory);
router.get('/stats/:userId', authenticateUser, getBlogStats);
router.get('/stats/:userId/period', authenticateUser, getPeriodStats);

export default router;

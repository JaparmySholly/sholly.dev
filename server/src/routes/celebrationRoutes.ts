import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  getNewYear2027Count,
  postNewYear2027Entry,
} from '../controllers/celebrationController';

const router = Router();

const celebrationReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again shortly.' },
});

const celebrationEntryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many celebration entry requests. Please try again shortly.' },
});

router.get('/new-year-2027/count', celebrationReadLimiter, getNewYear2027Count);
router.post('/new-year-2027/enter', celebrationEntryLimiter, postNewYear2027Entry);

export default router;

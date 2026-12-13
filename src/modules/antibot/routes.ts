/**
 * @module
 * Route table for antibot: one public route — for a provider this server hosts itself, the work to
 * render its widget with. What the client renders is `antibot` on `GET /config`.
 * Bounded only by the global burst brake (`app/security.ts`): issuing a challenge is two random
 * values and one HMAC, and writes nothing. The PBKDF2 work runs only on verify, behind the
 * rate-limit budget of every route that mounts `humanChallengeGate`.
 */

import { Router } from 'express';
import { getAntibotChallenge } from './controllers/get-antibot-challenge';

/** Express router for antibot endpoints (the self-hosted challenge endpoint). */
export const router = Router();

// GET /antibot/challenge — the challenge a self-hosted provider issues (404 when the active one issues none).
router.get('/challenge', getAntibotChallenge);

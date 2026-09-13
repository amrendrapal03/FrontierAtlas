import { Hono } from 'hono';
import * as methodController from '../controllers/method.controller.js';
import { authMiddleware, requireRole } from '../middleware/auth.middleware.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';
import { auditPrivilegedAction } from '../middleware/audit.middleware.js';

const privilegedWriteRateLimit = rateLimit({
  prefix: 'catalog-method-write',
  limit: 30,
  windowSeconds: 60,
  key: (c) => `user:${c.get('userId')}`,
});
const auditMethodWrite = auditPrivilegedAction('method');

const methodRoutes = new Hono();

methodRoutes.get('/', methodController.getMethods as any);
methodRoutes.post('/seed', authMiddleware, requireRole('ADMIN'), privilegedWriteRateLimit, auditMethodWrite, methodController.seedCategories as any);
methodRoutes.get('/taxonomy', methodController.getGroupedMethods as any);
methodRoutes.get('/:slug', methodController.getMethodBySlug as any);
methodRoutes.post('/', authMiddleware, requireRole('ADMIN'), privilegedWriteRateLimit, auditMethodWrite, methodController.createMethod as any);
methodRoutes.put('/:slug', authMiddleware, requireRole('ADMIN'), privilegedWriteRateLimit, auditMethodWrite, methodController.updateMethod as any);
methodRoutes.delete('/:slug', authMiddleware, requireRole('ADMIN'), privilegedWriteRateLimit, auditMethodWrite, methodController.deleteMethod as any);

export default methodRoutes;

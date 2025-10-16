import { FastifyInstance } from 'fastify';
import * as packslipController from '../controllers/packslip.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

export async function packslipRoutes(fastify: FastifyInstance) {
  // Todas as rotas requerem autenticação
  await fastify.addHook('preHandler', authMiddleware);
  
  // CRUD de packslips
  fastify.get('/', packslipController.getPackslips);
  fastify.post('/', packslipController.generatePackslip);
  fastify.get('/:id', packslipController.getPackslipById);
  fastify.get('/:id/download', packslipController.downloadPackslip);
  fastify.post('/:id/regenerate', packslipController.regeneratePackslip);
  fastify.delete('/:id', packslipController.deletePackslip);
}

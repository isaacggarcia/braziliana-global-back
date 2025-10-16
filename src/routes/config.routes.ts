import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../middlewares/auth.middleware';
import * as configController from '../controllers/config.controller';

export async function configRoutes(fastify: FastifyInstance) {
  // Todas as rotas requerem autenticação
  await fastify.addHook('preHandler', authMiddleware);
  
  // CRUD de configurações
  fastify.get('/', configController.getConfigs);
  fastify.post('/', configController.createConfig);
  fastify.get('/:key', configController.getConfigByKey);
  fastify.put('/:key', configController.updateConfig);
  fastify.delete('/:key', configController.deleteConfig);
}

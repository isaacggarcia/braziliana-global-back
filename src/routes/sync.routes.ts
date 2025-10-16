import { FastifyInstance } from 'fastify';
import { SyncController } from '../controllers/sync.controller';

export async function syncRoutes(fastify: FastifyInstance) {
  const syncController = new SyncController();

  // Configuração de sincronização
  fastify.get('/sync/config', syncController.getConfiguration.bind(syncController));
  fastify.put('/sync/config', syncController.updateConfiguration.bind(syncController));

  // Controle de sincronização
  fastify.post('/sync/manual', syncController.runManualSync.bind(syncController));
  fastify.post('/sync/start', syncController.startAutoSync.bind(syncController));
  fastify.post('/sync/stop', syncController.stopAutoSync.bind(syncController));

  // Status e estatísticas
  fastify.get('/sync/status', syncController.getStatus.bind(syncController));
  fastify.get('/sync/stats', syncController.getLastStats.bind(syncController));
  fastify.get('/sync/health', syncController.getHealth.bind(syncController));

  // Operações especiais
  fastify.post('/sync/test', syncController.runTestSync.bind(syncController));
  fastify.post('/sync/full', syncController.runFullSync.bind(syncController));
  fastify.post('/sync/cleanup', syncController.cleanupOldData.bind(syncController));
}

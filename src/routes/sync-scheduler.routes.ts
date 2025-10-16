import { FastifyInstance } from 'fastify';
import { SyncSchedulerService } from '../services/sync-scheduler.service';

const syncSchedulerService = new SyncSchedulerService();

export default async function syncSchedulerRoutes(fastify: FastifyInstance) {
  
  // ============ SYNC SCHEDULER ROUTES ============
  
  // Obter status atual da sincronização
  fastify.get('/status', async (request, reply) => {
    try {
      const status = syncSchedulerService.getSyncStatus();
      
      reply.send({
        success: true,
        data: status
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });

  // Forçar execução manual da sincronização
  fastify.post('/force', {
    schema: {
      body: {
        type: 'object',
        properties: {},
        additionalProperties: false
      }
    }
  }, async (request, reply) => {
    try {
      // Verifica se já está executando
      if (syncSchedulerService.getSyncStatus().isRunning) {
        reply.status(400).send({
          success: false,
          error: 'Sincronização já está em execução'
        });
        return;
      }

      // Executa em background sem await
      syncSchedulerService.forceSync().catch(error => {
        console.error('Erro na sincronização em background:', error);
      });
      
      // Retorna imediatamente
      reply.send({
        success: true,
        message: 'Sincronização iniciada em segundo plano'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });

  // Obter histórico de sincronizações
  fastify.get('/history', async (request, reply) => {
    try {
      const { limit } = request.query as { limit?: string };
      const limitNum = limit ? parseInt(limit) : 20;
      
      const history = await syncSchedulerService.getSyncHistory(limitNum);
      
      reply.send({
        success: true,
        data: history
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });

  // Iniciar scheduler (para debug/admin)
  fastify.post('/start', {
    schema: {
      body: {
        type: 'object',
        properties: {},
        additionalProperties: false
      }
    }
  }, async (request, reply) => {
    try {
      // Executa em background
      setImmediate(() => {
        syncSchedulerService.startScheduler();
      });
      
      // Retorna imediatamente
      reply.send({
        success: true,
        message: 'Comando de iniciar scheduler enviado'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });

  // Parar scheduler (para debug/admin)
  fastify.post('/stop', {
    schema: {
      body: {
        type: 'object',
        properties: {},
        additionalProperties: false
      }
    }
  }, async (request, reply) => {
    try {
      // Executa em background
      setImmediate(() => {
        syncSchedulerService.stopScheduler();
      });
      
      // Retorna imediatamente
      reply.send({
        success: true,
        message: 'Comando de parar scheduler enviado'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        error: error.message
      });
    }
  });
}

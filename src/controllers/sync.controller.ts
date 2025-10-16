import { FastifyRequest, FastifyReply } from 'fastify';
import { SyncService, SyncConfiguration } from '../services/sync.service';
import { logActivity } from '../utils/logger';

export class SyncController {
  private syncService: SyncService;

  constructor() {
    this.syncService = new SyncService();
  }

  /**
   * Obter configuração de sincronização
   */
  async getConfiguration(request: FastifyRequest, reply: FastifyReply) {
    try {
      const config = await this.syncService.getSyncConfiguration();
      
      reply.send({
        success: true,
        data: config
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter configuração de sincronização',
        error: error.message
      });
    }
  }

  /**
   * Atualizar configuração de sincronização
   */
  async updateConfiguration(request: FastifyRequest, reply: FastifyReply) {
    try {
      const configUpdate = request.body as Partial<SyncConfiguration>;
      
      const updatedConfig = await this.syncService.updateSyncConfiguration(configUpdate);
      
      await logActivity({
        action: 'UPDATE_SYNC_CONFIG',
        entity: 'sync',
        description: 'Configuração de sincronização atualizada'
      });

      reply.send({
        success: true,
        data: updatedConfig,
        message: 'Configuração atualizada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao atualizar configuração',
        error: error.message
      });
    }
  }

  /**
   * Executar sincronização manual
   */
  async runManualSync(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { stores, batchSize } = request.body as {
        stores?: ('BR' | 'US' | 'REDIRECIONAMENTO')[];
        batchSize?: number;
      };

      const stats = await this.syncService.runManualSync({ stores, batchSize });

      reply.send({
        success: true,
        data: stats,
        message: `Sincronização concluída: ${stats.totalSynced} pedidos sincronizados`
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro na sincronização manual',
        error: error.message
      });
    }
  }

  /**
   * Iniciar sincronização automática
   */
  async startAutoSync(request: FastifyRequest, reply: FastifyReply) {
    try {
      await this.syncService.startAutoSync();

      reply.send({
        success: true,
        message: 'Sincronização automática iniciada'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao iniciar sincronização automática',
        error: error.message
      });
    }
  }

  /**
   * Parar sincronização automática
   */
  async stopAutoSync(request: FastifyRequest, reply: FastifyReply) {
    try {
      this.syncService.stopAutoSync();

      reply.send({
        success: true,
        message: 'Sincronização automática parada'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao parar sincronização automática',
        error: error.message
      });
    }
  }

  /**
   * Obter status da sincronização
   */
  async getStatus(request: FastifyRequest, reply: FastifyReply) {
    try {
      const config = await this.syncService.getSyncConfiguration();
      const lastStats = await this.syncService.getLastSyncStats();
      const healthStatus = await this.syncService.getHealthStatus();

      reply.send({
        success: true,
        data: {
          configuration: config,
          lastSync: lastStats,
          health: healthStatus,
          autoSyncRunning: this.syncService.isAutoSyncRunning()
        }
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter status da sincronização',
        error: error.message
      });
    }
  }

  /**
   * Obter estatísticas da última sincronização
   */
  async getLastStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const stats = await this.syncService.getLastSyncStats();

      if (!stats) {
        reply.status(404).send({
          success: false,
          message: 'Nenhuma sincronização executada ainda'
        });
        return;
      }

      reply.send({
        success: true,
        data: stats
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter estatísticas',
        error: error.message
      });
    }
  }

  /**
   * Verificar saúde da sincronização
   */
  async getHealth(request: FastifyRequest, reply: FastifyReply) {
    try {
      const health = await this.syncService.getHealthStatus();

      reply.send({
        success: true,
        data: health
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao verificar saúde da sincronização',
        error: error.message
      });
    }
  }

  /**
   * Limpar dados antigos de sincronização
   */
  async cleanupOldData(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { daysToKeep = 30 } = request.body as { daysToKeep?: number };
      
      const deletedCount = await this.syncService.cleanupOldSyncData(daysToKeep);

      reply.send({
        success: true,
        data: { deletedCount },
        message: `${deletedCount} registros antigos removidos`
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao limpar dados antigos',
        error: error.message
      });
    }
  }

  /**
   * Executar sincronização de teste (apenas uma loja, poucos registros)
   */
  async runTestSync(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { store = 'BR' } = request.body as { store?: 'BR' | 'US' | 'REDIRECIONAMENTO' };

      const stats = await this.syncService.runManualSync({
        stores: [store],
        batchSize: 5 // Apenas 5 registros para teste
      });

      reply.send({
        success: true,
        data: stats,
        message: `Teste de sincronização concluído para loja ${store}`
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro no teste de sincronização',
        error: error.message
      });
    }
  }

  /**
   * Forçar sincronização completa (todos os pedidos)
   */
  async runFullSync(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { stores, batchSize = 100 } = request.body as {
        stores?: ('BR' | 'US' | 'REDIRECIONAMENTO')[];
        batchSize?: number;
      };

      // Aviso: sincronização completa pode demorar
      reply.send({
        success: true,
        message: 'Sincronização completa iniciada. Este processo pode demorar vários minutos.',
        data: { status: 'started' }
      });

      // Executar em background
      this.syncService.runManualSync({ stores, batchSize })
        .then(async (stats) => {
          await logActivity({
            action: 'FULL_SYNC_COMPLETE',
            entity: 'sync',
            description: `Sincronização completa finalizada: ${stats.totalSynced} pedidos sincronizados`
          });
        })
        .catch(async (error) => {
          await logActivity({
            action: 'FULL_SYNC_ERROR',
            entity: 'sync',
            description: `Erro na sincronização completa: ${error.message}`
          });
        });

    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao iniciar sincronização completa',
        error: error.message
      });
    }
  }
}

import { WooCommerceService } from './woocommerce.service';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';
import cron from 'node-cron';

export interface SyncConfiguration {
  enabled: boolean;
  interval: string; // Cron expression
  batchSize: number;
  stores: ('BR' | 'US' | 'REDIRECIONAMENTO')[];
  autoProcessOrders: boolean;
  notifyOnErrors: boolean;
}

export interface SyncStats {
  totalSynced: number;
  totalSkipped: number;
  totalErrors: number;
  lastSync: Date;
  nextSync: Date;
  duration: number; // em segundos
}

export class SyncService {
  private wooCommerceService: WooCommerceService;
  private isRunning: boolean = false;
  private cronJob: any = null;

  constructor() {
    this.wooCommerceService = new WooCommerceService();
  }

  /**
   * Obter configuração de sincronização
   */
  async getSyncConfiguration(): Promise<SyncConfiguration> {
    const config = await prisma.config.findUnique({
      where: { key: 'sync_configuration' }
    });

    if (!config) {
      // Configuração padrão
      const defaultConfig: SyncConfiguration = {
        enabled: true,
        interval: '*/15 * * * *', // A cada 15 minutos
        batchSize: 50,
        stores: ['BR', 'US', 'REDIRECIONAMENTO'],
        autoProcessOrders: false,
        notifyOnErrors: true
      };

      await prisma.config.create({
        data: {
          key: 'sync_configuration',
          value: JSON.stringify(defaultConfig),
          description: 'Configuração de sincronização automática WooCommerce',
          category: 'sync'
        }
      });

      return defaultConfig;
    }

    return JSON.parse(config.value);
  }

  /**
   * Atualizar configuração de sincronização
   */
  async updateSyncConfiguration(config: Partial<SyncConfiguration>): Promise<SyncConfiguration> {
    const currentConfig = await this.getSyncConfiguration();
    const newConfig = { ...currentConfig, ...config };

    await prisma.config.upsert({
      where: { key: 'sync_configuration' },
      create: {
        key: 'sync_configuration',
        value: JSON.stringify(newConfig),
        description: 'Configuração de sincronização automática WooCommerce',
        category: 'sync'
      },
      update: {
        value: JSON.stringify(newConfig)
      }
    });

    // Reiniciar cron job se necessário
    if (this.cronJob) {
      this.stopAutoSync();
      await this.startAutoSync();
    }

    return newConfig;
  }

  /**
   * Executar sincronização manual
   */
  async runManualSync(options?: {
    stores?: ('BR' | 'US' | 'REDIRECIONAMENTO')[];
    batchSize?: number;
  }): Promise<SyncStats> {
    if (this.isRunning) {
      throw new Error('Sincronização já está em execução');
    }

    const startTime = Date.now();
    this.isRunning = true;

    try {
      const config = await this.getSyncConfiguration();
      const stores = options?.stores || config.stores;
      const batchSize = options?.batchSize || config.batchSize;

      let totalSynced = 0;
      let totalSkipped = 0;
      let totalErrors = 0;

      await logActivity({
        action: 'SYNC_START',
        entity: 'sync',
        description: `Iniciando sincronização manual para lojas: ${stores.join(', ')}`
      });

      // Sincronizar cada loja
      for (const store of stores) {
        try {
          const result = await this.wooCommerceService.syncOrdersFromStore(store, batchSize);
          totalSynced += result.syncedCount;
          totalSkipped += result.skippedCount;
          totalErrors += result.errorCount;

          // Atualizar última sincronização da loja
          await prisma.store.update({
            where: { identifier: store },
            data: { lastSync: new Date() }
          });

          await logActivity({
            action: 'SYNC_STORE_COMPLETE',
            entity: 'store',
            description: `Loja ${store}: ${result.syncedCount} sincronizados, ${result.skippedCount} ignorados, ${result.errorCount} erros`
          });

        } catch (error: any) {
          totalErrors++;
          await logActivity({
            action: 'SYNC_STORE_ERROR',
            entity: 'store',
            description: `Erro na sincronização da loja ${store}: ${error.message}`
          });
        }
      }

      const duration = Math.round((Date.now() - startTime) / 1000);
      const stats: SyncStats = {
        totalSynced,
        totalSkipped,
        totalErrors,
        lastSync: new Date(),
        nextSync: this.getNextSyncTime(),
        duration
      };

      // Salvar estatísticas
      await prisma.config.upsert({
        where: { key: 'last_sync_stats' },
        create: {
          key: 'last_sync_stats',
          value: JSON.stringify(stats),
          description: 'Estatísticas da última sincronização',
          category: 'sync'
        },
        update: {
          value: JSON.stringify(stats)
        }
      });

      await logActivity({
        action: 'SYNC_COMPLETE',
        entity: 'sync',
        description: `Sincronização concluída: ${totalSynced} pedidos sincronizados em ${duration}s`
      });

      return stats;

    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Sincronização incremental (apenas pedidos novos/modificados)
   */
  async syncAllStoresIncremental(): Promise<SyncStats> {
    const config = await this.getSyncConfiguration();
    
    // Para sincronização incremental, usar um batch menor
    const incrementalBatchSize = Math.min(config.batchSize, 25);
    
    return this.runManualSync({
      stores: config.stores,
      batchSize: incrementalBatchSize
    });
  }

  /**
   * Iniciar sincronização automática
   */
  async startAutoSync(): Promise<void> {
    const config = await this.getSyncConfiguration();

    if (!config.enabled) {
      throw new Error('Sincronização automática está desabilitada');
    }

    if (this.cronJob) {
      this.cronJob.destroy();
    }

    this.cronJob = cron.schedule(config.interval, async () => {
      try {
        await this.syncAllStoresIncremental();
      } catch (error: any) {
        await logActivity({
          action: 'AUTO_SYNC_ERROR',
          entity: 'sync',
          description: `Erro na sincronização automática: ${error.message}`
        });
      }
    }, {
      scheduled: false,
      timezone: 'America/Sao_Paulo'
    });

    this.cronJob.start();

    await logActivity({
      action: 'AUTO_SYNC_START',
      entity: 'sync',
      description: `Sincronização automática iniciada com intervalo: ${config.interval}`
    });
  }

  /**
   * Parar sincronização automática
   */
  stopAutoSync(): void {
    if (this.cronJob) {
      this.cronJob.destroy();
      this.cronJob = null;
    }
  }

  /**
   * Verificar se sincronização automática está ativa
   */
  isAutoSyncRunning(): boolean {
    return this.cronJob !== null;
  }

  /**
   * Obter próximo horário de sincronização
   */
  private getNextSyncTime(): Date {
    if (!this.cronJob) {
      return new Date();
    }

    // Calcular próxima execução baseada no cron
    const now = new Date();
    const nextExecution = new Date(now.getTime() + 15 * 60 * 1000); // Aproximação de 15 minutos
    return nextExecution;
  }

  /**
   * Obter estatísticas da última sincronização
   */
  async getLastSyncStats(): Promise<SyncStats | null> {
    const config = await prisma.config.findUnique({
      where: { key: 'last_sync_stats' }
    });

    if (!config) {
      return null;
    }

    return JSON.parse(config.value);
  }

  /**
   * Executar sincronização automática (método para cron)
   */
  async runAutomaticSync(): Promise<void> {
    try {
      await this.syncAllStoresIncremental();
    } catch (error: any) {
      await logActivity({
        action: 'AUTO_SYNC_ERROR',
        entity: 'sync',
        description: `Erro na sincronização automática: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Verificar status de saúde da sincronização
   */
  async getHealthStatus(): Promise<{
    isHealthy: boolean;
    lastSync: Date | null;
    autoSyncEnabled: boolean;
    autoSyncRunning: boolean;
    issues: string[];
  }> {
    const config = await this.getSyncConfiguration();
    const lastStats = await this.getLastSyncStats();
    const issues: string[] = [];

    // Verificar se a última sincronização foi há muito tempo
    if (lastStats) {
      const timeSinceLastSync = Date.now() - lastStats.lastSync.getTime();
      const maxInterval = 60 * 60 * 1000; // 1 hora

      if (timeSinceLastSync > maxInterval) {
        issues.push('Última sincronização foi há mais de 1 hora');
      }

      if (lastStats.totalErrors > 0) {
        issues.push(`${lastStats.totalErrors} erros na última sincronização`);
      }
    } else {
      issues.push('Nenhuma sincronização executada ainda');
    }

    // Verificar se auto sync está configurado mas não rodando
    if (config.enabled && !this.isAutoSyncRunning()) {
      issues.push('Sincronização automática está habilitada mas não está rodando');
    }

    return {
      isHealthy: issues.length === 0,
      lastSync: lastStats?.lastSync || null,
      autoSyncEnabled: config.enabled,
      autoSyncRunning: this.isAutoSyncRunning(),
      issues
    };
  }

  /**
   * Limpar dados antigos de sincronização
   */
  async cleanupOldSyncData(daysToKeep: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await prisma.activityLog.deleteMany({
      where: {
        action: {
          in: ['SYNC_START', 'SYNC_COMPLETE', 'SYNC_ERROR', 'AUTO_SYNC_ERROR']
        },
        createdAt: {
          lt: cutoffDate
        }
      }
    });

    return result.count;
  }
}

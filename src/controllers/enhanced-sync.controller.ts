import { FastifyRequest, FastifyReply } from 'fastify';
import { EnhancedSyncService } from '../services/enhanced-sync.service';

const enhancedSyncService = new EnhancedSyncService();

export const syncOrdersComplete = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const { storeIdentifier, batchSize, sinceDate } = request.body as any;
    
    if (!storeIdentifier || !['BR', 'US', 'REDIRECIONAMENTO'].includes(storeIdentifier)) {
      return reply.status(400).send({ 
        error: 'storeIdentifier é obrigatório e deve ser BR, US ou REDIRECIONAMENTO' 
      });
    }

    const result = await enhancedSyncService.syncOrdersFromStoreComplete(
      storeIdentifier,
      batchSize || 50,
      sinceDate ? new Date(sinceDate) : undefined
    );

    return reply.send({
      success: true,
      message: 'Sincronização completa realizada com sucesso',
      data: result
    });
  } catch (error: any) {
    return reply.status(500).send({
      error: 'Erro na sincronização completa',
      details: error.message
    });
  }
};

export const syncAllStoresComplete = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const { batchSize } = request.body as any;
    const stores: ('BR' | 'US' | 'REDIRECIONAMENTO')[] = ['BR', 'US', 'REDIRECIONAMENTO'];
    const results: any[] = [];

    for (const storeIdentifier of stores) {
      try {
        const result = await enhancedSyncService.syncOrdersFromStoreComplete(
          storeIdentifier,
          batchSize || 50
        );
        results.push(result);
      } catch (error: any) {
        results.push({
          store: storeIdentifier,
          syncedCount: 0,
          skippedCount: 0,
          errorCount: 1,
          errors: [error.message]
        });
      }
    }

    return reply.send({
      success: true,
      message: 'Sincronização completa de todas as lojas realizada',
      data: results
    });
  } catch (error: any) {
    return reply.status(500).send({
      error: 'Erro na sincronização completa de todas as lojas',
      details: error.message
    });
  }
};

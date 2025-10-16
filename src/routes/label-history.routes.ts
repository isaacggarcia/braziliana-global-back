import { FastifyInstance } from 'fastify';
import { labelHistoryController } from '../controllers/label-history.controller';

export async function labelHistoryRoutes(fastify: FastifyInstance) {
  // Criar entrada no histórico
  fastify.post('/', labelHistoryController.createLabelHistory.bind(labelHistoryController) as any);

  // Listar histórico com filtros
  fastify.get('/', labelHistoryController.getLabelHistory.bind(labelHistoryController) as any);

  // Obter estatísticas
  fastify.get('/stats', labelHistoryController.getLabelHistoryStats.bind(labelHistoryController) as any);

  // Exportar para CSV
  fastify.get('/export', labelHistoryController.exportLabelHistory.bind(labelHistoryController) as any);

  // Obter histórico por ID
  fastify.get('/:id', labelHistoryController.getLabelHistoryById.bind(labelHistoryController) as any);

  // Atualizar status
  fastify.put('/:id/status', labelHistoryController.updateLabelStatus.bind(labelHistoryController) as any);

  // Deletar entrada
  fastify.delete('/:id', labelHistoryController.deleteLabelHistory.bind(labelHistoryController) as any);

  // Obter por número de rastreamento
  fastify.get('/tracking/:trackingNumber', labelHistoryController.getLabelHistoryByTracking.bind(labelHistoryController) as any);

  // Obter por pedido
  fastify.get('/order/:orderId', labelHistoryController.getLabelHistoryByOrder.bind(labelHistoryController) as any);
}

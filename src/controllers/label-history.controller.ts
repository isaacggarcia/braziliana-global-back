import { FastifyRequest, FastifyReply } from 'fastify';
import { labelHistoryService } from '../services/label-history.service';

interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export class LabelHistoryController {
  /**
   * Criar entrada no histórico de etiquetas
   */
  async createLabelHistory(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const data = request.body as any;
      
      const history = await labelHistoryService.createLabelHistory({
        ...data,
        createdBy: request.user?.email
      });

      reply.code(201).send({
        success: true,
        data: history
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Listar histórico de etiquetas
   */
  async getLabelHistory(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const query = request.query as any;
      const page = parseInt(query.page) || 1;
      const limit = parseInt(query.limit) || 50;

      const filters: any = {};
      if (query.orderId) filters.orderId = parseInt(query.orderId);
      if (query.labelType) filters.labelType = query.labelType;
      if (query.carrier) filters.carrier = query.carrier;
      if (query.status) filters.status = query.status;
      if (query.trackingNumber) filters.trackingNumber = query.trackingNumber;
      if (query.createdBy) filters.createdBy = query.createdBy;
      if (query.dateFrom) filters.dateFrom = new Date(query.dateFrom);
      if (query.dateTo) filters.dateTo = new Date(query.dateTo);

      const result = await labelHistoryService.getLabelHistory(filters, page, limit);

      reply.send({
        success: true,
        data: result.data,
        pagination: result.pagination
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter histórico por ID
   */
  async getLabelHistoryById(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const history = await labelHistoryService.getLabelHistoryById(parseInt(id));

      if (!history) {
        return reply.code(404).send({
          success: false,
          message: 'Histórico de etiqueta não encontrado'
        });
      }

      reply.send({
        success: true,
        data: history
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Atualizar status de etiqueta
   */
  async updateLabelStatus(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const { status, metadata } = request.body as any;

      const history = await labelHistoryService.updateLabelStatus(
        parseInt(id),
        status,
        metadata
      );

      reply.send({
        success: true,
        data: history
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter histórico por número de rastreamento
   */
  async getLabelHistoryByTracking(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { trackingNumber } = request.params as { trackingNumber: string };
      const history = await labelHistoryService.getLabelHistoryByTracking(trackingNumber);

      if (!history) {
        return reply.code(404).send({
          success: false,
          message: 'Histórico não encontrado para este número de rastreamento'
        });
      }

      reply.send({
        success: true,
        data: history
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter histórico por pedido
   */
  async getLabelHistoryByOrder(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { orderId } = request.params as { orderId: string };
      const result = await labelHistoryService.getLabelHistoryByOrder(parseInt(orderId));

      reply.send({
        success: true,
        data: result.data,
        pagination: result.pagination
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter estatísticas do histórico
   */
  async getLabelHistoryStats(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const stats = await labelHistoryService.getLabelHistoryStats();

      reply.send({
        success: true,
        data: stats
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Deletar entrada do histórico
   */
  async deleteLabelHistory(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      await labelHistoryService.deleteLabelHistory(parseInt(id));

      reply.send({
        success: true,
        message: 'Histórico de etiqueta deletado com sucesso'
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Exportar histórico para CSV
   */
  async exportLabelHistory(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const query = request.query as any;
      
      const filters: any = {};
      if (query.orderId) filters.orderId = parseInt(query.orderId);
      if (query.labelType) filters.labelType = query.labelType;
      if (query.carrier) filters.carrier = query.carrier;
      if (query.status) filters.status = query.status;
      if (query.trackingNumber) filters.trackingNumber = query.trackingNumber;
      if (query.createdBy) filters.createdBy = query.createdBy;
      if (query.dateFrom) filters.dateFrom = new Date(query.dateFrom);
      if (query.dateTo) filters.dateTo = new Date(query.dateTo);

      const csvData = await labelHistoryService.exportLabelHistory(filters);

      // Converter para CSV
      const csvContent = [
        csvData.headers.join(','),
        ...csvData.rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', 'attachment; filename="label-history.csv"')
        .send(csvContent);
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }
}

export const labelHistoryController = new LabelHistoryController();

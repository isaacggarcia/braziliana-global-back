import { FastifyRequest, FastifyReply } from 'fastify';
import { AdvancedFiltersService, AdvancedOrderFilters } from '../services/advanced-filters.service';

export class AdvancedFiltersController {
  private filtersService: AdvancedFiltersService;

  constructor() {
    this.filtersService = new AdvancedFiltersService();
  }

  /**
   * Filtrar pedidos com critérios avançados
   */
  async filterOrders(request: FastifyRequest, reply: FastifyReply) {
    try {
      const filters = request.body as AdvancedOrderFilters;
      
      // Converter strings de data para Date objects
      if (filters.dateFrom) {
        filters.dateFrom = new Date(filters.dateFrom);
      }
      if (filters.dateTo) {
        filters.dateTo = new Date(filters.dateTo);
      }

      const result = await this.filtersService.filterOrders(filters);

      reply.send({
        success: true,
        data: result.orders,
        pagination: result.pagination
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao filtrar pedidos',
        error: error.message
      });
    }
  }

  /**
   * Obter opções de filtro disponíveis
   */
  async getFilterOptions(request: FastifyRequest, reply: FastifyReply) {
    try {
      const options = await this.filtersService.getFilterOptions();

      reply.send({
        success: true,
        data: options
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter opções de filtro',
        error: error.message
      });
    }
  }

  /**
   * Busca rápida de pedidos
   */
  async quickSearch(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { query, limit } = request.query as { query: string; limit?: string };

      if (!query || query.trim().length < 2) {
        reply.status(400).send({
          success: false,
          message: 'Query deve ter pelo menos 2 caracteres'
        });
        return;
      }

      const orders = await this.filtersService.quickSearch(
        query.trim(),
        limit ? parseInt(limit) : 20
      );

      reply.send({
        success: true,
        data: orders,
        total: orders.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro na busca rápida',
        error: error.message
      });
    }
  }

  /**
   * Obter estatísticas dos filtros aplicados
   */
  async getFilterStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const filters = request.body as AdvancedOrderFilters;
      
      // Converter strings de data para Date objects
      if (filters.dateFrom) {
        filters.dateFrom = new Date(filters.dateFrom);
      }
      if (filters.dateTo) {
        filters.dateTo = new Date(filters.dateTo);
      }

      const stats = await this.filtersService.getFilterStats(filters);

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
}

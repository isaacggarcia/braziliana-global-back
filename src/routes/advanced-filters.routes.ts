import { FastifyInstance } from 'fastify';
import { AdvancedFiltersController } from '../controllers/advanced-filters.controller';

export async function advancedFiltersRoutes(fastify: FastifyInstance) {
  const filtersController = new AdvancedFiltersController();

  // Filtros avançados
  fastify.post('/orders/filter', filtersController.filterOrders.bind(filtersController));
  fastify.get('/orders/filter-options', filtersController.getFilterOptions.bind(filtersController));
  fastify.post('/orders/filter-stats', filtersController.getFilterStats.bind(filtersController));
  
  // Busca rápida
  fastify.get('/orders/search', filtersController.quickSearch.bind(filtersController));
}

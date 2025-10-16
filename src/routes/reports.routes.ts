import { FastifyInstance } from 'fastify';
import { reportsController } from '../controllers/reports.controller';

export async function reportsRoutes(fastify: FastifyInstance) {
  // Obter tipos de relatórios disponíveis
  fastify.get('/types', reportsController.getReportTypes.bind(reportsController) as any);

  // Obter estatísticas de relatórios
  fastify.get('/stats', reportsController.getReportsStats.bind(reportsController) as any);

  // Configurações de relatórios
  fastify.get('/configs', reportsController.getReportConfigs.bind(reportsController) as any);
  fastify.post('/configs', reportsController.createReportConfig.bind(reportsController) as any);
  fastify.post('/configs/:id/execute', reportsController.executeReport.bind(reportsController) as any);

  // Gerar relatórios específicos
  fastify.get('/orders', reportsController.generateOrdersReport.bind(reportsController) as any);
  fastify.get('/financial', reportsController.generateFinancialReport.bind(reportsController) as any);
  fastify.get('/shipping', reportsController.generateShippingReport.bind(reportsController) as any);
  fastify.get('/customers', reportsController.generateCustomersReport.bind(reportsController) as any);

  // Gerar relatório personalizado
  fastify.post('/custom', reportsController.generateCustomReport.bind(reportsController) as any);

  // Exportar relatórios
  fastify.get('/export/:type', reportsController.exportReport.bind(reportsController) as any);
}

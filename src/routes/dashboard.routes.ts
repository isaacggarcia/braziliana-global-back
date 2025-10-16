import { FastifyInstance } from 'fastify';
import { dashboardController } from '../controllers/dashboard.controller';

export async function dashboardRoutes(fastify: FastifyInstance) {
  // Obter estatísticas completas do dashboard
  fastify.get('/', dashboardController.getDashboardStats.bind(dashboardController) as any);

  // Obter resumo executivo
  fastify.get('/summary', dashboardController.getExecutiveSummary.bind(dashboardController) as any);

  // Obter alertas do sistema
  fastify.get('/alerts', dashboardController.getSystemAlerts.bind(dashboardController) as any);

  // Obter atividades recentes
  fastify.get('/activity', dashboardController.getRecentActivity.bind(dashboardController) as any);

  // Obter métricas de performance
  fastify.get('/performance', dashboardController.getPerformanceMetrics.bind(dashboardController) as any);

  // Obter dados geográficos
  fastify.get('/geographic', dashboardController.getGeographicData.bind(dashboardController) as any);

  // Obter dados para gráficos específicos
  fastify.get('/charts/:type', dashboardController.getChartData.bind(dashboardController) as any);
}

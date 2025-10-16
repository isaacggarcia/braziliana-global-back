import { FastifyRequest, FastifyReply } from 'fastify';
import { dashboardService } from '../services/dashboard.service';

interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export class DashboardController {
  /**
   * Obter estatísticas completas do dashboard
   */
  async getDashboardStats(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const stats = await dashboardService.getDashboardStats();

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
   * Obter dados para gráficos
   */
  async getChartData(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { type } = request.params as { type: string };
      const { period } = request.query as { period?: string };

      const chartData = await dashboardService.getChartData(type, period);

      reply.send({
        success: true,
        data: chartData
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter alertas do sistema
   */
  async getSystemAlerts(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const alerts = await dashboardService.getSystemAlerts();

      reply.send({
        success: true,
        data: alerts
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter atividades recentes
   */
  async getRecentActivity(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { limit } = request.query as { limit?: string };
      const limitNumber = limit ? parseInt(limit) : 20;

      const activities = await dashboardService.getRecentActivity(limitNumber);

      reply.send({
        success: true,
        data: activities
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter resumo executivo
   */
  async getExecutiveSummary(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const [stats, alerts, activities] = await Promise.all([
        dashboardService.getDashboardStats(),
        dashboardService.getSystemAlerts(),
        dashboardService.getRecentActivity(5)
      ]);

      const summary = {
        overview: {
          totalOrders: stats.orders.total,
          totalRevenue: stats.financial.totalRevenue,
          totalProfit: stats.financial.totalProfit,
          growthRate: stats.performance.growthRate
        },
        highlights: [
          {
            title: 'Pedidos Este Mês',
            value: stats.performance.ordersThisMonth,
            change: stats.performance.growthRate,
            trend: stats.performance.growthRate >= 0 ? 'up' : 'down'
          },
          {
            title: 'Ticket Médio',
            value: stats.performance.averageOrderValue,
            change: 0, // Calcular comparação com mês anterior se necessário
            trend: 'stable'
          },
          {
            title: 'Etiquetas Criadas',
            value: stats.shipping.totalLabels,
            change: 0,
            trend: 'stable'
          },
          {
            title: 'Tempo Médio de Entrega',
            value: stats.shipping.averageDeliveryTime,
            unit: 'dias',
            change: 0,
            trend: 'stable'
          }
        ],
        alerts: alerts.slice(0, 3), // Top 3 alertas
        recentActivities: activities
      };

      reply.send({
        success: true,
        data: summary
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter métricas de performance
   */
  async getPerformanceMetrics(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { period } = request.query as { period?: string };
      
      const [ordersChart, revenueChart, shippingChart] = await Promise.all([
        dashboardService.getChartData('orders', period),
        dashboardService.getChartData('revenue', period),
        dashboardService.getChartData('shipping', period)
      ]);

      reply.send({
        success: true,
        data: {
          orders: ordersChart,
          revenue: revenueChart,
          shipping: shippingChart
        }
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter dados geográficos
   */
  async getGeographicData(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const geographicData = await dashboardService.getChartData('geographic');

      reply.send({
        success: true,
        data: geographicData
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }
}

export const dashboardController = new DashboardController();

import { PrismaClient } from '@prisma/client';
import { financialService } from './financial.service';
import { geographicZonesService } from './geographic-zones.service';
import { pickupPointsService } from './pickup-points.service';
import { deliveryLocationsService } from './delivery-locations.service';
import { labelHistoryService } from './label-history.service';
import { numberingService } from './numbering.service';

const prisma = new PrismaClient();

interface DashboardStats {
  orders: {
    total: number;
    pending: number;
    processing: number;
    shipped: number;
    delivered: number;
    cancelled: number;
    recentOrders: any[];
  };
  financial: {
    totalRevenue: number;
    totalCosts: number;
    totalProfit: number;
    monthlyRevenue: any[];
    topExpenseCategories: any[];
  };
  shipping: {
    totalLabels: number;
    activeCarriers: number;
    deliveryLocations: number;
    pickupPoints: number;
    averageDeliveryTime: number;
  };
  geographic: {
    totalZones: number;
    activeZones: number;
    topDestinations: any[];
  };
  performance: {
    ordersThisMonth: number;
    ordersLastMonth: number;
    growthRate: number;
    averageOrderValue: number;
  };
}

export class DashboardService {
  /**
   * Obter estatísticas completas do dashboard
   */
  async getDashboardStats(): Promise<DashboardStats> {
    const [
      orderStats,
      financialStats,
      shippingStats,
      geographicStats,
      performanceStats
    ] = await Promise.all([
      this.getOrderStats(),
      this.getFinancialStats(),
      this.getShippingStats(),
      this.getGeographicStats(),
      this.getPerformanceStats()
    ]);

    return {
      orders: orderStats,
      financial: financialStats,
      shipping: shippingStats,
      geographic: geographicStats,
      performance: performanceStats
    };
  }

  /**
   * Estatísticas de pedidos
   */
  private async getOrderStats() {
    const [totalOrders, ordersByStatus, recentOrders, uniqueProducts] = await Promise.all([
      prisma.order.count(),
      prisma.order.groupBy({
        by: ['status'],
        _count: { status: true }
      }),
      prisma.order.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          store: true,
          items: true
        }
      }),
      // Contar produtos únicos
      prisma.orderItem.groupBy({
        by: ['productId'],
        _count: { productId: true }
      })
    ]);

    const statusCounts = ordersByStatus.reduce((acc, item) => {
      acc[item.status] = item._count.status;
      return acc;
    }, {} as Record<string, number>);

    return {
      total: totalOrders,
      activeProducts: uniqueProducts.length, // Produtos únicos
      pending: statusCounts['pending'] || 0,
      processing: (statusCounts['processing'] || 0) + (statusCounts['comprado'] || 0),
      shipped: (statusCounts['shipped'] || 0) + (statusCounts['enviado'] || 0),
      delivered: (statusCounts['delivered'] || 0) + (statusCounts['completed'] || 0),
      cancelled: statusCounts['cancelled'] || 0,
      recentOrders: recentOrders.map(order => ({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.billingFirstName && order.billingLastName ? `${order.billingFirstName} ${order.billingLastName}` : 'N/A',
        total: order.total,
        status: order.status,
        createdAt: order.createdAt,
        itemCount: order.items.length
      }))
    };
  }

  /**
   * Estatísticas financeiras
   */
  private async getFinancialStats() {
    try {
      // Buscar todos os pedidos completados para calcular receita em USD dos metadados
      const completedOrders = await prisma.order.findMany({
        where: {
          status: { 
            in: ['completed', 'enviado', 'comprado', 'fatura-paga', 'wc-completed'] 
          }
        },
        select: {
          id: true,
          externalId: true,
          storeId: true,
          extendedMetadata: true,
          total: true,
          currency: true,
          status: true,
        }
      });

      // Verificar duplicatas por externalId + storeId (chave única correta)
      const uniqueKey = new Map<string, number>();
      const duplicatesByExternalId = new Map<string, any[]>();
      
      for (const order of completedOrders) {
        const key = `${order.storeId}-${order.externalId}`;
        const count = uniqueKey.get(key) || 0;
        uniqueKey.set(key, count + 1);
        
        // Agrupar por externalId para ver se mesmo pedido está em múltiplas lojas
        if (!duplicatesByExternalId.has(order.externalId)) {
          duplicatesByExternalId.set(order.externalId, []);
        }
        duplicatesByExternalId.get(order.externalId)!.push({
          storeId: order.storeId,
          status: order.status,
          total: order.total
        });
      }
      
      // Verificar duplicatas REAIS (mesmo externalId + storeId)
      const realDuplicates = Array.from(uniqueKey.entries()).filter(([_, count]) => count > 1);
      if (realDuplicates.length > 0) {
        console.log(`🚨 [Dashboard] DUPLICATAS REAIS: ${realDuplicates.length} pedidos com mesmo externalId+storeId`);
        console.log(`   Exemplos:`, realDuplicates.slice(0, 3));
      }
      
      // Verificar se mesmo externalId aparece em múltiplas lojas
      const crossStoreDuplicates = Array.from(duplicatesByExternalId.entries())
        .filter(([_, orders]) => new Set(orders.map(o => o.storeId)).size > 1);
      
      if (crossStoreDuplicates.length > 0) {
        console.log(`⚠️ [Dashboard] Pedidos em múltiplas lojas: ${crossStoreDuplicates.length}`);
        console.log(`   Exemplo:`, crossStoreDuplicates.slice(0, 2).map(([id, orders]) => ({
          externalId: id,
          stores: orders.map(o => o.storeId)
        })));
      }
      
      // Verificar total de pedidos ÚNICOS (distinct externalId + storeId)
      const uniqueOrders = new Set(completedOrders.map(o => `${o.storeId}-${o.externalId}`));
      console.log(`📊 [Dashboard] Total de pedidos: ${completedOrders.length}, Pedidos únicos: ${uniqueOrders.size}`);
      
      // Contar pedidos por loja
      const ordersByStore: Record<number, number> = {};
      for (const order of completedOrders) {
        ordersByStore[order.storeId] = (ordersByStore[order.storeId] || 0) + 1;
      }
      console.log(`📊 [Dashboard] Pedidos por loja:`, ordersByStore);

      // Calcular receita total em USD usando _wccs_total_in_base_currency dos metadados
      let totalRevenue = 0;
      let ordersWithMetadata = 0;
      let ordersWithoutMetadata = 0;
      const currencyBreakdown: Record<string, { count: number; total: number }> = {};
      const sampleOrders: any[] = [];
      
      for (const order of completedOrders) {
        try {
          const metadata = order.extendedMetadata as any;
          let orderValue = 0;
          
          if (metadata && metadata._wccs_total_in_base_currency) {
            orderValue = parseFloat(metadata._wccs_total_in_base_currency);
            totalRevenue += orderValue;
            ordersWithMetadata++;
            
            // Guardar primeiros 3 pedidos como exemplo
            if (sampleOrders.length < 3) {
              sampleOrders.push({
                currency: order.currency,
                total: parseFloat(order.total.toString()),
                usdValue: orderValue
              });
            }
          } else if (order.currency === 'USD') {
            // Se não tem metadado mas é USD, usar o total direto
            orderValue = parseFloat(order.total.toString());
            totalRevenue += orderValue;
            ordersWithoutMetadata++;
          } else {
            ordersWithoutMetadata++;
          }
          
          // Agrupar por moeda
          const curr = order.currency || 'unknown';
          if (!currencyBreakdown[curr]) {
            currencyBreakdown[curr] = { count: 0, total: 0 };
          }
          currencyBreakdown[curr].count++;
          currencyBreakdown[curr].total += orderValue;
          
        } catch (e) {
          // Ignorar erros de parsing
          console.error('Erro ao processar pedido:', e);
        }
      }
      
      console.log(`[Dashboard] Total Revenue USD: ${totalRevenue}, Com metadata: ${ordersWithMetadata}, Sem metadata: ${ordersWithoutMetadata}, Total pedidos: ${completedOrders.length}`);
      console.log(`[Dashboard] Breakdown por moeda:`, JSON.stringify(currencyBreakdown, null, 2));
      console.log(`[Dashboard] Exemplos de conversão:`, JSON.stringify(sampleOrders, null, 2));
      
      // Buscar custos reais de shipping e tax
      const costsResult = await prisma.order.aggregate({
        _sum: { 
          shippingTotal: true,
          taxTotal: true
        },
        where: {
          status: { 
            in: ['completed', 'enviado', 'comprado', 'fatura-paga'] 
          }
        }
      });

      const totalShipping = parseFloat(costsResult._sum.shippingTotal?.toString() || '0');
      const totalTax = parseFloat(costsResult._sum.taxTotal?.toString() || '0');
      
      // Se não há custos reais, estimar 30% da receita como custo
      const estimatedCosts = totalRevenue * 0.30;
      const totalCosts = (totalShipping + totalTax) > 0 ? (totalShipping + totalTax) : estimatedCosts;
      const totalProfit = totalRevenue - totalCosts;

      // Receita mensal dos últimos 12 meses
      const monthlyRevenue = await this.getMonthlyRevenue();

      // Top categorias de despesas (baseado em shipping methods)
      const topExpenseCategories = await this.getTopExpenseCategories();
      
      return {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalCosts: Math.round(totalCosts * 100) / 100,
        totalProfit: Math.round(totalProfit * 100) / 100,
        monthlyRevenue,
        topExpenseCategories
      };
    } catch (error) {
      console.error('Erro ao calcular estatísticas financeiras:', error);
      return {
        totalRevenue: 0,
        totalCosts: 0,
        totalProfit: 0,
        monthlyRevenue: [],
        topExpenseCategories: []
      };
    }
  }

  /**
   * Estatísticas de envio
   */
  private async getShippingStats() {
    try {
      const [labelStats, deliveryStats, pickupStats] = await Promise.all([
        labelHistoryService.getLabelHistoryStats(),
        deliveryLocationsService.getDeliveryLocationStats(),
        // Placeholder para estatísticas de pickup points
        Promise.resolve({ totalPoints: 0, activePoints: 0, totalRequests: 0 })
      ]);

      // Calcular tempo médio de entrega baseado no histórico de etiquetas
      const averageDeliveryTime = await this.calculateAverageDeliveryTime();

      return {
        totalLabels: labelStats.totalLabels || 0,
        activeCarriers: labelStats.carrierStats?.length || 0,
        deliveryLocations: deliveryStats.totalLocations || 0,
        pickupPoints: pickupStats.totalPoints || 0,
        averageDeliveryTime
      };
    } catch (error) {
      return {
        totalLabels: 0,
        activeCarriers: 0,
        deliveryLocations: 0,
        pickupPoints: 0,
        averageDeliveryTime: 0
      };
    }
  }

  /**
   * Estatísticas geográficas
   */
  private async getGeographicStats() {
    try {
      // Placeholder para estatísticas de zonas geográficas
      const stats = { totalZones: 0, activeZones: 0, coverage: 0 };
      const topDestinations = await this.getTopDestinations();

      return {
        totalZones: stats.totalZones || 0,
        activeZones: stats.activeZones || 0,
        topDestinations
      };
    } catch (error) {
      return {
        totalZones: 0,
        activeZones: 0,
        topDestinations: []
      };
    }
  }

  /**
   * Estatísticas de performance
   */
  private async getPerformanceStats() {
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    const [ordersThisMonth, ordersLastMonth, averageOrderValue] = await Promise.all([
      prisma.order.count({
        where: {
          createdAt: { gte: thisMonth }
        }
      }),
      prisma.order.count({
        where: {
          createdAt: {
            gte: lastMonth,
            lte: lastMonthEnd
          }
        }
      }),
      prisma.order.aggregate({
        _avg: { total: true }
      })
    ]);

    const growthRate = ordersLastMonth > 0 
      ? ((ordersThisMonth - ordersLastMonth) / ordersLastMonth) * 100 
      : 0;

    return {
      ordersThisMonth,
      ordersLastMonth,
      growthRate: Math.round(growthRate * 100) / 100,
      averageOrderValue: Math.round((parseFloat(averageOrderValue._avg.total?.toString() || '0')) * 100) / 100
    };
  }

  /**
   * Calcular tempo médio de entrega
   */
  private async calculateAverageDeliveryTime(): Promise<number> {
    try {
      const deliveredOrders = await prisma.order.findMany({
        where: {
          status: 'delivered',
          deliveryDate: { not: null }
        },
        select: {
          createdAt: true,
          deliveryDate: true
        }
      });

      if (deliveredOrders.length === 0) return 0;

      const totalDays = deliveredOrders.reduce((sum, order) => {
        if (order.deliveryDate) {
          const diffTime = order.deliveryDate.getTime() - order.createdAt.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return sum + diffDays;
        }
        return sum;
      }, 0);

      return Math.round(totalDays / deliveredOrders.length);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Obter principais destinos
   */
  private async getTopDestinations() {
    try {
      const destinations = await prisma.order.groupBy({
        by: ['shippingCountry', 'shippingState'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10
      });

      return destinations.map(dest => ({
        country: dest.shippingCountry,
        state: dest.shippingState,
        orderCount: dest._count.id
      }));
    } catch (error) {
      return [];
    }
  }

  /**
   * Obter dados para gráficos
   */
  async getChartData(type: string, period: string = '30d') {
    switch (type) {
      case 'orders':
        return this.getOrdersChartData(period);
      case 'revenue':
        return this.getRevenueChartData(period);
      case 'shipping':
        return this.getShippingChartData(period);
      case 'geographic':
        return this.getGeographicChartData();
      default:
        throw new Error(`Tipo de gráfico não suportado: ${type}`);
    }
  }

  /**
   * Dados do gráfico de pedidos
   */
  private async getOrdersChartData(period: string) {
    const days = this.getPeriodDays(period);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const orders = await prisma.order.findMany({
      where: {
        createdAt: { gte: startDate }
      },
      select: {
        createdAt: true,
        status: true
      }
    });

    // Agrupar por dia
    const dailyData: Record<string, Record<string, number>> = {};
    
    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateKey = date.toISOString().split('T')[0];
      dailyData[dateKey] = {
        pending: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0
      };
    }

    orders.forEach(order => {
      const dateKey = order.createdAt.toISOString().split('T')[0];
      if (dailyData[dateKey]) {
        dailyData[dateKey][order.status] = (dailyData[dateKey][order.status] || 0) + 1;
      }
    });

    return Object.entries(dailyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, data]) => ({
        date,
        ...data
      }));
  }

  /**
   * Dados do gráfico de receita
   */
  private async getRevenueChartData(period: string) {
    try {
      // Placeholder para estatísticas financeiras
      const financialStats = { totalRevenue: 0, totalExpenses: 0, profit: 0 };
      return [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Dados do gráfico de envios
   */
  private async getShippingChartData(period: string) {
    try {
      const labelStats = await labelHistoryService.getLabelHistoryStats();
      return labelStats.monthlyStats || [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Dados do gráfico geográfico
   */
  private async getGeographicChartData() {
    return this.getTopDestinations();
  }

  /**
   * Converter período em dias
   */
  private getPeriodDays(period: string): number {
    switch (period) {
      case '7d': return 7;
      case '30d': return 30;
      case '90d': return 90;
      case '1y': return 365;
      default: return 30;
    }
  }

  /**
   * Obter alertas do sistema
   */
  async getSystemAlerts() {
    const alerts: Array<{
      type: string;
      title: string;
      message: string;
      action: string;
    }> = [];

    try {
      // Verificar pedidos pendentes há muito tempo
      const oldPendingOrders = await prisma.order.count({
        where: {
          status: 'pending',
          createdAt: {
            lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 dias atrás
          }
        }
      });

      if (oldPendingOrders > 0) {
        alerts.push({
          type: 'warning',
          title: 'Pedidos Pendentes',
          message: `${oldPendingOrders} pedidos estão pendentes há mais de 7 dias`,
          action: 'Revisar pedidos pendentes'
        });
      }

      // Verificar configurações de numeração inativas
      const numberingStats = await numberingService.getNumberingStats();
      if (numberingStats.inactiveConfigs > 0) {
        alerts.push({
          type: 'info',
          title: 'Configurações de Numeração',
          message: `${numberingStats.inactiveConfigs} configurações de numeração estão inativas`,
          action: 'Verificar configurações'
        });
      }

      // Verificar zonas geográficas sem cobertura
      // Placeholder para estatísticas de zonas geográficas
      const zoneStats = { totalZones: 0, activeZones: 0, coverage: 0 };
      const inactiveZones = zoneStats.totalZones - zoneStats.activeZones;
      if (inactiveZones > 0) {
        alerts.push({
          type: 'warning',
          title: 'Zonas Geográficas',
          message: `${inactiveZones} zonas geográficas estão inativas`,
          action: 'Revisar cobertura geográfica'
        });
      }

    } catch (error) {
      alerts.push({
        type: 'error',
        title: 'Erro do Sistema',
        message: 'Erro ao verificar alertas do sistema',
        action: 'Verificar logs do sistema'
      });
    }

    return alerts;
  }

  /**
   * Obter resumo de atividades recentes
   */
  async getRecentActivity(limit: number = 20) {
    try {
      // Buscar atividades recentes de diferentes fontes
      const [recentOrders, recentLabels] = await Promise.all([
        prisma.order.findMany({
          take: limit / 2,
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            billingFirstName: true,
            billingLastName: true
          }
        }),
        // Simular histórico de etiquetas recentes (usando Config)
        prisma.config.findMany({
          where: {
            key: { startsWith: 'label_history_' }
          },
          take: limit / 2,
          orderBy: { updatedAt: 'desc' }
        })
      ]);

      const activities: Array<{
        type: string;
        title: string;
        description: string;
        timestamp: Date;
        icon: string;
      }> = [];

      // Adicionar atividades de pedidos
      recentOrders.forEach(order => {
        activities.push({
          type: 'order',
          title: `Pedido ${order.orderNumber}`,
          description: `Status: ${order.status} - Cliente: ${order.billingFirstName && order.billingLastName ? `${order.billingFirstName} ${order.billingLastName}` : 'N/A'}`,
          timestamp: order.updatedAt,
          icon: 'package'
        });
      });

      // Adicionar atividades de etiquetas
      recentLabels.forEach(config => {
        try {
          const data = JSON.parse(config.value);
          if (data.type === 'label_history') {
            activities.push({
              type: 'label',
              title: `Etiqueta ${data.trackingNumber || 'N/A'}`,
              description: `Criada para ${data.carrier || 'N/A'} - Status: ${data.status || 'N/A'}`,
              timestamp: config.updatedAt,
              icon: 'truck'
            });
          }
        } catch (error) {
          // Ignorar erros de parsing
        }
      });

      // Ordenar por timestamp e limitar
      return activities
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, limit);

    } catch (error) {
      return [];
    }
  }

  /**
   * Obter receita mensal dos últimos 12 meses
   */
  private async getMonthlyRevenue() {
    try {
      const now = new Date();
      const monthlyData: Array<{ month: string; revenue: number }> = [];

      for (let i = 11; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        
        // Usar datePaid ou dateCompleted se disponível, senão createdAt
        const result = await prisma.order.aggregate({
          _sum: { total: true },
          where: {
            status: { 
              in: ['completed', 'enviado', 'comprado', 'fatura-paga'] 
            },
            OR: [
              {
                datePaid: {
                  gte: date,
                  lt: nextMonth
                }
              },
              {
                dateCompleted: {
                  gte: date,
                  lt: nextMonth
                }
              },
              {
                AND: [
                  { datePaid: null },
                  { dateCompleted: null },
                  {
                    createdAt: {
                      gte: date,
                      lt: nextMonth
                    }
                  }
                ]
              }
            ]
          }
        });

        const monthName = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
        const revenue = parseFloat(result._sum.total?.toString() || '0');
        
        monthlyData.push({
          month: monthName,
          revenue: Math.round(revenue * 100) / 100
        });
      }

      return monthlyData;
    } catch (error) {
      return [];
    }
  }

  /**
   * Obter principais categorias de despesas
   */
  private async getTopExpenseCategories() {
    try {
      const paymentMethods = await prisma.order.groupBy({
        by: ['paymentMethodTitle'],
        _sum: { shippingTotal: true },
        _count: { id: true },
        where: {
          status: { not: 'cancelled' },
          paymentMethodTitle: { not: null }
        },
        orderBy: { _sum: { shippingTotal: 'desc' } },
        take: 5
      });

      return paymentMethods.map(method => ({
        category: method.paymentMethodTitle || 'N/A',
        amount: Math.round(parseFloat(method._sum?.shippingTotal?.toString() || '0') * 100) / 100,
        count: method._count?.id || 0
      }));
    } catch (error) {
      return [];
    }
  }
}

export const dashboardService = new DashboardService();

import { PrismaClient } from '@prisma/client';
import { logActivity } from '../utils/logger';

const prisma = new PrismaClient();

interface ReportFilters {
  dateFrom?: Date;
  dateTo?: Date;
  status?: string;
  country?: string;
  state?: string;
  carrier?: string;
  customerId?: number;
  storeId?: number;
  productId?: number;
}

interface ReportConfig {
  id?: number;
  name: string;
  type: 'orders' | 'financial' | 'shipping' | 'inventory' | 'customers' | 'custom';
  filters: ReportFilters;
  columns: string[];
  groupBy?: string[];
  orderBy?: { field: string; direction: 'asc' | 'desc' }[];
  isScheduled?: boolean;
  scheduleFrequency?: 'daily' | 'weekly' | 'monthly';
  emailRecipients?: string[];
  isActive?: boolean;
  createdBy?: string;
}

export class ReportsService {
  /**
   * Gerar relatório de pedidos
   */
  async generateOrdersReport(filters: ReportFilters) {
    const whereClause: any = {};

    if (filters.dateFrom) {
      whereClause.createdAt = { ...whereClause.createdAt, gte: filters.dateFrom };
    }
    if (filters.dateTo) {
      whereClause.createdAt = { ...whereClause.createdAt, lte: filters.dateTo };
    }
    if (filters.status) {
      whereClause.status = filters.status;
    }
    if (filters.country) {
      whereClause.shippingCountry = filters.country;
    }
    if (filters.state) {
      whereClause.shippingState = filters.state;
    }
    if (filters.customerId) {
      whereClause.customerId = filters.customerId;
    }
    if (filters.storeId) {
      whereClause.storeId = filters.storeId;
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        store: true,
        items: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return {
      data: orders.map(order => ({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.billingFirstName && order.billingLastName ? `${order.billingFirstName} ${order.billingLastName}` : 'N/A',
        customerEmail: order.customerEmail || 'N/A',
        storeName: order.store?.name || 'N/A',
        status: order.status,
        total: order.total,
        subtotal: order.subtotal,
        tax: order.taxTotal,
        shipping: order.shippingTotal,
        discount: order.discountTotal,
        itemCount: order.items?.length || 0,
        shippingAddress: `${order.shippingAddress1}, ${order.shippingCity}, ${order.shippingState}, ${order.shippingCountry}`,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt
      })),
      summary: {
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0),
        averageOrderValue: orders.length > 0 ? orders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0) / orders.length : 0,
        statusBreakdown: this.getStatusBreakdown(orders)
      }
    };
  }

  /**
   * Gerar relatório financeiro
   */
  async generateFinancialReport(filters: ReportFilters) {
    const whereClause: any = {};

    if (filters.dateFrom) {
      whereClause.date = { ...whereClause.date, gte: filters.dateFrom };
    }
    if (filters.dateTo) {
      whereClause.date = { ...whereClause.date, lte: filters.dateTo };
    }

    // Usar dados de pedidos para relatório financeiro
    const orders = await prisma.order.findMany({
      where: {
        ...(filters.dateFrom && { createdAt: { gte: filters.dateFrom } }),
        ...(filters.dateTo && { createdAt: { lte: filters.dateTo } })
      },
      select: {
        id: true,
        total: true,
        subtotal: true,
        taxTotal: true,
        shippingTotal: true,
        discountTotal: true,
        createdAt: true,
        status: true
      },
      orderBy: { createdAt: 'desc' }
    });

    // Calcular receitas e despesas baseado nos pedidos
    const revenue = orders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0);
    const totalTax = orders.reduce((sum, order) => sum + parseFloat(order.taxTotal.toString()), 0);
    const totalShipping = orders.reduce((sum, order) => sum + parseFloat(order.shippingTotal.toString()), 0);
    const totalDiscount = orders.reduce((sum, order) => sum + parseFloat((order.discountTotal || 0).toString()), 0);

    // Estimar despesas como 70% da receita (pode ser configurado)
    const estimatedExpenses = revenue * 0.7;
    const profit = revenue - estimatedExpenses;

    return {
      data: {
        orders: orders.map(order => ({
          id: order.id,
          total: parseFloat(order.total.toString()),
          subtotal: parseFloat(order.subtotal.toString()),
          tax: parseFloat(order.taxTotal.toString()),
          shipping: parseFloat(order.shippingTotal.toString()),
          discount: parseFloat((order.discountTotal || 0).toString()),
          date: order.createdAt,
          status: order.status
        }))
      },
      summary: {
        totalRevenue: revenue,
        totalExpenses: estimatedExpenses,
        profit,
        profitMargin: revenue > 0 ? (profit / revenue) * 100 : 0,
        totalTax,
        totalShipping,
        totalDiscount,
        orderCount: orders.length,
        averageOrderValue: orders.length > 0 ? revenue / orders.length : 0
      }
    };
  }

  /**
   * Gerar relatório de envios
   */
  async generateShippingReport(filters: ReportFilters) {
    // Buscar histórico de etiquetas do Config
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'label_history_' }
      }
    });

    let labelHistories = configs.map(config => {
      try {
        const data = JSON.parse(config.value);
        return {
          id: config.id,
          ...data
        };
      } catch {
        return null;
      }
    }).filter(history => history && history.type === 'label_history');

    // Aplicar filtros
    if (filters.dateFrom) {
      labelHistories = labelHistories.filter(h => 
        new Date(h.createdAt) >= filters.dateFrom!
      );
    }
    if (filters.dateTo) {
      labelHistories = labelHistories.filter(h => 
        new Date(h.createdAt) <= filters.dateTo!
      );
    }
    if (filters.carrier) {
      labelHistories = labelHistories.filter(h => h.carrier === filters.carrier);
    }

    const totalLabels = labelHistories.length;
    const totalCost = labelHistories.reduce((sum, label) => sum + (label.cost || 0), 0);

    return {
      data: labelHistories.map(label => ({
        id: label.id,
        orderId: label.orderId,
        labelId: label.labelId,
        trackingNumber: label.trackingNumber,
        carrier: label.carrier,
        status: label.status,
        cost: label.cost,
        weight: label.weight,
        createdAt: label.createdAt
      })),
      summary: {
        totalLabels,
        totalCost,
        averageCost: totalLabels > 0 ? totalCost / totalLabels : 0,
        carrierBreakdown: this.getCarrierBreakdown(labelHistories),
        statusBreakdown: this.getShippingStatusBreakdown(labelHistories)
      }
    };
  }

  /**
   * Gerar relatório de clientes
   */
  async generateCustomersReport(filters: ReportFilters) {
    const whereClause: any = {};

    if (filters.dateFrom) {
      whereClause.createdAt = { ...whereClause.createdAt, gte: filters.dateFrom };
    }
    if (filters.dateTo) {
      whereClause.createdAt = { ...whereClause.createdAt, lte: filters.dateTo };
    }
    if (filters.country) {
      whereClause.country = filters.country;
    }

    const customers = await prisma.wooCustomer.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' }
    });

    // Buscar pedidos dos clientes para estatísticas
    const customerOrders = await prisma.order.findMany({
      where: {
        customerId: { in: customers.map(c => c.externalId) }
      },
      select: {
        customerId: true,
        total: true,
        createdAt: true
      }
    });

    return {
      data: customers.map(customer => {
        const orders = customerOrders.filter(o => o.customerId === customer.externalId);
        const totalSpent = orders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0);
        
        return {
          id: customer.id,
          name: customer.displayName || `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'N/A',
          email: customer.email,
          totalOrders: orders.length,
          totalSpent,
          averageOrderValue: orders.length > 0 ? totalSpent / orders.length : 0,
          lastOrderDate: orders.length > 0 ? orders[0].createdAt : null,
          firstOrderDate: orders.length > 0 ? orders[orders.length - 1].createdAt : null
        };
      }),
      summary: {
        totalCustomers: customers.length,
        activeCustomers: customers.filter(c => customerOrders.some(o => o.customerId === c.externalId)).length,
        inactiveCustomers: customers.filter(c => !customerOrders.some(o => o.customerId === c.externalId)).length,
        averageOrdersPerCustomer: customers.length > 0 ? customerOrders.length / customers.length : 0
      }
    };
  }

  /**
   * Criar configuração de relatório
   */
  async createReportConfig(config: ReportConfig) {
    const configId = `report_config_${Date.now()}`;
    
    const reportConfig = await prisma.config.create({
      data: {
        key: configId,
        value: JSON.stringify({
          ...config,
          isActive: config.isActive ?? true,
          createdAt: new Date().toISOString()
        })
      }
    });

    await logActivity({
      action: 'CREATE_REPORT_CONFIG',
      entity: 'report_config',
      entityId: reportConfig.id.toString(),
      description: `Configuração de relatório criada: ${config.name}`
    });

    return {
      id: reportConfig.id,
      ...config,
      isActive: config.isActive ?? true
    };
  }

  /**
   * Listar configurações de relatórios
   */
  async getReportConfigs() {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'report_config_' }
      }
    });

    return configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(config => config.type === 'report_config');
  }

  /**
   * Executar relatório por configuração
   */
  async executeReport(configId: number) {
    const config = await prisma.config.findUnique({ where: { id: configId } });
    if (!config) throw new Error('Configuração de relatório não encontrada');

    const reportConfig = JSON.parse(config.value);
    
    switch (reportConfig.reportType) {
      case 'orders':
        return this.generateOrdersReport(reportConfig.filters);
      case 'financial':
        return this.generateFinancialReport(reportConfig.filters);
      case 'shipping':
        return this.generateShippingReport(reportConfig.filters);
      case 'customers':
        return this.generateCustomersReport(reportConfig.filters);
      default:
        throw new Error(`Tipo de relatório não suportado: ${reportConfig.reportType}`);
    }
  }

  /**
   * Exportar relatório para CSV
   */
  async exportReportToCSV(reportType: string, filters: ReportFilters) {
    let reportData;
    
    switch (reportType) {
      case 'orders':
        reportData = await this.generateOrdersReport(filters);
        break;
      case 'financial':
        reportData = await this.generateFinancialReport(filters);
        break;
      case 'shipping':
        reportData = await this.generateShippingReport(filters);
        break;
      case 'customers':
        reportData = await this.generateCustomersReport(filters);
        break;
      default:
        throw new Error(`Tipo de relatório não suportado: ${reportType}`);
    }

    // Converter dados para CSV
    const csvData = this.convertToCSV(reportData.data);
    
    return {
      filename: `${reportType}_report_${new Date().toISOString().split('T')[0]}.csv`,
      content: csvData,
      summary: reportData.summary
    };
  }

  /**
   * Converter dados para formato CSV
   */
  private convertToCSV(data: any[]): string {
    if (!data || data.length === 0) {
      return 'Nenhum dado disponível para o período selecionado';
    }

    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          if (value === null || value === undefined) return '';
          return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
        }).join(',')
      )
    ];

    return csvRows.join('\n');
  }

  /**
   * Agrupar por categoria
   */
  private groupByCategory(records: any[]) {
    return records.reduce((acc, record) => {
      const category = record.category || 'Outros';
      acc[category] = (acc[category] || 0) + record.amount;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Breakdown por status
   */
  private getStatusBreakdown(orders: any[]) {
    return orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Breakdown por transportadora
   */
  private getCarrierBreakdown(labels: any[]) {
    return labels.reduce((acc, label) => {
      const carrier = label.carrier || 'Outros';
      acc[carrier] = (acc[carrier] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Breakdown por status de envio
   */
  private getShippingStatusBreakdown(labels: any[]) {
    return labels.reduce((acc, label) => {
      acc[label.status] = (acc[label.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Obter estatísticas de relatórios
   */
  async getReportsStats() {
    const configs = await this.getReportConfigs();
    
    const totalConfigs = configs.length;
    const activeConfigs = configs.filter(c => c.isActive).length;
    const scheduledConfigs = configs.filter(c => c.isScheduled).length;

    const configsByType = configs.reduce((acc, config) => {
      acc[config.reportType] = (acc[config.reportType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalConfigs,
      activeConfigs,
      scheduledConfigs,
      configsByType: Object.entries(configsByType).map(([type, count]) => ({
        type,
        count
      }))
    };
  }
}

export const reportsService = new ReportsService();

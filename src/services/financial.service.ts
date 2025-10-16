import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface FinancialCalculation {
  totalRevenue: number;
  totalCosts: number;
  profit: number;
  profitMargin: number;
}

export interface CostBreakdown {
  productCost: number;
  shippingCost: number;
  packagingCost: number;
  handlingCost: number;
  customsCost: number;
  otherCosts: number;
}

export interface ProfitabilityMetrics {
  totalRevenue: number;
  totalCosts: number;
  grossProfit: number;
  netProfit: number;
  grossMargin: number;
  netMargin: number;
  roi: number; // Return on Investment
}

export class FinancialService {
  /**
   * Calcular custos automáticos baseados em regras de negócio
   */
  async calculateAutomaticCosts(orderId: number): Promise<CostBreakdown> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        store: true
      }
    });

    if (!order) {
      throw new Error('Pedido não encontrado');
    }

    // Buscar configurações de custos
    const costConfig = await this.getCostConfiguration(order.store.identifier as any);

    let productCost = 0;
    let shippingCost = 0;
    let packagingCost = 0;
    let handlingCost = 0;
    let customsCost = 0;

    // Calcular custo dos produtos
    for (const item of order.items) {
      const itemProductCost = parseFloat(item.price.toString()) * costConfig.productCostPercentage / 100;
      productCost += itemProductCost * item.quantity;
    }

    // Calcular custo de envio baseado no peso total
    const totalWeight = order.items.reduce((sum, item) => 
      sum + (item.weight ? parseFloat(item.weight.toString()) : 0.5) * item.quantity, 0
    );

    shippingCost = Math.max(costConfig.minShippingCost, totalWeight * costConfig.shippingCostPerKg);

    // Custo de embalagem baseado no número de itens
    const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
    packagingCost = totalItems * costConfig.packagingCostPerItem;

    // Taxa de manuseio fixa
    handlingCost = costConfig.handlingFee;

    // Custo alfandegário para envios internacionais
    if (order.shippingCountry && order.shippingCountry !== 'BR') {
      customsCost = parseFloat(order.total.toString()) * costConfig.customsPercentage / 100;
    }

    return {
      productCost,
      shippingCost,
      packagingCost,
      handlingCost,
      customsCost,
      otherCosts: 0
    };
  }

  /**
   * Obter configuração de custos por loja
   */
  private async getCostConfiguration(storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO') {
    const configKey = `cost_config_${storeIdentifier}`;
    const config = await prisma.config.findUnique({
      where: { key: configKey }
    });

    const defaultConfig = {
      productCostPercentage: 60, // 60% do preço de venda
      shippingCostPerKg: 15.0, // R$ 15 por kg
      minShippingCost: 25.0, // Mínimo R$ 25
      packagingCostPerItem: 2.5, // R$ 2,50 por item
      handlingFee: 10.0, // Taxa fixa de R$ 10
      customsPercentage: 15, // 15% para alfândega
    };

    if (!config) {
      await prisma.config.create({
        data: {
          key: configKey,
          value: JSON.stringify(defaultConfig),
          description: `Configuração de custos para loja ${storeIdentifier}`,
          category: 'financial'
        }
      });
      return defaultConfig;
    }

    return JSON.parse(config.value);
  }

  async calculateOrderFinancials(orderId: number, costs?: {
    productCost?: number;
    shippingCost?: number;
    packagingCost?: number;
    handlingCost?: number;
    customsCost?: number;
    otherCosts?: number;
  }) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });
    
    if (!order) {
      throw new Error('Pedido não encontrado');
    }
    
    // Se custos não fornecidos, calcular automaticamente
    const finalCosts = costs || await this.calculateAutomaticCosts(orderId);
    
    const totalCosts = (finalCosts.productCost || 0) + 
                      (finalCosts.shippingCost || 0) + 
                      (finalCosts.packagingCost || 0) + 
                      (finalCosts.handlingCost || 0) + 
                      (finalCosts.customsCost || 0) + 
                      (finalCosts.otherCosts || 0);
    
    const totalRevenue = parseFloat(order.total.toString()) + 
                        parseFloat(order.shippingTotal.toString()) + 
                        parseFloat(order.taxTotal.toString());
    
    const profit = totalRevenue - totalCosts;
    const profitMargin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;
    
    const financial = await prisma.orderFinancial.upsert({
      where: { orderId },
      update: {
        productCost: finalCosts.productCost || 0,
        shippingCost: finalCosts.shippingCost || 0,
        packagingCost: finalCosts.packagingCost || 0,
        handlingCost: finalCosts.handlingCost || 0,
        customsCost: finalCosts.customsCost || 0,
        otherCosts: finalCosts.otherCosts || 0,
        orderTotal: order.total,
        shippingRevenue: order.shippingTotal,
        taxRevenue: order.taxTotal,
        totalCosts,
        totalRevenue,
        profit,
        profitMargin,
        currency: order.currency,
      },
      create: {
        orderId,
        productCost: finalCosts.productCost || 0,
        shippingCost: finalCosts.shippingCost || 0,
        packagingCost: finalCosts.packagingCost || 0,
        handlingCost: finalCosts.handlingCost || 0,
        customsCost: finalCosts.customsCost || 0,
        otherCosts: finalCosts.otherCosts || 0,
        orderTotal: order.total,
        shippingRevenue: order.shippingTotal,
        taxRevenue: order.taxTotal,
        totalCosts,
        totalRevenue,
        profit,
        profitMargin,
        currency: order.currency,
      },
    });
    
    await logActivity({
      action: 'calculate_financials',
      entity: 'order',
      entityId: orderId.toString(),
      description: `Financeiro calculado - Lucro: ${profit.toFixed(2)} ${order.currency}`,
    });
    
    return financial;
  }
  
  async getFinancialSummary(filters?: {
    startDate?: Date;
    endDate?: Date;
    storeId?: number;
    currency?: string;
  }) {
    // Usar dados diretamente dos pedidos já que OrderFinancial pode não existir
    const where: any = {};
    
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate }),
      };
    }
    
    if (filters?.storeId) {
      where.storeId = filters.storeId;
    }
    
    if (filters?.currency) {
      where.currency = filters.currency;
    }
    
    const orders = await prisma.order.findMany({
      where,
      include: {
        store: true,
        items: true
      },
    });
    
    const summary = orders.reduce((acc, order) => {
      const currency = order.currency;
      
      if (!acc[currency]) {
        acc[currency] = {
          totalRevenue: 0,
          totalCosts: 0,
          profit: 0,
          orderCount: 0,
          averageOrderValue: 0,
          profitMargin: 0,
        };
      }
      
      // Receita = Total do pedido (já inclui produtos + frete + impostos)
      const revenue = parseFloat(order.total.toString());
      
      // Custos = 60% do subtotal (estimativa de custo dos produtos) + frete
      const subtotal = parseFloat(order.subtotal?.toString() || order.total.toString());
      const productCost = subtotal * 0.6; // 60% do subtotal como custo estimado
      const shippingCost = parseFloat(order.shippingTotal?.toString() || '0');
      const costs = productCost + shippingCost;
      
      const profit = revenue - costs;
      
      acc[currency].totalRevenue += revenue;
      acc[currency].totalCosts += costs;
      acc[currency].profit += profit;
      acc[currency].orderCount += 1;
      
      return acc;
    }, {} as Record<string, any>);
    
    // Calcular médias
    Object.keys(summary).forEach(currency => {
      const data = summary[currency];
      data.averageOrderValue = data.orderCount > 0 ? data.totalRevenue / data.orderCount : 0;
      data.profitMargin = data.totalRevenue > 0 ? (data.profit / data.totalRevenue) * 100 : 0;
    });
    
    return summary;
  }
  
  async createExpense(data: {
    categoryId: number;
    description: string;
    amount: number;
    currency?: string;
    date: Date;
    orderId?: number;
    invoiceNumber?: string;
    receipt?: string;
  }) {
    const expense = await prisma.expense.create({
      data: {
        categoryId: data.categoryId,
        description: data.description,
        amount: data.amount,
        currency: data.currency || 'BRL',
        date: data.date,
        orderId: data.orderId,
        invoiceNumber: data.invoiceNumber,
        receipt: data.receipt,
      },
      include: {
        category: true,
      },
    });
    
    await logActivity({
      action: 'create_expense',
      entity: 'expense',
      entityId: expense.id.toString(),
      description: `Despesa criada: ${data.description} - ${data.amount} ${data.currency || 'BRL'}`,
    });
    
    return expense;
  }
  
  async getExpenseSummary(filters?: {
    startDate?: Date;
    endDate?: Date;
    categoryId?: number;
    currency?: string;
  }) {
    const where: any = {};
    
    if (filters?.startDate || filters?.endDate) {
      where.date = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate }),
      };
    }
    
    if (filters?.categoryId) {
      where.categoryId = filters.categoryId;
    }
    
    if (filters?.currency) {
      where.currency = filters.currency;
    }
    
    const expenses = await prisma.expense.findMany({
      where,
      include: {
        category: true,
      },
    });
    
    const summary = expenses.reduce((acc, expense) => {
      const currency = expense.currency;
      const categoryName = expense.category.name;
      
      if (!acc[currency]) {
        acc[currency] = {
          total: 0,
          categories: {},
          count: 0,
        };
      }
      
      if (!acc[currency].categories[categoryName]) {
        acc[currency].categories[categoryName] = {
          total: 0,
          count: 0,
        };
      }
      
      const amount = parseFloat(expense.amount.toString());
      acc[currency].total += amount;
      acc[currency].count += 1;
      acc[currency].categories[categoryName].total += amount;
      acc[currency].categories[categoryName].count += 1;
      
      return acc;
    }, {} as Record<string, any>);
    
    return summary;
  }
  
  async getProfitabilityReport(filters?: {
    startDate?: Date;
    endDate?: Date;
    storeId?: number;
  }) {
    const financialSummary = await this.getFinancialSummary(filters);
    const expenseSummary = await this.getExpenseSummary(filters);
    
    const report: Record<string, any> = {};
    
    // Combinar receitas e despesas por moeda
    Object.keys(financialSummary).forEach(currency => {
      const revenue = financialSummary[currency];
      const expenses = expenseSummary[currency] || { total: 0, count: 0 };
      
      const netProfit = revenue.profit - expenses.total;
      const netProfitMargin = revenue.totalRevenue > 0 ? (netProfit / revenue.totalRevenue) * 100 : 0;
      
      report[currency] = {
        revenue: {
          total: revenue.totalRevenue,
          orders: revenue.orderCount,
          average: revenue.averageOrderValue,
        },
        costs: {
          orderCosts: revenue.totalCosts,
          generalExpenses: expenses.total,
          total: revenue.totalCosts + expenses.total,
        },
        profit: {
          gross: revenue.profit,
          net: netProfit,
          grossMargin: revenue.profitMargin,
          netMargin: netProfitMargin,
        },
      };
    });
    
    return report;
  }

  /**
   * Calcular custos em lote para múltiplos pedidos
   */
  async calculateBulkFinancials(orderIds: number[]): Promise<{
    processed: number;
    errors: number;
    results: any[];
  }> {
    let processed = 0;
    let errors = 0;
    const results: any[] = [];

    for (const orderId of orderIds) {
      try {
        const financial = await this.calculateOrderFinancials(orderId);
        results.push({ orderId, success: true, data: financial });
        processed++;
      } catch (error: any) {
        results.push({ orderId, success: false, error: error.message });
        errors++;
      }
    }

    await logActivity({
      action: 'BULK_FINANCIAL_CALCULATION',
      entity: 'financial',
      description: `Cálculo em lote: ${processed} processados, ${errors} erros`
    });

    return { processed, errors, results };
  }

  /**
   * Obter métricas de performance financeira
   */
  async getPerformanceMetrics(filters?: {
    startDate?: Date;
    endDate?: Date;
    storeId?: number;
  }): Promise<{
    totalOrders: number;
    averageOrderValue: number;
    averageProfit: number;
    averageProfitMargin: number;
    topPerformingProducts: any[];
    monthlyTrends: any[];
  }> {
    const where: any = {};
    
    if (filters?.startDate || filters?.endDate || filters?.storeId) {
      where.order = {
        ...(filters.startDate || filters.endDate ? {
          dateCreated: {
            ...(filters.startDate && { gte: filters.startDate }),
            ...(filters.endDate && { lte: filters.endDate }),
          }
        } : {}),
        ...(filters.storeId && { storeId: filters.storeId }),
      };
    }

    const financials = await prisma.orderFinancial.findMany({
      where,
      include: {
        order: {
          include: {
            items: true,
            store: true
          }
        }
      }
    });

    const totalOrders = financials.length;
    const totalRevenue = financials.reduce((sum, f) => sum + parseFloat(f.totalRevenue.toString()), 0);
    const totalProfit = financials.reduce((sum, f) => sum + parseFloat(f.profit.toString()), 0);

    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const averageProfit = totalOrders > 0 ? totalProfit / totalOrders : 0;
    const averageProfitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

    // Produtos mais lucrativos
    const productProfits: Record<string, { profit: number; count: number; name: string }> = {};
    
    financials.forEach(financial => {
      financial.order.items.forEach(item => {
        const key = item.productId || item.name;
        if (!productProfits[key]) {
          productProfits[key] = { profit: 0, count: 0, name: item.name };
        }
        const itemProfit = parseFloat(financial.profit.toString()) * (item.quantity / financial.order.items.reduce((sum, i) => sum + i.quantity, 0));
        productProfits[key].profit += itemProfit;
        productProfits[key].count += item.quantity;
      });
    });

    const topPerformingProducts = Object.entries(productProfits)
      .map(([id, data]) => ({ productId: id, ...data, averageProfit: data.profit / data.count }))
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 10);

    // Tendências mensais
    const monthlyData: Record<string, { revenue: number; profit: number; orders: number }> = {};
    
    financials.forEach(financial => {
      const month = financial.order.dateCreated.toISOString().substring(0, 7); // YYYY-MM
      if (!monthlyData[month]) {
        monthlyData[month] = { revenue: 0, profit: 0, orders: 0 };
      }
      monthlyData[month].revenue += parseFloat(financial.totalRevenue.toString());
      monthlyData[month].profit += parseFloat(financial.profit.toString());
      monthlyData[month].orders += 1;
    });

    const monthlyTrends = Object.entries(monthlyData)
      .map(([month, data]) => ({
        month,
        ...data,
        profitMargin: data.revenue > 0 ? (data.profit / data.revenue) * 100 : 0
      }))
      .sort((a, b) => a.month.localeCompare(b.month));

    return {
      totalOrders,
      averageOrderValue,
      averageProfit,
      averageProfitMargin,
      topPerformingProducts,
      monthlyTrends
    };
  }

  /**
   * Atualizar configuração de custos
   */
  async updateCostConfiguration(
    storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO',
    config: {
      productCostPercentage?: number;
      shippingCostPerKg?: number;
      minShippingCost?: number;
      packagingCostPerItem?: number;
      handlingFee?: number;
      customsPercentage?: number;
    }
  ) {
    const configKey = `cost_config_${storeIdentifier}`;
    const currentConfig = await this.getCostConfiguration(storeIdentifier);
    const newConfig = { ...currentConfig, ...config };

    await prisma.config.upsert({
      where: { key: configKey },
      create: {
        key: configKey,
        value: JSON.stringify(newConfig),
        description: `Configuração de custos para loja ${storeIdentifier}`,
        category: 'financial'
      },
      update: {
        value: JSON.stringify(newConfig)
      }
    });

    await logActivity({
      action: 'UPDATE_COST_CONFIG',
      entity: 'config',
      description: `Configuração de custos atualizada para loja ${storeIdentifier}`
    });

    return newConfig;
  }
}

export const financialService = new FinancialService();

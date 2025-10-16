import { prisma } from '../config/database';

export interface AdvancedOrderFilters {
  // Filtros básicos
  status?: string[];
  storeId?: number[];
  
  // Filtros de data
  dateFrom?: Date;
  dateTo?: Date;
  dateType?: 'created' | 'updated' | 'shipped' | 'delivered';
  
  // Filtros de cliente
  customerEmail?: string;
  customerName?: string;
  customerPhone?: string;
  
  // Filtros de endereço
  shippingCountry?: string[];
  shippingState?: string[];
  shippingCity?: string;
  
  // Filtros financeiros
  totalMin?: number;
  totalMax?: number;
  currency?: string[];
  
  // Filtros de produto
  productName?: string;
  productSku?: string;
  
  // Filtros de envio
  shippingMethod?: string[];
  trackingNumber?: string;
  
  // Filtros de pagamento
  paymentMethod?: string[];
  paymentStatus?: string[];
  
  // Filtros avançados
  hasNotes?: boolean;
  hasDeclaration?: boolean;
  hasPackslip?: boolean;
  hasLabel?: boolean;
  
  // Paginação e ordenação
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export class AdvancedFiltersService {
  /**
   * Filtrar pedidos com critérios avançados
   */
  async filterOrders(filters: AdvancedOrderFilters) {
    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    // Construir condições WHERE
    const where: any = {};

    // Filtros básicos
    if (filters.status && filters.status.length > 0) {
      where.status = { in: filters.status };
    }

    if (filters.storeId && filters.storeId.length > 0) {
      where.storeId = { in: filters.storeId };
    }

    // Filtros de data
    if (filters.dateFrom || filters.dateTo) {
      const dateField = this.getDateField(filters.dateType || 'created');
      where[dateField] = {
        ...(filters.dateFrom && { gte: filters.dateFrom }),
        ...(filters.dateTo && { lte: filters.dateTo })
      };
    }

    // Filtros de cliente
    if (filters.customerEmail) {
      where.customerEmail = { contains: filters.customerEmail };
    }

    if (filters.customerName) {
      where.OR = [
        { billingFirstName: { contains: filters.customerName } },
        { billingLastName: { contains: filters.customerName } },
        { shippingFirstName: { contains: filters.customerName } },
        { shippingLastName: { contains: filters.customerName } }
      ];
    }

    if (filters.customerPhone) {
      where.customerPhone = { contains: filters.customerPhone };
    }

    // Filtros de endereço
    if (filters.shippingCountry && filters.shippingCountry.length > 0) {
      where.shippingCountry = { in: filters.shippingCountry };
    }

    if (filters.shippingState && filters.shippingState.length > 0) {
      where.shippingState = { in: filters.shippingState };
    }

    if (filters.shippingCity) {
      where.shippingCity = { contains: filters.shippingCity };
    }

    // Filtros financeiros
    if (filters.totalMin !== undefined || filters.totalMax !== undefined) {
      where.total = {
        ...(filters.totalMin !== undefined && { gte: filters.totalMin }),
        ...(filters.totalMax !== undefined && { lte: filters.totalMax })
      };
    }

    if (filters.currency && filters.currency.length > 0) {
      where.currency = { in: filters.currency };
    }

    // Filtros de produto
    if (filters.productName || filters.productSku) {
      where.items = {
        some: {
          ...(filters.productName && { 
            name: { contains: filters.productName } 
          }),
          ...(filters.productSku && { 
            sku: { contains: filters.productSku } 
          })
        }
      };
    }

    // Filtros de envio - removido pois campo não existe no schema

    if (filters.trackingNumber) {
      where.packageLabels = {
        some: {
          trackingCode: { contains: filters.trackingNumber }
        }
      };
    }

    // Filtros de pagamento
    if (filters.paymentMethod && filters.paymentMethod.length > 0) {
      where.paymentMethod = { in: filters.paymentMethod };
    }

    // Filtros avançados
    if (filters.hasNotes === true) {
      where.customerNote = { not: null };
    } else if (filters.hasNotes === false) {
      where.customerNote = null;
    }

    if (filters.hasDeclaration === true) {
      where.declarations = { some: {} };
    } else if (filters.hasDeclaration === false) {
      where.declarations = { none: {} };
    }

    if (filters.hasPackslip === true) {
      where.packslips = { some: {} };
    } else if (filters.hasPackslip === false) {
      where.packslips = { none: {} };
    }

    if (filters.hasLabel === true) {
      where.packageLabels = { some: {} };
    } else if (filters.hasLabel === false) {
      where.packageLabels = { none: {} };
    }

    // Ordenação
    const orderBy = this.buildOrderBy(filters.sortBy, filters.sortOrder);

    // Executar consulta
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          store: true,
          items: true,
          declarations: true,
          packslips: true,
          packageLabels: true,
          financials: true
        },
        orderBy,
        skip,
        take: limit
      }),
      prisma.order.count({ where })
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Obter opções de filtro disponíveis
   */
  async getFilterOptions() {
    const [
      statuses,
      stores,
      countries,
      states,
      currencies,
      shippingMethods,
      paymentMethods
    ] = await Promise.all([
      // Status únicos
      prisma.order.groupBy({
        by: ['status'],
        _count: { status: true }
      }),
      
      // Lojas
      prisma.store.findMany({
        select: { id: true, name: true }
      }),
      
      // Países
      prisma.order.groupBy({
        by: ['shippingCountry'],
        where: { shippingCountry: { not: null } },
        _count: { shippingCountry: true }
      }),
      
      // Estados
      prisma.order.groupBy({
        by: ['shippingState'],
        where: { shippingState: { not: null } },
        _count: { shippingState: true }
      }),
      
      // Moedas
      prisma.order.groupBy({
        by: ['currency'],
        _count: { currency: true }
      }),
      
      // Métodos de envio - removido pois campo não existe no schema
      Promise.resolve([]),
      
      // Métodos de pagamento
      prisma.order.groupBy({
        by: ['paymentMethod'],
        where: { paymentMethod: { not: null } },
        _count: { paymentMethod: true }
      })
    ]);

    return {
      statuses: statuses.map(s => ({ value: s.status, count: s._count.status })),
      stores: stores.map(s => ({ value: s.id, label: s.name })),
      countries: countries.map(c => ({ value: c.shippingCountry, count: c._count.shippingCountry })),
      states: states.map(s => ({ value: s.shippingState, count: s._count.shippingState })),
      currencies: currencies.map(c => ({ value: c.currency, count: c._count.currency })),
      shippingMethods: [],
      paymentMethods: paymentMethods.map(p => ({ 
        value: p.paymentMethod, 
        count: p._count?.paymentMethod || 0 
      }))
    };
  }

  /**
   * Busca rápida de pedidos
   */
  async quickSearch(query: string, limit: number = 20) {
    const searchTerms = query.split(' ').filter(term => term.length > 0);
    
    const orders = await prisma.order.findMany({
      where: {
        OR: [
          // Buscar por número do pedido
          { orderNumber: { contains: query } },
          
          // Buscar por email do cliente
          { customerEmail: { contains: query } },
          
          // Buscar por nome do cliente
          ...searchTerms.flatMap(term => [
            { billingFirstName: { contains: term } },
            { billingLastName: { contains: term } },
            { shippingFirstName: { contains: term } },
            { shippingLastName: { contains: term } }
          ]),
          
          // Buscar por código de rastreamento
          {
            packageLabels: {
              some: {
                trackingCode: { contains: query }
              }
            }
          },
          
          // Buscar por produtos
          {
            items: {
              some: {
                OR: [
                  { name: { contains: query } },
                  { sku: { contains: query } }
                ]
              }
            }
          }
        ]
      },
      include: {
        store: true,
        items: true,
        packageLabels: true
      },
      orderBy: { dateCreated: 'desc' },
      take: limit
    });

    return orders;
  }

  /**
   * Obter estatísticas dos filtros aplicados
   */
  async getFilterStats(filters: AdvancedOrderFilters) {
    // Remover paginação para estatísticas
    const { page, limit, sortBy, sortOrder, ...statsFilters } = filters;
    
    const result = await this.filterOrders({ ...statsFilters, limit: 999999 });
    const orders = result.orders;

    const totalValue = orders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0);
    const averageValue = orders.length > 0 ? totalValue / orders.length : 0;

    const statusCounts = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const countryCounts = orders.reduce((acc, order) => {
      const country = order.shippingCountry || 'Unknown';
      acc[country] = (acc[country] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalOrders: orders.length,
      totalValue,
      averageValue,
      statusBreakdown: statusCounts,
      countryBreakdown: countryCounts
    };
  }

  private getDateField(dateType: string): string {
    switch (dateType) {
      case 'updated': return 'dateModified';
      case 'shipped': return 'dateShipped';
      case 'delivered': return 'dateDelivered';
      default: return 'dateCreated';
    }
  }

  private buildOrderBy(sortBy?: string, sortOrder: 'asc' | 'desc' = 'desc'): any {
    switch (sortBy) {
      case 'orderNumber':
        return { orderNumber: sortOrder };
      case 'customer':
        return { customerEmail: sortOrder };
      case 'total':
        return { total: sortOrder };
      case 'status':
        return { status: sortOrder };
      case 'updated':
        return { dateModified: sortOrder };
      default:
        return { dateCreated: sortOrder };
    }
  }
}

export const advancedFiltersService = new AdvancedFiltersService();

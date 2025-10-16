import { FastifyRequest, FastifyReply } from 'fastify';
import { reportsService } from '../services/reports.service';

interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export class ReportsController {
  /**
   * Gerar relatório de pedidos
   */
  async generateOrdersReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const filters = this.parseFilters(request.query as any);
      const report = await reportsService.generateOrdersReport(filters);

      reply.send({
        success: true,
        data: report
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Gerar relatório financeiro
   */
  async generateFinancialReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const filters = this.parseFilters(request.query as any);
      const report = await reportsService.generateFinancialReport(filters);

      reply.send({
        success: true,
        data: report
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Gerar relatório de envios
   */
  async generateShippingReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const filters = this.parseFilters(request.query as any);
      const report = await reportsService.generateShippingReport(filters);

      reply.send({
        success: true,
        data: report
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Gerar relatório de clientes
   */
  async generateCustomersReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const filters = this.parseFilters(request.query as any);
      const report = await reportsService.generateCustomersReport(filters);

      reply.send({
        success: true,
        data: report
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Criar configuração de relatório
   */
  async createReportConfig(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const data = request.body as any;
      const config = await reportsService.createReportConfig({
        ...data,
        createdBy: request.user?.email
      });

      reply.code(201).send({
        success: true,
        data: config
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Listar configurações de relatórios
   */
  async getReportConfigs(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const configs = await reportsService.getReportConfigs();

      reply.send({
        success: true,
        data: configs
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Executar relatório por configuração
   */
  async executeReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const report = await reportsService.executeReport(parseInt(id));

      reply.send({
        success: true,
        data: report
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Exportar relatório para CSV
   */
  async exportReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { type } = request.params as { type: string };
      const filters = this.parseFilters(request.query as any);
      
      const csvReport = await reportsService.exportReportToCSV(type, filters);

      reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="${csvReport.filename}"`)
        .send(csvReport.content);
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter estatísticas de relatórios
   */
  async getReportsStats(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const stats = await reportsService.getReportsStats();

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
   * Gerar relatório personalizado
   */
  async generateCustomReport(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { reportType, filters, groupBy, orderBy } = request.body as any;
      
      let report;
      switch (reportType) {
        case 'orders':
          report = await reportsService.generateOrdersReport(filters);
          break;
        case 'financial':
          report = await reportsService.generateFinancialReport(filters);
          break;
        case 'shipping':
          report = await reportsService.generateShippingReport(filters);
          break;
        case 'customers':
          report = await reportsService.generateCustomersReport(filters);
          break;
        default:
          throw new Error(`Tipo de relatório não suportado: ${reportType}`);
      }

      // Aplicar agrupamento e ordenação se especificados
      if (groupBy || orderBy) {
        report.data = this.processReportData(report.data, groupBy, orderBy);
      }

      reply.send({
        success: true,
        data: report
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter tipos de relatórios disponíveis
   */
  async getReportTypes(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const reportTypes = [
        {
          type: 'orders',
          name: 'Relatório de Pedidos',
          description: 'Relatório detalhado de todos os pedidos com filtros por data, status, cliente, etc.',
          filters: ['dateFrom', 'dateTo', 'status', 'country', 'state', 'customerId', 'storeId']
        },
        {
          type: 'financial',
          name: 'Relatório Financeiro',
          description: 'Análise de receitas, despesas e lucros com breakdown por categoria.',
          filters: ['dateFrom', 'dateTo']
        },
        {
          type: 'shipping',
          name: 'Relatório de Envios',
          description: 'Histórico de etiquetas, custos de envio e performance por transportadora.',
          filters: ['dateFrom', 'dateTo', 'carrier', 'status']
        },
        {
          type: 'customers',
          name: 'Relatório de Clientes',
          description: 'Análise de clientes, comportamento de compra e segmentação.',
          filters: ['dateFrom', 'dateTo', 'country', 'state']
        }
      ];

      reply.send({
        success: true,
        data: reportTypes
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Parsear filtros da query string
   */
  private parseFilters(query: any) {
    const filters: any = {};

    if (query.dateFrom) filters.dateFrom = new Date(query.dateFrom);
    if (query.dateTo) filters.dateTo = new Date(query.dateTo);
    if (query.status) filters.status = query.status;
    if (query.country) filters.country = query.country;
    if (query.state) filters.state = query.state;
    if (query.carrier) filters.carrier = query.carrier;
    if (query.customerId) filters.customerId = parseInt(query.customerId);
    if (query.storeId) filters.storeId = parseInt(query.storeId);
    if (query.productId) filters.productId = parseInt(query.productId);

    return filters;
  }

  /**
   * Processar dados do relatório (agrupamento e ordenação)
   */
  private processReportData(data: any[], groupBy?: string[], orderBy?: any[]) {
    let processedData = [...data];

    // Aplicar ordenação
    if (orderBy && orderBy.length > 0) {
      processedData.sort((a, b) => {
        for (const sort of orderBy) {
          const aVal = a[sort.field];
          const bVal = b[sort.field];
          
          if (aVal < bVal) return sort.direction === 'asc' ? -1 : 1;
          if (aVal > bVal) return sort.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    // Aplicar agrupamento (implementação básica)
    if (groupBy && groupBy.length > 0) {
      const grouped = processedData.reduce((acc, item) => {
        const key = groupBy.map(field => item[field]).join('|');
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(item);
        return acc;
      }, {} as Record<string, any[]>);

      processedData = Object.entries(grouped).map(([key, items]) => ({
        groupKey: key,
        items,
        count: Array.isArray(items) ? items.length : 0
      }));
    }

    return processedData;
  }
}

export const reportsController = new ReportsController();

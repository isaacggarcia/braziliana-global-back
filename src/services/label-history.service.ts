import { PrismaClient } from '@prisma/client';
import { logActivity } from '../utils/logger';

const prisma = new PrismaClient();

interface LabelHistoryEntry {
  id?: number;
  orderId: number;
  labelId: string;
  labelType: string;
  trackingNumber?: string;
  carrier: string;
  status: 'created' | 'printed' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
  cost?: number;
  weight?: number;
  dimensions?: string;
  shippingAddress: string;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
  metadata?: any;
}

interface LabelHistoryFilters {
  orderId?: number;
  labelType?: string;
  carrier?: string;
  status?: string;
  trackingNumber?: string;
  dateFrom?: Date;
  dateTo?: Date;
  createdBy?: string;
}

export class LabelHistoryService {
  /**
   * Criar entrada no histórico de etiquetas
   */
  async createLabelHistory(data: LabelHistoryEntry) {
    const historyId = `label_history_${Date.now()}`;
    
    const history = await prisma.config.create({
      data: {
        key: historyId,
        value: JSON.stringify({
          type: 'label_history',
          ...data,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })
      }
    });

    await logActivity({
      action: 'CREATE_LABEL_HISTORY',
      entity: 'label_history',
      entityId: history.id.toString(),
      description: `Histórico de etiqueta criado: ${data.labelId} - ${data.carrier}`
    });

    return {
      id: history.id,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  /**
   * Listar histórico de etiquetas
   */
  async getLabelHistory(filters?: LabelHistoryFilters, page: number = 1, limit: number = 50) {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'label_history_' }
      }
    });

    let histories = configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(history => history.type === 'label_history');

    // Aplicar filtros
    if (filters?.orderId) {
      histories = histories.filter(h => h.orderId === filters.orderId);
    }
    if (filters?.labelType) {
      histories = histories.filter(h => h.labelType === filters.labelType);
    }
    if (filters?.carrier) {
      histories = histories.filter(h => h.carrier === filters.carrier);
    }
    if (filters?.status) {
      histories = histories.filter(h => h.status === filters.status);
    }
    if (filters?.trackingNumber) {
      histories = histories.filter(h => 
        h.trackingNumber?.includes(filters.trackingNumber!)
      );
    }
    if (filters?.createdBy) {
      histories = histories.filter(h => h.createdBy === filters.createdBy);
    }
    if (filters?.dateFrom) {
      histories = histories.filter(h => 
        new Date(h.createdAt) >= filters.dateFrom!
      );
    }
    if (filters?.dateTo) {
      histories = histories.filter(h => 
        new Date(h.createdAt) <= filters.dateTo!
      );
    }

    // Ordenar por data de criação (mais recente primeiro)
    histories.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // Paginação
    const total = histories.length;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedHistories = histories.slice(startIndex, endIndex);

    return {
      data: paginatedHistories,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Obter histórico de uma etiqueta específica
   */
  async getLabelHistoryById(id: number) {
    const config = await prisma.config.findUnique({ where: { id } });
    if (!config) return null;

    const data = JSON.parse(config.value);
    return {
      id: config.id,
      ...data
    };
  }

  /**
   * Atualizar status de etiqueta no histórico
   */
  async updateLabelStatus(id: number, status: string, metadata?: any) {
    const existing = await prisma.config.findUnique({ where: { id } });
    if (!existing) throw new Error('Histórico de etiqueta não encontrado');

    const currentData = JSON.parse(existing.value);
    const updatedData = {
      ...currentData,
      status,
      metadata: metadata ? { ...currentData.metadata, ...metadata } : currentData.metadata,
      updatedAt: new Date().toISOString()
    };

    const history = await prisma.config.update({
      where: { id },
      data: {
        value: JSON.stringify(updatedData)
      }
    });

    await logActivity({
      action: 'UPDATE_LABEL_STATUS',
      entity: 'label_history',
      entityId: id.toString(),
      description: `Status da etiqueta atualizado: ${updatedData.labelId} - ${status}`
    });

    return {
      id: history.id,
      ...updatedData
    };
  }

  /**
   * Obter histórico por número de rastreamento
   */
  async getLabelHistoryByTracking(trackingNumber: string) {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'label_history_' }
      }
    });

    const histories = configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(history => 
      history.type === 'label_history' && 
      history.trackingNumber === trackingNumber
    );

    return histories.length > 0 ? histories[0] : null;
  }

  /**
   * Obter histórico por pedido
   */
  async getLabelHistoryByOrder(orderId: number) {
    return this.getLabelHistory({ orderId });
  }

  /**
   * Estatísticas do histórico de etiquetas
   */
  async getLabelHistoryStats() {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'label_history_' }
      }
    });

    const histories = configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(history => history.type === 'label_history');

    const totalLabels = histories.length;
    
    // Estatísticas por status
    const statusStats = histories.reduce((acc, history) => {
      const status = history.status || 'unknown';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Estatísticas por transportadora
    const carrierStats = histories.reduce((acc, history) => {
      const carrier = history.carrier || 'unknown';
      acc[carrier] = (acc[carrier] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Estatísticas por tipo de etiqueta
    const typeStats = histories.reduce((acc, history) => {
      const type = history.labelType || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Custo total
    const totalCost = histories.reduce((sum, history) => {
      return sum + (history.cost || 0);
    }, 0);

    // Estatísticas por mês (últimos 12 meses)
    const monthlyStats = this.getMonthlyStats(histories);

    return {
      totalLabels,
      totalCost,
      statusStats: Object.entries(statusStats).map(([status, count]) => ({
        status,
        count
      })),
      carrierStats: Object.entries(carrierStats).map(([carrier, count]) => ({
        carrier,
        count
      })),
      typeStats: Object.entries(typeStats).map(([type, count]) => ({
        type,
        count
      })),
      monthlyStats
    };
  }

  /**
   * Estatísticas mensais
   */
  private getMonthlyStats(histories: any[]) {
    const now = new Date();
    const monthlyData: Record<string, { count: number; cost: number }> = {};

    // Inicializar últimos 12 meses
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthlyData[key] = { count: 0, cost: 0 };
    }

    // Agrupar dados por mês
    histories.forEach(history => {
      const date = new Date(history.createdAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (monthlyData[key]) {
        monthlyData[key].count++;
        monthlyData[key].cost += history.cost || 0;
      }
    });

    return Object.entries(monthlyData).map(([month, data]) => ({
      month,
      count: data.count,
      cost: data.cost
    }));
  }

  /**
   * Deletar entrada do histórico
   */
  async deleteLabelHistory(id: number) {
    const config = await prisma.config.findUnique({ where: { id } });
    if (!config) throw new Error('Histórico de etiqueta não encontrado');

    const data = JSON.parse(config.value);
    
    await prisma.config.delete({ where: { id } });

    await logActivity({
      action: 'DELETE_LABEL_HISTORY',
      entity: 'label_history',
      entityId: id.toString(),
      description: `Histórico de etiqueta deletado: ${data.labelId || 'N/A'}`
    });
  }

  /**
   * Exportar histórico para CSV
   */
  async exportLabelHistory(filters?: LabelHistoryFilters) {
    const { data: histories } = await this.getLabelHistory(filters, 1, 10000);
    
    const csvHeaders = [
      'ID',
      'Order ID',
      'Label ID',
      'Label Type',
      'Tracking Number',
      'Carrier',
      'Status',
      'Cost',
      'Weight',
      'Dimensions',
      'Shipping Address',
      'Created By',
      'Created At',
      'Updated At'
    ];

    const csvRows = histories.map(history => [
      history.id,
      history.orderId,
      history.labelId,
      history.labelType,
      history.trackingNumber || '',
      history.carrier,
      history.status,
      history.cost || 0,
      history.weight || '',
      history.dimensions || '',
      history.shippingAddress,
      history.createdBy || '',
      history.createdAt,
      history.updatedAt
    ]);

    return {
      headers: csvHeaders,
      rows: csvRows
    };
  }
}

export const labelHistoryService = new LabelHistoryService();

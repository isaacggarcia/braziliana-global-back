import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface PickupPointData {
  name: string;
  address: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  phone?: string;
  email?: string;
  contactName?: string;
  workingHours?: any;
  latitude?: number;
  longitude?: number;
  maxPackages?: number;
  maxWeight?: number;
}

export interface PickupRequestData {
  orderId?: number;
  pickupPointId?: number;
  scheduledDate?: Date;
  scheduledTime?: string;
  requesterName?: string;
  requesterEmail?: string;
  requesterPhone?: string;
  notes?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
}

export class PickupPointsService {
  /**
   * Criar novo ponto de coleta
   */
  async createPickupPoint(data: PickupPointData) {
    const pickupPoint = await prisma.pickupPoint.create({
      data: {
        name: data.name,
        address: data.address,
        city: data.city,
        state: data.state,
        zip: data.zip,
        country: data.country || 'BR',
        phone: data.phone,
        email: data.email,
        contactName: data.contactName,
        workingHours: data.workingHours,
        latitude: data.latitude,
        longitude: data.longitude,
        maxPackages: data.maxPackages,
        maxWeight: data.maxWeight,
        isActive: true
      }
    });

    await logActivity({
      action: 'CREATE_PICKUP_POINT',
      entity: 'pickup_point',
      entityId: pickupPoint.id.toString(),
      description: `Ponto de coleta criado: ${data.name}`
    });

    return pickupPoint;
  }

  /**
   * Listar pontos de coleta
   */
  async getPickupPoints(filters?: {
    isActive?: boolean;
    city?: string;
    state?: string;
    country?: string;
  }) {
    const where: any = {};

    if (filters?.isActive !== undefined) {
      where.isActive = filters.isActive;
    }
    if (filters?.city) {
      where.city = { contains: filters.city, mode: 'insensitive' };
    }
    if (filters?.state) {
      where.state = filters.state;
    }
    if (filters?.country) {
      where.country = filters.country;
    }

    return prisma.pickupPoint.findMany({
      where,
      include: {
        pickupRequests: {
          where: { status: { not: 'cancelled' } },
          orderBy: { createdAt: 'desc' },
          take: 5
        }
      },
      orderBy: { name: 'asc' }
    });
  }

  /**
   * Obter ponto de coleta por ID
   */
  async getPickupPointById(id: number) {
    return prisma.pickupPoint.findUnique({
      where: { id },
      include: {
        pickupRequests: {
          include: {
            order: {
              select: {
                id: true,
                orderNumber: true,
                customerEmail: true,
                total: true,
                status: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });
  }

  /**
   * Atualizar ponto de coleta
   */
  async updatePickupPoint(id: number, data: Partial<PickupPointData>) {
    const pickupPoint = await prisma.pickupPoint.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date()
      }
    });

    await logActivity({
      action: 'UPDATE_PICKUP_POINT',
      entity: 'pickup_point',
      entityId: id.toString(),
      description: `Ponto de coleta atualizado: ${pickupPoint.name}`
    });

    return pickupPoint;
  }

  /**
   * Deletar ponto de coleta
   */
  async deletePickupPoint(id: number) {
    const pickupPoint = await prisma.pickupPoint.findUnique({
      where: { id }
    });

    if (!pickupPoint) {
      throw new Error('Ponto de coleta não encontrado');
    }

    // Verificar se há solicitações pendentes
    const pendingRequests = await prisma.pickupRequest.count({
      where: {
        pickupPointId: id,
        status: { in: ['pending', 'scheduled'] }
      }
    });

    if (pendingRequests > 0) {
      throw new Error('Não é possível deletar ponto de coleta com solicitações pendentes');
    }

    await prisma.pickupPoint.delete({
      where: { id }
    });

    await logActivity({
      action: 'DELETE_PICKUP_POINT',
      entity: 'pickup_point',
      entityId: id.toString(),
      description: `Ponto de coleta deletado: ${pickupPoint.name}`
    });
  }

  /**
   * Criar solicitação de pickup
   */
  async createPickupRequest(data: PickupRequestData) {
    // Gerar código de rastreamento único
    const trackingCode = `PU${Date.now()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

    const pickupRequest = await prisma.pickupRequest.create({
      data: {
        orderId: data.orderId,
        pickupPointId: data.pickupPointId,
        status: 'pending',
        priority: data.priority || 'normal',
        scheduledDate: data.scheduledDate,
        scheduledTime: data.scheduledTime,
        requesterName: data.requesterName,
        requesterEmail: data.requesterEmail,
        requesterPhone: data.requesterPhone,
        notes: data.notes,
        trackingCode
      },
      include: {
        order: true,
        pickupPoint: true
      }
    });

    await logActivity({
      action: 'CREATE_PICKUP_REQUEST',
      entity: 'pickup_request',
      entityId: pickupRequest.id.toString(),
      description: `Solicitação de pickup criada: ${trackingCode}`
    });

    return pickupRequest;
  }

  /**
   * Listar solicitações de pickup
   */
  async getPickupRequests(filters?: {
    status?: string;
    pickupPointId?: number;
    orderId?: number;
    startDate?: Date;
    endDate?: Date;
    priority?: string;
  }) {
    const where: any = {};

    if (filters?.status) {
      where.status = filters.status;
    }
    if (filters?.pickupPointId) {
      where.pickupPointId = filters.pickupPointId;
    }
    if (filters?.orderId) {
      where.orderId = filters.orderId;
    }
    if (filters?.priority) {
      where.priority = filters.priority;
    }
    if (filters?.startDate || filters?.endDate) {
      where.scheduledDate = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate })
      };
    }

    return prisma.pickupRequest.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customerEmail: true,
            total: true,
            status: true,
            shippingAddress: true
          }
        },
        pickupPoint: true
      },
      orderBy: [
        { priority: 'desc' },
        { scheduledDate: 'asc' },
        { createdAt: 'desc' }
      ]
    });
  }

  /**
   * Atualizar status da solicitação de pickup
   */
  async updatePickupRequestStatus(id: number, status: string, notes?: string) {
    const pickupRequest = await prisma.pickupRequest.update({
      where: { id },
      data: {
        status,
        ...(notes && { internalNotes: notes }),
        updatedAt: new Date()
      },
      include: {
        order: true,
        pickupPoint: true
      }
    });

    await logActivity({
      action: 'UPDATE_PICKUP_STATUS',
      entity: 'pickup_request',
      entityId: id.toString(),
      description: `Status de pickup atualizado para: ${status}`
    });

    return pickupRequest;
  }

  /**
   * Agendar pickup
   */
  async schedulePickup(id: number, scheduledDate: Date, scheduledTime?: string) {
    const pickupRequest = await prisma.pickupRequest.update({
      where: { id },
      data: {
        status: 'scheduled',
        scheduledDate,
        scheduledTime,
        updatedAt: new Date()
      },
      include: {
        order: true,
        pickupPoint: true
      }
    });

    await logActivity({
      action: 'SCHEDULE_PICKUP',
      entity: 'pickup_request',
      entityId: id.toString(),
      description: `Pickup agendado para: ${scheduledDate.toLocaleDateString()}`
    });

    return pickupRequest;
  }

  /**
   * Obter estatísticas de pickup
   */
  async getPickupStatistics(filters?: {
    startDate?: Date;
    endDate?: Date;
    pickupPointId?: number;
  }) {
    const where: any = {};

    if (filters?.pickupPointId) {
      where.pickupPointId = filters.pickupPointId;
    }
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate })
      };
    }

    const [
      totalRequests,
      pendingRequests,
      scheduledRequests,
      completedRequests,
      cancelledRequests,
      statusBreakdown,
      priorityBreakdown
    ] = await Promise.all([
      prisma.pickupRequest.count({ where }),
      prisma.pickupRequest.count({ where: { ...where, status: 'pending' } }),
      prisma.pickupRequest.count({ where: { ...where, status: 'scheduled' } }),
      prisma.pickupRequest.count({ where: { ...where, status: 'delivered' } }),
      prisma.pickupRequest.count({ where: { ...where, status: 'cancelled' } }),
      prisma.pickupRequest.groupBy({
        by: ['status'],
        where,
        _count: { status: true }
      }),
      prisma.pickupRequest.groupBy({
        by: ['priority'],
        where,
        _count: { priority: true }
      })
    ]);

    return {
      totalRequests,
      pendingRequests,
      scheduledRequests,
      completedRequests,
      cancelledRequests,
      statusBreakdown: statusBreakdown.map(item => ({
        status: item.status,
        count: item._count.status
      })),
      priorityBreakdown: priorityBreakdown.map(item => ({
        priority: item.priority,
        count: item._count.priority
      }))
    };
  }

  /**
   * Encontrar pontos de coleta próximos
   */
  async findNearbyPickupPoints(latitude: number, longitude: number, radiusKm: number = 10) {
    // Cálculo simples de distância (para cálculo mais preciso, usar bibliotecas específicas)
    const pickupPoints = await prisma.pickupPoint.findMany({
      where: {
        isActive: true,
        latitude: { not: null },
        longitude: { not: null }
      }
    });

    const nearbyPoints = pickupPoints.filter(point => {
      if (!point.latitude || !point.longitude) return false;

      const distance = this.calculateDistance(
        latitude,
        longitude,
        parseFloat(point.latitude.toString()),
        parseFloat(point.longitude.toString())
      );

      return distance <= radiusKm;
    }).map(point => ({
      ...point,
      distance: this.calculateDistance(
        latitude,
        longitude,
        parseFloat(point.latitude!.toString()),
        parseFloat(point.longitude!.toString())
      )
    })).sort((a, b) => a.distance - b.distance);

    return nearbyPoints;
  }

  /**
   * Calcular distância entre dois pontos (fórmula de Haversine)
   */
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Raio da Terra em km
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI/180);
  }
}

export const pickupPointsService = new PickupPointsService();

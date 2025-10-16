import { FastifyRequest, FastifyReply } from 'fastify';
import { PickupPointsService, PickupPointData, PickupRequestData } from '../services/pickup-points.service';

export class PickupPointsController {
  private pickupService: PickupPointsService;

  constructor() {
    this.pickupService = new PickupPointsService();
  }

  /**
   * Criar ponto de coleta
   */
  async createPickupPoint(request: FastifyRequest, reply: FastifyReply) {
    try {
      const data = request.body as PickupPointData;
      const pickupPoint = await this.pickupService.createPickupPoint(data);

      reply.send({
        success: true,
        data: pickupPoint,
        message: 'Ponto de coleta criado com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar ponto de coleta',
        error: error.message
      });
    }
  }

  /**
   * Listar pontos de coleta
   */
  async getPickupPoints(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { isActive, city, state, country } = request.query as {
        isActive?: string;
        city?: string;
        state?: string;
        country?: string;
      };

      const filters: any = {};
      if (isActive !== undefined) filters.isActive = isActive === 'true';
      if (city) filters.city = city;
      if (state) filters.state = state;
      if (country) filters.country = country;

      const pickupPoints = await this.pickupService.getPickupPoints(filters);

      reply.send({
        success: true,
        data: pickupPoints,
        total: pickupPoints.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao listar pontos de coleta',
        error: error.message
      });
    }
  }

  /**
   * Obter ponto de coleta por ID
   */
  async getPickupPointById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const pickupPoint = await this.pickupService.getPickupPointById(parseInt(id));

      if (!pickupPoint) {
        reply.status(404).send({
          success: false,
          message: 'Ponto de coleta não encontrado'
        });
        return;
      }

      reply.send({
        success: true,
        data: pickupPoint
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter ponto de coleta',
        error: error.message
      });
    }
  }

  /**
   * Atualizar ponto de coleta
   */
  async updatePickupPoint(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const data = request.body as Partial<PickupPointData>;

      const pickupPoint = await this.pickupService.updatePickupPoint(parseInt(id), data);

      reply.send({
        success: true,
        data: pickupPoint,
        message: 'Ponto de coleta atualizado com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao atualizar ponto de coleta',
        error: error.message
      });
    }
  }

  /**
   * Deletar ponto de coleta
   */
  async deletePickupPoint(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      await this.pickupService.deletePickupPoint(parseInt(id));

      reply.send({
        success: true,
        message: 'Ponto de coleta deletado com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao deletar ponto de coleta',
        error: error.message
      });
    }
  }

  /**
   * Criar solicitação de pickup
   */
  async createPickupRequest(request: FastifyRequest, reply: FastifyReply) {
    try {
      const data = request.body as PickupRequestData;
      const pickupRequest = await this.pickupService.createPickupRequest(data);

      reply.send({
        success: true,
        data: pickupRequest,
        message: 'Solicitação de pickup criada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar solicitação de pickup',
        error: error.message
      });
    }
  }

  /**
   * Listar solicitações de pickup
   */
  async getPickupRequests(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { status, pickupPointId, orderId, startDate, endDate, priority } = request.query as {
        status?: string;
        pickupPointId?: string;
        orderId?: string;
        startDate?: string;
        endDate?: string;
        priority?: string;
      };

      const filters: any = {};
      if (status) filters.status = status;
      if (pickupPointId) filters.pickupPointId = parseInt(pickupPointId);
      if (orderId) filters.orderId = parseInt(orderId);
      if (priority) filters.priority = priority;
      if (startDate) filters.startDate = new Date(startDate);
      if (endDate) filters.endDate = new Date(endDate);

      const requests = await this.pickupService.getPickupRequests(filters);

      reply.send({
        success: true,
        data: requests,
        total: requests.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao listar solicitações de pickup',
        error: error.message
      });
    }
  }

  /**
   * Atualizar status da solicitação
   */
  async updatePickupStatus(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const { status, notes } = request.body as { status: string; notes?: string };

      const pickupRequest = await this.pickupService.updatePickupRequestStatus(
        parseInt(id),
        status,
        notes
      );

      reply.send({
        success: true,
        data: pickupRequest,
        message: 'Status atualizado com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao atualizar status',
        error: error.message
      });
    }
  }

  /**
   * Agendar pickup
   */
  async schedulePickup(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const { scheduledDate, scheduledTime } = request.body as {
        scheduledDate: string;
        scheduledTime?: string;
      };

      const pickupRequest = await this.pickupService.schedulePickup(
        parseInt(id),
        new Date(scheduledDate),
        scheduledTime
      );

      reply.send({
        success: true,
        data: pickupRequest,
        message: 'Pickup agendado com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao agendar pickup',
        error: error.message
      });
    }
  }

  /**
   * Obter estatísticas
   */
  async getPickupStatistics(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { startDate, endDate, pickupPointId } = request.query as {
        startDate?: string;
        endDate?: string;
        pickupPointId?: string;
      };

      const filters: any = {};
      if (startDate) filters.startDate = new Date(startDate);
      if (endDate) filters.endDate = new Date(endDate);
      if (pickupPointId) filters.pickupPointId = parseInt(pickupPointId);

      const stats = await this.pickupService.getPickupStatistics(filters);

      reply.send({
        success: true,
        data: stats
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter estatísticas',
        error: error.message
      });
    }
  }

  /**
   * Encontrar pontos próximos
   */
  async findNearbyPoints(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { latitude, longitude, radius } = request.body as {
        latitude: number;
        longitude: number;
        radius?: number;
      };

      const nearbyPoints = await this.pickupService.findNearbyPickupPoints(
        latitude,
        longitude,
        radius
      );

      reply.send({
        success: true,
        data: nearbyPoints,
        total: nearbyPoints.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao encontrar pontos próximos',
        error: error.message
      });
    }
  }
}

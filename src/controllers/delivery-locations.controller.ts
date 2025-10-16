import { FastifyRequest, FastifyReply } from 'fastify';
import { DeliveryLocationsService, DeliveryLocationData, DeliveryTimeConfig } from '../services/delivery-locations.service';

export class DeliveryLocationsController {
  private deliveryService: DeliveryLocationsService;

  constructor() {
    this.deliveryService = new DeliveryLocationsService();
  }

  /**
   * Criar localização de entrega
   */
  async createLocation(request: FastifyRequest, reply: FastifyReply) {
    try {
      const data = request.body as DeliveryLocationData;
      const location = await this.deliveryService.createDeliveryLocation(data);

      reply.send({
        success: true,
        data: location,
        message: 'Localização de entrega criada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar localização de entrega',
        error: error.message
      });
    }
  }

  /**
   * Listar localizações de entrega
   */
  async getLocations(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { isActive, country, state, city, serviceType } = request.query as {
        isActive?: string;
        country?: string;
        state?: string;
        city?: string;
        serviceType?: string;
      };

      const filters: any = {};
      if (isActive !== undefined) filters.isActive = isActive === 'true';
      if (country) filters.country = country;
      if (state) filters.state = state;
      if (city) filters.city = city;
      if (serviceType) filters.serviceType = serviceType;

      const locations = await this.deliveryService.getDeliveryLocations(filters);

      reply.send({
        success: true,
        data: locations,
        total: locations.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao listar localizações',
        error: error.message
      });
    }
  }

  /**
   * Obter localização por ID
   */
  async getLocationById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const location = await this.deliveryService.getDeliveryLocationById(parseInt(id));

      if (!location) {
        reply.status(404).send({
          success: false,
          message: 'Localização não encontrada'
        });
        return;
      }

      reply.send({
        success: true,
        data: location
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter localização',
        error: error.message
      });
    }
  }

  /**
   * Atualizar localização
   */
  async updateLocation(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const data = request.body as Partial<DeliveryLocationData>;

      const location = await this.deliveryService.updateDeliveryLocation(parseInt(id), data);

      reply.send({
        success: true,
        data: location,
        message: 'Localização atualizada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao atualizar localização',
        error: error.message
      });
    }
  }

  /**
   * Deletar localização
   */
  async deleteLocation(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      await this.deliveryService.deleteDeliveryLocation(parseInt(id));

      reply.send({
        success: true,
        message: 'Localização deletada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao deletar localização',
        error: error.message
      });
    }
  }

  /**
   * Criar configuração de prazo
   */
  async createTimeConfig(request: FastifyRequest, reply: FastifyReply) {
    try {
      const data = request.body as DeliveryTimeConfig;
      const config = await this.deliveryService.createDeliveryTimeConfig(data);

      reply.send({
        success: true,
        data: config,
        message: 'Configuração de prazo criada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar configuração de prazo',
        error: error.message
      });
    }
  }

  /**
   * Listar configurações de prazo
   */
  async getTimeConfigs(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { locationId, country, state, serviceType, isActive } = request.query as {
        locationId?: string;
        country?: string;
        state?: string;
        serviceType?: string;
        isActive?: string;
      };

      const filters: any = {};
      if (locationId) filters.locationId = parseInt(locationId);
      if (country) filters.country = country;
      if (state) filters.state = state;
      if (serviceType) filters.serviceType = serviceType;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const configs = await this.deliveryService.getDeliveryTimeConfigs(filters);

      reply.send({
        success: true,
        data: configs,
        total: configs.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao listar configurações',
        error: error.message
      });
    }
  }

  /**
   * Atualizar configuração de prazo
   */
  async updateTimeConfig(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const data = request.body as Partial<DeliveryTimeConfig>;

      const config = await this.deliveryService.updateDeliveryTimeConfig(parseInt(id), data);

      reply.send({
        success: true,
        data: config,
        message: 'Configuração atualizada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao atualizar configuração',
        error: error.message
      });
    }
  }

  /**
   * Deletar configuração de prazo
   */
  async deleteTimeConfig(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      await this.deliveryService.deleteDeliveryTimeConfig(parseInt(id));

      reply.send({
        success: true,
        message: 'Configuração deletada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao deletar configuração',
        error: error.message
      });
    }
  }

  /**
   * Calcular prazo de entrega
   */
  async calculateDeliveryTime(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { address, serviceType } = request.body as {
        address: {
          country: string;
          state?: string;
          city?: string;
          zip?: string;
        };
        serviceType?: string;
      };

      const deliveryTime = await this.deliveryService.calculateDeliveryTime(address, serviceType);

      reply.send({
        success: true,
        data: deliveryTime
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao calcular prazo',
        error: error.message
      });
    }
  }

  /**
   * Encontrar localizações próximas
   */
  async findNearbyLocations(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { latitude, longitude, radius } = request.body as {
        latitude: number;
        longitude: number;
        radius?: number;
      };

      const locations = await this.deliveryService.findNearbyLocations(
        latitude,
        longitude,
        radius
      );

      reply.send({
        success: true,
        data: locations,
        total: locations.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao encontrar localizações próximas',
        error: error.message
      });
    }
  }

  /**
   * Obter estatísticas
   */
  async getStatistics(request: FastifyRequest, reply: FastifyReply) {
    try {
      // Placeholder para estatísticas de localização
      const stats = { totalLocations: 0, activeLocations: 0, coverage: 0 };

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
}

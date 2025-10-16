import { FastifyRequest, FastifyReply } from 'fastify';
import { GeographicZonesService, GeographicZone } from '../services/geographic-zones.service';
import { logActivity } from '../utils/logger';

export class GeographicZonesController {
  private zonesService: GeographicZonesService;

  constructor() {
    this.zonesService = new GeographicZonesService();
  }

  /**
   * Criar nova zona geográfica
   */
  async createZone(request: FastifyRequest, reply: FastifyReply) {
    try {
      const zoneData = request.body as {
        name: string;
        description?: string;
        countries: string[];
        states?: string[];
        cities?: string[];
        postalCodes?: string[];
        shippingMethods: string[];
        deliveryTimeMin: number;
        deliveryTimeMax: number;
        priority?: number;
      };

      const zone = await this.zonesService.createZone(zoneData);

      reply.send({
        success: true,
        data: zone,
        message: 'Zona geográfica criada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar zona geográfica',
        error: error.message
      });
    }
  }

  /**
   * Listar todas as zonas
   */
  async getAllZones(request: FastifyRequest, reply: FastifyReply) {
    try {
      const zones = await this.zonesService.getAllZones();

      reply.send({
        success: true,
        data: zones,
        total: zones.length
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao listar zonas geográficas',
        error: error.message
      });
    }
  }

  /**
   * Obter zona por ID
   */
  async getZoneById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const zone = await this.zonesService.getZoneById(parseInt(id));

      if (!zone) {
        reply.status(404).send({
          success: false,
          message: 'Zona não encontrada'
        });
        return;
      }

      reply.send({
        success: true,
        data: zone
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter zona geográfica',
        error: error.message
      });
    }
  }

  /**
   * Atualizar zona geográfica
   */
  async updateZone(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const updateData = request.body as Partial<Omit<GeographicZone, 'id'>>;

      const zone = await this.zonesService.updateZone(parseInt(id), updateData);

      reply.send({
        success: true,
        data: zone,
        message: 'Zona geográfica atualizada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao atualizar zona geográfica',
        error: error.message
      });
    }
  }

  /**
   * Deletar zona geográfica
   */
  async deleteZone(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      await this.zonesService.deleteZone(parseInt(id));

      reply.send({
        success: true,
        message: 'Zona geográfica deletada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao deletar zona geográfica',
        error: error.message
      });
    }
  }

  /**
   * Encontrar zona para endereço
   */
  async findZoneForAddress(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { country, state, city, postalCode } = request.body as {
        country: string;
        state?: string;
        city?: string;
        postalCode?: string;
      };

      const result = await this.zonesService.findZoneForAddress({
        country,
        state,
        city,
        postalCode
      });

      reply.send({
        success: true,
        data: result
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao encontrar zona para endereço',
        error: error.message
      });
    }
  }

  /**
   * Obter estatísticas das zonas
   */
  async getZoneStatistics(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { startDate, endDate } = request.query as {
        startDate?: string;
        endDate?: string;
      };

      const filters: any = {};
      if (startDate) filters.startDate = new Date(startDate);
      if (endDate) filters.endDate = new Date(endDate);

      const stats = await this.zonesService.getZoneStatistics(filters);

      reply.send({
        success: true,
        data: stats
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter estatísticas das zonas',
        error: error.message
      });
    }
  }

  /**
   * Criar zonas padrão
   */
  async createDefaultZones(request: FastifyRequest, reply: FastifyReply) {
    try {
      const zones = await this.zonesService.createDefaultZones();

      reply.send({
        success: true,
        data: zones,
        message: `${zones.length} zonas padrão criadas com sucesso`
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar zonas padrão',
        error: error.message
      });
    }
  }

  /**
   * Testar correspondência de endereço
   */
  async testAddressMatch(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { addresses } = request.body as {
        addresses: Array<{
          country: string;
          state?: string;
          city?: string;
          postalCode?: string;
        }>;
      };

      const results: any[] = [];

      for (const address of addresses) {
        const match = await this.zonesService.findZoneForAddress(address);
        results.push({
          address,
          match
        });
      }

      reply.send({
        success: true,
        data: results
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao testar correspondência de endereços',
        error: error.message
      });
    }
  }
}

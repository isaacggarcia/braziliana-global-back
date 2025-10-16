import { FastifyRequest, FastifyReply } from 'fastify';
import { UPSStampsService, UPSShippingData } from '../services/ups-stamps.service';

export class UPSStampsController {
  private upsService: UPSStampsService;

  constructor() {
    this.upsService = new UPSStampsService();
  }

  /**
   * Obter taxas de envio
   */
  async getRates(request: FastifyRequest, reply: FastifyReply) {
    try {
      const shippingData = request.body as UPSShippingData;
      const rates = await this.upsService.getRates(shippingData);

      reply.send({
        success: true,
        data: rates
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter taxas de envio',
        error: error.message
      });
    }
  }

  /**
   * Criar etiqueta de envio
   */
  async createLabel(request: FastifyRequest, reply: FastifyReply) {
    try {
      const shippingData = request.body as UPSShippingData;
      const userId = (request as any).user?.id;

      const label = await this.upsService.createShippingLabel(shippingData, userId);

      reply.send({
        success: true,
        data: label,
        message: 'Etiqueta criada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar etiqueta',
        error: error.message
      });
    }
  }

  /**
   * Criar etiqueta a partir de pedido
   */
  async createLabelFromOrder(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { orderId } = request.params as { orderId: string };
      const { serviceType } = request.body as { serviceType?: string };
      const userId = (request as any).user?.id;

      const label = await this.upsService.createLabelFromOrder(
        parseInt(orderId),
        serviceType,
        userId
      );

      reply.send({
        success: true,
        data: label,
        message: 'Etiqueta criada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao criar etiqueta do pedido',
        error: error.message
      });
    }
  }

  /**
   * Rastrear pacote
   */
  async trackPackage(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { trackingNumber } = request.params as { trackingNumber: string };
      const trackingInfo = await this.upsService.trackPackage(trackingNumber);

      reply.send({
        success: true,
        data: trackingInfo
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao rastrear pacote',
        error: error.message
      });
    }
  }

  /**
   * Cancelar etiqueta
   */
  async cancelLabel(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { trackingNumber } = request.params as { trackingNumber: string };
      const userId = (request as any).user?.id;

      const cancelled = await this.upsService.cancelLabel(trackingNumber, userId);

      reply.send({
        success: true,
        data: { cancelled },
        message: 'Etiqueta cancelada com sucesso'
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao cancelar etiqueta',
        error: error.message
      });
    }
  }

  /**
   * Validar endereço
   */
  async validateAddress(request: FastifyRequest, reply: FastifyReply) {
    try {
      const address = request.body as {
        address1: string;
        address2?: string;
        city: string;
        state: string;
        zip: string;
        country: string;
      };

      const validation = await this.upsService.validateAddress(address);

      reply.send({
        success: true,
        data: validation
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao validar endereço',
        error: error.message
      });
    }
  }

  /**
   * Obter serviços disponíveis
   */
  async getServices(request: FastifyRequest, reply: FastifyReply) {
    try {
      const services = await this.upsService.getAvailableServices();

      reply.send({
        success: true,
        data: services
      });
    } catch (error: any) {
      reply.status(500).send({
        success: false,
        message: 'Erro ao obter serviços',
        error: error.message
      });
    }
  }
}

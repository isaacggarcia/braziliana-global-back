import { FastifyRequest, FastifyReply } from 'fastify';
import { numberingService } from '../services/numbering.service';

interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export class NumberingController {
  /**
   * Criar configuração de numeração
   */
  async createNumberingConfig(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const data = request.body as any;
      const config = await numberingService.createNumberingConfig(data);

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
   * Listar configurações de numeração
   */
  async getNumberingConfigs(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const query = request.query as any;
      
      const filters: any = {};
      if (query.name) filters.name = query.name;
      if (query.prefix) filters.prefix = query.prefix;
      if (query.entityType) filters.entityType = query.entityType;
      if (query.isActive !== undefined) filters.isActive = query.isActive === 'true';

      const configs = await numberingService.getNumberingConfigs(filters);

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
   * Obter configuração por ID
   */
  async getNumberingConfigById(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const config = await numberingService.getNumberingConfigById(parseInt(id));

      if (!config) {
        return reply.code(404).send({
          success: false,
          message: 'Configuração de numeração não encontrada'
        });
      }

      reply.send({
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
   * Atualizar configuração de numeração
   */
  async updateNumberingConfig(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const data = request.body as any;

      const config = await numberingService.updateNumberingConfig(parseInt(id), data);

      reply.send({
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
   * Deletar configuração de numeração
   */
  async deleteNumberingConfig(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      await numberingService.deleteNumberingConfig(parseInt(id));

      reply.send({
        success: true,
        message: 'Configuração de numeração deletada com sucesso'
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Gerar próximo número
   */
  async generateNextNumber(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const number = await numberingService.generateNextNumber(parseInt(id));

      reply.send({
        success: true,
        data: { number }
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Gerar próximo número por nome
   */
  async generateNextNumberByName(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { name } = request.params as { name: string };
      const number = await numberingService.generateNextNumberByName(name);

      reply.send({
        success: true,
        data: { number }
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Gerar próximo número por prefixo
   */
  async generateNextNumberByPrefix(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { prefix } = request.params as { prefix: string };
      const number = await numberingService.generateNextNumberByPrefix(prefix);

      reply.send({
        success: true,
        data: { number }
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Visualizar próximo número sem incrementar
   */
  async previewNextNumber(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const number = await numberingService.previewNextNumber(parseInt(id));

      reply.send({
        success: true,
        data: { number }
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Resetar numeração
   */
  async resetNumbering(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const { newStartNumber } = request.body as any;

      await numberingService.resetNumbering(parseInt(id), newStartNumber);

      reply.send({
        success: true,
        message: 'Numeração resetada com sucesso'
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Obter estatísticas de numeração
   */
  async getNumberingStats(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const stats = await numberingService.getNumberingStats();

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
   * Criar configurações padrão
   */
  async createDefaultConfigs(request: AuthenticatedRequest, reply: FastifyReply) {
    try {
      const configs = await numberingService.createDefaultConfigs();

      reply.send({
        success: true,
        data: configs,
        message: `${configs.length} configurações padrão criadas`
      });
    } catch (error: any) {
      reply.code(500).send({
        success: false,
        message: error.message
      });
    }
  }
}

export const numberingController = new NumberingController();

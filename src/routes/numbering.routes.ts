import { FastifyInstance } from 'fastify';
import { numberingController } from '../controllers/numbering.controller';

export async function numberingRoutes(fastify: FastifyInstance) {
  // Criar configuração
  fastify.post('/', numberingController.createNumberingConfig.bind(numberingController) as any);

  // Listar configurações
  fastify.get('/', numberingController.getNumberingConfigs.bind(numberingController) as any);

  // Obter estatísticas
  fastify.get('/stats', numberingController.getNumberingStats.bind(numberingController) as any);

  // Criar configurações padrão
  fastify.post('/defaults', numberingController.createDefaultConfigs.bind(numberingController) as any);

  // Obter configuração por ID
  fastify.get('/:id', numberingController.getNumberingConfigById.bind(numberingController) as any);

  // Atualizar configuração
  fastify.put('/:id', numberingController.updateNumberingConfig.bind(numberingController) as any);

  // Deletar configuração
  fastify.delete('/:id', numberingController.deleteNumberingConfig.bind(numberingController) as any);

  // Gerar próximo número
  fastify.post('/:id/generate', numberingController.generateNextNumber.bind(numberingController) as any);

  // Visualizar próximo número
  fastify.get('/:id/preview', numberingController.previewNextNumber.bind(numberingController) as any);

  // Resetar numeração
  fastify.post('/:id/reset', numberingController.resetNumbering.bind(numberingController) as any);

  // Gerar por nome
  fastify.post('/name/:name/generate', numberingController.generateNextNumberByName.bind(numberingController) as any);

  // Gerar por prefixo
  fastify.post('/prefix/:prefix/generate', numberingController.generateNextNumberByPrefix.bind(numberingController) as any);
}

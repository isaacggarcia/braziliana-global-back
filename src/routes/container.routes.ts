import { FastifyInstance } from 'fastify';
import {
  listContainers,
  createContainer,
  getContainer,
  createCorreiosUnit,
  generateContainerLabel,
  deleteContainer
} from '../controllers/container.controller';

export async function containerRoutes(fastify: FastifyInstance) {
  // Listar containers
  fastify.get('/', listContainers);

  // Criar container
  fastify.post('/', createContainer);

  // Buscar container por ID
  fastify.get('/:id', getContainer);

  // Criar unitizador nos Correios
  fastify.post('/:id/correios-unit', createCorreiosUnit);

  // Gerar etiqueta PDF
  fastify.post('/:id/label', generateContainerLabel);

  // Deletar container
  fastify.delete('/:id', deleteContainer);
}

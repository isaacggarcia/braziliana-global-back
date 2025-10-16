import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../middlewares/auth.middleware';
import * as declarationController from '../controllers/declaration.controller';

export async function declarationRoutes(fastify: FastifyInstance) {
  // Todas as rotas requerem autenticação
  await fastify.addHook('preHandler', authMiddleware);
  
  // CRUD de declarações
  fastify.get('/', declarationController.getDeclarations);
  fastify.post('/', declarationController.createDeclaration);
  fastify.get('/:id', declarationController.getDeclarationById);
  fastify.put('/:id', declarationController.updateDeclaration);
  fastify.delete('/:id', declarationController.deleteDeclaration);
}

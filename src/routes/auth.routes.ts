import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../middlewares/auth.middleware';
import * as authController from '../controllers/auth.controller';

export async function authRoutes(fastify: FastifyInstance) {
  // Rotas públicas (sem autenticação)
  fastify.post('/login', authController.login);
  fastify.post('/register', authController.register);
  fastify.post('/reset-password', authController.resetPassword);
  
  // Rotas autenticadas
  fastify.register(async (fastify) => {
    await fastify.addHook('preHandler', authMiddleware);
    
    fastify.get('/me', authController.me as any);
    fastify.post('/change-password', authController.changePassword as any);
  });
}

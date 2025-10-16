import { FastifyInstance } from 'fastify';
import * as financialController from '../controllers/financial.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

export async function financialRoutes(fastify: FastifyInstance) {
  // Todas as rotas requerem autenticação
  await fastify.addHook('preHandler', authMiddleware);
  
  // Resumos financeiros
  fastify.get('/summary', financialController.getFinancialSummary);
  fastify.get('/profitability', financialController.getProfitabilityReport);
  
  // Gestão de despesas
  fastify.post('/expenses', financialController.createExpense as any);
  fastify.get('/expenses/summary', financialController.getExpenseSummary);
}

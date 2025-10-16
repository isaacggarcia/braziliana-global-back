import { FastifyRequest, FastifyReply } from 'fastify';
import { financialService } from '../services/financial.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

export async function getFinancialSummary(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { startDate, endDate, storeId, currency } = request.query as any;
    
    const filters: any = {};
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate) filters.endDate = new Date(endDate);
    if (storeId) filters.storeId = parseInt(storeId);
    if (currency) filters.currency = currency;
    
    const result = await financialService.getFinancialSummary(filters);
    
    return reply.send({
      success: true,
      data: result
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao buscar resumo financeiro' 
    });
  }
}

export async function createExpense(request: AuthenticatedRequest, reply: FastifyReply) {
  try {
    const data = request.body as any;
    
    if (!data.categoryId || !data.description || !data.amount || !data.date) {
      return reply.status(400).send({
        success: false,
        error: 'Categoria, descrição, valor e data são obrigatórios'
      });
    }
    
    const result = await financialService.createExpense({
      ...data,
      date: new Date(data.date)
    });
    
    return reply.status(201).send({
      success: true,
      data: result,
      message: 'Despesa criada com sucesso'
    });
  } catch (error) {
    return reply.status(400).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao criar despesa' 
    });
  }
}

export async function getExpenseSummary(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { startDate, endDate, categoryId, currency } = request.query as any;
    
    const filters: any = {};
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate) filters.endDate = new Date(endDate);
    if (categoryId) filters.categoryId = parseInt(categoryId);
    if (currency) filters.currency = currency;
    
    const result = await financialService.getExpenseSummary(filters);
    
    return reply.send({
      success: true,
      data: result
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao buscar resumo de despesas' 
    });
  }
}

export async function getProfitabilityReport(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { startDate, endDate, storeId } = request.query as any;
    
    const filters: any = {};
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate) filters.endDate = new Date(endDate);
    if (storeId) filters.storeId = parseInt(storeId);
    
    const result = await financialService.getProfitabilityReport(filters);
    
    return reply.send({
      success: true,
      data: result
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao gerar relatório de lucratividade' 
    });
  }
}

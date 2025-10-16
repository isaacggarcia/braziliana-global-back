import { FastifyInstance } from 'fastify';
import {
  listBills,
  createBill,
  getBill,
  createCorreiosBill,
  checkBillStatus,
  generateBillLabel
} from '../controllers/bill.controller';

export async function billRoutes(fastify: FastifyInstance) {
  // Listar faturas
  fastify.get('/', listBills);

  // Criar fatura
  fastify.post('/', createBill);

  // Buscar fatura por ID
  fastify.get('/:id', getBill);

  // Criar fatura CN38 nos Correios
  fastify.post('/:id/correios-cn38', createCorreiosBill);

  // Verificar status da fatura
  fastify.get('/:id/status', checkBillStatus);

  // Gerar PDF da fatura
  fastify.post('/:id/label', generateBillLabel);
}

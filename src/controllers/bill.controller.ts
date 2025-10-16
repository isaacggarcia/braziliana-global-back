import { FastifyRequest, FastifyReply } from 'fastify';
import { correiosApiService } from '../services/correios-api.service';
import { labelPDFService } from '../services/label-pdf.service';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

// Interfaces para tipagem dos request bodies
interface CreateBillBody {
  containerIds: number[];
}

/**
 * GET /api/bills
 * Lista todas as faturas
 */
export async function listBills(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const bills = await prisma.bill.findMany({
      include: {
        containers: {
          select: {
            id: true,
            unitCode: true,
            dispatchNumber: true
          }
        },
        departure: {
          select: {
            id: true,
            flightNumber: true,
            airlineCode: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return reply.send({ 
      success: true, 
      data: { bills } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/bills
 * Cria nova fatura
 */
export async function createBill(
  request: FastifyRequest<{ Body: CreateBillBody }>,
  reply: FastifyReply
) {
  try {
    const { containerIds } = request.body;

    if (!containerIds || containerIds.length === 0) {
      return reply.status(400).send({ 
        success: false,
        error: 'Nenhum container selecionado' 
      });
    }

    // Verificar se containers existem e não estão em outra fatura
    const containers = await prisma.container.findMany({
      where: {
        id: { in: containerIds },
        billId: null,
        unitCode: { not: null }
      }
    });

    if (containers.length !== containerIds.length) {
      return reply.status(400).send({ 
        success: false,
        error: 'Alguns containers não estão disponíveis ou não possuem unit code' 
      });
    }

    // Criar fatura no banco
    const bill = await prisma.bill.create({
      data: {
        containers: {
          connect: containerIds.map((id: number) => ({ id }))
        }
      },
      include: {
        containers: true
      }
    });

    await logActivity({
      action: 'CREATE_BILL',
      entity: 'bill',
      entityId: bill.id.toString(),
      description: `Fatura criada com ${containers.length} containers`
    });

    return reply.send({ 
      success: true, 
      data: { bill } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/bills/:id/correios-cn38
 * Cria fatura CN38 na API dos Correios (assíncrono)
 */
export async function createCorreiosBill(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const billId = parseInt(request.params.id);
    
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: { containers: true }
    });

    if (!bill) {
      return reply.status(404).send({ 
        success: false,
        error: 'Fatura não encontrada' 
      });
    }

    if (bill.cn38Code) {
      return reply.status(400).send({ 
        success: false,
        error: 'Fatura já possui CN38 code' 
      });
    }

    // Preparar dados
    const dispatchNumbers = bill.containers.map(c => c.dispatchNumber);

    const billData = {
      dispatchNumbers
    };

    // Criar fatura nos Correios (assíncrono)
    const response = await correiosApiService.createBillAsync(billData);

    // Atualizar fatura com dados da resposta
    await prisma.bill.update({
      where: { id: billId },
      data: {
        cn38Code: response.cn38Code || null,
        requestStatus: response.requestStatus || 'Completed'
      }
    });

    await logActivity({
      action: 'CREATE_CORREIOS_BILL',
      entity: 'bill',
      entityId: billId.toString(),
      description: `Fatura CN38 criada: ${response.cn38Code || 'Processando'}`
    });

    return reply.send({
      success: true,
      data: {
        cn38Code: response.cn38Code,
        status: response.requestStatus,
        message: response.cn38Code 
          ? 'Fatura criada com sucesso' 
          : 'Fatura em processamento'
      }
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * GET /api/bills/:id/status
 * Verifica status da criação da fatura (para requests assíncronos)
 */
export async function checkBillStatus(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const billId = parseInt(request.params.id);
    
    const bill = await prisma.bill.findUnique({
      where: { id: billId }
    });

    if (!bill) {
      return reply.status(404).send({ 
        success: false,
        error: 'Fatura não encontrada' 
      });
    }

    return reply.send({
      success: true,
      data: {
        status: bill.requestStatus || 'Unknown',
        cn38Code: bill.cn38Code
      }
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/bills/:id/label
 * Gera PDF da fatura
 */
export async function generateBillLabel(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const billId = parseInt(request.params.id);
    
    const bill = await prisma.bill.findUnique({
      where: { id: billId }
    });

    if (!bill) {
      return reply.status(404).send({ 
        success: false,
        error: 'Fatura não encontrada' 
      });
    }

    if (!bill.cn38Code) {
      return reply.status(400).send({ 
        success: false,
        error: 'Fatura não possui CN38 code. Crie a fatura nos Correios primeiro.' 
      });
    }

    const filepath = await labelPDFService.generateBillLabel(billId);

    await logActivity({
      action: 'GENERATE_BILL_LABEL',
      entity: 'bill',
      entityId: billId.toString(),
      description: `PDF da fatura gerado: ${bill.cn38Code}`
    });

    // Enviar arquivo PDF
    return reply.type('application/pdf').sendFile(filepath);
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * GET /api/bills/:id
 * Busca fatura por ID
 */
export async function getBill(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const billId = parseInt(request.params.id);
    
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        containers: {
          include: {
            packages: {
              select: {
                id: true,
                trackingCode: true,
                totalWeight: true
              }
            }
          }
        },
        departure: true
      }
    });

    if (!bill) {
      return reply.status(404).send({ 
        success: false,
        error: 'Fatura não encontrada' 
      });
    }

    return reply.send({ 
      success: true, 
      data: { bill } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

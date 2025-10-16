import { FastifyRequest, FastifyReply } from 'fastify';
import { correiosApiService } from '../services/correios-api.service';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

// Interfaces para tipagem dos request bodies
interface CreateDepartureBody {
  flightNumber: number;
  airlineCode: string;
  departureDate: string;
  departureAirportCode: string;
  arrivalDate: string;
  arrivalAirportCode: string;
  billIds: number[];
}

/**
 * GET /api/departures
 * Lista todos os embarques
 */
export async function listDepartures(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const departures = await prisma.departure.findMany({
      include: {
        bills: {
          select: {
            id: true,
            cn38Code: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return reply.send({ 
      success: true, 
      data: { departures } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/departures
 * Cria novo embarque
 */
export async function createDeparture(
  request: FastifyRequest<{ Body: CreateDepartureBody }>,
  reply: FastifyReply
) {
  try {
    const {
      flightNumber,
      airlineCode,
      departureDate,
      departureAirportCode,
      arrivalDate,
      arrivalAirportCode,
      billIds
    } = request.body;

    // Validações
    if (!billIds || billIds.length === 0) {
      return reply.status(400).send({ 
        success: false,
        error: 'Nenhuma fatura selecionada' 
      });
    }

    if (!flightNumber || !airlineCode || !departureDate || !arrivalDate) {
      return reply.status(400).send({ 
        success: false,
        error: 'Dados do voo são obrigatórios' 
      });
    }

    // Verificar se faturas existem e não estão em outro embarque
    const bills = await prisma.bill.findMany({
      where: {
        id: { in: billIds },
        departureId: null,
        cn38Code: { not: null }
      }
    });

    if (bills.length !== billIds.length) {
      return reply.status(400).send({ 
        success: false,
        error: 'Algumas faturas não estão disponíveis ou não possuem CN38 code' 
      });
    }

    // Criar embarque no banco
    const departure = await prisma.departure.create({
      data: {
        flightNumber,
        airlineCode,
        departureDate: new Date(departureDate),
        departureAirportCode,
        arrivalDate: new Date(arrivalDate),
        arrivalAirportCode,
        bills: {
          connect: billIds.map((id: number) => ({ id }))
        }
      },
      include: {
        bills: true
      }
    });

    await logActivity({
      action: 'CREATE_DEPARTURE',
      entity: 'departure',
      entityId: departure.id.toString(),
      description: `Embarque criado: voo ${flightNumber}`
    });

    return reply.send({ 
      success: true, 
      data: { departure } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/departures/:id/confirm
 * Confirma embarque na API dos Correios
 */
export async function confirmDeparture(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const departureId = parseInt(request.params.id);
    
    const departure = await prisma.departure.findUnique({
      where: { id: departureId },
      include: { bills: true }
    });

    if (!departure) {
      return reply.status(404).send({ 
        success: false,
        error: 'Embarque não encontrado' 
      });
    }

    if (departure.confirmed) {
      return reply.status(400).send({ 
        success: false,
        error: 'Embarque já foi confirmado' 
      });
    }

    // Preparar dados
    const cn38CodeList = departure.bills
      .map(b => b.cn38Code)
      .filter((code): code is string => code !== null);

    if (cn38CodeList.length === 0) {
      return reply.status(400).send({ 
        success: false,
        error: 'Embarque não possui faturas com CN38 code' 
      });
    }

    const departureData = {
      cn38CodeList,
      flightList: [{
        flightNumber: departure.flightNumber,
        airlineCode: departure.airlineCode,
        departureDate: departure.departureDate.toISOString(),
        departureAirportCode: departure.departureAirportCode,
        arrivalDate: departure.arrivalDate.toISOString(),
        arrivalAirportCode: departure.arrivalAirportCode
      }]
    };

    // Confirmar embarque nos Correios
    await correiosApiService.confirmDeparture(departureData);

    // Atualizar embarque
    await prisma.departure.update({
      where: { id: departureId },
      data: { confirmed: true }
    });

    await logActivity({
      action: 'CONFIRM_DEPARTURE',
      entity: 'departure',
      entityId: departureId.toString(),
      description: `Embarque confirmado nos Correios: voo ${departure.flightNumber}`
    });

    return reply.send({
      success: true,
      message: 'Embarque confirmado com sucesso'
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * GET /api/airlines
 * Lista companhias aéreas disponíveis
 */
export async function getAirlines(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const airlines = await correiosApiService.getAirlineList();

    return reply.send({ 
      success: true, 
      data: { airlines } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * GET /api/departures/:id
 * Busca embarque por ID
 */
export async function getDeparture(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const departureId = parseInt(request.params.id);
    
    const departure = await prisma.departure.findUnique({
      where: { id: departureId },
      include: {
        bills: {
          include: {
            containers: {
              include: {
                packages: {
                  select: {
                    id: true,
                    trackingCode: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!departure) {
      return reply.status(404).send({ 
        success: false,
        error: 'Embarque não encontrado' 
      });
    }

    return reply.send({ 
      success: true, 
      data: { departure } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

import { FastifyRequest, FastifyReply } from 'fastify';
import { correiosApiService } from '../services/correios-api.service';
import { labelPDFService } from '../services/label-pdf.service';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

// Interfaces para tipagem dos request bodies
interface CreateContainerBody {
  dispatchNumber: number;
  originCountry?: string;
  originOperatorName: string;
  destinationOperatorName: string;
  postalCategoryCode: string;
  serviceSubclassCode: string;
  unitType: string;
  triageGroup?: string;
  awb?: string;
  packageIds: number[];
}

/**
 * GET /api/containers
 * Lista todos os containers (incluindo os do WordPress via _container_id)
 */
export async function listContainers(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    // Buscar todos os pedidos e filtrar os que têm _container_id
    const allOrders = await prisma.order.findMany({
      select: {
        id: true,
        externalId: true,
        trackingCode: true,
        extendedMetadata: true,
        total: true,
        currency: true,
        createdAt: true,
        storeId: true
      },
      orderBy: { createdAt: 'desc' }
    });
    
    // Buscar informações das lojas
    const stores = await prisma.store.findMany({
      select: {
        id: true,
        name: true
      }
    });
    
    const storesMap = new Map(stores.map(s => [s.id, s]));
    
    // Filtrar pedidos que têm _container_id
    const ordersWithContainers = allOrders.filter(order => {
      const metadata = order.extendedMetadata as any;
      return metadata?._container_id;
    });

    // Agrupar pedidos por container_id
    const containersMap = new Map<string, any>();
    
    ordersWithContainers.forEach(order => {
      const metadata = order.extendedMetadata as any;
      const containerId = metadata?._container_id;
      
      if (containerId) {
        if (!containersMap.has(containerId)) {
          containersMap.set(containerId, {
            containerId,
            orders: [],
            totalOrders: 0,
            totalValue: 0,
            createdAt: order.createdAt
          });
        }
        
        const container = containersMap.get(containerId);
        const store = storesMap.get(order.storeId);
        container.orders.push({
          id: order.id,
          externalId: order.externalId,
          trackingCode: order.trackingCode || metadata?._tracking_code,
          total: order.total,
          currency: order.currency,
          store: store ? { id: store.id, name: store.name } : null
        });
        container.totalOrders++;
        container.totalValue += parseFloat(order.total.toString());
      }
    });

    // Converter Map para Array
    const containers = Array.from(containersMap.values()).sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return reply.send({ 
      success: true, 
      data: { containers } 
    });
  } catch (error: any) {
    console.error('Erro ao listar containers:', error);
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/containers
 * Cria novo container
 */
export async function createContainer(
  request: FastifyRequest<{ Body: CreateContainerBody }>,
  reply: FastifyReply
) {
  try {
    const {
      dispatchNumber,
      originCountry,
      originOperatorName,
      destinationOperatorName,
      postalCategoryCode,
      serviceSubclassCode,
      unitType,
      triageGroup,
      awb,
      packageIds
    } = request.body;

    // Validações
    if (!packageIds || packageIds.length === 0) {
      return reply.status(400).send({ 
        success: false,
        error: 'Nenhum pacote selecionado' 
      });
    }

    if (!dispatchNumber) {
      return reply.status(400).send({ 
        success: false,
        error: 'Número de despacho é obrigatório' 
      });
    }

    // Verificar se pacotes existem e não estão em outro container
    const packages = await prisma.package.findMany({
      where: {
        id: { in: packageIds },
        containerId: null,
        trackingCode: { not: null }
      }
    });

    if (packages.length !== packageIds.length) {
      return reply.status(400).send({ 
        success: false,
        error: 'Alguns pacotes não estão disponíveis ou não possuem tracking code' 
      });
    }

    // Criar container no banco
    const container = await prisma.container.create({
      data: {
        dispatchNumber,
        originCountry: originCountry || 'US',
        originOperatorName,
        destinationOperatorName,
        postalCategoryCode,
        serviceSubclassCode,
        unitType,
        triageGroup,
        awb: awb || null,
        packages: {
          connect: packageIds.map((id: number) => ({ id }))
        }
      },
      include: {
        packages: true
      }
    });

    await logActivity({
      action: 'CREATE_CONTAINER',
      entity: 'container',
      entityId: container.id.toString(),
      description: `Container criado: dispatch #${dispatchNumber}`
    });

    return reply.send({ 
      success: true, 
      data: { container } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/containers/:id/correios-unit
 * Cria unitizador na API dos Correios
 */
export async function createCorreiosUnit(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const containerId = parseInt(request.params.id);
    
    // Buscar container com pacotes
    const container = await prisma.container.findUnique({
      where: { id: containerId },
      include: { 
        packages: {
          select: {
            id: true,
            trackingCode: true
          }
        }
      }
    });

    if (!container) {
      return reply.status(404).send({ 
        success: false,
        error: 'Container não encontrado' 
      });
    }

    if (container.unitCode) {
      return reply.status(400).send({ 
        success: false,
        error: 'Container já possui unit code' 
      });
    }

    // Preparar dados para API
    const trackingCodes = container.packages
      .map(p => p.trackingCode)
      .filter((code): code is string => code !== null);

    if (trackingCodes.length === 0) {
      return reply.status(400).send({ 
        success: false,
        error: 'Container não possui pacotes com tracking code' 
      });
    }

    const unitData = {
      dispatchNumber: container.dispatchNumber,
      originCountry: container.originCountry || 'US',
      originOperatorName: container.originOperatorName,
      destinationOperatorName: container.destinationOperatorName,
      postalCategoryCode: container.postalCategoryCode,
      serviceSubclassCode: container.serviceSubclassCode,
      unitList: [{
        sequence: 1,
        unitType: container.unitType,
        trackingNumbers: trackingCodes
      }]
    };

    // Criar unitizador nos Correios
    const response = await correiosApiService.createUnit(unitData);

    // Atualizar container com unit code
    await prisma.container.update({
      where: { id: containerId },
      data: { unitCode: response[0].unitCode }
    });

    await logActivity({
      action: 'CREATE_CORREIOS_UNIT',
      entity: 'container',
      entityId: containerId.toString(),
      description: `Unitizador criado nos Correios: ${response[0].unitCode}`
    });

    return reply.send({
      success: true,
      data: { unitCode: response[0].unitCode }
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * POST /api/containers/:id/label
 * Gera etiqueta PDF do container
 */
export async function generateContainerLabel(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const containerId = parseInt(request.params.id);
    
    const container = await prisma.container.findUnique({
      where: { id: containerId }
    });

    if (!container) {
      return reply.status(404).send({ 
        success: false,
        error: 'Container não encontrado' 
      });
    }

    if (!container.unitCode) {
      return reply.status(400).send({ 
        success: false,
        error: 'Container não possui unit code. Crie o unitizador nos Correios primeiro.' 
      });
    }

    const filepath = await labelPDFService.generateContainerLabel(containerId);

    await logActivity({
      action: 'GENERATE_CONTAINER_LABEL',
      entity: 'container',
      entityId: containerId.toString(),
      description: `Etiqueta gerada: ${container.unitCode}`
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
 * DELETE /api/containers/:id
 * Deleta container e cancela unitizador nos Correios
 */
export async function deleteContainer(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const containerId = parseInt(request.params.id);
    
    const container = await prisma.container.findUnique({
      where: { id: containerId }
    });

    if (!container) {
      return reply.status(404).send({ 
        success: false,
        error: 'Container não encontrado' 
      });
    }

    // Verificar se está associado a uma fatura
    if (container.billId) {
      return reply.status(400).send({
        success: false,
        error: 'Não é possível deletar container associado a uma fatura'
      });
    }

    // Cancelar unitizador nos Correios se existir
    if (container.unitCode) {
      try {
        await correiosApiService.cancelUnit(container.unitCode);
      } catch (error: any) {
        console.error('Erro ao cancelar unitizador nos Correios:', error);
        // Continua com a deleção mesmo se falhar o cancelamento
      }
    }

    // Deletar container (desvincula pacotes automaticamente)
    await prisma.container.delete({
      where: { id: containerId }
    });

    await logActivity({
      action: 'DELETE_CONTAINER',
      entity: 'container',
      entityId: containerId.toString(),
      description: `Container deletado: ${container.unitCode || container.id}`
    });

    return reply.send({ 
      success: true, 
      message: 'Container deletado com sucesso' 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

/**
 * GET /api/containers/:id
 * Busca container por ID
 */
export async function getContainer(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const containerId = parseInt(request.params.id);
    
    const container = await prisma.container.findUnique({
      where: { id: containerId },
      include: {
        packages: {
          include: {
            order: {
              select: {
                id: true,
                orderNumber: true
              }
            }
          }
        },
        bill: true
      }
    });

    if (!container) {
      return reply.status(404).send({ 
        success: false,
        error: 'Container não encontrado' 
      });
    }

    return reply.send({ 
      success: true, 
      data: { container } 
    });
  } catch (error: any) {
    return reply.status(500).send({ 
      success: false,
      error: error.message 
    });
  }
}

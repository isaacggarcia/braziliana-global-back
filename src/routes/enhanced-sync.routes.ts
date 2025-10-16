import { FastifyInstance } from 'fastify';
import { syncOrdersComplete, syncAllStoresComplete } from '../controllers/enhanced-sync.controller';
import { prisma } from '../config/database';

export default async function enhancedSyncRoutes(fastify: FastifyInstance) {
  // Sincronizar pedidos de uma loja específica com todos os metadados
  fastify.post('/sync/complete/:store', {
    schema: {
      params: {
        type: 'object',
        properties: {
          store: { type: 'string', enum: ['BR', 'US', 'REDIRECIONAMENTO'] }
        },
        required: ['store']
      },
      body: {
        type: 'object',
        properties: {
          batchSize: { type: 'number', minimum: 1, maximum: 1000 },
          sinceDate: { type: 'string', format: 'date-time' }
        }
      }
    }
  }, async (request, reply) => {
    const { store } = request.params as any;
    const body = request.body as any;
    
    request.body = { 
      storeIdentifier: store, 
      batchSize: body?.batchSize, 
      sinceDate: body?.sinceDate 
    };
    
    return syncOrdersComplete(request, reply);
  });

  // Sincronizar todas as lojas com todos os metadados
  fastify.post('/sync/complete/all', {
    schema: {
      body: {
        type: 'object',
        properties: {
          batchSize: { type: 'number', minimum: 1, maximum: 1000 }
        }
      }
    }
  }, syncAllStoresComplete);

  // Endpoint para verificar status da sincronização
  fastify.get('/sync/status', async (request, reply) => {
    try {
      const stores = await prisma.store.findMany({
        select: {
          id: true,
          name: true,
          identifier: true,
          lastSync: true,
          _count: {
            select: {
              orders: true,
              suites: true,
              suppliers: true
            }
          }
        }
      });

      return reply.send({
        success: true,
        data: stores
      });
    } catch (error: any) {
      return reply.status(500).send({
        error: 'Erro ao buscar status da sincronização',
        details: error.message
      });
    }
  });

  // Endpoint para estatísticas detalhadas
  fastify.get('/sync/stats', async (request, reply) => {
    try {
      const stats = await prisma.$transaction([
        prisma.order.count(),
        prisma.orderItem.count(),
        prisma.wooCustomer.count(),
        prisma.suite.count(),
        prisma.productSupplier.count(),
        prisma.order.findMany({
          select: {
            storeId: true,
            store: {
              select: {
                name: true,
                identifier: true
              }
            }
          },
          distinct: ['storeId']
        })
      ]);

      const [totalOrders, totalOrderItems, totalCustomers, totalSuites, totalSuppliers, storeInfo] = stats;

      return reply.send({
        success: true,
        data: {
          totalOrders,
          totalOrderItems,
          totalCustomers,
          totalSuites,
          totalSuppliers,
          stores: storeInfo.map(order => ({
            name: order.store.name,
            identifier: order.store.identifier
          }))
        }
      });
    } catch (error: any) {
      return reply.status(500).send({
        error: 'Erro ao buscar estatísticas',
        details: error.message
      });
    }
  });
}

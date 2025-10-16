import { FastifyRequest, FastifyReply } from 'fastify';
import { WooCommerceService } from '../services/woocommerce.service';
import { prisma } from '../config/database';
import { Prisma } from '@prisma/client';
import { EnhancedSyncService } from '../services/enhanced-sync.service';
import { FinancialService } from '../services/financial.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';

const wooCommerceService = new WooCommerceService();
const syncService = new EnhancedSyncService();
const financialService = new FinancialService();

// Importar serviço de etiquetas
import { PackageLabelService } from '../services/package-label.service';
const packageLabelService = new PackageLabelService();

/**
 * Regenerar/Reimprimir etiqueta de um pedido
 */
export async function regenerateLabel(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as { id: string };
    
    // Buscar pedido com itens
    const order = await prisma.order.findUnique({
      where: { id: parseInt(id) },
      include: {
        store: true,
        items: true
      }
    });

    if (!order) {
      return reply.status(404).send({ 
        success: false,
        error: 'Pedido não encontrado' 
      });
    }

    // Gerar etiqueta PDF diretamente do pedido (sem criar pacote)
    const buffer = await packageLabelService.generateCorreiosLabelFromOrder(order);
    
    // Retornar PDF
    return reply
      .type('application/pdf')
      .header('Content-Disposition', `attachment; filename="etiqueta-pedido-${order.externalId}.pdf"`)
      .send(buffer);
      
  } catch (error) {
    console.error('Erro ao regenerar etiqueta:', error);
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao regenerar etiqueta' 
    });
  }
}

/**
 * Buscar pedidos com tracking code
 */
export async function getOrdersWithTracking(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { page = '1', limit = '100', search = '' } = request.query as any;
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);
    const searchTerm = search.trim();
    
    // Buscar pedidos que tenham _tracking_code nos metadados
    const [orders, totalResult] = await Promise.all([
      prisma.$queryRaw`
        SELECT * FROM \`Order\`
        WHERE JSON_EXTRACT(extendedMetadata, '$._tracking_code') IS NOT NULL
        AND JSON_EXTRACT(extendedMetadata, '$._tracking_code') != ''
        ${searchTerm ? Prisma.raw(`
          AND (
            JSON_EXTRACT(extendedMetadata, '$._tracking_code') LIKE CONCAT('%', ${searchTerm}, '%')
            OR externalId LIKE CONCAT('%', ${searchTerm}, '%')
            OR orderNumber LIKE CONCAT('%', ${searchTerm}, '%')
            OR billingFirstName LIKE CONCAT('%', ${searchTerm}, '%')
            OR billingLastName LIKE CONCAT('%', ${searchTerm}, '%')
            OR customerEmail LIKE CONCAT('%', ${searchTerm}, '%')
          )
        `) : Prisma.empty}
        ORDER BY createdAt DESC
        LIMIT ${take} OFFSET ${skip}
      `,
      prisma.$queryRaw`
        SELECT CAST(COUNT(*) AS UNSIGNED) as count FROM \`Order\`
        WHERE JSON_EXTRACT(extendedMetadata, '$._tracking_code') IS NOT NULL
        AND JSON_EXTRACT(extendedMetadata, '$._tracking_code') != ''
        ${searchTerm ? Prisma.raw(`
          AND (
            JSON_EXTRACT(extendedMetadata, '$._tracking_code') LIKE CONCAT('%', ${searchTerm}, '%')
            OR externalId LIKE CONCAT('%', ${searchTerm}, '%')
            OR orderNumber LIKE CONCAT('%', ${searchTerm}, '%')
            OR billingFirstName LIKE CONCAT('%', ${searchTerm}, '%')
            OR billingLastName LIKE CONCAT('%', ${searchTerm}, '%')
            OR customerEmail LIKE CONCAT('%', ${searchTerm}, '%')
          )
        `) : Prisma.empty}
      `
    ]);
    
    const totalCount = Number((totalResult as any)[0]?.count || 0);
    
    return reply.send({
      success: true,
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: totalCount,
          pages: Math.ceil(totalCount / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Erro ao buscar pedidos com tracking:', error);
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao buscar pedidos' 
    });
  }
}

export async function syncOrders(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { store, limit } = request.query as { store?: string; limit?: string };
    
    if (store && !['BR', 'US', 'REDIRECIONAMENTO'].includes(store)) {
      return reply.status(400).send({ 
        success: false,
        error: 'Loja deve ser BR, US ou REDIRECIONAMENTO' 
      });
    }
    
    const syncLimit = limit ? parseInt(limit) : 100;
    
    let result;
    if (store) {
      result = await wooCommerceService.syncOrdersFromStore(store as any, syncLimit);
    } else {
      result = await wooCommerceService.syncAllStores(syncLimit);
    }
    
    return reply.send({
      success: true,
      data: result,
      message: 'Sincronização concluída'
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro na sincronização' 
    });
  }
}

export async function getOrders(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { 
      page = '1', 
      limit = '20', 
      status, 
      storeId, 
      startDate, 
      endDate,
      customerEmail 
    } = request.query as any;
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);
    
    const where: any = {};
    
    if (status) where.status = status;
    if (storeId) where.storeId = parseInt(storeId);
    if (customerEmail) where.customerEmail = { contains: customerEmail };
    
    if (startDate || endDate) {
      where.createdAt = {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      };
    }
    
    const [orders, total, allOrders, pendingCount] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take,
        include: {
          store: true,
          items: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where }),
      // Buscar pedidos completados/pagos para calcular valor em USD dos metadados
      prisma.order.findMany({
        where: {
          ...where,
          status: {
            in: ['completed', 'enviado', 'comprado', 'fatura-paga', 'wc-completed']
          }
        },
        select: {
          extendedMetadata: true,
          total: true,
          currency: true,
        },
      }),
      // Contar pedidos pendentes
      prisma.order.count({
        where: {
          ...where,
          status: {
            in: ['pending', 'processing', 'comprado', 'wc-processing']
          }
        }
      }),
    ]);
    
    // Calcular valor total em USD usando _wccs_total_in_base_currency dos metadados
    let totalValueUSD = 0;
    let ordersWithMetadata = 0;
    let ordersWithoutMetadata = 0;
    const storeBreakdown: Record<string, { count: number; total: number }> = {};
    
    for (const order of allOrders) {
      try {
        const metadata = order.extendedMetadata as any;
        let orderValue = 0;
        
        if (metadata && metadata._wccs_total_in_base_currency) {
          orderValue = parseFloat(metadata._wccs_total_in_base_currency);
          totalValueUSD += orderValue;
          ordersWithMetadata++;
        } else if (order.currency === 'USD') {
          // Se não tem metadado mas é USD, usar o total direto
          orderValue = parseFloat(order.total.toString());
          totalValueUSD += orderValue;
          ordersWithoutMetadata++;
        } else {
          ordersWithoutMetadata++;
        }
        
        // Agrupar por loja para debug
        const storeName = order.currency || 'unknown';
        if (!storeBreakdown[storeName]) {
          storeBreakdown[storeName] = { count: 0, total: 0 };
        }
        storeBreakdown[storeName].count++;
        storeBreakdown[storeName].total += orderValue;
        
      } catch (e) {
        // Ignorar erros de parsing
        console.error('Erro ao processar pedido:', e);
      }
    }
    
    console.log(`[Orders] Total USD: ${totalValueUSD}, Com metadata: ${ordersWithMetadata}, Sem metadata: ${ordersWithoutMetadata}, Total pedidos: ${allOrders.length}`);
    console.log(`[Orders] Breakdown por moeda:`, JSON.stringify(storeBreakdown, null, 2));
    
    return reply.send({
      success: true,
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
          totalValue: Math.round(totalValueUSD * 100) / 100,
          pendingCount,
        },
      },
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao buscar pedidos' 
    });
  }
}

export async function getOrderById(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as { id: string };
    
    const order = await wooCommerceService.getOrderDetails(parseInt(id), 'BR');
    
    if (!order) {
      return reply.status(404).send({ 
        success: false,
        error: 'Pedido não encontrado' 
      });
    }
    
    return reply.send({
      success: true,
      data: order,
    });
  } catch (error) {
    return reply.status(500).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao buscar pedido' 
    });
  }
}

export async function updateOrderFinancials(request: AuthenticatedRequest, reply: FastifyReply) {
  try {
    const { id } = request.params as { id: string };
    const costs = request.body as {
      productCost?: number;
      shippingCost?: number;
      packagingCost?: number;
      handlingCost?: number;
      customsCost?: number;
      otherCosts?: number;
    };
    
    const financial = await financialService.calculateOrderFinancials(parseInt(id), costs);
    
    return reply.send({
      success: true,
      data: financial,
      message: 'Financeiro do pedido atualizado'
    });
  } catch (error) {
    return reply.status(400).send({ 
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao atualizar financeiro' 
    });
  }
}

export async function syncOrdersIncremental(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { store, batchSize, sinceDate } = request.body as { 
      store?: string; 
      batchSize?: number;
      sinceDate?: string;
    };
    
    if (store && !['BR', 'US', 'REDIRECIONAMENTO'].includes(store)) {
      return reply.status(400).send({ 
        success: false,
        error: 'Loja deve ser BR, US ou REDIRECIONAMENTO' 
      });
    }
    
    const since = sinceDate ? new Date(sinceDate) : undefined;
    
    let result;
    if (store) {
      const results = await syncService.syncOrdersFromStoreComplete(store as any, 50);
    } else {
      // Sync all stores individually since syncAllStoresIncremental doesn't exist
      const stores: ('BR' | 'US' | 'REDIRECIONAMENTO')[] = ['BR', 'US', 'REDIRECIONAMENTO'];
      const results: any[] = [];
      for (const storeId of stores) {
        const storeResult = await syncService.syncOrdersFromStoreComplete(storeId, batchSize);
        results.push(storeResult);
      }
      result = { stores: results };
    }
    
    return reply.send({
      success: true,
      data: result,
      message: 'Sincronização incremental concluída'
    });
  } catch (error) {
    return reply.status(500).send({
      success: false,
      error: error instanceof Error ? error.message : 'Erro na sincronização incremental',
    });
  }
}

export async function startAutomaticSync(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Since runAutomaticSync doesn't exist, we'll implement a basic version
    setInterval(async () => {
      try {
        const stores: ('BR' | 'US' | 'REDIRECIONAMENTO')[] = ['BR', 'US', 'REDIRECIONAMENTO'];
        for (const storeId of stores) {
          await syncService.syncOrdersFromStoreComplete(storeId, 50);
        }
      } catch (error) {
        console.error('Erro na sincronização automática:', error);
      }
    }, 60000); // Run every minute
    
    return reply.send({
      success: true,
      message: 'Sincronização automática iniciada'
    });
  } catch (error) {
    return reply.status(500).send({
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao iniciar sincronização automática'
    });
  }
}

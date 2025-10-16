import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../middlewares/auth.middleware';
import { 
  syncOrders, 
  getOrders, 
  getOrderById, 
  updateOrderFinancials,
  syncOrdersIncremental,
  startAutomaticSync,
  getOrdersWithTracking,
  regenerateLabel,
} from '../controllers/orders.controller';

export async function ordersRoutes(fastify: FastifyInstance) {
  // Aplicar autenticação a todas as rotas
  fastify.addHook('preHandler', authMiddleware);

  // Sincronizar pedidos do WooCommerce (método original)
  fastify.post('/sync', syncOrders);
  
  // Sincronização incremental de pedidos (novo método otimizado)
  fastify.post('/sync-incremental', syncOrdersIncremental);
  
  // Executar sincronização automática em background
  fastify.post('/sync/auto', startAutomaticSync);
  
  // Listar pedidos com filtros
  fastify.get('/', getOrders);
  
  // Buscar pedidos com tracking code
  fastify.get('/with-tracking', getOrdersWithTracking);
  
  // Regenerar/Reimprimir etiqueta de um pedido
  fastify.get('/:id/regenerate-label', regenerateLabel);
  
  // Buscar pedido por ID
  fastify.get('/:id', getOrderById);
  
  // Atualizar dados financeiros do pedido
  fastify.put('/:id/financials', updateOrderFinancials as any);
}

import { FastifyInstance } from 'fastify';
import { authRoutes } from './auth.routes';
import { ordersRoutes } from './orders.routes';
import { financialRoutes } from './financial.routes';
import { declarationRoutes } from './declaration.routes';
import { packslipRoutes } from './packslip.routes';
import { configRoutes } from './config.routes';
import { syncRoutes } from './sync.routes';
import { geographicZonesRoutes } from './geographic-zones.routes';
import { pickupPointsRoutes } from './pickup-points.routes';
import { upsStampsRoutes } from './ups-stamps.routes';
import { advancedFiltersRoutes } from './advanced-filters.routes';
import { deliveryLocationsRoutes } from './delivery-locations.routes';
import { labelHistoryRoutes } from './label-history.routes';
import { numberingRoutes } from './numbering.routes';
import { dashboardRoutes } from './dashboard.routes';
import { reportsRoutes } from './reports.routes';
import enhancedSyncRoutes from './enhanced-sync.routes';
import packageRedirectRoutes from './package-redirect.routes';
import syncSchedulerRoutes from './sync-scheduler.routes';
import { containerRoutes } from './container.routes';
import { billRoutes } from './bill.routes';
import { departureRoutes, airlineRoutes } from './departure.routes';

export default async function routes(fastify: FastifyInstance) {
  // Registrar todas as rotas com prefixo /api
  await fastify.register(authRoutes, { prefix: '/api/auth' });
  await fastify.register(ordersRoutes, { prefix: '/api/orders' });
  await fastify.register(financialRoutes, { prefix: '/api/financial' });
  await fastify.register(declarationRoutes, { prefix: '/api/declarations' });
  await fastify.register(packslipRoutes, { prefix: '/api/packslips' });
  await fastify.register(configRoutes, { prefix: '/api/config' });
  await fastify.register(syncRoutes, { prefix: '/api/sync' });
  await fastify.register(geographicZonesRoutes, { prefix: '/api/geographic-zones' });
  await fastify.register(pickupPointsRoutes, { prefix: '/api/pickup-points' });
  await fastify.register(upsStampsRoutes, { prefix: '/api/ups-stamps' });
  await fastify.register(advancedFiltersRoutes, { prefix: '/api/advanced-filters' });
  await fastify.register(deliveryLocationsRoutes, { prefix: '/api/delivery-locations' });
  await fastify.register(labelHistoryRoutes, { prefix: '/api/label-history' });
  await fastify.register(numberingRoutes, { prefix: '/api/numbering' });
  await fastify.register(dashboardRoutes, { prefix: '/api/dashboard' });
  await fastify.register(reportsRoutes, { prefix: '/api/reports' });
  await fastify.register(enhancedSyncRoutes, { prefix: '/api/enhanced-sync' });
  await fastify.register(packageRedirectRoutes, { prefix: '/api/packages' });
  await fastify.register(syncSchedulerRoutes, { prefix: '/api/sync-scheduler' });
  
  // Novas rotas de integração Correios
  await fastify.register(containerRoutes, { prefix: '/api/containers' });
  await fastify.register(billRoutes, { prefix: '/api/bills' });
  await fastify.register(departureRoutes, { prefix: '/api/departures' });
  await fastify.register(airlineRoutes, { prefix: '/api/airlines' });
  
  // Rota de health check
  fastify.get('/health', async (request, reply) => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });
  
  // Rota raiz
  fastify.get('/', async (request, reply) => {
    return { 
      message: 'Braziliana Global API',
      version: '1.0.0',
      docs: '/docs'
    };
  });
}

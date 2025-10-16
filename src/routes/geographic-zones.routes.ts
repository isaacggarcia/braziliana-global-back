import { FastifyInstance } from 'fastify';
import { GeographicZonesController } from '../controllers/geographic-zones.controller';

export async function geographicZonesRoutes(fastify: FastifyInstance) {
  const zonesController = new GeographicZonesController();

  // CRUD de zonas geográficas
  fastify.post('/zones', zonesController.createZone.bind(zonesController));
  fastify.get('/zones', zonesController.getAllZones.bind(zonesController));
  fastify.get('/zones/:id', zonesController.getZoneById.bind(zonesController));
  fastify.put('/zones/:id', zonesController.updateZone.bind(zonesController));
  fastify.delete('/zones/:id', zonesController.deleteZone.bind(zonesController));

  // Funcionalidades especiais
  fastify.post('/zones/find-address', zonesController.findZoneForAddress.bind(zonesController));
  fastify.get('/zones/statistics', zonesController.getZoneStatistics.bind(zonesController));
  fastify.post('/zones/create-defaults', zonesController.createDefaultZones.bind(zonesController));
  fastify.post('/zones/test-match', zonesController.testAddressMatch.bind(zonesController));
}

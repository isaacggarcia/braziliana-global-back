import { FastifyInstance } from 'fastify';
import { DeliveryLocationsController } from '../controllers/delivery-locations.controller';

export async function deliveryLocationsRoutes(fastify: FastifyInstance) {
  const deliveryController = new DeliveryLocationsController();

  // Localizações de entrega
  fastify.post('/delivery-locations', deliveryController.createLocation.bind(deliveryController));
  fastify.get('/delivery-locations', deliveryController.getLocations.bind(deliveryController));
  fastify.get('/delivery-locations/:id', deliveryController.getLocationById.bind(deliveryController));
  fastify.put('/delivery-locations/:id', deliveryController.updateLocation.bind(deliveryController));
  fastify.delete('/delivery-locations/:id', deliveryController.deleteLocation.bind(deliveryController));

  // Configurações de prazo
  fastify.post('/delivery-time-configs', deliveryController.createTimeConfig.bind(deliveryController));
  fastify.get('/delivery-time-configs', deliveryController.getTimeConfigs.bind(deliveryController));
  fastify.put('/delivery-time-configs/:id', deliveryController.updateTimeConfig.bind(deliveryController));
  fastify.delete('/delivery-time-configs/:id', deliveryController.deleteTimeConfig.bind(deliveryController));

  // Funcionalidades especiais
  fastify.post('/delivery/calculate-time', deliveryController.calculateDeliveryTime.bind(deliveryController));
  fastify.post('/delivery-locations/nearby', deliveryController.findNearbyLocations.bind(deliveryController));
  fastify.get('/delivery-statistics', deliveryController.getStatistics.bind(deliveryController));
}

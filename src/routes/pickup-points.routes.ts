import { FastifyInstance } from 'fastify';
import { PickupPointsController } from '../controllers/pickup-points.controller';

export async function pickupPointsRoutes(fastify: FastifyInstance) {
  const pickupController = new PickupPointsController();

  // Pontos de coleta
  fastify.post('/pickup-points', pickupController.createPickupPoint.bind(pickupController));
  fastify.get('/pickup-points', pickupController.getPickupPoints.bind(pickupController));
  fastify.get('/pickup-points/:id', pickupController.getPickupPointById.bind(pickupController));
  fastify.put('/pickup-points/:id', pickupController.updatePickupPoint.bind(pickupController));
  fastify.delete('/pickup-points/:id', pickupController.deletePickupPoint.bind(pickupController));

  // Solicitações de pickup
  fastify.post('/pickup-requests', pickupController.createPickupRequest.bind(pickupController));
  fastify.get('/pickup-requests', pickupController.getPickupRequests.bind(pickupController));
  fastify.put('/pickup-requests/:id/status', pickupController.updatePickupStatus.bind(pickupController));
  fastify.put('/pickup-requests/:id/schedule', pickupController.schedulePickup.bind(pickupController));

  // Funcionalidades especiais
  fastify.get('/pickup-statistics', pickupController.getPickupStatistics.bind(pickupController));
  fastify.post('/pickup-points/nearby', pickupController.findNearbyPoints.bind(pickupController));
}

import { FastifyInstance } from 'fastify';
import { UPSStampsController } from '../controllers/ups-stamps.controller';

export async function upsStampsRoutes(fastify: FastifyInstance) {
  const upsController = new UPSStampsController();

  // Taxas e cotações
  fastify.post('/ups/rates', upsController.getRates.bind(upsController));
  
  // Etiquetas
  fastify.post('/ups/labels', upsController.createLabel.bind(upsController));
  fastify.post('/ups/labels/order/:orderId', upsController.createLabelFromOrder.bind(upsController));
  fastify.delete('/ups/labels/:trackingNumber', upsController.cancelLabel.bind(upsController));
  
  // Rastreamento
  fastify.get('/ups/track/:trackingNumber', upsController.trackPackage.bind(upsController));
  
  // Validação e serviços
  fastify.post('/ups/validate-address', upsController.validateAddress.bind(upsController));
  fastify.get('/ups/services', upsController.getServices.bind(upsController));
}

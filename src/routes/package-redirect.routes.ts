import { FastifyInstance } from 'fastify';
import {
  // Package Labels
  generatePackageLabel,
  generateOrderLabel,
  generateBatchLabels,
  getLabelByTrackingCode,
  getOrderLabels,
  updateLabelStatus,
  deleteLabel,
  
  // Correios Integration
  createPackageWithCorreios,
  executeCompleteWorkflow,
  executeBatchWorkflow,
  processAutomaticWorkflow,
  getWorkflowStatus,
  confirmDeparture,
  getCorreiosBalance,
  getAirlines,
  correiosHealthCheck,
  
  // Redirecionamento Faturas
  createRedirecionamentoFatura,
  listRedirecionamentoFaturas,
  generateRedirecionamentoFaturaPDF,
  updateRedirecionamentoFaturaStatus,

  // Packages
  createPackage,
  listPackages,
  updatePackage,
  loadOrderData,
  createPackageRecord,
  createPackageInCorreios,
  getAvailablePackagesForContainer,
} from '../controllers/package-redirect.controller';

export default async function packageRedirectRoutes(fastify: FastifyInstance) {
  
  // ============ PACKAGE LABELS ROUTES ============
  
  // Gerar etiqueta de pacote
  fastify.get('/packages/:packageId/label', generatePackageLabel);
  
  // Gerar etiqueta de pedido
  fastify.get('/orders/:orderId/label', generateOrderLabel);
  
  // Gerar etiquetas em lote
  fastify.post('/packages/labels/batch', generateBatchLabels);
  
  // Gerenciamento de etiquetas armazenadas
  fastify.get('/labels/:trackingCode', getLabelByTrackingCode);
  fastify.get('/orders/:orderId/labels', getOrderLabels);
  fastify.put('/labels/:trackingCode/status', updateLabelStatus);
  fastify.delete('/labels/:trackingCode', deleteLabel);

  // ============ CORREIOS INTEGRATION ROUTES ============
  
  // Criar pacote com etiqueta via API Correios
  fastify.post('/orders/:orderId/correios-package', createPackageWithCorreios);
  
  // Executar workflow completo para um pedido
  fastify.post('/orders/:orderId/workflow', executeCompleteWorkflow);
  
  // Executar workflow em lote
  fastify.post('/workflow/batch', executeBatchWorkflow);
  
  // Processamento automático
  fastify.post('/workflow/automatic', processAutomaticWorkflow);
  
  // Status do workflow
  fastify.get('/orders/:orderId/workflow/status', getWorkflowStatus);
  
  // Confirmar embarque
  fastify.post('/departure/confirm', confirmDeparture);
  
  // Saldo de códigos Correios
  fastify.get('/correios/balance', getCorreiosBalance);
  
  // Lista de companhias aéreas
  fastify.get('/correios/airlines', getAirlines);
  
  // Health check Correios
  fastify.get('/correios/health', correiosHealthCheck);
  
  // ============ PACKAGES ROUTES ============
  
  // Criar pacote
  fastify.post('/', createPackage);
  
  // Listar pacotes
  fastify.get('/', listPackages);
  
  // Novos endpoints para fluxo completo
  fastify.post('/load-order', loadOrderData);
  fastify.post('/create', createPackageRecord);
  fastify.post('/:id/create-correios', createPackageInCorreios);
  fastify.get('/available-for-container', getAvailablePackagesForContainer);
  
  // Atualizar pacote
  fastify.put('/:packageId', updatePackage);
  
  
  // ============ REDIRECIONAMENTO FATURAS ROUTES ============
  
  // Criar fatura de redirecionamento
  fastify.post('/redirecionamento-faturas', createRedirecionamentoFatura);
  
  // Listar faturas de redirecionamento
  fastify.get('/redirecionamento-faturas', listRedirecionamentoFaturas);
  
  // Gerar PDF da fatura de redirecionamento
  fastify.get('/redirecionamento-faturas/:faturaId/pdf', generateRedirecionamentoFaturaPDF);
  
  // Atualizar status da fatura de redirecionamento
  fastify.put('/redirecionamento-faturas/:faturaId/status', updateRedirecionamentoFaturaStatus);
}

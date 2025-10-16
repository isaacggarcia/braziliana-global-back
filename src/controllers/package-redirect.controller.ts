import { FastifyRequest, FastifyReply } from 'fastify';
import { PackageLabelService } from '../services/package-label.service';
import { CorreiosWorkflowService } from '../services/correios-workflow.service';
import { CorreiosApiService } from '../services/correios-api.service';
import { correiosApiService as correiosService } from '../services/correios-api.service';
import { labelPDFService } from '../services/label-pdf.service';
import * as fs from 'fs';
import { RedirecionamentoFaturaService } from '../services/redirecionamento-fatura.service';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

const packageLabelService = new PackageLabelService();
const correiosWorkflowService = new CorreiosWorkflowService();
const correiosApiService = new CorreiosApiService();
const redirecionamentoFaturaService = new RedirecionamentoFaturaService();

// Interfaces
interface LoadOrderBody {
  storeId: number;
  orderNumber: string;
}

interface CreatePackageBody {
  orderId: number;
  packagingWidth: number;
  packagingHeight: number;
  packagingLength: number;
  totalWeight: number;
  distributionModality: string;
  taxPaymentMethod: string;
  currency: string;
  nonNationalizationInstruction: string;
  freightPaidValue: number;
  insurancePaidValue?: number;
}

// ============ PACKAGE LABELS ============

export async function generatePackageLabel(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { packageId } = request.params as { packageId: string };
    
    const pdfBuffer = await packageLabelService.generatePackageLabel(parseInt(packageId));
    
    reply
      .type('application/pdf')
      .header('Content-Disposition', `attachment; filename="etiqueta-pacote-${packageId}.pdf"`)
      .send(pdfBuffer);
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function generateOrderLabel(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { orderId } = request.params as { orderId: string };
    
    const pdfBuffer = await packageLabelService.generateOrderLabel(parseInt(orderId));
    
    reply
      .type('application/pdf')
      .header('Content-Disposition', `attachment; filename="etiqueta-pedido-${orderId}.pdf"`)
      .send(pdfBuffer);
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function generateBatchLabels(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { packageIds } = request.body as { packageIds: number[] };
    
    if (!packageIds || !Array.isArray(packageIds) || packageIds.length === 0) {
      return reply.status(400).send({ error: 'IDs dos pacotes são obrigatórios' });
    }

    const buffer = await packageLabelService.generateBatchLabels(packageIds);
    
    reply.type('application/pdf');
    reply.header('Content-Disposition', 'attachment; filename="etiquetas_lote.pdf"');
    return reply.send(buffer);
  } catch (error) {
    console.error('Erro ao gerar etiquetas em lote:', error);
    return reply.status(500).send({ error: 'Erro interno do servidor' });
  }
}

export async function getLabelByTrackingCode(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { trackingCode } = request.params as { trackingCode: string };
    
    const result = await packageLabelService.getLabelByTrackingCode(trackingCode);
    
    if (!result) {
      return reply.status(404).send({ error: 'Etiqueta não encontrada' });
    }

    // Atualiza status para downloaded
    await packageLabelService.updateLabelStatus(trackingCode, 'downloaded');
    
    reply.type('application/pdf');
    reply.header('Content-Disposition', `attachment; filename="etiqueta_${trackingCode}.pdf"`);
    return reply.send(result.buffer);
  } catch (error) {
    console.error('Erro ao buscar etiqueta:', error);
    return reply.status(500).send({ error: 'Erro interno do servidor' });
  }
}

export async function getOrderLabels(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { orderId } = request.params as { orderId: string };
    
    const labels = await packageLabelService.getOrderLabels(parseInt(orderId));
    
    return reply.send(labels);
  } catch (error) {
    console.error('Erro ao listar etiquetas do pedido:', error);
    return reply.status(500).send({ error: 'Erro interno do servidor' });
  }
}

export async function updateLabelStatus(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { trackingCode } = request.params as { trackingCode: string };
    const { status } = request.body as { status: 'generated' | 'downloaded' | 'printed' };
    
    if (!['generated', 'downloaded', 'printed'].includes(status)) {
      return reply.status(400).send({ error: 'Status inválido' });
    }

    const label = await packageLabelService.updateLabelStatus(trackingCode, status);
    
    return reply.send(label);
  } catch (error) {
    console.error('Erro ao atualizar status da etiqueta:', error);
    return reply.status(500).send({ error: 'Erro interno do servidor' });
  }
}

export async function deleteLabel(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { trackingCode } = request.params as { trackingCode: string };
    
    await packageLabelService.deleteLabel(trackingCode);
    
    return reply.send({ message: 'Etiqueta removida com sucesso' });
  } catch (error) {
    console.error('Erro ao remover etiqueta:', error);
    return reply.status(500).send({ error: 'Erro interno do servidor' });
  }
}

// ============ CORREIOS INTEGRATION ============

export async function createPackageWithCorreios(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { orderId } = request.params as { orderId: string };
    
    const result = await packageLabelService.createPackageWithLabel(parseInt(orderId));
    
    reply.code(201).send({
      success: true,
      data: result
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function executeCompleteWorkflow(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { orderId } = request.params as { orderId: string };
    
    const result = await correiosWorkflowService.executeCompleteWorkflow(parseInt(orderId));
    
    reply.code(200).send({
      success: true,
      data: result
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function executeBatchWorkflow(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { orderIds } = request.body as { orderIds: number[] };
    
    const results = await correiosWorkflowService.executeBatchWorkflow(orderIds);
    
    reply.code(200).send({
      success: true,
      data: results
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function processAutomaticWorkflow(request: FastifyRequest, reply: FastifyReply) {
  try {
    const result = await correiosWorkflowService.processAutomaticWorkflow();
    
    reply.code(200).send({
      success: true,
      data: result
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function getWorkflowStatus(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { orderId } = request.params as { orderId: string };
    
    const status = await correiosWorkflowService.getWorkflowStatus(parseInt(orderId));
    
    reply.code(200).send({
      success: true,
      data: status
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function confirmDeparture(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { cn38Codes, departureData } = request.body as { 
      cn38Codes: string[]; 
      departureData: {
        flightNumber: string;
        departureDate: string;
        destination: string;
        airline: string;
      }
    };
    
    const result = await correiosWorkflowService.confirmDeparture(cn38Codes, departureData);
    
    reply.code(200).send({
      success: true,
      data: result
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function getCorreiosBalance(request: FastifyRequest, reply: FastifyReply) {
  try {
    const balance = await correiosApiService.getTrackingNumbersBalance();
    
    reply.code(200).send({
      success: true,
      data: balance
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function getAirlines(request: FastifyRequest, reply: FastifyReply) {
  try {
    const airlines = await correiosApiService.getAirlineList();
    
    reply.code(200).send({
      success: true,
      data: airlines
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}

export async function correiosHealthCheck(request: FastifyRequest, reply: FastifyReply) {
  try {
    const health = await correiosApiService.healthCheck();
    
    reply.code(200).send({
      success: true,
      data: health
    });
  } catch (error: any) {
    reply.code(500).send({
      success: false,
      error: error.message
    });
  }
}


// ============ REDIRECIONAMENTO FATURAS ============

export async function createRedirecionamentoFatura(request: FastifyRequest, reply: FastifyReply) {
  try {
    const data = request.body as {
      orderId?: number;
      faturaName: string;
      faturaDescription?: string;
      faturaValue: number;
      numeroSuite?: string;
      productId?: number;
    };
    
    const fatura = await redirecionamentoFaturaService.createRedirecionamentoFatura(data);
    
    reply.send({
      success: true,
      data: fatura
    });
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function listRedirecionamentoFaturas(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { status, numeroSuite, orderId, page, limit } = request.query as {
      status?: string;
      numeroSuite?: string;
      orderId?: string;
      page?: string;
      limit?: string;
    };
    
    const filters = {
      status,
      numeroSuite,
      orderId: orderId ? parseInt(orderId) : undefined,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20
    };
    
    const result = await redirecionamentoFaturaService.listRedirecionamentoFaturas(filters);
    
    reply.send({
      success: true,
      data: result
    });
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function generateRedirecionamentoFaturaPDF(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { faturaId } = request.params as { faturaId: string };
    
    const pdfBuffer = await redirecionamentoFaturaService.generateFaturaPDF(parseInt(faturaId));
    
    reply
      .type('application/pdf')
      .header('Content-Disposition', `attachment; filename="fatura-redirecionamento-${faturaId}.pdf"`)
      .send(pdfBuffer);
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function updateRedirecionamentoFaturaStatus(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { faturaId } = request.params as { faturaId: string };
    const { status } = request.body as { status: string };
    
    const fatura = await redirecionamentoFaturaService.updateFaturaStatus(parseInt(faturaId), status);
    
    reply.send({
      success: true,
      data: fatura
    });
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

// ============ PACKAGES ============

export async function createPackage(request: FastifyRequest, reply: FastifyReply) {
  try {
    const data = request.body as {
      orderId: number;
      trackingCode?: string;
      weight?: number;
      dimensions?: string;
      declarationValue?: number;
    };
    
    const packageData = await prisma.package.create({
      data: {
        orderId: data.orderId,
        trackingCode: data.trackingCode,
        weight: data.weight,
        dimensions: data.dimensions,
        declarationValue: data.declarationValue,
        status: 'pending'
      },
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      }
    });
    
    reply.send({
      success: true,
      data: packageData
    });
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function listPackages(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { status, containerId, orderId, page, limit } = request.query as {
      status?: string;
      containerId?: string;
      orderId?: string;
      page?: string;
      limit?: string;
    };
    
    const pageNum = page ? parseInt(page) : 1;
    const limitNum = limit ? parseInt(limit) : 20;
    const skip = (pageNum - 1) * limitNum;
    
    const where: any = {};
    if (status) where.status = status;
    if (containerId) where.containerId = parseInt(containerId);
    if (orderId) where.orderId = parseInt(orderId);
    
    const [packages, total] = await Promise.all([
      prisma.package.findMany({
        where,
        include: {
          order: {
            include: {
              store: true,
              suiteRef: true
            }
          },
          container: true
        },
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.package.count({ where })
    ]);
    
    reply.send({
      success: true,
      data: {
        packages,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

export async function updatePackage(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { packageId } = request.params as { packageId: string };
    const data = request.body as {
      trackingCode?: string;
      weight?: number;
      dimensions?: string;
      declarationValue?: number;
      status?: string;
    };
    
    const packageData = await prisma.package.update({
      where: { id: parseInt(packageId) },
      data,
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        },
        container: true
      }
    });
    
    reply.send({
      success: true,
      data: packageData
    });
  } catch (error: any) {
    reply.status(500).send({ 
      success: false, 
      error: error.message 
    });
  }
}

// ============ NOVOS ENDPOINTS PARA FLUXO COMPLETO ============

/**
 * POST /api/packages/load-order
 * Carrega dados do pedido para criar pacote (igual ao plugin WordPress)
 */
export async function loadOrderData(
  request: FastifyRequest<{ Body: LoadOrderBody }>,
  reply: FastifyReply
) {
  try {
    const { storeId, orderNumber } = request.body;

    const order = await prisma.order.findFirst({
      where: {
        storeId,
        orderNumber: orderNumber.toString()
      },
      include: {
        items: true,
        store: true
      }
    });

    if (!order) {
      return reply.status(404).send({
        success: false,
        error: 'Pedido não encontrado'
      });
    }

    const totalWeight = order.items.reduce((sum, item) => {
      const weight = parseFloat(item.weight as any) || 0;
      return sum + (weight * item.quantity);
    }, 0);

    const orderData = {
      orderId: order.id,
      orderNumber: order.orderNumber,
      recipientName: `${order.shippingFirstName || order.billingFirstName} ${order.shippingLastName || order.billingLastName}`.trim(),
      recipientCpf: order.shippingCpf || order.billingCpf,
      recipientAddress: order.shippingAddress1 || order.billingAddress1,
      recipientCity: order.shippingCity || order.billingCity,
      recipientState: order.shippingState || order.billingState,
      recipientZipCode: order.shippingPostcode || order.billingPostcode,
      packagingWidth: 20,
      packagingHeight: 15,
      packagingLength: 30,
      totalWeight: Math.ceil(totalWeight) || 1000,
      distributionModality: '33162',
      taxPaymentMethod: 'DDU',
      currency: 'USD',
      freightPaidValue: parseFloat(order.shippingTotal.toString()) || 0,
      items: order.items.map(item => ({
        hsCode: (item.metaData as any)?.ncm || (item.metaData as any)?._ncm || '',
        description: item.name,
        quantity: item.quantity,
        value: parseFloat(item.price.toString())
      }))
    };

    return reply.send({ success: true, data: orderData });
  } catch (error: any) {
    return reply.status(500).send({ success: false, error: error.message });
  }
}

export async function createPackageRecord(
  request: FastifyRequest<{ Body: CreatePackageBody }>,
  reply: FastifyReply
) {
  try {
    const data = request.body;
    const packageRecord = await prisma.package.create({
      data: {
        orderId: data.orderId,
        packagingWidth: data.packagingWidth,
        packagingHeight: data.packagingHeight,
        packagingLength: data.packagingLength,
        totalWeight: data.totalWeight,
        distributionModality: data.distributionModality,
        taxPaymentMethod: data.taxPaymentMethod,
        currency: data.currency,
        freightPaidValue: data.freightPaidValue,
        status: 'pending'
      }
    });
    return reply.send({ success: true, data: { package: packageRecord } });
  } catch (error: any) {
    return reply.status(500).send({ success: false, error: error.message });
  }
}

export async function createPackageInCorreios(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  try {
    const packageId = parseInt(request.params.id);
    const result = await correiosService.createPackageFromOrder(packageId);
    return reply.send({ success: true, data: { trackingCode: result.trackingCode } });
  } catch (error: any) {
    return reply.status(500).send({ success: false, error: error.message });
  }
}

export async function getAvailablePackagesForContainer(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const packages = await prisma.package.findMany({
      where: { trackingCode: { not: null }, containerId: null },
      include: { order: { select: { id: true, orderNumber: true } } }
    });
    return reply.send({ success: true, data: { packages } });
  } catch (error: any) {
    return reply.status(500).send({ success: false, error: error.message });
  }
}

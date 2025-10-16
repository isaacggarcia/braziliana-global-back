import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface CreateDeclarationData {
  orderId?: number;
  senderName: string;
  senderAddress: string;
  senderCity: string;
  senderState: string;
  senderZip: string;
  senderCountry?: string;
  recipientName: string;
  recipientAddress: string;
  recipientCity: string;
  recipientState: string;
  recipientZip: string;
  recipientCountry: string;
  items: Array<{
    description: string;
    quantity: number;
    value: number;
    weight: number;
    hsCode?: string;
  }>;
  shippingType: string;
  purpose?: string;
  invoiceNumber?: string;
}

export class DeclarationService {
  async createDeclaration(data: CreateDeclarationData, userId?: number) {
    // Calcular totais
    const totalValue = data.items.reduce((sum, item) => sum + (item.value * item.quantity), 0);
    const totalWeight = data.items.reduce((sum, item) => sum + (item.weight * item.quantity), 0);
    
    const declaration = await prisma.declaration.create({
      data: {
        orderId: data.orderId,
        senderName: data.senderName,
        senderAddress: data.senderAddress,
        senderCity: data.senderCity,
        senderState: data.senderState,
        senderZip: data.senderZip,
        senderCountry: data.senderCountry || 'BR',
        recipientName: data.recipientName,
        recipientAddress: data.recipientAddress,
        recipientCity: data.recipientCity,
        recipientState: data.recipientState,
        recipientZip: data.recipientZip,
        recipientCountry: data.recipientCountry,
        items: data.items,
        totalValue,
        totalWeight,
        shippingType: data.shippingType,
        purpose: data.purpose,
        invoiceNumber: data.invoiceNumber,
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customerEmail: true,
          },
        },
      },
    });
    
    await logActivity({
      userId,
      action: 'create',
      entity: 'declaration',
      entityId: declaration.id.toString(),
      description: `Declaração criada para pedido ${data.orderId || 'sem pedido'} - Valor: ${totalValue}`,
    });
    
    return declaration;
  }
  
  async createDeclarationFromOrder(orderId: number, additionalData?: Partial<CreateDeclarationData>, userId?: number) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        store: true,
      },
    });
    
    if (!order) {
      throw new Error('Pedido não encontrado');
    }
    
    // Extrair dados do pedido para a declaração
    const declarationData: CreateDeclarationData = {
      orderId: order.id,
      
      // Dados do remetente (da loja)
      senderName: additionalData?.senderName || 'Braziliana Shop',
      senderAddress: additionalData?.senderAddress || 'Endereço da loja',
      senderCity: additionalData?.senderCity || 'São Paulo',
      senderState: additionalData?.senderState || 'SP',
      senderZip: additionalData?.senderZip || '01000-000',
      senderCountry: additionalData?.senderCountry || 'BR',
      
      // Dados do destinatário (do pedido)
      recipientName: `${order.shippingFirstName || order.billingFirstName || ''} ${order.shippingLastName || order.billingLastName || ''}`.trim(),
      recipientAddress: order.shippingAddress1 || order.billingAddress1 || '',
      recipientCity: order.shippingCity || order.billingCity || '',
      recipientState: order.shippingState || order.billingState || '',
      recipientZip: order.shippingPostcode || order.billingPostcode || '',
      recipientCountry: order.shippingCountry || order.billingCountry || '',
      
      // Itens do pedido
      items: order.items.map(item => ({
        description: item.name,
        quantity: item.quantity,
        value: parseFloat(item.price.toString()),
        weight: parseFloat(item.weight?.toString() || '0.1'), // Peso padrão se não informado
        hsCode: additionalData?.items?.find(i => i.description === item.name)?.hsCode,
      })),
      
      shippingType: additionalData?.shippingType || 'commercial',
      purpose: additionalData?.purpose || 'Venda de produtos',
      invoiceNumber: additionalData?.invoiceNumber || order.orderNumber || undefined,
    };
    
    return this.createDeclaration(declarationData, userId);
  }
  
  async updateDeclaration(id: number, data: Partial<CreateDeclarationData>, userId?: number) {
    const existingDeclaration = await prisma.declaration.findUnique({
      where: { id },
    });
    
    if (!existingDeclaration) {
      throw new Error('Declaração não encontrada');
    }
    
    // Recalcular totais se os itens foram alterados
    let totalValue = parseFloat(existingDeclaration.totalValue.toString());
    let totalWeight = parseFloat(existingDeclaration.totalWeight.toString());
    
    if (data.items) {
      totalValue = data.items.reduce((sum, item) => sum + (item.value * item.quantity), 0);
      totalWeight = data.items.reduce((sum, item) => sum + (item.weight * item.quantity), 0);
    }
    
    const declaration = await prisma.declaration.update({
      where: { id },
      data: {
        ...(data.senderName && { senderName: data.senderName }),
        ...(data.senderAddress && { senderAddress: data.senderAddress }),
        ...(data.senderCity && { senderCity: data.senderCity }),
        ...(data.senderState && { senderState: data.senderState }),
        ...(data.senderZip && { senderZip: data.senderZip }),
        ...(data.senderCountry && { senderCountry: data.senderCountry }),
        ...(data.recipientName && { recipientName: data.recipientName }),
        ...(data.recipientAddress && { recipientAddress: data.recipientAddress }),
        ...(data.recipientCity && { recipientCity: data.recipientCity }),
        ...(data.recipientState && { recipientState: data.recipientState }),
        ...(data.recipientZip && { recipientZip: data.recipientZip }),
        ...(data.recipientCountry && { recipientCountry: data.recipientCountry }),
        ...(data.items && { items: data.items, totalValue, totalWeight }),
        ...(data.shippingType && { shippingType: data.shippingType }),
        ...(data.purpose && { purpose: data.purpose }),
        ...(data.invoiceNumber && { invoiceNumber: data.invoiceNumber }),
      },
      include: {
        order: true,
      },
    });
    
    await logActivity({
      userId,
      action: 'update',
      entity: 'declaration',
      entityId: id.toString(),
      description: `Declaração atualizada - Valor: ${totalValue}`,
    });
    
    return declaration;
  }
  
  async getDeclarations(filters?: {
    orderId?: number;
    recipientCountry?: string;
    shippingType?: string;
    startDate?: Date;
    endDate?: Date;
  }) {
    const where: any = {};
    
    if (filters?.orderId) {
      where.orderId = filters.orderId;
    }
    
    if (filters?.recipientCountry) {
      where.recipientCountry = filters.recipientCountry;
    }
    
    if (filters?.shippingType) {
      where.shippingType = filters.shippingType;
    }
    
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate }),
      };
    }
    
    return prisma.declaration.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customerEmail: true,
            total: true,
            currency: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  
  async getDeclarationById(id: number) {
    return prisma.declaration.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            store: true,
            items: true,
          },
        },
      },
    });
  }
  
  async deleteDeclaration(id: number, userId?: number) {
    const declaration = await prisma.declaration.findUnique({
      where: { id },
    });
    
    if (!declaration) {
      throw new Error('Declaração não encontrada');
    }
    
    await prisma.declaration.delete({
      where: { id },
    });
    
    await logActivity({
      userId,
      action: 'delete',
      entity: 'declaration',
      entityId: id.toString(),
      description: 'Declaração excluída',
    });
    
    return { message: 'Declaração excluída com sucesso' };
  }
  
  async getDeclarationStats() {
    const [
      totalDeclarations,
      declarationsByType,
      declarationsByCountry,
      totalValue,
    ] = await Promise.all([
      prisma.declaration.count(),
      prisma.declaration.groupBy({
        by: ['shippingType'],
        _count: { id: true },
      }),
      prisma.declaration.groupBy({
        by: ['recipientCountry'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
      prisma.declaration.aggregate({
        _sum: { totalValue: true },
      }),
    ]);
    
    return {
      totalDeclarations,
      declarationsByType: declarationsByType.reduce((acc, item) => {
        acc[item.shippingType] = item._count.id;
        return acc;
      }, {} as Record<string, number>),
      topCountries: declarationsByCountry.map(item => ({
        country: item.recipientCountry,
        count: item._count.id,
      })),
      totalValue: parseFloat(totalValue._sum.totalValue?.toString() || '0'),
    };
  }
}

export const declarationService = new DeclarationService();

import PDFKit from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { prisma } from '../config/database';
import { logActivity, sanitizeFilename } from '../utils/logger';

export interface PackslipData {
  orderId: number;
  template?: string;
  language?: string;
}

export class PackslipService {
  private uploadsDir = path.join(process.cwd(), 'uploads', 'packslips');
  
  constructor() {
    // Criar diretório de uploads se não existir
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }
  
  async generatePackslip(data: PackslipData, userId?: number) {
    const order = await prisma.order.findUnique({
      where: { id: data.orderId },
      include: {
        store: true,
        items: true,
      },
    });
    
    if (!order) {
      throw new Error('Pedido não encontrado');
    }
    
    // Gerar nome do arquivo
    const filename = sanitizeFilename(`packslip_${order.orderNumber || order.id}_${Date.now()}.pdf`);
    const filePath = path.join(this.uploadsDir, filename);
    
    // Criar PDF
    const doc = new PDFKit({ margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    
    // Cabeçalho
    doc.fontSize(20).text('PACKSLIP / RESUMO DO PEDIDO', { align: 'center' });
    doc.moveDown();
    
    // Informações da loja
    doc.fontSize(14).text('REMETENTE:', { underline: true });
    doc.fontSize(12)
       .text('Braziliana Shop')
       .text('Endereço da loja')
       .text('São Paulo, SP - Brasil')
       .text('CEP: 01000-000')
       .moveDown();
    
    // Informações do pedido
    doc.fontSize(14).text('INFORMAÇÕES DO PEDIDO:', { underline: true });
    doc.fontSize(12)
       .text(`Número do Pedido: ${order.orderNumber || order.id}`)
       .text(`Data: ${order.dateCreated.toLocaleDateString('pt-BR')}`)
       .text(`Status: ${order.status}`)
       .text(`Loja: ${order.store.name}`)
       .text(`Total: ${order.total} ${order.currency}`)
       .moveDown();
    
    // Informações do destinatário
    doc.fontSize(14).text('DESTINATÁRIO:', { underline: true });
    const recipientName = `${order.shippingFirstName || order.billingFirstName || ''} ${order.shippingLastName || order.billingLastName || ''}`.trim();
    const recipientAddress = order.shippingAddress1 || order.billingAddress1 || '';
    const recipientCity = order.shippingCity || order.billingCity || '';
    const recipientState = order.shippingState || order.billingState || '';
    const recipientZip = order.shippingPostcode || order.billingPostcode || '';
    const recipientCountry = order.shippingCountry || order.billingCountry || '';
    
    doc.fontSize(12)
       .text(`Nome: ${recipientName}`)
       .text(`Email: ${order.customerEmail || ''}`)
       .text(`Telefone: ${order.customerPhone || ''}`)
       .text(`Endereço: ${recipientAddress}`)
       .text(`Cidade: ${recipientCity}`)
       .text(`Estado: ${recipientState}`)
       .text(`CEP: ${recipientZip}`)
       .text(`País: ${recipientCountry}`)
       .moveDown();
    
    // Itens do pedido
    doc.fontSize(14).text('ITENS DO PEDIDO:', { underline: true });
    doc.moveDown(0.5);
    
    // Cabeçalho da tabela
    const tableTop = doc.y;
    const itemX = 50;
    const qtyX = 300;
    const priceX = 350;
    const totalX = 450;
    
    doc.fontSize(10)
       .text('Item', itemX, tableTop, { width: 240 })
       .text('Qtd', qtyX, tableTop, { width: 40 })
       .text('Preço', priceX, tableTop, { width: 80 })
       .text('Total', totalX, tableTop, { width: 80 });
    
    // Linha separadora
    doc.moveTo(itemX, tableTop + 15)
       .lineTo(530, tableTop + 15)
       .stroke();
    
    let currentY = tableTop + 25;
    
    for (const item of order.items) {
      doc.fontSize(9)
         .text(item.name, itemX, currentY, { width: 240 })
         .text(item.quantity.toString(), qtyX, currentY, { width: 40 })
         .text(`${item.price} ${order.currency}`, priceX, currentY, { width: 80 })
         .text(`${item.total} ${order.currency}`, totalX, currentY, { width: 80 });
      
      if (item.sku) {
        currentY += 12;
        doc.fontSize(8)
           .fillColor('gray')
           .text(`SKU: ${item.sku}`, itemX, currentY, { width: 240 })
           .fillColor('black');
      }
      
      currentY += 20;
      
      // Nova página se necessário
      if (currentY > 700) {
        doc.addPage();
        currentY = 50;
      }
    }
    
    // Totais
    doc.moveDown();
    const totalsX = 350;
    doc.fontSize(10)
       .text(`Subtotal: ${order.subtotal} ${order.currency}`, totalsX)
       .text(`Frete: ${order.shippingTotal} ${order.currency}`, totalsX)
       .text(`Impostos: ${order.taxTotal} ${order.currency}`, totalsX);
    
    doc.fontSize(12)
       .text(`TOTAL: ${order.total} ${order.currency}`, totalsX, undefined, { underline: true });
    
    // Observações
    doc.moveDown();
    doc.fontSize(10)
       .text('OBSERVAÇÕES:', { underline: true })
       .text('- Confira todos os itens antes de aceitar a entrega')
       .text('- Em caso de avarias, anote na presença do entregador')
       .text('- Guarde este documento para garantia dos produtos');
    
    // Rodapé
    doc.fontSize(8)
       .text(`Documento gerado em ${new Date().toLocaleString('pt-BR')}`, 50, 750, { align: 'center' });
    
    doc.end();
    
    // Aguardar conclusão da escrita
    await new Promise((resolve, reject) => {
      stream.on('finish', () => resolve(undefined));
      stream.on('error', reject);
    });
    
    // Obter tamanho do arquivo
    const stats = fs.statSync(filePath);
    
    // Salvar no banco
    const packslip = await prisma.packslip.create({
      data: {
        orderId: data.orderId,
        filename,
        pdfPath: filePath,
        pdfSize: stats.size,
        template: data.template || 'default',
        language: data.language || 'pt-BR',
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
      action: 'generate',
      entity: 'packslip',
      entityId: packslip.id.toString(),
      description: `Packslip gerado para pedido ${order.orderNumber || order.id}`,
    });
    
    return packslip;
  }
  
  async getPackslips(filters?: {
    orderId?: number;
    startDate?: Date;
    endDate?: Date;
  }) {
    const where: any = {};
    
    if (filters?.orderId) {
      where.orderId = filters.orderId;
    }
    
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate }),
      };
    }
    
    return prisma.packslip.findMany({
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
  
  async getPackslipById(id: number) {
    return prisma.packslip.findUnique({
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
  
  async downloadPackslip(id: number) {
    const packslip = await prisma.packslip.findUnique({
      where: { id },
    });
    
    if (!packslip) {
      throw new Error('Packslip não encontrado');
    }
    
    if (!fs.existsSync(packslip.pdfPath)) {
      throw new Error('Arquivo PDF não encontrado');
    }
    
    return {
      filename: packslip.filename,
      path: packslip.pdfPath,
      size: packslip.pdfSize,
    };
  }
  
  async deletePackslip(id: number, userId?: number) {
    const packslip = await prisma.packslip.findUnique({
      where: { id },
    });
    
    if (!packslip) {
      throw new Error('Packslip não encontrado');
    }
    
    // Remover arquivo físico
    if (fs.existsSync(packslip.pdfPath)) {
      fs.unlinkSync(packslip.pdfPath);
    }
    
    // Remover do banco
    await prisma.packslip.delete({
      where: { id },
    });
    
    await logActivity({
      userId,
      action: 'delete',
      entity: 'packslip',
      entityId: id.toString(),
      description: 'Packslip excluído',
    });
    
    return { message: 'Packslip excluído com sucesso' };
  }
  
  async regeneratePackslip(id: number, userId?: number) {
    const existingPackslip = await prisma.packslip.findUnique({
      where: { id },
      include: { order: true },
    });
    
    if (!existingPackslip) {
      throw new Error('Packslip não encontrado');
    }
    
    // Remover arquivo antigo
    if (fs.existsSync(existingPackslip.pdfPath)) {
      fs.unlinkSync(existingPackslip.pdfPath);
    }
    
    // Remover registro antigo
    await prisma.packslip.delete({
      where: { id },
    });
    
    // Gerar novo packslip
    return this.generatePackslip({
      orderId: existingPackslip.orderId!,
      template: existingPackslip.template,
      language: existingPackslip.language,
    }, userId);
  }
}

export const packslipService = new PackslipService();

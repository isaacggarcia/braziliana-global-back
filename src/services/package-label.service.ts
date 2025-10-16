import { prisma } from '../config/database';
import PDFDocument from 'pdfkit';
import JsBarcode from 'jsbarcode';
import { createCanvas, Canvas } from 'canvas';
import * as fs from 'fs';
import * as path from 'path';
import { CorreiosApiService } from './correios-api.service';

export class PackageLabelService {
  private readonly uploadsDir = path.join(process.cwd(), 'uploads', 'labels');
  private correiosService: CorreiosApiService;

  constructor() {
    // Garante que o diretório existe
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
    
    this.correiosService = new CorreiosApiService();
  }
  
  /**
   * Extrai valor de um meta_data array (formato WordPress)
   */
  private getMetaValue(metaData: any[], key: string): string | null {
    if (!Array.isArray(metaData)) return null;
    const meta = metaData.find((m: any) => m.key === key);
    return meta ? meta.value : null;
  }
  
  /**
   * Gera e armazena etiqueta PDF para um pacote
   */
  async generatePackageLabel(packageId: number): Promise<{ buffer: Buffer; labelRecord: any }> {
    const packageData = await prisma.package.findUnique({
      where: { id: packageId },
      include: {
        order: {
          include: {
            store: true
          }
        }
      }
    });

    if (!packageData) {
      throw new Error('Pacote não encontrado');
    }

    const buffer = await this.generateCorreiosLabelPDF(packageData);
    const labelRecord = await this.storeLabelFile(packageData.orderId, packageId, packageData.trackingCode || `PKG${Date.now()}`, buffer);
    
    return { buffer, labelRecord };
  }

  /**
   * Gera e armazena etiqueta PDF para um pedido (cria pacote se necessário)
   */
  async generateOrderLabel(orderId: number): Promise<{ buffer: Buffer; labelRecord: any }> {
    // Busca ou cria pacote para o pedido
    let packageData = await prisma.package.findFirst({
      where: { orderId },
      include: {
        order: {
          include: {
            store: true
          }
        }
      }
    });

    if (!packageData) {
      // Cria pacote automaticamente
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          store: true
        }
      });

      if (!order) {
        throw new Error('Pedido não encontrado');
      }

      // Extrai dados do rawData
      const rawData = order.rawData ? JSON.parse(order.rawData as string) : {};
      const weight = rawData.weight || 0.5; // peso padrão
      const declarationValue = rawData.total || order.total || 0;

      packageData = await prisma.package.create({
        data: {
          orderId,
          trackingCode: order.trackingCode || `PKG${Date.now()}`,
          weight,
          declarationValue,
          status: 'pending'
        },
        include: {
          order: {
            include: {
              store: true
            }
          }
        }
      });
    }

    const buffer = await this.generateCorreiosLabelPDF(packageData);
    const labelRecord = await this.storeLabelFile(packageData.orderId, packageData.id, packageData.trackingCode || `PKG${Date.now()}`, buffer);
    
    return { buffer, labelRecord };
  }

  /**
   * Gera etiqueta PDF diretamente de um pedido (sem criar pacote)
   */
  async generateCorreiosLabelFromOrder(order: any): Promise<Buffer> {
    // Criar objeto packageData temporário com dados do pedido
    const packageData = {
      trackingCode: order.extendedMetadata?._tracking_code || order.trackingCode || `TEMP${Date.now()}`,
      order: order
    };
    
    return await this.generateCorreiosLabelPDF(packageData);
  }

  /**
   * Busca etiqueta armazenada pelo tracking code
   */
  async getLabelByTrackingCode(trackingCode: string): Promise<{ buffer: Buffer; labelRecord: any } | null> {
    const labelRecord = await prisma.packageLabel.findUnique({
      where: { trackingCode },
      include: {
        order: true,
        package: true
      }
    });

    if (!labelRecord) {
      return null;
    }

    if (!fs.existsSync(labelRecord.filePath)) {
      throw new Error('Arquivo da etiqueta não encontrado');
    }

    const buffer = fs.readFileSync(labelRecord.filePath);
    return { buffer, labelRecord };
  }

  /**
   * Lista etiquetas de um pedido
   */
  async getOrderLabels(orderId: number) {
    return await prisma.packageLabel.findMany({
      where: { orderId },
      include: {
        package: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
  }

  /**
   * Gera múltiplas etiquetas em um único PDF
   */
  async generateBatchLabels(packageIds: number[]): Promise<Buffer> {
    const packages = await prisma.package.findMany({
      where: {
        id: {
          in: packageIds
        }
      },
      include: {
        order: {
          include: {
            store: true
          }
        }
      }
    });

    if (packages.length === 0) {
      throw new Error('Nenhum pacote encontrado');
    }

    // Cria PDF com múltiplas páginas
    const doc = new PDFDocument({
      size: [283.46, 425.20], // 10cm x 15cm
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    });

    const chunks: Buffer[] = [];
    doc.on('data', chunk => chunks.push(chunk));
    
    for (let i = 0; i < packages.length; i++) {
      if (i > 0) {
        doc.addPage();
      }
      await this.addLabelToPage(doc, packages[i]);
    }

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
    });
  }

  /**
   * Armazena arquivo da etiqueta
   */
  private async storeLabelFile(orderId: number, packageId: number | null, trackingCode: string, buffer: Buffer) {
    const fileName = `label_${trackingCode}_${Date.now()}.pdf`;
    const filePath = path.join(this.uploadsDir, fileName);
    
    // Salva arquivo
    fs.writeFileSync(filePath, buffer);
    
    // Verifica se já existe registro
    const existingLabel = await prisma.packageLabel.findUnique({
      where: { trackingCode }
    });

    if (existingLabel) {
      // Remove arquivo antigo se existir
      if (fs.existsSync(existingLabel.filePath)) {
        fs.unlinkSync(existingLabel.filePath);
      }
      
      // Atualiza registro
      return await prisma.packageLabel.update({
        where: { trackingCode },
        data: {
          fileName,
          filePath,
          fileSize: buffer.length,
          status: 'generated',
          updatedAt: new Date()
        }
      });
    } else {
      // Cria novo registro
      return await prisma.packageLabel.create({
        data: {
          orderId,
          packageId,
          trackingCode,
          fileName,
          filePath,
          fileSize: buffer.length,
          status: 'generated'
        }
      });
    }
  }

  /**
   * Gera PDF da etiqueta IDÊNTICO ao padrão dos Correios
   */
  private async generateCorreiosLabelPDF(packageData: any): Promise<Buffer> {
    const order = packageData.order;
    const metadata = order.extendedMetadata || {};
    
    // Usar dados diretos do pedido (já estão no banco)
    const recipientName = `${order.shippingFirstName || order.billingFirstName || ''} ${order.shippingLastName || order.billingLastName || ''}`.trim();
    const recipientAddress = order.shippingAddress1 || order.billingAddress1 || '';
    const recipientNumber = metadata._shipping_number || metadata._billing_number || 'S/N';
    const recipientComplement = order.shippingAddress2 || order.billingAddress2 || '';
    const recipientCity = order.shippingCity || order.billingCity || '';
    const recipientState = order.shippingState || order.billingState || '';
    const recipientPostcode = order.shippingPostcode || order.billingPostcode || '';
    const recipientNeighborhood = metadata._shipping_neighborhood || metadata._billing_neighborhood || '';
    const recipientCpf = metadata._billing_cpf || metadata._shipping_cpf || '';
    
    // Dados do pedido
    const orderId = order.externalId || order.id;
    const trackingCode = packageData.trackingCode;
    
    // Buscar itens do pedido
    const lineItems = order.items || [];
    
    // Calcular peso total somando os pesos dos itens
    let totalWeight = 0;
    lineItems.forEach((item: any) => {
      const itemMetaData = item.meta_data || item.metaData || [];
      const itemWeight = parseFloat(this.getMetaValue(itemMetaData, '_weight') || '0');
      const quantity = parseInt(item.quantity || 1);
      totalWeight += itemWeight * quantity;
    });
    
    // Se não conseguiu calcular, usa valor padrão
    const weight = totalWeight > 0 ? totalWeight : (order.totalWeight || metadata._total_weight || 0.5);
    
    // Configurações dos Correios
    const senderName = 'BRAZILIANA GLOBAL';
    const senderAddress = 'Rua Example, 123';
    const senderCity = 'Miami';
    const senderCountry = 'US';
    const contractNumber = process.env.CORREIOS_CONTRACT || '9912345678';
    
    // Cria PDF com dimensões exatas dos Correios: 100mm x 150mm
    const doc = new PDFDocument({
      size: [283.46, 425.20], // 100mm x 150mm em pontos
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      autoFirstPage: false
    });
    
    // Adiciona apenas UMA página
    doc.addPage();

    const chunks: Buffer[] = [];
    doc.on('data', chunk => chunks.push(chunk));
    
    // Caminhos das logos
    const logoTransamericaPath = path.join(process.cwd(), 'uploads', 'assets', 'logo-transamerica.png');
    const logoCorreiosPath = path.join(process.cwd(), 'uploads', 'assets', 'logo-correios.png');
    
    // HEADER - Layout idêntico ao original
    
    // Logo TransAmerica (esquerda superior)
    if (fs.existsSync(logoTransamericaPath)) {
      doc.image(logoTransamericaPath, 10, 10, { width: 50, height: 25 });
    }
    
    // Logo Correios (centro superior) - proporção correta
    if (fs.existsSync(logoCorreiosPath)) {
      doc.image(logoCorreiosPath, 100, 8, { width: 70, height: 35, fit: [70, 35] });
    }
    
    // Círculo preto grande (direita superior)
    doc.circle(240, 25, 23).fill('black');
    
    // Informações do pedido (abaixo da logo TransAmerica)
    doc.fillColor('black')
       .fontSize(9)
       .font('Helvetica')
       .text(`Order #: ${orderId}`, 10, 45)
       .text('DDU', 10, 57);
    
    // Informações do serviço (direita) - alinhado à direita
    doc.fontSize(11)
       .font('Helvetica-Bold')
       .text('PACKET STANDARD', 175, 52, { align: 'right', width: 95 })
       .fontSize(8)
       .font('Helvetica')
       .text(`Contrato ${contractNumber}`, 175, 75, { align: 'right', width: 95 });
    
    // TRACKING NUMBER com código de barras
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text(trackingCode, -10, 80, { align: 'center', width: 269 });
    
    // Código de barras do tracking - mais compacto para US ao lado
    const trackingBarcode = await this.generateBarcode(trackingCode, 230, 40);
    doc.image(trackingBarcode, 7, 95, { width: 230, height: 40 });
    
    // Classe de serviço - ao lado do código de barras, bem posicionado
    doc.fontSize(20)
       .font('Helvetica-Bold')
       .text('US', 245, 100);
    
    // SEÇÃO DO DESTINATÁRIO
    // Campos de assinatura - compacto como original
    doc.fontSize(7)
       .font('Helvetica')
       .text('Recebedor:', 7, 140)
       .text('Assinatura:', 7, 152)
       .text('Documento:', 180, 152);
    
    // Linhas para assinatura
    doc.moveTo(55, 145).lineTo(170, 145).stroke();
    doc.moveTo(55, 157).lineTo(170, 157).stroke();
    doc.moveTo(230, 157).lineTo(270, 157).stroke();
    
    // Caixa do destinatário - reduzida
    doc.rect(7, 165, 269, 60).stroke();
    
    // Título da seção com fundo preto
    doc.rect(7, 165, 90, 12).fill('black');
    doc.fontSize(8)
       .font('Helvetica-Bold')
       .fillColor('white')
       .text('DESTINATÁRIO', 10, 169)
       .fillColor('black');
    
    // Dados do destinatário - compacto
    doc.fontSize(7)
       .font('Helvetica')
       .text(recipientName, 10, 180)
       .text(`${recipientAddress}, ${recipientNumber}`, 10, 190)
       .text(recipientComplement || recipientNeighborhood, 10, 200)
       .text(`${recipientCity}/${recipientState}`, 10, 210);
    
    // Código de barras do CEP (lado direito da caixa)
    if (recipientPostcode) {
      const cepNumbers = recipientPostcode.replace(/\D/g, '');
      if (cepNumbers.length >= 5) {
        const cepBarcode = await this.generateBarcode(cepNumbers, 100, 35);
        doc.image(cepBarcode, 170, 175, { width: 100, height: 35 });
        
        doc.fontSize(14)
           .font('Helvetica-Bold')
           .text(recipientPostcode, 170, 213, { align: 'center', width: 100 });
      }
    }
    
    // SEÇÃO DE INSTRUÇÕES - compacta
    doc.fontSize(6)
       .font('Helvetica-Bold')
       .text('Instrução do Remetente no caso de não nacionalização:', 7, 230);
    
    // Checkbox para retorno à origem
    doc.rect(7, 240, 5, 5).stroke();
    doc.fontSize(7).text('X', 7, 240);
    doc.fontSize(5)
       .font('Helvetica')
       .text('Retorno à origem', 15, 241);
    
    // Informações de contato
    doc.fontSize(4)
       .text('Dúvidas e reclamações:', 7, 250)
       .text('contato@brazilianashop.com / https://brazilianashop.com.br', 7, 255);
    
    // Seção de devolução
    doc.fontSize(6)
       .font('Helvetica-Bold')
       .text('DEVOLUÇÃO:', 7, 263);
    
    doc.fontSize(4)
       .font('Helvetica')
       .text('(Em caso de não entrega ao remetente, entregar para:)', 7, 269)
       .text(senderName, 7, 274)
       .text(`${senderAddress} - ${senderCity}`, 7, 279)
       .text(`${senderCountry}`, 7, 284);
    
    // Informações do remetente (lado direito)
    doc.fontSize(6)
       .font('Helvetica-Bold')
       .text('Remetente:', 160, 245)
       .font('Helvetica')
       .fontSize(5)
       .text('Fabiana Bond', 160, 252)
       .text('1227 W Broad St', 160, 258)
       .text('Falls Church', 160, 264)
       .text('US', 160, 270)
       .font('Helvetica-Bold')
       .fontSize(6)
       .text('Braziliana', 160, 276);
    
    // DECLARAÇÃO ALFANDEGÁRIA - Exatamente como a referência
    const tableY = 290;
    
    // Cabeçalho da tabela
    doc.rect(7, tableY, 269, 8).stroke();
    doc.fontSize(5)
       .font('Helvetica-Bold')
       .text('Declaração para Alfândega', 10, tableY + 2)
       .text('Pode ser aberto Ex Officio 1/1', 200, tableY + 2);
    
    // Cabeçalhos das colunas
    const colY = tableY + 8;
    doc.rect(7, colY, 269, 8).stroke();
    
    // Divisões das colunas: Cod SH | Qtde | Descrição | Peso KG | Unit USD | Valor USD
    const colWidths = [35, 20, 110, 30, 35, 39];
    let colX = 7;
    
    colWidths.forEach((width, index) => {
      if (index > 0) {
        doc.moveTo(colX, colY).lineTo(colX, colY + 8).stroke();
      }
      colX += width;
    });
    
    doc.fontSize(5)
       .font('Helvetica-Bold')
       .text('Cod SH', 10, colY + 2)
       .text('Qtde', 45, colY + 2)
       .text('Descrição do Conteúdo', 65, colY + 2)
       .text('Peso KG', 177, colY + 2)
       .text('Unit USD', 207, colY + 2)
       .text('Valor USD', 242, colY + 2);
    
    // Dados dos itens (máximo 3 linhas)
    let itemY = colY + 8;
    let totalValue = 0;
    
    const itemsToShow = lineItems.slice(0, 3);
    itemsToShow.forEach((item: any, index: number) => {
      // Extrair dados do meta_data (formato WordPress: array de {key, value})
      const itemMetaData = item.meta_data || item.metaData || [];
      
      // DEBUG: Log do primeiro item
      if (index === 0) {
        console.log('🔍 [LABEL] Primeiro item meta_data:', {
          hasMetaData: !!itemMetaData,
          isArray: Array.isArray(itemMetaData),
          length: itemMetaData?.length,
          weight: this.getMetaValue(itemMetaData, '_weight'),
          ncm: this.getMetaValue(itemMetaData, '_ncm'),
          declarationValue: this.getMetaValue(itemMetaData, '_declaration_value')
        });
      }
      
      // Buscar valores no meta_data
      const itemWeight = parseFloat(this.getMetaValue(itemMetaData, '_weight') || '0');
      const itemNcm = this.getMetaValue(itemMetaData, '_ncm') || this.getMetaValue(itemMetaData, '_new_ncm') || item.ncmCode || '0000000';
      const declarationValue = parseFloat(this.getMetaValue(itemMetaData, '_declaration_value') || item.price || item.total || '0');
      
      const quantity = parseInt(item.quantity || 1);
      const itemTotal = declarationValue * quantity;
      totalValue += itemTotal;
      
      doc.rect(7, itemY, 269, 10).stroke();
      
      // Divisões das colunas
      colX = 7;
      colWidths.forEach((width, colIndex) => {
        if (colIndex > 0) {
          doc.moveTo(colX, itemY).lineTo(colX, itemY + 10).stroke();
        }
        colX += width;
      });
      
      doc.fontSize(4)
         .font('Helvetica')
         .text(itemNcm, 10, itemY + 2, { width: 30 })
         .text(quantity.toString(), 45, itemY + 2)
         .text((item.name || 'Produto').substring(0, 40), 65, itemY + 2, { width: 105 })
         .text(itemWeight.toFixed(2), 177, itemY + 2)
         .text(declarationValue.toFixed(2), 207, itemY + 2)
         .text(itemTotal.toFixed(2), 242, itemY + 2);
      
      itemY += 10;
    });
    
    // Totais - exatamente como a referência
    const freightValue = parseFloat(metadata._shipping_total || order.shippingTotal || 10.00);
    const insuranceValue = 0.00;
    const grandTotal = totalValue + freightValue + insuranceValue;
    
    // Posição da linha divisória (entre Unit USD e Valor USD)
    const totalDividerX = 202; // Início da coluna Unit USD
    
    // Linha do frete
    doc.rect(7, itemY, 269, 7).stroke();
    doc.moveTo(totalDividerX, itemY).lineTo(totalDividerX, itemY + 7).stroke();
    doc.fontSize(5)
       .font('Helvetica')
       .text('Frete USD:', 10, itemY + 2)
       .text(freightValue.toFixed(2), 242, itemY + 2);
    itemY += 7;
    
    // Linha do seguro
    doc.rect(7, itemY, 269, 7).stroke();
    doc.moveTo(totalDividerX, itemY).lineTo(totalDividerX, itemY + 7).stroke();
    doc.fontSize(5)
       .text('Seguro USD:', 10, itemY + 2)
       .text(insuranceValue.toFixed(2), 242, itemY + 2);
    itemY += 7;
    
    // Total geral
    doc.rect(7, itemY, 269, 7).stroke();
    doc.moveTo(totalDividerX, itemY).lineTo(totalDividerX, itemY + 7).stroke();
    doc.fontSize(5)
       .font('Helvetica')
       .text('Total USD (Mercadorias + Frete + Seguro):', 10, itemY + 2)
       .text(grandTotal.toFixed(2), 242, itemY + 2);
    
    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
    });
  }

  /**
   * Adiciona uma etiqueta à página do PDF (para lotes)
   */
  private async addLabelToPage(doc: any, packageData: any): Promise<void> {
    const order = packageData.order;
    const rawData = order.rawData ? JSON.parse(order.rawData as string) : {};
    
    // Dados do destinatário
    const billing = rawData.billing || {};
    const shipping = rawData.shipping || {};
    
    const recipientName = `${billing.first_name || ''} ${billing.last_name || ''}`.trim() || 
                         `${shipping.first_name || ''} ${shipping.last_name || ''}`.trim() || 
                         'Destinatário não informado';
    
    const recipientAddress = shipping.address_1 || billing.address_1 || '';
    const recipientNumber = shipping.address_2 || billing.address_2 || 'S/N';
    const recipientCity = shipping.city || billing.city || '';
    const recipientState = shipping.state || billing.state || '';
    const recipientPostcode = shipping.postcode || billing.postcode || '';
    
    // Suite do rawData
    const suite = order.suite || rawData.suite || '';
    
    // Header
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .text('BRAZILIANA GLOBAL', 20, 20);
    
    doc.fontSize(8)
       .font('Helvetica')
       .text('Redirecionamento de Encomendas', 20, 35);

    // Informações do pedido
    doc.fontSize(8)
       .text(`Pedido: ${order.externalId || order.id}`, 20, 55)
       .text(`Loja: ${order.store?.name || 'N/A'}`, 20, 70)
       .text(`Suite: ${suite}`, 20, 85);
    
    // Peso e valor
    if (packageData.weight) {
      doc.text(`Peso: ${packageData.weight}kg`, 20, 100);
    }
    if (packageData.declarationValue) {
      doc.text(`Valor: $${packageData.declarationValue}`, 20, 115);
    }
    
    // Código de barras do tracking
    if (packageData.trackingCode) {
      const barcodeBuffer = await this.generateBarcode(packageData.trackingCode);
      doc.image(barcodeBuffer, 20, 140, { width: 200, height: 50 });
      
      doc.fontSize(10)
         .font('Helvetica-Bold')
         .text(packageData.trackingCode, 20, 200, { align: 'center', width: 200 });
    }
    
    // Dados do destinatário
    doc.fontSize(10)
       .font('Helvetica-Bold')
       .text('DESTINATÁRIO:', 20, 230);
    
    doc.fontSize(9)
       .font('Helvetica')
       .text(recipientName, 20, 250)
       .text(`${recipientAddress}, ${recipientNumber}`, 20, 265)
       .text(`${recipientCity}/${recipientState}`, 20, 280)
       .text(`CEP: ${recipientPostcode}`, 20, 295);
    
    // Footer
    doc.fontSize(8)
       .text('www.brazilianaglobal.com', 20, 380, { align: 'center', width: 243.46 });
  }

  /**
   * Gera código de barras com dimensões específicas
   */
  private async generateBarcode(text: string, width: number = 200, height: number = 50): Promise<Buffer> {
    const canvas = createCanvas(width, height) as Canvas;
    
    JsBarcode(canvas, text, {
      format: 'CODE128',
      width: Math.floor(width / 100),
      height: height - 10,
      displayValue: false,
      margin: 0
    });
    
    return canvas.toBuffer();
  }

  /**
   * Atualiza status da etiqueta
   */
  async updateLabelStatus(trackingCode: string, status: 'generated' | 'downloaded' | 'printed') {
    return await prisma.packageLabel.update({
      where: { trackingCode },
      data: { 
        status,
        updatedAt: new Date()
      }
    });
  }

  /**
   * Remove etiqueta e arquivo
   */
  async deleteLabel(trackingCode: string) {
    const label = await prisma.packageLabel.findUnique({
      where: { trackingCode }
    });
    
    if (label) {
      // Remove arquivo se existir
      if (fs.existsSync(label.filePath)) {
        fs.unlinkSync(label.filePath);
      }
      
      // Remove registro
      await prisma.packageLabel.delete({
        where: { trackingCode }
      });
    }
  }

  /**
   * Cria pacote na API dos Correios e gera etiqueta
   */
  async createPackageWithLabel(orderId: number): Promise<{ trackingCode: string; labelRecord: any }> {
    try {
      // Cria pacote na API dos Correios
      const { trackingCode, packageResponse } = await this.correiosService.createPackageFromOrder(orderId);
      
      // Gera etiqueta com tracking code oficial
      const labelResult = await this.generateOrderLabel(orderId);
      
      if (!labelResult.labelRecord) {
        throw new Error('Falha ao gerar etiqueta após criar pacote');
      }

      return {
        trackingCode,
        labelRecord: labelResult.labelRecord
      };
    } catch (error: any) {
      console.error('Erro ao criar pacote com etiqueta:', error);
      throw error;
    }
  }

  /**
   * Gera etiquetas em lote com integração Correios
   */
  async generateBatchLabelsWithCorreios(orderIds: number[]): Promise<{ labels: any[]; errors: any[] }> {
    const labels: any[] = [];
    const errors: any[] = [];

    for (const orderId of orderIds) {
      try {
        const result = await this.createPackageWithLabel(orderId);
        labels.push(result);
      } catch (error: any) {
        errors.push({
          orderId,
          error: error.message
        });
      }
    }

    return { labels, errors };
  }
}

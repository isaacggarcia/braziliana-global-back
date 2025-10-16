import PDFKit from 'pdfkit';
import { createCanvas } from 'canvas';
import JsBarcode from 'jsbarcode';
import * as fs from 'fs';
import * as path from 'path';
import { prisma } from '../config/database';

export class LabelPDFService {
  private uploadsDir: string;
  private assetsDir: string;

  constructor() {
    this.uploadsDir = path.join(process.cwd(), 'uploads', 'labels');
    this.assetsDir = path.join(process.cwd(), 'uploads', 'assets');
    
    // Criar diretórios se não existirem
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
    if (!fs.existsSync(this.assetsDir)) {
      fs.mkdirSync(this.assetsDir, { recursive: true });
    }
  }

  /**
   * Gera etiqueta de pacote (100mm x 150mm = 283.5pt x 425.2pt)
   * ESPECIFICAÇÕES EXATAS DO PLUGIN WORDPRESS
   */
  async generatePackageLabel(packageId: number): Promise<string> {
    const packageData = await prisma.package.findUnique({
      where: { id: packageId },
      include: {
        order: {
          include: {
            items: true,
            store: true
          }
        }
      }
    });

    if (!packageData || !packageData.trackingCode) {
      throw new Error('Pacote não encontrado ou sem tracking code');
    }

    // 100mm x 150mm = 283.5pt x 425.2pt
    // Margens: 0mm (sem margens conforme plugin)
    const doc = new PDFKit({
      size: [283.5, 425.2],
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    });

    const filename = `etiqueta_pacote_${packageData.trackingCode}.pdf`;
    const filepath = path.join(this.uploadsDir, filename);
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    await this.renderPackageLabelContent(doc, packageData);

    doc.end();
    await new Promise<void>((resolve) => stream.on('finish', () => resolve()));

    await prisma.package.update({
      where: { id: packageId },
      data: {
        labelPdfPath: filepath,
        labelGenerated: true
      }
    });

    return filepath;
  }

  /**
   * Gera etiqueta de container (220mm x 110mm = 623.6pt x 311.8pt)
   * ESPECIFICAÇÕES EXATAS DO PLUGIN WORDPRESS
   */
  async generateContainerLabel(containerId: number): Promise<string> {
    const containerData = await prisma.container.findUnique({
      where: { id: containerId },
      include: {
        packages: {
          include: {
            order: true
          }
        },
        bill: {
          include: {
            departure: true
          }
        }
      }
    });

    if (!containerData || !containerData.unitCode) {
      throw new Error('Container não encontrado ou sem unit code');
    }

    // 220mm x 110mm = 623.6pt x 311.8pt
    // Margens: 5mm em todos os lados conforme plugin
    const doc = new PDFKit({
      size: [623.6, 311.8],
      margins: { top: 14.175, bottom: 14.175, left: 14.175, right: 14.175 } // 5mm = 14.175pt
    });

    const filename = `etiqueta_container_${containerData.unitCode}.pdf`;
    const filepath = path.join(this.uploadsDir, filename);
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    await this.renderContainerLabelContent(doc, containerData);

    doc.end();
    await new Promise<void>((resolve) => stream.on('finish', () => resolve()));

    await prisma.container.update({
      where: { id: containerId },
      data: {
        labelPdfPath: filepath,
        labelGenerated: true
      }
    });

    return filepath;
  }

  /**
   * Gera fatura CN38 (A4 = 595.3pt x 841.9pt)
   * ESPECIFICAÇÕES EXATAS DO PLUGIN WORDPRESS
   */
  async generateBillLabel(billId: number): Promise<string> {
    const billData = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        containers: {
          include: {
            packages: true
          }
        },
        departure: true
      }
    });

    if (!billData || !billData.cn38Code) {
      throw new Error('Fatura não encontrada ou sem CN38 code');
    }

    // A4: 210mm x 297mm = 595.3pt x 841.9pt
    // Margens: 10mm em todos os lados conforme plugin
    const doc = new PDFKit({
      size: 'A4',
      margins: { top: 28.35, bottom: 28.35, left: 28.35, right: 28.35 } // 10mm = 28.35pt
    });

    const filename = `fatura_cn38_${billData.cn38Code}.pdf`;
    const filepath = path.join(this.uploadsDir, filename);
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    await this.renderBillLabelContent(doc, billData);

    doc.end();
    await new Promise<void>((resolve) => stream.on('finish', () => resolve()));

    await prisma.bill.update({
      where: { id: billId },
      data: {
        labelPdfPath: filepath,
        labelGenerated: true
      }
    });

    return filepath;
  }

  /**
   * Gera código de barras em base64
   */
  private generateBarcode(code: string, format: 'CODE128' = 'CODE128'): string {
    const canvas = createCanvas(400, 100);
    JsBarcode(canvas, code, {
      format: format,
      displayValue: false,
      width: 2,
      height: 80,
      margin: 0
    });
    return canvas.toDataURL('image/png');
  }

  /**
   * Converte imagem para base64
   */
  private imageToBase64(imagePath: string): string {
    try {
      const imageBuffer = fs.readFileSync(imagePath);
      const ext = path.extname(imagePath).toLowerCase();
      let mimeType = 'image/png';
      
      if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
      else if (ext === '.png') mimeType = 'image/png';
      
      return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
    } catch (error) {
      console.error('Erro ao carregar imagem:', imagePath, error);
      return '';
    }
  }

  /**
   * Renderiza conteúdo da etiqueta de pacote
   * PIXEL-PERFECT conforme plugin WordPress - VERSÃO COMPLETA
   * Especificações: 100mm x 150mm, margens 0mm
   * Inclui: Página 1 (etiqueta), Página 2 (AO REMETENTE), Página 3 (SUPPLEMENTARY se necessário)
   */
  private async renderPackageLabelContent(doc: any, packageData: any): Promise<void> {
    const order = packageData.order;
    const trackingCode = packageData.trackingCode;
    
    // Configurações EXATAS do plugin (1mm = 2.835pt)
    const pageWidth = 283.5; // 100mm
    const pageHeight = 425.2; // 150mm
    const mm = 2.835; // Conversão mm para pt
    const margin = 2.5 * mm; // 2.5mm conforme plugin
    
    // ========== PÁGINA 1: ETIQUETA PRINCIPAL ==========
    await this.renderPage1Label(doc, packageData, order, trackingCode, pageWidth, pageHeight, mm, margin);
    
    // ========== PÁGINA 2: AO REMETENTE ==========
    doc.addPage({ size: [pageWidth, pageHeight], margins: { top: 0, bottom: 0, left: 0, right: 0 } });
    await this.renderPage2ToSender(doc, pageWidth, pageHeight, mm, margin);
    
    // ========== PÁGINA 3: SUPPLEMENTARY (se necessário) ==========
    if (order.items && order.items.length > 6) {
      doc.addPage({ size: [pageWidth, pageHeight], margins: { top: 0, bottom: 0, left: 0, right: 0 } });
      await this.renderPage3Supplementary(doc, order, trackingCode, pageWidth, pageHeight, mm, margin);
    }
  }

  /**
   * PÁGINA 1: Etiqueta Principal
   */
  private async renderPage1Label(doc: any, packageData: any, order: any, trackingCode: string, 
                                   pageWidth: number, pageHeight: number, mm: number, margin: number): Promise<void> {
    
    let yPos = margin;
    
    // ===== 1. HEADER (Topo) =====
    // Logo Container: 20mm x 20mm
    const logoTransamerica = path.join(this.assetsDir, 'logo-transamerica.png');
    if (fs.existsSync(logoTransamerica)) {
      doc.image(logoTransamerica, margin, yPos, { width: 20 * mm, height: 20 * mm });
    }
    
    // Order # e Tax Payment Method (10pt, line-height: 2px)
    doc.fontSize(10).font('Helvetica');
    doc.text(`Order #: ${order.woocommerceOrderId || order.id}`, margin + 22 * mm, yPos + 2);
    doc.text(packageData.taxPaymentMethod || 'DDU', margin + 22 * mm, yPos + 6);
    
    // Logo Correios no centro (position: absolute, top: -7.5mm, left: 25mm)
    const logoCorreios = path.join(this.assetsDir, 'logo-correios.png');
    if (fs.existsSync(logoCorreios)) {
      doc.image(logoCorreios, 25 * mm, yPos - 7.5 * mm, { width: 20 * mm, height: 20 * mm });
    }
    
    // Logo da Modalidade no canto direito
    const modality = packageData.distributionModality === '33170' ? 'PACKET EXPRESS' : 'PACKET STANDARD';
    const modalityLogo = path.join(this.assetsDir, `logo-${modality.toLowerCase().replace(' ', '-')}.png`);
    if (fs.existsSync(modalityLogo)) {
      doc.image(modalityLogo, pageWidth - margin - 20 * mm, yPos, { width: 20 * mm, height: 20 * mm });
    }
    
    // Descrição da Modalidade e Contrato (canto direito)
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text(modality, pageWidth - margin - 30 * mm, yPos + 22 * mm, { width: 30 * mm, align: 'right' });
    doc.fontSize(8).font('Helvetica');
    const contract = process.env.CORREIOS_CONTRACT || '9912345678';
    doc.text(`Contrato ${contract}`, pageWidth - margin - 30 * mm, yPos + 26 * mm, { width: 30 * mm, align: 'right' });
    
    yPos += 30 * mm;
    
    // ===== 2. TRACKING NUMBER (Código de Rastreio) =====
    doc.fontSize(15).font('Helvetica-Bold');
    doc.text(trackingCode, 5 * mm, yPos, { width: 80 * mm, align: 'center' });
    yPos += 4;
    
    // Barcode Code 128
    const barcodeTracking = this.generateBarcode(trackingCode);
    doc.image(barcodeTracking, 5 * mm, yPos, { width: 80 * mm, height: 18 * mm });
    
    // Service Class "US" (20pt, posição: left: 85mm, top: 9mm do barcode)
    doc.fontSize(20).font('Helvetica-Bold');
    doc.text('US', 85 * mm, yPos + 9 * mm);
    
    yPos += 18 * mm + 6 * mm;
    
    // ===== 3. RECIPIENT (Destinatário) =====
    // Width: 100%, Font-size: 8pt, Line-height: 10pt
    
    // "Recebedor:" com linha
    doc.fontSize(8).font('Helvetica');
    doc.text('Recebedor:', margin, yPos);
    doc.moveTo(margin + 15 * mm, yPos + 2).lineTo(margin + 45 * mm, yPos + 2).stroke();
    yPos += 5;
    
    // "Assinatura:" com linha
    doc.text('Assinatura:', margin, yPos);
    doc.moveTo(margin + 15 * mm, yPos + 2).lineTo(pageWidth - 32 * mm, yPos + 2).stroke();
    
    // "Documento:" no canto direito
    doc.fontSize(6).text('Documento:', pageWidth - 30 * mm, yPos - 5, { width: 28 * mm });
    yPos += 2 * mm;
    
    // Recipient Data: Border: solid 1px black, Height: 26mm, Padding Left: 2.5mm, Font-size: 8.5pt
    const recipientBoxY = yPos;
    doc.rect(margin, recipientBoxY, pageWidth - 2 * margin, 26 * mm).stroke();
    
    // Section Title: Background: black, Color: white, Padding: 3px 2.5mm, Margem Bottom: 1.5mm
    doc.fillColor('black').rect(margin, recipientBoxY, 30 * mm, 4 * mm).fill();
    doc.fillColor('white').fontSize(7).font('Helvetica-Bold');
    doc.text('DESTINATÁRIO', margin + 2.5 * mm, recipientBoxY + 1, { width: 28 * mm });
    doc.fillColor('black');
    
    // Dados do destinatário (Left Section: width: 48mm)
    const recipientName = `${order.shippingFirstName || order.billingFirstName || ''} ${order.shippingLastName || order.billingLastName || ''}`.trim();
    const recipientAddress = order.shippingAddress1 || order.billingAddress1 || '';
    const recipientNumber = order.shippingNumber || order.billingNumber || '';
    const recipientComplement = order.shippingAddress2 || order.billingAddress2 || '';
    const recipientCity = order.shippingCity || order.billingCity || '';
    const recipientState = order.shippingState || order.billingState || '';
    const recipientZip = order.shippingPostcode || order.billingPostcode || '';
    
    doc.fontSize(8.5).font('Helvetica');
    let recipientY = recipientBoxY + 5 * mm;
    doc.text(recipientName, margin + 2.5 * mm, recipientY, { width: 48 * mm });
    recipientY += 3 * mm;
    doc.text(`${recipientAddress}, ${recipientNumber}`, margin + 2.5 * mm, recipientY, { width: 48 * mm });
    recipientY += 3 * mm;
    if (recipientComplement) {
      doc.text(recipientComplement, margin + 2.5 * mm, recipientY, { width: 48 * mm });
      recipientY += 3 * mm;
    }
    doc.text(`${recipientCity}/${recipientState}`, margin + 2.5 * mm, recipientY, { width: 48 * mm });
    
    // Right Section (Barcode): Position: Absolute, Top: 2mm, Right: 0.4mm, Height: 18mm, Width: 40mm
    if (recipientZip) {
      const cleanZip = recipientZip.replace(/\D/g, '');
      if (cleanZip.length >= 8) {
        const barcodeZip = this.generateBarcode(cleanZip);
        doc.image(barcodeZip, pageWidth - margin - 40 * mm - 5 * mm, recipientBoxY + 2 * mm, { 
          width: 40 * mm, 
          height: 18 * mm 
        });
        // CEP abaixo do barcode (15pt, bold, centralizado)
        doc.fontSize(15).font('Helvetica-Bold');
        doc.text(recipientZip, pageWidth - margin - 40 * mm - 5 * mm, recipientBoxY + 20 * mm, { 
          width: 40 * mm, 
          align: 'center' 
        });
      }
    }
    
    yPos = recipientBoxY + 26 * mm + 1.5 * mm;
    
    // ===== 4. INSTRUCTIONS (Instruções) - COMPLETO =====
    const instructionsY = yPos;
    
    // LEFT SECTION
    // Título
    doc.fontSize(8).font('Helvetica-Bold');
    doc.text('Instrução do Remetente no caso de não nacionalização:', margin, instructionsY, { width: 60 * mm });
    
    // Checkbox
    const checkboxSize = 6;
    const checkboxY = instructionsY + 3 * mm;
    doc.rect(margin, checkboxY, 8, checkboxSize).stroke();
    const nonNatInstruction = packageData.nonNationalizationInstruction || 'RETURNTOORIGIN';
    doc.fontSize(5).font('Helvetica');
    doc.text(nonNatInstruction === 'RETURNTOORIGIN' ? 'X' : '', margin + 2, checkboxY + 1);
    doc.fontSize(8).font('Helvetica');
    doc.text('Retorno à origem', margin + 4 * mm, checkboxY);
    
    // Dúvidas e reclamações
    let instrY = checkboxY + 5 * mm;
    doc.fontSize(6).font('Helvetica');
    doc.text('Dúvidas e reclamações:', margin, instrY);
    instrY += 2 * mm;
    const senderEmail = process.env.CORREIOS_SENDER_EMAIL || 'contato@braziliana.com';
    const senderWebsite = process.env.CORREIOS_SENDER_WEBSITE || 'www.braziliana.com';
    doc.text(`${senderEmail} / ${senderWebsite}`, margin, instrY);
    
    // Seção DEVOLUÇÃO com linhas decorativas
    instrY += 4 * mm;
    const lineY = instrY;
    doc.moveTo(margin, lineY).lineTo(margin + 15 * mm, lineY).stroke();
    doc.fontSize(6).font('Helvetica-Bold');
    doc.text('DEVOLUÇÃO:', margin + 16 * mm, lineY - 2);
    doc.moveTo(margin + 32 * mm, lineY).lineTo(margin + 47 * mm, lineY).stroke();
    
    instrY += 2 * mm;
    doc.fontSize(6).font('Helvetica');
    doc.text('(Em caso de não entrega ao remetente, entregar para:)', margin, instrY, { width: 60 * mm });
    
    instrY += 3 * mm;
    const returnCompany = process.env.RETURN_COMPANY_NAME || 'BRAZILIANA GLOBAL';
    const returnStreet = process.env.RETURN_STREET || 'Main Street';
    const returnNeighborhood = process.env.RETURN_NEIGHBORHOOD || 'Downtown';
    const returnZip = process.env.RETURN_ZIP || '33101';
    const returnCity = process.env.RETURN_CITY || 'Miami';
    const returnUF = process.env.RETURN_UF || 'FL';
    
    doc.text(returnCompany, margin, instrY);
    instrY += 2 * mm;
    doc.text(`${returnStreet} / ${returnNeighborhood}`, margin, instrY);
    instrY += 2 * mm;
    doc.text(`${returnZip} - ${returnCity}/${returnUF}`, margin, instrY);
    
    // RIGHT SECTION (Remetente)
    const rightX = pageWidth - margin - 35 * mm;
    let rightY = instructionsY + 5 * mm;
    
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Remetente:', rightX, rightY);
    rightY += 3 * mm;
    
    doc.fontSize(8).font('Helvetica');
    const senderName2 = process.env.CORREIOS_SENDER_NAME || 'BRAZILIANA GLOBAL';
    const senderAddressNumber = process.env.CORREIOS_SENDER_ADDRESS_NUMBER || '1234';
    const senderAddress = process.env.CORREIOS_SENDER_ADDRESS || 'Main Street';
    const senderCity = process.env.CORREIOS_SENDER_CITY || 'Miami';
    const senderCountry = process.env.CORREIOS_SENDER_COUNTRY || 'US';
    
    doc.text(senderName2, rightX, rightY);
    rightY += 2.5 * mm;
    doc.text(`${senderAddressNumber} ${senderAddress}`, rightX, rightY);
    rightY += 2.5 * mm;
    doc.text(senderCity, rightX, rightY);
    rightY += 2.5 * mm;
    doc.text(senderCountry, rightX, rightY);
    rightY += 3 * mm;
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Braziliana', rightX, rightY);
    
    yPos = instructionsY + 26 * mm;
    
    // ===== 5. CUSTOMS DECLARATION (Declaração Aduaneira) - COMPLETO =====
    yPos += 1 * mm;
    const customsY = yPos;
    
    // Tabela completa
    const tableWidth = pageWidth - 2 * margin;
    const colWidths = [12 * mm, 8 * mm, 35 * mm, 10 * mm, 12 * mm, 12 * mm];
    
    // Header da tabela
    doc.rect(margin, customsY, tableWidth, 4 * mm).stroke();
    doc.fontSize(6).font('Helvetica-Bold');
    doc.text('Declaração para Alfândega', margin + 1, customsY + 1, { width: colWidths[0] + colWidths[1] + colWidths[2] });
    doc.text('Pode ser aberto Ex Officio 1/1', margin + colWidths[0] + colWidths[1] + colWidths[2] + 1, customsY + 1);
    
    yPos = customsY + 4 * mm;
    
    // Cabeçalhos das colunas
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    let colX = margin;
    doc.fontSize(5).font('Helvetica-Bold');
    doc.text('Cod SH', colX + 1, yPos + 0.5, { width: colWidths[0] });
    colX += colWidths[0];
    doc.text('Qtde', colX + 1, yPos + 0.5, { width: colWidths[1] });
    colX += colWidths[1];
    doc.text('Descrição do Conteúdo', colX + 1, yPos + 0.5, { width: colWidths[2] });
    colX += colWidths[2];
    doc.text('Peso KG', colX + 1, yPos + 0.5, { width: colWidths[3] });
    colX += colWidths[3];
    doc.text('Unit USD', colX + 1, yPos + 0.5, { width: colWidths[4] });
    colX += colWidths[4];
    doc.text('Valor USD', colX + 1, yPos + 0.5, { width: colWidths[5] });
    
    yPos += 3 * mm;
    
    // Itens (TODOS, não apenas 3)
    doc.fontSize(6).font('Helvetica');
    const items = order.items || [];
    let totalItemsValue = 0;
    
    for (const item of items) {
      const itemValue = parseFloat(item.price?.toString() || '0');
      const itemQty = item.quantity || 1;
      const itemTotal = itemValue * itemQty;
      totalItemsValue += itemTotal;
      
      const itemWeight = (packageData.totalWeight || 0) / items.length / 1000; // kg
      const hsCode = item.hsCode || item.ncm || '';
      const description = (item.name || 'Product').substring(0, 40);
      
      doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
      colX = margin;
      doc.text(hsCode, colX + 1, yPos + 0.5, { width: colWidths[0] });
      colX += colWidths[0];
      doc.text(itemQty.toString(), colX + 1, yPos + 0.5, { width: colWidths[1] });
      colX += colWidths[1];
      doc.text(description, colX + 1, yPos + 0.5, { width: colWidths[2] });
      colX += colWidths[2];
      doc.text(itemWeight.toFixed(2).replace('.', ','), colX + 1, yPos + 0.5, { width: colWidths[3] });
      colX += colWidths[3];
      doc.text(itemValue.toFixed(2).replace('.', ','), colX + 1, yPos + 0.5, { width: colWidths[4] });
      colX += colWidths[4];
      doc.text(itemTotal.toFixed(2).replace('.', ','), colX + 1, yPos + 0.5, { width: colWidths[5] });
      
      yPos += 3 * mm;
    }
    
    // Frete
    const freightValue = parseFloat(packageData.freightPaidValue?.toString() || '0');
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    doc.fontSize(6).font('Helvetica-Bold');
    doc.text('Frete USD:', margin + 1, yPos + 0.5, { width: colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] });
    doc.text(freightValue.toFixed(2).replace('.', ','), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1, yPos + 0.5);
    yPos += 3 * mm;
    
    // Seguro
    const insuranceValue = parseFloat(packageData.insurancePaidValue?.toString() || '0');
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    doc.text('Seguro USD:', margin + 1, yPos + 0.5, { width: colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] });
    doc.text(insuranceValue.toFixed(2).replace('.', ','), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1, yPos + 0.5);
    yPos += 3 * mm;
    
    // Total
    const totalUSD = totalItemsValue + freightValue + insuranceValue;
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    doc.text('Total USD (Mercadorias + Frete + Seguro):', margin + 1, yPos + 0.5, { width: colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] });
    doc.text(totalUSD.toFixed(2).replace('.', ','), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1, yPos + 0.5);
  }

  /**
   * PÁGINA 2: AO REMETENTE
   */
  private async renderPage2ToSender(doc: any, pageWidth: number, pageHeight: number, mm: number, margin: number): Promise<void> {
    const yStart = margin + 2.5 * mm;
    
    // Tabela "AO REMETENTE"
    const tableWidth = pageWidth - 2 * margin;
    const col1Width = tableWidth * 0.4;
    const col2Width = tableWidth * 0.6;
    
    let yPos = yStart;
    
    // Header
    doc.rect(margin, yPos, tableWidth, 5 * mm).stroke();
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('AO REMETENTE', margin + 2, yPos + 1.5 * mm);
    yPos += 5 * mm;
    
    // Motivos de devolução
    const reasons = [
      'MUDOU-SE',
      'ENDEREÇO INSUFICIENTE',
      'NÃO EXISTE O Nº INDICADO',
      'FALECIDO',
      'DESCONHECIDO',
      'RECUSADO',
      'AUSENTE',
      'NÃO PROCURADO',
      'OUTROS:',
      'INFORMAÇÃO PRESTADA PELO PORTEIRO OU SÍNDICO',
      'REINTEGRADO AO SERVIÇO POSTAL EM _____/_____/_________'
    ];
    
    doc.fontSize(10).font('Helvetica');
    for (const reason of reasons) {
      doc.rect(margin, yPos, col1Width, 5 * mm).stroke();
      doc.rect(margin + col1Width, yPos, col2Width, 5 * mm).stroke();
      doc.text(reason, margin + col1Width + 2, yPos + 1.5 * mm);
      yPos += 5 * mm;
    }
    
    // DATA e RUBRICA
    doc.rect(margin, yPos, col1Width, 10 * mm).stroke();
    doc.rect(margin + col1Width, yPos, col2Width, 10 * mm).stroke();
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('DATA:', margin + 2, yPos + 4 * mm);
    doc.text('RUBRICA:', margin + col1Width + 2, yPos + 4 * mm);
  }

  /**
   * PÁGINA 3: SUPPLEMENTARY (Customs Declaration Suplementar)
   */
  private async renderPage3Supplementary(doc: any, order: any, trackingCode: string, 
                                          pageWidth: number, pageHeight: number, mm: number, margin: number): Promise<void> {
    const yStart = margin + 2.5 * mm;
    let yPos = yStart;
    
    // Header
    const tableWidth = pageWidth - 2 * margin;
    doc.rect(margin, yPos, tableWidth, 4 * mm).stroke();
    doc.fontSize(8).font('Helvetica-Bold');
    doc.text('SUPPLEMENTARY', margin + 2, yPos + 1);
    doc.text(trackingCode, pageWidth - margin - 30 * mm, yPos + 1, { width: 28 * mm, align: 'right' });
    yPos += 4 * mm;
    
    // "CUSTOMS DECLARATION"
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    doc.text('CUSTOMS DECLARATION', margin + 2, yPos + 0.5);
    yPos += 3 * mm;
    
    // Cabeçalhos
    const colWidths = [12 * mm, 10 * mm, 35 * mm, 10 * mm, 12 * mm, 12 * mm];
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    let colX = margin;
    doc.fontSize(6).font('Helvetica-Bold');
    doc.text('COD.SH', colX + 1, yPos + 0.5, { width: colWidths[0] });
    colX += colWidths[0];
    doc.text('QUANTITY', colX + 1, yPos + 0.5, { width: colWidths[1] });
    colX += colWidths[1];
    doc.text('DESCRIPTION', colX + 1, yPos + 0.5, { width: colWidths[2] });
    colX += colWidths[2];
    doc.text('WEIGHT (KG)', colX + 1, yPos + 0.5, { width: colWidths[3] });
    colX += colWidths[3];
    doc.text('UNI (U$)', colX + 1, yPos + 0.5, { width: colWidths[4] });
    colX += colWidths[4];
    doc.text('VALUE (U$)', colX + 1, yPos + 0.5, { width: colWidths[5] });
    yPos += 3 * mm;
    
    // Itens suplementares (a partir do 7º item)
    const items = order.items || [];
    const supplementaryItems = items.slice(6); // Itens a partir do 7º
    
    doc.fontSize(6).font('Helvetica');
    for (const item of supplementaryItems) {
      const itemValue = parseFloat(item.price?.toString() || '0');
      const itemQty = item.quantity || 1;
      const itemTotal = itemValue * itemQty;
      const itemWeight = 0.5; // Estimativa
      const hsCode = item.hsCode || item.ncm || '';
      const description = (item.name || 'Product').substring(0, 35);
      
      doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
      colX = margin;
      doc.text(hsCode, colX + 1, yPos + 0.5, { width: colWidths[0] });
      colX += colWidths[0];
      doc.text(itemQty.toString(), colX + 1, yPos + 0.5, { width: colWidths[1] });
      colX += colWidths[1];
      doc.text(description, colX + 1, yPos + 0.5, { width: colWidths[2] });
      colX += colWidths[2];
      doc.text(itemWeight.toFixed(2), colX + 1, yPos + 0.5, { width: colWidths[3] });
      colX += colWidths[3];
      doc.text(itemValue.toFixed(2), colX + 1, yPos + 0.5, { width: colWidths[4] });
      colX += colWidths[4];
      doc.text(itemTotal.toFixed(2), colX + 1, yPos + 0.5, { width: colWidths[5] });
      
      yPos += 3 * mm;
    }
  }

  /**
   * Renderiza conteúdo da etiqueta de container
   * Layout baseado no plugin WordPress
   */
  private async renderContainerLabelContent(doc: any, containerData: any): Promise<void> {
    const pageWidth = 623.6;
    const pageHeight = 311.8;
    const margin = 10;
    
    let yPos = margin;
    
    // Logos
    const logoTransamerica = path.join(this.assetsDir, 'logo-transamerica.png');
    const logoCorreios = path.join(this.assetsDir, 'logo-correios.png');
    
    if (fs.existsSync(logoTransamerica)) {
      doc.image(logoTransamerica, margin, yPos, { width: 50 });
    }
    
    if (fs.existsSync(logoCorreios)) {
      doc.image(logoCorreios, margin + 60, yPos, { width: 50 });
    }
    
    // Modalidade no canto direito
    const modality = containerData.serviceSubclassCode === 'IX' ? 'PACKET EXPRESS' : 'PACKET STANDARD';
    doc.fontSize(14).font('Helvetica-Bold').text(modality, pageWidth - 150, yPos + 10);
    
    yPos += 60;
    
    // CN38 Code
    const cn38Code = containerData.bill?.cn38Code || 'N/A';
    doc.fontSize(10).font('Helvetica-Bold').text('N° do Despacho (Dispatch N°)', margin, yPos);
    yPos += 12;
    doc.fontSize(12).text(cn38Code, margin, yPos);
    
    // Grupo de Triagem (lado direito)
    const triageGroup = containerData.triageGroup || '1';
    doc.fontSize(40).font('Helvetica-Bold').text(triageGroup, pageWidth - 100, yPos - 20, { width: 80, align: 'center' });
    
    yPos += 40;
    
    // Dados do voo
    const flightNumber = containerData.bill?.departure?.flightNumber || 'N/A';
    const awb = containerData.awb || 'N/A';
    
    doc.fontSize(9).font('Helvetica-Bold').text(`N° Voo (Flight Number): ${flightNumber}`, margin, yPos);
    yPos += 12;
    doc.text(`N° AWB: ${awb}`, margin, yPos);
    yPos += 20;
    
    // Código de barras do unit code
    const barcodeUnit = this.generateBarcode(containerData.unitCode);
    doc.image(barcodeUnit, (pageWidth - 200) / 2, yPos, { width: 200, height: 30 });
    yPos += 35;
    
    doc.fontSize(14).font('Helvetica-Bold').text(containerData.unitCode, margin, yPos, { align: 'center', width: pageWidth - 2 * margin });
    yPos += 25;
    
    // Informações do container
    const packageCount = containerData.packages?.length || 0;
    const totalWeight = containerData.packages?.reduce((sum: number, pkg: any) => sum + (pkg.totalWeight || 0), 0) || 0;
    
    doc.fontSize(10).font('Helvetica');
    doc.text(`Quantidade de Itens (Quantity): ${packageCount}`, margin, yPos);
    yPos += 12;
    doc.text(`Peso Kg (Weight Kg): ${(totalWeight / 1000).toFixed(2)}`, margin, yPos);
    yPos += 12;
    
    const taxMethod = containerData.packages?.[0]?.taxPaymentMethod || 'DDU';
    doc.text(`Service: ${taxMethod}`, margin, yPos);
  }

  /**
   * Renderiza conteúdo da fatura CN38
   * Layout baseado no plugin WordPress
   */
  private async renderBillLabelContent(doc: any, billData: any): Promise<void> {
    const pageWidth = 595.3;
    const pageHeight = 841.9;
    const margin = 20;
    
    let yPos = margin;
    
    // Header
    doc.fontSize(14).font('Helvetica-Bold').text('FATURA DE ENTREGA', margin, yPos, { align: 'center', width: pageWidth - 2 * margin });
    yPos += 15;
    doc.fontSize(10).font('Helvetica').text('(Delivery Bill)', margin, yPos, { align: 'center', width: pageWidth - 2 * margin });
    yPos += 20;
    
    // Logo
    const logoTransamerica = path.join(this.assetsDir, 'logo-transamerica.png');
    if (fs.existsSync(logoTransamerica)) {
      doc.image(logoTransamerica, margin, yPos, { width: 40 });
    }
    
    doc.fontSize(10).font('Helvetica-Bold').text('1 de 1', pageWidth - margin - 50, yPos);
    yPos += 50;
    
    // Informações principais
    doc.fontSize(9).font('Helvetica-Bold').text('OPERADOR DE ORIGEM (Office of Origin):', margin, yPos);
    yPos += 12;
    doc.fontSize(9).font('Helvetica').text(process.env.CORREIOS_SENDER_NAME || 'BRAZILIANA GLOBAL', margin, yPos);
    yPos += 20;
    
    doc.fontSize(9).font('Helvetica-Bold').text('N° FATURA DE ENTREGA (Delivery Bill #):', margin, yPos);
    yPos += 12;
    doc.fontSize(9).font('Helvetica').text(billData.cn38Code, margin, yPos);
    yPos += 20;
    
    // Dados do voo
    if (billData.departure) {
      const departure = billData.departure;
      doc.fontSize(9).font('Helvetica-Bold').text('CIA AÉREA (Airline):', margin, yPos);
      yPos += 12;
      doc.fontSize(9).font('Helvetica').text(departure.airlineCode || 'N/A', margin, yPos);
      yPos += 15;
      
      doc.fontSize(9).font('Helvetica-Bold').text('N° VOO (Flight #):', margin, yPos);
      yPos += 12;
      doc.fontSize(9).font('Helvetica').text(departure.flightNumber?.toString() || 'N/A', margin, yPos);
      yPos += 20;
    }
    
    // Tabela de containers
    yPos += 10;
    doc.fontSize(10).font('Helvetica-Bold').text('DADOS DO DESPACHO (Dispatch Data)', margin, yPos, { align: 'center', width: pageWidth - 2 * margin });
    yPos += 15;
    
    // Cabeçalho da tabela
    const colWidths = [80, 100, 80, 100, 100];
    const colX = [margin, margin + colWidths[0], margin + colWidths[0] + colWidths[1], margin + colWidths[0] + colWidths[1] + colWidths[2], margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3]];
    
    doc.fontSize(7).font('Helvetica-Bold');
    doc.text('N° Despacho', colX[0], yPos, { width: colWidths[0] });
    doc.text('N° Serial Mala', colX[1], yPos, { width: colWidths[1] });
    doc.text('Peso (kg)', colX[2], yPos, { width: colWidths[2] });
    doc.text('N° Lacre', colX[3], yPos, { width: colWidths[3] });
    doc.text('Observações', colX[4], yPos, { width: colWidths[4] });
    yPos += 12;
    
    // Linha
    doc.moveTo(margin, yPos).lineTo(pageWidth - margin, yPos).stroke();
    yPos += 5;
    
    // Dados dos containers
    doc.fontSize(7).font('Helvetica');
    const containers = billData.containers || [];
    const maxContainers = Math.min(containers.length, 12);
    
    for (let i = 0; i < maxContainers; i++) {
      const container = containers[i];
      const weight = container.packages?.reduce((sum: number, pkg: any) => sum + (pkg.totalWeight || 0), 0) || 0;
      
      doc.text(billData.cn38Code, colX[0], yPos, { width: colWidths[0] });
      doc.text(container.dispatchNumber?.toString() || '', colX[1], yPos, { width: colWidths[1] });
      doc.text((weight / 1000).toFixed(2), colX[2], yPos, { width: colWidths[2] });
      doc.text(container.unitCode || '', colX[3], yPos, { width: colWidths[3] });
      doc.text('', colX[4], yPos, { width: colWidths[4] });
      yPos += 10;
    }
    
    // Preencher linhas vazias até 12
    for (let i = maxContainers; i < 12; i++) {
      yPos += 10;
    }
    
    // Linha
    doc.moveTo(margin, yPos).lineTo(pageWidth - margin, yPos).stroke();
    yPos += 5;
    
    // Totais
    const totalContainers = containers.length;
    const totalWeight = containers.reduce((sum: number, c: any) => {
      return sum + (c.packages?.reduce((s: number, p: any) => s + (p.totalWeight || 0), 0) || 0);
    }, 0);
    
    doc.fontSize(8).font('Helvetica-Bold');
    doc.text('TOTAL', colX[0], yPos, { width: colWidths[0] });
    doc.text(totalContainers.toString(), colX[1], yPos, { width: colWidths[1] });
    doc.text((totalWeight / 1000).toFixed(2), colX[2], yPos, { width: colWidths[2] });
    yPos += 20;
    
    // Assinaturas
    yPos += 20;
    doc.fontSize(9).font('Helvetica-Bold').text('ASSINATURA DOS OPERADORES (Signature)', margin, yPos, { align: 'center', width: pageWidth - 2 * margin });
    yPos += 20;
    
    const sigWidth = (pageWidth - 4 * margin) / 3;
    doc.fontSize(7).font('Helvetica');
    doc.text('OPERADOR DE ORIGEM', margin, yPos, { width: sigWidth });
    doc.text('TRANSPORTADOR', margin + sigWidth + margin, yPos, { width: sigWidth });
    doc.text('OPERADOR DE DESTINO', margin + 2 * (sigWidth + margin), yPos, { width: sigWidth });
  }
}

export const labelPDFService = new LabelPDFService();

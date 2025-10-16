import { prisma } from '../config/database';
import PDFDocument from 'pdfkit';
import JsBarcode from 'jsbarcode';
import { Canvas } from 'canvas';

export class ContainerService {

  /**
   * Cria um novo container
   */
  async createContainer(data: {
    unitCode: string;
    billId?: number;
    trackingCodes?: string[];
    weight?: number;
  }) {
    return await prisma.container.create({
      data: {
        unitCode: data.unitCode,
        billId: data.billId,
        trackingCodes: data.trackingCodes || [],
        weight: data.weight,
        status: 'pending'
      }
    });
  }

  /**
   * Adiciona pacotes a um container
   */
  async addPackagesToContainer(containerId: number, packageIds: number[]) {
    const container = await prisma.container.findUnique({
      where: { id: containerId },
      include: { packages: true }
    });

    if (!container) {
      throw new Error('Container não encontrado');
    }

    // Atualiza os pacotes para associá-los ao container
    await prisma.package.updateMany({
      where: { id: { in: packageIds } },
      data: { containerId: containerId }
    });

    // Coleta códigos de rastreio dos pacotes
    const packages = await prisma.package.findMany({
      where: { containerId: containerId },
      select: { trackingCode: true }
    });

    const trackingCodes = packages
      .map(p => p.trackingCode)
      .filter(code => code !== null) as string[];

    // Atualiza o container com os códigos de rastreio
    return await prisma.container.update({
      where: { id: containerId },
      data: {
        trackingCodes: trackingCodes,
        weight: await this.calculateContainerWeight(containerId)
      },
      include: {
        packages: {
          include: {
            order: true
          }
        },
        bill: true
      }
    });
  }

  /**
   * Calcula o peso total do container
   */
  private async calculateContainerWeight(containerId: number): Promise<number> {
    const packages = await prisma.package.findMany({
      where: { containerId: containerId },
      select: { weight: true }
    });

    return packages.reduce((total, pkg) => total + (pkg.weight || 0), 0);
  }

  /**
   * Gera etiqueta PDF do container
   */
  async generateContainerLabel(containerId: number): Promise<Buffer> {
    const container = await prisma.container.findUnique({
      where: { id: containerId },
      include: {
        packages: {
          include: {
            order: {
              include: {
                store: true,
                suiteRef: true
              }
            }
          }
        },
        bill: {
          include: {
            departure: true
          }
        }
      }
    });

    if (!container) {
      throw new Error('Container não encontrado');
    }

    return this.createContainerLabelPDF(container);
  }

  /**
   * Cria o PDF da etiqueta do container
   */
  private async createContainerLabelPDF(container: any): Promise<Buffer> {
    const doc = new PDFDocument({ 
      size: 'A4',
      margin: 30 
    });
    
    const buffers: Buffer[] = [];
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => {});

    // Header
    doc.fontSize(18)
       .font('Helvetica-Bold')
       .text('ETIQUETA DE CONTAINER', { align: 'center' });

    doc.moveDown();

    // Informações do container
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('INFORMAÇÕES DO CONTAINER');

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Código do Unitizador: ${container.unitCode}`)
       .text(`Peso Total: ${container.weight || 0}kg`)
       .text(`Status: ${container.status}`)
       .text(`Criado em: ${container.createdAt.toLocaleDateString('pt-BR')}`);

    if (container.bill) {
      doc.text(`Fatura: ${container.bill.cn38Code}`);
      if (container.bill.departure) {
        doc.text(`Voo: ${container.bill.departure.flightNumber || 'N/A'}`);
        doc.text(`Destino: ${container.bill.departure.destination || 'N/A'}`);
      }
    }

    doc.moveDown();

    // Código de barras do container
    try {
      const canvas = new Canvas(300, 80);
      JsBarcode(canvas, container.unitCode, {
        format: "CODE128",
        width: 2,
        height: 60,
        displayValue: true,
        fontSize: 14
      });
      
      const barcodeBuffer = canvas.toBuffer();
      doc.image(barcodeBuffer, 150, doc.y, { width: 300, height: 80 });
      doc.moveDown(5);
    } catch (error) {
      doc.fontSize(16)
         .font('Helvetica-Bold')
         .text(container.unitCode, { align: 'center' });
      doc.moveDown();
    }

    // Lista de pacotes
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('PACOTES NO CONTAINER:');

    doc.fontSize(10)
       .font('Helvetica');

    let yPos = doc.y;
    const pageHeight = doc.page.height - 60; // Margem inferior

    container.packages.forEach((pkg: any, index: number) => {
      if (yPos > pageHeight - 100) {
        doc.addPage();
        yPos = 50;
      }

      const order = pkg.order;
      const orderInfo = `${index + 1}. Pedido #${order.orderNumber || order.externalId}`;
      const trackingInfo = pkg.trackingCode ? ` - Tracking: ${pkg.trackingCode}` : '';
      const weightInfo = pkg.weight ? ` - ${pkg.weight}kg` : '';
      const suiteInfo = order.suiteRef?.numero ? ` - Suite: ${order.suiteRef.numero}` : '';

      doc.text(`${orderInfo}${trackingInfo}${weightInfo}${suiteInfo}`, 30, yPos);
      yPos += 15;
    });

    // Códigos de rastreio
    if (container.trackingCodes && Array.isArray(container.trackingCodes) && container.trackingCodes.length > 0) {
      doc.moveDown();
      doc.fontSize(12)
         .font('Helvetica-Bold')
         .text('CÓDIGOS DE RASTREIO:');

      doc.fontSize(10)
         .font('Helvetica');

      container.trackingCodes.forEach((code: string) => {
        doc.text(`• ${code}`);
      });
    }

    // Footer
    doc.fontSize(8)
       .font('Helvetica')
       .text('Braziliana Global - Sistema de Containers', 30, doc.page.height - 40);

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
    });
  }

  /**
   * Lista containers com filtros
   */
  async listContainers(filters: {
    status?: string;
    billId?: number;
    page?: number;
    limit?: number;
  } = {}) {
    const { status, billId, page = 1, limit = 20 } = filters;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (billId) where.billId = billId;

    const [containers, total] = await Promise.all([
      prisma.container.findMany({
        where,
        include: {
          packages: {
            include: {
              order: {
                select: {
                  id: true,
                  orderNumber: true,
                  externalId: true
                }
              }
            }
          },
          bill: {
            select: {
              id: true,
              cn38Code: true
            }
          }
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.container.count({ where })
    ]);

    return {
      containers,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Atualiza status do container
   */
  async updateContainerStatus(containerId: number, status: string) {
    return await prisma.container.update({
      where: { id: containerId },
      data: { status },
      include: {
        packages: true,
        bill: true
      }
    });
  }

  /**
   * Remove pacotes do container
   */
  async removePackagesFromContainer(containerId: number, packageIds: number[]) {
    await prisma.package.updateMany({
      where: { 
        id: { in: packageIds },
        containerId: containerId
      },
      data: { containerId: null }
    });

    // Recalcula peso e códigos de rastreio
    const packages = await prisma.package.findMany({
      where: { containerId: containerId },
      select: { trackingCode: true, weight: true }
    });

    const trackingCodes = packages
      .map(p => p.trackingCode)
      .filter(code => code !== null) as string[];

    const totalWeight = packages.reduce((total, pkg) => total + (pkg.weight || 0), 0);

    return await prisma.container.update({
      where: { id: containerId },
      data: {
        trackingCodes: trackingCodes,
        weight: totalWeight
      },
      include: {
        packages: true,
        bill: true
      }
    });
  }

  /**
   * Deleta container (apenas se não tiver pacotes)
   */
  async deleteContainer(containerId: number) {
    const container = await prisma.container.findUnique({
      where: { id: containerId },
      include: { packages: true }
    });

    if (!container) {
      throw new Error('Container não encontrado');
    }

    if (container.packages.length > 0) {
      throw new Error('Não é possível deletar container com pacotes associados');
    }

    return await prisma.container.delete({
      where: { id: containerId }
    });
  }
}

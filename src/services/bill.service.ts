import { prisma } from '../config/database';
import PDFDocument from 'pdfkit';
import JsBarcode from 'jsbarcode';
import { Canvas } from 'canvas';

export class BillService {

  /**
   * Cria uma nova fatura (Bill)
   */
  async createBill(data: {
    cn38Code: string;
    departureId?: number;
    totalWeight?: number;
    totalValue?: number;
  }) {
    return await prisma.bill.create({
      data: {
        cn38Code: data.cn38Code,
        departureId: data.departureId,
        totalWeight: data.totalWeight,
        totalValue: data.totalValue,
        status: 'pending'
      }
    });
  }

  /**
   * Adiciona containers a uma fatura
   */
  async addContainersToBill(billId: number, containerIds: number[]) {
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: { containers: true }
    });

    if (!bill) {
      throw new Error('Fatura não encontrada');
    }

    // Atualiza os containers para associá-los à fatura
    await prisma.container.updateMany({
      where: { id: { in: containerIds } },
      data: { billId: billId }
    });

    // Recalcula totais da fatura
    const updatedBill = await this.recalculateBillTotals(billId);
    
    return updatedBill;
  }

  /**
   * Recalcula totais da fatura baseado nos containers
   */
  private async recalculateBillTotals(billId: number) {
    const containers = await prisma.container.findMany({
      where: { billId: billId },
      include: {
        packages: {
          include: {
            order: true
          }
        }
      }
    });

    let totalWeight = 0;
    let totalValue = 0;

    containers.forEach(container => {
      totalWeight += container.weight || 0;
      
      container.packages.forEach(pkg => {
        totalValue += pkg.declarationValue || 0;
      });
    });

    return await prisma.bill.update({
      where: { id: billId },
      data: {
        totalWeight,
        totalValue
      },
      include: {
        containers: {
          include: {
            packages: {
              include: {
                order: true
              }
            }
          }
        },
        departure: true
      }
    });
  }

  /**
   * Gera PDF da fatura (CN38)
   */
  async generateBillPDF(billId: number): Promise<Buffer> {
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        containers: {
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
            }
          }
        },
        departure: true
      }
    });

    if (!bill) {
      throw new Error('Fatura não encontrada');
    }

    return this.createBillPDF(bill);
  }

  /**
   * Cria o PDF da fatura CN38
   */
  private async createBillPDF(bill: any): Promise<Buffer> {
    const doc = new PDFDocument({ 
      size: 'A4',
      margin: 30 
    });
    
    const buffers: Buffer[] = [];
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => {});

    // Header
    doc.fontSize(20)
       .font('Helvetica-Bold')
       .text('FATURA CN38', { align: 'center' });

    doc.moveDown();

    // Informações da fatura
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('INFORMAÇÕES DA FATURA');

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Código CN38: ${bill.cn38Code}`)
       .text(`Peso Total: ${bill.totalWeight || 0}kg`)
       .text(`Valor Total: $${(bill.totalValue || 0).toFixed(2)}`)
       .text(`Status: ${bill.status}`)
       .text(`Criado em: ${bill.createdAt.toLocaleDateString('pt-BR')}`);

    if (bill.departure) {
      doc.moveDown();
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('INFORMAÇÕES DO EMBARQUE');

      doc.fontSize(12)
         .font('Helvetica')
         .text(`Voo: ${bill.departure.flightNumber || 'N/A'}`)
         .text(`Destino: ${bill.departure.destination || 'N/A'}`)
         .text(`Companhia Aérea: ${bill.departure.airline || 'N/A'}`);

      if (bill.departure.departureDate) {
        doc.text(`Data de Embarque: ${bill.departure.departureDate.toLocaleDateString('pt-BR')}`);
      }
    }

    doc.moveDown();

    // Código de barras da fatura
    try {
      const canvas = new Canvas(300, 80);
      JsBarcode(canvas, bill.cn38Code, {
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
         .text(bill.cn38Code, { align: 'center' });
      doc.moveDown();
    }

    // Lista de containers
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('CONTAINERS NA FATURA:');

    doc.fontSize(10)
       .font('Helvetica');

    let yPos = doc.y;
    const pageHeight = doc.page.height - 60;

    bill.containers.forEach((container: any, containerIndex: number) => {
      if (yPos > pageHeight - 150) {
        doc.addPage();
        yPos = 50;
      }

      doc.fontSize(12)
         .font('Helvetica-Bold')
         .text(`Container ${containerIndex + 1}: ${container.unitCode}`, 30, yPos);
      
      yPos += 20;

      doc.fontSize(10)
         .font('Helvetica')
         .text(`Peso: ${container.weight || 0}kg`, 40, yPos);
      
      yPos += 15;

      // Lista de pacotes no container
      container.packages.forEach((pkg: any, pkgIndex: number) => {
        if (yPos > pageHeight - 50) {
          doc.addPage();
          yPos = 50;
        }

        const order = pkg.order;
        const orderInfo = `  ${pkgIndex + 1}. Pedido #${order.orderNumber || order.externalId}`;
        const trackingInfo = pkg.trackingCode ? ` - ${pkg.trackingCode}` : '';
        const weightInfo = pkg.weight ? ` - ${pkg.weight}kg` : '';
        const valueInfo = pkg.declarationValue ? ` - $${pkg.declarationValue.toFixed(2)}` : '';
        const suiteInfo = order.suiteRef?.numero ? ` - Suite: ${order.suiteRef.numero}` : '';

        doc.text(`${orderInfo}${trackingInfo}${weightInfo}${valueInfo}${suiteInfo}`, 50, yPos);
        yPos += 12;
      });

      yPos += 10;
    });

    // Resumo final
    doc.addPage();
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('RESUMO DA FATURA', { align: 'center' });

    doc.moveDown();

    const totalContainers = bill.containers.length;
    const totalPackages = bill.containers.reduce((total: number, container: any) => 
      total + container.packages.length, 0);

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Total de Containers: ${totalContainers}`)
       .text(`Total de Pacotes: ${totalPackages}`)
       .text(`Peso Total: ${bill.totalWeight || 0}kg`)
       .text(`Valor Total Declarado: $${(bill.totalValue || 0).toFixed(2)}`);

    // Footer
    doc.fontSize(8)
       .font('Helvetica')
       .text('Braziliana Global - Sistema de Faturas CN38', 30, doc.page.height - 40);

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
    });
  }

  /**
   * Lista faturas com filtros
   */
  async listBills(filters: {
    status?: string;
    departureId?: number;
    page?: number;
    limit?: number;
  } = {}) {
    const { status, departureId, page = 1, limit = 20 } = filters;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (departureId) where.departureId = departureId;

    const [bills, total] = await Promise.all([
      prisma.bill.findMany({
        where,
        include: {
          containers: {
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
              }
            }
          },
          departure: {
            select: {
              id: true,
              flightNumber: true,
              destination: true
            }
          }
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.bill.count({ where })
    ]);

    return {
      bills,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Atualiza status da fatura
   */
  async updateBillStatus(billId: number, status: string) {
    return await prisma.bill.update({
      where: { id: billId },
      data: { status },
      include: {
        containers: true,
        departure: true
      }
    });
  }

  /**
   * Remove containers da fatura
   */
  async removeContainersFromBill(billId: number, containerIds: number[]) {
    await prisma.container.updateMany({
      where: { 
        id: { in: containerIds },
        billId: billId
      },
      data: { billId: null }
    });

    // Recalcula totais da fatura
    return await this.recalculateBillTotals(billId);
  }

  /**
   * Deleta fatura (apenas se não tiver containers)
   */
  async deleteBill(billId: number) {
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: { containers: true }
    });

    if (!bill) {
      throw new Error('Fatura não encontrada');
    }

    if (bill.containers.length > 0) {
      throw new Error('Não é possível deletar fatura com containers associados');
    }

    return await prisma.bill.delete({
      where: { id: billId }
    });
  }

  /**
   * Gera código CN38 único
   */
  async generateCN38Code(): Promise<string> {
    const prefix = 'CN38';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    
    let cn38Code = `${prefix}${timestamp}${random}`;
    
    // Verifica se já existe
    const existing = await prisma.bill.findUnique({
      where: { cn38Code }
    });
    
    if (existing) {
      // Se existir, gera um novo com timestamp atual
      const newTimestamp = Date.now().toString().slice(-8);
      cn38Code = `${prefix}${newTimestamp}${random}`;
    }
    
    return cn38Code;
  }
}

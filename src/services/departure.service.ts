import { prisma } from '../config/database';
import PDFDocument from 'pdfkit';

export class DepartureService {

  /**
   * Cria um novo embarque (Departure)
   */
  async createDeparture(data: {
    flightNumber?: string;
    departureDate?: Date;
    destination?: string;
    airline?: string;
  }) {
    return await prisma.departure.create({
      data: {
        flightNumber: data.flightNumber,
        departureDate: data.departureDate,
        destination: data.destination,
        airline: data.airline,
        status: 'pending'
      }
    });
  }

  /**
   * Adiciona faturas a um embarque
   */
  async addBillsToDeparture(departureId: number, billIds: number[]) {
    const departure = await prisma.departure.findUnique({
      where: { id: departureId },
      include: { bills: true }
    });

    if (!departure) {
      throw new Error('Embarque não encontrado');
    }

    // Atualiza as faturas para associá-las ao embarque
    await prisma.bill.updateMany({
      where: { id: { in: billIds } },
      data: { departureId: departureId }
    });

    return await prisma.departure.findUnique({
      where: { id: departureId },
      include: {
        bills: {
          include: {
            containers: {
              include: {
                packages: {
                  include: {
                    order: true
                  }
                }
              }
            }
          }
        }
      }
    });
  }

  /**
   * Gera declaração de voo PDF
   */
  async generateFlightDeclarationPDF(departureId: number): Promise<Buffer> {
    const departure = await prisma.departure.findUnique({
      where: { id: departureId },
      include: {
        bills: {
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
            }
          }
        }
      }
    });

    if (!departure) {
      throw new Error('Embarque não encontrado');
    }

    return this.createFlightDeclarationPDF(departure);
  }

  /**
   * Cria o PDF da declaração de voo
   */
  private async createFlightDeclarationPDF(departure: any): Promise<Buffer> {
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
       .text('DECLARAÇÃO DE VOO', { align: 'center' });

    doc.moveDown();

    // Informações do voo
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('INFORMAÇÕES DO VOO');

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Número do Voo: ${departure.flightNumber || 'N/A'}`)
       .text(`Destino: ${departure.destination || 'N/A'}`)
       .text(`Companhia Aérea: ${departure.airline || 'N/A'}`)
       .text(`Status: ${departure.status}`);

    if (departure.departureDate) {
      doc.text(`Data de Embarque: ${departure.departureDate.toLocaleDateString('pt-BR')} ${departure.departureDate.toLocaleTimeString('pt-BR')}`);
    }

    doc.text(`Criado em: ${departure.createdAt.toLocaleDateString('pt-BR')}`);

    doc.moveDown();

    // Resumo geral
    const totalBills = departure.bills.length;
    const totalContainers = departure.bills.reduce((total: number, bill: any) => 
      total + bill.containers.length, 0);
    const totalPackages = departure.bills.reduce((total: number, bill: any) => 
      total + bill.containers.reduce((containerTotal: number, container: any) => 
        containerTotal + container.packages.length, 0), 0);
    const totalWeight = departure.bills.reduce((total: number, bill: any) => 
      total + (bill.totalWeight || 0), 0);
    const totalValue = departure.bills.reduce((total: number, bill: any) => 
      total + (bill.totalValue || 0), 0);

    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('RESUMO GERAL');

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Total de Faturas: ${totalBills}`)
       .text(`Total de Containers: ${totalContainers}`)
       .text(`Total de Pacotes: ${totalPackages}`)
       .text(`Peso Total: ${totalWeight.toFixed(2)}kg`)
       .text(`Valor Total Declarado: $${totalValue.toFixed(2)}`);

    doc.moveDown();

    // Lista detalhada de faturas
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('DETALHAMENTO DAS FATURAS');

    doc.fontSize(10)
       .font('Helvetica');

    let yPos = doc.y;
    const pageHeight = doc.page.height - 60;

    departure.bills.forEach((bill: any, billIndex: number) => {
      if (yPos > pageHeight - 200) {
        doc.addPage();
        yPos = 50;
      }

      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text(`Fatura ${billIndex + 1}: ${bill.cn38Code}`, 30, yPos);
      
      yPos += 20;

      doc.fontSize(10)
         .font('Helvetica')
         .text(`Peso: ${bill.totalWeight || 0}kg | Valor: $${(bill.totalValue || 0).toFixed(2)}`, 40, yPos);
      
      yPos += 15;

      // Containers da fatura
      bill.containers.forEach((container: any, containerIndex: number) => {
        if (yPos > pageHeight - 100) {
          doc.addPage();
          yPos = 50;
        }

        doc.text(`  Container ${containerIndex + 1}: ${container.unitCode} (${container.weight || 0}kg)`, 50, yPos);
        yPos += 12;

        // Pacotes do container
        container.packages.forEach((pkg: any, pkgIndex: number) => {
          if (yPos > pageHeight - 50) {
            doc.addPage();
            yPos = 50;
          }

          const order = pkg.order;
          const orderInfo = `    ${pkgIndex + 1}. Pedido #${order.orderNumber || order.externalId}`;
          const trackingInfo = pkg.trackingCode ? ` - ${pkg.trackingCode}` : '';
          const weightInfo = pkg.weight ? ` - ${pkg.weight}kg` : '';
          const valueInfo = pkg.declarationValue ? ` - $${pkg.declarationValue.toFixed(2)}` : '';
          const suiteInfo = order.suiteRef?.numero ? ` - Suite: ${order.suiteRef.numero}` : '';

          doc.text(`${orderInfo}${trackingInfo}${weightInfo}${valueInfo}${suiteInfo}`, 60, yPos);
          yPos += 10;
        });

        yPos += 5;
      });

      yPos += 10;
    });

    // Página de assinaturas
    doc.addPage();
    doc.fontSize(18)
       .font('Helvetica-Bold')
       .text('DECLARAÇÃO E ASSINATURAS', { align: 'center' });

    doc.moveDown(2);

    doc.fontSize(12)
       .font('Helvetica')
       .text('Declaro que as informações contidas neste documento são verdadeiras e correspondem ao conteúdo embarcado no voo especificado.');

    doc.moveDown(3);

    // Campos de assinatura
    const signatureY = doc.y;
    
    doc.text('_'.repeat(40), 50, signatureY);
    doc.text('Responsável pelo Embarque', 50, signatureY + 20);
    doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 50, signatureY + 35);

    doc.text('_'.repeat(40), 350, signatureY);
    doc.text('Companhia Aérea', 350, signatureY + 20);
    doc.text('Data: _______________', 350, signatureY + 35);

    // Footer
    doc.fontSize(8)
       .font('Helvetica')
       .text('Braziliana Global - Declaração de Voo', 30, doc.page.height - 40);

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
    });
  }

  /**
   * Lista embarques com filtros
   */
  async listDepartures(filters: {
    status?: string;
    destination?: string;
    airline?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const { status, destination, airline, page = 1, limit = 20 } = filters;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (destination) where.destination = { contains: destination };
    if (airline) where.airline = { contains: airline };

    const [departures, total] = await Promise.all([
      prisma.departure.findMany({
        where,
        include: {
          bills: {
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
              }
            }
          }
        },
        skip,
        take: limit,
        orderBy: { departureDate: 'desc' }
      }),
      prisma.departure.count({ where })
    ]);

    return {
      departures,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Atualiza status do embarque
   */
  async updateDepartureStatus(departureId: number, status: string) {
    return await prisma.departure.update({
      where: { id: departureId },
      data: { status },
      include: {
        bills: {
          include: {
            containers: true
          }
        }
      }
    });
  }

  /**
   * Remove faturas do embarque
   */
  async removeBillsFromDeparture(departureId: number, billIds: number[]) {
    await prisma.bill.updateMany({
      where: { 
        id: { in: billIds },
        departureId: departureId
      },
      data: { departureId: null }
    });

    return await prisma.departure.findUnique({
      where: { id: departureId },
      include: {
        bills: {
          include: {
            containers: true
          }
        }
      }
    });
  }

  /**
   * Deleta embarque (apenas se não tiver faturas)
   */
  async deleteDeparture(departureId: number) {
    const departure = await prisma.departure.findUnique({
      where: { id: departureId },
      include: { bills: true }
    });

    if (!departure) {
      throw new Error('Embarque não encontrado');
    }

    if (departure.bills.length > 0) {
      throw new Error('Não é possível deletar embarque com faturas associadas');
    }

    return await prisma.departure.delete({
      where: { id: departureId }
    });
  }

  /**
   * Atualiza informações do embarque
   */
  async updateDeparture(departureId: number, data: {
    flightNumber?: string;
    departureDate?: Date;
    destination?: string;
    airline?: string;
    status?: string;
  }) {
    return await prisma.departure.update({
      where: { id: departureId },
      data,
      include: {
        bills: {
          include: {
            containers: {
              include: {
                packages: true
              }
            }
          }
        }
      }
    });
  }
}

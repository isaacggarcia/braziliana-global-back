import { prisma } from '../config/database';
import PDFDocument from 'pdfkit';

export class RedirecionamentoFaturaService {

  /**
   * Cria uma nova fatura de redirecionamento
   */
  async createRedirecionamentoFatura(data: {
    orderId?: number;
    faturaName: string;
    faturaDescription?: string;
    faturaValue: number;
    numeroSuite?: string;
    productId?: number;
  }) {
    return await prisma.redirecionamentoFatura.create({
      data: {
        orderId: data.orderId,
        faturaName: data.faturaName,
        faturaDescription: data.faturaDescription,
        faturaValue: data.faturaValue,
        numeroSuite: data.numeroSuite,
        productId: data.productId,
        status: 'Pendente'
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
  }

  /**
   * Lista faturas de redirecionamento com filtros
   */
  async listRedirecionamentoFaturas(filters: {
    status?: string;
    numeroSuite?: string;
    orderId?: number;
    page?: number;
    limit?: number;
  } = {}) {
    const { status, numeroSuite, orderId, page = 1, limit = 20 } = filters;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (numeroSuite) where.numeroSuite = numeroSuite;
    if (orderId) where.orderId = orderId;

    const [faturas, total] = await Promise.all([
      prisma.redirecionamentoFatura.findMany({
        where,
        include: {
          order: {
            include: {
              store: true,
              suiteRef: true
            }
          }
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.redirecionamentoFatura.count({ where })
    ]);

    return {
      faturas,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Atualiza status da fatura de redirecionamento
   */
  async updateFaturaStatus(faturaId: number, status: string) {
    return await prisma.redirecionamentoFatura.update({
      where: { id: faturaId },
      data: { status },
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      }
    });
  }

  /**
   * Atualiza fatura de redirecionamento
   */
  async updateRedirecionamentoFatura(faturaId: number, data: {
    faturaName?: string;
    faturaDescription?: string;
    faturaValue?: number;
    numeroSuite?: string;
    orderId?: number;
    productId?: number;
    status?: string;
  }) {
    return await prisma.redirecionamentoFatura.update({
      where: { id: faturaId },
      data,
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      }
    });
  }

  /**
   * Gera PDF da fatura de redirecionamento
   */
  async generateFaturaPDF(faturaId: number): Promise<Buffer> {
    const fatura = await prisma.redirecionamentoFatura.findUnique({
      where: { id: faturaId },
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      }
    });

    if (!fatura) {
      throw new Error('Fatura não encontrada');
    }

    return this.createFaturaPDF(fatura);
  }

  /**
   * Cria o PDF da fatura de redirecionamento
   */
  private async createFaturaPDF(fatura: any): Promise<Buffer> {
    const doc = new PDFDocument({ 
      size: 'A4',
      margin: 50 
    });
    
    const buffers: Buffer[] = [];
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => {});

    // Header
    doc.fontSize(20)
       .font('Helvetica-Bold')
       .text('FATURA DE REDIRECIONAMENTO', { align: 'center' });

    doc.moveDown();

    // Informações da empresa
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('BRAZILIANA GLOBAL')
       .fontSize(10)
       .font('Helvetica')
       .text('Serviços de Redirecionamento de Encomendas')
       .text('www.brazilianaglobal.com');

    doc.moveDown();

    // Linha separadora
    doc.moveTo(50, doc.y)
       .lineTo(545, doc.y)
       .stroke();

    doc.moveDown();

    // Informações da fatura
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('INFORMAÇÕES DA FATURA');

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Fatura ID: ${fatura.id}`)
       .text(`Nome: ${fatura.faturaName}`)
       .text(`Valor: $${fatura.faturaValue.toFixed(2)}`)
       .text(`Status: ${fatura.status}`)
       .text(`Data de Criação: ${fatura.createdAt.toLocaleDateString('pt-BR')}`);

    if (fatura.faturaDescription) {
      doc.text(`Descrição: ${fatura.faturaDescription}`);
    }

    if (fatura.numeroSuite) {
      doc.text(`Suite: ${fatura.numeroSuite}`);
    }

    doc.moveDown();

    // Informações do pedido (se disponível)
    if (fatura.order) {
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text('INFORMAÇÕES DO PEDIDO');

      const order = fatura.order;
      const extendedMetadata = order.extendedMetadata || {};

      doc.fontSize(12)
         .font('Helvetica')
         .text(`Pedido: #${order.orderNumber || order.externalId}`)
         .text(`Loja: ${order.store.name}`)
         .text(`Total do Pedido: $${order.total.toFixed(2)}`);

      if (order.suiteRef?.numero) {
        doc.text(`Suite do Pedido: ${order.suiteRef.numero}`);
      }

      // Informações do cliente
      const billingFirstName = extendedMetadata.billingFirstName || order.customerName || '';
      const billingLastName = extendedMetadata.billingLastName || '';
      const fullName = `${billingFirstName} ${billingLastName}`.trim();

      if (fullName) {
        doc.text(`Cliente: ${fullName}`);
      }

      if (extendedMetadata.billingEmail) {
        doc.text(`Email: ${extendedMetadata.billingEmail}`);
      }

      if (extendedMetadata.billingPhone) {
        doc.text(`Telefone: ${extendedMetadata.billingPhone}`);
      }

      doc.moveDown();
    }

    // Detalhamento dos serviços
    doc.fontSize(14)
       .font('Helvetica-Bold')
       .text('DETALHAMENTO DOS SERVIÇOS');

    // Tabela de serviços
    const tableTop = doc.y + 10;
    const itemHeight = 20;

    // Cabeçalho da tabela
    doc.fontSize(10)
       .font('Helvetica-Bold');

    doc.text('Descrição', 50, tableTop);
    doc.text('Quantidade', 300, tableTop);
    doc.text('Valor Unitário', 400, tableTop);
    doc.text('Total', 500, tableTop);

    // Linha do cabeçalho
    doc.moveTo(50, tableTop + 15)
       .lineTo(545, tableTop + 15)
       .stroke();

    // Item da fatura
    const itemY = tableTop + itemHeight;
    doc.fontSize(10)
       .font('Helvetica');

    doc.text(fatura.faturaName, 50, itemY);
    doc.text('1', 300, itemY);
    doc.text(`$${fatura.faturaValue.toFixed(2)}`, 400, itemY);
    doc.text(`$${fatura.faturaValue.toFixed(2)}`, 500, itemY);

    if (fatura.faturaDescription) {
      doc.fontSize(8)
         .text(fatura.faturaDescription, 50, itemY + 12);
    }

    // Linha do item
    const lineY = itemY + (fatura.faturaDescription ? 25 : 15);
    doc.moveTo(50, lineY)
       .lineTo(545, lineY)
       .stroke();

    // Total
    const totalY = lineY + 20;
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .text('TOTAL:', 400, totalY)
       .text(`$${fatura.faturaValue.toFixed(2)}`, 500, totalY);

    doc.moveDown(3);

    // Instruções de pagamento
    doc.fontSize(12)
       .font('Helvetica-Bold')
       .text('INSTRUÇÕES DE PAGAMENTO');

    doc.fontSize(10)
       .font('Helvetica')
       .text('Esta fatura refere-se aos serviços de redirecionamento de encomendas.')
       .text('O pagamento deve ser efetuado através do sistema online.')
       .text('Após o pagamento, o produto será automaticamente adicionado ao seu carrinho.');

    doc.moveDown();

    // Informações de contato
    doc.fontSize(10)
       .font('Helvetica-Bold')
       .text('CONTATO:')
       .font('Helvetica')
       .text('Email: suporte@brazilianaglobal.com')
       .text('Website: www.brazilianaglobal.com');

    // Footer
    doc.fontSize(8)
       .font('Helvetica')
       .text(`Fatura gerada em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 
              50, doc.page.height - 50);

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
    });
  }

  /**
   * Deleta fatura de redirecionamento
   */
  async deleteRedirecionamentoFatura(faturaId: number) {
    const fatura = await prisma.redirecionamentoFatura.findUnique({
      where: { id: faturaId }
    });

    if (!fatura) {
      throw new Error('Fatura não encontrada');
    }

    return await prisma.redirecionamentoFatura.delete({
      where: { id: faturaId }
    });
  }

  /**
   * Busca faturas por suite
   */
  async getFaturasBySuite(numeroSuite: string) {
    return await prisma.redirecionamentoFatura.findMany({
      where: { numeroSuite },
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Busca fatura por ID do produto WooCommerce
   */
  async getFaturaByProductId(productId: number) {
    return await prisma.redirecionamentoFatura.findFirst({
      where: { productId },
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      }
    });
  }

  /**
   * Atualiza ID do produto WooCommerce na fatura
   */
  async updateProductId(faturaId: number, productId: number) {
    return await prisma.redirecionamentoFatura.update({
      where: { id: faturaId },
      data: { productId },
      include: {
        order: {
          include: {
            store: true,
            suiteRef: true
          }
        }
      }
    });
  }

  /**
   * Marca fatura como paga
   */
  async markFaturaAsPaid(faturaId: number) {
    return await this.updateFaturaStatus(faturaId, 'Pago');
  }

  /**
   * Marca fatura como cancelada
   */
  async markFaturaAsCancelled(faturaId: number) {
    return await this.updateFaturaStatus(faturaId, 'Cancelado');
  }
}

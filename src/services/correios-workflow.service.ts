import { prisma } from '../config/database';
import { CorreiosApiService } from './correios-api.service';
import { PackageLabelService } from './package-label.service';

interface WorkflowStep {
  step: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  data?: any;
  error?: string;
  timestamp: Date;
}

interface WorkflowResult {
  orderId: number;
  trackingCode?: string;
  unitCode?: string;
  billCode?: string;
  departureId?: string;
  steps: WorkflowStep[];
  status: 'completed' | 'partial' | 'failed';
}

export class CorreiosWorkflowService {
  private correiosService: CorreiosApiService;
  private labelService: PackageLabelService;

  constructor() {
    this.correiosService = new CorreiosApiService();
    this.labelService = new PackageLabelService();
  }

  /**
   * Executa o fluxo completo para um pedido
   */
  async executeCompleteWorkflow(orderId: number): Promise<WorkflowResult> {
    const result: WorkflowResult = {
      orderId,
      steps: [],
      status: 'failed'
    };

    try {
      // Passo 1: Criar pacote e gerar etiqueta
      result.steps.push({
        step: 'create_package_label',
        status: 'processing',
        timestamp: new Date()
      });

      const packageResult = await this.labelService.createPackageWithLabel(orderId);
      result.trackingCode = packageResult.trackingCode;

      result.steps[result.steps.length - 1] = {
        step: 'create_package_label',
        status: 'completed',
        data: { trackingCode: packageResult.trackingCode },
        timestamp: new Date()
      };

      // Passo 2: Criar container (unitizador)
      result.steps.push({
        step: 'create_container',
        status: 'processing',
        timestamp: new Date()
      });

      const unitResult = await this.createContainer([result.trackingCode!]);
      result.unitCode = unitResult.unitCode;

      result.steps[result.steps.length - 1] = {
        step: 'create_container',
        status: 'completed',
        data: { unitCode: unitResult.unitCode },
        timestamp: new Date()
      };

      // Passo 3: Criar fatura CN38
      result.steps.push({
        step: 'create_bill',
        status: 'processing',
        timestamp: new Date()
      });

      const billResult = await this.createBill([result.unitCode!]);
      result.billCode = billResult.cn38Code;

      result.steps[result.steps.length - 1] = {
        step: 'create_bill',
        status: 'completed',
        data: { billCode: billResult.cn38Code },
        timestamp: new Date()
      };

      result.status = 'completed';

      // Salva o workflow no banco
      await this.saveWorkflowResult(result);

      return result;

    } catch (error: any) {
      // Marca o último passo como erro
      if (result.steps.length > 0) {
        result.steps[result.steps.length - 1].status = 'error';
        result.steps[result.steps.length - 1].error = error.message;
      }

      console.error('Erro no workflow completo:', error);
      await this.saveWorkflowResult(result);
      throw error;
    }
  }

  /**
   * Executa workflow em lote para múltiplos pedidos
   */
  async executeBatchWorkflow(orderIds: number[]): Promise<WorkflowResult[]> {
    const results: WorkflowResult[] = [];

    for (const orderId of orderIds) {
      try {
        const result = await this.executeCompleteWorkflow(orderId);
        results.push(result);
      } catch (error: any) {
        results.push({
          orderId,
          steps: [{
            step: 'batch_processing',
            status: 'error',
            error: error.message,
            timestamp: new Date()
          }],
          status: 'failed'
        });
      }
    }

    return results;
  }

  /**
   * Cria container (unitizador) para tracking codes
   */
  async createContainer(trackingCodes: string[]): Promise<{ unitCode: string; response: any }> {
    try {
      const unitData = {
        unitRequestList: [{
          trackingCodes: trackingCodes
        }]
      };

      const response = await this.correiosService.createUnit(unitData);
      
      if (response && response.length > 0) {
        const unitCode = response[0].unitCode;
        
        // Atualiza os pacotes com o código do container
        for (const trackingCode of trackingCodes) {
          const existingData = await this.getOrderRawData(trackingCode);
          await prisma.order.updateMany({
            where: { trackingCode },
            data: { 
              rawData: JSON.stringify({
                ...existingData,
                unitCode
              })
            }
          });
        }

        return { unitCode, response: response[0] };
      } else {
        throw new Error('Resposta inválida ao criar container');
      }
    } catch (error: any) {
      console.error('Erro ao criar container:', error);
      throw error;
    }
  }

  /**
   * Cria fatura CN38 para containers
   */
  async createBill(unitCodes: string[]): Promise<{ cn38Code: string; response: any }> {
    try {
      const billData = {
        cn38RequestList: [{
          unitCodes: unitCodes
        }]
      };

      const response = await this.correiosService.createBillAsync(billData);
      
      if (response && response.cn38Code) {
        const cn38Code = response.cn38Code;
        
        // Atualiza os containers com o código da fatura
        for (const unitCode of unitCodes) {
          const existingData = await this.getOrderRawDataByUnit(unitCode);
          await prisma.order.updateMany({
            where: { 
              rawData: {
                string_contains: `"unitCode":"${unitCode}"`
              } as any
            },
            data: { 
              rawData: JSON.stringify({
                ...existingData,
                cn38Code
              }) as string
            }
          });
        }

        return { cn38Code, response };
      } else {
        throw new Error('Resposta inválida ao criar fatura');
      }
    } catch (error: any) {
      console.error('Erro ao criar fatura:', error);
      throw error;
    }
  }

  /**
   * Confirma embarque para faturas CN38
   */
  async confirmDeparture(cn38Codes: string[], departureData: {
    flightNumber: string;
    departureDate: string;
    destination: string;
    airline: string;
  }): Promise<{ departureId: string; response: any }> {
    try {
      const departure = {
        ...departureData,
        cn38Codes
      };

      const response = await this.correiosService.confirmDeparture(departure);
      
      if (response && response.departureId) {
        const departureId = response.departureId;
        
        // Atualiza as faturas com o ID do embarque
        for (const cn38Code of cn38Codes) {
          const existingData = await this.getOrderRawDataByCN38(cn38Code);
          await prisma.order.updateMany({
            where: { 
              rawData: {
                string_contains: `"cn38Code":"${cn38Code}"`
              }
            },
            data: { 
              rawData: JSON.stringify({
                ...existingData,
                departureId,
                departureInfo: departureData
              })
            }
          });
        }

        return { departureId, response };
      } else {
        throw new Error('Resposta inválida ao confirmar embarque');
      }
    } catch (error: any) {
      console.error('Erro ao confirmar embarque:', error);
      throw error;
    }
  }

  /**
   * Agrupa pedidos por status para processamento em lote
   */
  async groupOrdersByStatus(): Promise<{
    readyForContainer: string[];
    readyForBill: string[];
    readyForDeparture: string[];
  }> {
    // Pedidos com tracking code mas sem unitCode
    const readyForContainer = await prisma.order.findMany({
      where: {
        trackingCode: { not: null },
        NOT: {
          rawData: {
            string_contains: '"unitCode":'
          }
        }
      },
      select: { trackingCode: true }
    });

    // Pedidos com unitCode mas sem cn38Code
    const readyForBill = await prisma.order.findMany({
      where: {
        rawData: {
          string_contains: '"unitCode":'
        } as any,
        NOT: {
          rawData: {
            string_contains: '"cn38Code":'
          } as any
        }
      },
      select: { 
        rawData: true
      }
    });

    // Pedidos com cn38Code mas sem departureId
    const readyForDeparture = await prisma.order.findMany({
      where: {
        rawData: {
          string_contains: '"cn38Code":'
        } as any,
        NOT: {
          rawData: {
            string_contains: '"departureId":'
          } as any
        }
      },
      select: { 
        rawData: true
      }
    });

    return {
      readyForContainer: readyForContainer.map(o => o.trackingCode!).filter(Boolean),
      readyForBill: readyForBill.map(o => {
        const data = typeof o.rawData === 'string' ? JSON.parse(o.rawData as string) : o.rawData;
        return (data as any)?.unitCode;
      }).filter(Boolean),
      readyForDeparture: readyForDeparture.map(o => {
        const data = typeof o.rawData === 'string' ? JSON.parse(o.rawData as string) : o.rawData;
        return (data as any)?.cn38Code;
      }).filter(Boolean)
    };
  }

  /**
   * Processa automaticamente pedidos pendentes
   */
  async processAutomaticWorkflow(): Promise<{
    containersCreated: number;
    billsCreated: number;
    message: string;
  }> {
    try {
      const grouped = await this.groupOrdersByStatus();
      let containersCreated = 0;
      let billsCreated = 0;

      // Processa containers em lotes de 50
      const containerBatches = this.chunkArray(grouped.readyForContainer, 50);
      for (const batch of containerBatches) {
        if (batch.length > 0) {
          await this.createContainer(batch);
          containersCreated++;
        }
      }

      // Processa faturas em lotes de 20
      const billBatches = this.chunkArray(grouped.readyForBill, 20);
      for (const batch of billBatches) {
        if (batch.length > 0) {
          await this.createBill(batch);
          billsCreated++;
        }
      }

      return {
        containersCreated,
        billsCreated,
        message: `Processamento automático concluído: ${containersCreated} containers e ${billsCreated} faturas criadas`
      };

    } catch (error: any) {
      console.error('Erro no processamento automático:', error);
      throw error;
    }
  }

  /**
   * Salva resultado do workflow no banco
   */
  private async saveWorkflowResult(result: WorkflowResult): Promise<void> {
    try {
      await prisma.order.update({
        where: { id: result.orderId },
        data: {
          rawData: {
            // Preserva dados existentes
            ...(await this.getOrderRawDataById(result.orderId)),
            workflow: {
              steps: result.steps,
              status: result.status,
              trackingCode: result.trackingCode,
              unitCode: result.unitCode,
              billCode: result.billCode,
              departureId: result.departureId,
              lastUpdate: new Date()
            }
          }
        }
      });
    } catch (error: any) {
      console.error('Erro ao salvar workflow:', error);
    }
  }

  /**
   * Utilitários para obter dados existentes
   */
  private async getOrderRawData(trackingCode: string): Promise<any> {
    const order = await prisma.order.findFirst({
      where: { trackingCode },
      select: { rawData: true }
    });
    
    if (order?.rawData) {
      return typeof order.rawData === 'string' ? JSON.parse(order.rawData) : order.rawData;
    }
    return {};
  }

  private async getOrderRawDataById(orderId: number): Promise<any> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { rawData: true }
    });
    
    if (order?.rawData) {
      return typeof order.rawData === 'string' ? JSON.parse(order.rawData) : order.rawData;
    }
    return {};
  }

  private async getOrderRawDataByUnit(unitCode: string): Promise<any> {
    const order = await prisma.order.findFirst({
      where: { 
        rawData: {
          string_contains: `"unitCode":"${unitCode}"`
        } as any
      },
      select: { rawData: true }
    });
    
    if (order?.rawData) {
      return typeof order.rawData === 'string' ? JSON.parse(order.rawData) : order.rawData;
    }
    return {};
  }

  private async getOrderRawDataByCN38(cn38Code: string): Promise<any> {
    const order = await prisma.order.findFirst({
      where: { 
        rawData: {
          string_contains: `"cn38Code":"${cn38Code}"`
        } as any
      },
      select: { rawData: true }
    });
    
    if (order?.rawData) {
      return typeof order.rawData === 'string' ? JSON.parse(order.rawData) : order.rawData;
    }
    return {};
  }

  /**
   * Divide array em chunks
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * Obtém status do workflow para um pedido
   */
  async getWorkflowStatus(orderId: number): Promise<any> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { rawData: true, trackingCode: true }
    });

    if (!order) {
      throw new Error('Pedido não encontrado');
    }

    const rawData = order.rawData ? 
      (typeof order.rawData === 'string' ? JSON.parse(order.rawData) : order.rawData) : {};

    return {
      orderId,
      trackingCode: order.trackingCode,
      unitCode: rawData.unitCode,
      cn38Code: rawData.cn38Code,
      departureId: rawData.departureId,
      workflow: rawData.workflow,
      currentStep: this.getCurrentStep(rawData)
    };
  }

  /**
   * Determina o passo atual do workflow
   */
  private getCurrentStep(rawData: any): string {
    if (!rawData.workflow) return 'not_started';
    if (rawData.departureId) return 'completed';
    if (rawData.cn38Code) return 'ready_for_departure';
    if (rawData.unitCode) return 'ready_for_bill';
    if (rawData.workflow.trackingCode) return 'ready_for_container';
    return 'package_created';
  }
}

import { PrismaClient } from '@prisma/client';
import { logActivity } from '../utils/logger';

const prisma = new PrismaClient();

interface NumberingConfig {
  id?: number;
  name: string;
  prefix: string;
  suffix?: string;
  startNumber: number;
  currentNumber: number;
  increment: number;
  minDigits: number;
  isActive: boolean;
  description?: string;
  entityType?: string; // 'order', 'label', 'invoice', etc.
}

interface NumberingFilters {
  name?: string;
  prefix?: string;
  entityType?: string;
  isActive?: boolean;
}

export class NumberingService {
  /**
   * Criar configuração de numeração
   */
  async createNumberingConfig(data: NumberingConfig) {
    const configId = `numbering_config_${Date.now()}`;
    
    const config = await prisma.config.create({
      data: {
        key: configId,
        value: JSON.stringify({
          type: 'numbering_config',
          ...data,
          currentNumber: data.startNumber,
          isActive: data.isActive ?? true,
          createdAt: new Date().toISOString()
        })
      }
    });

    await logActivity({
      action: 'CREATE_NUMBERING_CONFIG',
      entity: 'numbering_config',
      entityId: config.id.toString(),
      description: `Configuração de numeração criada: ${data.name} - ${data.prefix}`
    });

    return {
      id: config.id,
      ...data,
      currentNumber: data.startNumber,
      isActive: data.isActive ?? true
    };
  }

  /**
   * Listar configurações de numeração
   */
  async getNumberingConfigs(filters?: NumberingFilters) {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'numbering_config_' }
      }
    });

    let numberingConfigs = configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(config => config.type === 'numbering_config');

    // Aplicar filtros
    if (filters?.name) {
      numberingConfigs = numberingConfigs.filter(config => 
        config.name.toLowerCase().includes(filters.name!.toLowerCase())
      );
    }
    if (filters?.prefix) {
      numberingConfigs = numberingConfigs.filter(config => 
        config.prefix === filters.prefix
      );
    }
    if (filters?.entityType) {
      numberingConfigs = numberingConfigs.filter(config => 
        config.entityType === filters.entityType
      );
    }
    if (filters?.isActive !== undefined) {
      numberingConfigs = numberingConfigs.filter(config => 
        config.isActive === filters.isActive
      );
    }

    return numberingConfigs.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Obter configuração por ID
   */
  async getNumberingConfigById(id: number) {
    const config = await prisma.config.findUnique({ where: { id } });
    if (!config) return null;

    const data = JSON.parse(config.value);
    return {
      id: config.id,
      ...data
    };
  }

  /**
   * Obter configuração por nome ou prefixo
   */
  async getNumberingConfigByName(name: string) {
    const configs = await this.getNumberingConfigs({ name });
    return configs.length > 0 ? configs[0] : null;
  }

  async getNumberingConfigByPrefix(prefix: string) {
    const configs = await this.getNumberingConfigs({ prefix });
    return configs.length > 0 ? configs[0] : null;
  }

  /**
   * Atualizar configuração de numeração
   */
  async updateNumberingConfig(id: number, data: Partial<NumberingConfig>) {
    const existing = await prisma.config.findUnique({ where: { id } });
    if (!existing) throw new Error('Configuração de numeração não encontrada');

    const currentData = JSON.parse(existing.value);
    const updatedData = {
      ...currentData,
      ...data,
      updatedAt: new Date().toISOString()
    };

    const config = await prisma.config.update({
      where: { id },
      data: {
        value: JSON.stringify(updatedData)
      }
    });

    await logActivity({
      action: 'UPDATE_NUMBERING_CONFIG',
      entity: 'numbering_config',
      entityId: id.toString(),
      description: `Configuração de numeração atualizada: ${updatedData.name}`
    });

    return {
      id: config.id,
      ...updatedData
    };
  }

  /**
   * Deletar configuração de numeração
   */
  async deleteNumberingConfig(id: number) {
    const config = await prisma.config.findUnique({ where: { id } });
    if (!config) throw new Error('Configuração de numeração não encontrada');

    const data = JSON.parse(config.value);
    
    await prisma.config.delete({ where: { id } });

    await logActivity({
      action: 'DELETE_NUMBERING_CONFIG',
      entity: 'numbering_config',
      entityId: id.toString(),
      description: `Configuração de numeração deletada: ${data.name || 'N/A'}`
    });
  }

  /**
   * Gerar próximo número
   */
  async generateNextNumber(configId: number): Promise<string> {
    const config = await this.getNumberingConfigById(configId);
    if (!config) throw new Error('Configuração de numeração não encontrada');
    if (!config.isActive) throw new Error('Configuração de numeração está inativa');

    const nextNumber = config.currentNumber;
    const paddedNumber = nextNumber.toString().padStart(config.minDigits, '0');
    
    // Construir número completo
    let fullNumber = config.prefix + paddedNumber;
    if (config.suffix) {
      fullNumber += config.suffix;
    }

    // Atualizar currentNumber
    await this.updateNumberingConfig(configId, {
      currentNumber: nextNumber + config.increment
    });

    await logActivity({
      action: 'GENERATE_NUMBER',
      entity: 'numbering_config',
      entityId: configId.toString(),
      description: `Número gerado: ${fullNumber}`
    });

    return fullNumber;
  }

  /**
   * Gerar próximo número por nome da configuração
   */
  async generateNextNumberByName(configName: string): Promise<string> {
    const config = await this.getNumberingConfigByName(configName);
    if (!config) throw new Error(`Configuração '${configName}' não encontrada`);
    
    return this.generateNextNumber(config.id);
  }

  /**
   * Gerar próximo número por prefixo
   */
  async generateNextNumberByPrefix(prefix: string): Promise<string> {
    const config = await this.getNumberingConfigByPrefix(prefix);
    if (!config) throw new Error(`Configuração com prefixo '${prefix}' não encontrada`);
    
    return this.generateNextNumber(config.id);
  }

  /**
   * Resetar numeração
   */
  async resetNumbering(configId: number, newStartNumber?: number) {
    const config = await this.getNumberingConfigById(configId);
    if (!config) throw new Error('Configuração de numeração não encontrada');

    const resetNumber = newStartNumber ?? config.startNumber;
    
    await this.updateNumberingConfig(configId, {
      currentNumber: resetNumber
    });

    await logActivity({
      action: 'RESET_NUMBERING',
      entity: 'numbering_config',
      entityId: configId.toString(),
      description: `Numeração resetada para: ${resetNumber}`
    });
  }

  /**
   * Validar formato de número
   */
  async validateNumber(number: string, configId: number): Promise<boolean> {
    const config = await this.getNumberingConfigById(configId);
    if (!config) return false;

    if (!number.startsWith(config.prefix)) return false;
    
    // Verificar sufixo se existir
    if (config.suffix && !number.endsWith(config.suffix)) return false;
    
    // Extrair parte numérica
    let numericPart = number.substring(config.prefix.length);
    if (config.suffix) {
      numericPart = numericPart.substring(0, numericPart.length - config.suffix.length);
    }

    // Verificar se é um número válido
    const num = parseInt(numericPart);
    return !isNaN(num) && num >= 0;
  }

  /**
   * Obter próximo número sem incrementar
   */
  async previewNextNumber(configId: number): Promise<string> {
    const config = await this.getNumberingConfigById(configId);
    if (!config) throw new Error('Configuração de numeração não encontrada');

    const nextNumber = config.currentNumber;
    const paddedNumber = nextNumber.toString().padStart(config.minDigits, '0');
    
    let fullNumber = config.prefix + paddedNumber;
    if (config.suffix) {
      fullNumber += config.suffix;
    }

    return fullNumber;
  }

  /**
   * Estatísticas de numeração
   */
  async getNumberingStats() {
    const configs = await this.getNumberingConfigs();
    
    const totalConfigs = configs.length;
    const activeConfigs = configs.filter(c => c.isActive).length;
    const inactiveConfigs = totalConfigs - activeConfigs;

    // Estatísticas por tipo de entidade
    const entityTypeStats = configs.reduce((acc, config) => {
      const entityType = config.entityType || 'unknown';
      acc[entityType] = (acc[entityType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Configurações mais utilizadas (baseado no currentNumber)
    const mostUsedConfigs = configs
      .sort((a, b) => (b.currentNumber - b.startNumber) - (a.currentNumber - a.startNumber))
      .slice(0, 5)
      .map(config => ({
        name: config.name,
        prefix: config.prefix,
        numbersGenerated: config.currentNumber - config.startNumber,
        currentNumber: config.currentNumber
      }));

    return {
      totalConfigs,
      activeConfigs,
      inactiveConfigs,
      entityTypeStats: Object.entries(entityTypeStats).map(([entityType, count]) => ({
        entityType,
        count
      })),
      mostUsedConfigs
    };
  }

  /**
   * Criar configurações padrão
   */
  async createDefaultConfigs() {
    const defaultConfigs = [
      {
        name: 'Pedidos',
        prefix: 'ORD-',
        startNumber: 1,
        increment: 1,
        minDigits: 6,
        entityType: 'order',
        description: 'Numeração para pedidos'
      },
      {
        name: 'Etiquetas',
        prefix: 'LBL-',
        startNumber: 1,
        increment: 1,
        minDigits: 8,
        entityType: 'label',
        description: 'Numeração para etiquetas de envio'
      },
      {
        name: 'Faturas',
        prefix: 'INV-',
        startNumber: 1,
        increment: 1,
        minDigits: 6,
        entityType: 'invoice',
        description: 'Numeração para faturas'
      },
      {
        name: 'Declarações',
        prefix: 'DCL-',
        startNumber: 1,
        increment: 1,
        minDigits: 6,
        entityType: 'declaration',
        description: 'Numeração para declarações alfandegárias'
      }
    ];

    const createdConfigs: any[] = [];
    
    for (const configData of defaultConfigs) {
      const config = await this.createNumberingConfig({
        ...configData,
        currentNumber: configData.startNumber,
        isActive: true
      });
      createdConfigs.push(config as any);
    }

    return createdConfigs;
  }
}

export const numberingService = new NumberingService();

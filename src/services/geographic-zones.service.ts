import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface GeographicZone {
  id: number;
  name: string;
  description?: string;
  countries: string[];
  states?: string[];
  cities?: string[];
  postalCodes?: string[];
  shippingMethods: string[];
  deliveryTimeMin: number; // dias mínimos
  deliveryTimeMax: number; // dias máximos
  isActive: boolean;
  priority: number; // ordem de prioridade para matching
}

export interface ZoneMatchResult {
  zone: GeographicZone | null;
  matchType: 'country' | 'state' | 'city' | 'postal' | 'none';
  confidence: number; // 0-100
}

export class GeographicZonesService {
  /**
   * Criar nova zona geográfica
   */
  async createZone(data: {
    name: string;
    description?: string;
    countries: string[];
    states?: string[];
    cities?: string[];
    postalCodes?: string[];
    shippingMethods: string[];
    deliveryTimeMin: number;
    deliveryTimeMax: number;
    priority?: number;
  }): Promise<GeographicZone> {
    // Verificar se já existe zona com mesmo nome
    const existingZone = await prisma.config.findFirst({
      where: {
        key: { startsWith: 'geographic_zone_' },
        value: { contains: data.name }
      }
    });

    if (existingZone) {
      throw new Error('Já existe uma zona com este nome');
    }

    const zoneId = Date.now(); // ID único baseado em timestamp
    const zone: GeographicZone = {
      id: zoneId,
      name: data.name,
      description: data.description,
      countries: data.countries,
      states: data.states || [],
      cities: data.cities || [],
      postalCodes: data.postalCodes || [],
      shippingMethods: data.shippingMethods,
      deliveryTimeMin: data.deliveryTimeMin,
      deliveryTimeMax: data.deliveryTimeMax,
      isActive: true,
      priority: data.priority || 1
    };

    await prisma.config.create({
      data: {
        key: `geographic_zone_${zoneId}`,
        value: JSON.stringify(zone),
        description: `Zona geográfica: ${data.name}`,
        category: 'geographic'
      }
    });

    await logActivity({
      action: 'CREATE_GEOGRAPHIC_ZONE',
      entity: 'zone',
      entityId: zoneId.toString(),
      description: `Zona geográfica criada: ${data.name}`
    });

    return zone;
  }

  /**
   * Listar todas as zonas geográficas
   */
  async getAllZones(): Promise<GeographicZone[]> {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'geographic_zone_' },
        category: 'geographic'
      },
      orderBy: { createdAt: 'desc' }
    });

    return configs.map(config => JSON.parse(config.value) as GeographicZone)
      .sort((a, b) => a.priority - b.priority);
  }

  /**
   * Obter zona por ID
   */
  async getZoneById(id: number): Promise<GeographicZone | null> {
    const config = await prisma.config.findUnique({
      where: { key: `geographic_zone_${id}` }
    });

    if (!config) {
      return null;
    }

    return JSON.parse(config.value) as GeographicZone;
  }

  /**
   * Atualizar zona geográfica
   */
  async updateZone(id: number, data: Partial<Omit<GeographicZone, 'id'>>): Promise<GeographicZone> {
    const existingZone = await this.getZoneById(id);
    if (!existingZone) {
      throw new Error('Zona não encontrada');
    }

    const updatedZone: GeographicZone = {
      ...existingZone,
      ...data,
      id // Manter ID original
    };

    await prisma.config.update({
      where: { key: `geographic_zone_${id}` },
      data: {
        value: JSON.stringify(updatedZone),
        description: `Zona geográfica: ${updatedZone.name}`
      }
    });

    await logActivity({
      action: 'UPDATE_GEOGRAPHIC_ZONE',
      entity: 'zone',
      entityId: id.toString(),
      description: `Zona geográfica atualizada: ${updatedZone.name}`
    });

    return updatedZone;
  }

  /**
   * Deletar zona geográfica
   */
  async deleteZone(id: number): Promise<void> {
    const zone = await this.getZoneById(id);
    if (!zone) {
      throw new Error('Zona não encontrada');
    }

    await prisma.config.delete({
      where: { key: `geographic_zone_${id}` }
    });

    await logActivity({
      action: 'DELETE_GEOGRAPHIC_ZONE',
      entity: 'zone',
      entityId: id.toString(),
      description: `Zona geográfica deletada: ${zone.name}`
    });
  }

  /**
   * Encontrar zona para um endereço específico
   */
  async findZoneForAddress(address: {
    country: string;
    state?: string;
    city?: string;
    postalCode?: string;
  }): Promise<ZoneMatchResult> {
    const zones = await this.getAllZones();
    const activeZones = zones.filter(zone => zone.isActive);

    let bestMatch: ZoneMatchResult = {
      zone: null,
      matchType: 'none',
      confidence: 0
    };

    for (const zone of activeZones) {
      const match = this.matchAddressToZone(address, zone);
      
      // Priorizar matches mais específicos e com maior confiança
      if (match.confidence > bestMatch.confidence || 
          (match.confidence === bestMatch.confidence && this.getMatchTypeScore(match.matchType) > this.getMatchTypeScore(bestMatch.matchType))) {
        bestMatch = match;
      }
    }

    return bestMatch;
  }

  /**
   * Verificar se endereço corresponde a uma zona
   */
  private matchAddressToZone(address: {
    country: string;
    state?: string;
    city?: string;
    postalCode?: string;
  }, zone: GeographicZone): ZoneMatchResult {
    let matchType: 'country' | 'state' | 'city' | 'postal' | 'none' = 'none';
    let confidence = 0;

    // Verificar código postal (mais específico)
    if (address.postalCode && zone.postalCodes && zone.postalCodes.length > 0) {
      const postalMatch = zone.postalCodes.some(pattern => 
        this.matchPostalCode(address.postalCode!, pattern)
      );
      if (postalMatch) {
        matchType = 'postal';
        confidence = 95;
      }
    }

    // Verificar cidade
    if (confidence === 0 && address.city && zone.cities && zone.cities.length > 0) {
      const cityMatch = zone.cities.some(city => 
        city.toLowerCase() === address.city!.toLowerCase()
      );
      if (cityMatch) {
        matchType = 'city';
        confidence = 80;
      }
    }

    // Verificar estado
    if (confidence === 0 && address.state && zone.states && zone.states.length > 0) {
      const stateMatch = zone.states.some(state => 
        state.toLowerCase() === address.state!.toLowerCase()
      );
      if (stateMatch) {
        matchType = 'state';
        confidence = 60;
      }
    }

    // Verificar país
    if (confidence === 0 && zone.countries.length > 0) {
      const countryMatch = zone.countries.some(country => 
        country.toLowerCase() === address.country.toLowerCase()
      );
      if (countryMatch) {
        matchType = 'country';
        confidence = 40;
      }
    }

    return {
      zone: confidence > 0 ? zone : null,
      matchType,
      confidence
    };
  }

  /**
   * Verificar se código postal corresponde ao padrão
   */
  private matchPostalCode(postalCode: string, pattern: string): boolean {
    // Suporte a wildcards simples (* e ?)
    const regexPattern = pattern
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.')
      .replace(/[-\s]/g, ''); // Remover hífens e espaços

    const cleanPostalCode = postalCode.replace(/[-\s]/g, '');
    const regex = new RegExp(`^${regexPattern}$`, 'i');
    
    return regex.test(cleanPostalCode);
  }

  /**
   * Obter pontuação do tipo de match (para priorização)
   */
  private getMatchTypeScore(matchType: string): number {
    const scores = {
      'postal': 4,
      'city': 3,
      'state': 2,
      'country': 1,
      'none': 0
    };
    return scores[matchType as keyof typeof scores] || 0;
  }

  /**
   * Obter estatísticas de uso das zonas
   */
  async getZoneStatistics(filters?: {
    startDate?: Date;
    endDate?: Date;
  }): Promise<{
    totalOrders: number;
    zoneUsage: Array<{
      zoneId: number;
      zoneName: string;
      orderCount: number;
      percentage: number;
      averageDeliveryTime?: number;
    }>;
    unmatchedOrders: number;
  }> {
    const where: any = {};
    
    if (filters?.startDate || filters?.endDate) {
      where.dateCreated = {
        ...(filters.startDate && { gte: filters.startDate }),
        ...(filters.endDate && { lte: filters.endDate }),
      };
    }

    const orders = await prisma.order.findMany({
      where,
      select: {
        id: true,
        shippingCountry: true,
        shippingState: true,
        shippingCity: true,
        shippingPostcode: true,
        dateCreated: true,
        deliveryDate: true
      }
    });

    const zones = await this.getAllZones();
    const zoneStats: Record<number, { count: number; deliveryTimes: number[] }> = {};
    let unmatchedCount = 0;

    // Inicializar estatísticas das zonas
    zones.forEach(zone => {
      zoneStats[zone.id] = { count: 0, deliveryTimes: [] };
    });

    // Processar cada pedido
    for (const order of orders) {
      if (!order.shippingCountry) {
        unmatchedCount++;
        continue;
      }

      const match = await this.findZoneForAddress({
        country: order.shippingCountry,
        state: order.shippingState || undefined,
        city: order.shippingCity || undefined,
        postalCode: order.shippingPostcode || undefined
      });

      if (match.zone) {
        zoneStats[match.zone.id].count++;
        
        // Calcular tempo de entrega se disponível
        if (order.deliveryDate) {
          const deliveryTime = Math.ceil(
            (order.deliveryDate.getTime() - order.dateCreated.getTime()) / (1000 * 60 * 60 * 24)
          );
          zoneStats[match.zone.id].deliveryTimes.push(deliveryTime);
        }
      } else {
        unmatchedCount++;
      }
    }

    const totalOrders = orders.length;
    const zoneUsage = zones.map(zone => {
      const stats = zoneStats[zone.id];
      const averageDeliveryTime = stats.deliveryTimes.length > 0
        ? stats.deliveryTimes.reduce((sum, time) => sum + time, 0) / stats.deliveryTimes.length
        : undefined;

      return {
        zoneId: zone.id,
        zoneName: zone.name,
        orderCount: stats.count,
        percentage: totalOrders > 0 ? (stats.count / totalOrders) * 100 : 0,
        averageDeliveryTime
      };
    }).sort((a, b) => b.orderCount - a.orderCount);

    return {
      totalOrders,
      zoneUsage,
      unmatchedOrders: unmatchedCount
    };
  }

  /**
   * Criar zonas padrão do sistema
   */
  async createDefaultZones(): Promise<GeographicZone[]> {
    const defaultZones = [
      {
        name: 'Brasil - Sudeste',
        description: 'Região Sudeste do Brasil - entrega rápida',
        countries: ['BR'],
        states: ['SP', 'RJ', 'MG', 'ES'],
        shippingMethods: ['correios_sedex', 'correios_pac'],
        deliveryTimeMin: 2,
        deliveryTimeMax: 7,
        priority: 1
      },
      {
        name: 'Brasil - Sul',
        description: 'Região Sul do Brasil',
        countries: ['BR'],
        states: ['RS', 'SC', 'PR'],
        shippingMethods: ['correios_sedex', 'correios_pac'],
        deliveryTimeMin: 3,
        deliveryTimeMax: 10,
        priority: 2
      },
      {
        name: 'Brasil - Nordeste',
        description: 'Região Nordeste do Brasil',
        countries: ['BR'],
        states: ['BA', 'PE', 'CE', 'MA', 'PB', 'RN', 'AL', 'SE', 'PI'],
        shippingMethods: ['correios_sedex', 'correios_pac'],
        deliveryTimeMin: 5,
        deliveryTimeMax: 15,
        priority: 3
      },
      {
        name: 'Brasil - Norte e Centro-Oeste',
        description: 'Regiões Norte e Centro-Oeste do Brasil',
        countries: ['BR'],
        states: ['AM', 'PA', 'AC', 'RO', 'RR', 'AP', 'TO', 'MT', 'MS', 'GO', 'DF'],
        shippingMethods: ['correios_sedex', 'correios_pac'],
        deliveryTimeMin: 7,
        deliveryTimeMax: 20,
        priority: 4
      },
      {
        name: 'Estados Unidos',
        description: 'Estados Unidos - todas as regiões',
        countries: ['US'],
        shippingMethods: ['ups_ground', 'ups_express', 'usps_priority'],
        deliveryTimeMin: 3,
        deliveryTimeMax: 10,
        priority: 5
      },
      {
        name: 'Internacional - Outros',
        description: 'Demais países internacionais',
        countries: ['*'], // Wildcard para todos os outros países
        shippingMethods: ['ups_international', 'correios_internacional'],
        deliveryTimeMin: 10,
        deliveryTimeMax: 30,
        priority: 10
      }
    ];

    const createdZones: GeographicZone[] = [];

    for (const zoneData of defaultZones) {
      try {
        const zone = await this.createZone(zoneData);
        createdZones.push(zone);
      } catch (error) {
        // Zona já existe, pular
        console.log(`Zona ${zoneData.name} já existe, pulando...`);
      }
    }

    return createdZones;
  }
}

export const geographicZonesService = new GeographicZonesService();

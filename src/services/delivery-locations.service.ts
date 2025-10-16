import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface DeliveryLocationData {
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string;
  email?: string;
  contactName?: string;
  workingHours?: any;
  latitude?: number;
  longitude?: number;
  isActive?: boolean;
  maxDeliveryRadius?: number; // em km
  deliveryFee?: number;
  minOrderValue?: number;
  maxOrderValue?: number;
  supportedServices?: string[];
  notes?: string;
}

export interface DeliveryTimeConfig {
  locationId?: number;
  country?: string;
  state?: string;
  city?: string;
  serviceType: string; // standard, express, overnight, etc.
  minDays: number;
  maxDays: number;
  cutoffTime?: string; // horário limite para envio no mesmo dia
  workingDays?: string[]; // dias úteis
  isActive?: boolean;
}

export class DeliveryLocationsService {
  /**
   * Criar localização de entrega
   */
  async createDeliveryLocation(data: DeliveryLocationData) {
    const locationId = `delivery_location_${Date.now()}`;
    
    const location = await prisma.config.create({
      data: {
        key: locationId,
        value: JSON.stringify({
          type: 'delivery_location',
          ...data,
          isActive: data.isActive ?? true,
          createdAt: new Date().toISOString()
        })
      }
    });

    await logActivity({
      action: 'CREATE_DELIVERY_LOCATION',
      entity: 'delivery_location',
      entityId: location.id.toString(),
      description: `Localização de entrega criada: ${data.name}`
    });

    return {
      id: location.id,
      ...data,
      isActive: data.isActive ?? true
    };
  }

  /**
   * Listar localizações de entrega
   */
  async getDeliveryLocations(filters?: {
    isActive?: boolean;
    country?: string;
    state?: string;
    city?: string;
    serviceType?: string;
  }) {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'delivery_location_' }
      }
    });

    let locations = configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(location => location.type === 'delivery_location');

    // Aplicar filtros
    if (filters?.isActive !== undefined) {
      locations = locations.filter(loc => loc.isActive === filters.isActive);
    }
    if (filters?.country) {
      locations = locations.filter(loc => loc.country === filters.country);
    }
    if (filters?.state) {
      locations = locations.filter(loc => loc.state === filters.state);
    }
    if (filters?.city) {
      locations = locations.filter(loc => loc.city?.includes(filters.city!));
    }
    if (filters?.serviceType) {
      locations = locations.filter(loc => 
        loc.supportedServices?.includes(filters.serviceType)
      );
    }

    return locations.sort((a, b) => a.name?.localeCompare(b.name) || 0);
  }

  /**
   * Obter localização por ID
   */
  async getDeliveryLocationById(id: number) {
    const config = await prisma.config.findUnique({
      where: { id }
    });

    if (!config) return null;

    const data = JSON.parse(config.value);
    if (data.type !== 'delivery_location') return null;

    return {
      id: config.id,
      ...data
    };
  }

  /**
   * Atualizar localização de entrega
   */
  async updateDeliveryLocation(id: number, data: Partial<DeliveryLocationData>) {
    const existing = await prisma.config.findUnique({ where: { id } });
    if (!existing) throw new Error('Localização não encontrada');

    const currentData = JSON.parse(existing.value);
    const updatedData = {
      ...currentData,
      ...data,
      updatedAt: new Date().toISOString()
    };

    const location = await prisma.config.update({
      where: { id },
      data: {
        value: JSON.stringify(updatedData)
      }
    });

    await logActivity({
      action: 'UPDATE_DELIVERY_LOCATION',
      entity: 'delivery_location',
      entityId: id.toString(),
      description: `Localização de entrega atualizada: ${data.name || 'N/A'}`
    });

    return {
      id: location.id,
      ...updatedData
    };
  }

  /**
   * Deletar localização de entrega
   */
  async deleteDeliveryLocation(id: number) {
    const config = await prisma.config.findUnique({ where: { id } });
    if (!config) throw new Error('Localização de entrega não encontrada');

    const data = JSON.parse(config.value);
    
    await prisma.config.delete({ where: { id } });

    await logActivity({
      action: 'DELETE_DELIVERY_LOCATION',
      entity: 'delivery_location',
      entityId: id.toString(),
      description: `Localização de entrega deletada: ${data.name || 'N/A'}`
    });
  }

  /**
   * Criar configuração de prazo de entrega
   */
  async createDeliveryTimeConfig(data: DeliveryTimeConfig) {
    const configId = `delivery_time_config_${Date.now()}`;
    
    const config = await prisma.config.create({
      data: {
        key: configId,
        value: JSON.stringify({
          type: 'delivery_time_config',
          ...data,
          isActive: data.isActive ?? true,
          createdAt: new Date().toISOString()
        })
      }
    });

    await logActivity({
      action: 'CREATE_DELIVERY_TIME_CONFIG',
      entity: 'delivery_time_config',
      entityId: config.id.toString(),
      description: `Configuração de prazo criada: ${data.serviceType} - ${data.minDays}-${data.maxDays} dias`
    });

    return {
      id: config.id,
      ...data,
      isActive: data.isActive ?? true
    };
  }

  /**
   * Listar configurações de prazo
   */
  async getDeliveryTimeConfigs(filters?: {
    locationId?: number;
    country?: string;
    state?: string;
    serviceType?: string;
    isActive?: boolean;
  }) {
    const configs = await prisma.config.findMany({
      where: {
        key: { startsWith: 'delivery_time_config_' }
      }
    });

    let timeConfigs = configs.map(config => {
      const data = JSON.parse(config.value);
      return {
        id: config.id,
        ...data
      };
    }).filter(config => config.type === 'delivery_time_config');

    // Aplicar filtros
    if (filters?.locationId) {
      timeConfigs = timeConfigs.filter(config => config.locationId === filters.locationId);
    }
    if (filters?.country) {
      timeConfigs = timeConfigs.filter(config => config.country === filters.country);
    }
    if (filters?.state) {
      timeConfigs = timeConfigs.filter(config => config.state === filters.state);
    }
    if (filters?.serviceType) {
      timeConfigs = timeConfigs.filter(config => config.serviceType === filters.serviceType);
    }
    if (filters?.isActive !== undefined) {
      timeConfigs = timeConfigs.filter(config => config.isActive === filters.isActive);
    }

    return timeConfigs.sort((a, b) => {
      return (a.country || '').localeCompare(b.country || '') ||
             (a.state || '').localeCompare(b.state || '') ||
             (a.serviceType || '').localeCompare(b.serviceType || '');
    });
  }

  /**
   * Atualizar configuração de prazo
   */
  async updateDeliveryTimeConfig(id: number, data: Partial<DeliveryTimeConfig>) {
    const existing = await prisma.config.findUnique({ where: { id } });
    if (!existing) throw new Error('Configuração não encontrada');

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
      action: 'UPDATE_DELIVERY_TIME_CONFIG',
      entity: 'delivery_time_config',
      entityId: id.toString(),
      description: `Configuração de prazo atualizada: ${updatedData.serviceType || 'N/A'}`
    });

    return {
      id: config.id,
      ...updatedData
    };
  }

  /**
   * Deletar configuração de prazo
   */
  async deleteDeliveryTimeConfig(id: number) {
    const config = await prisma.config.findUnique({ where: { id } });
    if (!config) throw new Error('Configuração de prazo não encontrada');

    const data = JSON.parse(config.value);
    
    await prisma.config.delete({ where: { id } });

    await logActivity({
      action: 'DELETE_DELIVERY_TIME_CONFIG',
      entity: 'delivery_time_config',
      entityId: id.toString(),
      description: `Configuração de prazo deletada: ${data.serviceType || 'N/A'}`
    });
  }

  /**
   * Calcular prazo de entrega para um endereço
   */
  async calculateDeliveryTime(address: {
    country: string;
    state?: string;
    city?: string;
    zip?: string;
  }, serviceType: string = 'standard') {
    // Buscar configuração mais específica primeiro
    const allConfigs = await this.getDeliveryTimeConfigs({
      isActive: true,
      serviceType
    });

    // Filtrar e ordenar por especificidade
    const configs = allConfigs.filter(config => {
      // Configuração específica para cidade
      if (config.country === address.country && 
          config.state === address.state && 
          config.city === address.city) {
        return true;
      }
      // Configuração para estado
      if (config.country === address.country && 
          config.state === address.state && 
          !config.city) {
        return true;
      }
      // Configuração para país
      if (config.country === address.country && 
          !config.state && 
          !config.city) {
        return true;
      }
      return false;
    }).sort((a, b) => {
      // Priorizar configurações mais específicas
      const aScore = (a.city ? 4 : 0) + (a.state ? 2 : 0) + (a.country ? 1 : 0);
      const bScore = (b.city ? 4 : 0) + (b.state ? 2 : 0) + (b.country ? 1 : 0);
      return bScore - aScore;
    });

    if (configs.length === 0) {
      // Configuração padrão
      return {
        minDays: 5,
        maxDays: 10,
        serviceType: 'standard',
        estimatedDelivery: this.addBusinessDays(new Date(), 7)
      };
    }

    const config = configs[0];
    const estimatedDays = Math.ceil((config.minDays + config.maxDays) / 2);
    
    return {
      minDays: config.minDays,
      maxDays: config.maxDays,
      serviceType: config.serviceType,
      estimatedDelivery: this.addBusinessDays(new Date(), estimatedDays),
      cutoffTime: config.cutoffTime,
      workingDays: config.workingDays
    };
  }

  /**
   * Encontrar localizações próximas a um endereço
   */
  async findNearbyLocations(latitude: number, longitude: number, radiusKm: number = 50) {
    const allLocations = await this.getDeliveryLocations({ isActive: true });
    const locations = allLocations.filter(loc => 
      loc.latitude !== null && 
      loc.longitude !== null
    );

    const nearbyLocations = locations.filter(location => {
      if (!location.latitude || !location.longitude) return false;

      const distance = this.calculateDistance(
        latitude,
        longitude,
        parseFloat(location.latitude.toString()),
        parseFloat(location.longitude.toString())
      );

      const maxRadius = location.maxDeliveryRadius || radiusKm;
      return distance <= maxRadius;
    }).map(location => ({
      ...location,
      distance: this.calculateDistance(
        latitude,
        longitude,
        parseFloat(location.latitude!.toString()),
        parseFloat(location.longitude!.toString())
      )
    })).sort((a, b) => a.distance - b.distance);

    return nearbyLocations;
  }

  /**
   * Estatísticas das localizações de entrega
   */
  async getDeliveryLocationStats() {
    const [allLocations, allConfigs] = await Promise.all([
      this.getDeliveryLocations(),
      this.getDeliveryTimeConfigs()
    ]);

    const activeLocations = allLocations.filter(loc => loc.isActive);
    const totalLocations = allLocations.length;
    
    // Agrupar por país
    const locationsByCountry = allLocations.reduce((acc, loc) => {
      const country = loc.country || 'Unknown';
      acc[country] = (acc[country] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Agrupar por estado
    const locationsByState = allLocations.reduce((acc, loc) => {
      const state = loc.state || 'Unknown';
      acc[state] = (acc[state] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Agrupar configurações por tipo de serviço
    const configsByService = allConfigs.reduce((acc, config) => {
      const serviceType = config.serviceType || 'Unknown';
      acc[serviceType] = (acc[serviceType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalLocations,
      activeLocations: activeLocations.length,
      inactiveLocations: totalLocations - activeLocations.length,
      locationsByCountry: Object.entries(locationsByCountry).map(([country, count]) => ({
        country,
        count
      })),
      locationsByState: Object.entries(locationsByState).map(([state, count]) => ({
        state,
        count
      })),
      totalConfigs: allConfigs.length,
      configsByService: Object.entries(configsByService).map(([serviceType, count]) => ({
        serviceType,
        count
      }))
    };
  }

  /**
   * Calcular distância entre dois pontos (fórmula de Haversine)
   */
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Raio da Terra em km
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI/180);
  }

  /**
   * Adicionar dias úteis a uma data
   */
  private addBusinessDays(date: Date, days: number): Date {
    const result = new Date(date);
    let addedDays = 0;

    while (addedDays < days) {
      result.setDate(result.getDate() + 1);
      // Pular fins de semana (0 = domingo, 6 = sábado)
      if (result.getDay() !== 0 && result.getDay() !== 6) {
        addedDays++;
      }
    }

    return result;
  }
}

export const deliveryLocationsService = new DeliveryLocationsService();

import axios from 'axios';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface UPSShippingData {
  orderId?: number;
  fromAddress: {
    name: string;
    company?: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone?: string;
  };
  toAddress: {
    name: string;
    company?: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone?: string;
  };
  package: {
    weight: number;
    length?: number;
    width?: number;
    height?: number;
    value?: number;
    description?: string;
  };
  serviceType?: string;
  insuranceValue?: number;
  signatureRequired?: boolean;
  saturdayDelivery?: boolean;
}

export interface TrackingInfo {
  trackingNumber: string;
  status: string;
  estimatedDelivery?: Date;
  events: Array<{
    date: Date;
    status: string;
    location?: string;
    description?: string;
  }>;
}

export class UPSStampsService {
  private baseUrl: string;
  private apiKey: string;
  private username: string;
  private password: string;

  constructor() {
    this.baseUrl = process.env.STAMPS_API_URL || 'https://swsim.testing.stamps.com/swsim/swsimv111.asmx';
    this.apiKey = process.env.STAMPS_API_KEY || '';
    this.username = process.env.STAMPS_USERNAME || '';
    this.password = process.env.STAMPS_PASSWORD || '';
  }

  /**
   * Autenticar com Stamps.com
   */
  private async authenticate(): Promise<string> {
    try {
      const response = await axios.post(`${this.baseUrl}/AuthenticateUser`, {
        Credentials: {
          IntegrationID: this.apiKey,
          Username: this.username,
          Password: this.password
        }
      }, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/AuthenticateUser'
        }
      });

      return response.data.Authenticator;
    } catch (error: any) {
      throw new Error(`Erro na autenticação Stamps.com: ${error.message}`);
    }
  }

  /**
   * Obter taxas de envio UPS
   */
  async getRates(shippingData: UPSShippingData): Promise<any[]> {
    try {
      const authenticator = await this.authenticate();

      const rateRequest = {
        Authenticator: authenticator,
        Rate: {
          From: {
            FullName: shippingData.fromAddress.name,
            Company: shippingData.fromAddress.company,
            Address1: shippingData.fromAddress.address1,
            Address2: shippingData.fromAddress.address2,
            City: shippingData.fromAddress.city,
            State: shippingData.fromAddress.state,
            ZIPCode: shippingData.fromAddress.zip,
            Country: shippingData.fromAddress.country,
            PhoneNumber: shippingData.fromAddress.phone
          },
          To: {
            FullName: shippingData.toAddress.name,
            Company: shippingData.toAddress.company,
            Address1: shippingData.toAddress.address1,
            Address2: shippingData.toAddress.address2,
            City: shippingData.toAddress.city,
            State: shippingData.toAddress.state,
            ZIPCode: shippingData.toAddress.zip,
            Country: shippingData.toAddress.country,
            PhoneNumber: shippingData.toAddress.phone
          },
          WeightLb: shippingData.package.weight,
          PackageType: 'Package',
          ServiceType: shippingData.serviceType || 'UPS-Ground',
          InsuredValue: shippingData.insuranceValue || 0,
          RequireAllowMixedIDDCountryType: false
        }
      };

      const response = await axios.post(`${this.baseUrl}/GetRates`, rateRequest, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/GetRates'
        }
      });

      return response.data.Rates || [];
    } catch (error: any) {
      throw new Error(`Erro ao obter taxas UPS: ${error.message}`);
    }
  }

  /**
   * Criar etiqueta de envio UPS
   */
  async createShippingLabel(shippingData: UPSShippingData, userId?: number): Promise<any> {
    try {
      const authenticator = await this.authenticate();

      const labelRequest = {
        Authenticator: authenticator,
        IntegratorTxID: `BG_${Date.now()}`,
        TrackingNumber: '',
        Rate: {
          From: {
            FullName: shippingData.fromAddress.name,
            Company: shippingData.fromAddress.company,
            Address1: shippingData.fromAddress.address1,
            Address2: shippingData.fromAddress.address2,
            City: shippingData.fromAddress.city,
            State: shippingData.fromAddress.state,
            ZIPCode: shippingData.fromAddress.zip,
            Country: shippingData.fromAddress.country,
            PhoneNumber: shippingData.fromAddress.phone
          },
          To: {
            FullName: shippingData.toAddress.name,
            Company: shippingData.toAddress.company,
            Address1: shippingData.toAddress.address1,
            Address2: shippingData.toAddress.address2,
            City: shippingData.toAddress.city,
            State: shippingData.toAddress.state,
            ZIPCode: shippingData.toAddress.zip,
            Country: shippingData.toAddress.country,
            PhoneNumber: shippingData.toAddress.phone
          },
          WeightLb: shippingData.package.weight,
          PackageType: 'Package',
          ServiceType: shippingData.serviceType || 'UPS-Ground',
          InsuredValue: shippingData.insuranceValue || 0,
          RequireAllowMixedIDDCountryType: false
        },
        ImageType: 'Pdf',
        LabelSize: 'Default'
      };

      const response = await axios.post(`${this.baseUrl}/CreateIndicium`, labelRequest, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/CreateIndicium'
        }
      });

      const labelData = response.data;

      // Salvar etiqueta no banco
      const shippingLabel = await prisma.packageLabel.create({
        data: {
          orderId: shippingData.orderId!,
          trackingCode: labelData.TrackingNumber,
          fileName: `ups_label_${labelData.TrackingNumber}.pdf`,
          filePath: labelData.URL || '',
          fileSize: 0,
          status: 'generated'
        }
      });

      await logActivity({
        userId,
        action: 'CREATE_SHIPPING_LABEL',
        entity: 'shipping_label',
        entityId: shippingLabel.id.toString(),
        description: `Etiqueta UPS criada: ${labelData.TrackingNumber}`
      });

      return {
        id: shippingLabel.id,
        trackingNumber: labelData.TrackingNumber,
        labelUrl: labelData.URL,
        cost: labelData.Rate?.Amount,
        estimatedDelivery: labelData.DeliveryDate
      };
    } catch (error: any) {
      throw new Error(`Erro ao criar etiqueta UPS: ${error.message}`);
    }
  }

  /**
   * Rastrear pacote UPS
   */
  async trackPackage(trackingNumber: string): Promise<TrackingInfo> {
    try {
      const authenticator = await this.authenticate();

      const trackRequest = {
        Authenticator: authenticator,
        TrackingNumber: trackingNumber
      };

      const response = await axios.post(`${this.baseUrl}/TrackShipment`, trackRequest, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/TrackShipment'
        }
      });

      const trackData = response.data;

      return {
        trackingNumber,
        status: trackData.Status || 'unknown',
        estimatedDelivery: trackData.EstimatedDeliveryDate ? new Date(trackData.EstimatedDeliveryDate) : undefined,
        events: (trackData.Events || []).map((event: any) => ({
          date: new Date(event.Date),
          status: event.Status,
          location: event.Location,
          description: event.Description
        }))
      };
    } catch (error: any) {
      throw new Error(`Erro ao rastrear pacote: ${error.message}`);
    }
  }

  /**
   * Cancelar etiqueta UPS
   */
  async cancelLabel(trackingNumber: string, userId?: number): Promise<boolean> {
    try {
      const authenticator = await this.authenticate();

      const cancelRequest = {
        Authenticator: authenticator,
        TrackingNumber: trackingNumber
      };

      await axios.post(`${this.baseUrl}/CancelIndicium`, cancelRequest, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/CancelIndicium'
        }
      });

      // Atualizar status no banco
      await prisma.packageLabel.updateMany({
        where: { trackingCode: trackingNumber },
        data: { status: 'cancelled' }
      });

      await logActivity({
        userId,
        action: 'CANCEL_SHIPPING_LABEL',
        entity: 'shipping_label',
        entityId: trackingNumber,
        description: `Etiqueta UPS cancelada: ${trackingNumber}`
      });

      return true;
    } catch (error: any) {
      throw new Error(`Erro ao cancelar etiqueta: ${error.message}`);
    }
  }

  /**
   * Validar endereço
   */
  async validateAddress(address: {
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  }): Promise<any> {
    try {
      const authenticator = await this.authenticate();

      const validateRequest = {
        Authenticator: authenticator,
        Address: {
          Address1: address.address1,
          Address2: address.address2,
          City: address.city,
          State: address.state,
          ZIPCode: address.zip,
          Country: address.country
        }
      };

      const response = await axios.post(`${this.baseUrl}/CleanseAddress`, validateRequest, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/CleanseAddress'
        }
      });

      return response.data;
    } catch (error: any) {
      throw new Error(`Erro ao validar endereço: ${error.message}`);
    }
  }

  /**
   * Obter serviços disponíveis
   */
  async getAvailableServices(): Promise<any[]> {
    try {
      const authenticator = await this.authenticate();

      const response = await axios.post(`${this.baseUrl}/GetCarriers`, {
        Authenticator: authenticator
      }, {
        headers: {
          'Content-Type': 'application/json',
          'SOAPAction': 'http://stamps.com/xml/namespace/2021/01/swsim/swsimv111/GetCarriers'
        }
      });

      return response.data.Carriers?.filter((carrier: any) => 
        carrier.Name?.includes('UPS')
      ) || [];
    } catch (error: any) {
      throw new Error(`Erro ao obter serviços: ${error.message}`);
    }
  }

  /**
   * Criar etiqueta a partir de pedido
   */
  async createLabelFromOrder(orderId: number, serviceType?: string, userId?: number): Promise<any> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        store: true
      }
    });

    if (!order) {
      throw new Error('Pedido não encontrado');
    }

    // Calcular peso total
    const totalWeight = order.items.reduce((sum, item) => {
      const weight = parseFloat(item.weight?.toString() || '0.1');
      return sum + (weight * item.quantity);
    }, 0);

    // Calcular valor total para seguro
    const totalValue = parseFloat(order.total.toString());

    const shippingData: UPSShippingData = {
      orderId: order.id,
      fromAddress: {
        name: 'Braziliana Shop',
        company: 'Braziliana Global',
        address1: 'Endereço da loja',
        city: 'São Paulo',
        state: 'SP',
        zip: '01000-000',
        country: 'BR'
      },
      toAddress: {
        name: `${order.shippingFirstName || order.billingFirstName || ''} ${order.shippingLastName || order.billingLastName || ''}`.trim(),
        address1: order.shippingAddress1 || order.billingAddress1 || '',
        address2: order.shippingAddress2 || order.billingAddress2 || undefined,
        city: order.shippingCity || order.billingCity || '',
        state: order.shippingState || order.billingState || '',
        zip: order.shippingPostcode || order.billingPostcode || '',
        country: order.shippingCountry || order.billingCountry || '',
        phone: order.customerPhone || undefined
      },
      package: {
        weight: totalWeight,
        value: totalValue,
        description: `Pedido ${order.orderNumber || order.id}`
      },
      serviceType: serviceType || 'UPS-Ground',
      insuranceValue: totalValue > 100 ? totalValue : undefined
    };

    return this.createShippingLabel(shippingData, userId);
  }
}

export const upsStampsService = new UPSStampsService();

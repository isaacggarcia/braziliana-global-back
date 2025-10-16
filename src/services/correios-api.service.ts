import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { prisma } from '../config/database';

interface CorreiosConfig {
  numeroCartaoPostagem: string;
  username: string;
  password: string;
  testMode: boolean;
}

interface TokenResponse {
  token: string;
  msgs?: string[];
}

interface PackageData {
  packageRequestList: Array<{
    trackingCode?: string;
    recipient: {
      name: string;
      document: string;
      documentType: string;
      address: {
        street: string;
        number: string;
        complement?: string;
      };
      city: string;
      state: string;
      zipCode: string;
      email: string;
      phone: string;
    };
    sender: {
      name: string;
      address: {
        street: string;
        number: string;
        complement?: string;
      };
      city: string;
      state: string;
      zipCode: string;
      country: string;
    };
    packageInfo: {
      weight: number;
      dimensions: {
        width: number;
        height: number;
        length: number;
      };
      declarationValue: number;
      currency: string;
      distributionModality: string;
      taxPaymentMethod: string;
      nonNationalizationInstruction: string;
      packageRfidCode?: string;
      freightPaidValue: number;
      insurancePaidValue: number;
    };
    items: Array<{
      hsCode: string;
      description: string;
      quantity: number;
      value: number;
      weight: number;
    }>;
  }>;
}

interface UnitData {
  dispatchNumber: number;
  originCountry: string;
  originOperatorName: string;
  destinationOperatorName: string;
  postalCategoryCode: string;
  serviceSubclassCode: string;
  unitList: Array<{
    sequence: number;
    unitType: string;
    trackingNumbers: string[];
  }>;
}

interface BillData {
  dispatchNumbers: number[];
}

interface DepartureData {
  cn38CodeList: string[];
  flightList: Array<{
    flightNumber: number;
    airlineCode: string;
    departureDate: string;
    departureAirportCode: string;
    arrivalDate: string;
    arrivalAirportCode: string;
  }>;
}

export class CorreiosApiService {
  private httpClient: AxiosInstance;
  private config: CorreiosConfig = {
    numeroCartaoPostagem: '',
    username: '',
    password: '',
    testMode: false
  };
  private token: string | null = null;
  private baseUrl: string;
  private testUrl = 'https://apihom.correios.com.br';
  private prodUrl = 'https://api.correios.com.br';

  constructor() {
    this.loadConfig();
    this.baseUrl = this.config.testMode ? this.testUrl : this.prodUrl;
    
    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Interceptor para adicionar token automaticamente
    this.httpClient.interceptors.request.use(async (config) => {
      if (!this.token && !config.url?.includes('/token/')) {
        await this.authenticate();
      }
      
      if (this.token && !config.url?.includes('/token/')) {
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      
      return config;
    });

    // Interceptor para renovar token em caso de expiração
    this.httpClient.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401 && !error.config._retry) {
          error.config._retry = true;
          await this.authenticate();
          error.config.headers.Authorization = `Bearer ${this.token}`;
          return this.httpClient.request(error.config);
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Carrega configurações dos Correios
   */
  private loadConfig() {
    this.config = {
      numeroCartaoPostagem: process.env.CORREIOS_NUMERO_CARTAO || '',
      username: process.env.CORREIOS_USERNAME || '',
      password: process.env.CORREIOS_PASSWORD || '',
      testMode: process.env.CORREIOS_TEST_MODE === 'true' || false,
    };

    if (!this.config.numeroCartaoPostagem || !this.config.username || !this.config.password) {
      throw new Error('Configurações dos Correios não encontradas nas variáveis de ambiente');
    }
  }

  /**
   * Autentica com a API dos Correios e obtém token
   */
  async authenticate(): Promise<string> {
    try {
      const response: AxiosResponse<TokenResponse> = await axios.post(
        `${this.baseUrl}/token/v1/autentica/cartaopostagem`,
        { numero: this.config.numeroCartaoPostagem },
        {
          headers: {
            'Authorization': `Basic ${Buffer.from(`${this.config.username}:${this.config.password}`).toString('base64')}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.token) {
        this.token = response.data.token;
        console.log('Token dos Correios obtido com sucesso');
        return this.token;
      } else {
        throw new Error(`Erro ao obter token: ${response.data.msgs?.join('; ')}`);
      }
    } catch (error: any) {
      console.error('Erro na autenticação com Correios:', error.response?.data || error.message);
      throw new Error(`Falha na autenticação com Correios: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Verifica saldo de códigos de rastreio
   */
  async getTrackingNumbersBalance(): Promise<any> {
    try {
      const response = await this.httpClient.get('/packet/v1/packages/tracking-numbers/balance');
      return response.data;
    } catch (error: any) {
      console.error('Erro ao verificar saldo de códigos:', error.response?.data || error.message);
      throw new Error(`Erro ao verificar saldo: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Cria pacote na API dos Correios
   */
  async createPackage(packageData: PackageData): Promise<any> {
    try {
      const response = await this.httpClient.post('/packet/v1/packages', packageData);
      
      if (response.data.packageResponseList) {
        return response.data.packageResponseList;
      } else {
        throw new Error(`Erro ao criar pacote: ${response.data.msgs?.join('; ')}`);
      }
    } catch (error: any) {
      console.error('Erro ao criar pacote:', error.response?.data || error.message);
      throw new Error(`Falha ao criar pacote: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Cria unitizador (container) na API dos Correios
   */
  async createUnit(unitData: UnitData): Promise<any> {
    try {
      const response = await this.httpClient.post('/packet/v1/units', unitData);
      
      if (response.data.unitResponseList) {
        return response.data.unitResponseList;
      } else {
        throw new Error(`Erro ao criar unitizador: ${response.data.msgs?.join('; ')}`);
      }
    } catch (error: any) {
      console.error('Erro ao criar unitizador:', error.response?.data || error.message);
      throw new Error(`Falha ao criar unitizador: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Cancela unitizador
   */
  async cancelUnit(unitCode: string): Promise<void> {
    try {
      await this.httpClient.delete(`/packet/v1/units/${unitCode}`);
    } catch (error: any) {
      console.error('Erro ao cancelar unitizador:', error.response?.data || error.message);
      throw new Error(`Falha ao cancelar unitizador: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Cria fatura CN38 (assíncrono)
   */
  async createBillAsync(billData: BillData): Promise<any> {
    try {
      const response = await this.httpClient.post('/packet/v1/cn38request', billData);
      
      if (response.data.requestId) {
        // Aguarda processamento e verifica status
        return await this.checkBillStatus(response.data.requestId);
      } else {
        throw new Error(`Erro ao criar fatura: ${response.data.msgs?.join('; ')}`);
      }
    } catch (error: any) {
      console.error('Erro ao criar fatura:', error.response?.data || error.message);
      throw new Error(`Falha ao criar fatura: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Verifica status da criação da fatura
   */
  async checkBillStatus(requestId: string): Promise<any> {
    try {
      const response = await this.httpClient.get(`/packet/v1/cn38request?requestId=${requestId}`);
      return response.data;
    } catch (error: any) {
      console.error('Erro ao verificar status da fatura:', error.response?.data || error.message);
      throw new Error(`Falha ao verificar status: ${error.response?.data?.errorMessage || error.message}`);
    }
  }

  /**
   * Obtém lista de companhias aéreas
   */
  async getAirlineList(): Promise<any> {
    try {
      const response = await this.httpClient.get('/packet/v1/cn38request/departure/airlines');
      return response.data;
    } catch (error: any) {
      console.error('Erro ao obter lista de companhias:', error.response?.data || error.message);
      throw new Error(`Falha ao obter companhias: ${error.message}`);
    }
  }

  /**
   * Confirma embarque
   */
  async confirmDeparture(departureData: DepartureData): Promise<any> {
    try {
      const response = await this.httpClient.put('/packet/v1/cn38request/departure', departureData);
      
      if (!response.data.msgs) {
        return response.data;
      } else {
        throw new Error(`Erro ao confirmar embarque: ${response.data.msgs.join('; ')}`);
      }
    } catch (error: any) {
      console.error('Erro ao confirmar embarque:', error.response?.data || error.message);
      throw new Error(`Falha ao confirmar embarque: ${error.response?.data?.msgs?.join('; ') || error.message}`);
    }
  }

  /**
   * Converte dados do pedido para formato da API dos Correios
   */
  async convertOrderToPackageData(orderId: number): Promise<PackageData> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        store: true,
        items: true
      }
    });

    if (!order) {
      throw new Error('Pedido não encontrado');
    }

    const rawData = order.rawData ? JSON.parse(order.rawData as string) : {};
    const billing = rawData.billing || {};
    const shipping = rawData.shipping || {};
    const lineItems = rawData.line_items || [];

    // Configurações do remetente (podem vir de configuração)
    const senderConfig = {
      name: 'BRAZILIANA GLOBAL',
      address: {
        street: 'Rua Example',
        number: '123',
        complement: ''
      },
      city: 'Miami',
      state: 'FL',
      zipCode: '33101',
      country: 'US'
    };

    const packageData: PackageData = {
      packageRequestList: [{
        recipient: {
          name: `${shipping.first_name || billing.first_name || ''} ${shipping.last_name || billing.last_name || ''}`.trim(),
          document: rawData.billing_cpf || rawData.shipping_cpf || '',
          documentType: 'CPF',
          address: {
            street: shipping.address_1 || billing.address_1 || '',
            number: rawData.shipping_number || rawData.billing_number || 'S/N',
            complement: shipping.address_2 || billing.address_2 || ''
          },
          city: shipping.city || billing.city || '',
          state: shipping.state || billing.state || '',
          zipCode: (shipping.postcode || billing.postcode || '').replace(/\D/g, ''),
          email: billing.email || '',
          phone: billing.phone || ''
        },
        sender: senderConfig,
        packageInfo: {
          weight: parseFloat(rawData.weight || '0.5'),
          dimensions: {
            width: parseFloat(rawData.width || '10'),
            height: parseFloat(rawData.height || '10'),
            length: parseFloat(rawData.length || '10')
          },
          declarationValue: parseFloat(rawData.total || order.total?.toString() || '0'),
          currency: 'USD',
          distributionModality: '33162', // PACKET STANDARD
          taxPaymentMethod: 'PREPAID',
          nonNationalizationInstruction: 'RETURNTOORIGIN',
          freightPaidValue: 0,
          insurancePaidValue: 0
        },
        items: lineItems.map((item: any) => ({
          hsCode: item.sku || '00000000',
          description: item.name || 'Produto',
          quantity: parseInt(item.quantity || '1'),
          value: parseFloat(item.price || item.total || '0'),
          weight: parseFloat(rawData.weight || '0.5') / lineItems.length
        }))
      }]
    };

    return packageData;
  }

  /**
   * Fluxo completo: cria pacote e obtém tracking code
   */
  async createPackageFromOrder(orderId: number): Promise<{ trackingCode: string; packageResponse: any }> {
    try {
      // Converte dados do pedido
      const packageData = await this.convertOrderToPackageData(orderId);
      
      // Cria pacote na API dos Correios
      const packageResponse = await this.createPackage(packageData);
      
      if (packageResponse && packageResponse.length > 0) {
        const trackingCode = packageResponse[0].trackingCode;
        
        // Atualiza pedido com tracking code
        await prisma.order.update({
          where: { id: orderId },
          data: { trackingCode }
        });

        return { trackingCode, packageResponse: packageResponse[0] };
      } else {
        throw new Error('Resposta inválida da API dos Correios');
      }
    } catch (error: any) {
      console.error('Erro no fluxo completo de criação:', error);
      throw error;
    }
  }

  /**
   * Verifica se o serviço está configurado corretamente
   */
  async healthCheck(): Promise<{ status: string; message: string }> {
    try {
      await this.authenticate();
      const balance = await this.getTrackingNumbersBalance();
      
      return {
        status: 'ok',
        message: `Conectado aos Correios. Saldo: ${balance.balance || 'N/A'} códigos`
      };
    } catch (error: any) {
      return {
        status: 'error',
        message: `Erro na conexão: ${error.message}`
      };
    }
  }
}

// Exportar instância singleton
export const correiosApiService = new CorreiosApiService();

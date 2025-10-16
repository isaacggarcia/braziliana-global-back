import axios, { AxiosInstance } from 'axios';

interface WordPressStore {
  id: string;
  name: string;
  url: string;
  apiKey: string;
}

interface WordPressOrder {
  id: number;
  number: string;
  status: string;
  currency: string;
  total: string | number;
  subtotal: string | number;
  tax_total?: string;
  shipping_total?: string;
  discount_total?: string;
  date_created: string;
  date_modified: string;
  customer_id: number;
  customer_note?: string;
  payment_method: string;
  payment_method_title: string;
  transaction_id: string;
  billing: {
    first_name: string;
    last_name: string;
    company: string;
    address_1: string;
    address_2: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
    email: string;
    phone: string;
  };
  shipping: {
    first_name: string;
    last_name: string;
    company: string;
    address_1: string;
    address_2: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
  };
  line_items: Array<{
    id: number;
    name: string;
    product_id: number;
    variation_id: number;
    quantity: number;
    subtotal: number;
    total: number;
    sku: string;
    price: number;
    meta_data: any;
  }>;
  meta_data: Array<{
    key: string;
    value: any;
  }>;
}

interface WordPressApiResponse {
  success: boolean;
  data: WordPressOrder[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
  store_info: {
    identifier: string;
    name: string;
    url: string;
    timezone: string;
  };
}

export class WordPressApiService {
  
  /**
   * Processa metadados concatenados vindos do plugin WordPress
   */
  private parseMetaData(metaString: string): Array<{key: string, value: any}> {
    const metaData: Array<{key: string, value: any}> = [];
    
    if (!metaString) return metaData;
    
    const metaPairs = metaString.split('|');
    for (const pair of metaPairs) {
      if (pair.includes(':')) {
        const [key, ...valueParts] = pair.split(':');
        const value = valueParts.join(':'); // Reconstrói o valor caso tenha ':' no conteúdo
        
        if (key && key.trim()) {
          metaData.push({
            key: key.trim(),
            value: value || ''
          });
        }
      }
    }
    
    return metaData;
  }
  
  /**
   * Processa e normaliza dados do pedido vindos do plugin
   */
  private processOrderData(rawOrder: any): WordPressOrder {
    // Se os metadados vêm como string concatenada, processar
    let metaData: Array<{key: string, value: any}> = [];
    
    if (typeof rawOrder.meta_data === 'string') {
      metaData = this.parseMetaData(rawOrder.meta_data);
    } else if (Array.isArray(rawOrder.meta_data)) {
      metaData = rawOrder.meta_data;
    }
    
    // Normalizar estrutura do pedido
    return {
      id: rawOrder.id,
      number: rawOrder.number || rawOrder.id.toString(),
      status: rawOrder.status,
      currency: rawOrder.currency || 'USD',
      total: rawOrder.total,
      subtotal: rawOrder.subtotal,
      date_created: rawOrder.date_created,
      date_modified: rawOrder.date_modified,
      customer_id: rawOrder.customer_id || 0,
      customer_note: rawOrder.customer_note || '',
      payment_method: rawOrder.payment_method || '',
      payment_method_title: rawOrder.payment_method_title || '',
      transaction_id: rawOrder.transaction_id || '',
      billing: rawOrder.billing || {},
      shipping: rawOrder.shipping || {},
      line_items: rawOrder.line_items || [],
      meta_data: metaData
    };
  }

  private stores: WordPressStore[] = [
    {
      id: 'br',
      name: 'Brasil',
      url: process.env.WP_BR_URL || '',
      apiKey: process.env.WP_BR_API_KEY || ''
    },
    {
      id: 'us', 
      name: 'Estados Unidos',
      url: process.env.WP_US_URL || '',
      apiKey: process.env.WP_US_API_KEY || ''
    },
    {
      id: 'redirecionamento',
      name: 'Redirecionamento', 
      url: process.env.WP_REDIR_URL || '',
      apiKey: process.env.WP_REDIR_API_KEY || ''
    }
  ];

  private createHttpClient(store: WordPressStore): AxiosInstance {
    const client = axios.create({
      baseURL: `${store.url}/wp-json/braziliana/v1`,
      headers: {
        'X-API-Key': store.apiKey,
        'Content-Type': 'application/json',
        'User-Agent': 'Braziliana-Global-Backend/1.0'
      },
      timeout: 30000, // 30 segundos
      transformResponse: [(data) => {
        // NÃO transformar - retornar dados brutos
        if (typeof data === 'string') {
          try {
            return JSON.parse(data);
          } catch (e) {
            return data;
          }
        }
        return data;
      }]
    });
    
    return client;
  }

  /**
   * Testa conectividade com uma loja WordPress
   */
  async testStoreConnection(storeId: string): Promise<{ success: boolean; message: string; data?: any }> {
    const store = this.stores.find(s => s.id === storeId);
    
    if (!store) {
      return { success: false, message: `Loja ${storeId} não encontrada` };
    }

    if (!store.url || !store.apiKey) {
      return { success: false, message: `Configuração incompleta para loja ${storeId}` };
    }

    try {
      const client = this.createHttpClient(store);
      const response = await client.get('/test');
      
      return {
        success: true,
        message: `Conexão com ${store.name} estabelecida`,
        data: response.data
      };
    } catch (error: any) {
      console.error(`Erro ao conectar com loja ${storeId}:`, error.message);
      
      if (error.code === 'ECONNREFUSED') {
        return { success: false, message: `Loja ${store.name} inacessível` };
      } else if (error.response?.status === 401) {
        return { success: false, message: `API Key inválida para ${store.name}` };
      } else if (error.code === 'ETIMEDOUT') {
        return { success: false, message: `Timeout ao conectar com ${store.name}` };
      }
      
      return { success: false, message: `Erro na conexão com ${store.name}: ${error.message}` };
    }
  }

  /**
   * Obtém pedidos de uma loja específica
   */
  async getOrdersFromStore(
    storeId: string, 
    params: {
      page?: number;
      per_page?: number;
      status?: string;
      date_from?: string;
      date_to?: string;
      after_id?: string;
    } = {}
  ): Promise<{ success: boolean; data?: WordPressOrder[]; pagination?: any; error?: string }> {
    
    const store = this.stores.find(s => s.id === storeId);
    
    if (!store) {
      return { success: false, error: `Loja ${storeId} não encontrada` };
    }

    try {
      const client = this.createHttpClient(store);
      
      // Parâmetros padrão + cache-busting
      const queryParams = {
        page: params.page || 1,
        per_page: params.per_page || 50,
        status: params.status || 'any',
        _nocache: Date.now(), // Cache-busting para evitar cache do Cloudflare
        ...params
      };

      console.log(`🔄 Buscando pedidos da loja ${store.name}${params.after_id ? ` (após ID ${params.after_id})` : ''}...`);
      
      const response = await client.get('/orders', { params: queryParams });
      
      const apiResponse: WordPressApiResponse = response.data;
      if (apiResponse.data && apiResponse.data.length > 0 && apiResponse.data[0].line_items && apiResponse.data[0].line_items.length > 0) {
        const firstItem = apiResponse.data[0].line_items[0];
        
        console.log(`🔍 [API Response] Primeiro item do primeiro pedido:`, {
          id: firstItem.id,
          name: firstItem.name?.substring(0, 50),
          has_meta_data: !!firstItem.meta_data,
          meta_data_length: firstItem.meta_data?.length || 0
        });
      }

      if (!apiResponse.success) {
        return { success: false, error: 'API retornou erro' };
      }

      // Processar dados brutos vindos do plugin
      const processedOrders = apiResponse.data.map(order => this.processOrderData(order));
      console.log(`✅ ${processedOrders.length} pedidos obtidos da loja ${store.name}`);
      
      return {
        success: true,
        data: processedOrders,
        pagination: apiResponse.pagination
      };

    } catch (error: any) {
      console.error(`❌ Erro ao obter pedidos da loja ${storeId}:`, error.message);
      
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Obtém pedido específico de uma loja
   */
  async getOrderFromStore(storeId: string, orderId: number): Promise<{ success: boolean; data?: WordPressOrder; error?: string }> {
    const store = this.stores.find(s => s.id === storeId);
    
    if (!store) {
      return { success: false, error: `Loja ${storeId} não encontrada` };
    }

    try {
      const client = this.createHttpClient(store);
      const response = await client.get(`/orders/${orderId}`);
      
      if (!response.data.success) {
        return { success: false, error: 'Erro na resposta da API' };
      }

      return {
        success: true,
        data: response.data.data
      };

    } catch (error: any) {
      console.error(`❌ Erro ao obter pedido ${orderId} da loja ${storeId}:`, error.message);
      
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Obtém pedidos de uma loja de forma incremental (TODOS os pedidos disponíveis)
   */
  async getOrdersIncremental(
    storeId: string, 
    lastSyncedOrderId?: string | null,
    limit: number = 100
  ): Promise<{ success: boolean; data?: WordPressOrder[]; error?: string }> {
    
    // Usar o novo método que busca TODOS os pedidos com paginação
    return await this.getAllOrdersFromStore(storeId, lastSyncedOrderId);
  }

  /**
   * Testa conectividade com todas as lojas
   */
  async testConnectivity(storeId?: string): Promise<boolean> {
    if (storeId) {
      const result = await this.testStoreConnection(storeId);
      return result.success;
    }

    // Testa todas as lojas
    const results = await Promise.all(
      this.stores.map(store => this.testStoreConnection(store.id))
    );

    return results.every(result => result.success);
  }

  /**
   * Obtém estatísticas de pedidos de uma loja
   */
  async getOrderStats(storeId: string): Promise<{ success: boolean; data?: any; error?: string }> {
    const store = this.stores.find(s => s.id === storeId);
    
    if (!store) {
      return { success: false, error: `Loja ${storeId} não encontrada` };
    }

    try {
      const client = this.createHttpClient(store);
      const response = await client.get('/stats');
      const apiResponse: WordPressApiResponse = response.data;

      return {
        success: apiResponse.success,
        data: apiResponse.data,
        error: apiResponse.success ? undefined : 'Erro ao obter estatísticas'
      };

    } catch (error: any) {
      console.error(`❌ Erro ao obter estatísticas da loja ${storeId}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Obtém estatísticas de uma loja
   */
  async getStoreStats(storeId: string): Promise<{ success: boolean; data?: any; error?: string }> {
    const store = this.stores.find(s => s.id === storeId);
    
    if (!store) {
      return { success: false, error: `Loja ${storeId} não encontrada` };
    }

    try {
      const client = this.createHttpClient(store);
      const response = await client.get('/stats');
      
      return {
        success: true,
        data: response.data.data
      };

    } catch (error: any) {
      console.error(`❌ Erro ao obter estatísticas da loja ${storeId}:`, error.message);
      
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Busca TODOS os pedidos de uma loja usando paginação automática
   */
  async getAllOrdersFromStore(storeId: string, lastSyncedOrderId?: string | null): Promise<{ success: boolean; data?: WordPressOrder[]; error?: string }> {
    const allOrders: WordPressOrder[] = [];
    let page = 1;
    let hasMorePages = true;
    const perPage = 100; // Busca 1000 por vez para otimizar

    console.log(`🔄 Buscando TODOS os pedidos da loja ${storeId}${lastSyncedOrderId ? ` (após ID ${lastSyncedOrderId})` : ''}...`);

    try {
      while (hasMorePages) {
        const params: any = {
          page: page,
          per_page: perPage,
          status: 'any'
        };

        // Se há sincronização incremental, adiciona filtro
        if (lastSyncedOrderId) {
          params.after_id = lastSyncedOrderId;
        }

        console.log(`📄 Buscando página ${page} (${perPage} pedidos por página)...`);

        // Implementar retry logic para erros 500
        let result;
        let retryCount = 0;
        const maxRetries = 3;
        
        while (retryCount <= maxRetries) {
          result = await this.getOrdersFromStore(storeId, params);
          
          if (result.success) {
            break; // Sucesso, sair do loop de retry
          }
          
          // Se erro 500 ou erro crítico e ainda tem tentativas, retry
          const isRetryableError = result.error?.includes('500') || 
                                 result.error?.includes('crítico') || 
                                 result.error?.includes('critical');
          
          if (isRetryableError && retryCount < maxRetries) {
            retryCount++;
            const delay = retryCount * 3000; // 3s, 6s, 9s - delays maiores
            console.log(`⚠️ Erro ${isRetryableError ? 'recuperável' : '500'} na página ${page}, tentativa ${retryCount}/${maxRetries}. Aguardando ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          
          // Se não é erro recuperável ou esgotou tentativas, retornar erro
          console.error(`❌ Falha definitiva na página ${page} após ${retryCount} tentativas: ${result.error}`);
          return { success: false, error: result.error };
        }

        if (result.data && result.data.length > 0) {
          allOrders.push(...result.data);
          console.log(`📦 Página ${page}: ${result.data.length} pedidos encontrados (total: ${allOrders.length})`);
          
          // Se retornou menos que o limite, não há mais páginas
          if (result.data.length < perPage) {
            hasMorePages = false;
          } else {
            page++;
            // Delay maior entre páginas para evitar sobrecarga e timeouts
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // A cada 10 páginas, fazer uma pausa maior para liberar recursos
            if (page % 10 === 0) {
              console.log(`🔄 Pausa para liberação de recursos após ${allOrders.length} pedidos processados...`);
              await new Promise(resolve => setTimeout(resolve, 5000));
            }
          }
        } else {
          // Nenhum pedido encontrado, para a paginação
          hasMorePages = false;
        }

        // Proteção contra loop infinito
        if (page > 1000) {
          console.warn('⚠️ Limite de 1000 páginas atingido, parando busca');
          if (result.success) {
            // Processar dados brutos vindos do plugin
            const processedOrders = result.data.map(order => this.processOrderData(order));
            console.log(`✅ ${processedOrders.length} pedidos obtidos da loja ${storeId}`);
            return { success: true, data: processedOrders };
          } else {
            console.error(`❌ Erro ao obter pedidos da loja ${storeId}:`, result.error);
            return { success: false, error: result.error };
          }
        }
      }

      console.log(`✅ Total de ${allOrders.length} pedidos encontrados na loja ${storeId}`);

      return {
        success: true,
        data: allOrders
      };

    } catch (error: any) {
      console.error(`❌ Erro ao buscar todos os pedidos da loja ${storeId}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Sincronização robusta com processamento em background
   */
  async syncAllStoresRobust(): Promise<{ success: boolean; results: any[]; errors: string[] }> {
    const results: any[] = [];
    const errors: string[] = [];

    console.log('🔄 Iniciando sincronização robusta de todas as lojas...');

    for (const store of this.stores) {
      try {
        console.log(`📊 Sincronizando loja: ${store.name} (processamento robusto)`);
        
        // Testa conectividade primeiro
        const healthCheck = await this.testStoreConnection(store.id);
        if (!healthCheck.success) {
          errors.push(`${store.name}: ${healthCheck.message}`);
          continue;
        }

        // Busca pedidos com retry automático e processamento em chunks
        const allOrders = await this.getAllOrdersFromStoreRobust(store.id);
        
        if (allOrders.success && allOrders.data) {
          results.push({
            storeId: store.id,
            store: store.name,
            orders: allOrders.data,
            orders_count: allOrders.data.length,
            status: 'success'
          });
          
          console.log(`✅ Loja ${store.name}: ${allOrders.data.length} pedidos sincronizados`);
        } else {
          errors.push(`${store.name}: ${allOrders.error}`);
          console.error(`❌ Falha na loja ${store.name}: ${allOrders.error}`);
        }

        // Pausa entre lojas para evitar sobrecarga
        await new Promise(resolve => setTimeout(resolve, 3000));

      } catch (error: any) {
        const errorMsg = `Erro inesperado na loja ${store.name}: ${error.message}`;
        errors.push(errorMsg);
        console.error(`❌ ${errorMsg}`);
      }
    }

    const success = results.length > 0;
    console.log(`🏁 Sincronização robusta concluída: ${results.length} lojas sincronizadas, ${errors.length} erros`);

    return { success, results, errors };
  }

  /**
   * Versão robusta do getAllOrdersFromStore com melhor recuperação de erros
   */
  async getAllOrdersFromStoreRobust(storeId: string, lastSyncedOrderId?: string | null): Promise<{ success: boolean; data?: WordPressOrder[]; error?: string }> {
    const allOrders: WordPressOrder[] = [];
    let page = 1;
    let hasMorePages = true;
    const perPage = 50; // Chunks menores para maior estabilidade
    let consecutiveErrors = 0;
    const maxConsecutiveErrors = 5;

    console.log(`🔄 Sincronização robusta da loja ${storeId}${lastSyncedOrderId ? ` (após ID ${lastSyncedOrderId})` : ''}...`);

    try {
      while (hasMorePages && consecutiveErrors < maxConsecutiveErrors) {
        const params: any = {
          page: page,
          per_page: perPage,
          status: 'any'
        };

        if (lastSyncedOrderId) {
          params.after_id = lastSyncedOrderId;
        }

        console.log(`📄 Página ${page} (${perPage} pedidos, tentativa robusta)...`);

        // Retry logic melhorado
        let result;
        let retryCount = 0;
        const maxRetries = 5;
        let success = false;
        
        while (retryCount <= maxRetries && !success) {
          result = await this.getOrdersFromStore(storeId, params);
          
          if (result.success) {
            success = true;
            consecutiveErrors = 0; // Reset contador de erros
            break;
          }
          
          const isRetryableError = result.error?.includes('500') || 
                                 result.error?.includes('crítico') || 
                                 result.error?.includes('critical') ||
                                 result.error?.includes('timeout');
          
          if (isRetryableError && retryCount < maxRetries) {
            retryCount++;
            consecutiveErrors++;
            const delay = Math.min(retryCount * 5000, 30000); // Max 30s delay
            console.log(`⚠️ Erro recuperável na página ${page}, tentativa ${retryCount}/${maxRetries}. Aguardando ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          
          break; // Sair do loop se não é erro recuperável
        }

        if (!success) {
          consecutiveErrors++;
          console.error(`❌ Falha na página ${page} após ${retryCount} tentativas: ${result?.error}`);
          
          if (consecutiveErrors >= maxConsecutiveErrors) {
            console.error(`❌ Muitos erros consecutivos (${consecutiveErrors}), interrompendo sincronização`);
            break;
          }
          
          // Pular esta página e tentar a próxima
          page++;
          await new Promise(resolve => setTimeout(resolve, 5000));
          continue;
        }

        if (result.data && result.data.length > 0) {
          allOrders.push(...result.data);
          console.log(`📦 Página ${page}: ${result.data.length} pedidos (total: ${allOrders.length})`);
          
          if (result.data.length < perPage) {
            hasMorePages = false;
          } else {
            page++;
            // Delay progressivo baseado no número da página
            const delay = Math.min(page * 500, 5000);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        } else {
          hasMorePages = false;
        }

        // Proteção contra loop infinito
        if (page > 2000) {
          console.warn('⚠️ Limite de 2000 páginas atingido, parando busca');
          break;
        }
      }

      console.log(`✅ Sincronização robusta concluída: ${allOrders.length} pedidos da loja ${storeId}`);

      return {
        success: true,
        data: allOrders
      };

    } catch (error: any) {
      console.error(`❌ Erro na sincronização robusta da loja ${storeId}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Executa sincronização de todas as lojas configuradas
   */
  async syncAllStores(): Promise<{ success: boolean; results: any[]; errors: string[] }> {
    const results: any[] = [];
    const errors: string[] = [];

    console.log('🔄 Iniciando sincronização de todas as lojas...');

    for (const store of this.stores) {
      try {
        console.log(`📊 Sincronizando loja: ${store.name}`);
        
        // Testa conectividade primeiro
        const healthCheck = await this.testStoreConnection(store.id);
        if (!healthCheck.success) {
          errors.push(`${store.name}: ${healthCheck.message}`);
          continue;
        }

        // Busca TODOS os pedidos da loja com paginação
        const allOrders = await this.getAllOrdersFromStore(store.id);
        
        if (allOrders.success && allOrders.data) {
          results.push({
            storeId: store.id,
            storeName: store.name,
            orders: allOrders.data,
            count: allOrders.data.length
          });
          
          console.log(`✅ ${store.name}: ${allOrders.data.length} pedidos sincronizados`);
        } else {
          errors.push(`${store.name}: ${allOrders.error || 'Erro desconhecido'}`);
        }

      } catch (error: any) {
        console.error(`❌ Erro ao sincronizar loja ${store.name}:`, error.message);
        errors.push(`${store.name}: ${error.message}`);
      }
    }

    const success = errors.length === 0;
    console.log(`${success ? '✅' : '⚠️'} Sincronização concluída: ${results.length} lojas sincronizadas, ${errors.length} erros`);

    return {
      success,
      results,
      errors
    };
  }

  /**
   * Retorna lista de lojas configuradas
   */
  getConfiguredStores(): WordPressStore[] {
    return this.stores.filter(store => store.url && store.apiKey);
  }

  /**
   * Verifica se todas as lojas estão configuradas
   */
  areAllStoresConfigured(): boolean {
    return this.stores.every(store => store.url && store.apiKey);
  }
}

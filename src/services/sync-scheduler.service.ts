import { CronJob } from 'cron';
import { WordPressApiService } from './wordpress-api.service';
import { prisma } from '../config/database';
import { PrismaClient } from '@prisma/client';

export class SyncSchedulerService {
  private cronJob: CronJob | null = null;
  private static syncInProgress = false;
  private wordpressApiService: WordPressApiService;
  private prisma: PrismaClient;

  constructor() {
    this.wordpressApiService = new WordPressApiService();
    this.prisma = prisma;
  }

  /**
   * Inicia o cronjob para executar sincronização a cada 30 minutos
   */
  public startScheduler(): void {
    if (this.cronJob) {
      console.log('Scheduler já está rodando');
      return;
    }

    // Executa a cada 30 minutos: '0 */30 * * * *'
    this.cronJob = new CronJob('0 */30 * * * *', async () => {
      await this.executeScheduledSync();
    }, null, true, 'America/Sao_Paulo');

    console.log('🕐 Scheduler de sincronização iniciado - executa a cada 30 minutos');
  }

  /**
   * Para o cronjob
   */
  public stopScheduler(): void {
    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob = null;
      console.log('⏹️ Scheduler de sincronização parado');
    }
  }

  /**
   * Executa sincronização agendada com proteção contra execução simultânea
   */
  private async executeScheduledSync(): Promise<void> {
    if (SyncSchedulerService.syncInProgress) {
      console.log('⚠️ Sincronização já está em execução, pulando esta iteração');
      return;
    }

    try {
      SyncSchedulerService.syncInProgress = true;
      console.log('🔄 Iniciando sincronização automática...');

      // Registra início da sincronização
      await this.logSyncStart('automatic');

      // Executa a sincronização via WordPress API
      await this.executeWithTimeout();

      // Registra sucesso da sincronização
      await this.logSyncEnd('completed', null);

      console.log('✅ Sincronização automática concluída com sucesso');
    } catch (error: any) {
      console.error('❌ Erro na sincronização automática:', error);
      
      // Registra erro da sincronização
      await this.logSyncEnd('failed', error.message);
    } finally {
      SyncSchedulerService.syncInProgress = false;
    }
  }

  /**
   * Força execução manual da sincronização
   */
  public async forceSync(): Promise<{ success: boolean; message: string }> {
    if (SyncSchedulerService.syncInProgress) {
      return {
        success: false,
        message: 'Sincronização já está em execução'
      };
    }

    console.log('🔄 Iniciando sincronização manual...');
    
    try {
      SyncSchedulerService.syncInProgress = true;
      await this.logSyncStart('manual');
      
      // Executa a sincronização completa com timeout e retry
      await this.executeWithTimeout();
      
      await this.logSyncEnd('completed', null);
      console.log('✅ Sincronização manual concluída com sucesso');
      
      return {
        success: true,
        message: 'Sincronização executada com sucesso'
      };
    } catch (error: any) {
      console.error('❌ Erro na sincronização manual:', error);
      await this.logSyncEnd('failed', error.message);
      
      return {
        success: false,
        message: `Erro na sincronização: ${error.message}`
      };
    } finally {
      SyncSchedulerService.syncInProgress = false;
    }
  }

  /**
   * Executa sincronização via WordPress API
   */
  private async executeWithTimeout(): Promise<void> {
    const timeout = 600000; // 10 minutos timeout
    
    return new Promise(async (resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timeout: Sincronização demorou mais que 10 minutos'));
      }, timeout);

      try {
        console.log('🔄 Iniciando sincronização via WordPress API...');
        
        // Executa sincronização usando WordPress API ao invés de MySQL direto
        const syncResult = await this.wordpressApiService.syncAllStoresRobust();
        
        clearTimeout(timer);
        
        if (syncResult.success) {
          console.log('✅ Sincronização WordPress concluída com sucesso');
          console.log(`📊 Resultado: ${syncResult.results.length} lojas sincronizadas`);
          
          // Processa os dados obtidos e armazena no banco local
          await this.processWordPressData(syncResult.results);
          
          resolve();
        } else {
          console.log('⚠️ Sincronização WordPress com problemas');
          console.log(`❌ Erros: ${syncResult.errors.join(', ')}`);
          
          // Se há pelo menos alguns resultados, considera sucesso parcial
          if (syncResult.results.length > 0) {
            await this.processWordPressData(syncResult.results);
            resolve();
          } else {
            reject(new Error(`Falha na sincronização: ${syncResult.errors.join(', ')}`));
          }
        }
        
      } catch (error: any) {
        clearTimeout(timer);
        console.error('❌ Erro na sincronização WordPress:', error.message);
        reject(error);
      }
    });
  }

  /**
   * Processa dados obtidos do WordPress e armazena no banco local
   */
  private async processWordPressData(results: any[]): Promise<void> {
    console.log('🔄 Processando dados do WordPress...');
    
    let totalProcessed = 0;
    
    for (const storeResult of results) {
      const { storeId, orders } = storeResult;
      
      console.log(`📦 Processando ${orders.length} pedidos da loja ${storeId}...`);
      
      // Buscar configuração da loja no banco
      const storeConfig = await this.prisma.store.findUnique({
        where: { identifier: storeId }
      });
      
      if (!storeConfig) {
        console.log(`⚠️ Configuração da loja ${storeId} não encontrada no banco, pulando...`);
        continue;
      }
      
      let lastProcessedId = storeConfig.lastSyncedOrderId;
      
      // Processar pedidos em lote para melhor performance
      const batchResult = await this.processWordPressOrdersBatch(storeId, orders, storeConfig.id.toString());
      totalProcessed += batchResult.processed;
      
      // Atualizar o último ID processado
      if (orders.length > 0) {
        const lastOrder = orders[orders.length - 1];
        const orderId = lastOrder.id.toString();
        if (!lastProcessedId || parseInt(orderId) > parseInt(lastProcessedId)) {
          lastProcessedId = orderId;
        }
      }
      
      // Atualizar lastSyncedOrderId na loja se houve progresso
      if (lastProcessedId && lastProcessedId !== storeConfig.lastSyncedOrderId) {
        await this.prisma.store.update({
          where: { identifier: storeId },
          data: { 
            lastSyncedOrderId: lastProcessedId,
            lastSync: new Date()
          }
        });
        console.log(`📝 Último ID sincronizado da loja ${storeId}: ${lastProcessedId}`);
      }
    }
    
    console.log(`✅ ${totalProcessed} pedidos processados e armazenados no banco local`);
  }

  /**
   * Processa múltiplos pedidos do WordPress em lote (muito mais rápido)
   */
  private async processWordPressOrdersBatch(storeId: string, orders: any[], storeDbId: string): Promise<{ processed: number; errors: number }> {
    if (orders.length === 0) return { processed: 0, errors: 0 };

    console.log(`🚀 Processando ${orders.length} pedidos em lote da loja ${storeId}...`);
    console.log(`📋 Primeiro pedido de exemplo:`, JSON.stringify(orders[0], null, 2).substring(0, 500) + '...');

    try {
      // Preparar dados para inserção/atualização em lote
      const ordersToCreate: any[] = [];
      const ordersToUpdate: any[] = [];
      const orderItemsToCreate: any[] = [];
      
      // Buscar pedidos existentes de uma vez
      const existingOrderIds = orders.map(order => order.id.toString());
      const existingOrders = await this.prisma.order.findMany({
        where: {
          externalId: { in: existingOrderIds },
          storeId: parseInt(storeDbId)
        },
        select: { id: true, externalId: true }
      });
      
      const existingOrdersMap = new Map(existingOrders.map(o => [o.externalId, o.id]));

      // Log de exemplo do primeiro pedido
      if (orders.length > 0 && orders[0].meta_data) {
        const firstMeta = orders[0].meta_data;
        console.log(`📋 [Exemplo] Primeiro pedido tem ${Array.isArray(firstMeta) ? firstMeta.length : 0} metadados`);
        if (Array.isArray(firstMeta) && firstMeta.length > 0) {
          const usdMeta = firstMeta.find((m: any) => m.key === '_wccs_total_in_base_currency');
          if (usdMeta) {
            console.log(`   ✅ Tem _wccs_total_in_base_currency: ${usdMeta.value}`);
          } else {
            console.log(`   ⚠️ NÃO tem _wccs_total_in_base_currency`);
          }
        }
      }

      // Processar cada pedido e preparar dados
      for (const order of orders) {
        let existingOrderId: number | undefined;
        try {
          const orderData = this.prepareOrderData(order, storeDbId);
          existingOrderId = existingOrdersMap.get(order.id.toString());

          // console.log(`🔍 Processando pedido ${order.id} - Existe: ${existingOrderId ? 'Sim' : 'Não'}`);

          if (existingOrderId) {
            // Pedido existe - preparar para atualização
            ordersToUpdate.push({
              where: { id: existingOrderId },
              data: orderData
            });
            console.log(`📝 Pedido ${order.id} marcado para atualização`);
          } else {
            // Pedido novo - preparar para criação
            ordersToCreate.push(orderData);
            console.log(`✨ Pedido ${order.id} marcado para criação`);
          }

          // Preparar itens do pedido
          if (order.line_items && Array.isArray(order.line_items)) {
            const orderInternalId = existingOrderId || `temp_${order.id}`;
            
          for (const item of order.line_items) {
              orderItemsToCreate.push(this.prepareOrderItemData(item, orderInternalId));
            }
          }
        } catch (error: any) {
          console.error(`❌ Erro ao preparar dados do pedido ${order.id}:`, error.message);
          continue;
        }
      }

      // Verificar quantos pedidos têm _wccs_total_in_base_currency
      const ordersWithUSD = ordersToCreate.filter(o => {
        const meta = o.extendedMetadata as any;
        return meta && meta._wccs_total_in_base_currency;
      }).length;

      console.log(`📊 Resumo antes do processamento:`);
      console.log(`   - Pedidos para criar: ${ordersToCreate.length}`);
      console.log(`   - Pedidos com USD convertido: ${ordersWithUSD}/${ordersToCreate.length}`);
      console.log(`   - Pedidos para atualizar: ${ordersToUpdate.length}`);
      console.log(`   - Itens para criar: ${orderItemsToCreate.length}`);

      // Processar em chunks menores para evitar timeout (20 pedidos por vez)
      const CHUNK_SIZE = 50;
      let totalCreated = 0;
      let totalUpdated = 0;
      let totalItems = 0;

      // Processar pedidos para criar em chunks
      if (ordersToCreate.length > 0) {
        for (let i = 0; i < ordersToCreate.length; i += CHUNK_SIZE) {
          const chunk = ordersToCreate.slice(i, i + CHUNK_SIZE);
          console.log(`📝 Processando chunk ${Math.floor(i/CHUNK_SIZE) + 1} - ${chunk.length} pedidos para criar...`);
          
          try {
            const result = await this.prisma.$transaction(async (tx) => {
              // Criar pedidos do chunk
              await tx.order.createMany({
                data: chunk
              });

              // Buscar os pedidos criados para obter os IDs
              const createdOrderIds = chunk.map(o => o.externalId);
              const createdOrders = await tx.order.findMany({
                where: {
                  externalId: { in: createdOrderIds },
                  storeId: parseInt(storeDbId)
                }
              });

              return { created: createdOrders.length, orders: createdOrders };
            }, {
              timeout: 120000 // 120 segundos (2 minutos) timeout
            });

            totalCreated += result.created;
            console.log(`✅ Chunk processado: ${result.created} pedidos criados`);
            
          } catch (error: any) {
            console.error(`❌ Erro ao processar chunk de criação:`, error.message);
            // Continuar com próximo chunk
          }
        }
      }

      // Processar pedidos para atualizar individualmente (mais lento mas mais confiável)
      if (ordersToUpdate.length > 0) {
        console.log(`🔄 Processando ${ordersToUpdate.length} pedidos para atualizar individualmente...`);
        
        for (let i = 0; i < ordersToUpdate.length; i++) {
          const update = ordersToUpdate[i];
          
          try {
            await this.prisma.order.update(update);
            totalUpdated++;
            
            // Log a cada 10 pedidos processados
            if ((i + 1) % 10 === 0) {
              console.log(`🔄 Progresso: ${i + 1}/${ordersToUpdate.length} pedidos atualizados`);
            }
            
          } catch (error: any) {
            console.error(`❌ Erro ao atualizar pedido ${update.where.id}:`, error.message);
            // Continuar com próximo pedido
          }
        }
      }

      // Processar itens dos pedidos após salvar os pedidos
      if (orderItemsToCreate.length > 0) {
        console.log(`📦 Processando ${orderItemsToCreate.length} itens de pedidos...`);
        
        // Buscar pedidos criados para mapear IDs temporários para reais
        const createdOrders = await prisma.order.findMany({
          where: {
            storeId: parseInt(storeDbId),
            externalId: { in: ordersToCreate.map(o => o.externalId) }
          },
          select: { id: true, externalId: true }
        });
        
        const orderIdMap = new Map(createdOrders.map(o => [o.externalId, o.id]));
        
        // Mapear IDs temporários para IDs reais
        const finalOrderItems: any[] = [];
        for (const item of orderItemsToCreate) {
          let realOrderId = item.orderId;
          
          // Se é ID temporário, buscar o ID real
          if (typeof item.orderId === 'string' && item.orderId.startsWith('temp_')) {
            const externalId = item.orderId.replace('temp_', '');
            realOrderId = orderIdMap.get(externalId);
          }
          
          if (realOrderId && !String(realOrderId).startsWith('temp_')) {
            finalOrderItems.push({
              ...item,
              orderId: realOrderId
            });
          }
        }
        
        // Salvar itens em chunks para evitar timeout
        const ITEM_CHUNK_SIZE = 100;
        let totalItemsCreated = 0;
        
        for (let i = 0; i < finalOrderItems.length; i += ITEM_CHUNK_SIZE) {
          const itemChunk = finalOrderItems.slice(i, i + ITEM_CHUNK_SIZE);
          console.log(`📦 Salvando chunk ${Math.floor(i/ITEM_CHUNK_SIZE) + 1} - ${itemChunk.length} itens...`);
          
          try {
            await prisma.orderItem.createMany({
              data: itemChunk,
              skipDuplicates: true
            });
            totalItemsCreated += itemChunk.length;
            console.log(`✅ ${itemChunk.length} itens salvos`);
          } catch (error: any) {
            console.error(`❌ Erro ao salvar chunk de itens:`, error.message);
          }
        }
        
        console.log(`✅ Total de itens processados: ${totalItemsCreated}`);
      }

      console.log(`✅ Processamento concluído: ${totalCreated} criados, ${totalUpdated} atualizados`);
      return { processed: totalCreated + totalUpdated, errors: 0 };

    } catch (error: any) {
      console.error(`❌ Erro ao processar lote de pedidos da loja ${storeId}:`, error.message);
      return { processed: 0, errors: orders.length };
    }
  }

  /**
   * Prepara dados de um pedido para inserção/atualização
   */
  private prepareOrderData(order: any, storeDbId: string): any {
    return {
      externalId: order.id.toString(),
      orderNumber: order.number || null,
      status: order.status || 'unknown',
      total: parseFloat(order.total || '0'),
      subtotal: parseFloat(order.subtotal || '0'),
      taxTotal: parseFloat(order.total_tax || '0'),
      shippingTotal: parseFloat(order.shipping_total || '0'),
      currency: order.currency || 'BRL',
      
      // Dados do cliente
      customerId: order.customer_id ? order.customer_id.toString() : null,
      customerNote: order.customer_note || null,
      
      // Endereço de cobrança
      billingFirstName: order.billing?.first_name || null,
      billingLastName: order.billing?.last_name || null,
      billingCompany: order.billing?.company || null,
      billingAddress1: order.billing?.address_1 || null,
      billingAddress2: order.billing?.address_2 || null,
      billingCity: order.billing?.city || null,
      billingState: order.billing?.state || null,
      billingPostcode: order.billing?.postcode || null,
      billingCountry: order.billing?.country || null,
      billingEmail: order.billing?.email || null,
      billingPhone: order.billing?.phone || null,
      billingCpf: order.billing?.cpf || this.extractMetaValue(order.meta_data, '_billing_cpf') || null,
      billingAddress: order.billing || null,
      
      // Endereço de entrega
      shippingFirstName: order.shipping?.first_name || null,
      shippingLastName: order.shipping?.last_name || null,
      shippingCompany: order.shipping?.company || null,
      shippingAddress1: order.shipping?.address_1 || null,
      shippingAddress2: order.shipping?.address_2 || null,
      shippingCity: order.shipping?.city || null,
      shippingState: order.shipping?.state || null,
      shippingPostcode: order.shipping?.postcode || null,
      shippingCountry: order.shipping?.country || null,
      shippingCpf: order.shipping?.cpf || this.extractMetaValue(order.meta_data, '_shipping_cpf') || null,
      shippingAddress: order.shipping || null,
      
      // Dados de pagamento
      paymentMethod: order.payment_method || null,
      paymentMethodTitle: order.payment_method_title || null,
      transactionId: order.transaction_id || null,
      
      // Valores detalhados
      discountTotal: parseFloat(order.discount_total || '0'),
      discountTax: parseFloat(order.discount_tax || '0'),
      shippingTax: parseFloat(order.shipping_tax || '0'),
      totalTax: parseFloat(order.total_tax || '0'),
      
      // Informações de criação
      createdVia: order.created_via || null,
      woocommerceVersion: order.version || null,
      
      // Dados específicos do sistema
      suite: this.extractMetaValue(order.meta_data, '_suite') || null,
      suiteId: (() => {
        const value = this.extractMetaValue(order.meta_data, '_suite_id');
        return value ? parseInt(value) : null;
      })(),
      redirecionamentoId: this.extractMetaValue(order.meta_data, '_redirecionamento_id') || null,
      diasAtraso: (() => {
        const value = this.extractMetaValue(order.meta_data, '_dias_atraso');
        return value ? parseInt(value) : null;
      })(),
      totalWeight: (() => {
        const value = this.extractMetaValue(order.meta_data, '_total_weight');
        return value ? parseFloat(value) : null;
      })(),
      
      // Dados brutos e metadados
      rawData: order,
      extendedMetadata: this.convertMetaDataToObject(order.meta_data),
      
      // Timestamps
      dateCreated: new Date(order.date_created),
      dateModified: order.date_modified ? new Date(order.date_modified) : null,
      
      // Relacionamento
      storeId: parseInt(storeDbId)
    };
  }

  /**
   * Prepara dados de um item de pedido para inserção
   */
  private prepareOrderItemData(item: any, orderId: any): any {
    // DEBUG: Log COMPLETO do item para ver estrutura
    
    // Garantir que name nunca seja null
    const itemName = item.name || item.product_name || `Produto ${item.product_id || 'Desconhecido'}`;
    
    // Converter meta_data array para objeto (Prisma aceita objeto Json)
    let metaDataObj = null;
    if (item.meta_data && Array.isArray(item.meta_data)) {
      console.log(`🔍 [DEBUG] item.meta_data tem ${item.meta_data.length} itens`);
      console.log(`🔍 [DEBUG] Primeiros 3 itens:`, JSON.stringify(item.meta_data.slice(0, 3)));
      
      metaDataObj = this.convertMetaDataToObject(item.meta_data);
      
      console.log(`🔍 [DEBUG] metaDataObj após conversão:`, JSON.stringify(metaDataObj));
      console.log(`   - metaDataObj criado com ${metaDataObj ? Object.keys(metaDataObj).length : 0} chaves`);
    } else {
      console.log(`   ⚠️ meta_data não é array válido! Tipo: ${typeof item.meta_data}`);
    }
    
    // Extrair NCM do meta_data
    const ncmCode = this.extractMetaValue(item.meta_data, '_ncm') || 
                    this.extractMetaValue(item.meta_data, '_ncm_code') || 
                    null;
    
    if (ncmCode) {
      console.log(`   ✅ NCM encontrado: ${ncmCode}`);
    } else {
      console.log(`   ⚠️ NCM NÃO encontrado`);
    }
    
    return {
      externalId: item.id?.toString() || null,
      name: itemName,
      productId: item.product_id?.toString() || null,
      variationId: item.variation_id?.toString() || null,
      quantity: parseInt(item.quantity || '1'),
      subtotal: parseFloat(item.subtotal || '0'),
      total: parseFloat(item.total || '0'),
      taxTotal: parseFloat(item.total_tax || '0'),
      taxClass: item.tax_class || null,
      sku: item.sku || null,
      price: parseFloat(item.price || '0'),
      rawData: item,
      metaData: metaDataObj,
      ncmCode: ncmCode,
      orderId: orderId
    };
  }

  /**
   * Processa um pedido individual do WordPress (método legado - mantido para compatibilidade)
   */
  private async processWordPressOrder(storeId: string, order: any): Promise<void> {
    try {
      console.log(`📝 Processando pedido ${order.id} da loja ${storeId}`);

      // 1. Verificar se pedido já existe
      const existingOrder = await this.prisma.order.findFirst({
        where: {
          externalId: order.id.toString(),
          store: { identifier: storeId }
        }
      });

      // 2. Preparar dados do pedido para inserção/atualização
      const orderData = {
        externalId: order.id.toString(),
        orderNumber: order.number || null,
        status: order.status || 'unknown',
        total: parseFloat(order.total || '0'),
        subtotal: parseFloat(order.subtotal || '0'),
        taxTotal: parseFloat(order.total_tax || '0'),
        shippingTotal: parseFloat(order.shipping_total || '0'),
        currency: order.currency || 'BRL',
        
        // Dados adicionais do pedido
        type: order.type || null,
        parentOrderId: order.parent_id?.toString() || null,
        orderKey: order.order_key || null,
        cartHash: order.cart_hash || null,
        ipAddress: order.customer_ip_address || null,
        userAgent: order.customer_user_agent || null,
        customerNote: order.customer_note || null,
        
        // Status de processamento
        stockReduced: order.stock_reduced || false,
        downloadPermissionGranted: order.download_permission_granted || false,
        newOrderEmailSent: order.new_order_email_sent || false,
        recordedSales: order.recorded_sales || false,
        pricesIncludeTax: order.prices_include_tax || false,
        couponUsagesCounted: order.coupon_usages_counted || false,
        
        // Datas importantes
        datePaid: order.date_paid ? new Date(order.date_paid) : null,
        dateCompleted: order.date_completed ? new Date(order.date_completed) : null,
        
        // Dados do cliente
        customerId: order.customer_id?.toString() || null,
        customerEmail: order.billing?.email || null,
        customerPhone: order.billing?.phone || null,
        
        // Endereço de cobrança
        billingFirstName: order.billing?.first_name || null,
        billingLastName: order.billing?.last_name || null,
        billingCompany: order.billing?.company || null,
        billingAddress1: order.billing?.address_1 || null,
        billingAddress2: order.billing?.address_2 || null,
        billingCity: order.billing?.city || null,
        billingState: order.billing?.state || null,
        billingPostcode: order.billing?.postcode || null,
        billingCountry: order.billing?.country || null,
        billingEmail: order.billing?.email || null,
        billingPhone: order.billing?.phone || null,
        billingCpf: order.billing?.cpf || order.meta_data?.find((m: any) => m.key === '_billing_cpf')?.value || null,
        billingAddress: order.billing || null,
        
        // Endereço de entrega
        shippingFirstName: order.shipping?.first_name || null,
        shippingLastName: order.shipping?.last_name || null,
        shippingCompany: order.shipping?.company || null,
        shippingAddress1: order.shipping?.address_1 || null,
        shippingAddress2: order.shipping?.address_2 || null,
        shippingCity: order.shipping?.city || null,
        shippingState: order.shipping?.state || null,
        shippingPostcode: order.shipping?.postcode || null,
        shippingCountry: order.shipping?.country || null,
        shippingCpf: order.shipping?.cpf || order.meta_data?.find((m: any) => m.key === '_shipping_cpf')?.value || null,
        shippingAddress: order.shipping || null,
        
        // Dados de pagamento
        paymentMethod: order.payment_method || null,
        paymentMethodTitle: order.payment_method_title || null,
        transactionId: order.transaction_id || null,
        
        // Valores detalhados
        discountTotal: parseFloat(order.discount_total || '0'),
        discountTax: parseFloat(order.discount_tax || '0'),
        shippingTax: parseFloat(order.shipping_tax || '0'),
        totalTax: parseFloat(order.total_tax || '0'),
        
        // Informações de criação
        createdVia: order.created_via || null,
        woocommerceVersion: order.version || null,
        
        // Dados específicos do sistema (extrair dos meta_data)
        suite: this.extractMetaValue(order.meta_data, '_suite') || null,
        suiteId: (() => {
          const value = this.extractMetaValue(order.meta_data, '_suite_id');
          return value ? parseInt(value) : null;
        })(),
        redirecionamentoId: this.extractMetaValue(order.meta_data, '_redirecionamento_id') || null,
        diasAtraso: (() => {
          const value = this.extractMetaValue(order.meta_data, '_dias_atraso');
          return value ? parseInt(value) : null;
        })(),
        totalWeight: (() => {
          const value = this.extractMetaValue(order.meta_data, '_total_weight');
          return value ? parseFloat(value) : null;
        })(),
        taxPaymentMethod: this.extractMetaValue(order.meta_data, '_tax_payment_method') || null,
        trackingCode: this.extractMetaValue(order.meta_data, '_tracking_code') || null,
        deliveryDate: (() => {
          const value = this.extractMetaValue(order.meta_data, '_delivery_date');
          return value ? new Date(value) : null;
        })(),
        pickupDate: (() => {
          const value = this.extractMetaValue(order.meta_data, '_pickup_date');
          return value ? new Date(value) : null;
        })(),
        
        // Metadados completos e dados brutos
        extendedMetadata: this.convertMetaDataToObject(order.meta_data),
        rawData: order,
        
        // Datas de criação e modificação
        dateCreated: new Date(order.date_created),
        dateModified: order.date_modified ? new Date(order.date_modified) : null,
      };

      // 3. Buscar a loja para obter o ID
      const store = await this.prisma.store.findUnique({
        where: { identifier: storeId }
      });

      if (!store) {
        throw new Error(`Loja não encontrada: ${storeId}`);
      }

      // 4. Criar ou atualizar o pedido
      let savedOrder;
      if (existingOrder) {
        savedOrder = await this.prisma.order.update({
          where: { id: existingOrder.id },
          data: { ...orderData, storeId: store.id }
        });
        console.log(`✅ Pedido ${order.id} atualizado para loja ${storeId}`);
      } else {
        savedOrder = await this.prisma.order.create({
          data: { ...orderData, storeId: store.id }
        });
        console.log(`✅ Pedido ${order.id} criado para loja ${storeId}`);
      }

      // 5. Processar itens do pedido
      if (order.line_items && Array.isArray(order.line_items)) {
        await this.processOrderItems(savedOrder.id, order.line_items);
      }

    } catch (error) {
      console.error(`❌ Erro ao processar pedido ${order.id} da loja ${storeId}:`, error);
      throw error;
    }
  }

  /**
   * Extrai valor de meta_data do WooCommerce
   */
  private extractMetaValue(metaData: any[], key: string): string | null {
    if (!Array.isArray(metaData)) return null;
    const meta = metaData.find(item => item.key === key);
    return meta ? meta.value : null;
  }

  /**
   * Converte array de meta_data do WooCommerce para objeto
   * Exemplo: [{ key: '_order_total', value: '100' }] => { _order_total: '100' }
   */
  private convertMetaDataToObject(metaData: any[]): any {
    if (!Array.isArray(metaData)) {
      console.log('⚠️ [MetaData] Não é array, retornando objeto vazio');
      console.log(typeof metaData)
      return {};
    }
    
    const metaObject: any = {};
    let hasBaseCurrency = false;
    
    for (const item of metaData) {
      if (item.key && item.value !== undefined) {
        metaObject[item.key] = item.value;
        
        // Verificar se tem o campo importante de conversão USD
        if (item.key === '_wccs_total_in_base_currency') {
          hasBaseCurrency = true;
          console.log(`✅ [MetaData] Encontrado _wccs_total_in_base_currency: ${item.value}`);
        }
      }
    }
    
    if (!hasBaseCurrency && metaData.length > 0) {
      console.log(`⚠️ [MetaData] Pedido SEM _wccs_total_in_base_currency (${metaData.length} metadados processados)`);
    }
    
    return metaObject;
  }

  /**
   * Processa itens do pedido
   */
  private async processOrderItems(orderId: number, lineItems: any[]): Promise<void> {
    try {
      for (const item of lineItems) {
        // Verificar se item já existe
        const existingItem = await this.prisma.orderItem.findFirst({
          where: {
            orderId: orderId,
            externalId: item.id.toString()
          }
        });

        // Converter metaData
        const convertedMetaData = item.meta_data ? this.convertMetaDataToObject(item.meta_data) : null;
        
        console.log(`💾 [SAVE] Item ${item.id} - ${item.name}`);
        console.log(`   - Tem meta_data? ${item.meta_data ? 'SIM' : 'NÃO'}`);
        console.log(`   - É array? ${Array.isArray(item.meta_data)}`);
        console.log(`   - Tamanho: ${item.meta_data?.length || 0}`);
        console.log(`   - Convertido:`, convertedMetaData ? JSON.stringify(convertedMetaData).substring(0, 200) : 'NULL');
        
        const itemData = {
          orderId: orderId,
          externalId: item.id.toString(),
          productId: item.product_id?.toString() || null,
          variationId: item.variation_id?.toString() || null,
          name: item.name || '',
          quantity: parseInt(item.quantity || '1'),
          price: parseFloat(item.price || '0'),
          total: parseFloat(item.total || '0'),
          subtotal: parseFloat(item.subtotal || '0'),
          taxTotal: parseFloat(item.total_tax || '0'),
          sku: item.sku || null,
          metaData: convertedMetaData,
          ncmCode: this.extractMetaValue(item.meta_data, '_ncm') || this.extractMetaValue(item.meta_data, '_ncm_code') || null,
          rawData: item
        };

        if (existingItem) {
          await this.prisma.orderItem.update({
            where: { id: existingItem.id },
            data: itemData
          });
        } else {
          await this.prisma.orderItem.create({
            data: itemData
          });
        }
      }
    } catch (error) {
      console.error('Erro ao processar itens do pedido:', error);
    }
  }


  /**
   * Retorna status atual da sincronização
   */
  public getSyncStatus(): { isRunning: boolean; schedulerActive: boolean } {
    return {
      isRunning: SyncSchedulerService.syncInProgress,
      schedulerActive: this.cronJob !== null
    };
  }

  /**
   * Registra início de uma sincronização
   */
  private async logSyncStart(type: 'automatic' | 'manual'): Promise<void> {
    try {
      await prisma.syncHistory.create({
        data: {
          type,
          status: 'running',
          startTime: new Date(),
          details: JSON.stringify({
            triggeredBy: type,
            timestamp: new Date().toISOString()
          })
        }
      });
    } catch (error) {
      console.error('Erro ao registrar início da sincronização:', error);
    }
  }

  /**
   * Registra fim de uma sincronização
   */
  private async logSyncEnd(status: 'completed' | 'failed', errorMessage: string | null): Promise<void> {
    try {
      // Busca a última sincronização em execução
      const lastSync = await prisma.syncHistory.findFirst({
        where: { status: 'running' },
        orderBy: { startTime: 'desc' }
      });

      if (lastSync) {
        const endTime = new Date();
        const duration = endTime.getTime() - lastSync.startTime.getTime();

        await prisma.syncHistory.update({
          where: { id: lastSync.id },
          data: {
            status,
            endTime,
            duration,
            errorMessage,
            details: JSON.stringify({
              ...JSON.parse(lastSync.details as string || '{}'),
              completedAt: endTime.toISOString(),
              durationMs: duration
            })
          }
        });
      }
    } catch (error) {
      console.error('Erro ao registrar fim da sincronização:', error);
    }
  }

  /**
   * Retorna histórico de sincronizações
   */
  public async getSyncHistory(limit: number = 20): Promise<any[]> {
    try {
      return await prisma.syncHistory.findMany({
        orderBy: { startTime: 'desc' },
        take: limit
      });
    } catch (error) {
      console.error('Erro ao buscar histórico de sincronizações:', error);
      return [];
    }
  }
}

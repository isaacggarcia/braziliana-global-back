import { createWooCommerceConnection, wooCommerceConnections } from '../config/woocommerce';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';

export interface SyncResult {
  store: string;
  syncedCount: number;
  skippedCount: number;
  errorCount: number;
  lastOrderId?: string;
  errors?: string[];
}

export interface OrderMetadata {
  [key: string]: string;
}

export interface ProcessedOrderItem {
  order_item_id: number;
  order_id: number;
  order_item_name: string;
  order_item_type: string;
  meta: OrderMetadata;
}

export class EnhancedSyncService {
  /**
   * Processar metadados do pedido
   */
  private processOrderMetadata(metaDataString: string): Record<string, any> {
    const metaData: Record<string, any> = {};
    
    if (!metaDataString) return metaData;
    
    const pairs = metaDataString.split('||');
    for (const pair of pairs) {
      const [key, value] = pair.split(':');
      if (key && key.trim()) {
        metaData[key.trim()] = value || '';
      }
    }
    
    return metaData;
  }

  /**
   * Parse JSON safely with error handling
   */
  private safeJsonParse(jsonString: string): any {
    try {
      return typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
    } catch (error) {
      return jsonString; // Return original string if parsing fails
    }
  }

  /**
   * Buscar itens do pedido com todos os metadados
   */
  private async getOrderItems(connection: any, orderId: number): Promise<ProcessedOrderItem[]> {
    const [items] = await connection.execute(`
      SELECT 
        oi.order_item_id,
        oi.order_id,
        oi.order_item_name,
        oi.order_item_type,
        GROUP_CONCAT(
          CONCAT(oim.meta_key, ':', COALESCE(oim.meta_value, '')) 
          SEPARATOR '||'
        ) as meta_data
      FROM wp_woocommerce_order_items oi
      LEFT JOIN wp_woocommerce_order_itemmeta oim ON oi.order_item_id = oim.order_item_id
      WHERE oi.order_id = ?
      GROUP BY oi.order_item_id
    `, [orderId]);

    return (items as any[]).map(item => ({
      ...item,
      meta: this.processOrderMetadata(item.meta_data || '')
    }));
  }

  /**
   * Buscar dados completos do usuário
   */
  private async getUserData(connection: any, userId: string): Promise<any> {
    if (!userId) return null;

    const [userData] = await connection.execute(`
      SELECT 
        u.ID,
        u.user_login,
        u.user_email,
        u.user_registered,
        u.display_name,
        GROUP_CONCAT(
          CONCAT(um.meta_key, ':', COALESCE(um.meta_value, '')) 
          SEPARATOR '||'
        ) as user_meta
      FROM wp_users u
      LEFT JOIN wp_usermeta um ON u.ID = um.user_id
      WHERE u.ID = ?
      GROUP BY u.ID
    `, [userId]);

    if ((userData as any[]).length === 0) return null;

    const user = (userData as any[])[0];
    return {
      ...user,
      meta: this.processOrderMetadata(user.user_meta || '')
    };
  }

  /**
   * Criar ou atualizar suite
   */
  private async createOrUpdateSuite(suiteNumber: string, storeId: number): Promise<any> {
    if (!suiteNumber) return null;

    let suite = await prisma.suite.findFirst({
      where: { numero: suiteNumber, storeId }
    });

    if (!suite) {
      suite = await prisma.suite.create({
        data: {
          numero: suiteNumber,
          storeId,
          status: 'ativa'
        }
      });
    }

    return suite;
  }

  /**
   * Criar ou atualizar fornecedor
   */
  private async createOrUpdateSupplier(supplierName: string, storeId: number): Promise<any> {
    if (!supplierName) return null;

    const supplier = await prisma.productSupplier.findFirst({
      where: { name: supplierName }
    });

    if (!supplier) {
      await prisma.productSupplier.create({
        data: {
          name: supplierName
        }
      });
    }

    return supplier;
  }

  /**
   * Criar novo pedido no banco local com TODOS os metadados
   */
  private async createNewOrder(orderData: any, store: any, connection: any): Promise<any> {
    const metaData = this.processOrderMetadata(orderData.meta_data || '');
    const orderItems = await this.getOrderItems(connection, orderData.ID);
    
    // Buscar dados do usuário se existir
    const userData = metaData._customer_user ? 
      await this.getUserData(connection, metaData._customer_user) : null;

    // Criar ou atualizar suite se existir
    const suiteNumber = metaData._suite || metaData.suite || userData?.meta?.suite;
    const suite = suiteNumber ? await this.createOrUpdateSuite(suiteNumber, store.id) : null;

    const order = await prisma.order.create({
      data: {
        externalId: orderData.ID.toString(),
        storeId: store.id,
        orderNumber: metaData._order_number || null,
        status: orderData.post_status,
        total: parseFloat(metaData._order_total || '0'),
        subtotal: parseFloat(metaData._order_subtotal || '0'),
        taxTotal: parseFloat(metaData._order_tax || '0'),
        shippingTotal: parseFloat(metaData._order_shipping || '0'),
        currency: metaData._order_currency || 'USD',
        customerEmail: metaData._billing_email || null,
        customerPhone: metaData._billing_phone || null,
        billingAddress: JSON.stringify({
          firstName: metaData._billing_first_name || '',
          lastName: metaData._billing_last_name || '',
          company: metaData._billing_company || '',
          address1: metaData._billing_address_1 || '',
          address2: metaData._billing_address_2 || '',
          city: metaData._billing_city || '',
          state: metaData._billing_state || '',
          postcode: metaData._billing_postcode || '',
          country: metaData._billing_country || '',
        }),
        shippingAddress: JSON.stringify({
          firstName: metaData._shipping_first_name || '',
          lastName: metaData._shipping_last_name || '',
          company: metaData._shipping_company || '',
          address1: metaData._shipping_address_1 || '',
          address2: metaData._shipping_address_2 || '',
          city: metaData._shipping_city || '',
          state: metaData._shipping_state || '',
          postcode: metaData._shipping_postcode || '',
          country: metaData._shipping_country || '',
        }),
        paymentMethod: metaData._payment_method || null,
        paymentMethodTitle: metaData._payment_method_title || null,
        transactionId: metaData._transaction_id || null,
        dateCreated: new Date(orderData.post_date),
        dateModified: new Date(orderData.post_modified),
        // Enhanced WooCommerce metadata fields
        type: metaData._order_type || 'shop_order',
        parentOrderId: metaData._parent_order_id || null,
        orderKey: metaData._order_key || null,
        cartHash: metaData._cart_hash || null,
        ipAddress: metaData._customer_ip_address || null,
        userAgent: metaData._customer_user_agent || null,
        customerNote: metaData._order_comments || null,
        stockReduced: metaData._order_stock_reduced === 'yes',
        downloadPermissionGranted: metaData._download_permissions_granted === 'yes',
        newOrderEmailSent: metaData._new_order_email_sent === 'yes',
        recordedSales: metaData._recorded_sales === 'yes',
        pricesIncludeTax: metaData._prices_include_tax === 'yes',
        couponUsagesCounted: metaData._recorded_coupon_usage_counts === 'yes',
        datePaid: metaData._date_paid ? new Date(metaData._date_paid) : null,
        dateCompleted: metaData._date_completed ? new Date(metaData._date_completed) : null,
        customerId: metaData._customer_user || null,
        billingFirstName: metaData._billing_first_name || null,
        billingLastName: metaData._billing_last_name || null,
        billingCompany: metaData._billing_company || null,
        billingAddress1: metaData._billing_address_1 || null,
        billingAddress2: metaData._billing_address_2 || null,
        billingCity: metaData._billing_city || null,
        billingState: metaData._billing_state || null,
        billingPostcode: metaData._billing_postcode || null,
        billingCountry: metaData._billing_country || null,
        billingEmail: metaData._billing_email || null,
        billingPhone: metaData._billing_phone || null,
        billingCpf: metaData._billing_cpf || metaData.billing_cpf || userData?.meta?.billing_cpf || null,
        shippingFirstName: metaData._shipping_first_name || null,
        shippingLastName: metaData._shipping_last_name || null,
        shippingCompany: metaData._shipping_company || null,
        shippingAddress1: metaData._shipping_address_1 || null,
        shippingAddress2: metaData._shipping_address_2 || null,
        shippingCity: metaData._shipping_city || null,
        shippingState: metaData._shipping_state || null,
        shippingPostcode: metaData._shipping_postcode || null,
        shippingCountry: metaData._shipping_country || null,
        shippingCpf: metaData._shipping_cpf || metaData.shipping_cpf || null,
        discountTotal: parseFloat(metaData._cart_discount || '0'),
        discountTax: parseFloat(metaData._cart_discount_tax || '0'),
        shippingTax: parseFloat(metaData._order_shipping_tax || '0'),
        totalTax: parseFloat(metaData._order_tax || '0'),
        createdVia: metaData._created_via || null,
        woocommerceVersion: metaData._wc_version || null,
        // Dados específicos do sistema
        suite: suiteNumber || null,
        suiteId: suite?.id || null,
        redirecionamentoId: metaData._redirecionamento_id || null,
        diasAtraso: metaData._dias_atraso ? parseInt(metaData._dias_atraso) : null,
        totalWeight: metaData._total_weight ? parseFloat(metaData._total_weight) : null,
        taxPaymentMethod: metaData._tax_payment_method || null,
        trackingCode: metaData._tracking_code || null,
        deliveryDate: metaData._delivery_date ? new Date(metaData._delivery_date) : null,
        pickupDate: metaData._pickup_date ? new Date(metaData._pickup_date) : null,
        
        // Metadados completos consolidados
        extendedMetadata: {
          // Campos de billing completos
          billingBirthdate: metaData._billing_birthdate || null,
          billingNumber: metaData._billing_number || null,
          billingNeighborhood: metaData._billing_neighborhood || null,
          billingCellphone: metaData._billing_cellphone || null,
          billingAddressIndex: metaData._billing_address_index || null,
          
          // Campos de shipping completos
          shippingNumber: metaData._shipping_number || null,
          shippingNeighborhood: metaData._shipping_neighborhood || null,
          shippingAddressIndex: metaData._shipping_address_index || null,
          
          // Campos de atribuição e tracking
          wcOrderAttributionSourceType: metaData._wc_order_attribution_source_type || null,
          wcOrderAttributionSource: metaData._wc_order_attribution_source || null,
          wcOrderAttributionMedium: metaData._wc_order_attribution_medium || null,
          wcOrderAttributionCampaign: metaData._wc_order_attribution_campaign || null,
          wcOrderAttributionContent: metaData._wc_order_attribution_content || null,
          wcOrderAttributionTerm: metaData._wc_order_attribution_term || null,
          wcOrderAttributionUtmSource: metaData._wc_order_attribution_utm_source || null,
          wcOrderAttributionUtmMedium: metaData._wc_order_attribution_utm_medium || null,
          wcOrderAttributionUtmCampaign: metaData._wc_order_attribution_utm_campaign || null,
          wcOrderAttributionUtmContent: metaData._wc_order_attribution_utm_content || null,
          wcOrderAttributionUtmTerm: metaData._wc_order_attribution_utm_term || null,
          
          // Campos de entrega e logística
          shippingMethodTitle: metaData._shipping_method_title || null,
          deliveryStatus: metaData._delivery_status || null,
          containerNumber: metaData._container_number || null,
          containerType: metaData._container_type || null,
          warehouseLocation: metaData._warehouse_location || null,
          trackingProvider: metaData._tracking_provider || null,
          
          // Campos fiscais e tributários
          taxData: metaData._tax_data ? this.safeJsonParse(metaData._tax_data) : null,
          cfopCode: metaData._cfop_code || null,
          ncmCode: metaData._ncm_code || metaData._ncm || null,
          icmsRate: metaData._icms_rate ? parseFloat(metaData._icms_rate) : null,
          ipiRate: metaData._ipi_rate ? parseFloat(metaData._ipi_rate) : null,
          pisRate: metaData._pis_rate ? parseFloat(metaData._pis_rate) : null,
          cofinsRate: metaData._cofins_rate ? parseFloat(metaData._cofins_rate) : null,
          taxClass: metaData._tax_class || null,
          taxStatus: metaData._tax_status || null,
          
          // Campos de declaração e documentos
          invoiceNumber: metaData._invoice_number || null,
          invoiceDate: metaData._invoice_date ? new Date(metaData._invoice_date) : null,
          declarationNumber: metaData._declaration_number || null,
          declarationType: metaData._declaration_type || null,
          customsValue: metaData._customs_value ? parseFloat(metaData._customs_value) : null,
          customsDescription: metaData._customs_description || null,
          commercialInvoice: metaData._commercial_invoice || null,
          packingList: metaData._packing_list || null,
          
          // Campos de correios e transportadoras
          correiosTracking: metaData._correios_tracking || null,
          correiosService: metaData._correios_service || null,
          upsTracking: metaData._ups_tracking || null,
          upsService: metaData._ups_service || null,
          fedexTracking: metaData._fedex_tracking || null,
          fedexService: metaData._fedex_service || null,
          dhlTracking: metaData._dhl_tracking || null,
          dhlService: metaData._dhl_service || null,
          
          // Campos de dimensões e peso
          totalVolume: metaData._total_volume ? parseFloat(metaData._total_volume) : null,
          packageDimensions: metaData._package_dimensions ? this.safeJsonParse(metaData._package_dimensions) : null,
          packageCount: metaData._package_count ? parseInt(metaData._package_count) : null,
          packageType: metaData._package_type || null,
          
          // Campos de pagamento avançados
          stripeCustomerId: metaData._stripe_customer_id || null,
          stripePaymentIntent: metaData._stripe_payment_intent || null,
          mercadopagoPaymentId: metaData._mercadopago_payment_id || null,
          paypalTransactionId: metaData._paypal_transaction_id || null,
          pixKey: metaData._pix_key || null,
          boletoNumber: metaData._boleto_number || null,
          installments: metaData._installments ? parseInt(metaData._installments) : null,
          installmentFee: metaData._installment_fee ? parseFloat(metaData._installment_fee) : null,
          
          // Campos de análise e relatórios
          orderSource: metaData._order_source || null,
          customerType: metaData._customer_type || null,
          salesRep: metaData._sales_rep || null,
          commissionRate: metaData._commission_rate ? parseFloat(metaData._commission_rate) : null,
          profitMargin: metaData._profit_margin ? parseFloat(metaData._profit_margin) : null,
          costBasis: metaData._cost_basis ? parseFloat(metaData._cost_basis) : null,
          analyticsData: metaData._analytics_data ? this.safeJsonParse(metaData._analytics_data) : null,
          
          // Campos de integração
          erpSyncStatus: metaData._erp_sync_status || null,
          erpOrderId: metaData._erp_order_id || null,
          crmContactId: metaData._crm_contact_id || null,
          marketplaceOrderId: metaData._marketplace_order_id || null,
          externalOrderRef: metaData._external_order_ref || null,
          
          // Campos de auditoria
          versionHistory: metaData._version_history ? this.safeJsonParse(metaData._version_history) : null,
          auditLog: metaData._audit_log ? this.safeJsonParse(metaData._audit_log) : null,
          
          // Campos específicos do Brasil
          isVatExempt: metaData.is_vat_exempt === 'yes',
          wccsShopCurrency: metaData._wccs_shop_currency || null,
          wccsBaseCurrency: metaData._wccs_base_currency || null,
          acceptProductReplacement: metaData._accept_product_replacement === 'yes'
        },
        rawData: JSON.stringify({
          orderData,
          metaData,
          userData,
          items: orderItems
        })
      },
    });

    // Criar itens do pedido com metadados completos
    for (const item of orderItems) {
      if (item.order_item_type === 'line_item') {
        // Criar ou atualizar fornecedor se existir
        const supplier = item.meta._fornecedor ? 
          await this.createOrUpdateSupplier(item.meta._fornecedor, store.id) : null;

        await prisma.orderItem.create({
          data: {
            orderId: order.id,
            externalId: item.order_item_id.toString(),
            name: item.order_item_name,
            quantity: parseInt(item.meta._qty || '1'),
            price: parseFloat(item.meta._line_total || '0'),
            total: parseFloat(item.meta._line_total || '0'),
            taxTotal: parseFloat(item.meta._line_tax || '0'),
            productId: item.meta._product_id || null,
            variationId: item.meta._variation_id || null,
            sku: item.meta._sku || null,
            weight: item.meta._weight ? parseFloat(item.meta._weight) : null,
            metaData: JSON.stringify(item.meta),
            // Enhanced product metadata fields
            productType: item.meta._product_type || 'simple',
            regularPrice: item.meta._regular_price ? parseFloat(item.meta._regular_price) : null,
            salePrice: item.meta._sale_price ? parseFloat(item.meta._sale_price) : null,
            taxClass: item.meta._tax_class || null,
            taxStatus: item.meta._tax_status || 'taxable',
            stockQuantity: item.meta._stock ? parseInt(item.meta._stock) : null,
            stockStatus: item.meta._stock_status || 'instock',
            manageStock: item.meta._manage_stock === 'yes',
            backorders: item.meta._backorders || 'no',
            virtual: item.meta._virtual === 'yes',
            downloadable: item.meta._downloadable === 'yes',
            dimensions: {
              length: item.meta._length ? parseFloat(item.meta._length) : null,
              width: item.meta._width ? parseFloat(item.meta._width) : null,
              height: item.meta._height ? parseFloat(item.meta._height) : null
            },
            imageId: item.meta._thumbnail_id || null,
            galleryImageIds: item.meta._product_image_gallery ? 
              (item.meta._product_image_gallery.includes(',') ? 
                item.meta._product_image_gallery.split(',') : 
                [item.meta._product_image_gallery]) : undefined,
            attributes: item.meta._product_attributes ? 
              this.safeJsonParse(item.meta._product_attributes) : undefined,
            variationData: item.meta._variation_data || undefined,
            categoryIds: item.meta._product_categories ? 
              (typeof item.meta._product_categories === 'string' ? 
                item.meta._product_categories.split(',') : 
                item.meta._product_categories) : undefined,
            tagIds: item.meta._product_tags ? 
              (typeof item.meta._product_tags === 'string' ? 
                item.meta._product_tags.split(',') : 
                item.meta._product_tags) : undefined,
            shippingClass: item.meta._product_shipping_class || null,
            shippingRequired: item.meta._needs_shipping !== 'no',
            // Brazil-specific fiscal fields
            ncmCode: item.meta._ncm_code || item.meta._ncm || null,
            cfopCode: item.meta._cfop_code || null,
            icmsRate: item.meta._icms_rate ? parseFloat(item.meta._icms_rate) : null,
            ipiRate: item.meta._ipi_rate ? parseFloat(item.meta._ipi_rate) : null,
            pisRate: item.meta._pis_rate ? parseFloat(item.meta._pis_rate) : null,
            cofinsRate: item.meta._cofins_rate ? parseFloat(item.meta._cofins_rate) : null,
            // Dados específicos do sistema
            foto: item.meta._foto || null,
            recebimento: item.meta._recebimento ? new Date(item.meta._recebimento) : null,
            fornecedor: item.meta._fornecedor || null,
            fornecedorId: supplier?.id || null,
            descricaoCompleta: item.meta._descricao || null,
            statusItem: item.meta._status || null,
            // Complete raw data
            rawData: JSON.stringify(item)
          },
        });
      }
    }

    // Criar ou atualizar cliente WooCommerce se existir
    if (userData) {
      await this.createOrUpdateWooCustomer(userData, store.id, suite?.id);
    }

    return order;
  }

  /**
   * Criar ou atualizar cliente WooCommerce
   */
  private async createOrUpdateWooCustomer(userData: any, storeId: number, suiteId?: number): Promise<any> {
    const existingCustomer = await prisma.wooCustomer.findFirst({
      where: {
        externalId: userData.ID.toString(),
        storeId
      }
    });

    const customerData = {
      email: userData.user_email,
      username: userData.user_login,
      displayName: userData.display_name,
      firstName: userData.meta.first_name || null,
      lastName: userData.meta.last_name || null,
      phone: userData.meta.billing_phone || null,
      cpf: userData.meta.billing_cpf || null,
      suite: userData.meta.suite || null,
      suiteId: suiteId || null,
      numeroSuite: userData.meta._numero_suite || null,
      subscriptionIds: userData.meta._wcs_subscription_ids_cache ? 
        this.safeJsonParse(userData.meta._wcs_subscription_ids_cache) : undefined,
      registrationData: userData.meta._crb_reg_ ? 
        this.safeJsonParse(userData.meta._crb_reg_) : undefined,
      dateCreated: new Date(userData.user_registered),
      metadata: JSON.stringify(userData.meta),
      rawData: JSON.stringify(userData)
    };

    if (existingCustomer) {
      return await prisma.wooCustomer.update({
        where: { id: existingCustomer.id },
        data: customerData
      });
    } else {
      return await prisma.wooCustomer.create({
        data: {
          externalId: userData.ID.toString(),
          storeId,
          ...customerData
        }
      });
    }
  }

  /**
   * Sincronização completa com todos os metadados
   */
  async syncOrdersFromStoreComplete(
    storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO',
    batchSize: number = 50,
    sinceDate?: Date
  ): Promise<SyncResult> {
    
    // Buscar ou criar loja no banco local
    let store = await prisma.store.findUnique({
      where: { identifier: storeIdentifier }
    });
    
    if (!store) {
      store = await prisma.store.create({
        data: {
          name: `Loja ${storeIdentifier}`,
          identifier: storeIdentifier,
          dbHost: wooCommerceConnections[storeIdentifier].host,
          dbPort: wooCommerceConnections[storeIdentifier].port,
          dbName: wooCommerceConnections[storeIdentifier].database,
          dbUser: wooCommerceConnections[storeIdentifier].user,
          dbPassword: wooCommerceConnections[storeIdentifier].password,
        },
      });
    }
    
    const result: SyncResult = {
      store: store.name,
      syncedCount: 0,
      skippedCount: 0,
      errorCount: 0,
      errors: []
    };
    
    try {
      // Conectar ao banco WooCommerce
      const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);
      
      // Determinar ponto de partida para sincronização
      const lastOrder = await prisma.order.findFirst({
        where: { storeId: store.id },
        orderBy: { externalId: 'desc' },
      });
      
      const lastExternalId = lastOrder ? parseInt(lastOrder.externalId) : 0;
      const syncSince = sinceDate || store.lastSync || new Date('2024-01-01');
      
      // Query otimizada para buscar apenas pedidos novos/atualizados
      const [orders] = await connection.execute(`
        SELECT 
          p.ID,
          p.post_status,
          p.post_date,
          p.post_modified,
          GROUP_CONCAT(
            CONCAT(pm.meta_key, ':', COALESCE(pm.meta_value, '')) 
            SEPARATOR '||'
          ) as meta_data
        FROM wp_posts p
        LEFT JOIN wp_postmeta pm ON p.ID = pm.post_id
        WHERE p.post_type = 'shop_order'
        AND (
          p.ID > ? OR 
          p.post_modified >= ?
        )
        GROUP BY p.ID
        ORDER BY p.ID ASC
        LIMIT ?
      `, [lastExternalId, syncSince.toISOString().slice(0, 19).replace('T', ' '), batchSize]);
      
      // Processar pedidos em lotes
      for (const orderData of orders as any[]) {
        try {
          // Verificar se pedido já existe
          const existingOrder = await prisma.order.findFirst({
            where: {
              externalId: orderData.ID.toString(),
              storeId: store.id
            }
          });

          if (existingOrder) {
            result.skippedCount++;
          } else {
            // Criar novo pedido
            await this.createNewOrder(orderData, store, connection);
            result.syncedCount++;
          }
        } catch (error: any) {
          result.errorCount++;
          result.errors?.push(`Erro no pedido ${orderData.ID}: ${error.message}`);
        }
      }

      // Atualizar timestamp da última sincronização
      await prisma.store.update({
        where: { id: store.id },
        data: { lastSync: new Date() }
      });

      // Log da atividade
      await logActivity({
        action: 'sync_orders_complete',
        entity: 'store',
        entityId: store.id.toString(),
        description: `Sincronização completa: ${result.syncedCount} novos, ${result.skippedCount} atualizados, ${result.errorCount} erros para loja ${storeIdentifier}`
      });

      await connection.end();
      return result;

    } catch (error: any) {
      result.errorCount++;
      result.errors?.push(error.message);
      return result;
    }
  }

  /**
   * Sincroniza todas as lojas ativas
   */
  async syncCompleteAll(): Promise<SyncResult[]> {
    const stores = await prisma.store.findMany({
      where: { isActive: true }
    });

    const results: SyncResult[] = [];

    for (const store of stores) {
      try {
        const result = await this.syncOrdersFromStoreComplete(store.identifier as 'BR' | 'US' | 'REDIRECIONAMENTO');
        results.push(result);
      } catch (error: any) {
        results.push({
          store: store.identifier,
          syncedCount: 0,
          skippedCount: 0,
          errorCount: 1,
          errors: [error.message]
        });
      }
    }

    return results;
  }
}

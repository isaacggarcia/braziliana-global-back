import { createWooCommerceConnection, wooCommerceConnections } from '../config/woocommerce';
import { prisma } from '../config/database';
import { logActivity } from '../utils/logger';
import { env } from '../config/env';

export interface WooCommerceOrder {
  ID: number;
  post_status: string;
  post_date: string;
  post_modified: string;
  meta: Record<string, any>;
  items: WooCommerceOrderItem[];
}

export interface WooCommerceOrderItem {
  order_item_id: number;
  order_id: number;
  order_item_name: string;
  order_item_type: string;
  meta: Record<string, any>;
}

export interface SyncResult {
  store: string;
  syncedCount: number;
  skippedCount: number;
  errorCount: number;
  lastOrderId?: string;
  errors?: string[];
}

export class WooCommerceService {
  /**
   * Obter configuração da loja
   */
  private getStoreConfig(storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO') {
    const configs = {
      BR: {
        host: env.WC_BR_HOST || '46.202.150.20',
        port: '3306',
        database: env.WC_BR_DATABASE || 'brazilianashop-br',
        user: env.WC_BR_USER || 'brazilianashop-br',
        password: env.WC_BR_PASSWORD || 'y7mvUefcN7Np0ZNqMZuE',
      },
      US: {
        host: env.WC_US_HOST || '31.97.167.173',
        port: '3306',
        database: env.WC_US_DATABASE || 'brazilianashop-us',
        user: env.WC_US_USER || 'brazilianashop-us',
        password: env.WC_US_PASSWORD || '486KCSytYGRFcI5X7kdB',
      },
      REDIRECIONAMENTO: {
        host: env.WC_REDIRECIONAMENTO_HOST || '31.97.167.173',
        port: '3306',
        database: env.WC_REDIRECIONAMENTO_DATABASE || 'brazilianashop-redirecionamento',
        user: env.WC_REDIRECIONAMENTO_USER || 'brazilianashop-redirecionamento',
        password: env.WC_REDIRECIONAMENTO_PASSWORD || 'YroefbIDNe9gC3WPUO73',
      },
    };
    return configs[storeIdentifier];
  }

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
   * Buscar metadados do produto
   */
  private async getProductMetadata(connection: any, productId: string | null): Promise<any> {
    if (!productId) return null;
    
    try {
      const [productMeta] = await connection.execute(`
        SELECT 
          pm.meta_key,
          pm.meta_value
        FROM wp_postmeta pm
        WHERE pm.post_id = ?
        AND pm.meta_key IN (
          '_product_type', '_regular_price', '_sale_price', '_tax_class', '_tax_status',
          '_stock_quantity', '_stock_status', '_backorders', '_low_stock_amount',
          '_sold_individually', '_manage_stock', '_virtual', '_downloadable',
          '_download_limit', '_download_expiry', '_product_image_gallery',
          '_product_attributes', '_default_attributes', '_shipping_class_id',
          '_length', '_width', '_height', '_weight',
          '_ncm', '_cfop', '_icms_rate', '_ipi_rate', '_pis_rate', '_cofins_rate'
        )
      `, [productId]);
      
      const metadata: any = {};
      for (const meta of productMeta as any[]) {
        const key = meta.meta_key.replace('_', '');
        metadata[key] = meta.meta_value;
      }
      
      // Buscar imagem destacada
      const [thumbnail] = await connection.execute(`
        SELECT pm.meta_value as thumbnail_id
        FROM wp_postmeta pm
        WHERE pm.post_id = ? AND pm.meta_key = '_thumbnail_id'
      `, [productId]);
      
      if ((thumbnail as any[]).length > 0) {
        const thumbnailId = (thumbnail as any[])[0].thumbnail_id;
        const [imageUrl] = await connection.execute(`
          SELECT guid as image_url
          FROM wp_posts
          WHERE ID = ?
        `, [thumbnailId]);
        
        if ((imageUrl as any[]).length > 0) {
          metadata.featured_image = (imageUrl as any[])[0].image_url;
        }
      }
      
      // Buscar categorias
      const [categories] = await connection.execute(`
        SELECT t.name, t.slug
        FROM wp_term_relationships tr
        JOIN wp_term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
        JOIN wp_terms t ON tt.term_id = t.term_id
        WHERE tr.object_id = ? AND tt.taxonomy = 'product_cat'
      `, [productId]);
      
      metadata.categories = JSON.stringify(categories);
      
      // Buscar tags
      const [tags] = await connection.execute(`
        SELECT t.name, t.slug
        FROM wp_term_relationships tr
        JOIN wp_term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
        JOIN wp_terms t ON tt.term_id = t.term_id
        WHERE tr.object_id = ? AND tt.taxonomy = 'product_tag'
      `, [productId]);
      
      metadata.tags = JSON.stringify(tags);
      
      return metadata;
    } catch (error) {
      console.error(`Erro ao buscar metadados do produto ${productId}:`, error);
      return null;
    }
  }

  /**
   * Buscar itens do pedido
   */
  private async getOrderItems(connection: any, orderId: number): Promise<WooCommerceOrderItem[]> {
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
   * Criar novo pedido no banco local
   */
  private async createNewOrder(orderData: any, store: any, connection: any): Promise<any> {
    const metaData = this.processOrderMetadata(orderData.meta_data || '');
    const orderItems = await this.getOrderItems(connection, orderData.ID);

    // Log para debug
    console.log(`📦 Criando pedido ${orderData.ID} da loja ${store.identifier}`);
    console.log(`   Itens encontrados: ${orderItems.length}`);

    const order = await prisma.order.create({
      data: {
        externalId: orderData.ID.toString(),
        storeId: store.id,
        orderNumber: metaData._order_number || orderData.ID.toString(),
        status: orderData.post_status,
        total: parseFloat(metaData._order_total || '0') || 0,
        subtotal: parseFloat(metaData._cart_subtotal || metaData._order_subtotal || '0') || 0,
        taxTotal: parseFloat(metaData._order_tax || '0') || 0,
        shippingTotal: parseFloat(metaData._order_shipping || '0') || 0,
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
        rawData: JSON.stringify(metaData),
        extendedMetadata: metaData, // Salvar como objeto, não string
        // Extended WooCommerce metadata fields
        type: metaData._order_type || 'shop_order',
        parentOrderId: metaData._parent_id || null,
        orderKey: metaData._order_key || null,
        cartHash: metaData._cart_hash || null,
        ipAddress: metaData._customer_ip_address || null,
        userAgent: metaData._customer_user_agent || null,
        customerNote: metaData._order_comments || null,
        // Status flags - commented out fields not in schema
        // isPaid: metaData._paid_date ? true : false,
        // needsPayment: metaData._order_total && parseFloat(metaData._order_total) > 0 && !metaData._paid_date,
        // needsProcessing: orderData.post_status === 'wc-processing',
        // needsShipping: metaData._order_shipping && parseFloat(metaData._order_shipping) > 0,
        // isDownloadPermitted: metaData._download_permissions_granted === 'yes',
        // Dates
        datePaid: metaData._paid_date ? new Date(metaData._paid_date) : null,
        dateCompleted: metaData._completed_date ? new Date(metaData._completed_date) : null,
        // Payment details - commented out fields not in schema
        // paymentUrl: metaData._payment_url || null,
        // paymentToken: metaData._payment_token || null,
        // Discount and coupon info
        discountTotal: parseFloat(metaData._cart_discount || '0'),
        discountTax: parseFloat(metaData._cart_discount_tax || '0'),
        // couponLines: metaData._coupon_lines || null, // Field not in schema
        // Customer details - commented out fields not in schema
        // customerId: metaData._customer_id || null,
        // customerFirstName: metaData._billing_first_name || null,
        // customerLastName: metaData._billing_last_name || null,
        // customerCompany: metaData._billing_company || null,
        // Raw WooCommerce data for future reference
      },
    });

    // Criar itens do pedido com metadados completos
    console.log(`   Processando ${orderItems.length} itens...`);
    let itemsCreated = 0;
    
    for (const item of orderItems) {
      if (item.order_item_type === 'line_item') {
        // Buscar dados do produto para metadados adicionais
        const productData = await this.getProductMetadata(connection, item.meta._product_id);
        
        const quantity = parseInt(item.meta._qty || '1') || 1;
        const lineTotal = parseFloat(item.meta._line_total || '0') || 0;
        const lineTax = parseFloat(item.meta._line_tax || '0') || 0;
        const lineSubtotal = parseFloat(item.meta._line_subtotal || item.meta._line_total || '0') || 0;
        
        // Calcular preço unitário correto
        const unitPrice = quantity > 0 ? lineSubtotal / quantity : 0;
        
        console.log(`      Item: ${item.order_item_name} - Qtd: ${quantity} - Preço Unit: ${unitPrice.toFixed(2)} - Total: ${lineTotal.toFixed(2)}`);
        
        await prisma.orderItem.create({
          data: {
            orderId: order.id,
            externalId: item.order_item_id.toString(),
            name: item.order_item_name,
            quantity: quantity,
            price: unitPrice,
            subtotal: lineSubtotal,
            total: lineTotal,
            taxTotal: lineTax,
            productId: item.meta._product_id || null,
            variationId: item.meta._variation_id || null,
            sku: item.meta._sku || productData?.sku || null,
            weight: productData?.weight ? parseFloat(productData.weight) : (item.meta._weight ? parseFloat(item.meta._weight) : null),
            metaData: JSON.stringify(item.meta) as any,
            // Extended product metadata
            productType: productData?.product_type || 'simple',
            regularPrice: productData?.regular_price ? parseFloat(productData.regular_price) : null,
            salePrice: productData?.sale_price ? parseFloat(productData.sale_price) : null,
            taxClass: productData?.tax_class || null,
            taxStatus: productData?.tax_status || 'taxable',
            stockQuantity: productData?.stock_quantity ? parseInt(productData.stock_quantity) : null,
            stockStatus: productData?.stock_status || 'instock',
            backorders: productData?.backorders || 'no',
            // lowStockAmount: productData?.low_stock_amount ? parseInt(productData.low_stock_amount) : null, // Field not in schema
            // soldIndividually: productData?.sold_individually === 'yes', // Field not in schema
            manageStock: productData?.manage_stock === 'yes',
            virtual: productData?.virtual === 'yes',
            downloadable: productData?.downloadable === 'yes',
            // downloadLimit: productData?.download_limit ? parseInt(productData.download_limit) : null, // Field not in schema
            // downloadExpiry: productData?.download_expiry ? parseInt(productData.download_expiry) : null, // Field not in schema
            // Images and gallery - commented out fields not in schema
            // featuredImage: productData?.featured_image || null,
            // productGallery: productData?.product_gallery || null,
            // Attributes and variations - commented out fields not in schema
            // attributes: productData?.attributes || null,
            // defaultAttributes: productData?.default_attributes || null,
            // Categories and tags - commented out fields not in schema
            // categories: productData?.categories || null,
            // tags: productData?.tags || null,
            // Shipping - commented out fields not in schema
            // shippingClass: productData?.shipping_class || null,
            // shippingClassId: productData?.shipping_class_id ? parseInt(productData.shipping_class_id) : null,
            // Dimensions - commented out fields not in schema
            // length: productData?.length ? parseFloat(productData.length) : null,
            // width: productData?.width ? parseFloat(productData.width) : null,
            // height: productData?.height ? parseFloat(productData.height) : null,
            // Brazil-specific fiscal data - commented out fields not in schema
            // ncm: productData?.ncm || null,
            // cfop: productData?.cfop || null,
            // icmsRate: productData?.icms_rate ? parseFloat(productData.icms_rate) : null,
            // ipiRate: productData?.ipi_rate ? parseFloat(productData.ipi_rate) : null,
            // pisRate: productData?.pis_rate ? parseFloat(productData.pis_rate) : null,
            // cofinsRate: productData?.cofins_rate ? parseFloat(productData.cofins_rate) : null,
          },
        });
        itemsCreated++;
      }
    }
    
    console.log(`   ✅ ${itemsCreated} itens criados com sucesso`);

    return order;
  }

  /**
   * Atualizar pedido existente
   */
  private async updateExistingOrder(existingOrder: any, orderData: any, connection: any): Promise<any> {
    const metaData = this.processOrderMetadata(orderData.meta_data || '');
    
    // Verificar se houve mudanças significativas
    const hasChanges = 
      existingOrder.status !== orderData.post_status ||
      new Date(existingOrder.dateModified).getTime() !== new Date(orderData.post_modified).getTime();

    if (!hasChanges) {
      return existingOrder;
    }

    // Atualizar dados do pedido
    const updatedOrder = await prisma.order.update({
      where: { id: existingOrder.id },
      data: {
        status: orderData.post_status,
        total: parseFloat(metaData._order_total || '0'),
        subtotal: parseFloat(metaData._order_subtotal || '0'),
        taxTotal: parseFloat(metaData._order_tax || '0'),
        shippingTotal: parseFloat(metaData._order_shipping || '0'),
        dateModified: new Date(orderData.post_modified),
        rawData: JSON.stringify(metaData),
      },
    });

    return updatedOrder;
  }

  /**
   * Sincronização de pedidos de uma loja específica
   */
  async syncOrdersFromStore(
    storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO',
    limit: number = 50
  ): Promise<SyncResult> {
    const config = this.getStoreConfig(storeIdentifier);
    
    // Buscar ou criar loja no banco local
    let store = await prisma.store.findUnique({
      where: { identifier: storeIdentifier }
    });
    
    if (!store) {
      store = await prisma.store.create({
        data: {
          name: `Loja ${storeIdentifier}`,
          identifier: storeIdentifier,
          dbHost: config.host,
          dbName: config.database,
          dbUser: config.user,
          dbPassword: config.password,
          dbPort: parseInt(config.port, 10),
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
      const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);
      
      // Buscar pedidos mais recentes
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
        GROUP BY p.ID
        ORDER BY p.ID DESC
        LIMIT ?
      `, [limit]);
      
      // Processar cada pedido
      for (const orderData of orders as any[]) {
        try {
          // Verificar se pedido já existe (IMPORTANTE: usar storeId + externalId para evitar duplicatas entre lojas)
          const existingOrder = await prisma.order.findFirst({
            where: {
              AND: [
                { externalId: orderData.ID.toString() },
                { storeId: store.id }
              ]
            }
          });

          if (existingOrder) {
            await this.updateExistingOrder(existingOrder, orderData, connection);
            result.skippedCount++;
          } else {
            await this.createNewOrder(orderData, store, connection);
            result.syncedCount++;
          }
        } catch (error: any) {
          result.errorCount++;
          result.errors?.push(`Erro no pedido ${orderData.ID}: ${error.message}`);
        }
      }

      await connection.end();
      return result;

    } catch (error: any) {
      result.errorCount++;
      result.errors?.push(error.message);
      return result;
    }
  }

  /**
   * Sincronizar todas as lojas
   */
  async syncAllStores(limit: number = 50): Promise<SyncResult[]> {
    const stores: ('BR' | 'US' | 'REDIRECIONAMENTO')[] = ['BR', 'US', 'REDIRECIONAMENTO'];
    const results: SyncResult[] = [];

    for (const storeIdentifier of stores) {
      try {
        const result = await this.syncOrdersFromStore(storeIdentifier, limit);
        results.push(result);
      } catch (error: any) {
        results.push({
          store: storeIdentifier,
          syncedCount: 0,
          skippedCount: 0,
          errorCount: 1,
          errors: [error.message]
        });
      }
    }

    return results;
  }

  /**
   * Sincronizar clientes WooCommerce
   */
  async syncCustomers(storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO', limit: number = 100): Promise<number> {
    const config = this.getStoreConfig(storeIdentifier);
    const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);
    let syncedCount = 0;

    try {
      const store = await prisma.store.findUnique({
        where: { identifier: storeIdentifier }
      });
      
      if (!store) return 0;

      // Buscar usuários WooCommerce
      const [users] = await connection.execute(`
        SELECT 
          u.ID,
          u.user_login,
          u.user_email,
          u.user_registered,
          u.display_name,
          GROUP_CONCAT(
            CONCAT(um.meta_key, ':', COALESCE(um.meta_value, '')) 
            SEPARATOR '||'
          ) as meta_data
        FROM wp_users u
        LEFT JOIN wp_usermeta um ON u.ID = um.user_id
        WHERE um.meta_key IN (
          'first_name', 'last_name', 'billing_first_name', 'billing_last_name',
          'billing_company', 'billing_address_1', 'billing_address_2', 'billing_city',
          'billing_state', 'billing_postcode', 'billing_country', 'billing_phone',
          'shipping_first_name', 'shipping_last_name', 'shipping_company',
          'shipping_address_1', 'shipping_address_2', 'shipping_city',
          'shipping_state', 'shipping_postcode', 'shipping_country',
          'paying_customer', 'last_active'
        )
        GROUP BY u.ID
        ORDER BY u.ID DESC
        LIMIT ?
      `, [limit]);

      for (const userData of users as any[]) {
        const metaData = this.processOrderMetadata(userData.meta_data || '');
        
        await prisma.wooCustomer.upsert({
          where: {
            externalId_storeId: {
              externalId: userData.ID.toString(),
              storeId: store.id
            }
          },
          create: {
            storeId: store.id,
            externalId: userData.ID.toString(),
            email: userData.user_email,
            username: userData.user_login,
            displayName: userData.display_name,
            firstName: metaData.first_name || metaData.billing_first_name || null,
            lastName: metaData.last_name || metaData.billing_last_name || null,
            billingAddress: JSON.stringify({
              firstName: metaData.billing_first_name || '',
              lastName: metaData.billing_last_name || '',
              company: metaData.billing_company || '',
              address1: metaData.billing_address_1 || '',
              address2: metaData.billing_address_2 || '',
              city: metaData.billing_city || '',
              state: metaData.billing_state || '',
              postcode: metaData.billing_postcode || '',
              country: metaData.billing_country || '',
              phone: metaData.billing_phone || '',
            }),
            shippingAddress: JSON.stringify({
              firstName: metaData.shipping_first_name || '',
              lastName: metaData.shipping_last_name || '',
              company: metaData.shipping_company || '',
              address1: metaData.shipping_address_1 || '',
              address2: metaData.shipping_address_2 || '',
              city: metaData.shipping_city || '',
              state: metaData.shipping_state || '',
              postcode: metaData.shipping_postcode || '',
              country: metaData.shipping_country || '',
            }),
            // isPayingCustomer: metaData.paying_customer === '1', // Field not in schema
            dateCreated: new Date(userData.user_registered),
            // lastActive: metaData.last_active ? new Date(metaData.last_active) : null, // Field not in schema
            rawData: JSON.stringify(metaData),
          },
          update: {
            email: userData.user_email,
            displayName: userData.display_name,
            firstName: metaData.first_name || metaData.billing_first_name || null,
            lastName: metaData.last_name || metaData.billing_last_name || null,
            // isPayingCustomer: metaData.paying_customer === '1', // Field not in schema
            // lastActive: metaData.last_active ? new Date(metaData.last_active) : null, // Field not in schema
            rawData: JSON.stringify(metaData),
          }
        });
        
        syncedCount++;
      }

      return syncedCount;
    } finally {
      await connection.end();
    }
  }

  /**
   * Sincronizar cupons WooCommerce
   */
  async syncCoupons(storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO', limit: number = 100): Promise<number> {
    const config = this.getStoreConfig(storeIdentifier);
    const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);
    let syncedCount = 0;

    try {
      const store = await prisma.store.findUnique({
        where: { identifier: storeIdentifier }
      });
      
      if (!store) return 0;

      // Buscar cupons WooCommerce
      const [coupons] = await connection.execute(`
        SELECT 
          p.ID,
          p.post_title,
          p.post_excerpt,
          p.post_status,
          p.post_date,
          p.post_modified,
          GROUP_CONCAT(
            CONCAT(pm.meta_key, ':', COALESCE(pm.meta_value, '')) 
            SEPARATOR '||'
          ) as meta_data
        FROM wp_posts p
        LEFT JOIN wp_postmeta pm ON p.ID = pm.post_id
        WHERE p.post_type = 'shop_coupon'
        GROUP BY p.ID
        ORDER BY p.ID DESC
        LIMIT ?
      `, [limit]);

      for (const couponData of coupons as any[]) {
        const metaData = this.processOrderMetadata(couponData.meta_data || '');
        
        await prisma.wooCoupon.upsert({
          where: {
            code_storeId: {
              code: couponData.post_title,
              storeId: store.id
            }
          },
          create: {
            storeId: store.id,
            externalId: couponData.ID.toString(),
            code: couponData.post_title,
            description: couponData.post_excerpt || null,
            discountType: metaData.discount_type || 'fixed_cart',
            amount: metaData.coupon_amount ? parseFloat(metaData.coupon_amount) : 0,
            minimumAmount: metaData.minimum_amount ? parseFloat(metaData.minimum_amount) : null,
            maximumAmount: metaData.maximum_amount ? parseFloat(metaData.maximum_amount) : null,
            usageLimit: metaData.usage_limit ? parseInt(metaData.usage_limit) : null,
            usageLimitPerUser: metaData.usage_limit_per_user ? parseInt(metaData.usage_limit_per_user) : null,
            usageCount: metaData.usage_count ? parseInt(metaData.usage_count) : 0,
            dateExpires: metaData.expiry_date ? new Date(metaData.expiry_date) : null,
            // freeShipping: metaData.free_shipping === 'yes', // Field not in schema
            // excludeSaleItems: metaData.exclude_sale_items === 'yes', // Field not in schema
            dateCreated: new Date(couponData.post_date),
            dateModified: new Date(couponData.post_modified),
            rawData: JSON.stringify(metaData),
          },
          update: {
            description: couponData.post_excerpt || null,
            amount: metaData.coupon_amount ? parseFloat(metaData.coupon_amount) : 0,
            usageCount: metaData.usage_count ? parseInt(metaData.usage_count) : 0,
            dateModified: new Date(couponData.post_modified),
            rawData: JSON.stringify(metaData),
          }
        });
        
        syncedCount++;
      }

      return syncedCount;
    } finally {
      await connection.end();
    }
  }

  /**
   * Sincronizar métodos de envio WooCommerce
   */
  async syncShippingMethods(storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO'): Promise<number> {
    const config = this.getStoreConfig(storeIdentifier);
    const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);
    let syncedCount = 0;

    try {
      const store = await prisma.store.findUnique({
        where: { identifier: storeIdentifier }
      });
      
      if (!store) return 0;

      // Buscar métodos de envio WooCommerce
      const [methods] = await connection.execute(`
        SELECT 
          zsm.zone_id,
          zsm.instance_id,
          zsm.method_id,
          zsm.method_order,
          zsm.is_enabled,
          zs.zone_name,
          GROUP_CONCAT(
            CONCAT(zsm_meta.meta_key, ':', COALESCE(zsm_meta.meta_value, '')) 
            SEPARATOR '||'
          ) as settings
        FROM wp_woocommerce_shipping_zone_methods zsm
        LEFT JOIN wp_woocommerce_shipping_zones zs ON zsm.zone_id = zs.zone_id
        LEFT JOIN wp_woocommerce_shipping_zone_methods_meta zsm_meta ON zsm.instance_id = zsm_meta.instance_id
        GROUP BY zsm.instance_id
        ORDER BY zsm.zone_id, zsm.method_order
      `);

      for (const methodData of methods as any[]) {
        const settings = this.processOrderMetadata(methodData.settings || '');
        
        await prisma.wooShippingMethod.upsert({
          where: {
            externalId_storeId: {
              externalId: methodData.instance_id.toString(),
              storeId: store.id
            }
          },
          create: {
            storeId: store.id,
            externalId: methodData.instance_id.toString(),
            methodId: methodData.method_id,
            title: settings.title || methodData.method_id,
            // description: settings.description || null, // Field not in schema
            zoneId: methodData.zone_id.toString(),
            zoneName: methodData.zone_name || null,
            // methodOrder: methodData.method_order, // Field not in schema
            enabled: methodData.is_enabled === '1',
            settings: JSON.stringify(settings) as any,
          },
          update: {
            title: settings.title || methodData.method_id,
            // description: settings.description || null, // Field not in schema
            // methodOrder: methodData.method_order, // Field not in schema
            enabled: methodData.is_enabled === '1',
            settings: JSON.stringify(settings) as any,
          }
        });
        
        syncedCount++;
      }

      return syncedCount;
    } finally {
      await connection.end();
    }
  }

  /**
   * Sincronizar atributos de produtos WooCommerce
   */
  async syncProductAttributes(storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO'): Promise<number> {
    const config = this.getStoreConfig(storeIdentifier);
    const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);
    let syncedCount = 0;

    try {
      const store = await prisma.store.findUnique({
        where: { identifier: storeIdentifier }
      });
      
      if (!store) return 0;

      // Buscar atributos de produtos WooCommerce
      const [attributes] = await connection.execute(`
        SELECT 
          attribute_id,
          attribute_name,
          attribute_label,
          attribute_type,
          attribute_orderby,
          attribute_public
        FROM wp_woocommerce_attribute_taxonomies
        ORDER BY attribute_orderby
      `);

      for (const attrData of attributes as any[]) {
        await prisma.wooProductAttribute.upsert({
          where: {
            externalId_storeId: {
              externalId: attrData.attribute_id.toString(),
              storeId: store.id
            }
          },
          create: {
            storeId: store.id,
            externalId: attrData.attribute_id.toString(),
            name: attrData.attribute_name,
            slug: attrData.attribute_name,
            type: attrData.attribute_type || 'select',
            orderBy: attrData.attribute_orderby || 'menu_order',
            hasArchives: attrData.attribute_public === '1',
          },
          update: {
            slug: attrData.attribute_name,
            type: attrData.attribute_type || 'select',
            orderBy: attrData.attribute_orderby || 'menu_order',
            hasArchives: attrData.attribute_public === '1',
          }
        });
        
        syncedCount++;
      }

      return syncedCount;
    } finally {
      await connection.end();
    }
  }

  /**
   * Sincronização completa de todos os metadados WooCommerce
   */
  async syncAllMetadata(
    storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO',
    options: {
      orders?: number;
      customers?: number;
      coupons?: number;
      includeShipping?: boolean;
      includeAttributes?: boolean;
    } = {}
  ): Promise<{
    orders: number;
    customers: number;
    coupons: number;
    shippingMethods: number;
    productAttributes: number;
  }> {
    const results = {
      orders: 0,
      customers: 0,
      coupons: 0,
      shippingMethods: 0,
      productAttributes: 0,
    };

    try {
      // Sincronizar pedidos
      if (options.orders && options.orders > 0) {
        const orderResult = await this.syncOrdersFromStore(storeIdentifier, options.orders);
        results.orders = orderResult.syncedCount;
      }

      // Sincronizar clientes
      if (options.customers && options.customers > 0) {
        results.customers = await this.syncCustomers(storeIdentifier, options.customers);
      }

      // Sincronizar cupons
      if (options.coupons && options.coupons > 0) {
        results.coupons = await this.syncCoupons(storeIdentifier, options.coupons);
      }

      // Sincronizar métodos de envio
      if (options.includeShipping) {
        results.shippingMethods = await this.syncShippingMethods(storeIdentifier);
      }

      // Sincronizar atributos de produtos
      if (options.includeAttributes) {
        results.productAttributes = await this.syncProductAttributes(storeIdentifier);
      }

      await logActivity({
        action: 'SYNC_METADATA',
        entity: 'store',
        description: `Sincronização completa de metadados para loja ${storeIdentifier}`
      });

      return results;
    } catch (error: any) {
      await logActivity({
        action: 'SYNC_ERROR',
        entity: 'store',
        description: `Erro na sincronização de metadados para loja ${storeIdentifier}: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Obter detalhes de um pedido específico
   */
  async getOrderDetails(orderId: number, storeIdentifier: 'BR' | 'US' | 'REDIRECIONAMENTO'): Promise<WooCommerceOrder | null> {
    const config = this.getStoreConfig(storeIdentifier);
    const connection = await createWooCommerceConnection(wooCommerceConnections[storeIdentifier]);

    try {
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
        AND p.ID = ?
        GROUP BY p.ID
      `, [orderId]);

      if ((orders as any[]).length === 0) {
        return null;
      }

      const orderData = (orders as any[])[0];
      const orderItems = await this.getOrderItems(connection, orderId);

      return {
        ...orderData,
        meta: this.processOrderMetadata(orderData.meta_data || ''),
        items: orderItems
      };

    } finally {
      await connection.end();
    }
  }
}

import mysql from 'mysql2/promise';
import { env } from './env';

export interface WooCommerceConnection {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export const wooCommerceConnections = {
  BR: {
    host: env.WC_BR_HOST || '46.202.150.20',
    port: env.WC_BR_PORT || 3306,
    database: env.WC_BR_DATABASE || 'brazilianashop-br',
    user: env.WC_BR_USER || 'brazilianashop-br',
    password: env.WC_BR_PASSWORD || 'y7mvUefcN7Np0ZNqMZuE',
  },
  US: {
    host: env.WC_US_HOST || '31.97.167.173',
    port: env.WC_US_PORT || 3306,
    database: env.WC_US_DATABASE || 'brazilianashop-us',
    user: env.WC_US_USER || 'brazilianashop-us',
    password: env.WC_US_PASSWORD || '486KCSytYGRFcI5X7kdB',
  },
  REDIRECIONAMENTO: {
    host: env.WC_REDIRECIONAMENTO_HOST || '31.97.167.173',
    port: env.WC_REDIRECIONAMENTO_PORT || 3306,
    database: env.WC_REDIRECIONAMENTO_DATABASE || 'brazilianashop-redirecionamento',
    user: env.WC_REDIRECIONAMENTO_USER || 'brazilianashop-redirecionamento',
    password: env.WC_REDIRECIONAMENTO_PASSWORD || 'YroefbIDNe9gC3WPUO73',
  },
};

export async function createWooCommerceConnection(config: WooCommerceConnection) {
  
  try {
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      charset: 'utf8mb4',
    });
    
    return connection;
  } catch (error) {
    console.error(`Failed to connect to WooCommerce:`, error);
    throw error;
  }
}

export async function testWooCommerceConnections() {
  const results: Record<string, boolean> = {};
  
  for (const [store, config] of Object.entries(wooCommerceConnections)) {
    try {
      const connection = await createWooCommerceConnection(config);
      await connection.ping();
      await connection.end();
      results[store] = true;
    } catch (error) {
      console.error(`Connection test failed for ${store}:`, error);
      results[store] = false;
    }
  }
  
  return results;
}

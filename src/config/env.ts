import 'dotenv/config';

export const env = {
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_SECRET: process.env.JWT_SECRET!,
  PORT: Number(process.env.PORT) || 3333,
  NODE_ENV: process.env.NODE_ENV || 'development',
  
  // WooCommerce BR
  WC_BR_HOST: process.env.WC_BR_HOST!,
  WC_BR_PORT: Number(process.env.WC_BR_PORT) || 3306,
  WC_BR_DATABASE: process.env.WC_BR_DATABASE!,
  WC_BR_USER: process.env.WC_BR_USER!,
  WC_BR_PASSWORD: process.env.WC_BR_PASSWORD!,
  
  // WooCommerce US
  WC_US_HOST: process.env.WC_US_HOST!,
  WC_US_PORT: Number(process.env.WC_US_PORT) || 3306,
  WC_US_DATABASE: process.env.WC_US_DATABASE!,
  WC_US_USER: process.env.WC_US_USER!,
  WC_US_PASSWORD: process.env.WC_US_PASSWORD!,
  
  // WooCommerce REDIRECIONAMENTO
  WC_REDIRECIONAMENTO_HOST: process.env.WC_REDIRECIONAMENTO_HOST!,
  WC_REDIRECIONAMENTO_PORT: Number(process.env.WC_REDIRECIONAMENTO_PORT) || 3306,
  WC_REDIRECIONAMENTO_DATABASE: process.env.WC_REDIRECIONAMENTO_DATABASE!,
  WC_REDIRECIONAMENTO_USER: process.env.WC_REDIRECIONAMENTO_USER!,
  WC_REDIRECIONAMENTO_PASSWORD: process.env.WC_REDIRECIONAMENTO_PASSWORD!,
  
  // Sync Settings
  SYNC_INTERVAL_MINUTES: Number(process.env.SYNC_INTERVAL_MINUTES) || 30,
  SYNC_BATCH_SIZE: Number(process.env.SYNC_BATCH_SIZE) || 100,
  MAX_SYNC_RETRIES: Number(process.env.MAX_SYNC_RETRIES) || 3,
};

export default env;

import { prisma } from '../config/database';

export class ConfigService {
  async getConfig(key: string): Promise<string | null> {
    const config = await prisma.config.findUnique({
      where: { key },
    });
    
    return config?.value || null;
  }
  
  async setConfig(key: string, value: string, description?: string, category?: string): Promise<void> {
    await prisma.config.upsert({
      where: { key },
      update: { value, description, category },
      create: { key, value, description, category },
    });
  }
  
  async getConfigsByCategory(category: string): Promise<Record<string, string>> {
    const configs = await prisma.config.findMany({
      where: { category },
    });
    
    return configs.reduce((acc, config) => {
      acc[config.key] = config.value;
      return acc;
    }, {} as Record<string, string>);
  }
  
  async getAllConfigs(): Promise<Record<string, string>> {
    const configs = await prisma.config.findMany();
    
    return configs.reduce((acc, config) => {
      acc[config.key] = config.value;
      return acc;
    }, {} as Record<string, string>);
  }
  
  async deleteConfig(key: string): Promise<void> {
    await prisma.config.delete({
      where: { key },
    });
  }
  
  // Configurações específicas do sistema
  async getEmailConfig() {
    return {
      host: await this.getConfig('email_host'),
      port: parseInt(await this.getConfig('email_port') || '587'),
      secure: (await this.getConfig('email_secure')) === 'true',
      user: await this.getConfig('email_user'),
      password: await this.getConfig('email_password'),
      from: await this.getConfig('email_from'),
    };
  }
  
  async getStripeConfig() {
    return {
      publicKey: await this.getConfig('stripe_public_key'),
      secretKey: await this.getConfig('stripe_secret_key'),
      webhookSecret: await this.getConfig('stripe_webhook_secret'),
    };
  }
  
  async getOpenAIConfig() {
    return {
      apiKey: await this.getConfig('openai_api_key'),
      model: await this.getConfig('openai_model') || 'gpt-4',
    };
  }
}

export const configService = new ConfigService();

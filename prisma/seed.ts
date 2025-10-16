import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed do banco de dados...');

  // Criar usuário administrador
  const password = await bcrypt.hash('admin123', 10);
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@braziliana.local' },
    update: { password },
    create: { 
      email: 'admin@braziliana.local', 
      password, 
      name: 'Administrador', 
      role: 'ADMIN',
      isActive: true
    }
  });
  console.log('✅ Usuário administrador criado');

  // Criar registros das lojas (sem duplicar configurações que já estão no .env)
  await prisma.store.upsert({
    where: { identifier: 'BR' },
    update: {},
    create: {
      name: 'Loja Brasil',
      identifier: 'BR',
      dbHost: '46.202.150.20',
      dbName: 'brazilianashop-br',
      dbUser: 'brazilianashop-br',
      dbPassword: 'y7mvUefcN7Np0ZNqMZuE',
      dbPort: 3306,
    }
  });

  await prisma.store.upsert({
    where: { identifier: 'US' },
    update: {},
    create: {
      name: 'Loja Estados Unidos',
      identifier: 'US',
      dbHost: '31.97.167.173',
      dbName: 'brazilianashop-us',
      dbUser: 'brazilianashop-us',
      dbPassword: '486KCSytYGRFcI5X7kdB',
      dbPort: 3306,
    }
  });

  await prisma.store.upsert({
    where: { identifier: 'REDIRECIONAMENTO' },
    update: {},
    create: {
      name: 'Loja Redirecionamento',
      identifier: 'REDIRECIONAMENTO',
      dbHost: '31.97.167.173',
      dbName: 'brazilianashop-redirecionamento',
      dbUser: 'brazilianashop-redirecionamento',
      dbPassword: 'YroefbIDNe9gC3WPUO73',
      dbPort: 3306,
    }
  });

  console.log('✅ Lojas WooCommerce criadas no banco local');


  // Criar categorias de despesas
  const expenseCategories = [
    { name: 'Frete Internacional', description: 'Custos de envio internacional' },
    { name: 'Taxas Alfandegárias', description: 'Impostos e taxas de importação' },
    { name: 'Embalagem', description: 'Materiais de embalagem e proteção' },
    { name: 'Armazenagem', description: 'Custos de armazenamento' },
    { name: 'Mão de Obra', description: 'Custos com pessoal' },
    { name: 'Administrativo', description: 'Despesas administrativas gerais' }
  ];

  for (const category of expenseCategories) {
    const existing = await prisma.expenseCategory.findFirst({
      where: { name: category.name }
    });
    
    if (!existing) {
      await prisma.expenseCategory.create({
        data: category
      });
    }
  }
  console.log('✅ Categorias de despesas criadas');

  // Criar pontos de coleta de exemplo
  const pickupPoints = [
    {
      name: 'Centro de Distribuição São Paulo',
      address: 'Rua das Flores, 123 - Centro, São Paulo - SP',
      city: 'São Paulo',
      state: 'SP',
      zip: '01000-000',
      country: 'BR',
      contactName: 'João Silva',
      phone: '+55 11 99999-9999',
      email: 'joao@braziliana.com',
      isActive: true
    },
    {
      name: 'Depósito Miami',
      address: '123 Main Street, Miami, FL',
      city: 'Miami',
      state: 'FL',
      zip: '33101',
      country: 'US',
      contactName: 'John Smith',
      phone: '+1 305 555-0123',
      email: 'john@braziliana.com',
      isActive: true
    }
  ];

  for (const point of pickupPoints) {
    const existing = await prisma.pickupPoint.findFirst({
      where: { name: point.name }
    });
    
    if (!existing) {
      await prisma.pickupPoint.create({
        data: point
      });
    }
  }
  console.log('✅ Pontos de coleta criados');

  // Configurações do sistema
  const systemConfigs = [
    { key: 'smtp_host', value: 'smtp.gmail.com' },
    { key: 'smtp_port', value: '587' },
    { key: 'smtp_secure', value: 'false' },
    { key: 'smtp_user', value: '' },
    { key: 'smtp_pass', value: '' },
    { key: 'stripe_public_key', value: '' },
    { key: 'stripe_secret_key', value: '' },
    { key: 'openai_api_key', value: '' },
    { key: 'default_currency', value: 'USD' },
    { key: 'tax_rate', value: '0.10' },
    { key: 'shipping_cost_per_kg', value: '15.00' }
  ];

  for (const config of systemConfigs) {
    await prisma.config.upsert({
      where: { key: config.key },
      update: {},
      create: config
    });
  }
  console.log('✅ Configurações do sistema criadas');

  console.log('🎉 Seed concluído com sucesso!');
  console.log('');
  console.log('📋 Dados criados:');
  console.log('   - 1 usuário administrador (admin@braziliana.local / admin123)');
  console.log('   - 3 lojas WooCommerce (BR, US, REDIRECIONAMENTO)');
  console.log('   - 6 categorias de despesas');
  console.log('   - 2 pontos de coleta');
  console.log('   - Configurações do sistema');
  console.log('');
  console.log('🚀 O sistema está pronto para uso!');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

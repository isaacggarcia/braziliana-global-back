const mysql = require('mysql2/promise');

// Configurações dos bancos
const databases = [
  {
    name: 'BR',
    config: {
      host: '46.202.150.20',
      port: 3306,
      database: 'brazilianashop-br',
      user: 'brazilianashop-br',
      password: 'y7mvUefcN7Np0ZNqMZuE',
      connectTimeout: 10000,
      acquireTimeout: 10000,
      timeout: 10000
    }
  },
  {
    name: 'US',
    config: {
      host: '31.97.167.173',
      port: 3306,
      database: 'brazilianashop-us',
      user: 'brazilianashop-us',
      password: '486KCSytYGRFcI5X7kdB',
      connectTimeout: 10000,
      acquireTimeout: 10000,
      timeout: 10000
    }
  },
  {
    name: 'REDIRECIONAMENTO',
    config: {
      host: '31.97.167.173',
      port: 3306,
      database: 'brazilianashop-redirecionamento',
      user: 'brazilianashop-redirecionamento',
      password: 'YroefbIDNe9gC3WPUO73',
      connectTimeout: 10000,
      acquireTimeout: 10000,
      timeout: 10000
    }
  }
];

async function testConnection(dbConfig) {
  const startTime = Date.now();
  
  try {
    console.log(`\n🔄 Testando conexão com ${dbConfig.name}...`);
    console.log(`   Host: ${dbConfig.config.host}:${dbConfig.config.port}`);
    console.log(`   Database: ${dbConfig.config.database}`);
    
    const connection = await mysql.createConnection(dbConfig.config);
    
    // Testa uma query simples
    const [rows] = await connection.execute('SELECT 1 as test');
    
    const duration = Date.now() - startTime;
    console.log(`✅ ${dbConfig.name}: Conectado com sucesso! (${duration}ms)`);
    console.log(`   Resultado do teste: ${JSON.stringify(rows[0])}`);
    
    await connection.end();
    
    return { success: true, duration, error: null };
    
  } catch (error) {
    const duration = Date.now() - startTime;
    console.log(`❌ ${dbConfig.name}: Falha na conexão! (${duration}ms)`);
    console.log(`   Erro: ${error.code || error.message}`);
    
    if (error.code === 'ETIMEDOUT') {
      console.log(`   ⚠️  Timeout de conexão - verifique firewall/rede`);
    } else if (error.code === 'ECONNREFUSED') {
      console.log(`   ⚠️  Conexão recusada - serviço pode estar inativo`);
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log(`   ⚠️  Credenciais inválidas`);
    } else if (error.code === 'ENOTFOUND') {
      console.log(`   ⚠️  Host não encontrado - verifique o endereço`);
    }
    
    return { success: false, duration, error: error.message };
  }
}

async function testAllConnections() {
  console.log('🚀 Iniciando teste de conectividade dos bancos WooCommerce...\n');
  
  const results = [];
  
  for (const db of databases) {
    const result = await testConnection(db);
    results.push({ name: db.name, ...result });
  }
  
  console.log('\n📊 RESUMO DOS TESTES:');
  console.log('='.repeat(50));
  
  results.forEach(result => {
    const status = result.success ? '✅ OK' : '❌ FALHA';
    console.log(`${result.name.padEnd(20)} ${status.padEnd(10)} ${result.duration}ms`);
    if (!result.success) {
      console.log(`${' '.repeat(20)} Erro: ${result.error}`);
    }
  });
  
  const successCount = results.filter(r => r.success).length;
  console.log(`\n🎯 Resultado: ${successCount}/${results.length} conexões bem-sucedidas`);
  
  if (successCount === 0) {
    console.log('\n🔥 PROBLEMA CRÍTICO: Nenhuma conexão funcionou!');
    console.log('   Possíveis causas:');
    console.log('   - Firewall bloqueando conexões externas');
    console.log('   - Servidores de banco inativos');
    console.log('   - Credenciais incorretas');
    console.log('   - Problemas de rede/DNS');
  } else if (successCount < results.length) {
    console.log('\n⚠️  ATENÇÃO: Algumas conexões falharam!');
    console.log('   Verifique as configurações dos bancos com falha.');
  } else {
    console.log('\n🎉 SUCESSO: Todas as conexões estão funcionando!');
  }
}

// Executa os testes
testAllConnections().catch(console.error);

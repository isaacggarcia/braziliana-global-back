const { DashboardService } = require('./dist/services/dashboard.service.js');

async function testDashboardAPI() {
  console.log('🧪 Testando API da dashboard...\n');

  try {
    const dashboardService = new DashboardService();
    
    console.log('📊 Buscando estatísticas de pedidos...');
    const orderStats = await dashboardService.getOrderStats();
    
    console.log('✅ Estatísticas de pedidos:');
    console.log(JSON.stringify(orderStats, null, 2));
    
    console.log('\n📈 Buscando estatísticas financeiras...');
    const financialStats = await dashboardService.getFinancialStats();
    
    console.log('✅ Estatísticas financeiras:');
    console.log(JSON.stringify(financialStats, null, 2));
    
    console.log('\n📋 Buscando dados completos da dashboard...');
    const dashboardData = await dashboardService.getDashboardData();
    
    console.log('✅ Dados da dashboard:');
    console.log('Orders:', dashboardData.orders);
    console.log('Financial:', dashboardData.financial);
    
  } catch (error) {
    console.error('❌ Erro no teste:', error.message);
    console.error(error.stack);
  }
}

testDashboardAPI();

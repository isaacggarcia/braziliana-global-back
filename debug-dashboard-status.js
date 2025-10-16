const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugDashboardStatus() {
  console.log('🔍 Investigando status dos pedidos na dashboard...\n');

  try {
    // 1. Verificar todos os status existentes
    console.log('1. Status existentes no banco:');
    const allStatuses = await prisma.order.groupBy({
      by: ['status'],
      _count: { status: true }
    });

    allStatuses.forEach(item => {
      console.log(`   ${item.status}: ${item._count.status} pedidos`);
    });

    // 2. Verificar mapeamento atual da dashboard
    console.log('\n2. Mapeamento atual da dashboard:');
    const statusCounts = allStatuses.reduce((acc, item) => {
      acc[item.status] = item._count.status;
      return acc;
    }, {});

    const dashboardMapping = {
      total: allStatuses.reduce((sum, item) => sum + item._count.status, 0),
      pending: statusCounts['pending'] || 0,
      processing: statusCounts['processing'] || 0,
      shipped: statusCounts['shipped'] || 0,
      delivered: statusCounts['delivered'] || 0,
      cancelled: statusCounts['cancelled'] || 0
    };

    console.log('   Dashboard atual:', JSON.stringify(dashboardMapping, null, 2));

    // 3. Verificar mapeamento correto baseado nos status reais
    console.log('\n3. Mapeamento correto sugerido:');
    const correctMapping = {
      total: allStatuses.reduce((sum, item) => sum + item._count.status, 0),
      pending: statusCounts['pending'] || 0,
      processing: (statusCounts['processing'] || 0) + (statusCounts['comprado'] || 0),
      shipped: (statusCounts['shipped'] || 0) + (statusCounts['enviado'] || 0),
      delivered: (statusCounts['delivered'] || 0) + (statusCounts['completed'] || 0),
      cancelled: statusCounts['cancelled'] || 0,
      // Status específicos não mapeados
      'fatura-paga': statusCounts['fatura-paga'] || 0,
      'invoice-liberado': statusCounts['invoice-liberado'] || 0,
      'refunded': statusCounts['refunded'] || 0,
      'trash': statusCounts['trash'] || 0
    };

    console.log('   Mapeamento correto:', JSON.stringify(correctMapping, null, 2));

    // 4. Verificar pedidos recentes
    console.log('\n4. Pedidos recentes (últimos 5):');
    const recentOrders = await prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        total: true,
        createdAt: true,
        billingFirstName: true,
        billingLastName: true
      }
    });

    recentOrders.forEach(order => {
      console.log(`   ID: ${order.id}, OrderNumber: ${order.orderNumber}, Status: ${order.status}, Total: R$ ${parseFloat(order.total.toString()).toFixed(2)}`);
    });

    console.log('\n✅ Análise da dashboard concluída!');

  } catch (error) {
    console.error('❌ Erro na análise:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

debugDashboardStatus();

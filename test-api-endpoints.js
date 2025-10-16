const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testApiEndpoints() {
  console.log('🔍 Testando endpoints da API...\n');

  try {
    // 1. Testar contagem de pedidos
    console.log('1. Testando contagem de pedidos:');
    const totalOrders = await prisma.order.count();
    console.log(`   Total de pedidos: ${totalOrders}`);

    // 2. Testar pedidos com itens
    console.log('\n2. Testando pedidos com itens:');
    const ordersWithItems = await prisma.order.findMany({
      include: {
        items: true,
        store: true
      },
      take: 5
    });

    ordersWithItems.forEach(order => {
      console.log(`   Pedido ${order.orderNumber}: ${order.items.length} itens`);
    });

    // 3. Testar contagem de itens
    console.log('\n3. Testando contagem total de itens:');
    const totalItems = await prisma.orderItem.count();
    console.log(`   Total de itens: ${totalItems}`);

    // 4. Testar dados financeiros
    console.log('\n4. Testando dados financeiros:');
    const financialData = await prisma.order.aggregate({
      _sum: {
        total: true,
        shippingTotal: true,
        taxTotal: true
      },
      where: {
        status: { not: 'cancelled' }
      }
    });

    const totalRevenue = parseFloat(financialData._sum.total?.toString() || '0');
    const totalShipping = parseFloat(financialData._sum.shippingTotal?.toString() || '0');
    const totalTax = parseFloat(financialData._sum.taxTotal?.toString() || '0');

    console.log(`   Receita total: R$ ${totalRevenue.toFixed(2)}`);
    console.log(`   Total shipping: R$ ${totalShipping.toFixed(2)}`);
    console.log(`   Total tax: R$ ${totalTax.toFixed(2)}`);

    // 5. Testar estrutura de resposta da API
    console.log('\n5. Simulando resposta da API de pedidos:');
    const apiResponse = await prisma.order.findMany({
      take: 3,
      include: {
        store: true,
        items: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedOrders = apiResponse.map(order => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      total: parseFloat(order.total.toString()),
      customerName: order.billingFirstName && order.billingLastName 
        ? `${order.billingFirstName} ${order.billingLastName}` 
        : 'N/A',
      itemCount: order.items.length,
      store: order.store.name,
      createdAt: order.createdAt
    }));

    console.log('   Pedidos formatados para API:');
    formattedOrders.forEach(order => {
      console.log(`   - ${order.orderNumber}: ${order.itemCount} itens, R$ ${order.total.toFixed(2)}`);
    });

    // 6. Testar dados do dashboard
    console.log('\n6. Testando dados do dashboard:');
    const dashboardData = {
      totalOrders,
      totalItems,
      totalRevenue,
      averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0
    };

    console.log(`   Dashboard stats:`, dashboardData);

    console.log('\n✅ Teste concluído com sucesso!');

  } catch (error) {
    console.error('❌ Erro no teste:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testApiEndpoints();

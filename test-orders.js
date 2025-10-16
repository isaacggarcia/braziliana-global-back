const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testOrders() {
  try {
    console.log('🔍 Testando conexão com banco de dados...');
    
    // Contar total de pedidos
    const totalOrders = await prisma.order.count();
    console.log(`📊 Total de pedidos no banco: ${totalOrders}`);
    
    if (totalOrders > 0) {
      // Buscar primeiros 5 pedidos
      const orders = await prisma.order.findMany({
        take: 5,
        include: {
          store: true,
          items: true
        },
        orderBy: { dateCreated: 'desc' }
      });
      
      console.log('\n📦 Primeiros 5 pedidos:');
      orders.forEach((order, index) => {
        console.log(`${index + 1}. ID: ${order.id} | External: ${order.externalId} | Status: ${order.status} | Total: ${order.total} | Loja: ${order.store?.name || 'N/A'}`);
      });
      
      // Contar por loja
      const storeStats = await prisma.order.groupBy({
        by: ['storeId'],
        _count: {
          id: true
        }
      });
      
      console.log('\n🏪 Pedidos por loja:');
      for (const stat of storeStats) {
        const store = await prisma.store.findUnique({
          where: { id: stat.storeId }
        });
        console.log(`- ${store?.name || 'Loja ' + stat.storeId}: ${stat._count.id} pedidos`);
      }
      
      // Verificar status dos pedidos
      const statusStats = await prisma.order.groupBy({
        by: ['status'],
        _count: {
          id: true
        }
      });
      
      console.log('\n📈 Pedidos por status:');
      statusStats.forEach(stat => {
        console.log(`- ${stat.status}: ${stat._count.id} pedidos`);
      });
      
    } else {
      console.log('❌ Nenhum pedido encontrado no banco de dados');
    }
    
  } catch (error) {
    console.error('❌ Erro ao testar pedidos:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testOrders();

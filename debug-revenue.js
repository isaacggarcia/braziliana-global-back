const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugRevenue() {
  console.log('🔍 Investigando receita total...\n');

  try {
    // 1. Verificar total de pedidos e valores
    console.log('1. Análise geral dos pedidos:');
    const totalOrders = await prisma.order.count();
    console.log(`   Total de pedidos: ${totalOrders}`);

    // 2. Verificar soma total atual
    const currentSum = await prisma.order.aggregate({
      _sum: { total: true },
      where: { status: { not: 'cancelled' } }
    });
    const totalRevenue = parseFloat(currentSum._sum.total?.toString() || '0');
    console.log(`   Receita total atual: R$ ${totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);

    // 3. Verificar distribuição por status
    console.log('\n2. Distribuição por status:');
    const byStatus = await prisma.order.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { total: true }
    });

    byStatus.forEach(group => {
      const revenue = parseFloat(group._sum.total?.toString() || '0');
      console.log(`   ${group.status}: ${group._count.id} pedidos, R$ ${revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    });

    // 4. Verificar pedidos com valores muito altos
    console.log('\n3. Pedidos com valores suspeitos (> R$ 5.000):');
    const highValueOrders = await prisma.order.findMany({
      where: {
        total: { gt: 5000 },
        status: { not: 'cancelled' }
      },
      select: {
        id: true,
        orderNumber: true,
        total: true,
        status: true,
        billingFirstName: true,
        billingLastName: true
      },
      orderBy: { total: 'desc' },
      take: 10
    });

    highValueOrders.forEach(order => {
      console.log(`   Pedido ${order.orderNumber}: R$ ${parseFloat(order.total.toString()).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (${order.status})`);
    });

    // 5. Verificar média de valores
    console.log('\n4. Estatísticas de valores:');
    const stats = await prisma.order.aggregate({
      _avg: { total: true },
      _min: { total: true },
      _max: { total: true },
      where: { status: { not: 'cancelled' } }
    });

    console.log(`   Valor médio: R$ ${parseFloat(stats._avg.total?.toString() || '0').toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    console.log(`   Valor mínimo: R$ ${parseFloat(stats._min.total?.toString() || '0').toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    console.log(`   Valor máximo: R$ ${parseFloat(stats._max.total?.toString() || '0').toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);

    // 6. Verificar se há duplicatas por orderNumber
    console.log('\n5. Verificando duplicatas:');
    const duplicates = await prisma.$queryRaw`
      SELECT orderNumber, COUNT(*) as count, SUM(CAST(total AS DECIMAL)) as totalSum
      FROM Order 
      WHERE orderNumber IS NOT NULL 
      GROUP BY orderNumber 
      HAVING COUNT(*) > 1
      ORDER BY count DESC
      LIMIT 10
    `;

    if (duplicates.length > 0) {
      console.log('   Pedidos duplicados encontrados:');
      duplicates.forEach(dup => {
        console.log(`   OrderNumber ${dup.orderNumber}: ${dup.count} duplicatas, Total: R$ ${parseFloat(dup.totalSum.toString()).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
      });
    } else {
      console.log('   Nenhuma duplicata encontrada por orderNumber');
    }

    // 7. Verificar pedidos por loja
    console.log('\n6. Receita por loja:');
    const byStore = await prisma.order.groupBy({
      by: ['storeId'],
      _count: { id: true },
      _sum: { total: true },
      where: { status: { not: 'cancelled' } }
    });

    for (const group of byStore) {
      const store = await prisma.store.findUnique({
        where: { id: group.storeId },
        select: { name: true }
      });
      const revenue = parseFloat(group._sum.total?.toString() || '0');
      console.log(`   Loja ${store?.name || group.storeId}: ${group._count.id} pedidos, R$ ${revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    }

    console.log('\n✅ Análise concluída!');

  } catch (error) {
    console.error('❌ Erro na análise:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

debugRevenue();

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugRealDuplicates() {
  console.log('🔍 Investigando duplicatas reais dentro da mesma loja...\n');

  try {
    // 1. Verificar duplicatas por externalId + storeId (verdadeiras duplicatas)
    console.log('1. Duplicatas por externalId dentro da mesma loja:');
    const realDuplicates = await prisma.$queryRaw`
      SELECT externalId, storeId, COUNT(*) as count, 
             GROUP_CONCAT(DISTINCT id) as internalIds,
             GROUP_CONCAT(DISTINCT orderNumber) as orderNumbers
      FROM \`Order\`
      WHERE externalId IS NOT NULL
      GROUP BY externalId, storeId
      HAVING COUNT(*) > 1
      LIMIT 10
    `;

    if (realDuplicates.length > 0) {
      console.log('   Duplicatas reais encontradas:');
      realDuplicates.forEach(dup => {
        console.log(`   ExternalId ${dup.externalId} na loja ${dup.storeId}: ${dup.count} duplicatas`);
        console.log(`     IDs internos: ${dup.internalIds}`);
        console.log(`     OrderNumbers: ${dup.orderNumbers}`);
      });
    } else {
      console.log('   ✅ Nenhuma duplicata real por externalId encontrada');
    }

    // 2. Verificar duplicatas por orderNumber dentro da mesma loja
    console.log('\n2. Duplicatas por orderNumber dentro da mesma loja:');
    const orderNumberDuplicates = await prisma.$queryRaw`
      SELECT orderNumber, storeId, COUNT(*) as count,
             GROUP_CONCAT(DISTINCT id) as internalIds,
             GROUP_CONCAT(DISTINCT externalId) as externalIds
      FROM \`Order\`
      WHERE orderNumber IS NOT NULL
      GROUP BY orderNumber, storeId
      HAVING COUNT(*) > 1
      LIMIT 10
    `;

    if (orderNumberDuplicates.length > 0) {
      console.log('   Duplicatas por orderNumber na mesma loja:');
      orderNumberDuplicates.forEach(dup => {
        console.log(`   OrderNumber ${dup.orderNumber} na loja ${dup.storeId}: ${dup.count} duplicatas`);
        console.log(`     IDs internos: ${dup.internalIds}`);
        console.log(`     ExternalIds: ${dup.externalIds}`);
      });
    } else {
      console.log('   ✅ Nenhuma duplicata por orderNumber na mesma loja');
    }

    // 3. Analisar um caso específico de duplicata
    if (orderNumberDuplicates.length > 0) {
      const testCase = orderNumberDuplicates[0];
      console.log(`\n3. Análise detalhada do orderNumber ${testCase.orderNumber} na loja ${testCase.storeId}:`);
      
      const detailedOrders = await prisma.order.findMany({
        where: {
          orderNumber: testCase.orderNumber,
          storeId: parseInt(testCase.storeId)
        },
        select: {
          id: true,
          externalId: true,
          orderNumber: true,
          storeId: true,
          total: true,
          status: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'asc' }
      });

      detailedOrders.forEach((order, index) => {
        console.log(`   ${index + 1}. ID: ${order.id}, ExternalId: ${order.externalId}`);
        console.log(`      Total: R$ ${parseFloat(order.total.toString()).toFixed(2)}, Status: ${order.status}`);
        console.log(`      Created: ${order.createdAt.toISOString()}`);
        console.log(`      Updated: ${order.updatedAt.toISOString()}`);
      });
    }

    // 4. Verificar se há problema na sincronização recente
    console.log('\n4. Verificando sincronizações recentes (últimas 24h):');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const recentOrders = await prisma.order.findMany({
      where: {
        createdAt: { gte: yesterday }
      },
      select: {
        id: true,
        externalId: true,
        orderNumber: true,
        storeId: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    console.log(`   ${recentOrders.length} pedidos criados nas últimas 24h:`);
    recentOrders.forEach(order => {
      console.log(`   ID: ${order.id}, ExternalId: ${order.externalId}, OrderNumber: ${order.orderNumber}, Loja: ${order.storeId}, Created: ${order.createdAt.toISOString()}`);
    });

    // 5. Verificar se o problema é múltiplas execuções de sync
    console.log('\n5. Verificando padrão de criação de duplicatas:');
    const duplicatePattern = await prisma.$queryRaw`
      SELECT 
        DATE(createdAt) as date,
        COUNT(*) as total_orders,
        COUNT(DISTINCT CONCAT(externalId, '-', storeId)) as unique_orders,
        COUNT(*) - COUNT(DISTINCT CONCAT(externalId, '-', storeId)) as duplicates
      FROM \`Order\`
      WHERE createdAt >= DATE_SUB(NOW(), INTERVAL 7 DAYS)
      GROUP BY DATE(createdAt)
      ORDER BY date DESC
    `;

    duplicatePattern.forEach(day => {
      console.log(`   ${day.date}: ${day.total_orders} pedidos, ${day.unique_orders} únicos, ${day.duplicates} duplicatas`);
    });

    console.log('\n✅ Análise de duplicatas reais concluída!');

  } catch (error) {
    console.error('❌ Erro na análise:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

debugRealDuplicates();

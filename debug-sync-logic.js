const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugSyncLogic() {
  console.log('🔍 Investigando lógica de sincronização e duplicatas...\n');

  try {
    // 1. Verificar configuração de sincronização das lojas
    console.log('1. Configuração de sincronização das lojas:');
    const stores = await prisma.store.findMany({
      select: {
        id: true,
        name: true,
        identifier: true,
        lastSyncedOrderId: true
      }
    });

    // Contar pedidos separadamente
    for (const store of stores) {
      const orderCount = await prisma.order.count({
        where: { storeId: store.id }
      });
      store.orderCount = orderCount;
    }

    stores.forEach(store => {
      console.log(`   Loja ${store.name} (${store.identifier}):`);
      console.log(`     ID: ${store.id}`);
      console.log(`     Last Synced Order ID: ${store.lastSyncedOrderId || 'NULL'}`);
      console.log(`     Total de pedidos: ${store.orderCount}`);
    });

    // 2. Verificar se há pedidos com mesmo externalId mas lojas diferentes
    console.log('\n2. Verificando pedidos com mesmo externalId:');
    const duplicateExternalIds = await prisma.$queryRaw`
      SELECT externalId, COUNT(*) as count, GROUP_CONCAT(DISTINCT storeId) as storeIds
      FROM \`Order\`
      WHERE externalId IS NOT NULL
      GROUP BY externalId
      HAVING COUNT(*) > 1
      LIMIT 10
    `;

    if (duplicateExternalIds.length > 0) {
      console.log('   Pedidos com mesmo externalId em diferentes contextos:');
      duplicateExternalIds.forEach(dup => {
        console.log(`   ExternalId ${dup.externalId}: ${dup.count} ocorrências, lojas: ${dup.storeIds}`);
      });
    } else {
      console.log('   Nenhum externalId duplicado encontrado');
    }

    // 3. Verificar pedidos com mesmo orderNumber
    console.log('\n3. Analisando duplicatas por orderNumber:');
    const sampleDuplicates = await prisma.$queryRaw`
      SELECT orderNumber, COUNT(*) as count, 
             GROUP_CONCAT(DISTINCT storeId) as storeIds,
             GROUP_CONCAT(DISTINCT externalId) as externalIds,
             GROUP_CONCAT(DISTINCT id) as internalIds
      FROM \`Order\`
      WHERE orderNumber IS NOT NULL
      GROUP BY orderNumber
      HAVING COUNT(*) > 1
      LIMIT 5
    `;

    sampleDuplicates.forEach(dup => {
      console.log(`   OrderNumber ${dup.orderNumber}:`);
      console.log(`     Ocorrências: ${dup.count}`);
      console.log(`     Lojas: ${dup.storeIds}`);
      console.log(`     ExternalIds: ${dup.externalIds}`);
      console.log(`     InternalIds: ${dup.internalIds}`);
    });

    // 4. Verificar se o problema é na verificação de existência
    console.log('\n4. Testando lógica de verificação de existência:');
    
    // Pegar um orderNumber duplicado para testar
    if (sampleDuplicates.length > 0) {
      const testOrderNumber = sampleDuplicates[0].orderNumber;
      const testExternalIds = sampleDuplicates[0].externalIds.split(',');
      
      console.log(`   Testando com orderNumber: ${testOrderNumber}`);
      console.log(`   ExternalIds: ${testExternalIds.join(', ')}`);
      
      // Simular a busca que o código faz
      for (const externalId of testExternalIds) {
        const existingOrders = await prisma.order.findMany({
          where: {
            externalId: externalId.trim()
          },
          select: { 
            id: true, 
            externalId: true, 
            orderNumber: true, 
            storeId: true,
            createdAt: true
          }
        });
        
        console.log(`   ExternalId ${externalId}: ${existingOrders.length} encontrados`);
        existingOrders.forEach(order => {
          console.log(`     - ID: ${order.id}, Store: ${order.storeId}, Created: ${order.createdAt.toISOString()}`);
        });
      }
    }

    // 5. Verificar se há problema com diferentes storeIds
    console.log('\n5. Verificando se mesmo pedido foi importado para lojas diferentes:');
    const crossStoreCheck = await prisma.$queryRaw`
      SELECT orderNumber, externalId, COUNT(DISTINCT storeId) as storeCount, 
             GROUP_CONCAT(DISTINCT storeId) as storeIds
      FROM \`Order\`
      WHERE orderNumber IS NOT NULL AND externalId IS NOT NULL
      GROUP BY orderNumber, externalId
      HAVING COUNT(DISTINCT storeId) > 1
      LIMIT 10
    `;

    if (crossStoreCheck.length > 0) {
      console.log('   Pedidos importados para múltiplas lojas:');
      crossStoreCheck.forEach(order => {
        console.log(`   OrderNumber ${order.orderNumber} (${order.externalId}): ${order.storeCount} lojas diferentes: ${order.storeIds}`);
      });
    } else {
      console.log('   Nenhum pedido encontrado em múltiplas lojas');
    }

    // 6. Verificar timestamps de criação para identificar quando as duplicatas foram criadas
    console.log('\n6. Analisando timestamps de duplicatas:');
    if (sampleDuplicates.length > 0) {
      const testOrderNumber = sampleDuplicates[0].orderNumber;
      
      const duplicateTimestamps = await prisma.order.findMany({
        where: { orderNumber: testOrderNumber },
        select: {
          id: true,
          externalId: true,
          storeId: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'asc' }
      });
      
      console.log(`   Timestamps para orderNumber ${testOrderNumber}:`);
      duplicateTimestamps.forEach((order, index) => {
        console.log(`     ${index + 1}. ID: ${order.id}, Store: ${order.storeId}, Created: ${order.createdAt.toISOString()}, Updated: ${order.updatedAt.toISOString()}`);
      });
    }

    console.log('\n✅ Análise de sincronização concluída!');

  } catch (error) {
    console.error('❌ Erro na análise:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

debugSyncLogic();

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function resetDatabase() {
  console.log('🧹 Limpando todas as orders e dados relacionados...\n');

  try {
    // 1. Contar dados antes da limpeza
    const orderCount = await prisma.order.count();
    const orderItemCount = await prisma.orderItem.count();
    
    console.log(`📊 Dados atuais:`);
    console.log(`   Orders: ${orderCount}`);
    console.log(`   Order Items: ${orderItemCount}`);

    // 2. Deletar order items primeiro (devido à foreign key)
    console.log('\n🗑️ Deletando order items...');
    const deletedItems = await prisma.orderItem.deleteMany({});
    console.log(`   ✅ ${deletedItems.count} order items deletados`);

    // 3. Deletar orders
    console.log('\n🗑️ Deletando orders...');
    const deletedOrders = await prisma.order.deleteMany({});
    console.log(`   ✅ ${deletedOrders.count} orders deletados`);

    // 4. Resetar lastSyncedOrderId das lojas
    console.log('\n🔄 Resetando lastSyncedOrderId das lojas...');
    const updatedStores = await prisma.store.updateMany({
      data: {
        lastSyncedOrderId: null
      }
    });
    console.log(`   ✅ ${updatedStores.count} lojas resetadas`);

    // 5. Verificar se há outras tabelas relacionadas para limpar
    console.log('\n🔍 Verificando outras tabelas relacionadas...');
    
    // Verificar se existe tabela OrderFinancial
    try {
      const financialCount = await prisma.orderFinancial.count();
      if (financialCount > 0) {
        console.log(`   Encontrados ${financialCount} registros em OrderFinancial`);
        const deletedFinancials = await prisma.orderFinancial.deleteMany({});
        console.log(`   ✅ ${deletedFinancials.count} registros financeiros deletados`);
      }
    } catch (error) {
      console.log('   OrderFinancial não existe ou já está vazia');
    }

    // 6. Verificar resultado final
    console.log('\n📊 Verificação final:');
    const finalOrderCount = await prisma.order.count();
    const finalItemCount = await prisma.orderItem.count();
    
    console.log(`   Orders restantes: ${finalOrderCount}`);
    console.log(`   Order Items restantes: ${finalItemCount}`);

    // 7. Mostrar status das lojas
    console.log('\n🏪 Status das lojas após reset:');
    const stores = await prisma.store.findMany({
      select: {
        id: true,
        name: true,
        identifier: true,
        lastSyncedOrderId: true
      }
    });

    stores.forEach(store => {
      console.log(`   ${store.name} (${store.identifier}): lastSyncedOrderId = ${store.lastSyncedOrderId || 'NULL'}`);
    });

    console.log('\n✅ Reset completo! Banco pronto para nova sincronização.');
    console.log('\n🚀 Para executar nova sincronização, execute:');
    console.log('   npm run sync');

  } catch (error) {
    console.error('❌ Erro durante o reset:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

// Confirmar antes de executar
console.log('⚠️  ATENÇÃO: Este script irá deletar TODAS as orders e dados relacionados!');
console.log('⚠️  Esta ação é IRREVERSÍVEL!');
console.log('⚠️  Certifique-se de ter um backup do banco de dados.');
console.log('⚠️  Pressione Ctrl+C para cancelar ou Enter para continuar...');

process.stdin.once('data', () => {
  resetDatabase();
});

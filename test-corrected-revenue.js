const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testCorrectedRevenue() {
  console.log('🔍 Testando receita corrigida...\n');

  try {
    // 1. Receita com status válidos apenas
    const validStatuses = ['completed', 'enviado', 'comprado', 'fatura-paga'];
    
    const revenueResult = await prisma.order.aggregate({
      _sum: { total: true },
      _count: { id: true },
      where: {
        status: { in: validStatuses }
      }
    });

    const totalRevenue = parseFloat(revenueResult._sum.total?.toString() || '0');
    console.log(`✅ Receita corrigida (apenas status válidos): R$ ${totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    console.log(`   Pedidos válidos: ${revenueResult._count.id}`);

    // 2. Comparar com receita anterior (todos os status exceto cancelled)
    const oldRevenueResult = await prisma.order.aggregate({
      _sum: { total: true },
      _count: { id: true },
      where: {
        status: { not: 'cancelled' }
      }
    });

    const oldTotalRevenue = parseFloat(oldRevenueResult._sum.total?.toString() || '0');
    console.log(`\n❌ Receita anterior (todos exceto cancelled): R$ ${oldTotalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    console.log(`   Pedidos incluídos: ${oldRevenueResult._count.id}`);

    const difference = oldTotalRevenue - totalRevenue;
    console.log(`\n💰 Diferença (valores excluídos): R$ ${difference.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);

    // 3. Mostrar o que foi excluído
    console.log('\n📊 Status excluídos e seus valores:');
    const excludedStatuses = ['cancelled', 'refunded', 'trash', 'invoice-liberado'];
    
    for (const status of excludedStatuses) {
      const statusResult = await prisma.order.aggregate({
        _sum: { total: true },
        _count: { id: true },
        where: { status }
      });
      
      const statusRevenue = parseFloat(statusResult._sum.total?.toString() || '0');
      if (statusResult._count.id > 0) {
        console.log(`   ${status}: ${statusResult._count.id} pedidos, R$ ${statusRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
      }
    }

    // 4. Verificar duplicatas por orderNumber
    console.log('\n🔍 Verificando duplicatas por orderNumber:');
    const duplicateCheck = await prisma.order.findMany({
      where: {
        orderNumber: { not: null },
        status: { in: validStatuses }
      },
      select: {
        orderNumber: true,
        total: true,
        status: true
      }
    });

    const orderNumbers = {};
    duplicateCheck.forEach(order => {
      if (!orderNumbers[order.orderNumber]) {
        orderNumbers[order.orderNumber] = [];
      }
      orderNumbers[order.orderNumber].push(order);
    });

    let duplicatesFound = 0;
    let duplicateValue = 0;

    Object.entries(orderNumbers).forEach(([orderNumber, orders]) => {
      if (orders.length > 1) {
        duplicatesFound++;
        const orderValue = parseFloat(orders[0].total.toString());
        duplicateValue += orderValue * (orders.length - 1); // Valor das duplicatas extras
        console.log(`   ${orderNumber}: ${orders.length} duplicatas, R$ ${orderValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} cada`);
      }
    });

    if (duplicatesFound > 0) {
      console.log(`\n⚠️ Total de duplicatas: ${duplicatesFound} orderNumbers`);
      console.log(`💸 Valor inflacionado por duplicatas: R$ ${duplicateValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
      console.log(`✅ Receita real (sem duplicatas): R$ ${(totalRevenue - duplicateValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    } else {
      console.log('   Nenhuma duplicata encontrada');
    }

    console.log('\n✅ Análise concluída!');

  } catch (error) {
    console.error('❌ Erro na análise:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testCorrectedRevenue();

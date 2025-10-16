const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function removeDuplicates() {
  console.log('🧹 Removendo pedidos duplicados...\n');

  try {
    // 1. Encontrar duplicatas por orderNumber
    const duplicateGroups = await prisma.$queryRaw`
      SELECT orderNumber, COUNT(*) as count
      FROM \`Order\`
      WHERE orderNumber IS NOT NULL
      GROUP BY orderNumber
      HAVING COUNT(*) > 1
    `;

    console.log(`📊 Encontradas ${duplicateGroups.length} orderNumbers com duplicatas`);

    let totalRemoved = 0;

    for (const group of duplicateGroups) {
      const orderNumber = group.orderNumber;
      
      // Buscar todos os pedidos com este orderNumber
      const orders = await prisma.order.findMany({
        where: { orderNumber },
        orderBy: { createdAt: 'asc' }, // Manter o mais antigo
        include: { items: true }
      });

      if (orders.length > 1) {
        // Manter apenas o primeiro (mais antigo)
        const toKeep = orders[0];
        const toRemove = orders.slice(1);

        console.log(`🔄 OrderNumber ${orderNumber}: mantendo ID ${toKeep.id}, removendo ${toRemove.length} duplicatas`);

        for (const order of toRemove) {
          // Primeiro remover os itens do pedido
          if (order.items.length > 0) {
            await prisma.orderItem.deleteMany({
              where: { orderId: order.id }
            });
          }

          // Depois remover o pedido
          await prisma.order.delete({
            where: { id: order.id }
          });

          totalRemoved++;
        }
      }
    }

    console.log(`\n✅ Remoção concluída: ${totalRemoved} pedidos duplicados removidos`);

    // Verificar resultado final
    const finalCount = await prisma.order.count();
    const finalRevenue = await prisma.order.aggregate({
      _sum: { total: true },
      where: {
        status: { in: ['completed', 'enviado', 'comprado', 'fatura-paga'] }
      }
    });

    const cleanRevenue = parseFloat(finalRevenue._sum.total?.toString() || '0');
    
    console.log(`\n📊 Resultado final:`);
    console.log(`   Total de pedidos: ${finalCount}`);
    console.log(`   Receita limpa: R$ ${cleanRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);

  } catch (error) {
    console.error('❌ Erro ao remover duplicatas:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

// Confirmar antes de executar
console.log('⚠️  ATENÇÃO: Este script irá remover pedidos duplicados permanentemente!');
console.log('⚠️  Certifique-se de ter um backup do banco de dados antes de continuar.');
console.log('⚠️  Pressione Ctrl+C para cancelar ou Enter para continuar...');

process.stdin.once('data', () => {
  removeDuplicates();
});

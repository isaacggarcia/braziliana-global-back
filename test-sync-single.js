const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testSingleOrder() {
  console.log('🧪 Testando criação de um pedido simples...\n');

  try {
    // Dados de teste simples
    const testOrder = {
      externalId: "TEST123",
      storeId: 1,
      orderNumber: "TEST123",
      status: "completed",
      total: 100.50,
      subtotal: 90.00,
      taxTotal: 10.50,
      shippingTotal: 0.00,
      currency: "BRL",
      dateCreated: new Date(),
      dateModified: new Date()
    };

    console.log('📝 Tentando criar pedido de teste...');
    console.log('Dados:', JSON.stringify(testOrder, null, 2));

    const createdOrder = await prisma.order.create({
      data: testOrder
    });

    console.log('✅ Pedido criado com sucesso!');
    console.log('ID:', createdOrder.id);

    // Agora testar item do pedido
    const testItem = {
      orderId: createdOrder.id,
      externalId: "ITEM123",
      productId: "PROD123",
      name: "Produto Teste",
      quantity: 1,
      price: 90.00,
      total: 90.00,
      subtotal: 90.00,
      taxTotal: 0.00
    };

    console.log('\n📝 Tentando criar item do pedido...');
    console.log('Dados:', JSON.stringify(testItem, null, 2));

    const createdItem = await prisma.orderItem.create({
      data: testItem
    });

    console.log('✅ Item criado com sucesso!');
    console.log('ID:', createdItem.id);

    // Limpar dados de teste
    console.log('\n🧹 Limpando dados de teste...');
    await prisma.orderItem.delete({ where: { id: createdItem.id } });
    await prisma.order.delete({ where: { id: createdOrder.id } });
    console.log('✅ Limpeza concluída!');

  } catch (error) {
    console.error('❌ Erro no teste:', error.message);
    console.error('Detalhes:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testSingleOrder();

# 🔄 INSTRUÇÕES PARA SINCRONIZAÇÃO CORRIGIDA

## ✅ **PROBLEMAS CORRIGIDOS:**

### **1. Produtos não estavam vindo:**
- ✅ Corrigido parsing de itens do pedido
- ✅ Adicionado logs detalhados para debug
- ✅ Garantido que todos os `line_item` sejam processados

### **2. Valores errados:**
- ✅ Corrigido cálculo de preço unitário: `lineSubtotal / quantity`
- ✅ Usando `_cart_subtotal` como fallback para subtotal
- ✅ Adicionado `|| 0` para evitar NaN
- ✅ Logs mostram valores calculados

### **3. Duplicação entre lojas:**
- ✅ Usando `AND` com `storeId` + `externalId` para busca única
- ✅ Cada loja pode ter pedidos com mesmo ID sem conflito

---

## 🚀 **COMO EXECUTAR:**

### **Passo 1: Limpar banco de dados**
```bash
cd /home/ecopower/Documentos/Projetos/braziliana-global-back
node reset-database.js
```

**O que faz:**
- Deleta todos os `orderItems`
- Deleta todos os `orders`
- Reseta `lastSyncedOrderId` das lojas
- Limpa dados financeiros relacionados

### **Passo 2: Executar sincronização**

**Opção A: Via Frontend (Recomendado)**
1. Acessar: http://localhost:3000/dashboard/sincronizacao
2. Clicar em "Forçar Sincronização"
3. Acompanhar logs no console do backend

**Opção B: Via API diretamente**
```bash
# Sincronizar todas as lojas (limite 100 pedidos por loja)
curl -X GET "http://localhost:3001/api/orders/sync?limit=100"

# Sincronizar loja específica
curl -X GET "http://localhost:3001/api/orders/sync?store=BR&limit=100"
curl -X GET "http://localhost:3001/api/orders/sync?store=US&limit=100"
curl -X GET "http://localhost:3001/api/orders/sync?store=REDIRECIONAMENTO&limit=100"
```

**Opção C: Via Script**
```bash
npm run sync
```

---

## 📊 **LOGS ESPERADOS:**

Durante a sincronização, você verá:

```
📦 Criando pedido 12345 da loja BR
   Itens encontrados: 3
   Processando 3 itens...
      Item: Produto A - Qtd: 2 - Preço Unit: 50.00 - Total: 100.00
      Item: Produto B - Qtd: 1 - Preço Unit: 30.00 - Total: 30.00
      Item: Produto C - Qtd: 5 - Preço Unit: 10.00 - Total: 50.00
   ✅ 3 itens criados com sucesso
```

---

## 🔍 **VERIFICAR RESULTADOS:**

### **1. Verificar pedidos importados:**
```bash
# No Prisma Studio
npx prisma studio

# Ou via SQL
SELECT 
  o.id,
  o.orderNumber,
  s.identifier as loja,
  o.total,
  o.subtotal,
  COUNT(oi.id) as total_itens
FROM Order o
LEFT JOIN Store s ON o.storeId = s.id
LEFT JOIN OrderItem oi ON oi.orderId = o.id
GROUP BY o.id
ORDER BY o.id DESC
LIMIT 20;
```

### **2. Verificar itens dos pedidos:**
```bash
SELECT 
  oi.id,
  o.orderNumber,
  oi.name,
  oi.quantity,
  oi.price,
  oi.total
FROM OrderItem oi
JOIN Order o ON oi.orderId = o.id
ORDER BY oi.id DESC
LIMIT 50;
```

### **3. Verificar se há duplicatas:**
```bash
# Não deve retornar nada
SELECT 
  externalId,
  storeId,
  COUNT(*) as duplicatas
FROM Order
GROUP BY externalId, storeId
HAVING COUNT(*) > 1;
```

---

## ⚠️ **TROUBLESHOOTING:**

### **Problema: Itens ainda não aparecem**
**Solução:**
1. Verificar se `order_item_type = 'line_item'` no WooCommerce
2. Verificar logs do console para ver se itens foram encontrados
3. Verificar conexão com banco MySQL do WooCommerce

### **Problema: Valores ainda errados**
**Solução:**
1. Verificar campos no WooCommerce: `_line_subtotal`, `_line_total`, `_qty`
2. Logs mostram valores calculados - comparar com WooCommerce
3. Verificar se moeda está correta

### **Problema: Duplicatas entre lojas**
**Solução:**
- Já corrigido! Agora usa `storeId + externalId` como chave única
- Cada loja pode ter pedido com mesmo ID

---

## 📈 **MELHORIAS IMPLEMENTADAS:**

1. ✅ **Logs detalhados:** Ver exatamente o que está sendo importado
2. ✅ **Cálculo correto de preços:** `unitPrice = lineSubtotal / quantity`
3. ✅ **Fallbacks:** Evita NaN com `|| 0`
4. ✅ **Identificação única:** `storeId + externalId`
5. ✅ **Contador de itens:** Mostra quantos itens foram criados

---

## 🎯 **PRÓXIMOS PASSOS:**

Após sincronização bem-sucedida:
1. ✅ Verificar se todos os pedidos foram importados
2. ✅ Verificar se todos os itens estão presentes
3. ✅ Validar valores (total, subtotal, preços)
4. ✅ Testar geração de etiquetas
5. ✅ Configurar sincronização automática (cron)

---

**Sistema pronto para importação correta! 🚀**

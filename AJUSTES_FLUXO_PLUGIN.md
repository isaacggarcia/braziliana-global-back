# 🔄 AJUSTES PARA REPLICAR 100% O FLUXO DO PLUGIN WORDPRESS

**Data:** 16/10/2025  
**Status:** Em Andamento

---

## ✅ **CONCLUÍDO**

### **Backend - Package Controller**
- ✅ Adicionado endpoint `POST /api/packages/load-order` - Carrega dados do pedido
- ✅ Adicionado endpoint `POST /api/packages` - Cria pacote no banco (sem Correios)
- ✅ Adicionado endpoint `POST /api/packages/:id/create-correios` - Cria nos Correios
- ✅ Adicionado endpoint `GET /api/packages/available-for-container` - Lista disponíveis

---

## 🔄 **EM ANDAMENTO**

### **Próximos Passos:**

1. **Registrar Rotas** (package-redirect.routes.ts)
   - Adicionar as 4 novas rotas

2. **Criar Página de Pacotes Completa** (Frontend)
   - Select de loja (BR, US, Redirecionamento)
   - Campo número do pedido
   - Botão "Carregar Dados"
   - Formulário completo editável
   - Botão "Criar Pacote"
   - Botão "Criar nos Correios"
   - Botão "Gerar Etiqueta PDF"

3. **Ajustar Listagens com Filtros**
   - Containers: só mostrar pacotes com tracking e sem container
   - Faturas: só mostrar containers com unit code e sem fatura
   - Embarques: só mostrar faturas com CN38 e sem embarque

4. **Revisar PDFs**
   - Garantir que são pixel-perfect iguais ao plugin

---

## 📋 **FLUXO CORRETO (Como no Plugin)**

### **1. PACOTES**
1. Usuário seleciona loja
2. Digita número do pedido
3. Clica "Carregar Dados" → Preenche formulário
4. Edita campos se necessário
5. Clica "Criar Pacote" → Salva no banco
6. Clica "Criar nos Correios" → Recebe tracking code
7. Clica "Gerar Etiqueta" → Download PDF

### **2. CONTAINERS**
1. Lista pacotes disponíveis (com tracking, sem container)
2. Seleciona múltiplos pacotes
3. Preenche dados do container
4. Cria container
5. Cria unitizador nos Correios
6. Gera etiqueta do container

### **3. FATURAS**
1. Lista containers disponíveis (com unit code, sem fatura)
2. Seleciona múltiplos containers
3. Cria fatura
4. Cria CN38 nos Correios (assíncrono)
5. Verifica status
6. Gera PDF da fatura

### **4. EMBARQUES**
1. Lista faturas disponíveis (com CN38, sem embarque)
2. Seleciona múltiplas faturas
3. Preenche dados do voo
4. Cria embarque
5. Confirma nos Correios

---

## 🎯 **DIFERENÇAS CRÍTICAS**

### **Antes (Simplificado):**
- ❌ Criava pacote direto com IDs
- ❌ Não carregava dados do pedido
- ❌ Não permitia edição antes de criar
- ❌ Listagens mostravam todos os registros

### **Agora (Igual ao Plugin):**
- ✅ Carrega dados do pedido primeiro
- ✅ Permite edição completa
- ✅ Cria em etapas (banco → Correios → PDF)
- ✅ Listagens filtram apenas disponíveis

---

## 📝 **ENDPOINTS CRIADOS**

```typescript
POST /api/packages/load-order
Body: { storeId: number, orderNumber: string }
Response: { orderId, recipientData, packageData, items }

POST /api/packages
Body: { orderId, packagingWidth, packagingHeight, ... }
Response: { package }

POST /api/packages/:id/create-correios
Response: { trackingCode }

GET /api/packages/available-for-container
Response: { packages[] } // Apenas com tracking e sem container
```

---

## ⚠️ **IMPORTANTE**

Os PDFs precisam ser **IDÊNTICOS** aos do plugin WordPress.
Qualquer diferença milimétrica pode causar rejeição pelos Correios.

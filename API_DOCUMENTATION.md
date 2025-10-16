# Braziliana Global - API Documentation

## Base URL
```
http://localhost:3000
```

## Authentication
Most endpoints require authentication via JWT token in the Authorization header:
```
Authorization: Bearer <jwt_token>
```

---

## 🔐 Authentication Routes
**Base Path:** `/api/auth`

### POST `/api/auth/login`
Login do usuário
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

### POST `/api/auth/register`
Registro de novo usuário
```json
{
  "name": "Nome do Usuário",
  "email": "user@example.com",
  "password": "password123",
  "role": "admin"
}
```

### POST `/api/auth/reset-password`
Reset de senha
```json
{
  "email": "user@example.com"
}
```

### GET `/api/auth/me` 🔒
Obter dados do usuário logado

### POST `/api/auth/change-password` 🔒
Alterar senha do usuário
```json
{
  "currentPassword": "oldpassword",
  "newPassword": "newpassword"
}
```

---

## 📦 Orders Routes
**Base Path:** `/api/orders`

### POST `/api/orders/sync` 🔒
Sincronizar pedidos do WooCommerce

### POST `/api/orders/sync-incremental` 🔒
Sincronização incremental de pedidos
```json
{
  "batchSize": 100,
  "sinceDate": "2024-01-01T00:00:00Z"
}
```

### POST `/api/orders/sync/auto` 🔒
Executar sincronização automática em background

### GET `/api/orders/` 🔒
Listar pedidos com filtros
**Query Parameters:**
- `status` - Status do pedido
- `dateFrom` - Data inicial (YYYY-MM-DD)
- `dateTo` - Data final (YYYY-MM-DD)
- `customerId` - ID do cliente
- `page` - Página (padrão: 1)
- `limit` - Limite por página (padrão: 20)

### GET `/api/orders/:id` 🔒
Buscar pedido por ID

### PUT `/api/orders/:id/financials` 🔒
Atualizar dados financeiros do pedido
```json
{
  "cost": 100.50,
  "profit": 25.00,
  "expenses": 15.00
}
```

---

## 💰 Financial Routes
**Base Path:** `/api/financial`

### GET `/api/financial/summary` 🔒
Resumo financeiro geral

### GET `/api/financial/profitability` 🔒
Relatório de lucratividade

### POST `/api/financial/expenses` 🔒
Criar nova despesa
```json
{
  "description": "Descrição da despesa",
  "amount": 100.00,
  "category": "operational",
  "date": "2024-01-01"
}
```

### GET `/api/financial/expenses/summary` 🔒
Resumo de despesas

---

## 📊 Dashboard Routes
**Base Path:** `/api/dashboard`

### GET `/api/dashboard/` 🔒
Estatísticas completas do dashboard

### GET `/api/dashboard/summary` 🔒
Resumo executivo

### GET `/api/dashboard/alerts` 🔒
Alertas do sistema

### GET `/api/dashboard/activity` 🔒
Atividades recentes
**Query Parameters:**
- `limit` - Número de atividades (padrão: 20)

### GET `/api/dashboard/performance` 🔒
Métricas de performance

### GET `/api/dashboard/geographic` 🔒
Dados geográficos

### GET `/api/dashboard/charts/:type` 🔒
Dados para gráficos específicos
**Path Parameters:**
- `type` - Tipo do gráfico (orders, revenue, shipping)

---

## 📈 Reports Routes
**Base Path:** `/api/reports`

### GET `/api/reports/types` 🔒
Tipos de relatórios disponíveis

### GET `/api/reports/stats` 🔒
Estatísticas de relatórios

### GET `/api/reports/configs` 🔒
Configurações de relatórios

### POST `/api/reports/configs` 🔒
Criar configuração de relatório
```json
{
  "name": "Relatório Mensal",
  "type": "orders",
  "filters": {
    "dateFrom": "2024-01-01",
    "dateTo": "2024-01-31"
  },
  "schedule": "monthly"
}
```

### POST `/api/reports/configs/:id/execute` 🔒
Executar relatório por configuração

### GET `/api/reports/orders` 🔒
Gerar relatório de pedidos
**Query Parameters:**
- `dateFrom` - Data inicial
- `dateTo` - Data final
- `status` - Status dos pedidos
- `groupBy` - Agrupar por (date, status, customer)

### GET `/api/reports/financial` 🔒
Gerar relatório financeiro
**Query Parameters:**
- `dateFrom` - Data inicial
- `dateTo` - Data final
- `type` - Tipo (revenue, expenses, profit)

### GET `/api/reports/shipping` 🔒
Gerar relatório de envios
**Query Parameters:**
- `dateFrom` - Data inicial
- `dateTo` - Data final
- `carrier` - Transportadora

### GET `/api/reports/customers` 🔒
Gerar relatório de clientes
**Query Parameters:**
- `dateFrom` - Data inicial
- `dateTo` - Data final
- `country` - País

### POST `/api/reports/custom` 🔒
Gerar relatório personalizado
```json
{
  "type": "custom",
  "filters": {},
  "groupBy": "date",
  "metrics": ["orders", "revenue"]
}
```

### GET `/api/reports/export/:type` 🔒
Exportar relatórios
**Path Parameters:**
- `type` - Tipo de exportação (pdf, csv, excel)

---

## 📍 Pickup Points Routes
**Base Path:** `/api/pickup-points`

### POST `/api/pickup-points/pickup-points` 🔒
Criar ponto de coleta
```json
{
  "name": "Ponto Central",
  "address": "Rua das Flores, 123",
  "city": "São Paulo",
  "state": "SP",
  "zipCode": "01234-567",
  "phone": "(11) 99999-9999",
  "operatingHours": "08:00-18:00",
  "isActive": true
}
```

### GET `/api/pickup-points/pickup-points` 🔒
Listar pontos de coleta
**Query Parameters:**
- `city` - Cidade
- `state` - Estado
- `isActive` - Ativo (true/false)

### GET `/api/pickup-points/pickup-points/:id` 🔒
Obter ponto de coleta por ID

### PUT `/api/pickup-points/pickup-points/:id` 🔒
Atualizar ponto de coleta

### DELETE `/api/pickup-points/pickup-points/:id` 🔒
Deletar ponto de coleta

### POST `/api/pickup-points/pickup-requests` 🔒
Criar solicitação de pickup
```json
{
  "pickupPointId": 1,
  "orderId": "12345",
  "scheduledDate": "2024-01-15T10:00:00Z",
  "notes": "Entregar pela manhã"
}
```

### GET `/api/pickup-points/pickup-requests` 🔒
Listar solicitações de pickup

### PUT `/api/pickup-points/pickup-requests/:id/status` 🔒
Atualizar status do pickup
```json
{
  "status": "completed",
  "notes": "Entregue com sucesso"
}
```

### PUT `/api/pickup-points/pickup-requests/:id/schedule` 🔒
Agendar pickup
```json
{
  "scheduledDate": "2024-01-15T14:00:00Z"
}
```

### GET `/api/pickup-points/pickup-statistics` 🔒
Estatísticas de pickup

### POST `/api/pickup-points/pickup-points/nearby` 🔒
Encontrar pontos próximos
```json
{
  "latitude": -23.5505,
  "longitude": -46.6333,
  "radius": 10
}
```

---

## 🚚 UPS/Stamps Routes
**Base Path:** `/api/ups-stamps`

### POST `/api/ups-stamps/ups/rates` 🔒
Obter cotações UPS
```json
{
  "from": {
    "zipCode": "01234-567",
    "country": "BR"
  },
  "to": {
    "zipCode": "90210",
    "country": "US"
  },
  "package": {
    "weight": 1.5,
    "length": 20,
    "width": 15,
    "height": 10
  }
}
```

### POST `/api/ups-stamps/ups/labels` 🔒
Criar etiqueta UPS
```json
{
  "from": {...},
  "to": {...},
  "package": {...},
  "serviceType": "UPS_STANDARD"
}
```

### POST `/api/ups-stamps/ups/labels/order/:orderId` 🔒
Criar etiqueta a partir de pedido

### DELETE `/api/ups-stamps/ups/labels/:trackingNumber` 🔒
Cancelar etiqueta

### GET `/api/ups-stamps/ups/track/:trackingNumber` 🔒
Rastrear pacote

### POST `/api/ups-stamps/ups/validate-address` 🔒
Validar endereço
```json
{
  "address": "123 Main St",
  "city": "New York",
  "state": "NY",
  "zipCode": "10001",
  "country": "US"
}
```

### GET `/api/ups-stamps/ups/services` 🔒
Listar serviços disponíveis

---

## 🌍 Geographic Zones Routes
**Base Path:** `/api/geographic-zones`

### POST `/api/geographic-zones/zones` 🔒
Criar zona geográfica
```json
{
  "name": "Zona Sul SP",
  "description": "Região Sul de São Paulo",
  "country": "BR",
  "state": "SP",
  "cities": ["São Paulo"],
  "zipCodeRanges": ["04000-000", "04999-999"],
  "isActive": true
}
```

### GET `/api/geographic-zones/zones` 🔒
Listar zonas geográficas

### GET `/api/geographic-zones/zones/:id` 🔒
Obter zona por ID

### PUT `/api/geographic-zones/zones/:id` 🔒
Atualizar zona

### DELETE `/api/geographic-zones/zones/:id` 🔒
Deletar zona

### POST `/api/geographic-zones/zones/find-address` 🔒
Encontrar zona para endereço
```json
{
  "zipCode": "04567-890",
  "city": "São Paulo",
  "state": "SP"
}
```

### GET `/api/geographic-zones/zones/statistics` 🔒
Estatísticas das zonas

### POST `/api/geographic-zones/zones/create-defaults` 🔒
Criar zonas padrão

### POST `/api/geographic-zones/zones/test-match` 🔒
Testar correspondência de endereço

---

## 🔢 Numbering Routes
**Base Path:** `/api/numbering`

### POST `/api/numbering/` 🔒
Criar configuração de numeração
```json
{
  "name": "Etiquetas FBOND",
  "prefix": "FBOND",
  "suffix": "",
  "currentNumber": 1,
  "increment": 1,
  "minDigits": 5,
  "isActive": true
}
```

### GET `/api/numbering/` 🔒
Listar configurações de numeração

### GET `/api/numbering/stats` 🔒
Estatísticas de numeração

### POST `/api/numbering/defaults` 🔒
Criar configurações padrão

### GET `/api/numbering/:id` 🔒
Obter configuração por ID

### PUT `/api/numbering/:id` 🔒
Atualizar configuração

### DELETE `/api/numbering/:id` 🔒
Deletar configuração

### POST `/api/numbering/:id/generate` 🔒
Gerar próximo número

### GET `/api/numbering/:id/preview` 🔒
Visualizar próximo número

### POST `/api/numbering/:id/reset` 🔒
Resetar numeração

### POST `/api/numbering/name/:name/generate` 🔒
Gerar por nome da configuração

### POST `/api/numbering/prefix/:prefix/generate` 🔒
Gerar por prefixo

---

## 📋 Label History Routes
**Base Path:** `/api/label-history`

### POST `/api/label-history/` 🔒
Criar entrada no histórico
```json
{
  "trackingNumber": "FBOND00001",
  "orderId": "12345",
  "carrier": "UPS",
  "service": "UPS Standard",
  "cost": 25.50,
  "status": "created"
}
```

### GET `/api/label-history/` 🔒
Listar histórico com filtros
**Query Parameters:**
- `carrier` - Transportadora
- `status` - Status
- `dateFrom` - Data inicial
- `dateTo` - Data final

### GET `/api/label-history/stats` 🔒
Estatísticas do histórico

### GET `/api/label-history/export` 🔒
Exportar histórico para CSV

### GET `/api/label-history/:id` 🔒
Obter histórico por ID

### PUT `/api/label-history/:id/status` 🔒
Atualizar status
```json
{
  "status": "delivered",
  "notes": "Entregue com sucesso"
}
```

### DELETE `/api/label-history/:id` 🔒
Deletar entrada

### GET `/api/label-history/tracking/:trackingNumber` 🔒
Obter por número de rastreamento

### GET `/api/label-history/order/:orderId` 🔒
Obter por pedido

---

## 📍 Delivery Locations Routes
**Base Path:** `/api/delivery-locations`

### POST `/api/delivery-locations/delivery-locations` 🔒
Criar localização de entrega
```json
{
  "name": "Centro de Distribuição SP",
  "address": "Av. Paulista, 1000",
  "city": "São Paulo",
  "state": "SP",
  "zipCode": "01310-100",
  "type": "warehouse",
  "isActive": true
}
```

### GET `/api/delivery-locations/delivery-locations` 🔒
Listar localizações

### GET `/api/delivery-locations/delivery-locations/:id` 🔒
Obter localização por ID

### PUT `/api/delivery-locations/delivery-locations/:id` 🔒
Atualizar localização

### DELETE `/api/delivery-locations/delivery-locations/:id` 🔒
Deletar localização

### POST `/api/delivery-locations/delivery-time-configs` 🔒
Criar configuração de prazo
```json
{
  "fromZone": "SP",
  "toZone": "RJ",
  "minDays": 2,
  "maxDays": 5,
  "carrier": "Correios"
}
```

### GET `/api/delivery-locations/delivery-time-configs` 🔒
Listar configurações de prazo

### PUT `/api/delivery-locations/delivery-time-configs/:id` 🔒
Atualizar configuração de prazo

### DELETE `/api/delivery-locations/delivery-time-configs/:id` 🔒
Deletar configuração de prazo

### POST `/api/delivery-locations/delivery/calculate-time` 🔒
Calcular tempo de entrega
```json
{
  "fromZipCode": "01310-100",
  "toZipCode": "20040-020",
  "carrier": "Correios"
}
```

### POST `/api/delivery-locations/delivery-locations/nearby` 🔒
Encontrar localizações próximas

### GET `/api/delivery-locations/delivery-statistics` 🔒
Estatísticas de entrega

---

## 🔍 Advanced Filters Routes
**Base Path:** `/api/advanced-filters`

### POST `/api/advanced-filters/orders/filter` 🔒
Filtrar pedidos avançado
```json
{
  "filters": {
    "status": ["processing", "shipped"],
    "dateRange": {
      "from": "2024-01-01",
      "to": "2024-01-31"
    },
    "totalRange": {
      "min": 50,
      "max": 500
    },
    "customer": {
      "country": "BR",
      "state": "SP"
    }
  },
  "sort": {
    "field": "createdAt",
    "order": "desc"
  },
  "pagination": {
    "page": 1,
    "limit": 20
  }
}
```

### GET `/api/advanced-filters/orders/filter-options` 🔒
Opções disponíveis para filtros

### POST `/api/advanced-filters/orders/filter-stats` 🔒
Estatísticas dos filtros aplicados

### GET `/api/advanced-filters/orders/search` 🔒
Busca rápida
**Query Parameters:**
- `q` - Termo de busca
- `type` - Tipo de busca (order, customer, product)

---

## 🔄 Sync Routes
**Base Path:** `/api/sync`

### GET `/api/sync/config` 🔒
Obter configuração de sincronização

### PUT `/api/sync/config` 🔒
Atualizar configuração
```json
{
  "autoSync": true,
  "interval": 300,
  "batchSize": 100,
  "stores": ["BR", "US"]
}
```

### POST `/api/sync/manual` 🔒
Executar sincronização manual

### POST `/api/sync/start` 🔒
Iniciar sincronização automática

### POST `/api/sync/stop` 🔒
Parar sincronização automática

### GET `/api/sync/status` 🔒
Status da sincronização

### GET `/api/sync/stats` 🔒
Estatísticas da última sincronização

### GET `/api/sync/health` 🔒
Health check da sincronização

### POST `/api/sync/test` 🔒
Executar sincronização de teste

### POST `/api/sync/full` 🔒
Executar sincronização completa

### POST `/api/sync/cleanup` 🔒
Limpar dados antigos

---

## ⚙️ Config Routes
**Base Path:** `/api/config`

### GET `/api/config/` 🔒
Listar configurações

### POST `/api/config/` 🔒
Criar configuração
```json
{
  "key": "app.timezone",
  "value": "America/Sao_Paulo",
  "category": "general"
}
```

### GET `/api/config/:key` 🔒
Obter configuração por chave

### PUT `/api/config/:key` 🔒
Atualizar configuração

### DELETE `/api/config/:key` 🔒
Deletar configuração

---

## 📄 Declaration Routes
**Base Path:** `/api/declarations`

### GET `/api/declarations/` 🔒
Listar declarações

### POST `/api/declarations/` 🔒
Criar declaração
```json
{
  "orderId": "12345",
  "type": "customs",
  "items": [
    {
      "description": "Produto A",
      "quantity": 2,
      "value": 50.00,
      "weight": 0.5
    }
  ],
  "totalValue": 100.00,
  "currency": "USD"
}
```

### GET `/api/declarations/:id` 🔒
Obter declaração por ID

### PUT `/api/declarations/:id` 🔒
Atualizar declaração

### DELETE `/api/declarations/:id` 🔒
Deletar declaração

---

## 📦 Packslip Routes
**Base Path:** `/api/packslips`

### GET `/api/packslips/` 🔒
Listar packslips

### POST `/api/packslips/` 🔒
Gerar packslip
```json
{
  "orderId": "12345",
  "includeItems": true,
  "includeCustomer": true,
  "notes": "Manuseie com cuidado"
}
```

### GET `/api/packslips/:id` 🔒
Obter packslip por ID

### GET `/api/packslips/:id/download` 🔒
Download do packslip em PDF

### POST `/api/packslips/:id/regenerate` 🔒
Regenerar packslip

### DELETE `/api/packslips/:id` 🔒
Deletar packslip

---

## 🔄 Enhanced Sync Routes
**Base Path:** `/api/enhanced-sync`

### POST `/api/enhanced-sync/sync/complete/:store` 🔒
Sincronização completa por loja
**Path Parameters:**
- `store` - Identificador da loja (BR, US, REDIRECIONAMENTO)
```json
{
  "batchSize": 100,
  "sinceDate": "2024-01-01T00:00:00Z"
}
```

### POST `/api/enhanced-sync/sync/complete/all` 🔒
Sincronização completa de todas as lojas
```json
{
  "batchSize": 100
}
```

### GET `/api/enhanced-sync/sync/status` 🔒
Status da sincronização por loja

### GET `/api/enhanced-sync/sync/stats` 🔒
Estatísticas detalhadas da sincronização

---

## 📦 Package Redirect Routes
**Base Path:** `/api/packages`

### GET `/api/packages/packages/:packageId/label` 🔒
Gerar etiqueta de pacote

### GET `/api/packages/orders/:orderId/label` 🔒
Gerar etiqueta de pedido

### POST `/api/packages/packages/labels/batch` 🔒
Gerar etiquetas em lote
```json
{
  "packageIds": [1, 2, 3, 4, 5],
  "labelType": "shipping"
}
```

### GET `/api/packages/labels/:trackingCode` 🔒
Obter etiqueta por código de rastreamento

### GET `/api/packages/orders/:orderId/labels` 🔒
Obter etiquetas de um pedido

### PUT `/api/packages/labels/:trackingCode/status` 🔒
Atualizar status da etiqueta

### DELETE `/api/packages/labels/:trackingCode` 🔒
Deletar etiqueta

### POST `/api/packages/orders/:orderId/correios-package` 🔒
Criar pacote com etiqueta via Correios

### POST `/api/packages/orders/:orderId/workflow` 🔒
Executar workflow completo para pedido

### POST `/api/packages/workflow/batch` 🔒
Executar workflow em lote
```json
{
  "orderIds": ["12345", "12346", "12347"]
}
```

### POST `/api/packages/workflow/automatic` 🔒
Processamento automático de workflow

### GET `/api/packages/orders/:orderId/workflow/status` 🔒
Status do workflow do pedido

### POST `/api/packages/departure/confirm` 🔒
Confirmar embarque
```json
{
  "departureId": "DEP001",
  "airline": "LATAM",
  "flightNumber": "LA3090"
}
```

### GET `/api/packages/correios/balance` 🔒
Saldo de códigos Correios

### GET `/api/packages/correios/airlines` 🔒
Lista de companhias aéreas

### GET `/api/packages/correios/health` 🔒
Health check da API Correios

### POST `/api/packages/packages` 🔒
Criar pacote
```json
{
  "orderId": "12345",
  "weight": 1.5,
  "dimensions": {
    "length": 20,
    "width": 15,
    "height": 10
  }
}
```

### GET `/api/packages/packages` 🔒
Listar pacotes
**Query Parameters:**
- `status` - Status do pacote
- `dateFrom` - Data inicial
- `dateTo` - Data final

### PUT `/api/packages/packages/:packageId` 🔒
Atualizar pacote

### POST `/api/packages/redirecionamento-faturas` 🔒
Criar fatura de redirecionamento
```json
{
  "customerId": "CUST001",
  "items": [
    {
      "description": "Taxa de redirecionamento",
      "quantity": 1,
      "unitPrice": 25.00
    }
  ],
  "dueDate": "2024-02-15"
}
```

### GET `/api/packages/redirecionamento-faturas` 🔒
Listar faturas de redirecionamento

### GET `/api/packages/redirecionamento-faturas/:faturaId/pdf` 🔒
Gerar PDF da fatura

### PUT `/api/packages/redirecionamento-faturas/:faturaId/status` 🔒
Atualizar status da fatura

---

## 🏥 System Routes

### GET `/health`
Health check do sistema
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### GET `/`
Informações da API
```json
{
  "message": "Braziliana Global API",
  "version": "1.0.0",
  "docs": "/docs"
}
```

---

## 📝 Response Format

### Success Response
```json
{
  "success": true,
  "data": {...},
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message",
  "details": "Detailed error information",
  "code": "ERROR_CODE"
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

---

## 🔒 Authentication Notes
- Routes marked with 🔒 require authentication
- JWT tokens expire after 24 hours
- Refresh tokens are not implemented yet
- Role-based access control is available for admin functions

## 📊 Rate Limiting
- 100 requests per minute per IP
- 1000 requests per hour per authenticated user
- Bulk operations have separate limits

## 🚀 Performance Tips
- Use pagination for large datasets
- Implement caching on frontend for static data
- Use batch operations when possible
- Filter data at API level rather than frontend

---

*Last updated: 2025-01-21*

# 📋 PLANO DE AÇÃO COMPLETO - Integração Correios Braziliana Global

## 🎯 OBJETIVO

Replicar **100%** a funcionalidade de integração com Correios do plugin WordPress `woocommerce-package-redirect` no sistema Braziliana Global (backend Fastify + frontend Next.js).

**Data de Criação:** 16/10/2025  
**Estimativa Total:** 44 horas (~1 semana)

---

## 📊 ANÁLISE DO PLUGIN WORDPRESS (REFERÊNCIA)

### **Localização do Plugin:**
`/home/ecopower/Documentos/Projetos/woocommerce-package-redirect`

### **Estrutura de Classes Correios:**

1. **`WPR_Correios_Service`** - Serviço de comunicação com API dos Correios
2. **`WPR_Envios`** (Pacotes) - Geração de etiquetas individuais de pacotes
3. **`WPR_Container`** (Unitizadores) - Agrupamento de múltiplos pacotes
4. **`WPR_Bill`** (Faturas CN38) - Consolidação de containers para embarque
5. **`WPR_Departure`** (Embarques) - Confirmação de voo e embarque

### **Fluxo Completo do Plugin:**

```
PEDIDO WOOCOMMERCE
    ↓
1. CRIAR PACOTE (Package)
   - Busca dados do pedido WooCommerce
   - Chama API Correios: POST /packet/v1/packages
   - Recebe tracking code (código de rastreio)
   - Gera PDF da etiqueta individual (100mm x 150mm)
   - Armazena tracking code no banco
    ↓
2. CRIAR CONTAINER (Unit/Unitizador)
   - Agrupa múltiplos pacotes (com tracking code)
   - Chama API Correios: POST /packet/v1/units
   - Recebe unit code (código do unitizador)
   - Gera PDF da etiqueta do container (220mm x 110mm)
   - Vincula pacotes ao container
    ↓
3. CRIAR FATURA (Bill CN38)
   - Agrupa múltiplos containers
   - Chama API Correios: POST /packet/v1/cn38request (assíncrono)
   - Polling até status != 'Processing'
   - Recebe CN38 code (código da fatura)
   - Gera PDF da fatura de entrega (A4 - 210mm x 297mm)
   - Vincula containers à fatura
    ↓
4. CONFIRMAR EMBARQUE (Departure)
   - Agrupa múltiplas faturas CN38
   - Informa dados do voo (número, companhia, datas, aeroportos)
   - Chama API Correios: PUT /packet/v1/cn38request/departure
   - Confirma embarque
   - Atualiza status das faturas
```

### **Geração de PDFs (Dompdf + Barcode):**

#### **1. Etiqueta de Pacote (100mm x 150mm = 283.5pt x 425.2pt):**

**Bibliotecas do Plugin:**
- Dompdf (geração de PDF)
- Milon\Barcode\DNS1D (códigos de barras C128)

**Conteúdo da Etiqueta:**
- Logo da empresa (Transamerica) + Logo Correios
- Código de barras do tracking code (C128)
- Dados do remetente (EUA): nome, endereço, cidade, estado, CEP, país, email, website
- Dados do destinatário (Brasil): nome, CPF, endereço completo, cidade, estado, CEP, email, telefone
- Informações do pacote: peso (g), dimensões (cm), valor declarado, frete, seguro
- Código de barras do CEP do destinatário
- Modalidade: PACKET STANDARD (33162) ou PACKET EXPRESS (33170)
- Método de pagamento: DDU/DDP/PRC
- Lista de produtos (até 3): NCM, descrição, quantidade, valor, peso
- Endereço de devolução no Brasil

#### **2. Etiqueta de Container (220mm x 110mm = 623.6pt x 311.8pt):**

**Conteúdo:**
- Logos (empresa + Correios + modalidade)
- Código de barras do unit code (C128)
- Número do despacho (CN38)
- Grupo de triagem (1-5)
- Dados da empresa no Brasil (endereço, CEP, CNPJ)
- Número serial da mala, voo, AWB
- Datas e aeroportos
- Quantidade de itens e peso total
- Método de pagamento

#### **3. Fatura CN38 (A4 = 595.3pt x 841.9pt):**

**Conteúdo:**
- Logo da empresa
- Título: "FATURA DE ENTREGA (Delivery Bill)"
- Operador de origem, número da fatura (CN38), contrato
- Companhia aérea, número do voo, datas
- Modalidade de serviço, checkboxes (peso, DDU/PRC)
- Aeroportos (partida, transbordo, chegada)
- Tabela de containers (até 12): dispatch, serial, peso, lacre, observações
- Totais: quantidade e peso
- Seção de assinaturas (3 campos)

---

## 🔧 IMPLEMENTAÇÃO NO BACKEND

### **FASE 1: Ajustar Service Correios** ⏱️ 2h

**Arquivo:** `/src/services/correios-api.service.ts`

**Status:** ✅ 95% Implementado

**Tarefa:** Adicionar método `cancelUnit()`

```typescript
async cancelUnit(unitCode: string): Promise<void> {
  const url = `${this.baseUrl}/packet/v1/units/${unitCode}`;
  await this.httpClient.delete(url);
}
```

---

### **FASE 2: Criar Service de Geração de PDF** ⏱️ 8h

**Novo Arquivo:** `/src/services/label-pdf.service.ts`

**Instalar Dependências:**
```bash
npm install pdfkit canvas jsbarcode
npm install @types/pdfkit --save-dev
```

**Métodos Principais:**
- `generatePackageLabel(packageId: number): Promise<string>`
- `generateContainerLabel(containerId: number): Promise<string>`
- `generateBillLabel(billId: number): Promise<string>`
- `generateBarcode(code: string): string` (privado)
- `imageToBase64(path: string): string` (privado)

**Observações:**
- PDFs devem ser IDÊNTICOS ao plugin WordPress
- Armazenar em `/uploads/labels/`
- Atualizar banco com caminho do PDF

---

### **FASE 3: Criar Controllers** ⏱️ 6h

#### **3.1 Container Controller**
**Arquivo:** `/src/controllers/container.controller.ts`

**Endpoints:**
- `GET /api/containers` - Listar
- `POST /api/containers` - Criar
- `POST /api/containers/:id/correios-unit` - Criar unitizador
- `POST /api/containers/:id/label` - Gerar PDF
- `DELETE /api/containers/:id` - Deletar (cancela nos Correios)

#### **3.2 Bill Controller**
**Arquivo:** `/src/controllers/bill.controller.ts`

**Endpoints:**
- `GET /api/bills` - Listar
- `POST /api/bills` - Criar
- `POST /api/bills/:id/correios-cn38` - Criar fatura (assíncrono)
- `GET /api/bills/:id/status` - Verificar status
- `POST /api/bills/:id/label` - Gerar PDF

#### **3.3 Departure Controller**
**Arquivo:** `/src/controllers/departure.controller.ts`

**Endpoints:**
- `GET /api/departures` - Listar
- `POST /api/departures` - Criar
- `POST /api/departures/:id/confirm` - Confirmar embarque
- `GET /api/airlines` - Listar companhias aéreas

#### **3.4 Ajustar Package Controller**
**Arquivo:** `/src/controllers/package-redirect.controller.ts`

**Adicionar:**
- `POST /api/packages/:id/correios-package` - Criar pacote
- `POST /api/packages/:id/correios-label` - Gerar PDF

---

### **FASE 4: Criar Rotas** ⏱️ 2h

**Arquivo:** `/src/routes/index.ts`

**Adicionar:**
```typescript
await fastify.register(containerRoutes, { prefix: '/api/containers' });
await fastify.register(billRoutes, { prefix: '/api/bills' });
await fastify.register(departureRoutes, { prefix: '/api/departures' });
```

**Criar arquivos de rotas:**
- `/src/routes/container.routes.ts`
- `/src/routes/bill.routes.ts`
- `/src/routes/departure.routes.ts`

---

### **FASE 5: Atualizar Schema Prisma** ⏱️ 1h

**Arquivo:** `/prisma/schema.prisma`

**Adicionar campos:**

```prisma
model Package {
  // ... campos existentes
  labelPdfPath    String?
  labelGenerated  Boolean @default(false)
}

model Container {
  // ... campos existentes
  labelPdfPath    String?
  labelGenerated  Boolean @default(false)
}

model Bill {
  // ... campos existentes
  labelPdfPath    String?
  labelGenerated  Boolean @default(false)
  requestId       String? // ID da requisição assíncrona
  requestStatus   String? // Processing, Completed, Error
}
```

**Executar:**
```bash
npx prisma migrate dev --name add_label_fields
npx prisma generate
```

---

## 🎨 IMPLEMENTAÇÃO NO FRONTEND

### **FASE 6: Criar Páginas** ⏱️ 12h

#### **6.1 Página de Containers**
**Arquivo:** `/app/dashboard/containers/page.tsx`

**Funcionalidades:**
- Tabela: ID, Unit Code, Nº Pacotes, Peso, Status, Ações
- Botão "Criar Container"
- Modal: seleção de pacotes, dados do container
- Botão "Criar Unitizador nos Correios"
- Botão "Gerar Etiqueta PDF"
- Botão "Cancelar" (deleta e cancela nos Correios)

#### **6.2 Página de Faturas CN38**
**Arquivo:** `/app/dashboard/faturas/page.tsx`

**Funcionalidades:**
- Tabela: ID, CN38 Code, Nº Containers, Status, Ações
- Botão "Criar Fatura"
- Modal: seleção de containers
- Botão "Criar Fatura nos Correios"
- Indicador de progresso (polling)
- Botão "Gerar PDF da Fatura"
- Botão "Ver Status"

#### **6.3 Página de Embarques**
**Arquivo:** `/app/dashboard/embarques/page.tsx`

**Funcionalidades:**
- Tabela: ID, Nº Voo, Companhia, Data, Status, Ações
- Botão "Criar Embarque"
- Modal: seleção de faturas, dados do voo
- Select de companhias aéreas (API)
- Botão "Confirmar Embarque"
- Status visual (Confirmado/Erro)

#### **6.4 Ajustar Página de Pacotes**
**Arquivo:** `/app/dashboard/pacotes/page.tsx`

**Adicionar:**
- Botão "Criar Pacote Correios"
- Botão "Gerar Etiqueta PDF"
- Download da etiqueta
- Visualização do tracking code

---

### **FASE 7: Atualizar API Client** ⏱️ 2h

**Arquivo:** `/lib/api.ts`

**Adicionar:**

```typescript
export const containersApi = {
  getContainers: () => apiRequest('/api/containers'),
  createContainer: (data) => apiRequest('/api/containers', { method: 'POST', body: JSON.stringify(data) }),
  createUnit: (id) => apiRequest(`/api/containers/${id}/correios-unit`, { method: 'POST' }),
  generateLabel: (id) => apiRequest(`/api/containers/${id}/label`),
  deleteContainer: (id) => apiRequest(`/api/containers/${id}`, { method: 'DELETE' }),
};

export const billsApi = {
  getBills: () => apiRequest('/api/bills'),
  createBill: (data) => apiRequest('/api/bills', { method: 'POST', body: JSON.stringify(data) }),
  createCN38: (id) => apiRequest(`/api/bills/${id}/correios-cn38`, { method: 'POST' }),
  generateLabel: (id) => apiRequest(`/api/bills/${id}/label`),
  checkStatus: (id) => apiRequest(`/api/bills/${id}/status`),
};

export const departuresApi = {
  getDepartures: () => apiRequest('/api/departures'),
  createDeparture: (data) => apiRequest('/api/departures', { method: 'POST', body: JSON.stringify(data) }),
  confirmDeparture: (id) => apiRequest(`/api/departures/${id}/confirm`, { method: 'POST' }),
  getAirlines: () => apiRequest('/api/airlines'),
};

export const packagesApi = {
  // ... existentes
  createCorreiosPackage: (id) => apiRequest(`/api/packages/${id}/correios-package`, { method: 'POST' }),
  generateLabel: (id) => apiRequest(`/api/packages/${id}/correios-label`),
};
```

---

### **FASE 8: Atualizar Sidebar** ⏱️ 1h

**Arquivo:** `/app/dashboard/layout.tsx`

**Adicionar links:**
- Containers
- Faturas CN38
- Embarques

---

### **FASE 9: Criar Componentes** ⏱️ 6h

**Componentes Necessários:**
- `ContainerCreateModal.tsx` - Modal de criação de container
- `BillCreateModal.tsx` - Modal de criação de fatura
- `DepartureCreateModal.tsx` - Modal de criação de embarque
- `AsyncStatusIndicator.tsx` - Indicador de status assíncrono (fatura)
- `PDFViewer.tsx` - Visualizador de PDF inline

---

### **FASE 10: Testes Completos** ⏱️ 4h

**Checklist de Testes:**
- [ ] Criar pacote → Gerar etiqueta PDF
- [ ] Criar container → Gerar etiqueta PDF
- [ ] Criar fatura → Aguardar processamento → Gerar PDF
- [ ] Criar embarque → Confirmar
- [ ] Cancelar container (deve cancelar nos Correios)
- [ ] Download de todos os PDFs
- [ ] Validações de campos obrigatórios
- [ ] Tratamento de erros da API
- [ ] Estados de loading
- [ ] Responsividade mobile

---

## 📝 CHECKLIST DE IMPLEMENTAÇÃO

### **Backend:**

- [ ] **1. Ajustar CorreiosApiService** (2h)
  - [ ] Adicionar método `cancelUnit()`
  - [ ] Testar todos os métodos com credenciais reais

- [ ] **2. Criar LabelPDFService** (8h)
  - [ ] Instalar dependências (pdfkit, jsbarcode, canvas)
  - [ ] Implementar `generatePackageLabel()`
  - [ ] Implementar `generateContainerLabel()`
  - [ ] Implementar `generateBillLabel()`
  - [ ] Replicar exatamente os layouts do plugin
  - [ ] Adicionar logos (Transamerica + Correios)

- [ ] **3. Criar Controllers** (6h)
  - [ ] ContainerController completo
  - [ ] BillController completo
  - [ ] DepartureController completo
  - [ ] Ajustar PackageController

- [ ] **4. Criar Rotas** (2h)
  - [ ] `/api/containers/*`
  - [ ] `/api/bills/*`
  - [ ] `/api/departures/*`
  - [ ] Ajustar `/api/packages/*`

- [ ] **5. Atualizar Schema Prisma** (1h)
  - [ ] Adicionar campos de PDF
  - [ ] Rodar migration

### **Frontend:**

- [ ] **6. Criar Páginas** (12h)
  - [ ] `/dashboard/containers/page.tsx`
  - [ ] `/dashboard/faturas/page.tsx`
  - [ ] `/dashboard/embarques/page.tsx`
  - [ ] Ajustar `/dashboard/pacotes/page.tsx`

- [ ] **7. Atualizar API Client** (2h)
  - [ ] Adicionar `containersApi`
  - [ ] Adicionar `billsApi`
  - [ ] Adicionar `departuresApi`
  - [ ] Expandir `packagesApi`

- [ ] **8. Atualizar Sidebar** (1h)
  - [ ] Adicionar link "Containers"
  - [ ] Adicionar link "Faturas CN38"
  - [ ] Adicionar link "Embarques"

- [ ] **9. Criar Componentes** (6h)
  - [ ] Modal de criação de container
  - [ ] Modal de criação de fatura
  - [ ] Modal de criação de embarque
  - [ ] Componente de status assíncrono (fatura)
  - [ ] Visualizador de PDF inline

- [ ] **10. Testes Completos** (4h)
  - [ ] Testar fluxo completo
  - [ ] Validações
  - [ ] Tratamento de erros
  - [ ] Responsividade

---

## ⏱️ ESTIMATIVA DE TEMPO

| Fase | Descrição | Tempo |
|------|-----------|-------|
| 1 | Ajustar CorreiosApiService | 2h |
| 2 | Criar LabelPDFService | 8h |
| 3 | Criar Controllers | 6h |
| 4 | Criar Rotas | 2h |
| 5 | Atualizar Schema | 1h |
| 6 | Criar Páginas Frontend | 12h |
| 7 | Atualizar API Client | 2h |
| 8 | Atualizar Sidebar | 1h |
| 9 | Criar Componentes | 6h |
| 10 | Testes Completos | 4h |
| **TOTAL** | | **44 horas (~1 semana)** |

---

## 🎯 PRIORIDADE DE IMPLEMENTAÇÃO

### **Alta Prioridade (Essencial):**
1. LabelPDFService (geração de PDFs) - **CRÍTICO**
2. Containers (agrupamento de pacotes)
3. Faturas CN38 (consolidação)
4. Páginas frontend correspondentes

### **Média Prioridade:**
5. Embarques (confirmação de voo)
6. Cancelamento de containers

### **Baixa Prioridade:**
7. Melhorias de UX
8. Relatórios avançados

---

## 📌 OBSERVAÇÕES IMPORTANTES

1. **PDFs devem ser IDÊNTICOS** ao plugin WordPress
2. **Mesmas dimensões, fontes, layout, códigos de barras**
3. **Fluxo assíncrono** para criação de faturas (polling)
4. **Cancelamento de containers** deve chamar API dos Correios
5. **Validações**: Não permitir deletar se já associado
6. **Armazenar PDFs** em `/uploads/labels/`
7. **Configurações dos Correios** já existem no backend
8. **Logos necessários**: Transamerica + Correios (adicionar em `/uploads/assets/`)

---

## 🔗 REFERÊNCIAS

- **Plugin WordPress:** `/home/ecopower/Documentos/Projetos/woocommerce-package-redirect`
- **Backend Braziliana:** `/home/ecopower/Documentos/Projetos/braziliana-global-back`
- **Frontend Braziliana:** `/home/ecopower/Documentos/Projetos/braziliana-global-front`
- **API Correios:** https://api.correios.com.br (produção) / https://apihom.correios.com.br (homologação)

---

**Documento criado em:** 16/10/2025  
**Última atualização:** 16/10/2025  
**Status:** Planejamento Completo ✅

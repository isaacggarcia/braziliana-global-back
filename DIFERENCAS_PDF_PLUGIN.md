# ⚠️ DIFERENÇAS ENTRE IMPLEMENTAÇÃO ATUAL E PLUGIN WORDPRESS

## 📋 O QUE ESTÁ FALTANDO NA IMPLEMENTAÇÃO ATUAL:

### **1. HEADER (Topo) - FALTAM:**
- ✅ Logo Transamerica (temos)
- ❌ **Order #: [order_id]** (FALTA)
- ❌ **Tax Payment Method (DDU/DDP)** (FALTA)
- ❌ **Logo Correios no centro** (position: absolute, top: -7.5mm, left: 25mm) (FALTA)
- ❌ **Logo da Modalidade (Packet Express/Standard)** no canto direito (FALTA)
- ❌ **Descrição da Modalidade** (PACKET EXPRESS/STANDARD) (FALTA)
- ❌ **Contrato [número]** (FALTA)

### **2. TRACKING NUMBER - FALTAM:**
- ✅ Tracking code com barcode (temos)
- ❌ **Service Class "US" ao invés de "EX/ST"** (INCORRETO)
- ❌ Posição exata do "US" (left: 85mm, top: 9mm)

### **3. RECIPIENT - FALTAM:**
- ❌ **"Recebedor:" com linha para assinatura** (FALTA)
- ❌ **"Assinatura:" com linha** (FALTA)
- ❌ **"Documento:" no canto direito** (FALTA)
- ✅ Box com dados do destinatário (temos)
- ✅ Barcode do CEP (temos)
- ❌ **Número da residência separado** (FALTA - mostramos tudo junto)
- ❌ **Complemento em linha separada** (FALTA)

### **4. INSTRUCTIONS - FALTAM:**
- ❌ **"Instrução do Remetente no caso de não nacionalização:"** (FALTA)
- ✅ Checkbox "Retorno à origem" (temos)
- ❌ **"Dúvidas e reclamações:"** (FALTA)
- ❌ **Email e Website do remetente** (FALTA)
- ❌ **Seção "DEVOLUÇÃO:" com linhas decorativas** (FALTA)
- ❌ **"(Em caso de não entrega ao remetente, entregar para:)"** (FALTA)
- ❌ **Dados completos de devolução:**
  - Nome da empresa
  - Endereço / Bairro
  - CEP - Cidade/UF
- ❌ **"Remetente:" no canto direito** (FALTA)
- ❌ **Dados completos do remetente:**
  - Nome
  - Número + Endereço
  - Cidade
  - País
  - "Braziliana" (marca)

### **5. CUSTOMS DECLARATION - FALTAM:**
- ❌ **Tabela completa com:**
  - "Declaração para Alfândega" | "Pode ser aberto Ex Officio 1/1"
  - Colunas: Cod SH, Qtde, Descrição, Peso KG, Unit USD, Valor USD
  - **TODOS os itens do pedido** (não apenas 3)
  - Linha "Frete USD:"
  - Linha "Seguro USD:"
  - Linha "Total USD (Mercadorias + Frete + Seguro):"
- ❌ **Formatação de números:** 1.234,56 (vírgula para decimal)

### **6. PÁGINA 2 - "AO REMETENTE" - FALTA COMPLETAMENTE:**
- ❌ Tabela com motivos de devolução:
  - MUDOU-SE
  - ENDEREÇO INSUFICIENTE
  - NÃO EXISTE O Nº INDICADO
  - FALECIDO
  - DESCONHECIDO
  - RECUSADO
  - AUSENTE
  - NÃO PROCURADO
  - OUTROS:
  - INFORMAÇÃO PRESTADA PELO PORTEIRO OU SÍNDICO
  - REINTEGRADO AO SERVIÇO POSTAL EM _____/_____/_________
  - DATA: | RUBRICA:

### **7. PÁGINA 3 - "SUPPLEMENTARY" - FALTA COMPLETAMENTE:**
- ❌ Tabela suplementar para itens extras (se houver mais de X itens)
- ❌ Header: "SUPPLEMENTARY" | [tracking_code]
- ❌ "CUSTOMS DECLARATION"
- ❌ Tabela com todos os itens restantes

---

## 🎯 RESUMO DO QUE PRECISA SER AJUSTADO:

### **CRÍTICO (Obrigatório):**
1. ✅ Dimensões e margens (JÁ AJUSTADO)
2. ❌ **Header completo com Order #, Tax Method, Logos corretos**
3. ❌ **Recipient com linhas de assinatura**
4. ❌ **Instructions completas com dados de devolução e remetente**
5. ❌ **Customs Declaration com tabela completa e totais**
6. ❌ **Página 2 "AO REMETENTE"**

### **IMPORTANTE (Recomendado):**
7. ❌ **Página 3 "SUPPLEMENTARY" para pedidos com muitos itens**
8. ❌ **Formatação de números brasileira (1.234,56)**
9. ❌ **Logos da modalidade (Packet Express/Standard)**

### **OPCIONAL (Nice to have):**
10. ❌ Linhas decorativas na seção DEVOLUÇÃO
11. ❌ Espaçamentos pixel-perfect

---

## 📊 PROGRESSO ATUAL:

- ✅ **Estrutura básica:** 40%
- ❌ **Conteúdo completo:** 30%
- ❌ **Páginas adicionais:** 0%
- ❌ **Formatação exata:** 50%

**TOTAL: ~30% completo**

---

## 🚀 PRÓXIMOS PASSOS:

1. Ajustar `renderPackageLabelContent` para incluir TODOS os dados
2. Adicionar página 2 "AO REMETENTE"
3. Adicionar página 3 "SUPPLEMENTARY" (condicional)
4. Ajustar formatação de números
5. Adicionar logos da modalidade
6. Testar com pedido real

---

**IMPORTANTE:** O PDF atual NÃO está pixel-perfect e pode ser rejeitado pelos Correios por falta de informações obrigatórias!

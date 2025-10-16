# 📄 ESPECIFICAÇÕES EXATAS DOS PDFs DO PLUGIN WORDPRESS

**CRÍTICO:** Os PDFs devem ser PIXEL-PERFECT iguais aos do plugin. Correios rejeitam etiquetas fora do padrão.

---

## 🎯 ETIQUETA DE PACOTE (Package Label)

### **Dimensões:**
- **Tamanho:** 100mm x 150mm
- **Margens:** 0mm (sem margens)
- **Fonte Padrão:** Arial, sans-serif

### **Estrutura do Layout:**

#### **1. HEADER (Topo)**
- **Margem:** 2.5mm
- **Logo Container:** 20mm x 20mm
- **Texto:** 10pt, line-height: 2px
- **Posição:** Topo da página

#### **2. TRACKING NUMBER (Código de Rastreio)**
- **Dimensões:** 80mm (width) x 18mm (height)
- **Margem Bottom:** 6mm
- **Margem Left:** 5mm
- **Texto:** 15pt (tracking number)
- **Barcode:** Code 128, altura 100%
- **Service Class:** 20pt, posição absoluta (top: 9mm, left: 85mm)

#### **3. RECIPIENT (Destinatário)**
- **Width:** 100%
- **Font-size:** 8pt
- **Line-height:** 10pt

**Recipient Sign:**
- **Margem:** 0 2.5mm
- **Margem Bottom:** 2mm
- **Height:** 24px
- **Document Position:** right: 30mm, bottom: -5px

**Recipient Data:**
- **Border:** solid 1px black
- **Height:** 26mm
- **Padding Left:** 2.5mm
- **Font-size:** 8.5pt

**Section Title:**
- **Background:** black
- **Color:** white
- **Padding:** 3px 2.5mm
- **Margem Bottom:** 1.5mm

**Right Section (Barcode):**
- **Position:** Absolute
- **Top:** 2mm
- **Right:** 0.4mm
- **Margin Right:** 5mm
- **Height:** 18mm
- **Width:** 40mm

#### **4. INSTRUCTIONS (Instruções)**
- **Margem:** 0 2.5mm
- **Height:** 26mm
- **Margem Bottom:** 10px
- **Font-size:** 8pt

**Non-Nationalization Policy:**
- **Checkbox:** 6pt x 8pt, border: solid 1px black
- **Font-size:** 5pt

**Return Section:**
- **Width:** 60mm
- **Note Font-size:** 6pt, line-height: 6px

**Right Section:**
- **Position:** Absolute
- **Top:** 5mm
- **Right:** 2.5mm
- **Font-size:** 10pt

**Complaints:**
- **Font-size:** 6pt
- **Line-height:** 9px

#### **5. CUSTOMS DECLARATION (Declaração Aduaneira)**
- **Font-size:** 8pt
- **Line-height:** 10pt
- **Tabela de Produtos:** Border collapse, 1px solid black

---

## 📦 ETIQUETA DE CONTAINER (Container Label)

### **Dimensões:**
- **Tamanho:** 220mm x 110mm (A4 landscape)
- **Margens:** 5mm em todos os lados
- **Fonte Padrão:** Arial, sans-serif

### **Estrutura:**
- **Logo Transamerica:** Topo esquerdo (40mm x 20mm)
- **Logo Correios:** Topo direito (40mm x 20mm)
- **Unit Code:** Centro, 30pt bold
- **Barcode:** Code 128, 60mm width
- **Informações:** Grid 2 colunas
  - Dispatch Number
  - Origin/Destination Operators
  - Postal Category / Service Subclass
  - Total Packages
  - Total Weight

---

## 📋 FATURA CN38 (Bill Label)

### **Dimensões:**
- **Tamanho:** A4 (210mm x 297mm)
- **Margens:** 10mm em todos os lados
- **Fonte Padrão:** Arial, sans-serif

### **Estrutura:**
- **Header:** Logos + Título "FATURA CN38"
- **CN38 Code:** 24pt bold, centralizado
- **Barcode:** Code 128, 80mm width
- **Tabela de Containers:** 
  - Colunas: Unit Code, Dispatch Number, Packages, Weight
  - Border: 1px solid black
  - Header background: #eaeaea
- **Totais:** Bold, background: #f5f5f5
- **Footer:** Data de geração

---

## 🎨 ESPECIFICAÇÕES DE CÓDIGO DE BARRAS

### **Code 128:**
- **Formato:** CODE128
- **Height:** Varia por seção (ver acima)
- **Width:** Auto (baseado no conteúdo)
- **Display Value:** true (mostrar número abaixo)
- **Font Size:** 12pt
- **Margin:** 0

### **Geração:**
```javascript
JsBarcode(canvas, trackingCode, {
  format: 'CODE128',
  height: 50,
  width: 2,
  displayValue: true,
  fontSize: 12,
  margin: 0
});
```

---

## ⚠️ PONTOS CRÍTICOS

1. **Dimensões Exatas:** Qualquer desvio de 1mm pode causar rejeição
2. **Fontes:** Arial obrigatório, tamanhos exatos
3. **Códigos de Barras:** Code 128, legível e escaneável
4. **Margens:** Respeitar exatamente as especificações
5. **Cores:** Preto (#000000) para texto e bordas
6. **Logos:** PNG transparente, dimensões exatas

---

## 📁 ASSETS NECESSÁRIOS

Criar em `/uploads/assets/`:
- `logo-transamerica.png` (40mm x 20mm, 300dpi)
- `logo-correios.png` (40mm x 20mm, 300dpi)

---

## ✅ CHECKLIST DE VALIDAÇÃO

- [ ] Dimensões do PDF corretas (mm)
- [ ] Margens exatas
- [ ] Fontes e tamanhos corretos
- [ ] Códigos de barras escaneáveis
- [ ] Logos nas posições corretas
- [ ] Textos alinhados
- [ ] Bordas e linhas corretas
- [ ] Espaçamentos exatos
- [ ] Teste de impressão física
- [ ] Validação com leitor de código de barras

---

**IMPORTANTE:** Sempre testar impressão física e escanear códigos de barras antes de usar em produção!

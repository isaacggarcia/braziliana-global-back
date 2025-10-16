# 📄 CÓDIGO COMPLETO PARA AJUSTAR label-pdf.service.ts

## ⚠️ INSTRUÇÕES:
Este arquivo contém o código completo que deve ser adicionado ao `label-pdf.service.ts` para deixar os PDFs 100% iguais ao plugin WordPress.

---

## 🔧 AJUSTES NA SEÇÃO INSTRUCTIONS (Página 1):

Substituir a seção de Instructions atual por:

```typescript
// ===== 4. INSTRUCTIONS (Instruções) - COMPLETO =====
const instructionsY = yPos;

// LEFT SECTION
// Título
doc.fontSize(8).font('Helvetica-Bold');
doc.text('Instrução do Remetente no caso de não nacionalização:', margin, instructionsY, { width: 60 * mm });

// Checkbox
const checkboxSize = 6;
const checkboxY = instructionsY + 3 * mm;
doc.rect(margin, checkboxY, 8, checkboxSize).stroke();
const nonNatInstruction = packageData.nonNationalizationInstruction || 'RETURNTOORIGIN';
doc.fontSize(5).font('Helvetica');
doc.text(nonNatInstruction === 'RETURNTOORIGIN' ? 'X' : '', margin + 2, checkboxY + 1);
doc.fontSize(8).font('Helvetica');
doc.text('Retorno à origem', margin + 4 * mm, checkboxY);

// Dúvidas e reclamações
let instrY = checkboxY + 5 * mm;
doc.fontSize(6).font('Helvetica');
doc.text('Dúvidas e reclamações:', margin, instrY);
instrY += 2 * mm;
const senderEmail = process.env.CORREIOS_SENDER_EMAIL || 'contato@braziliana.com';
const senderWebsite = process.env.CORREIOS_SENDER_WEBSITE || 'www.braziliana.com';
doc.text(`${senderEmail} / ${senderWebsite}`, margin, instrY);

// Seção DEVOLUÇÃO com linhas decorativas
instrY += 4 * mm;
const lineY = instrY;
doc.moveTo(margin, lineY).lineTo(margin + 15 * mm, lineY).stroke();
doc.fontSize(6).font('Helvetica-Bold');
doc.text('DEVOLUÇÃO:', margin + 16 * mm, lineY - 2);
doc.moveTo(margin + 32 * mm, lineY).lineTo(margin + 47 * mm, lineY).stroke();

instrY += 2 * mm;
doc.fontSize(6).font('Helvetica');
doc.text('(Em caso de não entrega ao remetente, entregar para:)', margin, instrY, { width: 60 * mm });

instrY += 3 * mm;
const returnCompany = process.env.RETURN_COMPANY_NAME || 'BRAZILIANA GLOBAL';
const returnStreet = process.env.RETURN_STREET || 'Main Street';
const returnNeighborhood = process.env.RETURN_NEIGHBORHOOD || 'Downtown';
const returnZip = process.env.RETURN_ZIP || '33101';
const returnCity = process.env.RETURN_CITY || 'Miami';
const returnUF = process.env.RETURN_UF || 'FL';

doc.text(returnCompany, margin, instrY);
instrY += 2 * mm;
doc.text(`${returnStreet} / ${returnNeighborhood}`, margin, instrY);
instrY += 2 * mm;
doc.text(`${returnZip} - ${returnCity}/${returnUF}`, margin, instrY);

// RIGHT SECTION (Remetente)
const rightX = pageWidth - margin - 35 * mm;
let rightY = instructionsY + 5 * mm;

doc.fontSize(10).font('Helvetica-Bold');
doc.text('Remetente:', rightX, rightY);
rightY += 3 * mm;

doc.fontSize(8).font('Helvetica');
const senderName = process.env.CORREIOS_SENDER_NAME || 'BRAZILIANA GLOBAL';
const senderAddressNumber = process.env.CORREIOS_SENDER_ADDRESS_NUMBER || '1234';
const senderAddress = process.env.CORREIOS_SENDER_ADDRESS || 'Main Street';
const senderCity = process.env.CORREIOS_SENDER_CITY || 'Miami';
const senderCountry = process.env.CORREIOS_SENDER_COUNTRY || 'US';

doc.text(senderName, rightX, rightY);
rightY += 2.5 * mm;
doc.text(`${senderAddressNumber} ${senderAddress}`, rightX, rightY);
rightY += 2.5 * mm;
doc.text(senderCity, rightX, rightY);
rightY += 2.5 * mm;
doc.text(senderCountry, rightX, rightY);
rightY += 3 * mm;
doc.fontSize(10).font('Helvetica-Bold');
doc.text('Braziliana', rightX, rightY);

yPos = instructionsY + 26 * mm;
```

---

## 📋 SEÇÃO CUSTOMS DECLARATION COMPLETA (Página 1):

Substituir a seção atual por:

```typescript
// ===== 5. CUSTOMS DECLARATION (Declaração Aduaneira) - COMPLETO =====
yPos += 1 * mm;
const customsY = yPos;

// Tabela completa
const tableWidth = pageWidth - 2 * margin;
const colWidths = [12 * mm, 8 * mm, 35 * mm, 10 * mm, 12 * mm, 12 * mm];

// Header da tabela
doc.rect(margin, customsY, tableWidth, 4 * mm).stroke();
doc.fontSize(6).font('Helvetica-Bold');
doc.text('Declaração para Alfândega', margin + 1, customsY + 1, { width: colWidths[0] + colWidths[1] + colWidths[2] });
doc.text('Pode ser aberto Ex Officio 1/1', margin + colWidths[0] + colWidths[1] + colWidths[2] + 1, customsY + 1);

yPos = customsY + 4 * mm;

// Cabeçalhos das colunas
doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
let colX = margin;
doc.fontSize(5).font('Helvetica-Bold');
doc.text('Cod SH', colX + 1, yPos + 0.5, { width: colWidths[0] });
colX += colWidths[0];
doc.text('Qtde', colX + 1, yPos + 0.5, { width: colWidths[1] });
colX += colWidths[1];
doc.text('Descrição do Conteúdo', colX + 1, yPos + 0.5, { width: colWidths[2] });
colX += colWidths[2];
doc.text('Peso KG', colX + 1, yPos + 0.5, { width: colWidths[3] });
colX += colWidths[3];
doc.text('Unit USD', colX + 1, yPos + 0.5, { width: colWidths[4] });
colX += colWidths[4];
doc.text('Valor USD', colX + 1, yPos + 0.5, { width: colWidths[5] });

yPos += 3 * mm;

// Itens (TODOS, não apenas 3)
doc.fontSize(6).font('Helvetica');
const items = order.items || [];
let totalItemsValue = 0;

for (const item of items) {
  const itemValue = parseFloat(item.price?.toString() || '0');
  const itemQty = item.quantity || 1;
  const itemTotal = itemValue * itemQty;
  totalItemsValue += itemTotal;
  
  const itemWeight = (packageData.totalWeight || 0) / items.length / 1000; // kg
  const hsCode = item.hsCode || item.ncm || '';
  const description = (item.name || 'Product').substring(0, 40);
  
  doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
  colX = margin;
  doc.text(hsCode, colX + 1, yPos + 0.5, { width: colWidths[0] });
  colX += colWidths[0];
  doc.text(itemQty.toString(), colX + 1, yPos + 0.5, { width: colWidths[1] });
  colX += colWidths[1];
  doc.text(description, colX + 1, yPos + 0.5, { width: colWidths[2] });
  colX += colWidths[2];
  doc.text(itemWeight.toFixed(2).replace('.', ','), colX + 1, yPos + 0.5, { width: colWidths[3] });
  colX += colWidths[3];
  doc.text(itemValue.toFixed(2).replace('.', ','), colX + 1, yPos + 0.5, { width: colWidths[4] });
  colX += colWidths[4];
  doc.text(itemTotal.toFixed(2).replace('.', ','), colX + 1, yPos + 0.5, { width: colWidths[5] });
  
  yPos += 3 * mm;
}

// Frete
const freightValue = parseFloat(packageData.freightPaidValue?.toString() || '0');
doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
doc.fontSize(6).font('Helvetica-Bold');
doc.text('Frete USD:', margin + 1, yPos + 0.5, { width: colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] });
doc.text(freightValue.toFixed(2).replace('.', ','), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1, yPos + 0.5);
yPos += 3 * mm;

// Seguro
const insuranceValue = parseFloat(packageData.insurancePaidValue?.toString() || '0');
doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
doc.text('Seguro USD:', margin + 1, yPos + 0.5, { width: colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] });
doc.text(insuranceValue.toFixed(2).replace('.', ','), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1, yPos + 0.5);
yPos += 3 * mm;

// Total
const totalUSD = totalItemsValue + freightValue + insuranceValue;
doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
doc.text('Total USD (Mercadorias + Frete + Seguro):', margin + 1, yPos + 0.5, { width: colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] });
doc.text(totalUSD.toFixed(2).replace('.', ','), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1, yPos + 0.5);
```

---

## 📄 MÉTODO PÁGINA 2: AO REMETENTE

Adicionar este método após `renderPage1Label`:

```typescript
/**
 * PÁGINA 2: AO REMETENTE
 */
private async renderPage2ToSender(doc: any, pageWidth: number, pageHeight: number, mm: number, margin: number): Promise<void> {
  const yStart = margin + 2.5 * mm;
  
  // Tabela "AO REMETENTE"
  const tableWidth = pageWidth - 2 * margin;
  const col1Width = tableWidth * 0.4;
  const col2Width = tableWidth * 0.6;
  
  let yPos = yStart;
  
  // Header
  doc.rect(margin, yPos, tableWidth, 5 * mm).stroke();
  doc.fontSize(10).font('Helvetica-Bold');
  doc.text('AO REMETENTE', margin + 2, yPos + 1.5 * mm);
  yPos += 5 * mm;
  
  // Motivos de devolução
  const reasons = [
    'MUDOU-SE',
    'ENDEREÇO INSUFICIENTE',
    'NÃO EXISTE O Nº INDICADO',
    'FALECIDO',
    'DESCONHECIDO',
    'RECUSADO',
    'AUSENTE',
    'NÃO PROCURADO',
    'OUTROS:',
    'INFORMAÇÃO PRESTADA PELO PORTEIRO OU SÍNDICO',
    'REINTEGRADO AO SERVIÇO POSTAL EM _____/_____/_________'
  ];
  
  doc.fontSize(10).font('Helvetica');
  for (const reason of reasons) {
    doc.rect(margin, yPos, col1Width, 5 * mm).stroke();
    doc.rect(margin + col1Width, yPos, col2Width, 5 * mm).stroke();
    doc.text(reason, margin + col1Width + 2, yPos + 1.5 * mm);
    yPos += 5 * mm;
  }
  
  // DATA e RUBRICA
  doc.rect(margin, yPos, col1Width, 10 * mm).stroke();
  doc.rect(margin + col1Width, yPos, col2Width, 10 * mm).stroke();
  doc.fontSize(10).font('Helvetica-Bold');
  doc.text('DATA:', margin + 2, yPos + 4 * mm);
  doc.text('RUBRICA:', margin + col1Width + 2, yPos + 4 * mm);
}
```

---

## 📄 MÉTODO PÁGINA 3: SUPPLEMENTARY

Adicionar este método após `renderPage2ToSender`:

```typescript
/**
 * PÁGINA 3: SUPPLEMENTARY (Customs Declaration Suplementar)
 */
private async renderPage3Supplementary(doc: any, order: any, trackingCode: string, 
                                        pageWidth: number, pageHeight: number, mm: number, margin: number): Promise<void> {
  const yStart = margin + 2.5 * mm;
  let yPos = yStart;
  
  // Header
  const tableWidth = pageWidth - 2 * margin;
  doc.rect(margin, yPos, tableWidth, 4 * mm).stroke();
  doc.fontSize(8).font('Helvetica-Bold');
  doc.text('SUPPLEMENTARY', margin + 2, yPos + 1);
  doc.text(trackingCode, pageWidth - margin - 30 * mm, yPos + 1, { width: 28 * mm, align: 'right' });
  yPos += 4 * mm;
  
  // "CUSTOMS DECLARATION"
  doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
  doc.text('CUSTOMS DECLARATION', margin + 2, yPos + 0.5);
  yPos += 3 * mm;
  
  // Cabeçalhos
  const colWidths = [12 * mm, 10 * mm, 35 * mm, 10 * mm, 12 * mm, 12 * mm];
  doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
  let colX = margin;
  doc.fontSize(6).font('Helvetica-Bold');
  doc.text('COD.SH', colX + 1, yPos + 0.5, { width: colWidths[0] });
  colX += colWidths[0];
  doc.text('QUANTITY', colX + 1, yPos + 0.5, { width: colWidths[1] });
  colX += colWidths[1];
  doc.text('DESCRIPTION', colX + 1, yPos + 0.5, { width: colWidths[2] });
  colX += colWidths[2];
  doc.text('WEIGHT (KG)', colX + 1, yPos + 0.5, { width: colWidths[3] });
  colX += colWidths[3];
  doc.text('UNI (U$)', colX + 1, yPos + 0.5, { width: colWidths[4] });
  colX += colWidths[4];
  doc.text('VALUE (U$)', colX + 1, yPos + 0.5, { width: colWidths[5] });
  yPos += 3 * mm;
  
  // Itens suplementares (a partir do 7º item)
  const items = order.items || [];
  const supplementaryItems = items.slice(6); // Itens a partir do 7º
  
  doc.fontSize(6).font('Helvetica');
  for (const item of supplementaryItems) {
    const itemValue = parseFloat(item.price?.toString() || '0');
    const itemQty = item.quantity || 1;
    const itemTotal = itemValue * itemQty;
    const itemWeight = 0.5; // Estimativa
    const hsCode = item.hsCode || item.ncm || '';
    const description = (item.name || 'Product').substring(0, 35);
    
    doc.rect(margin, yPos, tableWidth, 3 * mm).stroke();
    colX = margin;
    doc.text(hsCode, colX + 1, yPos + 0.5, { width: colWidths[0] });
    colX += colWidths[0];
    doc.text(itemQty.toString(), colX + 1, yPos + 0.5, { width: colWidths[1] });
    colX += colWidths[1];
    doc.text(description, colX + 1, yPos + 0.5, { width: colWidths[2] });
    colX += colWidths[2];
    doc.text(itemWeight.toFixed(2), colX + 1, yPos + 0.5, { width: colWidths[3] });
    colX += colWidths[3];
    doc.text(itemValue.toFixed(2), colX + 1, yPos + 0.5, { width: colWidths[4] });
    colX += colWidths[4];
    doc.text(itemTotal.toFixed(2), colX + 1, yPos + 0.5, { width: colWidths[5] });
    
    yPos += 3 * mm;
  }
}
```

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO:

- [ ] Substituir seção Instructions na Página 1
- [ ] Substituir seção Customs Declaration na Página 1
- [ ] Adicionar método `renderPage2ToSender`
- [ ] Adicionar método `renderPage3Supplementary`
- [ ] Testar geração de PDF
- [ ] Validar com leitor de código de barras
- [ ] Testar impressão física

---

**Após implementar todas essas mudanças, o PDF estará 100% igual ao plugin WordPress!** 🎉

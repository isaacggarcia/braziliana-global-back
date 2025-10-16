# 🎨 INSTRUÇÕES PARA CRIAÇÃO DOS LOGOS

## 📁 Localização
Criar os arquivos em: `/uploads/assets/`

---

## 🖼️ Logo Transamerica

### **Especificações:**
- **Nome do arquivo:** `logo-transamerica.png`
- **Dimensões:** 40mm x 20mm
- **Resolução:** 300 DPI
- **Formato:** PNG com transparência
- **Tamanho em pixels:** 472px x 236px (40mm x 20mm @ 300dpi)

### **Características:**
- Fundo transparente
- Logo da empresa Transamerica/Braziliana Global
- Cores: Preferencialmente azul/branco ou cores da marca
- Qualidade alta para impressão

---

## 🖼️ Logo Correios

### **Especificações:**
- **Nome do arquivo:** `logo-correios.png`
- **Dimensões:** 40mm x 20mm
- **Resolução:** 300 DPI
- **Formato:** PNG com transparência
- **Tamanho em pixels:** 472px x 236px (40mm x 20mm @ 300dpi)

### **Características:**
- Fundo transparente
- Logo oficial dos Correios do Brasil
- Cores: Amarelo e azul (cores oficiais)
- Qualidade alta para impressão

---

## 🔧 Como Criar

### **Opção 1: Usar logos existentes**
Se você já tem os logos:
1. Abrir no Photoshop/GIMP
2. Redimensionar para 472px x 236px
3. Garantir resolução de 300 DPI
4. Salvar como PNG com transparência
5. Colocar em `/uploads/assets/`

### **Opção 2: Baixar logos oficiais**
1. **Logo Correios:** Baixar do site oficial dos Correios
2. **Logo Transamerica:** Usar logo da empresa
3. Seguir passos da Opção 1

### **Opção 3: Criar placeholders temporários**
Para testes, criar imagens simples:
```bash
# Criar diretório
mkdir -p uploads/assets

# Criar placeholders com ImageMagick
convert -size 472x236 xc:white -pointsize 40 -fill black \
  -gravity center -annotate +0+0 "TRANSAMERICA" \
  uploads/assets/logo-transamerica.png

convert -size 472x236 xc:white -pointsize 40 -fill blue \
  -gravity center -annotate +0+0 "CORREIOS" \
  uploads/assets/logo-correios.png
```

---

## ⚠️ IMPORTANTE

1. **Direitos Autorais:** Certifique-se de ter permissão para usar os logos
2. **Qualidade:** Logos de baixa qualidade serão rejeitados na impressão
3. **Transparência:** Fundo transparente é obrigatório
4. **Dimensões Exatas:** 472px x 236px @ 300dpi = 40mm x 20mm
5. **Formato:** Apenas PNG com canal alpha

---

## ✅ Checklist

- [ ] Logos criados com dimensões corretas (472x236px)
- [ ] Resolução de 300 DPI
- [ ] Formato PNG com transparência
- [ ] Salvos em `/uploads/assets/`
- [ ] Nomes corretos: `logo-transamerica.png` e `logo-correios.png`
- [ ] Testados em impressão (opcional mas recomendado)

---

## 🧪 Teste Rápido

Após criar os logos, teste se estão corretos:

```bash
# Verificar dimensões
file uploads/assets/logo-transamerica.png
file uploads/assets/logo-correios.png

# Verificar tamanho
ls -lh uploads/assets/
```

Resultado esperado:
```
logo-transamerica.png: PNG image data, 472 x 236, 8-bit/color RGBA
logo-correios.png: PNG image data, 472 x 236, 8-bit/color RGBA
```

---

**Após criar os logos, o sistema estará pronto para gerar PDFs pixel-perfect!** 🎉

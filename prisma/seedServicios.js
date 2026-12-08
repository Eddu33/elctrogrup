const { PrismaClient } = require('@prisma/client');
const ExcelJS = require('exceljs');
const path = require('path');

const prisma = new PrismaClient();

function getCellText(cell) {
  const val = cell.isMerged && cell.master ? cell.master.value : cell.value;
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    if (Array.isArray(val.richText)) {
      return val.richText.map((t) => t.text).join('').trim();
    }
    if (val.result !== undefined) {
      return String(val.result).trim();
    }
  }
  return '';
}

function getCellNumber(cell) {
  const val = cell.isMerged && cell.master ? cell.master.value : cell.value;
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (typeof val === 'object' && val !== null && val.result !== undefined) {
    if (typeof val.result === 'number' && !isNaN(val.result)) return val.result;
  }
  return null;
}

function inferUnit(name, category) {
  const lower = `${name} ${category}`.toLowerCase();
  if (lower.includes('cada 5 m') || lower.includes('cada 5m')) return 'cada 5m';
  if (lower.includes('por boca') || lower.includes('x boca')) return 'boca';
  if (lower.includes('por metro') || lower.includes('x metro')) return 'metro';
  if (lower.includes('por hora') || lower.includes('x hora')) return 'hora';
  if (lower.includes('x dia') || lower.includes('por dia') || lower.includes('x día')) return 'día';
  return 'servicio';
}

function inferColorTag(argb) {
  if (!argb) return 'green';
  const upper = argb.toUpperCase();
  if (upper.includes('00B050')) return 'dark_green';
  if (upper.includes('F8CBAD') || upper.includes('F7CAAC') || upper.includes('F4B083')) return 'peach';
  if (upper === 'FF000000') return 'black';
  return 'green';
}

async function main() {
  const filePath = path.join(__dirname, '..', 'SERVICIOS Y PRECIOS 2026.xlsx');
  console.log('📄 Reading Excel:', filePath);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.worksheets[0];

  const j1Text = getCellText(ws.getCell('J1'));
  const dateMatch = j1Text.match(/\d{2}\/\d{2}\/\d{4}/);
  const priceDate = dateMatch ? dateMatch[0] : '15/11/2026';
  const dollarRate = getCellNumber(ws.getCell('J2')) || 1570;

  console.log(`💵 Dollar rate in Excel: $${dollarRate} (Date: ${priceDate})`);

  const rules = [];
  const items = [];
  let currentCategory = 'GENERAL';
  let currentPriceLabel = null;
  let currentAltPriceLabel = null;
  let itemOrder = 1;

  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const colB = row.getCell('B');
    const colI = row.getCell('I');
    const colJ = row.getCell('J');
    const colK = row.getCell('K');

    const textB = getCellText(colB);
    if (!textB) continue;

    const priceI = getCellNumber(colI);
    const priceJ = getCellNumber(colJ);
    const textI = getCellText(colI);
    const textJ = getCellText(colJ);
    const textK = getCellText(colK);
    const fillArgb = (colB.fill && colB.fill.fgColor && colB.fill.fgColor.argb) || '';

    if (r <= 4 && priceI === null) {
      rules.push({
        order: r,
        text: textB,
        color: fillArgb ? `#${fillArgb.slice(2)}` : '#C6E0B4',
      });
      continue;
    }

    const isSectionHeader =
      fillArgb.toUpperCase().includes('9BC2E6') ||
      fillArgb.toUpperCase().includes('F4B083') ||
      (priceI === null && ((colB.font && colB.font.bold) || textB === textB.toUpperCase()));

    if (isSectionHeader && priceI === null) {
      if (textB.toLowerCase().startsWith('valor viaticos por item')) {
        currentCategory = 'VIATICOS, VISITAS Y URGENCIAS';
        currentPriceLabel = null;
        currentAltPriceLabel = null;
        continue;
      }
      currentCategory = textB;
      if (textI && textI !== 'MANO DE OBRA' && textJ) {
        currentPriceLabel = textI;
        currentAltPriceLabel = textJ;
      } else {
        currentPriceLabel = null;
        currentAltPriceLabel = null;
      }
      continue;
    }

    if (priceI !== null) {
      if (
        currentCategory === 'FALLAS ELECTRICAS' &&
        (textB.toUpperCase().includes('VIATICOS') ||
          textB.toUpperCase().includes('PRESUPUESTO + VISITA') ||
          textB.toUpperCase().includes('URGENCIAS'))
      ) {
        currentCategory = 'VIATICOS, VISITAS Y URGENCIAS';
      }

      const priceUSD = Number((priceI / dollarRate).toFixed(4));
      const priceAltUSD = priceJ !== null ? Number((priceJ / dollarRate).toFixed(4)) : null;
      const specs = textK || (priceJ === null && textJ ? textJ : '') || null;

      items.push({
        order: itemOrder++,
        category: currentCategory,
        name: textB,
        unit: inferUnit(textB, currentCategory),
        priceUSD,
        priceARS: priceI,
        priceAltUSD,
        priceAltARS: priceJ,
        priceLabel: currentPriceLabel,
        priceAltLabel: currentAltPriceLabel,
        specifications: specs,
        colorTag: inferColorTag(fillArgb),
      });
    }
  }

  // Sync DB in a transaction
  await prisma.$transaction([
    prisma.tariffRule.deleteMany(),
    prisma.serviceItem.deleteMany(),
    prisma.tariffRule.createMany({ data: rules }),
    prisma.serviceItem.createMany({ data: items }),
    prisma.companySettings.upsert({
      where: { id: 'default' },
      update: { dollarRate, priceDate },
      create: { id: 'default', dollarRate, priceDate },
    }),
  ]);

  // Also sync Materials ARS prices to new dollar rate
  const materials = await prisma.material.findMany();
  for (const m of materials) {
    if (m.priceUSD > 0) {
      await prisma.material.update({
        where: { id: m.id },
        data: { priceARS: Math.round(m.priceUSD * dollarRate) },
      });
    }
  }

  console.log(`✅ Imported ${rules.length} rules and ${items.length} services into Neon PostgreSQL!`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

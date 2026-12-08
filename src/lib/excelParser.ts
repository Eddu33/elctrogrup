import ExcelJS from 'exceljs';

export interface ParsedServiceItem {
  order: number;
  category: string;
  name: string;
  unit: string;
  priceUSD: number;
  priceARS: number;
  priceAltUSD: number | null;
  priceAltARS: number | null;
  priceLabel: string | null;
  priceAltLabel: string | null;
  specifications: string | null;
  colorTag: string;
}

export interface ParsedTariffRule {
  order: number;
  text: string;
  color: string;
}

export interface ParsedExcelResult {
  dollarRate: number;
  priceDate: string;
  rules: ParsedTariffRule[];
  items: ParsedServiceItem[];
}

function getCellText(cell: ExcelJS.Cell): string {
  const val = cell.isMerged && cell.master ? cell.master.value : cell.value;
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((t: any) => t.text).join('').trim();
    }
    if ('result' in val && val.result !== undefined) {
      return String(val.result).trim();
    }
  }
  return '';
}

function getCellNumber(cell: ExcelJS.Cell): number | null {
  const val = cell.isMerged && cell.master ? cell.master.value : cell.value;
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (typeof val === 'object' && val !== null && 'result' in val) {
    const res = (val as any).result;
    if (typeof res === 'number' && !isNaN(res)) return res;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.,-]/g, '').replace(',', '.');
    const num = parseFloat(cleaned);
    if (!isNaN(num)) return num;
  }
  return null;
}

function inferUnit(name: string, category: string): string {
  const lower = `${name} ${category}`.toLowerCase();
  if (lower.includes('cada 5 m') || lower.includes('cada 5m')) return 'cada 5m';
  if (lower.includes('por boca') || lower.includes('x boca')) return 'boca';
  if (lower.includes('por metro') || lower.includes('x metro')) return 'metro';
  if (lower.includes('por hora') || lower.includes('x hora')) return 'hora';
  if (lower.includes('x dia') || lower.includes('por dia') || lower.includes('x día')) return 'día';
  return 'servicio';
}

function inferColorTag(argb?: string): string {
  if (!argb) return 'green';
  const upper = argb.toUpperCase();
  if (upper.includes('00B050')) return 'dark_green';
  if (upper.includes('F8CBAD') || upper.includes('F7CAAC') || upper.includes('F4B083')) return 'peach';
  if (upper === 'FF000000') return 'black';
  return 'green';
}

export async function parseServiciosExcel(input: Buffer | ArrayBuffer | string): Promise<ParsedExcelResult> {
  const wb = new ExcelJS.Workbook();
  if (typeof input === 'string') {
    await wb.xlsx.readFile(input);
  } else {
    await wb.xlsx.load(input as any);
  }

  const ws = wb.worksheets[0];
  if (!ws) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }

  // Extract dollar rate from J2 (fallback 1570) and date label from J1
  const j1Text = getCellText(ws.getCell('J1'));
  const dateMatch = j1Text.match(/\d{2}\/\d{2}\/\d{4}/);
  const priceDate = dateMatch ? dateMatch[0] : new Date().toLocaleDateString('es-AR');

  const j2Num = getCellNumber(ws.getCell('J2'));
  const dollarRate = j2Num && j2Num > 0 ? j2Num : 1570;

  const rules: ParsedTariffRule[] = [];
  const items: ParsedServiceItem[] = [];

  let currentCategory = 'GENERAL';
  let currentPriceLabel: string | null = null;
  let currentAltPriceLabel: string | null = null;
  let itemOrder = 1;

  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const colB = row.getCell('B');
    const colI = row.getCell('I');
    const colJ = row.getCell('J');
    const colK = row.getCell('K');

    const textB = getCellText(colB);
    if (!textB) continue;

    // Rows 1..4 are top rules (no numeric price in I)
    const priceI = getCellNumber(colI);
    const priceJ = getCellNumber(colJ);
    const textI = getCellText(colI);
    const textJ = getCellText(colJ);
    const textK = getCellText(colK);

    const fillArgb =
      (colB.fill as ExcelJS.FillPattern | undefined)?.fgColor?.argb || '';

    if (r <= 4 && priceI === null) {
      rules.push({
        order: r,
        text: textB,
        color: fillArgb ? `#${fillArgb.slice(2)}` : '#C6E0B4',
      });
      continue;
    }

    // Detect category/section headers (blue #9BC2E6, orange #F4B083, or row 61 header)
    const isSectionHeader =
      fillArgb.toUpperCase().includes('9BC2E6') ||
      fillArgb.toUpperCase().includes('F4B083') ||
      (priceI === null && (colB.font?.bold || textB === textB.toUpperCase()));

    if (isSectionHeader && priceI === null) {
      if (textB.toLowerCase().startsWith('valor viaticos por item')) {
        currentCategory = 'VIATICOS, VISITAS Y URGENCIAS';
        currentPriceLabel = null;
        currentAltPriceLabel = null;
        continue;
      }

      currentCategory = textB;
      // Check if header defines dual-price columns (e.g. Bandeja ALTURA < 3 m / ALTURA > 3 m)
      if (textI && textI !== 'MANO DE OBRA' && textJ) {
        currentPriceLabel = textI;
        currentAltPriceLabel = textJ;
      } else {
        currentPriceLabel = null;
        currentAltPriceLabel = null;
      }
      continue;
    }

    // If row has a numeric price in col I, it is a service item
    if (priceI !== null) {
      // If we enter viaticos/visitas rows without a section header yet
      if (
        currentCategory === 'FALLAS ELECTRICAS' &&
        (textB.toUpperCase().includes('VIATICOS') ||
          textB.toUpperCase().includes('PRESUPUESTO + VISITA') ||
          textB.toUpperCase().includes('URGENCIAS'))
      ) {
        currentCategory = 'VIATICOS, VISITAS Y URGENCIAS';
      }

      const priceUSD = Number((priceI / dollarRate).toFixed(4));
      const priceAltUSD =
        priceJ !== null ? Number((priceJ / dollarRate).toFixed(4)) : null;

      // Specifications come from col K, or col J if col J is text (rows 64..66)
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

  return {
    dollarRate,
    priceDate,
    rules,
    items,
  };
}

export async function buildServiciosWorkbook(params: {
  dollarRate: number;
  priceDate: string;
  rules: { text: string; color?: string }[];
  items: any[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Hoja 1');

  ws.columns = [
    { key: 'a', width: 3 },
    { key: 'b', width: 12 },
    { key: 'c', width: 10 },
    { key: 'd', width: 10 },
    { key: 'e', width: 10 },
    { key: 'f', width: 10 },
    { key: 'g', width: 10 },
    { key: 'h', width: 10 },
    { key: 'i', width: 18 },
    { key: 'j', width: 18 },
    { key: 'k', width: 55 },
  ];

  // Top rules (rows 1..4) in B..H
  const rulesToWrite = params.rules.slice(0, 4);
  for (let idx = 0; idx < 4; idx++) {
    const r = idx + 1;
    const ruleText = rulesToWrite[idx]?.text || '';
    if (ruleText) {
      ws.mergeCells(`B${r}:H${r}`);
      const cell = ws.getCell(`B${r}`);
      cell.value = ruleText;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx === 1 ? 'FFE2EFDA' : 'FFC6E0B4' },
      };
      cell.alignment = { wrapText: true, vertical: 'middle' };
      ws.getRow(r).height = 28;
    }
  }

  // J1 date & J2 dollar rate
  const j1 = ws.getCell('J1');
  j1.value = `PRECIO \n${params.priceDate}`;
  j1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4B084' } };
  j1.font = { bold: true };
  j1.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  const j2 = ws.getCell('J2');
  j2.value = params.dollarRate;
  j2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4B084' } };
  j2.font = { bold: true, size: 12 };
  j2.alignment = { horizontal: 'center', vertical: 'middle' };

  let currentRow = 5;
  let lastCategory = '';

  for (const item of params.items) {
    if (item.category !== lastCategory) {
      lastCategory = item.category;
      const isPeach = item.category.toUpperCase().includes('BANDEJA');
      const headerColor = isPeach ? 'FFF4B083' : 'FF9BC2E6';

      ws.mergeCells(`B${currentRow}:H${currentRow}`);
      ws.getCell(`B${currentRow}`).value = item.category;
      ws.getCell(`I${currentRow}`).value = item.priceLabel || 'MANO DE OBRA';
      ws.getCell(`J${currentRow}`).value = item.priceAltLabel || '';
      ws.getCell(`K${currentRow}`).value = 'ESPECIFICACIONES DEL TRABAJO';

      [2, 9, 10, 11].forEach((c) => {
        const cell = ws.getRow(currentRow).getCell(c);
        cell.font = { bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerColor } };
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
      ws.getRow(currentRow).height = 24;
      currentRow++;
    }

    ws.mergeCells(`B${currentRow}:H${currentRow}`);
    const cellB = ws.getCell(`B${currentRow}`);
    const cellI = ws.getCell(`I${currentRow}`);
    const cellJ = ws.getCell(`J${currentRow}`);
    const cellK = ws.getCell(`K${currentRow}`);

    cellB.value = item.name;
    cellI.value = {
      formula: `${item.priceUSD}*$J$2`,
      result: Math.round(item.priceUSD * params.dollarRate * 100) / 100,
    };
    cellI.numFmt = '$ #,##0.00';

    if (item.priceAltUSD !== null && item.priceAltUSD !== undefined) {
      cellJ.value = {
        formula: `${item.priceAltUSD}*$J$2`,
        result: Math.round(item.priceAltUSD * params.dollarRate * 100) / 100,
      };
      cellJ.numFmt = '$ #,##0.00';
    }

    cellK.value = item.specifications || '';
    cellB.alignment = { wrapText: true, vertical: 'middle' };
    cellK.alignment = { wrapText: true, vertical: 'middle' };

    const bgColor =
      item.colorTag === 'dark_green'
        ? 'FF00B050'
        : item.colorTag === 'peach'
        ? 'FFF8CBAD'
        : 'FF92D050';

    cellB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
    [2, 9, 10, 11].forEach((c) => {
      ws.getRow(currentRow).getCell(c).border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    });
    ws.getRow(currentRow).height = 28;
    currentRow++;
  }

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

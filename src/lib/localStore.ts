// Local browser storage helper for Presupuestos
// Acts as automatic page storage / fallback when cloud DATABASE_URL is not configured.

import { calculateBudgetBreakdown } from './utils';

const STORAGE_KEY = 'electrogrup_presupuestos_v1';
const COUNTER_KEY = 'electrogrup_presupuesto_counter_v1';

export interface LocalPresupuesto {
  id: string;
  number: number;
  title: string;
  obra: string;
  status: string;
  date: string;
  validityDays: number;
  dollarRate: number;
  subtotalMaterials: number;
  subtotalLabor: number;
  imprevistosPercent: number;
  discountPercent: number;
  taxPercent: number;
  total: number;
  notes?: string | null;
  terms?: string | null;
  clientId?: string | null;
  clientName?: string | null;
  client?: any;
  materials: any[];
  labors: any[];
  createdAt: string;
  updatedAt: string;
  isLocalOnly?: boolean;
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getLocalPresupuestos(): LocalPresupuesto[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAllLocal(list: LocalPresupuesto[]) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.error('Error writing localStorage:', err);
  }
}

function getNextNumber(): number {
  if (!isBrowser()) return 1001;
  try {
    const current = parseInt(window.localStorage.getItem(COUNTER_KEY) || '1001', 10);
    const next = current + 1;
    window.localStorage.setItem(COUNTER_KEY, String(next));
    return current;
  } catch {
    return Math.floor(1000 + Math.random() * 9000);
  }
}

export function computeBudgetTotals(payload: any) {
  const materials = (payload.materials || []).map((m: any) => {
    const qty = parseFloat(m.quantity) || 0;
    const unitARS = parseFloat(m.unitPriceARS) || 0;
    return {
      ...m,
      quantity: qty,
      unitPriceUSD: parseFloat(m.unitPriceUSD) || 0,
      unitPriceARS: unitARS,
      subtotalARS: qty * unitARS,
    };
  });

  const labors = (payload.labors || []).map((l: any) => {
    const qty = parseFloat(l.quantity) || 0;
    const unitPrice = parseFloat(l.unitPrice) || 0;
    return {
      ...l,
      quantity: qty,
      unitPrice,
      subtotal: qty * unitPrice,
    };
  });

  const subtotalMaterials = materials.reduce((acc: number, m: any) => acc + (m.subtotalARS || 0), 0);
  const subtotalLabor = labors.reduce((acc: number, l: any) => acc + (l.subtotal || 0), 0);
  const imprevistosPercent = parseFloat(payload.imprevistosPercent) || 0;
  const discountPercent = parseFloat(payload.discountPercent) || 0;
  const taxPercent = parseFloat(payload.taxPercent) || 0;
  const { total } = calculateBudgetBreakdown(
    subtotalMaterials,
    subtotalLabor,
    imprevistosPercent,
    discountPercent,
    taxPercent
  );

  return {
    materials,
    labors,
    subtotalMaterials,
    subtotalLabor,
    imprevistosPercent,
    discountPercent,
    taxPercent,
    total,
  };
}

export function createLocalPresupuesto(payload: any): LocalPresupuesto {
  const list = getLocalPresupuestos();
  const now = new Date().toISOString();
  const calc = computeBudgetTotals(payload);

  const item: LocalPresupuesto = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    number: getNextNumber(),
    title: payload.title?.trim() || 'Presupuesto sin título',
    obra: payload.obra || 'Sin obra',
    status: payload.status || 'Borrador',
    date: payload.date || now,
    validityDays: parseInt(payload.validityDays, 10) || 15,
    dollarRate: parseFloat(payload.dollarRate) || 1570,
    subtotalMaterials: calc.subtotalMaterials,
    subtotalLabor: calc.subtotalLabor,
    imprevistosPercent: calc.imprevistosPercent,
    discountPercent: calc.discountPercent,
    taxPercent: calc.taxPercent,
    total: calc.total,
    notes: payload.notes || null,
    terms: payload.terms || null,
    clientId: payload.clientId || null,
    clientName: payload.clientName || null,
    client: payload.client || (payload.clientName ? { name: payload.clientName } : null),
    materials: calc.materials,
    labors: calc.labors,
    createdAt: now,
    updatedAt: now,
    isLocalOnly: true,
  };

  saveAllLocal([item, ...list]);
  return item;
}

export function getLocalPresupuestoById(id: string): LocalPresupuesto | null {
  const list = getLocalPresupuestos();
  return list.find((p) => p.id === id) || null;
}

export function updateLocalPresupuesto(id: string, payload: any): LocalPresupuesto | null {
  const list = getLocalPresupuestos();
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const existing = list[idx];
  const merged = { ...existing, ...payload };
  const hasItems = payload.materials !== undefined || payload.labors !== undefined;
  const calc = hasItems ? computeBudgetTotals(merged) : null;

  const updated: LocalPresupuesto = {
    ...existing,
    ...(payload.title !== undefined && { title: payload.title.trim() }),
    ...(payload.obra !== undefined && { obra: payload.obra }),
    ...(payload.status !== undefined && { status: payload.status }),
    ...(payload.date !== undefined && { date: payload.date }),
    ...(payload.validityDays !== undefined && { validityDays: parseInt(payload.validityDays, 10) || 15 }),
    ...(payload.dollarRate !== undefined && { dollarRate: parseFloat(payload.dollarRate) || 1570 }),
    ...(payload.clientId !== undefined && { clientId: payload.clientId }),
    ...(payload.client !== undefined && { client: payload.client }),
    ...(payload.clientName !== undefined && {
      clientName: payload.clientName,
      client: payload.client || (payload.clientName ? { ...(existing.client || {}), name: payload.clientName } : existing.client),
    }),
    ...(payload.notes !== undefined && { notes: payload.notes }),
    ...(payload.terms !== undefined && { terms: payload.terms }),
    ...(calc && {
      materials: calc.materials,
      labors: calc.labors,
      subtotalMaterials: calc.subtotalMaterials,
      subtotalLabor: calc.subtotalLabor,
      imprevistosPercent: calc.imprevistosPercent,
      discountPercent: calc.discountPercent,
      taxPercent: calc.taxPercent,
      total: calc.total,
    }),
    updatedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  saveAllLocal(list);
  return updated;
}

export function duplicateLocalPresupuesto(id: string): LocalPresupuesto | null {
  const orig = getLocalPresupuestoById(id);
  if (!orig) return null;
  return createLocalPresupuesto({
    ...orig,
    title: `${orig.title} (Copia)`,
    status: 'Borrador',
    date: new Date().toISOString(),
  });
}

export function deleteLocalPresupuesto(id: string) {
  const list = getLocalPresupuestos();
  saveAllLocal(list.filter((p) => p.id !== id));
}

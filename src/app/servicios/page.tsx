'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  Plus,
  Search,
  TrendingUp,
  RefreshCw,
  Zap,
  Edit2,
  Trash2,
  Check,
  X,
  Info,
  Calculator,
  ChevronDown,
  ChevronUp,
  Save,
  Eye,
  EyeOff,
} from 'lucide-react';

interface ServiceItem {
  id: string;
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
  colorTag: string | null;
}

interface TariffRule {
  id: string;
  order: number;
  text: string;
  color: string;
}

const DEFAULT_CATEGORIES = [
  'DOCUMENTACION / CERTIFICACION',
  'ACOMETIDAS / TABLEROS PRINCIPALES Y CABLEADO HASTA TS',
  'TABLEROS SECCIONALES, CANALIZACION DE CABLES',
  'BANDEJA PORTACABLES Y PERFIL C (por metro)',
  'INSTALACION DE ARTEFACTOS / NO CABLEADO',
  'FALLAS ELECTRICAS',
  'VIATICOS, VISITAS Y URGENCIAS',
];

export default function ServiciosPage() {
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [rules, setRules] = useState<TariffRule[]>([]);
  const [dollarRate, setDollarRate] = useState<number>(1570);
  const [inputRate, setInputRate] = useState<string>('1570');
  const [priceDate, setPriceDate] = useState<string>('15/11/2026');
  const [loading, setLoading] = useState(true);
  const [updatingDollar, setUpdatingDollar] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [showRules, setShowRules] = useState(true);

  // Editable title, Base USD visibility, and +50% Viático toggle
  const [servicesTitle, setServicesTitle] = useState<string>('Servicios y Precios 2026');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState<string>('Servicios y Precios 2026');
  const [showBaseUSD, setShowBaseUSD] = useState<boolean>(false);
  const [includeHalfViatico, setIncludeHalfViatico] = useState<boolean>(true);

  // Inline editing state
  const [editingCell, setEditingCell] = useState<{
    id: string;
    field: 'name' | 'unit' | 'priceUSD' | 'priceARS' | 'priceAltUSD' | 'priceAltARS' | 'specifications';
    value: string;
  } | null>(null);

  // Rule editing state
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingRuleText, setEditingRuleText] = useState('');
  const [newRuleText, setNewRuleText] = useState('');
  const [showAddRule, setShowAddRule] = useState(false);

  // Modal Add/Edit Service Item
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ServiceItem | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    category: DEFAULT_CATEGORIES[0],
    unit: 'servicio',
    priceUSD: '',
    priceARS: '',
    priceAltUSD: '',
    priceAltARS: '',
    priceLabel: '',
    priceAltLabel: '',
    specifications: '',
    colorTag: 'green',
  });

  // Viáticos calculator (Excel rows 61-62)
  const [viaticoPorDia, setViaticoPorDia] = useState<number>(20410);
  const [cantDias, setCantDias] = useState<number>(1);
  const [cantItems, setCantItems] = useState<number>(1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const savedPref = window.localStorage.getItem('electrogrup_show_base_usd');
      if (savedPref !== null) setShowBaseUSD(savedPref === 'true');
    } catch {
      // ignore
    }
    fetchData();
    const handleDollarEvent = (e: any) => {
      if (e.detail) {
        setDollarRate(e.detail);
        setInputRate(String(e.detail));
        fetchData();
      }
    };
    window.addEventListener('dollarRateUpdated', handleDollarEvent);
    return () => window.removeEventListener('dollarRateUpdated', handleDollarEvent);
  }, []);

  const toggleShowBaseUSD = () => {
    const next = !showBaseUSD;
    setShowBaseUSD(next);
    try {
      window.localStorage.setItem('electrogrup_show_base_usd', String(next));
    } catch {
      // ignore
    }
  };

  const showFeedback = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 4500);
  };

  const fetchData = async () => {
    try {
      const res = await fetch('/api/servicios');
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setRules(data.rules || []);
        if (data.dollarRate) {
          setDollarRate(data.dollarRate);
          setInputRate(String(data.dollarRate));
        }
        if (data.priceDate) setPriceDate(data.priceDate);
        if (data.servicesTitle) {
          setServicesTitle(data.servicesTitle);
          setTitleDraft(data.servicesTitle);
        }
        if (data.includeHalfViatico !== undefined) {
          setIncludeHalfViatico(data.includeHalfViatico);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculateDollar = async () => {
    const rateNum = parseFloat(inputRate);
    if (isNaN(rateNum) || rateNum <= 0) return;

    setUpdatingDollar(true);
    try {
      const today = new Date().toLocaleDateString('es-AR');
      const res = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'recalculate-dollar',
          dollarRate: rateNum,
          priceDate: today,
          alsoUpdateMaterials: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDollarRate(rateNum);
        setPriceDate(data.priceDate);
        setItems(data.items);
        window.dispatchEvent(new CustomEvent('dollarRateUpdated', { detail: rateNum }));
        showFeedback(
          'ok',
          `Planilla y catálogo recalculados al instante a 1 USD = $${rateNum.toLocaleString('es-AR')} (${data.priceDate}).`
        );
      }
    } catch (err) {
      console.error(err);
      showFeedback('err', 'Error al recalcular los precios.');
    } finally {
      setUpdatingDollar(false);
    }
  };

  const handleFetchLiveBlue = async () => {
    setUpdatingDollar(true);
    try {
      const res = await fetch('https://dolarapi.com/v1/dolares/blue');
      if (res.ok) {
        const data = await res.json();
        if (data.venta) {
          setInputRate(String(data.venta));
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingDollar(false);
    }
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/servicios/import', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (res.ok) {
        setItems(data.items);
        setRules(data.rules);
        setDollarRate(data.dollarRate);
        setInputRate(String(data.dollarRate));
        setPriceDate(data.priceDate);
        window.dispatchEvent(new CustomEvent('dollarRateUpdated', { detail: data.dollarRate }));
        showFeedback('ok', data.message);
      } else {
        showFeedback('err', data.error || 'Error al importar Excel');
      }
    } catch (err) {
      console.error(err);
      showFeedback('err', 'Error de conexión al subir el archivo Excel');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Save editable title (mes/año)
  const handleSaveTitle = async () => {
    const clean = titleDraft.trim() || 'Servicios y Precios 2026';
    setEditingTitle(false);
    setServicesTitle(clean);
    try {
      const res = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-servicios-config',
          servicesTitle: clean,
        }),
      });
      if (res.ok) {
        window.dispatchEvent(new CustomEvent('servicesTitleUpdated', { detail: clean }));
        showFeedback('ok', `Título actualizado a "${clean}".`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleHalfViatico = async () => {
    const next = !includeHalfViatico;
    setIncludeHalfViatico(next);
    try {
      const res = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-servicios-config',
          includeHalfViatico: next,
        }),
      });
      if (res.ok) {
        showFeedback(
          'ok',
          next
            ? `Se sumó la mitad de Viáticos ($${halfViaticoARS.toLocaleString('es-AR')}) a los servicios anteriores.`
            : 'Mostrando precios base sin sumar mitad de Viáticos.'
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Inline cell edit save
  const commitInlineEdit = async () => {
    if (!editingCell) return;
    const { id, field, value } = editingCell;
    setEditingCell(null);

    const targetItem = items.find((i) => i.id === id);
    const payload: any = {};
    if (field === 'priceUSD' || field === 'priceARS' || field === 'priceAltUSD' || field === 'priceAltARS') {
      const num = parseFloat(value);
      if (isNaN(num) && value !== '') return;
      if (
        (field === 'priceARS' || field === 'priceAltARS') &&
        value !== '' &&
        targetItem &&
        isEligibleForHalfViatico(targetItem)
      ) {
        payload[field] = Math.max(0, num - halfViaticoARS);
      } else {
        payload[field] = value === '' ? null : num;
      }
    } else {
      payload[field] = value;
    }

    try {
      const res = await fetch(`/api/servicios/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const updated = await res.json();
        setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
        showFeedback('ok', 'Celda actualizada en la base de datos.');
      }
    } catch (err) {
      console.error(err);
      showFeedback('err', 'No se pudo guardar la celda.');
    }
  };

  // Rule management
  const handleSaveRule = async (id?: string) => {
    const text = id ? editingRuleText : newRuleText;
    if (!text.trim()) return;
    try {
      const res = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-rule',
          id,
          text,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        if (id) {
          setRules((prev) => prev.map((r) => (r.id === id ? saved : r)));
          setEditingRuleId(null);
        } else {
          setRules((prev) => [...prev, saved]);
          setNewRuleText('');
          setShowAddRule(false);
        }
        showFeedback('ok', 'Regla general guardada.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (!confirm('¿Eliminar esta regla general?')) return;
    try {
      const res = await fetch('/api/servicios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete-rule', id }),
      });
      if (res.ok) {
        setRules((prev) => prev.filter((r) => r.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Modal Add / Edit item
  const openAddModal = (defaultCat?: string) => {
    setEditingItem(null);
    setFormData({
      name: '',
      category: defaultCat || categories.find((c) => c !== 'Todas') || DEFAULT_CATEGORIES[0],
      unit: 'servicio',
      priceUSD: '',
      priceARS: '',
      priceAltUSD: '',
      priceAltARS: '',
      priceLabel: '',
      priceAltLabel: '',
      specifications: '',
      colorTag: 'green',
    });
    setShowModal(true);
  };

  const openEditModal = (item: ServiceItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      category: item.category,
      unit: item.unit,
      priceUSD: String(item.priceUSD),
      priceARS: String(item.priceARS),
      priceAltUSD: item.priceAltUSD !== null ? String(item.priceAltUSD) : '',
      priceAltARS: item.priceAltARS !== null ? String(item.priceAltARS) : '',
      priceLabel: item.priceLabel || '',
      priceAltLabel: item.priceAltLabel || '',
      specifications: item.specifications || '',
      colorTag: item.colorTag || 'green',
    });
    setShowModal(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    try {
      const url = editingItem ? `/api/servicios/${editingItem.id}` : '/api/servicios';
      const method = editingItem ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        await fetchData();
        setShowModal(false);
        showFeedback('ok', editingItem ? 'Servicio actualizado.' : 'Nuevo servicio agregado.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar este ítem de la planilla?')) return;
    try {
      const res = await fetch(`/api/servicios/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setItems((prev) => prev.filter((it) => it.id !== id));
        showFeedback('ok', 'Ítem eliminado.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Modal USD <-> ARS helpers
  const syncModalUSD = (valStr: string, isAlt = false) => {
    const val = parseFloat(valStr) || 0;
    const ars = val > 0 ? String(Math.round(val * dollarRate * 100) / 100) : '';
    if (isAlt) {
      setFormData((f) => ({ ...f, priceAltUSD: valStr, priceAltARS: ars }));
    } else {
      setFormData((f) => ({ ...f, priceUSD: valStr, priceARS: ars }));
    }
  };

  const syncModalARS = (valStr: string, isAlt = false) => {
    const val = parseFloat(valStr) || 0;
    const usd = val > 0 ? String(Number((val / dollarRate).toFixed(4))) : '';
    if (isAlt) {
      setFormData((f) => ({ ...f, priceAltARS: valStr, priceAltUSD: usd }));
    } else {
      setFormData((f) => ({ ...f, priceARS: valStr, priceUSD: usd }));
    }
  };

  // Derive categories in order
  const categories = [
    'Todas',
    ...Array.from(new Set(items.map((it) => it.category))),
  ];

  const filteredItems = items.filter((it) => {
    const matchesCat = selectedCategory === 'Todas' || it.category === selectedCategory;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      it.name.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      (it.specifications && it.specifications.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  // Group filtered items by category preserving order
  const groupedSections: { category: string; items: ServiceItem[] }[] = [];
  for (const it of filteredItems) {
    let sec = groupedSections.find((s) => s.category === it.category);
    if (!sec) {
      sec = { category: it.category, items: [] };
      groupedSections.push(sec);
    }
    sec.items.push(it);
  }

  const valorAgregadoViatico = cantItems > 0 ? Math.round((viaticoPorDia * cantDias) / cantItems) : 0;

  // Dynamic 50% Viático calculation from the VIATICOS row (e.g. $21.840 / 2 = $10.920)
  const viaticoItem = items.find(
    (i) => i.name.toUpperCase().includes('VIATICOS') && i.priceARS > 0
  );
  const halfViaticoARS = viaticoItem ? Math.round((viaticoItem.priceARS / 2) * 100) / 100 : 0;
  const viaticoOrderCutoff = viaticoItem ? viaticoItem.order : Infinity;

  const isEligibleForHalfViatico = (item: ServiceItem) =>
    includeHalfViatico &&
    halfViaticoARS > 0 &&
    item.order < viaticoOrderCutoff &&
    !item.category.toUpperCase().includes('VIATICOS');

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-xl bg-[#fef08a] flex items-center justify-center text-amber-800 shadow-xs shrink-0">
            <FileSpreadsheet className="w-6 h-6 text-amber-700" />
          </div>
          <div>
            {editingTitle ? (
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') {
                      setTitleDraft(servicesTitle);
                      setEditingTitle(false);
                    }
                  }}
                  placeholder="Ej: SERVICIOS DICIEMBRE 2026"
                  className="px-3 py-1 border-2 border-amber-500 rounded-xl text-xl sm:text-2xl font-black text-neutral-900 bg-white focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveTitle}
                  className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                  title="Guardar título"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(servicesTitle);
                    setEditingTitle(false);
                  }}
                  className="p-2 bg-neutral-200 hover:bg-neutral-300 text-neutral-700 rounded-lg"
                  title="Cancelar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2 group">
                <h1
                  onClick={() => {
                    setTitleDraft(servicesTitle);
                    setEditingTitle(true);
                  }}
                  className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight cursor-pointer hover:text-amber-700 transition-colors"
                  title="Clic para cambiar mes y año del título"
                >
                  {servicesTitle}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(servicesTitle);
                    setEditingTitle(true);
                  }}
                  className="p-1.5 text-neutral-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                  title="Cambiar título (mes / año)"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
            )}
            <p className="text-xs sm:text-sm text-neutral-500">
              Clon editable en tiempo real de tu planilla Excel, conectado a Neon PostgreSQL.
            </p>
          </div>
        </div>

        {/* Excel Sync & Add Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={handleImportExcel}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="px-4 py-2 bg-white hover:bg-neutral-50 border border-neutral-300 rounded-xl text-xs font-bold text-neutral-800 flex items-center space-x-1.5 shadow-xs transition-colors"
            title="Subir tu archivo SERVICIOS Y PRECIOS 2026.xlsx modificado para actualizar la BD"
          >
            <Upload className="w-4 h-4 text-emerald-600" />
            <span>{importing ? 'Sincronizando...' : 'Importar Excel (.xlsx)'}</span>
          </button>

          <a
            href="/api/servicios/export"
            className="px-4 py-2 bg-white hover:bg-neutral-50 border border-neutral-300 rounded-xl text-xs font-bold text-neutral-800 flex items-center space-x-1.5 shadow-xs transition-colors"
            title="Descargar planilla actual como Excel (.xlsx) con fórmulas"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Exportar Excel</span>
          </a>

          <button
            type="button"
            onClick={() => openAddModal()}
            className="px-5 py-2 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-extrabold rounded-xl text-xs flex items-center space-x-1.5 shadow-sm transition-transform active:scale-95"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>+ Nuevo Ítem</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {statusMsg && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between border animate-in fade-in ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {statusMsg.type === 'ok' ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <X className="w-4 h-4 text-red-600" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          <button onClick={() => setStatusMsg(null)} className="opacity-60 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Dollar Multiplier Box (Clones cells J1 / J2 of Excel) */}
      <div className="bg-gradient-to-r from-[#F4B084]/30 via-amber-50 to-white rounded-2xl border-2 border-[#eab308]/50 p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 rounded bg-[#F4B084] text-neutral-900 font-black text-[11px] uppercase">
                PRECIO AL {priceDate}
              </span>
              <span className="text-xs font-semibold text-neutral-500">
                (Celda J1/J2 del Excel · {items.length} servicios cargados)
              </span>
            </div>
            <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 flex items-center space-x-1.5">
              <TrendingUp className="w-4 h-4 text-amber-700" />
              <span>Multiplicador / Cotización del Dólar Base</span>
            </h3>
            <p className="text-xs text-neutral-600">
              Cambiá el valor de referencia y apretá <strong>Recalcular</strong> para actualizar toda la planilla de servicios (y materiales) en la base de datos. Hacé clic en cualquier celda de la tabla para editarla al instante.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-40">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-neutral-500 font-bold text-xs">
                $
              </span>
              <input
                type="number"
                value={inputRate}
                onChange={(e) => setInputRate(e.target.value)}
                step="1"
                className="w-full pl-7 pr-3 py-2 border-2 border-[#F4B084] rounded-xl text-base font-black text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={handleFetchLiveBlue}
              disabled={updatingDollar}
              className="px-3 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-xl text-xs font-semibold text-neutral-800 flex items-center space-x-1 shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-600 ${updatingDollar ? 'animate-spin' : ''}`} />
              <span>Traer Blue</span>
            </button>

            <button
              type="button"
              onClick={handleRecalculateDollar}
              disabled={updatingDollar}
              className="px-5 py-2 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-extrabold rounded-xl text-xs shadow-md flex items-center space-x-1.5 transition-transform active:scale-95"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>{updatingDollar ? 'Actualizando...' : 'Recalcular Planilla'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top 4 General Rules (Rows 1-4 of Excel) */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
        <div
          onClick={() => setShowRules(!showRules)}
          className="px-5 py-3 bg-[#C6E0B4]/60 border-b border-emerald-200 flex items-center justify-between cursor-pointer"
        >
          <div className="flex items-center space-x-2">
            <Info className="w-4 h-4 text-emerald-800" />
            <h3 className="font-extrabold text-xs sm:text-sm text-neutral-900 uppercase tracking-wide">
              Reglas Generales de Cobro y Recargos ({rules.length})
            </h3>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowAddRule(true);
                setShowRules(true);
              }}
              className="px-2.5 py-1 bg-white/80 hover:bg-white rounded-md text-[11px] font-bold text-emerald-900 border border-emerald-300"
            >
              + Regla
            </button>
            {showRules ? (
              <ChevronUp className="w-4 h-4 text-neutral-600" />
            ) : (
              <ChevronDown className="w-4 h-4 text-neutral-600" />
            )}
          </div>
        </div>

        {showRules && (
          <div className="p-4 space-y-2 bg-[#E2EFDA]/30">
            {rules.map((rule, idx) => (
              <div
                key={rule.id}
                className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-emerald-200/80 text-xs text-neutral-900"
                style={{ backgroundColor: idx % 2 === 0 ? '#C6E0B4' : '#E2EFDA' }}
              >
                {editingRuleId === rule.id ? (
                  <div className="flex-1 flex items-center space-x-2">
                    <input
                      type="text"
                      value={editingRuleText}
                      onChange={(e) => setEditingRuleText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRule(rule.id);
                        if (e.key === 'Escape') setEditingRuleId(null);
                      }}
                      className="flex-1 px-2.5 py-1 rounded bg-white border border-neutral-300 text-xs font-medium"
                      autoFocus
                    />
                    <button
                      onClick={() => handleSaveRule(rule.id)}
                      className="p-1 bg-emerald-700 text-white rounded"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setEditingRuleId(null)}
                      className="p-1 bg-neutral-200 text-neutral-700 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="font-medium leading-relaxed flex-1">{rule.text}</span>
                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        onClick={() => {
                          setEditingRuleId(rule.id);
                          setEditingRuleText(rule.text);
                        }}
                        className="p-1 text-neutral-700 hover:text-black rounded hover:bg-white/50"
                        title="Editar regla"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-1 text-neutral-600 hover:text-red-700 rounded hover:bg-white/50"
                        title="Eliminar regla"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}

            {showAddRule && (
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="text"
                  value={newRuleText}
                  onChange={(e) => setNewRuleText(e.target.value)}
                  placeholder="Escribí una nueva regla general..."
                  className="flex-1 px-3 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white"
                  autoFocus
                />
                <button
                  onClick={() => handleSaveRule()}
                  className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-bold"
                >
                  Guardar
                </button>
                <button
                  onClick={() => setShowAddRule(false)}
                  className="px-3 py-1.5 bg-neutral-200 text-neutral-700 rounded-lg text-xs font-semibold"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Search, View Controls & Category Filter */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar servicio, trabajo o especificación (ej: pilar, boca, tablero, bandeja, urgencias)..."
              className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Toggle show/hide Base USD column */}
            <button
              type="button"
              onClick={toggleShowBaseUSD}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center space-x-1.5 transition-colors ${
                showBaseUSD
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-neutral-100 text-neutral-700 border-neutral-300 hover:bg-neutral-200'
              }`}
              title="Mostrar u ocultar la columna Base USD"
            >
              {showBaseUSD ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showBaseUSD ? 'Ocultar Base USD' : 'Mostrar Base USD'}</span>
            </button>

            {/* Toggle +50% Viático */}
            <button
              type="button"
              onClick={handleToggleHalfViatico}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center space-x-1.5 transition-colors ${
                includeHalfViatico
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                  : 'bg-neutral-100 text-neutral-700 border-neutral-300 hover:bg-neutral-200'
              }`}
              title="Suma automáticamente el 50% del valor de Viáticos a los servicios anteriores"
            >
              <Check className={`w-3.5 h-3.5 ${includeHalfViatico ? 'opacity-100' : 'opacity-40'}`} />
              <span>
                ½ Viático (+$ {halfViaticoARS.toLocaleString('es-AR')}):{' '}
                {includeHalfViatico ? 'ACTIVO' : 'INACTIVO'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-2 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#fef08a] text-neutral-950 border border-amber-400 shadow-xs'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Excel-style Spreadsheet Table */}
        {loading ? (
          <div className="p-12 text-center text-sm text-neutral-500">Cargando planilla de servicios...</div>
        ) : groupedSections.length === 0 ? (
          <div className="p-12 text-center text-sm text-neutral-500 bg-neutral-50 rounded-xl border border-dashed border-neutral-300">
            No hay servicios que coincidan con tu búsqueda.
          </div>
        ) : (
          <div className="space-y-6">
            {groupedSections.map((section) => {
              const hasDualPrice = section.items.some(
                (i) => i.priceAltARS !== null || i.priceAltLabel
              );
              const isBandeja = section.category.toUpperCase().includes('BANDEJA');
              const primaryLabel =
                section.items.find((i) => i.priceLabel)?.priceLabel || 'MANO DE OBRA';
              const altLabel =
                section.items.find((i) => i.priceAltLabel)?.priceAltLabel || 'ALTURA > 3 m';

              return (
                <div
                  key={section.category}
                  className="border border-neutral-300 rounded-xl overflow-hidden shadow-xs"
                >
                  {/* Section Banner matching Excel (#9BC2E6 or #F4B083) */}
                  <div
                    className="px-4 py-2.5 flex items-center justify-between border-b border-neutral-300"
                    style={{ backgroundColor: isBandeja ? '#F4B083' : '#9BC2E6' }}
                  >
                    <h2 className="font-black text-xs sm:text-sm text-neutral-950 tracking-wide uppercase">
                      {section.category}
                    </h2>
                    <button
                      type="button"
                      onClick={() => openAddModal(section.category)}
                      className="px-2.5 py-1 bg-white/85 hover:bg-white rounded text-[11px] font-bold text-neutral-900 flex items-center space-x-1 shadow-xs"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Agregar aquí</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-neutral-900 border-collapse">
                      <thead className="bg-neutral-100 text-neutral-700 font-extrabold uppercase text-[10px] border-b border-neutral-300">
                        <tr>
                          <th className="py-2 px-3 w-[34%]">Ítem / Servicio (clic para editar)</th>
                          <th className="py-2 px-2 w-[8%] text-center">Unidad</th>
                          {showBaseUSD && (
                            <th className="py-2 px-2 w-[9%] text-right">Base USD</th>
                          )}
                          <th className="py-2 px-3 w-[15%] text-right bg-amber-50/70">
                            {primaryLabel} (ARS)
                          </th>
                          {hasDualPrice && (
                            <th className="py-2 px-3 w-[14%] text-right bg-orange-50/70">
                              {altLabel} (ARS)
                            </th>
                          )}
                          <th className="py-2 px-3">Especificaciones del Trabajo</th>
                          <th className="py-2 px-2 w-[70px] text-center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {section.items.map((item) => {
                          const badgeBg =
                            item.colorTag === 'dark_green'
                              ? '#00B050'
                              : item.colorTag === 'peach'
                              ? '#F8CBAD'
                              : '#92D050';

                          return (
                            <tr key={item.id} className="hover:bg-amber-50/30 transition-colors group">
                              {/* Name cell (inline editable) */}
                              <td
                                className="py-2.5 px-3 font-semibold align-top cursor-pointer border-r border-neutral-200"
                                style={{ backgroundColor: `${badgeBg}35` }}
                                onClick={() =>
                                  !editingCell &&
                                  setEditingCell({ id: item.id, field: 'name', value: item.name })
                                }
                              >
                                {editingCell?.id === item.id && editingCell.field === 'name' ? (
                                  <textarea
                                    rows={2}
                                    value={editingCell.value}
                                    onChange={(e) =>
                                      setEditingCell({ ...editingCell, value: e.target.value })
                                    }
                                    onBlur={commitInlineEdit}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        commitInlineEdit();
                                      }
                                      if (e.key === 'Escape') setEditingCell(null);
                                    }}
                                    className="w-full px-2 py-1 border border-amber-500 rounded bg-white text-xs font-semibold"
                                    autoFocus
                                  />
                                ) : (
                                  <div className="flex items-start space-x-2">
                                    <span
                                      className="w-2.5 h-2.5 rounded-xs mt-1 shrink-0 border border-black/15"
                                      style={{ backgroundColor: badgeBg }}
                                    />
                                    <span className="whitespace-pre-line leading-snug">{item.name}</span>
                                  </div>
                                )}
                              </td>

                              {/* Unit cell */}
                              <td
                                className="py-2.5 px-2 text-center text-[11px] text-neutral-600 align-top cursor-pointer border-r border-neutral-200"
                                onClick={() =>
                                  !editingCell &&
                                  setEditingCell({ id: item.id, field: 'unit', value: item.unit })
                                }
                              >
                                {editingCell?.id === item.id && editingCell.field === 'unit' ? (
                                  <input
                                    type="text"
                                    value={editingCell.value}
                                    onChange={(e) =>
                                      setEditingCell({ ...editingCell, value: e.target.value })
                                    }
                                    onBlur={commitInlineEdit}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') commitInlineEdit();
                                      if (e.key === 'Escape') setEditingCell(null);
                                    }}
                                    className="w-full px-1 py-0.5 border border-amber-500 rounded bg-white text-xs text-center"
                                    autoFocus
                                  />
                                ) : (
                                  <span className="capitalize">{item.unit}</span>
                                )}
                              </td>

                              {/* Price USD cell (toggleable) */}
                              {showBaseUSD && (
                                <td
                                  className="py-2.5 px-2 text-right font-mono text-[11px] text-neutral-600 align-top cursor-pointer border-r border-neutral-200"
                                  onClick={() =>
                                    !editingCell &&
                                    setEditingCell({
                                      id: item.id,
                                      field: 'priceUSD',
                                      value: String(item.priceUSD),
                                    })
                                  }
                                >
                                  {editingCell?.id === item.id && editingCell.field === 'priceUSD' ? (
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={editingCell.value}
                                      onChange={(e) =>
                                        setEditingCell({ ...editingCell, value: e.target.value })
                                      }
                                      onBlur={commitInlineEdit}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') commitInlineEdit();
                                        if (e.key === 'Escape') setEditingCell(null);
                                      }}
                                      className="w-full px-1 py-0.5 border border-amber-500 rounded bg-white text-xs text-right font-bold"
                                      autoFocus
                                    />
                                  ) : (
                                    <span>USD {item.priceUSD.toFixed(2)}</span>
                                  )}
                                </td>
                              )}

                              {/* Price ARS cell (includes +50% Viático when active) */}
                              {(() => {
                                const addHalf = isEligibleForHalfViatico(item);
                                const realARS = addHalf
                                  ? Math.round((item.priceARS + halfViaticoARS) * 100) / 100
                                  : item.priceARS;
                                return (
                                  <td
                                    className="py-2.5 px-3 text-right font-extrabold text-neutral-950 bg-amber-50/40 align-top cursor-pointer border-r border-neutral-200 whitespace-nowrap"
                                    onClick={() =>
                                      !editingCell &&
                                      setEditingCell({
                                        id: item.id,
                                        field: 'priceARS',
                                        value: String(realARS),
                                      })
                                    }
                                  >
                                    {editingCell?.id === item.id && editingCell.field === 'priceARS' ? (
                                      <input
                                        type="number"
                                        step="1"
                                        value={editingCell.value}
                                        onChange={(e) =>
                                          setEditingCell({ ...editingCell, value: e.target.value })
                                        }
                                        onBlur={commitInlineEdit}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') commitInlineEdit();
                                          if (e.key === 'Escape') setEditingCell(null);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-amber-500 rounded bg-white text-xs text-right font-bold"
                                        autoFocus
                                      />
                                    ) : (
                                      <div>
                                        <span>$ {realARS.toLocaleString('es-AR')}</span>
                                        {addHalf && (
                                          <div className="text-[10px] font-medium text-emerald-700 mt-0.5">
                                            Base ${item.priceARS.toLocaleString('es-AR')} + ½ Viát.
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                );
                              })()}

                              {/* Dual Alt Price ARS cell (for Bandejas) */}
                              {hasDualPrice &&
                                (() => {
                                  const addHalf = isEligibleForHalfViatico(item);
                                  const realAltARS =
                                    item.priceAltARS !== null
                                      ? addHalf
                                        ? Math.round((item.priceAltARS + halfViaticoARS) * 100) / 100
                                        : item.priceAltARS
                                      : null;
                                  return (
                                    <td
                                      className="py-2.5 px-3 text-right font-extrabold text-orange-950 bg-orange-50/40 align-top cursor-pointer border-r border-neutral-200 whitespace-nowrap"
                                      onClick={() =>
                                        !editingCell &&
                                        setEditingCell({
                                          id: item.id,
                                          field: 'priceAltARS',
                                          value: realAltARS !== null ? String(realAltARS) : '',
                                        })
                                      }
                                    >
                                      {editingCell?.id === item.id &&
                                      editingCell.field === 'priceAltARS' ? (
                                        <input
                                          type="number"
                                          step="1"
                                          value={editingCell.value}
                                          onChange={(e) =>
                                            setEditingCell({
                                              ...editingCell,
                                              value: e.target.value,
                                            })
                                          }
                                          onBlur={commitInlineEdit}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') commitInlineEdit();
                                            if (e.key === 'Escape') setEditingCell(null);
                                          }}
                                          className="w-full px-1.5 py-0.5 border border-amber-500 rounded bg-white text-xs text-right font-bold"
                                          autoFocus
                                        />
                                      ) : realAltARS !== null ? (
                                        <div>
                                          <span>$ {realAltARS.toLocaleString('es-AR')}</span>
                                          {addHalf && (
                                            <div className="text-[10px] font-medium text-emerald-700 mt-0.5">
                                              + ½ Viát.
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-neutral-400">—</span>
                                      )}
                                    </td>
                                  );
                                })()}

                              {/* Specifications cell */}
                              <td
                                className="py-2.5 px-3 text-[11px] text-neutral-600 align-top cursor-pointer border-r border-neutral-200"
                                onClick={() =>
                                  !editingCell &&
                                  setEditingCell({
                                    id: item.id,
                                    field: 'specifications',
                                    value: item.specifications || '',
                                  })
                                }
                              >
                                {editingCell?.id === item.id &&
                                editingCell.field === 'specifications' ? (
                                  <textarea
                                    rows={3}
                                    value={editingCell.value}
                                    onChange={(e) =>
                                      setEditingCell({ ...editingCell, value: e.target.value })
                                    }
                                    onBlur={commitInlineEdit}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') setEditingCell(null);
                                    }}
                                    className="w-full px-2 py-1 border border-amber-500 rounded bg-white text-[11px]"
                                    autoFocus
                                  />
                                ) : item.specifications ? (
                                  <span className="whitespace-pre-line leading-snug">
                                    {item.specifications}
                                  </span>
                                ) : (
                                  <span className="text-neutral-300 italic">
                                    + Agregar especificación
                                  </span>
                                )}
                              </td>

                              {/* Row Actions */}
                              <td className="py-2.5 px-2 text-center align-top whitespace-nowrap">
                                <div className="flex items-center justify-center space-x-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    className="p-1 text-neutral-500 hover:text-neutral-900 rounded"
                                    title="Editar fila completa"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(item.id)}
                                    className="p-1 text-neutral-400 hover:text-red-600 rounded"
                                    title="Eliminar fila"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Viáticos per Item Calculator (Replicates rows 61-62 of Excel) */}
      <div className="bg-neutral-900 text-white rounded-2xl p-6 shadow-md border border-neutral-800 space-y-4">
        <div className="flex items-center space-x-2">
          <Calculator className="w-5 h-5 text-[#eab308]" />
          <h3 className="font-bold text-sm uppercase tracking-wider text-[#eab308]">
            Calculadora de Viáticos por Ítem (Filas 61–62 del Excel)
          </h3>
        </div>
        <p className="text-xs text-neutral-400">
          Calculá automáticamente cuánto recargar a cada ítem del presupuesto según cantidad de días de obra e ítems totales.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
              Valor Viático x Día (ARS)
            </label>
            <input
              type="number"
              value={viaticoPorDia}
              onChange={(e) => setViaticoPorDia(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-800 border border-neutral-700 text-sm font-bold text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
              CANT. DÍAS
            </label>
            <input
              type="number"
              min="1"
              value={cantDias}
              onChange={(e) => setCantDias(parseFloat(e.target.value) || 1)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-800 border border-neutral-700 text-sm font-bold text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
              CANTIDAD DE ÍTEMS
            </label>
            <input
              type="number"
              min="1"
              value={cantItems}
              onChange={(e) => setCantItems(parseFloat(e.target.value) || 1)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-800 border border-neutral-700 text-sm font-bold text-white"
            />
          </div>
          <div className="bg-neutral-800/90 border border-[#eab308]/50 rounded-xl p-3 text-right">
            <span className="block text-[10px] uppercase font-bold text-neutral-400">
              VALOR AGREGADO POR ÍTEM
            </span>
            <span className="text-xl font-black text-[#eab308]">
              $ {valorAgregadoViatico.toLocaleString('es-AR')}
            </span>
          </div>
        </div>
      </div>

      {/* Modal Add / Edit Service Item */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 text-neutral-800 border border-neutral-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-lg text-neutral-900">
                {editingItem ? 'Editar Ítem de Servicio' : 'Nuevo Ítem de Servicio'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-neutral-400 hover:text-neutral-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Descripción del Servicio / Trabajo *
                </label>
                <textarea
                  rows={2}
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: BOCA COMPLETA EMBUTIDA"
                  className="w-full px-3.5 py-2 border border-neutral-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Sección / Categoría
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs font-semibold bg-white"
                  >
                    {Array.from(new Set([...DEFAULT_CATEGORIES, ...categories.filter((c) => c !== 'Todas')])).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Unidad
                  </label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-xs font-semibold bg-white"
                  >
                    <option value="servicio">Servicio</option>
                    <option value="boca">Boca</option>
                    <option value="metro">Metro</option>
                    <option value="cada 5m">Cada 5m</option>
                    <option value="hora">Hora</option>
                    <option value="día">Día</option>
                    <option value="global">Global</option>
                  </select>
                </div>
              </div>

              <div className="bg-amber-50 rounded-xl p-3.5 border border-amber-200 space-y-3">
                <span className="text-[11px] font-bold text-amber-800 uppercase">
                  Precios (Dólar actual: ${dollarRate})
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Precio USD
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={formData.priceUSD}
                      onChange={(e) => syncModalUSD(e.target.value, false)}
                      className="w-full px-3 py-1.5 border border-neutral-300 rounded-lg text-sm font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Precio ARS
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.priceARS}
                      onChange={(e) => syncModalARS(e.target.value, false)}
                      className="w-full px-3 py-1.5 border border-neutral-300 rounded-lg text-sm font-bold bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-amber-200/70">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Precio Alt. USD (opcional, ej: &gt;3m)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={formData.priceAltUSD}
                      onChange={(e) => syncModalUSD(e.target.value, true)}
                      placeholder="Opcional"
                      className="w-full px-3 py-1.5 border border-neutral-300 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                      Precio Alt. ARS (opcional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.priceAltARS}
                      onChange={(e) => syncModalARS(e.target.value, true)}
                      placeholder="Opcional"
                      className="w-full px-3 py-1.5 border border-neutral-300 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Color / Etiqueta visual (igual al Excel)
                </label>
                <div className="flex items-center space-x-3">
                  {[
                    { val: 'green', label: 'Verde Estándar', hex: '#92D050' },
                    { val: 'dark_green', label: 'Verde Urgencia/EV', hex: '#00B050' },
                    { val: 'peach', label: 'Durazno Viáticos', hex: '#F8CBAD' },
                  ].map((c) => (
                    <button
                      key={c.val}
                      type="button"
                      onClick={() => setFormData({ ...formData, colorTag: c.val })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center space-x-1.5 ${
                        formData.colorTag === c.val
                          ? 'border-neutral-900 ring-2 ring-amber-400'
                          : 'border-neutral-300'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-xs inline-block"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Especificaciones del Trabajo
                </label>
                <textarea
                  rows={3}
                  value={formData.specifications}
                  onChange={(e) => setFormData({ ...formData, specifications: e.target.value })}
                  placeholder="Alcance, descuentos por cantidad, aclaraciones..."
                  className="w-full px-3.5 py-2 border border-neutral-300 rounded-lg text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-neutral-600 hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-bold bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 flex items-center space-x-1.5 shadow"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingItem ? 'Guardar Cambios' : 'Crear Ítem'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

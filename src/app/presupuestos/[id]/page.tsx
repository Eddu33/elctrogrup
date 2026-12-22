'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  FileText,
  Printer,
  Download,
  Share2,
  Trash2,
  Copy,
  ArrowLeft,
  Check,
  User,
  Calendar,
  DollarSign,
  Package,
  Wrench,
  Clock,
  MessageCircle,
  TrendingUp,
  ShoppingCart,
  Edit2,
  Eye,
  X,
  ExternalLink,
} from 'lucide-react';
import { formatARS, formatUSD, formatDate, calculateBudgetBreakdown } from '@/lib/utils';
import {
  getLocalPresupuestoById,
  updateLocalPresupuesto,
  duplicateLocalPresupuesto,
  deleteLocalPresupuesto,
} from '@/lib/localStore';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { loadBrandLogosForPDF } from '@/lib/pdfLogo';

export default function PresupuestoDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const [presupuesto, setPresupuesto] = useState<any | null>(null);
  const [companySettings, setCompanySettings] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [showShoppingList, setShowShoppingList] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [docType, setDocType] = useState<'PRESUPUESTO' | 'FACTURA' | 'RECIBO'>('PRESUPUESTO');
  const [previewPdf, setPreviewPdf] = useState<{
    url: string;
    fileName: string;
    type: 'PRESUPUESTO' | 'FACTURA' | 'RECIBO';
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    fetchPresupuestoAndSettings();
  }, [params.id]);

  useEffect(() => {
    return () => {
      if (previewPdf?.url) {
        URL.revokeObjectURL(previewPdf.url);
      }
    };
  }, [previewPdf]);

  const fetchPresupuestoAndSettings = async () => {
    try {
      if (params.id.startsWith('local-')) {
        const localItem = getLocalPresupuestoById(params.id);
        setPresupuesto(localItem);
        try {
          const resS = await fetch('/api/configuracion');
          if (resS.ok) setCompanySettings(await resS.json());
        } catch {
          // ignore
        }
        return;
      }

      const [resP, resS] = await Promise.all([
        fetch(`/api/presupuestos/${params.id}`),
        fetch('/api/configuracion'),
      ]);

      if (resP.ok) {
        setPresupuesto(await resP.json());
      } else {
        setPresupuesto(getLocalPresupuestoById(params.id));
      }
      if (resS.ok) {
        setCompanySettings(await resS.json());
      }
    } catch (err) {
      console.error(err);
      setPresupuesto(getLocalPresupuestoById(params.id));
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    setUpdatingStatus(true);
    try {
      if (params.id.startsWith('local-')) {
        const updated = updateLocalPresupuesto(params.id, { status: newStatus });
        if (updated) setPresupuesto(updated);
        return;
      }
      const res = await fetch(`/api/presupuestos/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setPresupuesto({ ...presupuesto, status: newStatus });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDuplicate = async () => {
    try {
      if (params.id.startsWith('local-')) {
        const copy = duplicateLocalPresupuesto(params.id);
        if (copy) router.push(`/presupuestos/${copy.id}`);
        return;
      }
      const res = await fetch(`/api/presupuestos/${params.id}/duplicar`, {
        method: 'POST',
      });
      if (res.ok) {
        const copy = await res.json();
        router.push(`/presupuestos/${copy.id}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async () => {
    if (!confirm('¿Estás seguro de que deseas eliminar este presupuesto?')) return;
    try {
      if (params.id.startsWith('local-')) {
        deleteLocalPresupuesto(params.id);
        router.push('/presupuestos');
        return;
      }
      const res = await fetch(`/api/presupuestos/${params.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        router.push('/presupuestos');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatPDFMoney = (amount: number, alwaysDecimals = false) => {
    const val = Number(amount) || 0;
    const hasDecimals = Math.abs(val - Math.round(val)) > 0.001;
    return (
      '$' +
      val.toLocaleString('es-AR', {
        minimumFractionDigits: alwaysDecimals ? 2 : hasDecimals ? 2 : 0,
        maximumFractionDigits: 2,
      })
    );
  };

  // Build PDF (Presupuesto / Factura / Recibo) — No watermark, no signatures, no USD, only $ prices
  const buildPresupuestoPDF = async (selectedType: 'PRESUPUESTO' | 'FACTURA' | 'RECIBO' = docType) => {
    if (!presupuesto) return null;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const logos = await loadBrandLogosForPDF(companySettings?.logoUrl);

    const cName = companySettings?.companyName || 'ELECTRO GROUP';
    const oName = companySettings?.ownerName || 'Pedro Espinosa Molina';
    const cuit = companySettings?.cuitDni || '20-30405060-7';
    const tel = companySettings?.phone || '3512477860';
    const email = companySettings?.email || 'contacto@electrogroup.com.ar';
    const address = companySettings?.address || 'Córdoba, Argentina';

    const isEmployeeIssuer =
      presupuesto.user?.role === 'EMPLEADO' ||
      (Boolean(presupuesto.issuerName || presupuesto.issuerPhone) &&
        presupuesto.user?.role !== 'SUPERADMIN' &&
        Boolean(presupuesto.userId));
    const employeeName = presupuesto.user?.name || presupuesto.issuerName || '';
    const employeePhone = presupuesto.user?.phone || presupuesto.issuerPhone || '';
    const bannerHeight = isEmployeeIssuer ? 38 : 36;

    // Header bar (Black banner with all company info)
    doc.setFillColor(15, 16, 20);
    doc.rect(0, 0, 210, bannerHeight, 'F');

    // Yellow accent stripe
    doc.setFillColor(234, 179, 8);
    doc.rect(0, bannerHeight, 210, 2, 'F');

    // Official Logo in PDF Header
    let textStartX = 14;
    if (logos.headerDataUrl) {
      doc.addImage(logos.headerDataUrl, 'PNG', 12, isEmployeeIssuer ? 6 : 5, 26, 26);
      textStartX = 42;
    }

    // Company Title & Full Info in Letterhead (Membrete)
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(cName, textStartX, isEmployeeIssuer ? 13 : 15);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(200, 200, 200);
    doc.text(`Titular: ${oName}  |  CUIT: ${cuit}`, textStartX, isEmployeeIssuer ? 19.5 : 22);
    doc.text(
      `Tel: ${tel}  |  Email: ${email}  |  ${address}`,
      textStartX,
      isEmployeeIssuer ? 25 : 28
    );

    if (isEmployeeIssuer && employeeName) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(234, 179, 8);
      doc.text(
        `Realizado por: ${employeeName}${employeePhone ? `  |  Cel: ${employeePhone}` : ''}`,
        textStartX,
        32
      );
    }

    // Document Type & Date in Header (Right side, NO #number)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(234, 179, 8);
    doc.text(selectedType, 196, 15, { align: 'right' });

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(220, 220, 220);
    doc.text(`Fecha: ${formatDate(presupuesto.date || presupuesto.createdAt)}`, 196, 22, { align: 'right' });
    if (selectedType === 'PRESUPUESTO') {
      doc.text(`Validez: ${presupuesto.validityDays} días`, 196, 28, { align: 'right' });
    } else if (selectedType === 'FACTURA') {
      doc.text('Comprobante de Servicio', 196, 28, { align: 'right' });
    } else {
      doc.text('Comprobante de Pago', 196, 28, { align: 'right' });
    }

    // DATOS DEL CLIENTE: Big Work Title + Vertical Client Details only
    let curY = isEmployeeIssuer ? 46 : 44;
    const clientFullName = presupuesto.client?.name || presupuesto.clientName || '—';
    const clientAddress =
      [presupuesto.client?.address, presupuesto.client?.city].filter(Boolean).join(', ') ||
      (presupuesto.obra && presupuesto.obra !== 'Sin obra' ? presupuesto.obra : '—');
    const clientPhone = presupuesto.client?.phone || '—';
    const clientEmail = presupuesto.client?.email || '—';

    doc.setDrawColor(225, 228, 232);
    doc.setFillColor(248, 249, 250);
    doc.roundedRect(14, curY, 182, 41, 2, 2, 'FD');

    // Big title: Work to be done
    doc.setTextColor(15, 16, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    const titleText = doc.splitTextToSize(String(presupuesto.title || 'Trabajo eléctrico'), 172)[0];
    doc.text(titleText, 18, curY + 8);

    // Vertical Client Data
    doc.setFontSize(9.5);
    doc.setTextColor(55, 65, 81);
    const verticalLines = [
      { label: 'Apellido y Nombre:', value: clientFullName },
      { label: 'Dirección de la Obra:', value: clientAddress },
      { label: 'Cel:', value: clientPhone },
      { label: 'Email:', value: clientEmail },
    ];

    let lineY = curY + 16;
    for (const item of verticalLines) {
      doc.setFont('helvetica', 'bold');
      doc.text(item.label, 18, lineY);
      const labelWidth = doc.getTextWidth(item.label + ' ');
      doc.setFont('helvetica', 'normal');
      doc.text(String(item.value), 18 + labelWidth, lineY);
      lineY += 6;
    }

    curY += 48;

    // Receipt confirmation banner when RECIBO
    if (selectedType === 'RECIBO') {
      doc.setFillColor(243, 244, 246);
      doc.roundedRect(14, curY, 182, 14, 2, 2, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(31, 41, 55);
      const receiptMsg = doc.splitTextToSize(
        `Recibimos de ${clientFullName} la suma de ${formatPDFMoney(presupuesto.total, true)} en concepto de pago por: ${presupuesto.title}.`,
        174
      );
      doc.text(receiptMsg, 18, curY + 6);
      curY += 20;
    }

    // Table 1: Materials (only $ prices, no USD, no subtotal label)
    if (presupuesto.materials && presupuesto.materials.length > 0) {
      const matBody = presupuesto.materials.map((m: any) => [
        m.name + (m.notes ? `\n(${m.notes})` : ''),
        `${m.quantity} ${m.unit}`,
        formatPDFMoney(m.unitPriceARS),
        formatPDFMoney(m.subtotalARS),
      ]);

      autoTable(doc, {
        startY: curY,
        head: [['Materiales', 'Cant.', 'Precio Unit.', 'Total']],
        body: matBody,
        theme: 'striped',
        headStyles: {
          fillColor: [15, 16, 20],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [31, 41, 55],
        },
        columnStyles: {
          0: { cellWidth: 102 },
          1: { cellWidth: 24, halign: 'center' },
          2: { cellWidth: 28, halign: 'right' },
          3: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
        },
        margin: { left: 14, right: 14 },
      });

      curY = (doc as any).lastAutoTable.finalY + 8;
    }

    // Table 2: Labor (matching exact style of user's example screenshot)
    if (presupuesto.labors && presupuesto.labors.length > 0) {
      const laborBody = presupuesto.labors.map((l: any) => [
        l.description,
        `${l.quantity} ${l.unit}`,
        formatPDFMoney(l.unitPrice),
        formatPDFMoney(l.subtotal),
      ]);

      autoTable(doc, {
        startY: curY,
        head: [['Mano de Obra', 'Cant.', 'Precio Unit.', 'Total']],
        body: laborBody,
        theme: 'striped',
        headStyles: {
          fillColor: [15, 16, 20],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [31, 41, 55],
        },
        columnStyles: {
          0: { cellWidth: 102 },
          1: { cellWidth: 24, halign: 'center' },
          2: { cellWidth: 28, halign: 'right' },
          3: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
        },
        margin: { left: 14, right: 14 },
      });

      curY = (doc as any).lastAutoTable.finalY + 10;
    }

    if (curY > 235) {
      doc.addPage();
      curY = 20;
    }

    // Totals Box (Subtotal, Imprevistos, Descuento, IVA, TOTAL ARS — NO USD)
    const impPct = presupuesto.imprevistosPercent || 0;
    const discPct = presupuesto.discountPercent || 0;
    const taxPct = presupuesto.taxPercent || 0;
    const breakdown = calculateBudgetBreakdown(
      presupuesto.subtotalMaterials || 0,
      presupuesto.subtotalLabor || 0,
      impPct,
      discPct,
      taxPct
    );

    const summaryRows: { label: string; value: string }[] = [
      { label: 'Subtotal', value: formatPDFMoney(breakdown.subtotal, true) },
    ];
    if (impPct > 0) {
      summaryRows.push({
        label: `Imprevistos (${impPct}%)`,
        value: formatPDFMoney(breakdown.imprevistosAmount, true),
      });
    }
    if (discPct > 0) {
      summaryRows.push({
        label: `Descuento (${discPct}%)`,
        value: formatPDFMoney(-breakdown.discountAmount, true),
      });
    }
    if (taxPct > 0) {
      summaryRows.push({
        label: `IVA (${taxPct}%)`,
        value: formatPDFMoney(breakdown.taxAmount, true),
      });
    }

    const boxHeight = 18 + summaryRows.length * 7;
    doc.setFillColor(243, 245, 247);
    doc.rect(104, curY, 92, boxHeight, 'F');

    let boxY = curY + 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(55, 65, 81);
    for (const row of summaryRows) {
      doc.text(row.label, 110, boxY);
      doc.text(row.value, 190, boxY, { align: 'right' });
      boxY += 7;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 16, 20);
    const totalLabel = selectedType === 'RECIBO' ? 'TOTAL ABONADO ARS' : 'TOTAL ARS';
    doc.text(totalLabel, 110, boxY + 3);
    doc.text(formatPDFMoney(presupuesto.total, true), 190, boxY + 3, { align: 'right' });

    // Terms / Notes on Left side (only for Presupuesto)
    if (selectedType === 'PRESUPUESTO' && presupuesto.terms) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(31, 41, 55);
      doc.text('Condiciones:', 14, curY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(90, 90, 90);
      const termsLines = doc.splitTextToSize(presupuesto.terms, 82);
      doc.text(termsLines, 14, curY + 10);
    }

    const prefix =
      selectedType === 'FACTURA'
        ? 'Factura'
        : selectedType === 'RECIBO'
        ? 'Recibo'
        : 'Presupuesto';
    const fileName = `${prefix}_${presupuesto.title.replace(/\s+/g, '_')}.pdf`;
    return { doc, fileName };
  };

  // Open Exact PDF Preview Modal
  const handleOpenPreview = async (selectedType: 'PRESUPUESTO' | 'FACTURA' | 'RECIBO' = docType) => {
    if (!presupuesto) return;
    setLoadingPreview(true);
    try {
      const built = await buildPresupuestoPDF(selectedType);
      if (built) {
        const blob = built.doc.output('blob');
        const url = URL.createObjectURL(blob);
        setPreviewPdf((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return { url, fileName: built.fileName, type: selectedType };
        });
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleClosePreview = () => {
    setPreviewPdf((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  // Download PDF
  const handleGeneratePDF = async (selectedType: 'PRESUPUESTO' | 'FACTURA' | 'RECIBO' = docType) => {
    if (!presupuesto) return;
    setExportingPDF(true);
    try {
      const built = await buildPresupuestoPDF(selectedType);
      if (built) {
        built.doc.save(built.fileName);
      }
    } finally {
      setExportingPDF(false);
    }
  };

  // Share via WhatsApp / Native Share
  const handleWhatsAppShare = async () => {
    if (!presupuesto) return;
    setExportingPDF(true);
    try {
      const built = await buildPresupuestoPDF(docType);
      const cName = companySettings?.companyName || 'ELECTRO GROUP';
      const docNameLower =
        docType === 'FACTURA' ? 'la factura' : docType === 'RECIBO' ? 'el recibo' : 'el presupuesto';
      const summaryText = `Hola ${presupuesto.client?.name || presupuesto.clientName || ''}! Te envío ${docNameLower} de *${cName}* por el trabajo "*${presupuesto.title}*".\nTotal: *${formatPDFMoney(presupuesto.total)}*.`;

      if (built && typeof navigator !== 'undefined' && navigator.share) {
        try {
          const pdfBlob = built.doc.output('blob');
          const pdfFile = new File([pdfBlob], built.fileName, { type: 'application/pdf' });
          if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({
              title: `${docType} - ${cName}`,
              text: summaryText,
              files: [pdfFile],
            });
            return;
          }
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }

      // Desktop fallback: download PDF + open WhatsApp chat
      if (built) {
        built.doc.save(built.fileName);
        setShareToast(`PDF (${docType}) descargado. Adjuntalo en el chat de WhatsApp.`);
        setTimeout(() => setShareToast(null), 6000);
      }

      const phone = presupuesto.client?.phone?.replace(/\D/g, '') || '';
      const encoded = encodeURIComponent(summaryText);
      const waUrl = phone
        ? `https://wa.me/549${phone}?text=${encoded}`
        : `https://wa.me/?text=${encoded}`;
      window.open(waUrl, '_blank');
    } finally {
      setExportingPDF(false);
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-neutral-500">Cargando presupuesto...</div>;
  }

  if (!presupuesto) {
    return (
      <div className="p-16 text-center">
        <p className="text-neutral-500">Presupuesto no encontrado.</p>
        <Link href="/presupuestos" className="text-amber-600 font-bold mt-4 inline-block">
          Volver a Mis Presupuestos
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 max-w-5xl mx-auto">
      {/* Top Navigation & Status Bar (3 clean stacked rows) */}
      <div className="space-y-3">
        {/* Renglón 1: Volver + Tipo de Documento + Fecha + Empleado */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/presupuestos"
            className="p-2 rounded-lg bg-white/90 hover:bg-white border border-neutral-300 text-neutral-700 transition-colors shadow-xs"
            title="Volver"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-lg">
            {docType === 'FACTURA' ? 'Factura' : docType === 'RECIBO' ? 'Recibo' : 'Presupuesto'}
          </span>
          <span className="text-xs font-medium text-neutral-700 bg-white/80 border border-neutral-300/80 px-2.5 py-1 rounded-lg">
            {formatDate(presupuesto.date || presupuesto.createdAt)}
          </span>
          {(presupuesto.user?.role === 'EMPLEADO' ||
            (Boolean(presupuesto.issuerName || presupuesto.issuerPhone) &&
              presupuesto.user?.role !== 'SUPERADMIN' &&
              Boolean(presupuesto.userId))) && (
            <span className="text-xs font-bold text-neutral-900 bg-white border border-neutral-300 px-2.5 py-1 rounded-lg shadow-xs">
              {presupuesto.user?.name || presupuesto.issuerName} · Cel:{' '}
              {presupuesto.user?.phone || presupuesto.issuerPhone || '—'}
            </span>
          )}
        </div>

        {/* Renglón 2: Botones de estado, modificación y descarga */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {/* Status Dropdown */}
          <select
            value={presupuesto.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            disabled={updatingStatus}
            className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none ${
              presupuesto.status === 'Aprobado'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : presupuesto.status === 'Enviado'
                ? 'bg-blue-100 text-blue-800 border-blue-300'
                : presupuesto.status === 'Rechazado'
                ? 'bg-red-100 text-red-800 border-red-300'
                : 'bg-neutral-100 text-neutral-800 border-neutral-300'
            }`}
          >
            <option value="Borrador">Borrador</option>
            <option value="Enviado">Enviado</option>
            <option value="Aprobado">Aprobado</option>
            <option value="Rechazado">Rechazado</option>
          </select>

          {/* Edit / Modify Button */}
          <Link
            href={`/presupuestos/${presupuesto.id}/editar`}
            className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-sm transition-colors"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Modificar</span>
          </Link>

          {/* Document Type Selector: Presupuesto | Factura | Recibo */}
          <div className="inline-flex rounded-xl bg-neutral-200/80 p-1 border border-neutral-300">
            {(['PRESUPUESTO', 'FACTURA', 'RECIBO'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDocType(t)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                  docType === t
                    ? 'bg-[#0f1014] text-[#eab308] shadow-xs'
                    : 'text-neutral-700 hover:text-neutral-950'
                }`}
              >
                {t === 'PRESUPUESTO' ? 'Presupuesto' : t === 'FACTURA' ? 'Factura' : 'Recibo'}
              </button>
            ))}
          </div>

          {/* Vista Previa Button */}
          <button
            type="button"
            onClick={() => handleOpenPreview(docType)}
            disabled={loadingPreview}
            className="px-4 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-900 font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-sm transition-colors"
            title="Ver exactamente cómo queda el PDF antes de descargarlo"
          >
            <Eye className="w-4 h-4 text-amber-600" />
            <span>{loadingPreview ? 'Cargando vista...' : 'Vista Previa'}</span>
          </button>

          {/* PDF Button */}
          <button
            onClick={() => handleGeneratePDF(docType)}
            disabled={exportingPDF}
            className="px-4 py-2 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-sm transition-transform active:scale-95"
          >
            <Download className="w-4 h-4 stroke-[2.5]" />
            <span>
              {exportingPDF
                ? 'Generando...'
                : `Descargar ${docType === 'FACTURA' ? 'Factura' : docType === 'RECIBO' ? 'Recibo' : 'Presupuesto'}`}
            </span>
          </button>

          {/* Print Button */}
          <button
            onClick={() => window.print()}
            className="px-3 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-xl text-xs font-semibold text-neutral-700 flex items-center space-x-1"
            title="Imprimir o guardar PDF desde navegador"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Imprimir</span>
          </button>

          {/* WhatsApp / Share Button */}
          <button
            onClick={handleWhatsAppShare}
            disabled={exportingPDF}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-sm transition-colors"
            title="Compartir PDF por WhatsApp"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>

          {/* Shopping list button */}
          <button
            onClick={() => setShowShoppingList(!showShoppingList)}
            className="px-3 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-xl text-xs font-semibold text-neutral-700 flex items-center space-x-1"
            title="Ver lista de compra de materiales"
          >
            <ShoppingCart className="w-3.5 h-3.5 text-amber-600" />
            <span className="hidden sm:inline">Lista de Compras</span>
          </button>

          {/* Duplicate button */}
          <button
            onClick={handleDuplicate}
            className="p-2 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-xl text-neutral-700 transition-colors"
            title="Duplicar este presupuesto"
          >
            <Copy className="w-4 h-4" />
          </button>

          {/* Delete button */}
          <button
            onClick={handleDelete}
            className="p-2 bg-white hover:bg-red-50 border border-neutral-300 text-red-600 rounded-xl transition-colors"
            title="Eliminar presupuesto"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Renglón 3: Nombre del trabajo a realizar */}
        <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight pt-1">
          {presupuesto.title}
        </h1>
      </div>

      {/* Share notification toast */}
      {shareToast && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center space-x-2 print:hidden">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{shareToast}</span>
        </div>
      )}

      {/* Shopping List Modal / Slide-down */}
      {showShoppingList && (
        <div className="bg-amber-50 rounded-2xl border-2 border-amber-300 p-5 space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-amber-950 flex items-center space-x-2">
              <ShoppingCart className="w-4 h-4 text-amber-700" />
              <span>Lista de Compras de Materiales para Distribuidora / Corralón</span>
            </h3>
            <button
              onClick={() => setShowShoppingList(false)}
              className="text-xs text-amber-800 underline font-semibold"
            >
              Cerrar
            </button>
          </div>
          <p className="text-xs text-amber-800">
            Copia esta lista o llevala para comprar los insumos exactos para esta obra:
          </p>
          <div className="bg-white rounded-xl p-4 border border-amber-200 divide-y divide-neutral-100 font-mono text-xs text-neutral-800">
            {presupuesto.materials.map((m: any, i: number) => (
              <div key={i} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-bold text-neutral-900">{m.name}</span>
                  {m.notes && <span className="text-neutral-500 text-[11px] block">{m.notes}</span>}
                </div>
                <div className="font-bold text-amber-900 bg-amber-100 px-2.5 py-1 rounded">
                  {m.quantity} {m.unit}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Budget Card (clean, without watermark) */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-6">
          {/* Letterhead Banner with Official Logo (visible on screen and print) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0f1014] text-white p-4 sm:p-5 rounded-xl border-b-4 border-[#eab308]">
            <div className="flex items-center space-x-3">
              <img
                src={companySettings?.logoUrl || '/electro-group-logo.png'}
                alt={companySettings?.companyName || 'ELECTRO GROUP'}
                className="w-14 h-14 object-contain rounded-lg"
              />
              <div>
                <div className="font-black text-lg">{companySettings?.companyName || 'ELECTRO GROUP'}</div>
                <div className="text-[11px] text-neutral-300">
                  {companySettings?.ownerName || 'Pedro Espinosa Molina'} · CUIT: {companySettings?.cuitDni || '20-30405060-7'} · Tel: {companySettings?.phone || '3512477860'}
                </div>
                <div className="text-[11px] text-neutral-300">
                  Email: {companySettings?.email || 'contacto@electrogroup.com.ar'} · {companySettings?.address || 'Córdoba, Argentina'}
                </div>
                {(presupuesto.user?.role === 'EMPLEADO' ||
                  (Boolean(presupuesto.issuerName || presupuesto.issuerPhone) &&
                    presupuesto.user?.role !== 'SUPERADMIN' &&
                    Boolean(presupuesto.userId))) && (
                  <div className="text-xs text-[#eab308] font-bold mt-0.5">
                    Realizado por: {presupuesto.user?.name || presupuesto.issuerName}
                    {(presupuesto.user?.phone || presupuesto.issuerPhone) &&
                      ` · Cel: ${presupuesto.user?.phone || presupuesto.issuerPhone}`}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="font-black text-[#eab308]">{docType}</div>
              <div className="text-xs text-neutral-300">{formatDate(presupuesto.date || presupuesto.createdAt)}</div>
            </div>
          </div>

          {/* DATOS DEL CLIENTE: Big Work Title + Vertical Client Details */}
          <div className="p-5 bg-neutral-50 rounded-xl border border-neutral-200 space-y-3">
            <h2 className="text-xl font-black text-neutral-900 tracking-tight">
              {presupuesto.title}
            </h2>
            <div className="space-y-1 text-xs text-neutral-700">
              <div>
                <span className="font-bold text-neutral-900">Apellido y Nombre:</span>{' '}
                {presupuesto.client?.name || presupuesto.clientName || '—'}
              </div>
              <div>
                <span className="font-bold text-neutral-900">Dirección de la Obra:</span>{' '}
                {[presupuesto.client?.address, presupuesto.client?.city].filter(Boolean).join(', ') ||
                  (presupuesto.obra && presupuesto.obra !== 'Sin obra' ? presupuesto.obra : '—')}
              </div>
              <div>
                <span className="font-bold text-neutral-900">Cel:</span>{' '}
                {presupuesto.client?.phone || '—'}
              </div>
              <div>
                <span className="font-bold text-neutral-900">Email:</span>{' '}
                {presupuesto.client?.email || '—'}
              </div>
            </div>
          </div>

        {/* Section 1: Materials */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm text-neutral-900 uppercase tracking-wider flex items-center space-x-2">
            <Package className="w-4 h-4 text-amber-600" />
            <span>Materiales e Insumos Eléctricos</span>
          </h3>

          <div className="overflow-x-auto border border-neutral-200 rounded-xl">
            <table className="w-full text-left text-xs text-neutral-800">
              <thead className="bg-[#0f1014] text-white font-bold text-xs">
                <tr>
                  <th className="py-2.5 px-3">Materiales</th>
                  <th className="py-2.5 px-3">Cant.</th>
                  <th className="py-2.5 px-3 text-right">Precio Unit.</th>
                  <th className="py-2.5 px-3 text-right font-black">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {presupuesto.materials.map((m: any, i: number) => (
                  <tr key={i} className="hover:bg-neutral-50">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-neutral-900">{m.name}</div>
                      {m.notes && <div className="text-[11px] text-neutral-500">{m.notes}</div>}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {m.quantity} {m.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                      {formatPDFMoney(m.unitPriceARS)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-neutral-900 whitespace-nowrap">
                      {formatPDFMoney(m.subtotalARS)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 2: Labor */}
        {presupuesto.labors && presupuesto.labors.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-neutral-100">
            <div className="overflow-x-auto border border-neutral-200 rounded-xl">
              <table className="w-full text-left text-xs text-neutral-800">
                <thead className="bg-[#0f1014] text-white font-bold text-xs">
                  <tr>
                    <th className="py-2.5 px-3">Mano de Obra</th>
                    <th className="py-2.5 px-3">Cant.</th>
                    <th className="py-2.5 px-3 text-right">Precio Unit.</th>
                    <th className="py-2.5 px-3 text-right font-black">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {presupuesto.labors.map((l: any, i: number) => (
                    <tr key={i} className="hover:bg-neutral-50">
                      <td className="py-2.5 px-3 font-semibold text-neutral-900">
                        {l.description}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {l.quantity} {l.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                        {formatPDFMoney(l.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-neutral-900 whitespace-nowrap">
                        {formatPDFMoney(l.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Section 3: Summary Totals (No Subtotals, No USD, clean $ display) */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pt-2">
          <div className="text-xs text-neutral-600 space-y-1">
            {docType === 'PRESUPUESTO' && (
              <>
                <div className="font-bold text-neutral-900">Condiciones:</div>
                <p className="max-w-md text-neutral-500">
                  {presupuesto.terms || 'Presupuesto válido por 15 días corridos.'}
                </p>
              </>
            )}
          </div>

          {(() => {
            const impPct = presupuesto.imprevistosPercent || 0;
            const discPct = presupuesto.discountPercent || 0;
            const taxPct = presupuesto.taxPercent || 0;
            const bd = calculateBudgetBreakdown(
              presupuesto.subtotalMaterials || 0,
              presupuesto.subtotalLabor || 0,
              impPct,
              discPct,
              taxPct
            );
            return (
              <div className="bg-[#f3f5f7] rounded-xl p-5 min-w-[270px] self-end sm:self-auto space-y-2">
                <div className="flex justify-between text-xs text-neutral-700">
                  <span>Subtotal</span>
                  <span className="font-medium">{formatPDFMoney(bd.subtotal, true)}</span>
                </div>
                {impPct > 0 && (
                  <div className="flex justify-between text-xs text-neutral-700">
                    <span>Imprevistos ({impPct}%)</span>
                    <span>{formatPDFMoney(bd.imprevistosAmount, true)}</span>
                  </div>
                )}
                {discPct > 0 && (
                  <div className="flex justify-between text-xs text-neutral-700">
                    <span>Descuento ({discPct}%)</span>
                    <span>{formatPDFMoney(-bd.discountAmount, true)}</span>
                  </div>
                )}
                {taxPct > 0 && (
                  <div className="flex justify-between text-xs text-neutral-700">
                    <span>IVA ({taxPct}%)</span>
                    <span>{formatPDFMoney(bd.taxAmount, true)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-6 pt-2 border-t border-neutral-200/80">
                  <span className="text-sm font-black text-neutral-950">
                    {docType === 'RECIBO' ? 'TOTAL ABONADO ARS' : 'TOTAL ARS'}
                  </span>
                  <span className="text-2xl font-black text-neutral-950">
                    {formatPDFMoney(presupuesto.total, true)}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
        </div>
      </div>

      {/* PDF Exact Preview Modal */}
      {previewPdf && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col border border-neutral-300 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-[#0f1014] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#eab308]">
              <div className="flex items-center space-x-2.5 min-w-0">
                <Eye className="w-4 h-4 text-[#eab308] shrink-0" />
                <span className="text-xs sm:text-sm font-black truncate">
                  Vista Previa: {previewPdf.fileName}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg bg-neutral-800 p-0.5 border border-neutral-700">
                  {(['PRESUPUESTO', 'FACTURA', 'RECIBO'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setDocType(t);
                        handleOpenPreview(t);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        previewPdf.type === t
                          ? 'bg-[#eab308] text-neutral-950'
                          : 'text-neutral-300 hover:text-white'
                      }`}
                    >
                      {t === 'PRESUPUESTO' ? 'Presupuesto' : t === 'FACTURA' ? 'Factura' : 'Recibo'}
                    </button>
                  ))}
                </div>

                <a
                  href={previewPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white font-bold rounded-lg text-xs flex items-center space-x-1 border border-neutral-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Abrir en pestaña</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleGeneratePDF(previewPdf.type)}
                  disabled={exportingPDF}
                  className="px-3.5 py-1.5 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-black rounded-lg text-xs flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Descargar</span>
                </button>

                <button
                  type="button"
                  onClick={handleClosePreview}
                  aria-label="Cerrar vista previa"
                  className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal PDF Body */}
            <div className="bg-neutral-200 p-2 sm:p-4">
              {loadingPreview ? (
                <div className="h-[72vh] flex items-center justify-center text-sm font-semibold text-neutral-600">
                  Generando vista previa del PDF...
                </div>
              ) : (
                <>
                  <iframe
                    src={previewPdf.url}
                    title="Vista previa PDF"
                    className="hidden sm:block w-full h-[76vh] rounded-xl border border-neutral-300 bg-white shadow-inner"
                  />
                  <div className="sm:hidden bg-white rounded-xl p-6 text-center space-y-4 border border-neutral-300">
                    <p className="text-xs text-neutral-600 font-medium">
                      El documento PDF exacto está listo para visualizarse o descargarse:
                    </p>
                    <div className="flex flex-col gap-2.5">
                      <a
                        href={previewPdf.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 bg-neutral-900 text-white font-bold rounded-xl text-xs flex items-center justify-center space-x-1.5"
                      >
                        <ExternalLink className="w-4 h-4 text-[#eab308]" />
                        <span>Abrir PDF en pantalla completa</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleGeneratePDF(previewPdf.type)}
                        className="w-full py-2.5 bg-[#eab308] text-neutral-950 font-black rounded-xl text-xs flex items-center justify-center space-x-1.5"
                      >
                        <Download className="w-4 h-4" />
                        <span>Descargar {previewPdf.fileName}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

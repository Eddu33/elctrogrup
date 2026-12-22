'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Users,
  Settings,
  Package,
  FileSpreadsheet,
  Plus,
  UserCheck,
  Phone,
} from 'lucide-react';
import { getLocalPresupuestos } from '@/lib/localStore';

export default function HomePage() {
  const [presupuestos, setPresupuestos] = useState<any[]>([]);
  const [stats, setStats] = useState({
    borradores: 0,
    enviados: 0,
    aprobados: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [servicesTitle, setServicesTitle] = useState('Servicios 2026');
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    name: string;
    phone: string;
    role: 'SUPERADMIN' | 'EMPLEADO';
  } | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setCurrentUser(data?.user || null))
      .catch(() => {});
    fetchPresupuestos();
    fetch('/api/configuracion')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg?.servicesTitle) setServicesTitle(cfg.servicesTitle);
      })
      .catch(() => {});
  }, []);

  const fetchPresupuestos = async () => {
    let serverList: any[] = [];
    try {
      const res = await fetch('/api/presupuestos');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) serverList = data;
      }
    } catch (err) {
      console.error(err);
    }

    const localList = getLocalPresupuestos();
    const mergedMap = new Map<string, any>();
    for (const item of [...localList, ...serverList]) {
      mergedMap.set(item.id, item);
    }
    const combined = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime()
    );

    setPresupuestos(combined);
    const borradores = combined.filter((p: any) => (p.status || 'Borrador') === 'Borrador').length;
    const enviados = combined.filter((p: any) => p.status === 'Enviado').length;
    const aprobados = combined.filter((p: any) => p.status === 'Aprobado').length;
    setStats({
      borradores,
      enviados,
      aprobados,
      total: combined.length,
    });
    setLoading(false);
  };

  const isSuperAdmin = currentUser?.role === 'SUPERADMIN';
  const isEmployee = currentUser?.role === 'EMPLEADO';

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-4">
        <div className="space-y-2">
          {isEmployee && currentUser && (
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold mb-1">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Sección de {currentUser.name}</span>
              <span>·</span>
              <Phone className="w-3 h-3" />
              <span>{currentUser.phone}</span>
            </div>
          )}
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-neutral-900 leading-[1.1]">
            {isEmployee ? (
              <>
                Cargá tus presupuestos.
                <br />
                <span className="text-[#eab308]">Fácil y rápido.</span>
              </>
            ) : (
              <>
                Presupuestá rápido.
                <br />
                <span className="text-[#eab308]">Cobrá mejor.</span>
              </>
            )}
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 max-w-xl">
            {isEmployee
              ? 'Tus presupuestos salen con tu nombre y número de celular en el encabezado y se guardan en tu propia sección.'
              : 'Armá tu presupuesto en minutos con los precios de referencia y enviá un PDF profesional a tus clientes.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Link
            href="/presupuestos/nuevo"
            className="px-6 py-3 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-bold rounded-lg shadow-sm flex items-center justify-center space-x-2 transition-transform active:scale-95 text-sm"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{isEmployee ? 'Cargar nuevo presupuesto' : 'Nuevo presupuesto'}</span>
          </Link>
          <Link
            href="/presupuestos"
            className="px-5 py-3 bg-white hover:bg-neutral-50 text-neutral-800 font-bold border border-neutral-300 rounded-lg shadow-sm flex items-center justify-center space-x-1.5 transition-colors text-xs uppercase tracking-wider"
          >
            <span>{isEmployee ? 'MIS PRESUPUESTOS' : 'VER TODOS'}</span>
          </Link>
        </div>
      </div>

      {/* Resumen Bar matching Screenshot 3 */}
      <div className="bg-white rounded-xl p-4 border border-neutral-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3 text-xs sm:text-sm font-semibold text-neutral-700">
          <span className="text-neutral-900 font-bold">Resumen</span>
          <div className="w-12 h-1.5 bg-neutral-300 rounded-full overflow-hidden">
            <div
              className="h-full bg-neutral-700 rounded-full"
              style={{
                width: stats.total > 0 ? `${(stats.aprobados / stats.total) * 100}%` : '40%',
              }}
            ></div>
          </div>
          <span className="text-neutral-600 font-medium">
            {stats.borradores} borradores &nbsp;·&nbsp; {stats.enviados} enviados &nbsp;·&nbsp; {stats.aprobados} aprobados
          </span>
        </div>

        <Link
          href="/presupuestos"
          className="text-xs text-neutral-600 hover:text-neutral-900 font-semibold flex items-center space-x-1"
        >
          <span>Ver detalle</span>
          <span className="text-sm leading-none">↓</span>
        </Link>
      </div>

      {/* Feature Action Cards */}
      {isEmployee ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/presupuestos/nuevo"
            className="group bg-white rounded-xl p-5 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2.5 rounded-lg bg-amber-100 text-amber-800">
              <Plus className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">Cargar Nuevo Presupuesto</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">
                Armá un presupuesto nuevo con tu nombre y celular
              </p>
            </div>
          </Link>

          <Link
            href="/presupuestos"
            className="group bg-white rounded-xl p-5 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2.5 rounded-lg bg-neutral-100 text-neutral-700 group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">Mis Presupuestos</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">
                Ver, descargar PDF o modificar tus presupuestos guardados
              </p>
            </div>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Usuarios / Empleados */}
          {isSuperAdmin && (
            <Link
              href="/usuarios"
              className="group bg-white rounded-xl p-4 border border-amber-300/80 hover:border-amber-500 hover:shadow-md transition-all flex items-start space-x-3"
            >
              <div className="p-2 rounded-lg bg-amber-100 text-amber-800">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-neutral-900">Usuarios y Empleados</h3>
                  <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">Sumar usuarios y ver sección por empleado</p>
              </div>
            </Link>
          )}

          {/* Mi catálogo */}
          <Link
            href="/materiales"
            className="group bg-white rounded-xl p-4 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2 rounded-lg bg-neutral-100 text-neutral-700 group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors">
              <Package className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">Materiales</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">Catálogo y precios en USD</p>
            </div>
          </Link>

          {/* Servicios 2026 (Excel Clon) */}
          <Link
            href="/servicios"
            className="group bg-white rounded-xl p-4 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2 rounded-lg bg-amber-50 text-amber-700 group-hover:bg-amber-100 transition-colors">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">{servicesTitle}</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">Planilla Excel editable</p>
            </div>
          </Link>

          {/* Presupuestos */}
          <Link
            href="/presupuestos"
            className="group bg-white rounded-xl p-4 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2 rounded-lg bg-neutral-100 text-neutral-700 group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">Presupuestos Hechos</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">Ver, modificar y filtrar por estado o usuario</p>
            </div>
          </Link>

          {/* Clientes */}
          <Link
            href="/clientes"
            className="group bg-white rounded-xl p-4 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2 rounded-lg bg-neutral-100 text-neutral-700 group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors">
              <Users className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">Clientes</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">Tu agenda de contactos</p>
            </div>
          </Link>

          {/* Mi marca */}
          <Link
            href="/configuracion"
            className="group bg-white rounded-xl p-4 border border-neutral-200 hover:border-amber-400 hover:shadow-md transition-all flex items-start space-x-3"
          >
            <div className="p-2 rounded-lg bg-neutral-100 text-neutral-700 group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors">
              <Settings className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-neutral-900">Mi marca</h3>
                <span className="text-neutral-400 group-hover:text-neutral-800 transition-colors">↗</span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">Tus datos y estilo del PDF</p>
            </div>
          </Link>
        </div>
      )}

      {/* Últimos Presupuestos matching Screenshot 3 */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-neutral-900">Últimos presupuestos</h2>
          <Link
            href="/presupuestos"
            className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 flex items-center space-x-1"
          >
            <span>Ver todos</span>
            <span>→</span>
          </Link>
        </div>

        <div className="divide-y divide-neutral-100">
          {loading ? (
            <div className="p-8 text-center text-sm text-neutral-500">Cargando presupuestos...</div>
          ) : presupuestos.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">
              No hay presupuestos creados aún. Hacé click en "+ Nuevo presupuesto" para empezar.
            </div>
          ) : (
            presupuestos.slice(0, 5).map((p) => (
              <Link
                key={p.id}
                href={`/presupuestos/${p.id}`}
                className="p-5 hover:bg-neutral-50/80 flex items-center justify-between transition-colors group block"
              >
                <div>
                  <h4 className="font-bold text-sm text-neutral-900 group-hover:text-amber-600 transition-colors">
                    {p.title}
                  </h4>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {p.client?.name || p.clientName || 'Cliente particular'}
                    {p.user?.role === 'EMPLEADO' && (
                      <span className="ml-2 text-amber-700 font-semibold">
                        · Por: {p.user?.name || p.issuerName} ({p.user?.phone || p.issuerPhone})
                      </span>
                    )}
                  </p>
                </div>

                <div className="text-right flex flex-col items-end">
                  <span className="font-bold text-sm text-neutral-900">
                    ARS {p.total.toLocaleString('es-AR')}
                  </span>
                  <span
                    className={`mt-1 text-[11px] font-semibold px-2 py-0.5 rounded ${
                      p.status === 'Aprobado'
                        ? 'bg-emerald-100 text-emerald-800'
                        : p.status === 'Enviado'
                        ? 'bg-blue-100 text-blue-800'
                        : p.status === 'Rechazado'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {p.status === 'Borrador' ? 'Borradores' : p.status}
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

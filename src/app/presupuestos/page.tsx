'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Plus,
  RefreshCw,
  Search,
  User,
  Trash2,
  Edit2,
  UserCheck,
  Phone,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import {
  getLocalPresupuestos,
  duplicateLocalPresupuesto,
  deleteLocalPresupuesto,
} from '@/lib/localStore';

const STATUS_TABS = ['Todos', 'Borrador', 'Enviado', 'Aprobado', 'Rechazado'] as const;

export default function PresupuestosPage() {
  const [presupuestos, setPresupuestos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('Todos');
  const [selectedUserSection, setSelectedUserSection] = useState<string>('Todos');
  const [usersList, setUsersList] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    fetchAuthAndUsers();
    fetchPresupuestos();
  }, []);

  const fetchAuthAndUsers = async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUser(meData.user || null);
        if (meData.user?.role === 'SUPERADMIN') {
          const uRes = await fetch('/api/usuarios');
          if (uRes.ok) {
            const uData = await uRes.json();
            setUsersList(uData.users || []);
          }
        }
      }
    } catch {
      // ignore
    }
  };

  const fetchPresupuestos = async () => {
    setLoading(true);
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
    setLoading(false);
  };

  const handleDuplicate = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (id.startsWith('local-')) {
        duplicateLocalPresupuesto(id);
        await fetchPresupuestos();
        return;
      }
      const res = await fetch(`/api/presupuestos/${id}/duplicar`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchPresupuestos();
      }
    } catch (err) {
      console.error('Error duplicating:', err);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('¿Estás seguro de que deseas eliminar este presupuesto?')) return;
    try {
      if (id.startsWith('local-')) {
        deleteLocalPresupuesto(id);
        setPresupuestos((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      const res = await fetch(`/api/presupuestos/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setPresupuestos((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error('Error deleting:', err);
    }
  };

  // Filtered list by Search + Status + User Section
  const filtered = presupuestos.filter((p) => {
    const matchesSearch =
      (p.title && p.title.toLowerCase().includes(search.toLowerCase())) ||
      (p.client?.name && p.client.name.toLowerCase().includes(search.toLowerCase())) ||
      (p.clientName && p.clientName.toLowerCase().includes(search.toLowerCase())) ||
      (p.issuerName && p.issuerName.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus =
      selectedStatus === 'Todos' || (p.status || 'Borrador') === selectedStatus;

    let matchesSection = true;
    if (selectedUserSection !== 'Todos') {
      if (selectedUserSection === 'superadmin') {
        matchesSection = !p.userId || p.user?.role === 'SUPERADMIN';
      } else {
        matchesSection = p.userId === selectedUserSection;
      }
    }

    return matchesSearch && matchesStatus && matchesSection;
  });

  const isSuperAdmin = currentUser?.role === 'SUPERADMIN';
  const isEmployee = currentUser?.role === 'EMPLEADO';

  const statusCounts: Record<string, number> = {
    Todos: presupuestos.length,
    Borrador: presupuestos.filter((p) => (p.status || 'Borrador') === 'Borrador').length,
    Enviado: presupuestos.filter((p) => p.status === 'Enviado').length,
    Aprobado: presupuestos.filter((p) => p.status === 'Aprobado').length,
    Rechazado: presupuestos.filter((p) => p.status === 'Rechazado').length,
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-md bg-[#fef08a] flex items-center justify-center text-amber-800">
              <FileText className="w-5 h-5 text-amber-700" />
            </div>
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">
              {isEmployee && currentUser
                ? `Mis Presupuestos — ${currentUser.name}`
                : 'Presupuestos Hechos'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            {isEmployee && currentUser
              ? `Sección personal de ${currentUser.name} (Cel: ${currentUser.phone}). Tus presupuestos muestran solo tu nombre y celular.`
              : 'Todos tus presupuestos guardados en la página, organizados por estado y por sección de usuario.'}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center space-x-3">
          <button
            onClick={() => fetchPresupuestos()}
            className="px-4 py-2 bg-white hover:bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-semibold text-neutral-700 flex items-center space-x-2 shadow-sm transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-neutral-500" />
            <span>Actualizar</span>
          </button>
          <Link
            href="/presupuestos/nuevo"
            className="px-5 py-2 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-bold rounded-lg text-xs flex items-center space-x-1.5 shadow-sm transition-transform active:scale-95"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Nuevo Presupuesto</span>
          </Link>
        </div>
      </div>

      {/* Status Filter Tabs (Borrador / Enviado / Aprobado / Rechazado) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {STATUS_TABS.map((tab) => {
          const isSelected = selectedStatus === tab;
          const count = statusCounts[tab] || 0;
          const badgeStyle =
            tab === 'Aprobado'
              ? isSelected
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
              : tab === 'Enviado'
              ? isSelected
                ? 'bg-blue-600 text-white border-blue-700'
                : 'bg-white text-blue-800 border-blue-200 hover:bg-blue-50'
              : tab === 'Rechazado'
              ? isSelected
                ? 'bg-red-600 text-white border-red-700'
                : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
              : tab === 'Borrador'
              ? isSelected
                ? 'bg-neutral-800 text-white border-neutral-900'
                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
              : isSelected
              ? 'bg-[#eab308] text-neutral-950 border-amber-500'
              : 'bg-white text-neutral-800 border-neutral-200 hover:bg-amber-50';

          return (
            <button
              key={tab}
              onClick={() => setSelectedStatus(tab)}
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between shadow-xs transition-all ${badgeStyle}`}
            >
              <span>{tab === 'Todos' ? 'Todos' : tab}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  isSelected ? 'bg-black/15 text-current' : 'bg-neutral-100 text-neutral-700'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Container */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-sm p-6 space-y-6">
        {/* Search Input */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título o cliente..."
            className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 placeholder-neutral-400"
          />
        </div>

        {/* Secciones por Usuario (Super Usuario view) */}
        {isSuperAdmin && usersList.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              Sección por Usuario / Empleado
            </div>
            <div className="flex items-center space-x-2 overflow-x-auto pb-1">
              <button
                onClick={() => setSelectedUserSection('Todos')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedUserSection === 'Todos'
                    ? 'bg-neutral-900 text-[#eab308]'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80'
                }`}
              >
                Todos ({presupuestos.length})
              </button>
              <button
                onClick={() => setSelectedUserSection('superadmin')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedUserSection === 'superadmin'
                    ? 'bg-[#fef08a] text-neutral-900 border border-amber-300/80'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80'
                }`}
              >
                Super Usuario (
                {presupuestos.filter((p) => !p.userId || p.user?.role === 'SUPERADMIN').length}
                )
              </button>
              {usersList
                .filter((u) => u.role === 'EMPLEADO')
                .map((u) => {
                  const empCount = presupuestos.filter((p) => p.userId === u.id).length;
                  return (
                    <button
                      key={u.id}
                      onClick={() => setSelectedUserSection(u.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center space-x-1.5 ${
                        selectedUserSection === u.id
                          ? 'bg-[#fef08a] text-neutral-900 border border-amber-300/80 shadow-xs'
                          : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                      <span>{u.name}</span>
                      <span className="text-[10px] opacity-75">· {empCount}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Budgets Grid */}
        {loading ? (
          <div className="p-12 text-center text-sm text-neutral-500">Cargando presupuestos...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-neutral-500 bg-neutral-50 rounded-xl border border-dashed border-neutral-300">
            No hay presupuestos en estado &quot;{selectedStatus}&quot;.
            <div className="mt-3">
              <Link
                href="/presupuestos/nuevo"
                className="inline-flex items-center px-4 py-2 text-xs font-bold bg-[#eab308] text-black rounded-lg"
              >
                Crear nuevo presupuesto
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-neutral-200 p-4 hover:border-neutral-300 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                {/* Card Top: Title & Date */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-neutral-900 line-clamp-1" title={p.title}>
                      {p.title}
                    </h3>
                    <span className="text-[11px] text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded font-medium whitespace-nowrap">
                      {formatDate(p.date || p.createdAt)}
                    </span>
                  </div>

                  {/* Client info */}
                  <div className="flex items-center space-x-1.5 text-xs text-neutral-500 mt-2">
                    <User className="w-3.5 h-3.5 text-neutral-400" />
                    <span className="font-medium">
                      {p.client?.name || p.clientName || 'Sin cliente asignado'}
                    </span>
                  </div>

                  {/* Employee / Issuer info */}
                  {(p.user?.role === 'EMPLEADO' || (p.issuerName && p.user?.role !== 'SUPERADMIN' && p.userId)) && (
                    <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/70 rounded-md px-2 py-1 mt-2 w-fit">
                      <Phone className="w-3 h-3" />
                      <span>
                        {p.user?.name || p.issuerName} · {p.user?.phone || p.issuerPhone}
                      </span>
                    </div>
                  )}

                  {/* Amount & Status Badge */}
                  <div className="flex items-center justify-between mt-3 pt-2">
                    <span className="text-base font-extrabold text-neutral-900">
                      $ {Math.round(p.total || 0).toLocaleString('es-AR')}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded ${
                        p.status === 'Aprobado'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'Enviado'
                          ? 'bg-blue-100 text-blue-800'
                          : p.status === 'Rechazado'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                </div>

                {/* Card Bottom: Abrir, Modificar, Duplicar, Delete */}
                <div className="flex items-center justify-between pt-3 border-t border-neutral-100 text-xs">
                  <div className="flex items-center space-x-1.5">
                    <Link
                      href={`/presupuestos/${p.id}`}
                      className="px-3 py-1.5 bg-[#fef9c3] hover:bg-[#fef08a] text-neutral-900 font-bold rounded-md transition-colors"
                    >
                      Abrir
                    </Link>
                    <Link
                      href={`/presupuestos/${p.id}/editar`}
                      className="px-2.5 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold rounded-md flex items-center space-x-1 transition-colors"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Modificar</span>
                    </Link>
                    <button
                      onClick={(e) => handleDuplicate(p.id, e)}
                      className="px-2 py-1.5 text-neutral-600 hover:text-neutral-900 font-semibold rounded transition-colors"
                    >
                      Duplicar
                    </button>
                  </div>

                  <button
                    onClick={(e) => handleDelete(p.id, e)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 rounded transition-colors"
                    title="Eliminar presupuesto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

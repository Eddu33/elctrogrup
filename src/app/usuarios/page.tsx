'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  ShieldCheck,
  UserCheck,
  Phone,
  Trash2,
  Edit2,
  FileText,
  Check,
  X,
  FolderOpen,
  Power,
  Eye,
  EyeOff,
} from 'lucide-react';
import { formatARS, formatDate } from '@/lib/utils';

interface UserRecord {
  id: string;
  username: string;
  name: string;
  phone: string;
  role: 'SUPERADMIN' | 'EMPLEADO';
  active: boolean;
  createdAt: string;
  _count?: { presupuestos: number };
}

export default function UsuariosPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [sectionBudgets, setSectionBudgets] = useState<any[]>([]);
  const [orphanCount, setOrphanCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingBudgets, setLoadingBudgets] = useState(false);

  // Create / Edit User form
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formRole, setFormRole] = useState<'EMPLEADO' | 'SUPERADMIN'>('EMPLEADO');
  const [formError, setFormError] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedUserId) {
      fetchBudgetsForSection(selectedUserId);
    }
  }, [selectedUserId]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [meRes, usersRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/usuarios'),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUser(meData.user || null);
      }
      if (usersRes.ok) {
        const data = await usersRes.json();
        const list: UserRecord[] = data.users || [];
        setUsers(list);
        setOrphanCount(data.orphanCount || 0);
        if (list.length > 0 && !selectedUserId) {
          // Select first employee if exists, else first user
          const firstEmp = list.find((u) => u.role === 'EMPLEADO');
          setSelectedUserId(firstEmp ? firstEmp.id : list[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBudgetsForSection = async (userId: string) => {
    setLoadingBudgets(true);
    try {
      const targetUser = users.find((u) => u.id === userId);
      const query =
        targetUser?.role === 'SUPERADMIN' ? 'superadmin' : userId;
      const res = await fetch(`/api/presupuestos?userId=${encodeURIComponent(query)}`);
      if (res.ok) {
        setSectionBudgets(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBudgets(false);
    }
  };

  const openCreateForm = () => {
    setEditingUserId(null);
    setFormName('');
    setFormPhone('');
    setFormUsername('');
    setFormPassword('');
    setShowFormPassword(false);
    setFormRole('EMPLEADO');
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (u: UserRecord) => {
    setEditingUserId(u.id);
    setFormName(u.name);
    setFormPhone(u.phone);
    setFormUsername(u.username);
    setFormPassword('');
    setShowFormPassword(false);
    setFormRole(u.role);
    setFormError('');
    setShowForm(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSavingForm(true);
    try {
      if (editingUserId) {
        const res = await fetch(`/api/usuarios/${editingUserId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formName,
            phone: formPhone,
            username: formUsername,
            ...(formPassword ? { password: formPassword } : {}),
            role: formRole,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || 'No se pudo actualizar el usuario');
          setSavingForm(false);
          return;
        }
      } else {
        const res = await fetch('/api/usuarios', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formName,
            phone: formPhone,
            username: formUsername,
            password: formPassword,
            role: formRole,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || 'No se pudo crear el usuario');
          setSavingForm(false);
          return;
        }
        setSelectedUserId(data.id);
      }

      setShowForm(false);
      await loadInitialData();
      if (selectedUserId) {
        await fetchBudgetsForSection(selectedUserId);
      }
    } catch {
      setFormError('Error de conexión');
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleActive = async (u: UserRecord) => {
    try {
      const res = await fetch(`/api/usuarios/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !u.active }),
      });
      if (res.ok) {
        await loadInitialData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (u: UserRecord) => {
    if (
      !confirm(
        `¿Eliminar al usuario "${u.name}"? Los presupuestos ya guardados conservarán su nombre y celular como respaldo.`
      )
    )
      return;

    try {
      const res = await fetch(`/api/usuarios/${u.id}`, { method: 'DELETE' });
      if (res.ok) {
        const remaining = users.filter((item) => item.id !== u.id);
        setUsers(remaining);
        if (selectedUserId === u.id && remaining.length > 0) {
          setSelectedUserId(remaining[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const selectedUser = users.find((u) => u.id === selectedUserId) || null;

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#fef08a] flex items-center justify-center text-amber-800">
              <Users className="w-5 h-5 text-amber-700" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight">
              Usuarios, Empleados y Secciones
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-neutral-600 mt-1">
            Administrá el Super Usuario y sumá empleados. Cada empleado tiene su propia sección y en sus presupuestos sale solo su <strong>Nombre</strong> y <strong>Celular</strong>.
          </p>
        </div>

        <button
          onClick={openCreateForm}
          className="px-5 py-2.5 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-black rounded-xl text-xs sm:text-sm flex items-center justify-center space-x-1.5 shadow-sm transition-transform active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Sumar Nuevo Usuario</span>
        </button>
      </div>

      {/* Create / Edit Modal Form */}
      {showForm && (
        <form
          onSubmit={handleSaveUser}
          className="bg-white rounded-2xl border-2 border-[#eab308] shadow-lg p-6 space-y-4 animate-in fade-in"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <h3 className="font-black text-base text-neutral-900">
              {editingUserId ? 'Editar Usuario / Empleado' : 'Nuevo Usuario / Empleado'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3 py-2 rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Nombre y Apellido * (sale en presupuesto)
              </label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ej: Juan Pérez"
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Número de Celular * (sale en presupuesto)
              </label>
              <input
                type="text"
                required
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="Ej: 3511234567"
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Tipo de Cuenta / Permiso
              </label>
              <select
                value={formRole}
                onChange={(e) =>
                  setFormRole(
                    e.target.value === 'SUPERADMIN' ? 'SUPERADMIN' : 'EMPLEADO'
                  )
                }
                disabled={editingUserId === currentUser?.id}
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl text-sm font-bold bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              >
                <option value="EMPLEADO">Empleado (solo carga sus presupuestos)</option>
                <option value="SUPERADMIN">Super Usuario (control total)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Usuario de ingreso *
              </label>
              <input
                type="text"
                required
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                placeholder="Ej: juanperez"
                className="w-full px-3 py-2 border border-neutral-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                {editingUserId ? 'Nueva Contraseña (opcional)' : 'Contraseña *'}
              </label>
              <div className="relative">
                <input
                  type={showFormPassword ? 'text' : 'password'}
                  required={!editingUserId}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={editingUserId ? 'Dejar vacío para no cambiar' : '••••••••'}
                  className="w-full pl-3 pr-10 py-2 border border-neutral-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowFormPassword((prev) => !prev)}
                  aria-label={showFormPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  title={showFormPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                >
                  {showFormPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 border border-neutral-300 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="px-5 py-2 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-black rounded-xl text-xs flex items-center space-x-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{savingForm ? 'Guardando...' : 'Guardar Usuario'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Registered Users Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Cargando usuarios y secciones...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((u) => {
            const isSelected = selectedUserId === u.id;
            const totalCount =
              (u._count?.presupuestos || 0) +
              (u.role === 'SUPERADMIN' ? orphanCount : 0);

            return (
              <div
                key={u.id}
                onClick={() => setSelectedUserId(u.id)}
                className={`cursor-pointer rounded-2xl border p-4 transition-all bg-white shadow-sm ${
                  isSelected
                    ? 'border-[#eab308] ring-2 ring-[#eab308]/30'
                    : 'border-neutral-200 hover:border-amber-300'
                } ${!u.active ? 'opacity-65' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        u.role === 'SUPERADMIN'
                          ? 'bg-neutral-900 text-[#eab308]'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {u.role === 'SUPERADMIN' ? (
                        <ShieldCheck className="w-5 h-5" />
                      ) : (
                        <UserCheck className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-neutral-900 truncate">
                        {u.name}
                      </h3>
                      <div className="text-[11px] text-neutral-500 flex items-center space-x-1">
                        <Phone className="w-3 h-3 text-amber-600" />
                        <span>{u.phone}</span>
                        <span>· @{u.username}</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                      u.role === 'SUPERADMIN'
                        ? 'bg-neutral-900 text-[#eab308]'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {u.role === 'SUPERADMIN' ? 'Super Usuario' : 'Empleado'}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-700">
                    {totalCount} {totalCount === 1 ? 'presupuesto' : 'presupuestos'}
                  </span>

                  <div
                    className="flex items-center space-x-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditForm(u)}
                      className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-600"
                      title="Editar datos o contraseña"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {u.id !== currentUser?.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`p-1.5 rounded-lg hover:bg-neutral-100 ${
                            u.active ? 'text-emerald-600' : 'text-neutral-400'
                          }`}
                          title={u.active ? 'Pausar acceso' : 'Reactivar acceso'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"
                          title="Eliminar usuario"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dedicated Section View for the Selected User */}
      {selectedUser && (
        <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-black text-lg text-neutral-900">
                  Sección de {selectedUser.name}
                </h2>
                <p className="text-xs text-neutral-500">
                  {selectedUser.role === 'EMPLEADO'
                    ? `En los presupuestos de esta sección sale solo: ${selectedUser.name} · Cel: ${selectedUser.phone}`
                    : 'Presupuestos del Super Usuario (salen con todos los datos de la empresa)'}
                </p>
              </div>
            </div>

            <Link
              href={`/presupuestos/nuevo?forUserId=${selectedUser.id}`}
              className="px-4 py-2 bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 font-bold rounded-xl text-xs flex items-center space-x-1.5 shadow-xs self-start sm:self-auto"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Cargar presupuesto aquí</span>
            </Link>
          </div>

          {loadingBudgets ? (
            <div className="py-10 text-center text-xs text-neutral-500">
              Cargando presupuestos de esta sección...
            </div>
          ) : sectionBudgets.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <FileText className="w-8 h-8 text-neutral-300 mx-auto" />
              <p className="text-sm font-semibold text-neutral-600">
                Todavía no hay presupuestos cargados en la sección de {selectedUser.name}.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sectionBudgets.map((p) => (
                <div
                  key={p.id}
                  className="bg-neutral-50/70 rounded-xl border border-neutral-200 p-4 flex flex-col justify-between space-y-3 hover:border-amber-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm text-neutral-900 line-clamp-1">
                        {p.title}
                      </h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-neutral-200 text-neutral-600 shrink-0">
                        {formatDate(p.date || p.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-1 truncate">
                      Cliente: {p.client?.name || p.clientName || 'Sin cliente'}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                      <span className="font-black text-base text-neutral-900">
                        {formatARS(p.total || 0)}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-neutral-200/70 text-neutral-700">
                        {p.status || 'Borrador'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 pt-2 border-t border-neutral-200/70">
                    <Link
                      href={`/presupuestos/${p.id}`}
                      className="flex-1 text-center py-1.5 bg-[#fef08a] hover:bg-[#fde047] text-neutral-900 font-bold rounded-lg text-xs"
                    >
                      Ver / PDF
                    </Link>
                    <Link
                      href={`/presupuestos/${p.id}/editar`}
                      className="flex-1 text-center py-1.5 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-800 font-semibold rounded-lg text-xs"
                    >
                      Modificar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

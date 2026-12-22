'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  FileText,
  Users,
  Settings,
  Package,
  FileSpreadsheet,
  TrendingUp,
  RefreshCw,
  X,
  Check,
  Menu,
  LogOut,
  ShieldCheck,
  UserCheck,
  Plus,
} from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [dollarRate, setDollarRate] = useState<number>(1570);
  const [showDollarModal, setShowDollarModal] = useState(false);
  const [newRate, setNewRate] = useState<string>('1570');
  const [loadingRate, setLoadingRate] = useState(false);
  const [companyName, setCompanyName] = useState('ELECTRO GROUP');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [servicesTitle, setServicesTitle] = useState('Servicios 2026');
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    username: string;
    name: string;
    phone: string;
    role: 'SUPERADMIN' | 'EMPLEADO';
  } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetchSettings();
    fetchMe();
    const handleDollarEvent = (e: any) => {
      if (e.detail) {
        setDollarRate(e.detail);
        setNewRate(String(e.detail));
      }
    };
    const handleTitleEvent = (e: any) => {
      if (e.detail) {
        setServicesTitle(e.detail);
      }
    };
    const handleSettingsEvent = (e: any) => {
      if (e.detail) {
        if (e.detail.companyName) setCompanyName(e.detail.companyName);
        if (e.detail.logoUrl !== undefined) setLogoUrl(e.detail.logoUrl);
      }
    };
    const handleAuthChanged = () => {
      fetchMe();
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('dollarRateUpdated', handleDollarEvent);
    window.addEventListener('servicesTitleUpdated', handleTitleEvent);
    window.addEventListener('companySettingsUpdated', handleSettingsEvent);
    window.addEventListener('authChanged', handleAuthChanged);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('dollarRateUpdated', handleDollarEvent);
      window.removeEventListener('servicesTitleUpdated', handleTitleEvent);
      window.removeEventListener('companySettingsUpdated', handleSettingsEvent);
      window.removeEventListener('authChanged', handleAuthChanged);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    if (pathname !== '/login') {
      fetchMe();
    }
  }, [pathname]);

  const fetchMe = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user || null);
      }
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setCurrentUser(null);
    setMenuOpen(false);
    router.push('/login');
    router.refresh();
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/configuracion');
      if (res.ok) {
        const data = await res.json();
        if (data.dollarRate) {
          setDollarRate(data.dollarRate);
          setNewRate(data.dollarRate.toString());
        }
        if (data.companyName) setCompanyName(data.companyName);
        if (data.logoUrl) setLogoUrl(data.logoUrl);
        if (data.servicesTitle) setServicesTitle(data.servicesTitle);
      }
    } catch {
      // offline fallback
    }
  };

  const handleUpdateDollar = async () => {
    const val = parseFloat(newRate);
    if (isNaN(val) || val <= 0) return;
    setLoadingRate(true);
    try {
      const res = await fetch('/api/configuracion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dollarRate: val, updateMaterials: true }),
      });
      if (res.ok) {
        setDollarRate(val);
        setShowDollarModal(false);
        // Dispatch custom event to notify open pages
        window.dispatchEvent(new CustomEvent('dollarRateUpdated', { detail: val }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRate(false);
    }
  };

  const fetchLiveDolarBlue = async () => {
    setLoadingRate(true);
    try {
      const res = await fetch('https://dolarapi.com/v1/dolares/blue');
      if (res.ok) {
        const data = await res.json();
        if (data.venta) {
          setNewRate(data.venta.toString());
        }
      }
    } catch (err) {
      console.error('Error fetching live dollar:', err);
    } finally {
      setLoadingRate(false);
    }
  };

  if (pathname === '/login') {
    return null;
  }

  const isSuperAdmin = currentUser?.role === 'SUPERADMIN';

  const navLinks = isSuperAdmin
    ? [
        { href: '/', label: 'Inicio', icon: Home },
        { href: '/presupuestos', label: 'Presupuestos Hechos', icon: FileText },
        { href: '/usuarios', label: 'Usuarios / Empleados', icon: UserCheck },
        { href: '/servicios', label: servicesTitle, icon: FileSpreadsheet },
        { href: '/materiales', label: 'Materiales', icon: Package },
        { href: '/clientes', label: 'Clientes', icon: Users },
        { href: '/configuracion', label: 'Ajustes', icon: Settings },
      ]
    : [
        { href: '/', label: 'Mi Sección (Inicio)', icon: Home },
        { href: '/presupuestos/nuevo', label: 'Cargar Presupuesto', icon: Plus },
        { href: '/presupuestos', label: 'Mis Presupuestos', icon: FileText },
      ];

  return (
    <>
      <header className="bg-[#0f1014] text-white border-b border-neutral-800 sticky top-0 z-50 shadow-md print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 sm:h-24 flex items-center justify-between gap-3">
          {/* Left: Hamburger Menu + Large Logo + Company Name */}
          <div className="flex items-center space-x-3 sm:space-x-4 relative min-w-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Abrir menú de opciones"
              className="p-2.5 sm:p-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 hover:text-[#eab308] transition-colors focus:outline-none shrink-0"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <Link href="/" className="flex items-center space-x-3 sm:space-x-4 group min-w-0">
              <img
                src={logoUrl || '/electro-group-logo-header.png'}
                alt={companyName}
                className="h-14 sm:h-[76px] md:h-20 w-auto object-contain shrink-0 group-hover:scale-[1.03] transition-transform"
              />
              <span className="text-base sm:text-xl md:text-2xl font-black tracking-tight text-white group-hover:text-[#eab308] transition-colors truncate">
                {companyName}
              </span>
            </Link>

            {/* Hamburger Dropdown Menu */}
            {menuOpen && (
              <div className="absolute left-0 top-16 sm:top-20 w-72 bg-[#14161c] border border-neutral-800 rounded-2xl shadow-2xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                {currentUser && (
                  <div className="px-4 py-2.5 border-b border-neutral-800 flex items-center space-x-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSuperAdmin
                          ? 'bg-[#eab308] text-neutral-950'
                          : 'bg-neutral-800 text-[#eab308]'
                      }`}
                    >
                      {isSuperAdmin ? (
                        <ShieldCheck className="w-4 h-4" />
                      ) : (
                        <UserCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {currentUser.name}
                      </div>
                      <div className="text-[10px] text-neutral-400 truncate">
                        {isSuperAdmin ? 'Super Usuario' : `Empleado · Cel: ${currentUser.phone}`}
                      </div>
                    </div>
                  </div>
                )}

                <div className="px-4 py-2 border-b border-neutral-800/80 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Menú de Opciones
                </div>
                <nav className="py-1.5 px-2 space-y-1">
                  {navLinks.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      pathname === item.href ||
                      (item.href !== '/' && pathname.startsWith(item.href));
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                          isActive
                            ? 'bg-[#eab308] text-neutral-950 font-bold'
                            : 'text-neutral-200 hover:bg-neutral-800/80 hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 ${
                            isActive ? 'text-neutral-950' : 'text-[#eab308]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>

                {currentUser && (
                  <div className="px-2 pt-1.5 mt-1 border-t border-neutral-800">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-950/40 hover:text-red-300 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Cerrar sesión</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: USD Rate Visualization + Quick Logout */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                if (isSuperAdmin) setShowDollarModal(true);
              }}
              className={`flex items-center space-x-2 px-3.5 py-2 bg-neutral-900 rounded-xl border border-neutral-700 text-xs sm:text-sm font-bold text-white transition-all shadow-xs ${
                isSuperAdmin
                  ? 'hover:bg-neutral-800 cursor-pointer'
                  : 'cursor-default opacity-90'
              }`}
              title={
                isSuperAdmin
                  ? 'Click para cambiar cotización del dólar'
                  : 'Cotización actual del dólar'
              }
            >
              <TrendingUp className="w-4 h-4 text-[#eab308]" />
              <span>USD: ${dollarRate.toLocaleString('es-AR')}</span>
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión / Cambiar de usuario"
                className="hidden sm:flex items-center space-x-1.5 px-3 py-2 bg-neutral-900 hover:bg-neutral-800 rounded-xl border border-neutral-700 text-xs font-bold text-neutral-300 hover:text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-red-400" />
                <span>Salir</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Synchronized status bar matching screenshot */}
      <div className="bg-[#f3f4f6] border-b border-neutral-200 text-neutral-600 text-xs py-1.5 px-4 text-center sm:text-left flex items-center justify-between max-w-7xl mx-auto print:hidden">
        <div className="flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>
            {currentUser && !isSuperAdmin
              ? `Sección de ${currentUser.name} · Cel: ${currentUser.phone} (en tus presupuestos sale solo tu nombre y celular).`
              : 'Presupuestos guardados en la página y sincronizados con la base de datos.'}
          </span>
        </div>
        <div className="hidden sm:flex items-center space-x-3 text-[11px] text-neutral-500">
          <span>Dólar activo: <strong>${dollarRate} ARS</strong></span>
          {isSuperAdmin && (
            <button
              onClick={() => setShowDollarModal(true)}
              className="text-amber-600 hover:text-amber-700 underline font-medium"
            >
              Modificar
            </button>
          )}
        </div>
      </div>

      {/* Modal to update Dollar Rate */}
      {showDollarModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 text-neutral-800 border border-neutral-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  $
                </div>
                <h3 className="font-bold text-lg text-neutral-900">
                  Actualizar Cotización del Dólar
                </h3>
              </div>
              <button
                onClick={() => setShowDollarModal(false)}
                className="text-neutral-400 hover:text-neutral-600 p-1 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-neutral-600 mb-4">
              Al modificar la cotización del dólar, todos los precios en pesos (ARS) de los materiales del catálogo y nuevos presupuestos se recalculan automáticamente.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Cotización Dólar (ARS por USD)
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-neutral-400 font-semibold">
                    $
                  </span>
                  <input
                    type="number"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    placeholder="1250"
                    step="1"
                    className="w-full pl-8 pr-4 py-2 border border-neutral-300 rounded-lg text-lg font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="bg-amber-50 rounded-lg p-3 border border-amber-200 flex items-center justify-between">
                <div className="text-xs text-amber-800">
                  <span className="font-semibold">¿Querés el Dólar Blue oficial?</span>
                  <p className="text-[11px] text-amber-700">Consulta la cotización actual en vivo de Argentina</p>
                </div>
                <button
                  type="button"
                  onClick={fetchLiveDolarBlue}
                  disabled={loadingRate}
                  className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-semibold flex items-center space-x-1 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingRate ? 'animate-spin' : ''}`} />
                  <span>Obtener Blue</span>
                </button>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowDollarModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-neutral-600 hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleUpdateDollar}
                  disabled={loadingRate}
                  className="px-5 py-2 rounded-lg text-sm font-bold bg-[#eab308] hover:bg-[#ca8a04] text-neutral-950 flex items-center space-x-1.5 shadow"
                >
                  <Check className="w-4 h-4" />
                  <span>Aplicar y Recalcular</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

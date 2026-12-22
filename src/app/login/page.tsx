'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, User, LogIn, ShieldCheck, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Ensure initial Super Usuario account exists if DB is fresh
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          router.replace('/');
        }
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Usuario o contraseña incorrectos');
        setLoading(false);
        return;
      }
      window.dispatchEvent(new Event('authChanged'));
      router.push('/');
      router.refresh();
    } catch {
      setError('Error de conexión con el servidor');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-sm rounded-3xl border border-neutral-200 shadow-xl overflow-hidden">
        {/* Dark Brand Header */}
        <div className="bg-[#0f1014] px-8 py-7 text-center border-b-4 border-[#eab308]">
          <img
            src="/electro-group-logo-header.png"
            alt="ELECTRO GROUP"
            className="h-20 w-auto mx-auto object-contain mb-3"
          />
          <h1 className="text-xl font-black text-white tracking-tight">
            ELECTRO GROUP
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Ingresá con tu usuario para cargar o gestionar presupuestos
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1.5">
              Usuario
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej: admin o tu usuario"
                className="w-full pl-10 pr-4 py-2.5 border border-neutral-300 rounded-xl text-sm font-semibold text-neutral-900 focus:ring-2 focus:ring-[#eab308] focus:outline-none bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-11 py-2.5 border border-neutral-300 rounded-xl text-sm font-semibold text-neutral-900 focus:ring-2 focus:ring-[#eab308] focus:outline-none bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#eab308] hover:bg-[#ca8a04] disabled:opacity-60 text-neutral-950 font-black rounded-xl text-sm flex items-center justify-center space-x-2 shadow-md transition-transform active:scale-95"
          >
            <LogIn className="w-4 h-4 stroke-[2.5]" />
            <span>{loading ? 'Ingresando...' : 'Ingresar al Sistema'}</span>
          </button>

          <div className="pt-2 border-t border-neutral-100 flex items-center justify-center space-x-1.5 text-[11px] text-neutral-500">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>Acceso con Super Usuario y secciones por Empleado</span>
          </div>
        </form>
      </div>
    </div>
  );
}

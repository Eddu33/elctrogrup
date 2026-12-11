'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import PresupuestoEditor from '@/components/PresupuestoEditor';
import { getLocalPresupuestoById } from '@/lib/localStore';

export default function EditarPresupuestoPage({
  params,
}: {
  params: { id: string };
}) {
  const [presupuesto, setPresupuesto] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPresupuesto();
  }, [params.id]);

  const loadPresupuesto = async () => {
    try {
      if (params.id.startsWith('local-')) {
        setPresupuesto(getLocalPresupuestoById(params.id));
        setLoading(false);
        return;
      }

      const res = await fetch(`/api/presupuestos/${params.id}`);
      if (res.ok) {
        setPresupuesto(await res.json());
      } else {
        setPresupuesto(getLocalPresupuestoById(params.id));
      }
    } catch {
      setPresupuesto(getLocalPresupuestoById(params.id));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center text-sm text-neutral-500">
        Cargando presupuesto para editar...
      </div>
    );
  }

  if (!presupuesto) {
    return (
      <div className="p-16 text-center">
        <p className="text-neutral-500">Presupuesto no encontrado.</p>
        <Link href="/presupuestos" className="text-amber-600 font-bold mt-4 inline-block">
          Volver a Presupuestos Hechos
        </Link>
      </div>
    );
  }

  return <PresupuestoEditor mode="edit" initialData={presupuesto} />;
}

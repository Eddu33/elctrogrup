'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import PresupuestoEditor from '@/components/PresupuestoEditor';

function NuevoPresupuestoContent() {
  const searchParams = useSearchParams();
  const clientId = searchParams.get('clientId');
  const forUserId = searchParams.get('forUserId');

  return (
    <PresupuestoEditor
      mode="create"
      preselectedClientId={clientId}
      preselectedUserId={forUserId}
    />
  );
}

export default function NuevoPresupuestoPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-sm text-neutral-500">
          Cargando formulario...
        </div>
      }
    >
      <NuevoPresupuestoContent />
    </Suspense>
  );
}

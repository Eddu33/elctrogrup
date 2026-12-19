'use client';

import React, { useEffect, useState } from 'react';

export default function AppWatermark() {
  const [customLogoUrl, setCustomLogoUrl] = useState<string>('');

  useEffect(() => {
    const fetchLogo = async () => {
      try {
        const res = await fetch('/api/configuracion');
        if (res.ok) {
          const data = await res.json();
          if (data.logoUrl) setCustomLogoUrl(data.logoUrl);
        }
      } catch {
        // fallback to default brand watermark
      }
    };
    fetchLogo();

    const handleSettingsEvent = (e: any) => {
      if (e.detail && e.detail.logoUrl !== undefined) {
        setCustomLogoUrl(e.detail.logoUrl || '');
      }
    };
    window.addEventListener('companySettingsUpdated', handleSettingsEvent);
    return () => {
      window.removeEventListener('companySettingsUpdated', handleSettingsEvent);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-40 flex items-center justify-center overflow-hidden print:hidden"
    >
      <img
        src={customLogoUrl || '/electro-group-watermark.png'}
        alt=""
        className="w-[82vw] max-w-[760px] h-auto object-contain opacity-[0.06] mix-blend-multiply"
      />
    </div>
  );
}

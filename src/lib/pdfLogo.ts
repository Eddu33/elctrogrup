export interface LoadedBrandLogos {
  headerDataUrl: string | null;
  watermarkDataUrl: string | null;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function loadBrandLogosForPDF(customLogoUrl?: string | null): Promise<LoadedBrandLogos> {
  const src = customLogoUrl && customLogoUrl.trim() ? customLogoUrl : '/electro-group-logo.png';
  const isDefaultLogo = !customLogoUrl || !customLogoUrl.trim();

  try {
    const img = await loadImageElement(src);
    const w = img.naturalWidth || 500;
    const h = img.naturalHeight || 500;

    // 1. Header Data URL (original logo)
    const headerCanvas = document.createElement('canvas');
    headerCanvas.width = w;
    headerCanvas.height = h;
    const hCtx = headerCanvas.getContext('2d');
    if (hCtx) {
      hCtx.drawImage(img, 0, 0, w, h);
    }
    const headerDataUrl = headerCanvas.toDataURL('image/png');

    // 2. Watermark Data URL (transparent background for white A4 paper)
    const wmCanvas = document.createElement('canvas');
    wmCanvas.width = w;
    wmCanvas.height = h;
    const wCtx = wmCanvas.getContext('2d');
    if (wCtx) {
      wCtx.drawImage(img, 0, 0, w, h);
      if (isDefaultLogo) {
        const imgData = wCtx.getImageData(0, 0, w, h);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // Remove dark background (#111317) and gray outer border
          if (r < 60 && g < 60 && b < 60) {
            data[i + 3] = 0;
          } else if (Math.abs(r - g) < 25 && Math.abs(g - b) < 25 && r < 140) {
            data[i + 3] = 0;
          } else if (r > 180 && g > 180 && b > 180) {
            // Convert white letters "ELECTRO GROUP" to dark charcoal for white paper watermark
            data[i] = 30;
            data[i + 1] = 35;
            data[i + 2] = 45;
          }
        }
        wCtx.putImageData(imgData, 0, 0);
      }
    }
    const watermarkDataUrl = wmCanvas.toDataURL('image/png');

    return { headerDataUrl, watermarkDataUrl };
  } catch (err) {
    console.error('Error loading brand logos for PDF:', err);
    return { headerDataUrl: null, watermarkDataUrl: null };
  }
}

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';

export async function GET() {
  try {
    let settings = await prisma.companySettings.findUnique({
      where: { id: 'default' },
    });

    if (!settings) {
      settings = await prisma.companySettings.create({
        data: {
          id: 'default',
          companyName: 'ELECTRO GROUP',
          ownerName: 'Pedro Espinosa Molina',
          cuitDni: '20-30405060-7',
          phone: '3512477860',
          email: 'contacto@electrogroup.com.ar',
          address: 'Córdoba, Argentina',
          brandColor: '#EAB308',
          dollarRate: 1250,
          dollarSource: 'blue',
          pdfFooterNotes: 'Presupuesto válido por 15 días. Precios sujetos a variación del dólar.',
        },
      });
    }

    return NextResponse.json(settings);
  } catch (error: any) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const body = await request.json();
    const {
      companyName,
      ownerName,
      cuitDni,
      phone,
      email,
      address,
      brandColor,
      logoUrl,
      dollarRate,
      dollarSource,
      servicesTitle,
      includeHalfViatico,
      pdfHeaderNotes,
      pdfFooterNotes,
      updateMaterials,
    } = body;

    const rateNum = dollarRate !== undefined ? parseFloat(dollarRate) : undefined;

    const settings = await prisma.companySettings.upsert({
      where: { id: 'default' },
      update: {
        ...(companyName !== undefined && { companyName }),
        ...(ownerName !== undefined && { ownerName }),
        ...(cuitDni !== undefined && { cuitDni }),
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email }),
        ...(address !== undefined && { address }),
        ...(brandColor !== undefined && { brandColor }),
        ...(logoUrl !== undefined && { logoUrl }),
        ...(rateNum !== undefined && { dollarRate: rateNum }),
        ...(dollarSource !== undefined && { dollarSource }),
        ...(servicesTitle !== undefined && { servicesTitle: String(servicesTitle).trim() || 'Servicios y Precios 2026' }),
        ...(includeHalfViatico !== undefined && { includeHalfViatico: Boolean(includeHalfViatico) }),
        ...(pdfHeaderNotes !== undefined && { pdfHeaderNotes }),
        ...(pdfFooterNotes !== undefined && { pdfFooterNotes }),
      },
      create: {
        id: 'default',
        companyName: companyName || 'ELECTRO GROUP',
        ownerName: ownerName || 'Pedro Espinosa Molina',
        cuitDni: cuitDni || '20-30405060-7',
        phone: phone || '3512477860',
        email: email || 'contacto@electrogroup.com.ar',
        address: address || 'Córdoba, Argentina',
        brandColor: brandColor || '#EAB308',
        dollarRate: rateNum || 1570,
        dollarSource: dollarSource || 'blue',
        pdfFooterNotes: pdfFooterNotes || 'Presupuesto válido por 15 días.',
      },
    });

    // If dollarRate changed and updateMaterials is true, recalculate all material & service ARS prices
    if (rateNum && updateMaterials) {
      const [allMaterials, allServices] = await Promise.all([
        prisma.material.findMany(),
        prisma.serviceItem.findMany(),
      ]);

      await Promise.all([
        ...allMaterials.map((mat) =>
          mat.priceUSD > 0
            ? prisma.material.update({
                where: { id: mat.id },
                data: { priceARS: Math.round(mat.priceUSD * rateNum) },
              })
            : Promise.resolve()
        ),
        ...allServices.map((srv) => {
          const newARS = Math.round(srv.priceUSD * rateNum * 100) / 100;
          const newAltARS =
            srv.priceAltUSD !== null && srv.priceAltUSD !== undefined
              ? Math.round(srv.priceAltUSD * rateNum * 100) / 100
              : null;
          return prisma.serviceItem.update({
            where: { id: srv.id },
            data: { priceARS: newARS, priceAltARS: newAltARS },
          });
        }),
      ]);
    }

    return NextResponse.json(settings);
  } catch (error: any) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

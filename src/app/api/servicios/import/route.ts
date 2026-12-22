import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseServiciosExcel } from '@/lib/excelParser';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No se recibió ningún archivo Excel (.xlsx)' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const parsed = await parseServiciosExcel(buffer);

    if (!parsed.items.length) {
      return NextResponse.json(
        { error: 'No se encontraron ítems de servicio válidos en la hoja de cálculo.' },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.tariffRule.deleteMany(),
      prisma.serviceItem.deleteMany(),
      prisma.tariffRule.createMany({ data: parsed.rules }),
      prisma.serviceItem.createMany({ data: parsed.items }),
      prisma.companySettings.upsert({
        where: { id: 'default' },
        update: { dollarRate: parsed.dollarRate, priceDate: parsed.priceDate },
        create: {
          id: 'default',
          dollarRate: parsed.dollarRate,
          priceDate: parsed.priceDate,
        },
      }),
    ]);

    const materials = await prisma.material.findMany();
    await Promise.all(
      materials.map((m) =>
        m.priceUSD > 0
          ? prisma.material.update({
              where: { id: m.id },
              data: { priceARS: Math.round(m.priceUSD * parsed.dollarRate) },
            })
          : Promise.resolve()
      )
    );

    const items = await prisma.serviceItem.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    const rules = await prisma.tariffRule.findMany({
      orderBy: { order: 'asc' },
    });

    return NextResponse.json({
      success: true,
      message: `Planilla sincronizada: ${items.length} servicios y ${rules.length} reglas importadas (Dólar $${parsed.dollarRate}).`,
      dollarRate: parsed.dollarRate,
      priceDate: parsed.priceDate,
      items,
      rules,
    });
  } catch (error: any) {
    console.error('Error importing Excel:', error);
    return NextResponse.json({ error: error.message || 'Error al procesar el archivo Excel' }, { status: 500 });
  }
}

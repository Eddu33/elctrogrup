import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { buildServiciosWorkbook } from '@/lib/excelParser';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [items, rules, settings] = await Promise.all([
      prisma.serviceItem.findMany({
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.tariffRule.findMany({
        orderBy: { order: 'asc' },
      }),
      prisma.companySettings.findUnique({
        where: { id: 'default' },
      }),
    ]);

    const dollarRate = settings?.dollarRate || 1570;
    const priceDate = settings?.priceDate || new Date().toLocaleDateString('es-AR');

    const buffer = await buildServiciosWorkbook({
      dollarRate,
      priceDate,
      rules,
      items,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="SERVICIOS_Y_PRECIOS_2026_ELECTROGROUP.xlsx"',
      },
    });
  } catch (error: any) {
    console.error('Error exporting Excel:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q');
    const category = searchParams.get('category');

    const where: any = {};
    if (category && category !== 'Todas') {
      where.category = category;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
        { specifications: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, rules, settings] = await Promise.all([
      prisma.serviceItem.findMany({
        where,
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.tariffRule.findMany({
        orderBy: { order: 'asc' },
      }),
      prisma.companySettings.findUnique({
        where: { id: 'default' },
      }),
    ]);

    return NextResponse.json({
      items,
      rules,
      dollarRate: settings?.dollarRate || 1570,
      priceDate: settings?.priceDate || '15/11/2026',
      servicesTitle: settings?.servicesTitle || 'Servicios y Precios 2026',
      includeHalfViatico: settings?.includeHalfViatico ?? true,
    });
  } catch (error: any) {
    console.error('Error fetching servicios:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const body = await request.json();

    // 0. Update Services Page Title or Half-Viático setting
    if (body.action === 'update-servicios-config') {
      const updatedSettings = await prisma.companySettings.upsert({
        where: { id: 'default' },
        update: {
          ...(body.servicesTitle !== undefined && {
            servicesTitle: String(body.servicesTitle).trim() || 'Servicios y Precios 2026',
          }),
          ...(body.includeHalfViatico !== undefined && {
            includeHalfViatico: Boolean(body.includeHalfViatico),
          }),
        },
        create: {
          id: 'default',
          servicesTitle: body.servicesTitle?.trim() || 'Servicios y Precios 2026',
          includeHalfViatico:
            body.includeHalfViatico !== undefined ? Boolean(body.includeHalfViatico) : true,
        },
      });
      return NextResponse.json(updatedSettings);
    }

    // 1. Bulk dollar recalculation
    if (body.action === 'recalculate-dollar') {
      const dollarRate = parseFloat(body.dollarRate);
      if (isNaN(dollarRate) || dollarRate <= 0) {
        return NextResponse.json({ error: 'Cotización inválida' }, { status: 400 });
      }

      const todayStr = body.priceDate || new Date().toLocaleDateString('es-AR');

      await prisma.companySettings.upsert({
        where: { id: 'default' },
        update: { dollarRate, priceDate: todayStr },
        create: { id: 'default', dollarRate, priceDate: todayStr },
      });

      const allServices = await prisma.serviceItem.findMany();
      await Promise.all(
        allServices.map((s) => {
          const newARS = Math.round(s.priceUSD * dollarRate * 100) / 100;
          const newAltARS =
            s.priceAltUSD !== null && s.priceAltUSD !== undefined
              ? Math.round(s.priceAltUSD * dollarRate * 100) / 100
              : null;
          return prisma.serviceItem.update({
            where: { id: s.id },
            data: { priceARS: newARS, priceAltARS: newAltARS },
          });
        })
      );

      if (body.alsoUpdateMaterials !== false) {
        const allMaterials = await prisma.material.findMany();
        await Promise.all(
          allMaterials.map((m) =>
            m.priceUSD > 0
              ? prisma.material.update({
                  where: { id: m.id },
                  data: { priceARS: Math.round(m.priceUSD * dollarRate) },
                })
              : Promise.resolve()
          )
        );
      }

      const updatedItems = await prisma.serviceItem.findMany({
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      });

      return NextResponse.json({
        success: true,
        dollarRate,
        priceDate: todayStr,
        items: updatedItems,
      });
    }

    // 2. Manage Tariff Rules
    if (body.action === 'save-rule') {
      const { id, text, color, order } = body;
      if (!text || !text.trim()) {
        return NextResponse.json({ error: 'El texto de la regla es obligatorio' }, { status: 400 });
      }
      if (id) {
        const updated = await prisma.tariffRule.update({
          where: { id },
          data: { text: text.trim(), ...(color && { color }), ...(order !== undefined && { order }) },
        });
        return NextResponse.json(updated);
      } else {
        const maxOrder = await prisma.tariffRule.count();
        const created = await prisma.tariffRule.create({
          data: {
            text: text.trim(),
            color: color || '#C6E0B4',
            order: order !== undefined ? order : maxOrder + 1,
          },
        });
        return NextResponse.json(created, { status: 201 });
      }
    }

    if (body.action === 'delete-rule') {
      await prisma.tariffRule.delete({ where: { id: body.id } });
      return NextResponse.json({ success: true });
    }

    // 3. Create new ServiceItem
    const {
      name,
      category,
      unit,
      priceUSD,
      priceARS,
      priceAltUSD,
      priceAltARS,
      priceLabel,
      priceAltLabel,
      specifications,
      colorTag,
    } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'El nombre del servicio es obligatorio' }, { status: 400 });
    }

    const settings = await prisma.companySettings.findUnique({ where: { id: 'default' } });
    const currentRate = settings?.dollarRate || 1570;

    let pUSD = parseFloat(priceUSD) || 0;
    let pARS = parseFloat(priceARS) || 0;
    if (pUSD > 0 && pARS === 0) {
      pARS = Math.round(pUSD * currentRate * 100) / 100;
    } else if (pARS > 0 && pUSD === 0) {
      pUSD = Number((pARS / currentRate).toFixed(4));
    }

    let pAltUSD = priceAltUSD !== undefined && priceAltUSD !== '' && priceAltUSD !== null ? parseFloat(priceAltUSD) : null;
    let pAltARS = priceAltARS !== undefined && priceAltARS !== '' && priceAltARS !== null ? parseFloat(priceAltARS) : null;
    if (pAltUSD !== null && pAltARS === null) {
      pAltARS = Math.round(pAltUSD * currentRate * 100) / 100;
    } else if (pAltARS !== null && pAltUSD === null) {
      pAltUSD = Number((pAltARS / currentRate).toFixed(4));
    }

    const lastItem = await prisma.serviceItem.findFirst({
      orderBy: { order: 'desc' },
    });

    const created = await prisma.serviceItem.create({
      data: {
        order: (lastItem?.order || 0) + 1,
        category: category || 'GENERAL',
        name: name.trim(),
        unit: unit || 'servicio',
        priceUSD: pUSD,
        priceARS: pARS,
        priceAltUSD: pAltUSD,
        priceAltARS: pAltARS,
        priceLabel: priceLabel || null,
        priceAltLabel: priceAltLabel || null,
        specifications: specifications?.trim() || null,
        colorTag: colorTag || 'green',
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error: any) {
    console.error('Error in POST /api/servicios:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

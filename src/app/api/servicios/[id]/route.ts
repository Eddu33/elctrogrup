import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const body = await request.json();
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
      order,
      active,
    } = body;

    const settings = await prisma.companySettings.findUnique({ where: { id: 'default' } });
    const currentRate = settings?.dollarRate || 1570;

    let pUSD = priceUSD !== undefined ? parseFloat(priceUSD) : undefined;
    let pARS = priceARS !== undefined ? parseFloat(priceARS) : undefined;

    if (pUSD !== undefined && pARS === undefined) {
      pARS = Math.round(pUSD * currentRate * 100) / 100;
    } else if (pARS !== undefined && pUSD === undefined) {
      pUSD = Number((pARS / currentRate).toFixed(4));
    }

    let pAltUSD =
      priceAltUSD !== undefined
        ? priceAltUSD === null || priceAltUSD === ''
          ? null
          : parseFloat(priceAltUSD)
        : undefined;
    let pAltARS =
      priceAltARS !== undefined
        ? priceAltARS === null || priceAltARS === ''
          ? null
          : parseFloat(priceAltARS)
        : undefined;

    if (pAltUSD !== undefined && pAltARS === undefined) {
      pAltARS = pAltUSD !== null ? Math.round(pAltUSD * currentRate * 100) / 100 : null;
    } else if (pAltARS !== undefined && pAltUSD === undefined) {
      pAltUSD = pAltARS !== null ? Number((pAltARS / currentRate).toFixed(4)) : null;
    }

    const updated = await prisma.serviceItem.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(category !== undefined && { category }),
        ...(unit !== undefined && { unit }),
        ...(pUSD !== undefined && { priceUSD: pUSD }),
        ...(pARS !== undefined && { priceARS: pARS }),
        ...(pAltUSD !== undefined && { priceAltUSD: pAltUSD }),
        ...(pAltARS !== undefined && { priceAltARS: pAltARS }),
        ...(priceLabel !== undefined && { priceLabel }),
        ...(priceAltLabel !== undefined && { priceAltLabel }),
        ...(specifications !== undefined && {
          specifications: specifications ? specifications.trim() : null,
        }),
        ...(colorTag !== undefined && { colorTag }),
        ...(order !== undefined && { order: parseInt(order, 10) }),
        ...(active !== undefined && { active }),
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error('Error updating service item:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    await prisma.serviceItem.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting service item:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

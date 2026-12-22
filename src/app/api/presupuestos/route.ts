import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { calculateBudgetBreakdown } from '@/lib/utils';
import { getSessionUser, unauthorizedResponse } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q');
    const obra = searchParams.get('obra');
    const status = searchParams.get('status');
    const userIdParam = searchParams.get('userId');

    const where: any = {};
    if (session.role === 'EMPLEADO') {
      where.userId = session.id;
    } else if (userIdParam && userIdParam !== 'Todos') {
      if (userIdParam === 'superadmin') {
        where.OR = [{ userId: null }, { user: { role: 'SUPERADMIN' } }];
      } else {
        where.userId = userIdParam;
      }
    }

    if (obra && obra !== 'Todas las obras') {
      where.obra = obra;
    }
    if (status && status !== 'Todos') {
      where.status = status;
    }
    if (q) {
      const searchConds = [
        { title: { contains: q, mode: 'insensitive' } },
        { obra: { contains: q, mode: 'insensitive' } },
        { clientName: { contains: q, mode: 'insensitive' } },
        { issuerName: { contains: q, mode: 'insensitive' } },
        { client: { name: { contains: q, mode: 'insensitive' } } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConds }];
        delete where.OR;
      } else {
        where.OR = searchConds;
      }
    }

    const presupuestos = await prisma.presupuesto.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        client: true,
        user: {
          select: { id: true, name: true, phone: true, username: true, role: true },
        },
        _count: {
          select: { materials: true, labors: true },
        },
      },
    });

    return NextResponse.json(presupuestos);
  } catch (error: any) {
    console.error('Error fetching presupuestos:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();

    const body = await request.json();
    const {
      title,
      obra,
      status,
      clientId,
      clientName,
      userId: requestedUserId,
      date,
      validityDays,
      dollarRate,
      notes,
      terms,
      materials = [],
      labors = [],
      imprevistosPercent = 0,
      discountPercent = 0,
      taxPercent = 0,
      clientData,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'El título del presupuesto es obligatorio' }, { status: 400 });
    }

    // Calculate subtotals
    let subtotalMaterials = 0;
    const materialItems = materials.map((m: any) => {
      const qty = parseFloat(m.quantity) || 1;
      const unitARS = parseFloat(m.unitPriceARS) || 0;
      const subtotal = qty * unitARS;
      subtotalMaterials += subtotal;
      return {
        materialId: m.materialId || null,
        name: m.name || 'Material',
        category: m.category || null,
        unit: m.unit || 'unidad',
        quantity: qty,
        unitPriceUSD: parseFloat(m.unitPriceUSD) || 0,
        unitPriceARS: unitARS,
        subtotalARS: subtotal,
        notes: m.notes || null,
      };
    });

    let subtotalLabor = 0;
    const laborItems = labors.map((l: any) => {
      const qty = parseFloat(l.quantity) || 1;
      const unitPrice = parseFloat(l.unitPrice) || 0;
      const subtotal = qty * unitPrice;
      subtotalLabor += subtotal;
      return {
        description: l.description || 'Mano de obra',
        quantity: qty,
        unit: l.unit || 'global',
        unitPrice: unitPrice,
        subtotal: subtotal,
      };
    });

    const impPct = parseFloat(imprevistosPercent) || 0;
    const discPct = parseFloat(discountPercent) || 0;
    const taxPct = parseFloat(taxPercent) || 0;
    const { total } = calculateBudgetBreakdown(
      subtotalMaterials,
      subtotalLabor,
      impPct,
      discPct,
      taxPct
    );

    // Automatically create or update Client in BD if clientData was entered
    let finalClientId = clientId || null;
    let finalClientName = clientName?.trim() || null;

    if (clientData) {
      const cName = clientData.name?.trim() || finalClientName || '';
      const cAddress = clientData.address?.trim() || '';
      const cPhone = clientData.phone?.trim() || '';
      const cEmail = clientData.email?.trim() || '';

      if (finalClientId) {
        const updatedClient = await prisma.client.update({
          where: { id: finalClientId },
          data: {
            ...(cName && { name: cName }),
            address: cAddress || null,
            phone: cPhone || null,
            email: cEmail || null,
          },
        });
        finalClientName = updatedClient.name;
      } else if (cName || cAddress || cPhone || cEmail) {
        const createdClient = await prisma.client.create({
          data: {
            name: cName || cAddress || 'Cliente',
            address: cAddress || null,
            phone: cPhone || null,
            email: cEmail || null,
          },
        });
        finalClientId = createdClient.id;
        finalClientName = createdClient.name;
      }
    } else if (finalClientId && !finalClientName) {
      const client = await prisma.client.findUnique({ where: { id: finalClientId } });
      if (client) finalClientName = client.name;
    }

    // Assign owner/issuer user (Employees always own their own budgets)
    let targetUser = session;
    if (session.role === 'SUPERADMIN' && requestedUserId) {
      const found = await prisma.user.findUnique({
        where: { id: requestedUserId },
        select: { id: true, username: true, name: true, phone: true, role: true, active: true },
      });
      if (found) {
        targetUser = {
          ...found,
          role: found.role === 'SUPERADMIN' ? 'SUPERADMIN' : 'EMPLEADO',
        };
      }
    }

    const presupuesto = await prisma.presupuesto.create({
      data: {
        title: title.trim(),
        obra: obra || 'Sin obra',
        status: status || 'Borrador',
        date: date ? new Date(date) : new Date(),
        validityDays: parseInt(validityDays) || 15,
        dollarRate: parseFloat(dollarRate) || 1570,
        clientId: finalClientId,
        clientName: finalClientName,
        userId: targetUser.id,
        issuerName: targetUser.name,
        issuerPhone: targetUser.phone,
        notes: notes || null,
        terms: terms || null,
        subtotalMaterials,
        subtotalLabor,
        imprevistosPercent: impPct,
        discountPercent: discPct,
        taxPercent: taxPct,
        total,
        materials: {
          create: materialItems,
        },
        labors: {
          create: laborItems,
        },
      },
      include: {
        client: true,
        user: {
          select: { id: true, name: true, phone: true, username: true, role: true },
        },
        materials: true,
        labors: true,
      },
    });

    return NextResponse.json(presupuesto, { status: 201 });
  } catch (error: any) {
    console.error('Error creating presupuesto:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();

    const original = await prisma.presupuesto.findUnique({
      where: { id: params.id },
      include: {
        materials: true,
        labors: true,
      },
    });

    if (!original) {
      return NextResponse.json({ error: 'Presupuesto original no encontrado' }, { status: 404 });
    }

    if (session.role === 'EMPLEADO' && original.userId !== session.id) {
      return forbiddenResponse('No tenés permisos para duplicar este presupuesto');
    }

    // Create a copy with status "Borrador" and title + " (Copia)"
    const duplicated = await prisma.presupuesto.create({
      data: {
        title: `${original.title} (Copia)`,
        obra: original.obra,
        status: 'Borrador',
        date: new Date(),
        validityDays: original.validityDays,
        dollarRate: original.dollarRate,
        clientId: original.clientId,
        clientName: original.clientName,
        userId: session.role === 'EMPLEADO' ? session.id : original.userId ?? session.id,
        issuerName: session.role === 'EMPLEADO' ? session.name : original.issuerName ?? session.name,
        issuerPhone: session.role === 'EMPLEADO' ? session.phone : original.issuerPhone ?? session.phone,
        notes: original.notes,
        terms: original.terms,
        subtotalMaterials: original.subtotalMaterials,
        subtotalLabor: original.subtotalLabor,
        imprevistosPercent: original.imprevistosPercent,
        discountPercent: original.discountPercent,
        taxPercent: original.taxPercent,
        total: original.total,
        materials: {
          create: original.materials.map((m) => ({
            materialId: m.materialId,
            name: m.name,
            category: m.category,
            unit: m.unit,
            quantity: m.quantity,
            unitPriceUSD: m.unitPriceUSD,
            unitPriceARS: m.unitPriceARS,
            subtotalARS: m.subtotalARS,
            notes: m.notes,
          })),
        },
        labors: {
          create: original.labors.map((l) => ({
            description: l.description,
            quantity: l.quantity,
            unit: l.unit,
            unitPrice: l.unitPrice,
            subtotal: l.subtotal,
          })),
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

    return NextResponse.json(duplicated, { status: 201 });
  } catch (error: any) {
    console.error('Error duplicating presupuesto:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

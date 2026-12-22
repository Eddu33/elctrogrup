import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';
import { hashPassword } from '@/lib/password';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const body = await request.json();
    const { name, phone, username, password, role, active } = body;

    if (username !== undefined) {
      const trimmedUser = String(username).trim();
      const duplicate = await prisma.user.findFirst({
        where: {
          username: { equals: trimmedUser, mode: 'insensitive' },
          NOT: { id: params.id },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: 'Ese usuario de acceso ya está en uso' },
          { status: 409 }
        );
      }
    }

    const updateData: any = {};
    if (name !== undefined && String(name).trim()) updateData.name = String(name).trim();
    if (phone !== undefined && String(phone).trim()) updateData.phone = String(phone).trim();
    if (username !== undefined && String(username).trim()) updateData.username = String(username).trim();
    if (password !== undefined && String(password).length > 0) {
      updateData.passwordHash = hashPassword(String(password));
    }
    if (role !== undefined && params.id !== session.id) {
      updateData.role = role === 'SUPERADMIN' ? 'SUPERADMIN' : 'EMPLEADO';
    }
    if (active !== undefined && params.id !== session.id) {
      updateData.active = Boolean(active);
    }

    const updated = await prisma.user.update({
      where: { id: params.id },
      data: updateData,
      select: {
        id: true,
        username: true,
        name: true,
        phone: true,
        role: true,
        active: true,
        createdAt: true,
        _count: { select: { presupuestos: true } },
      },
    });

    if (updateData.name || updateData.phone) {
      await prisma.presupuesto.updateMany({
        where: { userId: params.id },
        data: {
          ...(updateData.name && { issuerName: updateData.name }),
          ...(updateData.phone && { issuerPhone: updateData.phone }),
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error('Error updating user:', error);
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

    if (params.id === session.id) {
      return NextResponse.json(
        { error: 'No podés eliminar tu propio Super Usuario activo' },
        { status: 400 }
      );
    }

    await prisma.user.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

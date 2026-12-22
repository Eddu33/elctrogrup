import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from '@/lib/auth';
import { hashPassword } from '@/lib/password';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const users = await prisma.user.findMany({
      orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        username: true,
        name: true,
        phone: true,
        role: true,
        active: true,
        createdAt: true,
        _count: {
          select: { presupuestos: true },
        },
      },
    });

    const orphanCount = await prisma.presupuesto.count({
      where: { userId: null },
    });

    return NextResponse.json({ users, orphanCount });
  } catch (error: any) {
    console.error('Error fetching users:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return unauthorizedResponse();
    if (session.role !== 'SUPERADMIN') return forbiddenResponse();

    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const role = body.role === 'SUPERADMIN' ? 'SUPERADMIN' : 'EMPLEADO';

    if (!name || !phone || !username || !password) {
      return NextResponse.json(
        { error: 'Nombre, celular, usuario y contraseña son obligatorios' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Ya existe un usuario con ese nombre de acceso' },
        { status: 409 }
      );
    }

    const created = await prisma.user.create({
      data: {
        name,
        phone,
        username,
        passwordHash: hashPassword(password),
        role,
        active: true,
      },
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

    return NextResponse.json(created, { status: 201 });
  } catch (error: any) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

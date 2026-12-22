import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/sessionToken';

export interface SafeUser {
  id: string;
  username: string;
  name: string;
  phone: string;
  role: 'SUPERADMIN' | 'EMPLEADO';
  active: boolean;
}

export async function ensureSuperAdminExists() {
  const count = await prisma.user.count({ where: { role: 'SUPERADMIN' } });
  if (count > 0) return;

  const settings = await prisma.companySettings.findUnique({
    where: { id: 'default' },
  });

  const existingAdminUsername = await prisma.user.findUnique({
    where: { username: 'admin' },
  });
  if (existingAdminUsername) {
    await prisma.user.update({
      where: { id: existingAdminUsername.id },
      data: { role: 'SUPERADMIN', active: true },
    });
    return;
  }

  await prisma.user.create({
    data: {
      username: 'admin',
      passwordHash: hashPassword('electrogroup'),
      name: settings?.ownerName || 'Pedro Espinosa Molina',
      phone: settings?.phone || '3512477860',
      role: 'SUPERADMIN',
      active: true,
    },
  });
}

export async function getSessionUser(): Promise<SafeUser | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      name: true,
      phone: true,
      role: true,
      active: true,
    },
  });

  if (!user || !user.active) return null;

  return {
    ...user,
    role: user.role === 'SUPERADMIN' ? 'SUPERADMIN' : 'EMPLEADO',
  };
}

export function unauthorizedResponse(message = 'Sesión no iniciada') {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenResponse(message = 'Solo el Super Usuario puede realizar esta acción') {
  return NextResponse.json({ error: message }, { status: 403 });
}

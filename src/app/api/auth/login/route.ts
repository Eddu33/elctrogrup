import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { ensureSuperAdminExists } from '@/lib/auth';
import { verifyPassword } from '@/lib/password';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
} from '@/lib/sessionToken';

export async function POST(request: Request) {
  try {
    await ensureSuperAdminExists();

    const body = await request.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Ingresá usuario y contraseña' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        username: { equals: username, mode: 'insensitive' },
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: 'Usuario o contraseña incorrectos' },
        { status: 401 }
      );
    }

    if (!user.active) {
      return NextResponse.json(
        { error: 'Tu usuario está desactivado. Consultá con el administrador.' },
        { status: 403 }
      );
    }

    const role = user.role === 'SUPERADMIN' ? 'SUPERADMIN' : 'EMPLEADO';
    const token = await signSessionToken({ userId: user.id, role });

    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        phone: user.phone,
        role,
        active: user.active,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
      secure: process.env.NODE_ENV === 'production',
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Error al iniciar sesión' },
      { status: 500 }
    );
  }
}

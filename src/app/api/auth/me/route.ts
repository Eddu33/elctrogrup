import { NextResponse } from 'next/server';
import { ensureSuperAdminExists, getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSuperAdminExists();
    const user = await getSessionUser();
    return NextResponse.json({ user });
  } catch (error: any) {
    console.error('Auth me error:', error);
    return NextResponse.json({ user: null });
  }
}

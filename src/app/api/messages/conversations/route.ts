import { NextResponse } from 'next/server';
import { serverGetConversations } from '@/lib/services/server-message-store';

export async function GET() {
  try {
    const conversations = await serverGetConversations();
    return NextResponse.json({ success: true, conversations });
  } catch (err: any) {
    console.error('[API conversations] error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Konuşmalar yüklenemedi.' },
      { status: 401 }
    );
  }
}

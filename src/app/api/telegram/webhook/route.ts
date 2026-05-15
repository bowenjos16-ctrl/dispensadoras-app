import { processUpdate, type TgUpdate } from '@/lib/telegramBot';

export async function POST(req: Request) {
  try {
    // Verificar secret token (configurado al setear webhook)
    const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (expected) {
      const got = req.headers.get('x-telegram-bot-api-secret-token');
      if (got !== expected) {
        return new Response('forbidden', { status: 403 });
      }
    }

    const update = (await req.json()) as TgUpdate;
    // Procesar de forma async; responder inmediatamente para no agotar timeout
    processUpdate(update).catch((e) => console.error('processUpdate error', e));
    return Response.json({ ok: true });
  } catch (e) {
    console.error('webhook error', e);
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
}

export async function GET() {
  return Response.json({ ok: true, info: 'Telegram webhook activo' });
}

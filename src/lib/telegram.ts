/**
 * Wrappers de la API de Telegram Bot.
 */
const TG_API = 'https://api.telegram.org/bot';

function token(): string {
  const t = process.env.TELEGRAM_TOKEN;
  if (!t) throw new Error('TELEGRAM_TOKEN no configurado');
  return t;
}

export async function sendMessage(
  chatId: number | string,
  text: string,
  opts: Record<string, unknown> = {},
): Promise<void> {
  const r = await fetch(`${TG_API}${token()}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown', ...opts }),
  });
  if (!r.ok) {
    console.error('telegram sendMessage error', await r.text());
  }
}

export async function answerCallbackQuery(callbackQueryId: string): Promise<void> {
  await fetch(`${TG_API}${token()}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ callback_query_id: callbackQueryId }),
  });
}

export async function getFile(fileId: string): Promise<{ filePath: string; bytes: ArrayBuffer; mime: string }> {
  const r = await fetch(`${TG_API}${token()}/getFile?file_id=${fileId}`);
  const json = await r.json();
  if (!json.ok) throw new Error('no se pudo obtener file');
  const filePath: string = json.result.file_path;

  const url = `https://api.telegram.org/file/bot${token()}/${filePath}`;
  const fileRes = await fetch(url);
  const bytes = await fileRes.arrayBuffer();
  const mime = fileRes.headers.get('content-type') ?? 'image/jpeg';
  return { filePath, bytes, mime };
}

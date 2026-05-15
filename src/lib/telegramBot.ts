/**
 * Lógica del bot Telegram: comandos, callbacks, OCR, consultas IA.
 */
import Anthropic from '@anthropic-ai/sdk';
import { prisma } from './prisma';
import { sendMessage, answerCallbackQuery, getFile } from './telegram';
import { leerFactura, type FacturaOCR } from './ocr';
import { ingresarABodega } from './stock';
import { nuevoNumeroCompra, nuevoSkuAuto } from './numbering';

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string };
type TgChat = { id: number };
type TgMessage = {
  message_id: number;
  from?: TgUser;
  chat: TgChat;
  text?: string;
  photo?: { file_id: string; width: number; height: number }[];
};
type TgCallbackQuery = {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
};
export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallbackQuery;
};

// Cache simple en memoria para confirmar OCR. (Producción: usar BD/Redis)
const ocrCache = new Map<string, { data: FacturaOCR; createdAt: number }>();
const CACHE_TTL_MS = 30 * 60 * 1000;
function cleanCache() {
  const now = Date.now();
  for (const [k, v] of ocrCache) if (now - v.createdAt > CACHE_TTL_MS) ocrCache.delete(k);
}

export async function processUpdate(update: TgUpdate): Promise<void> {
  cleanCache();
  if (update.callback_query) return processCallback(update.callback_query);
  if (update.message) return processMessage(update.message);
}

async function processMessage(msg: TgMessage): Promise<void> {
  const chatId = msg.chat.id;

  if (msg.photo && msg.photo.length > 0) {
    await sendMessage(chatId, '📸 Recibí la factura. Procesando con IA...');
    const fileId = msg.photo[msg.photo.length - 1].file_id;
    try {
      const { bytes, mime } = await getFile(fileId);
      const datos = await leerFactura(bytes, mime);
      const cacheKey = `f${Date.now()}`;
      ocrCache.set(cacheKey, { data: datos, createdAt: Date.now() });

      let resumen = `📋 *Lectura de factura*\n\n`;
      resumen += `🏢 Proveedor: *${datos.proveedor ?? '—'}*\n`;
      resumen += `📅 Fecha: *${datos.fecha ?? '—'}*\n`;
      if (datos.numero_factura) resumen += `🧾 #${datos.numero_factura}\n`;
      resumen += `\n*Productos:*\n`;
      datos.lineas.forEach((l, i) => {
        resumen += `\n${i + 1}. ${l.producto}\n   ${l.cantidad} × $${Number(l.costo_unitario).toFixed(2)}`;
      });
      if (datos.total) resumen += `\n\n💰 *Total:* $${Number(datos.total).toFixed(2)}`;
      resumen += `\n\n¿Confirmas el registro?`;

      await sendMessage(chatId, resumen, {
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Confirmar', callback_data: `confirm:${cacheKey}` },
            { text: '❌ Cancelar', callback_data: `cancel:${cacheKey}` },
          ]],
        },
      });
    } catch (e) {
      console.error('OCR error', e);
      const message = e instanceof Error ? e.message : String(e);
      await sendMessage(chatId, `❌ Error procesando la factura: ${message}`);
    }
    return;
  }

  const text = (msg.text ?? '').trim();
  if (!text) return;

  if (text.startsWith('/')) {
    await handleCommand(chatId, text, msg.from);
  } else {
    await consultaIA(chatId, text);
  }
}

async function handleCommand(chatId: number, text: string, from?: TgUser): Promise<void> {
  const parts = text.split(/\s+/);
  const cmd = parts[0].toLowerCase().split('@')[0];

  switch (cmd) {
    case '/start':
      await sendMessage(chatId,
        `👋 *Hola ${from?.first_name ?? ''}*\n\n` +
        `Soy el bot del sistema de máquinas dispensadoras.\n\n` +
        `📸 Envíame la *foto de una factura* y la registro automáticamente.\n\n` +
        `💬 Pregúntame cosas como:\n` +
        `  • _¿cuánto stock hay de Coca-Cola?_\n` +
        `  • _¿qué máquinas tienen poco stock?_\n` +
        `  • _¿cuánto vendió la M01 esta semana?_\n\n` +
        `Comandos:\n` +
        `  /stock — stock global\n` +
        `  /ventas — ventas del día\n` +
        `  /alertas — alertas activas\n` +
        `  /ayuda — ver más`,
      );
      // Guardar chat_id para enviar reportes después
      await prisma.configuracion.upsert({
        where: { clave: 'TELEGRAM_CHAT_ID' },
        update: { valor: String(chatId) },
        create: { clave: 'TELEGRAM_CHAT_ID', valor: String(chatId) },
      });
      break;

    case '/ayuda':
    case '/help':
      await sendMessage(chatId,
        `*Comandos:*\n` +
        `/stock [SKU o nombre] — stock\n` +
        `/ventas — ventas del día\n` +
        `/alertas — alertas activas\n` +
        `/maquinas — listar\n` +
        `/productos — catálogo\n\n` +
        `📸 *Foto de factura* → registro OCR automático.\n` +
        `💬 *Texto libre* → consulta IA con datos reales.`,
      );
      break;

    case '/stock': {
      const q = parts.slice(1).join(' ');
      const items = await prisma.bodegaStock.findMany({
        where: q ? { producto: { OR: [
          { sku: { contains: q, mode: 'insensitive' } },
          { nombre: { contains: q, mode: 'insensitive' } },
        ] } } : undefined,
        include: { producto: true },
        take: 30,
      });
      if (items.length === 0) {
        await sendMessage(chatId, q ? `Sin stock para "${q}"` : 'Bodega vacía');
        return;
      }
      let txt = `📦 *Stock en bodega${q ? ` — ${q}` : ''}:*\n\n`;
      for (const i of items) txt += `• ${i.producto.sku} ${i.producto.nombre}: *${i.cantidad}*\n`;
      await sendMessage(chatId, txt);
      break;
    }

    case '/ventas': {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const ag = await prisma.venta.aggregate({
        where: { fecha: { gte: start } },
        _sum: { total: true, ganancia: true },
        _count: true,
      });
      await sendMessage(chatId,
        `💰 *Ventas hoy*\n\n` +
        `Operaciones: ${ag._count}\n` +
        `Total: $${Number(ag._sum.total ?? 0).toFixed(2)}\n` +
        `Ganancia: $${Number(ag._sum.ganancia ?? 0).toFixed(2)}`,
      );
      break;
    }

    case '/alertas': {
      const al = await prisma.alerta.findMany({
        where: { estado: 'ACTIVA' },
        orderBy: { fecha: 'desc' },
        take: 20,
      });
      if (al.length === 0) { await sendMessage(chatId, '✅ Sin alertas activas.'); return; }
      let txt = `⚠️ *${al.length} alertas activas:*\n\n`;
      for (const a of al) txt += `• ${a.mensaje}\n`;
      await sendMessage(chatId, txt);
      break;
    }

    case '/maquinas': {
      const maqs = await prisma.maquina.findMany({ where: { deletedAt: null }, orderBy: { codigo: 'asc' } });
      let txt = `🤖 *Máquinas (${maqs.length}):*\n\n`;
      for (const m of maqs) txt += `• ${m.codigo} — ${m.nombre} (${m.empresa})\n`;
      await sendMessage(chatId, txt);
      break;
    }

    case '/productos': {
      const prods = await prisma.producto.findMany({
        where: { deletedAt: null, activo: true },
        orderBy: { nombre: 'asc' },
        take: 50,
      });
      let txt = `🛒 *Catálogo (${prods.length}):*\n\n`;
      for (const p of prods) txt += `• ${p.sku} ${p.nombre} — $${Number(p.precioVenta).toFixed(2)}\n`;
      await sendMessage(chatId, txt);
      break;
    }

    default:
      await sendMessage(chatId, 'No entendí. Usa /ayuda o pregúntame en lenguaje natural.');
  }
}

async function processCallback(cb: TgCallbackQuery): Promise<void> {
  const chatId = cb.message?.chat.id;
  if (!chatId || !cb.data) return;
  await answerCallbackQuery(cb.id);

  if (cb.data.startsWith('confirm:')) {
    const key = cb.data.split(':')[1];
    const cached = ocrCache.get(key);
    if (!cached) { await sendMessage(chatId, '❌ La factura expiró. Vuelve a enviar la foto.'); return; }
    try {
      const r = await registrarCompraDesdeOCR(cached.data);
      ocrCache.delete(key);
      await sendMessage(chatId,
        `✅ *Compra registrada* (${r.numero})\n` +
        `📦 ${r.lineas} líneas en bodega.\n` +
        (r.productosNuevos > 0 ? `🆕 ${r.productosNuevos} producto(s) nuevo(s).\n` : '') +
        `\nUsa /stock para ver el inventario.`,
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await sendMessage(chatId, `❌ Error al registrar: ${message}`);
    }
  } else if (cb.data.startsWith('cancel:')) {
    const key = cb.data.split(':')[1];
    ocrCache.delete(key);
    await sendMessage(chatId, '❌ Compra cancelada.');
  }
}

async function registrarCompraDesdeOCR(datos: FacturaOCR): Promise<{ numero: string; lineas: number; productosNuevos: number }> {
  // Resolver/crear proveedor
  let proveedorId: string | null = null;
  if (datos.proveedor) {
    const found = await prisma.proveedor.findFirst({
      where: { nombre: { equals: datos.proveedor.trim(), mode: 'insensitive' }, deletedAt: null },
    });
    proveedorId = found?.id ?? (await prisma.proveedor.create({
      data: { nombre: datos.proveedor.trim(), ruc: datos.ruc ?? undefined },
    })).id;
  }

  // Resolver/crear productos
  const lineasResueltas: { productoId: string; cantidad: number; costoUnitario: number; fechaCaducidad: Date | null }[] = [];
  let productosNuevos = 0;
  for (const l of datos.lineas) {
    const found = await prisma.producto.findFirst({
      where: { nombre: { equals: l.producto.trim(), mode: 'insensitive' }, deletedAt: null },
    });
    let productoId: string;
    if (found) {
      productoId = found.id;
    } else {
      const sku = await nuevoSkuAuto();
      const created = await prisma.producto.create({
        data: {
          sku,
          nombre: l.producto.trim(),
          categoria: 'Auto',
          precioCompra: l.costo_unitario,
          precioVenta: Math.round(l.costo_unitario * 1.5 * 100) / 100,
        },
      });
      productoId = created.id;
      productosNuevos++;
    }
    lineasResueltas.push({
      productoId,
      cantidad: l.cantidad,
      costoUnitario: l.costo_unitario,
      fechaCaducidad: l.fecha_caducidad ? new Date(l.fecha_caducidad) : null,
    });
  }

  const numero = await nuevoNumeroCompra();
  const subtotal = lineasResueltas.reduce((s, l) => s + l.cantidad * l.costoUnitario, 0);

  const compra = await prisma.$transaction(async (tx) => {
    const c = await tx.compra.create({
      data: {
        numero,
        fecha: datos.fecha ? new Date(datos.fecha) : new Date(),
        proveedorId,
        numeroFactura: datos.numero_factura ?? null,
        subtotal,
        total: subtotal,
        origen: 'OCR',
        detalles: {
          create: lineasResueltas.map((l) => ({
            productoId: l.productoId,
            cantidad: l.cantidad,
            costoUnitario: l.costoUnitario,
            subtotal: l.cantidad * l.costoUnitario,
            fechaCaducidad: l.fechaCaducidad,
          })),
        },
      },
    });
    for (const l of lineasResueltas) {
      await ingresarABodega(tx, l.productoId, l.cantidad, { tipo: 'compra', id: c.id }, undefined, `OCR ${numero}`);
    }
    return c;
  });

  return { numero: compra.numero, lineas: lineasResueltas.length, productosNuevos };
}

async function consultaIA(chatId: number, pregunta: string): Promise<void> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    await sendMessage(chatId, '❌ Consultas IA no configuradas.');
    return;
  }
  await sendMessage(chatId, '🤔 Consultando...');

  const [productos, inventario, maquinas, alertas] = await Promise.all([
    prisma.producto.findMany({ where: { deletedAt: null }, take: 200 }),
    prisma.bodegaStock.findMany({ include: { producto: true }, take: 200 }),
    prisma.maquina.findMany({
      where: { deletedAt: null },
      include: { stockMaquinas: { include: { producto: true } } },
    }),
    prisma.alerta.findMany({ where: { estado: 'ACTIVA' }, take: 20 }),
  ]);

  const contexto = {
    fecha_actual: new Date().toISOString().split('T')[0],
    productos: productos.map((p) => ({ sku: p.sku, nombre: p.nombre, precio_venta: p.precioVenta })),
    bodega: inventario.map((i) => ({ sku: i.producto.sku, nombre: i.producto.nombre, cantidad: i.cantidad })),
    maquinas: maquinas.map((m) => ({
      codigo: m.codigo,
      empresa: m.empresa,
      stock: m.stockMaquinas.map((s) => ({ producto: s.producto.nombre, cantidad: s.cantidad })),
    })),
    alertas_activas: alertas.map((a) => a.mensaje),
  };

  try {
    const client = new Anthropic({ apiKey });
    const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';
    const resp = await client.messages.create({
      model,
      max_tokens: 800,
      messages: [{
        role: 'user',
        content:
          `Eres el asistente de un sistema de máquinas dispensadoras. Responde breve, en español, con Markdown de Telegram. ` +
          `Usa SOLO los datos del JSON. Si no tienes el dato, dilo. No inventes números.\n\n` +
          `DATOS:\n${JSON.stringify(contexto)}\n\nPREGUNTA:\n${pregunta}`,
      }],
    });
    const block = resp.content.find((b) => b.type === 'text');
    if (!block || block.type !== 'text') throw new Error('respuesta vacía');
    await sendMessage(chatId, block.text);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await sendMessage(chatId, `❌ ${message}`);
  }
}

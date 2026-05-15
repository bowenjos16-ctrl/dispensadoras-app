/**
 * Lectura de facturas con Claude Vision.
 */
import Anthropic from '@anthropic-ai/sdk';

const PROMPT = `Eres un experto en lectura de facturas de proveedores.
Recibes la imagen de una factura y devuelves un JSON con esta forma exacta:

{
  "proveedor": "Nombre del proveedor",
  "ruc": "RUC/NIT si aparece",
  "fecha": "YYYY-MM-DD",
  "numero_factura": "número de la factura",
  "total": 0.00,
  "lineas": [
    {
      "producto": "nombre del producto",
      "cantidad": 0,
      "costo_unitario": 0.00,
      "fecha_caducidad": "YYYY-MM-DD o null"
    }
  ]
}

Reglas:
- Si un campo no aparece en la factura, usa null.
- "costo_unitario" siempre es el COSTO UNITARIO, no el subtotal.
- Si la factura muestra solo subtotales, calcula el unitario dividiendo.
- Devuelve SOLO el JSON, nada más, sin markdown ni explicación.`;

const VALID_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
type ValidMime = (typeof VALID_MIMES)[number];

export type LineaFactura = {
  producto: string;
  cantidad: number;
  costo_unitario: number;
  fecha_caducidad: string | null;
};
export type FacturaOCR = {
  proveedor: string | null;
  ruc: string | null;
  fecha: string | null;
  numero_factura: string | null;
  total: number | null;
  lineas: LineaFactura[];
};

export async function leerFactura(bytes: ArrayBuffer, mime: string): Promise<FacturaOCR> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurada');

  const safeMime: ValidMime = (VALID_MIMES as readonly string[]).includes(mime)
    ? (mime as ValidMime)
    : 'image/jpeg';

  const base64 = Buffer.from(bytes).toString('base64');
  const client = new Anthropic({ apiKey });
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';

  const resp = await client.messages.create({
    model,
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: safeMime, data: base64 } },
          { type: 'text', text: PROMPT },
        ],
      },
    ],
  });

  const block = resp.content.find((b) => b.type === 'text');
  if (!block || block.type !== 'text') throw new Error('Respuesta vacía de Claude');
  let text = block.text.trim();
  // Quitar fences markdown si vinieran
  text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(text) as FacturaOCR;
}

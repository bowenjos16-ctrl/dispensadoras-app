# 🥤 Sistema de Gestión de Máquinas Dispensadoras

Sistema web full-stack para administrar 6+ máquinas dispensadoras de snacks: bodega central, asignaciones a máquinas, ventas, reportes, alertas, y bot de Telegram con OCR de facturas usando IA.

## 🧱 Stack

- **Frontend + API:** Next.js 16 (App Router) + TypeScript + Tailwind 4
- **Base de datos:** PostgreSQL + Prisma 6
- **Auth:** JWT (cookies HttpOnly + bcrypt)
- **IA / OCR:** Claude (Anthropic SDK)
- **Bot:** Telegram Bot API (webhook)
- **Email:** Nodemailer (SMTP)
- **Deploy:** Railway

## 📦 Módulos

| Módulo | Descripción |
|---|---|
| 🛒 Productos | Catálogo con SKU, precios, stock mínimo |
| 🏢 Proveedores | Datos de proveedores |
| 🤖 Máquinas | 6 máquinas con empresa/dirección |
| 📥 Compras | Entrada a bodega + factura (OCR opcional) |
| 🚚 Asignaciones | Bodega → Máquina (descuenta bodega, suma máquina) |
| 💰 Ventas | Por máquina (descuenta stock máquina) |
| 📦 Inventario | Stock bodega + por máquina |
| 🔄 Movimientos | Log unificado de todas las operaciones |
| 📈 Reportes | Top productos, ventas por máquina/empresa |
| ⚠️ Alertas | Bajo stock, caducidad próxima |
| 💬 Telegram | Consultas IA + OCR facturas |

## 🚀 Setup local

### 1. Variables de entorno

```bash
cp .env.example .env
# Editar .env con tus valores reales
```

Variables clave:
- `DATABASE_URL` — connection string PostgreSQL
- `JWT_SECRET` — string aleatorio largo (mín 32 chars)
- `TELEGRAM_TOKEN` — token del bot (BotFather)
- `ANTHROPIC_API_KEY` — para OCR + chat IA
- `SMTP_*` — para enviar reportes por email

### 2. Instalación

```bash
npm install
npm run db:push      # crear tablas en la BD
npm run db:seed      # admin + 6 máquinas + productos demo
npm run dev          # arrancar servidor
```

Abrir [http://localhost:3000](http://localhost:3000) y hacer login con:
- **Email:** `bryanligabow@gmail.com`
- **Password:** `Admin1234!` (cambiar inmediatamente)

### 3. Configurar webhook de Telegram

```bash
TOKEN="tu-token"
URL="https://tu-app.railway.app/api/telegram/webhook"
SECRET="cualquier-string-aleatorio"

curl -X POST "https://api.telegram.org/bot${TOKEN}/setWebhook" \
  -d "url=${URL}" \
  -d "secret_token=${SECRET}"

# Y set la env var TELEGRAM_WEBHOOK_SECRET con el mismo valor
```

## 🏗️ Deploy a Railway

1. **Crear proyecto** en [railway.app](https://railway.app) → "Provision PostgreSQL".
2. **Conectar repo de GitHub** — Railway autodetecta Next.js.
3. **Variables de entorno** — copiar `.env.example` y rellenar con valores reales.
   - `DATABASE_URL` se autoinyecta desde el servicio Postgres (referenciar `${{Postgres.DATABASE_URL}}`).
4. **Deploy** — Railway corre `npm run build` y luego `npm start` automáticamente.
5. **Generar dominio** en Settings → Networking → Generate Domain.
6. **Inicializar BD** — desde Railway shell o local apuntando a la DB de Railway:
   ```bash
   DATABASE_URL="..." npm run db:push
   DATABASE_URL="..." npm run db:seed
   ```
7. **Configurar webhook Telegram** apuntando al dominio de Railway.

## 📁 Estructura

```
src/
├── app/
│   ├── (app)/              # Rutas protegidas (sidebar)
│   ├── api/                # REST API
│   └── login/
├── components/             # DataTable, Modal, Sidebar
├── lib/
│   ├── prisma.ts           # Singleton Prisma
│   ├── auth.ts             # JWT, bcrypt, cookies
│   ├── api.ts              # Helpers de respuesta
│   ├── stock.ts            # Servicios de stock (transaccional)
│   ├── numbering.ts        # Generadores de números
│   ├── telegram.ts         # Wrapper API Telegram
│   ├── telegramBot.ts      # Lógica del bot
│   └── ocr.ts              # Claude Vision para facturas
└── middleware.ts           # Protección de rutas
prisma/
├── schema.prisma
└── seed.ts
```

## 🔐 Auth y permisos

3 roles:
- **ADMIN** — acceso total
- **OPERADOR** — registrar compras, asignaciones, ventas
- **CONSULTA** — solo lectura

## 🤖 Bot de Telegram

### Comandos
- `/start`, `/stock [q]`, `/ventas`, `/alertas`, `/maquinas`, `/productos`, `/ayuda`

### Foto de factura
Mandas foto → IA lee → resumen → confirmas → registra en bodega + crea productos faltantes.

### Consultas en lenguaje natural
> "¿Cuánto stock hay de Coca-Cola?"
> "¿Qué máquinas tienen poco stock?"

## 🛣️ Roadmap

- [ ] RBAC completo (permisos por endpoint)
- [ ] Audit log automático
- [ ] Tests unit + integration
- [ ] WhatsApp (mismo patrón que Telegram)
- [ ] Reportes en PDF/Excel
- [ ] Backups automáticos
- [ ] Notificaciones push de alertas

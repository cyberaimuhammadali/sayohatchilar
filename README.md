# SayohatUz 🏔

O'zbekiston uchun ijtimoiy sayohat platformasi.
Joylarni kashf eting · Guruhlarga qo'shiling · Triplar tashkil qiling

---

## Texnik stack

| Qism | Texnologiya |
|------|------------|
| Web | Next.js 14 (App Router) |
| Mobil | React Native + Expo |
| Database | Supabase (PostgreSQL + PostGIS) |
| Auth | Supabase Auth (Email + Google OAuth) |
| Storage | Supabase Storage |
| Real-time | Supabase Realtime |
| Deploy (web) | Vercel |
| CI/CD | GitHub Actions |
| Notify | Telegram Bot |

---

## Boshlash (local development)

### 1. Talab qilinuvchi dasturlar

```bash
node --version   # v20+
pnpm --version   # v9+
# https://pnpm.io/installation
```

### 2. Repositoryni clone qiling

```bash
git clone https://github.com/your-org/sayohatuz.git
cd sayohatuz
pnpm install
```

### 3. Supabase sozlash

```bash
# Supabase CLI o'rnating
npm install -g supabase

# Local Supabase ishga tushiring (Docker kerak)
supabase start

# Migration ishlatish
supabase db push

# TypeScript types generatsiya
pnpm db:types
```

Local Supabase ishga tushgach terminalda ko'rsatiladigan qiymatlarni `.env.local` ga saqlang:
```
API URL: http://localhost:54321
anon key: eyJhbGci...
service_role key: eyJhbGci...
DB URL: postgresql://postgres:postgres@localhost:54322/postgres
```

### 4. Environment variables

```bash
cp .env.example .env.local
# .env.local faylini to'ldiring
```

### 5. Development server

```bash
pnpm dev
# Web: http://localhost:3000
```

---

## Supabase Cloud sozlash (production)

1. [supabase.com](https://supabase.com) → New project yarating
2. **Settings → API** dan URL va key larni oling
3. **Authentication → Providers → Google** ni yoqing
4. **SQL Editor** da migration faylni ishlatish:
   ```
   supabase/migrations/001_initial.sql
   ```
5. **Storage → New bucket** — quyidagilarni yarating:
   - `avatars` (public)
   - `place-photos` (public)
   - `post-media` (public)
   - `group-assets` (public)
   - `trip-covers` (public)

---

## Vercel Deploy sozlash

```bash
# Vercel CLI o'rnating
npm install -g vercel

# Login
vercel login

# Loyihani ulash
cd apps/web
vercel link

# Project ID ni oling
vercel env pull
```

---

## GitHub Actions + Telegram Notify

### Telegram Bot yaratish

1. Telegramda `@BotFather` ga yozing
2. `/newbot` buyrug'ini yuboring
3. Bot token ni saqlang: `1234567890:AAF...`
4. Bot ga `/start` yuboring
5. Chat ID olish: `@userinfobot` ga yozing

### GitHub Secrets yuklash

```bash
# GitHub CLI o'rnating
# https://cli.github.com

gh auth login

# .env.local ni to'ldiring, keyin:
bash scripts/setup-github-secrets.sh
```

Yoki GitHub → Settings → Secrets & variables → Actions ga qo'lda kiriting:

| Secret | Qayerdan olish |
|--------|---------------|
| `SUPABASE_DB_URL` | Supabase → Settings → Database |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API |
| `SUPABASE_PROJECT_ID` | Supabase → Settings → General |
| `VERCEL_TOKEN` | vercel.com → Settings → Tokens |
| `VERCEL_ORG_ID` | vercel.com → Settings → General |
| `VERCEL_PROJECT_ID` | vercel project settings |
| `TELEGRAM_BOT_TOKEN` | @BotFather |
| `TELEGRAM_CHAT_ID` | @userinfobot |

### Deploy jarayoni

```
git push origin main
       ↓
GitHub Actions ishga tushadi
       ↓
1. Lint + Type check + Test
2. Supabase migration (DB push)
3. TypeScript types generatsiya
4. Vercel build + deploy
       ↓
✅ Telegram: "Deploy muvaffaqiyatli!"
❌ Telegram: "Deploy XATO!" + xato havolasi
```

---

## Loyiha tuzilishi

```
sayohatuz/
├── apps/
│   ├── web/                    ← Next.js 14
│   │   └── src/
│   │       ├── app/            ← App Router (pages + API routes)
│   │       ├── components/     ← UI komponentlar
│   │       └── lib/            ← hooks, store, utils
│   └── mobile/                 ← React Native + Expo
├── packages/
│   ├── shared/                 ← Umumiy TypeScript types
│   └── ui/                     ← Umumiy komponentlar
├── supabase/
│   ├── migrations/             ← SQL migration fayllar
│   └── config.toml             ← Supabase local config
├── scripts/
│   └── setup-github-secrets.sh
├── .github/
│   └── workflows/
│       ├── deploy.yml          ← Main deploy + notify
│       └── preview.yml         ← PR preview deploy
├── .env.example
└── turbo.json
```

---

## Asosiy buyruqlar

```bash
pnpm dev          # Barcha applarni development rejimda ishga tushirish
pnpm build        # Production build
pnpm lint         # Lint tekshirish
pnpm db:migrate   # Supabase migration ishlatish
pnpm db:types     # TypeScript types yangilash
pnpm db:seed      # Test ma'lumotlarni yuklash
```

---

## Litsenziya

MIT © SayohatUz Team

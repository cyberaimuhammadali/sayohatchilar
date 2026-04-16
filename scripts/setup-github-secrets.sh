#!/bin/bash
# scripts/setup-github-secrets.sh
# GitHub CLI orqali barcha secretlarni bir marta yuklash
# Ishlatish: bash scripts/setup-github-secrets.sh
#
# Talab: gh CLI o'rnatilgan va login qilingan bo'lishi kerak
#   brew install gh && gh auth login

set -e

REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || echo "")
if [ -z "$REPO" ]; then
  echo "❌ GitHub repo topilmadi. 'gh auth login' qiling."
  exit 1
fi

echo "🔐 SayohatUz GitHub Secrets sozlash"
echo "📦 Repo: $REPO"
echo ""

# .env.local dan qiymatlarni o'qish
if [ ! -f ".env.local" ]; then
  echo "❌ .env.local topilmadi. .env.example dan nusxa oling."
  exit 1
fi

source .env.local

set_secret() {
  local name=$1
  local value=$2
  if [ -z "$value" ]; then
    echo "⚠️  $name — bo'sh, o'tkazildi"
    return
  fi
  echo "$value" | gh secret set "$name" --repo "$REPO"
  echo "✅ $name — saqlandi"
}

echo "── Supabase ──────────────────────────────"
set_secret "SUPABASE_DB_URL"          "$SUPABASE_DB_URL"
set_secret "SUPABASE_SERVICE_ROLE_KEY" "$SUPABASE_SERVICE_ROLE_KEY"
set_secret "SUPABASE_PROJECT_ID"      "$SUPABASE_PROJECT_ID"

echo ""
echo "── Vercel ────────────────────────────────"
set_secret "VERCEL_TOKEN"      "$VERCEL_TOKEN"
set_secret "VERCEL_ORG_ID"     "$VERCEL_ORG_ID"
set_secret "VERCEL_PROJECT_ID" "$VERCEL_PROJECT_ID"

echo ""
echo "── Telegram ──────────────────────────────"
set_secret "TELEGRAM_BOT_TOKEN" "$TELEGRAM_BOT_TOKEN"
set_secret "TELEGRAM_CHAT_ID"   "$TELEGRAM_CHAT_ID"

echo ""
echo "── Turborepo Cache (ixtiyoriy) ───────────"
set_secret "TURBO_TOKEN" "$TURBO_TOKEN"
set_secret "TURBO_TEAM"  "$TURBO_TEAM"

echo ""
echo "✅ Barcha secretlar saqlandi!"
echo "🔗 https://github.com/$REPO/settings/secrets/actions"

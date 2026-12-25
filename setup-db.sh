#!/bin/bash
# Database setup script - run after connecting Prisma to project

# Fail fast on errors, undefined variables, and pipeline failures
set -euo pipefail

echo "📥 Pulling environment variables..."
vercel env pull .env.local --yes

echo "🔧 Generating Prisma client..."
npx prisma7 generate

echo "🗄️ Pushing schema to database..."
npx prisma7 db push

echo "🌱 Seeding database..."
npm run db:seed

echo "✅ Database setup complete!"
echo "🚀 You can now run: npm run dev"

import { NextResponse } from 'next/server';
import { db } from '@/prisma/db';
import { hasDatabaseUrl } from '@/lib/database-url';
import { requireAdmin } from '@/lib/admin-auth';

// Database initialization endpoint - creates all tables
// Admin-only; disabled in production unless ALLOW_API_INIT_DB=1
export async function POST() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_API_INIT_DB !== '1'
  ) {
    return NextResponse.json(
      { error: 'init-db disabled in production' },
      { status: 403 }
    );
  }

  try {
    // Check if a database URL is configured
    if (!hasDatabaseUrl()) {
      return NextResponse.json(
        {
          message: 'DATABASE_URL environment variable not found',
          status: 'error',
        },
        { status: 500 }
      );
    }

    // Execute each CREATE TABLE statement separately
    // Prisma doesn't support multiple statements in one call
    const sqlStatements = [
      // User table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "User" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT,
        "email" TEXT UNIQUE,
        "emailVerified" TIMESTAMP(3),
        "image" TEXT,
        "dateOfBirth" TIMESTAMP(3),
        "anniversaryDate" TIMESTAMP(3),
        "profilePicture" TEXT,
        "apiKey" TEXT NOT NULL DEFAULT 'key123',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,

      // Account table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "Account" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "type" TEXT NOT NULL,
        "provider" TEXT NOT NULL,
        "providerAccountId" TEXT NOT NULL,
        "refresh_token" TEXT,
        "access_token" TEXT,
        "expires_at" INTEGER,
        "token_type" TEXT,
        "scope" TEXT,
        "id_token" TEXT,
        "session_state" TEXT,
        CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "Account_provider_providerAccountId_key" UNIQUE ("provider", "providerAccountId")
      )`,

      // Session table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "Session" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "sessionToken" TEXT NOT NULL UNIQUE,
        "userId" TEXT NOT NULL,
        "expires" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,

      // VerificationToken table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "VerificationToken" (
        "identifier" TEXT NOT NULL,
        "token" TEXT NOT NULL UNIQUE,
        "expires" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "VerificationToken_identifier_token_key" UNIQUE ("identifier", "token")
      )`,

      // brands table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "brands" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT NOT NULL,
        "logoUrl" TEXT NOT NULL,
        "website" TEXT NOT NULL,
        "description" TEXT,
        "category" TEXT NOT NULL,
        "actionUrl" TEXT,
        "actionType" TEXT,
        "actionLabel" TEXT,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,

      // brand_partnerships table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "brand_partnerships" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "brandAId" TEXT NOT NULL,
        "brandBId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "brand_partnerships_brandAId_fkey" FOREIGN KEY ("brandAId") REFERENCES "brands" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "brand_partnerships_brandBId_fkey" FOREIGN KEY ("brandBId") REFERENCES "brands" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "brand_partnerships_brandAId_brandBId_key" UNIQUE ("brandAId", "brandBId")
      )`,

      // benefits table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "benefits" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "brandId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "termsAndConditions" TEXT,
        "termsUrl" TEXT,
        "redemptionMethod" TEXT NOT NULL,
        "promoCode" TEXT,
        "url" TEXT,
        "validityType" TEXT NOT NULL,
        "validityDuration" INTEGER,
        "isFree" BOOLEAN NOT NULL DEFAULT true,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "lastChecked" TIMESTAMP(3),
        "verified" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "benefits_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,

      // custom_memberships table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "custom_memberships" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "icon" TEXT NOT NULL DEFAULT '/images/brands/restaurant.svg',
        "type" TEXT NOT NULL DEFAULT 'free',
        "cost" TEXT,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "custom_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,

      // custom_benefits table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "custom_benefits" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "customMembershipId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "termsAndConditions" TEXT,
        "termsUrl" TEXT,
        "redemptionMethod" TEXT NOT NULL,
        "promoCode" TEXT,
        "url" TEXT,
        "validityType" TEXT NOT NULL,
        "validityDuration" INTEGER,
        "isFree" BOOLEAN NOT NULL DEFAULT true,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "custom_benefits_customMembershipId_fkey" FOREIGN KEY ("customMembershipId") REFERENCES "custom_memberships" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,

      // user_memberships table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "user_memberships" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "brandId" TEXT,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "remindEnabled" BOOLEAN NOT NULL DEFAULT true,
        "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "customMembershipId" TEXT,
        CONSTRAINT "user_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "user_memberships_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "user_memberships_customMembershipId_fkey" FOREIGN KEY ("customMembershipId") REFERENCES "custom_memberships" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "user_memberships_userId_brandId_key" UNIQUE ("userId", "brandId"),
        CONSTRAINT "user_memberships_userId_customMembershipId_key" UNIQUE ("userId", "customMembershipId")
      )`,

      // notifications table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "notifications" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "benefitId" TEXT,
        "type" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "message" TEXT NOT NULL,
        "isRead" BOOLEAN NOT NULL DEFAULT false,
        "scheduledFor" TIMESTAMP(3),
        "sentAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "notifications_benefitId_fkey" FOREIGN KEY ("benefitId") REFERENCES "benefits" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,

      // used_benefits table
      db.raw.sql`CREATE TABLE IF NOT EXISTS "used_benefits" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "benefitId" TEXT NOT NULL,
        "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "used_benefits_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "used_benefits_benefitId_fkey" FOREIGN KEY ("benefitId") REFERENCES "benefits" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "used_benefits_userId_benefitId_key" UNIQUE ("userId", "benefitId")
      )`,

      // additional_birthdays (family / other DOBs)
      db.raw.sql`CREATE TABLE IF NOT EXISTS "additional_birthdays" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "label" TEXT NOT NULL,
        "dateOfBirth" TIMESTAMP(3) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "additional_birthdays_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,
    ];

    // Execute each statement individually
    for (const sql of sqlStatements) {
      await db.execute(sql.affectedCount().build());
    }

    // Additive upgrades for DBs created before verification/remind columns existed
    // (CREATE TABLE IF NOT EXISTS does not alter existing tables)
    const alterStatements = [
      db.raw
        .sql`ALTER TABLE "benefits" ADD COLUMN IF NOT EXISTS "lastChecked" TIMESTAMP(3)`,
      db.raw
        .sql`ALTER TABLE "benefits" ADD COLUMN IF NOT EXISTS "verified" BOOLEAN NOT NULL DEFAULT false`,
      db.raw
        .sql`ALTER TABLE "user_memberships" ADD COLUMN IF NOT EXISTS "remindEnabled" BOOLEAN NOT NULL DEFAULT true`,
      db.raw
        .sql`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyEmail" BOOLEAN NOT NULL DEFAULT true`,
      db.raw
        .sql`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyPush" BOOLEAN NOT NULL DEFAULT true`,
      db.raw
        .sql`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifySms" BOOLEAN NOT NULL DEFAULT false`,
      db.raw
        .sql`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT`,
      db.raw.sql`CREATE TABLE IF NOT EXISTS "push_subscriptions" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "endpoint" TEXT NOT NULL,
        "p256dh" TEXT NOT NULL,
        "auth" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "push_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,
      db.raw
        .sql`CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint")`,
      db.raw
        .sql`CREATE INDEX IF NOT EXISTS "push_subscriptions_userId_idx" ON "push_subscriptions"("userId")`,
    ];
    for (const sql of alterStatements) {
      await db.execute(sql.affectedCount().build());
    }

    return NextResponse.json({
      message: 'Database initialized successfully',
      status: 'success',
      tables: [
        'User',
        'Account',
        'Session',
        'VerificationToken',
        'brands',
        'brand_partnerships',
        'benefits',
        'custom_memberships',
        'custom_benefits',
        'user_memberships',
        'notifications',
        'used_benefits',
        'additional_birthdays',
      ],
    });
  } catch (error) {
    console.error('Database initialization error:', error);

    return NextResponse.json(
      {
        message: 'Failed to initialize database',
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// GET endpoint to check if this API is available
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  return NextResponse.json({
    message:
      'Database initialization endpoint. Send POST request to initialize database.',
    status: 'ready',
    hasDatabase: hasDatabaseUrl(),
  });
}

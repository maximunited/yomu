// Script to initialize Vercel Postgres database schema
// Run with: node scripts/init-vercel-db.js

const { execSync } = require('child_process');

console.log('🔄 Initializing Vercel Postgres database...');

try {
  // Apply the committed migrations with the DATABASE_URL from .env.local
  execSync('npm run db:migrate', {
    stdio: 'inherit',
    env: { ...process.env },
  });

  console.log('✅ Database schema initialized successfully!');
  console.log('\n📝 Next step: Run seeding if needed');
  console.log('   node scripts/seed.js');
} catch (error) {
  console.error('❌ Failed to initialize database:', error.message);
  process.exit(1);
}

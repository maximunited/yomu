#!/usr/bin/env node
/**
 * Fails when generated Prisma files are out of date (no database needed):
 *   1. src/prisma/contract.* must match what prisma/schema.prisma emits
 *   2. a committed migration must lead to that contract
 *
 * Usage: npm run prisma:check
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const contractDir = path.join(root, 'src', 'prisma');
const migrationsDir = path.join(root, 'migrations', 'app');
const prismaBin = path.join(root, 'node_modules', '.bin', 'prisma');
const errors = [];

// Inside the project so the CLI can resolve the type packages
const cacheDir = path.join(root, 'node_modules', '.cache');
fs.mkdirSync(cacheDir, { recursive: true });
const outDir = fs.mkdtempSync(path.join(cacheDir, 'prisma-contract-'));
try {
  execSync(
    `"${prismaBin}" contract emit --quiet --output-path "${outDir}"`,
    // Output is attached to the error if the command fails
    { cwd: root, stdio: 'pipe' }
  );

  for (const file of ['contract.json', 'contract.d.ts']) {
    const emitted = fs.readFileSync(path.join(outDir, file));
    const committed = fs.readFileSync(path.join(contractDir, file));
    if (!emitted.equals(committed)) {
      errors.push(`src/prisma/${file} is stale. Run: npm run prisma:contract`);
    }
  }

  const { storage } = JSON.parse(
    fs.readFileSync(path.join(outDir, 'contract.json'), 'utf8')
  );
  const targets = fs
    .readdirSync(migrationsDir)
    .map((dir) => path.join(migrationsDir, dir, 'migration.json'))
    .filter((file) => fs.existsSync(file))
    .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')).to);
  if (!targets.includes(storage.storageHash)) {
    errors.push(
      'No migration leads to the current schema. Run: npx prisma migration plan --name <what-changed>'
    );
  }
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}

if (errors.length > 0) {
  errors.forEach((error) => console.error(`❌ ${error}`));
  process.exit(1);
}
console.log('✅ Prisma contract and migrations match prisma/schema.prisma');

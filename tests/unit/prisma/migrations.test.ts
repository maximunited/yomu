import fs from 'fs';
import path from 'path';

import contract from '@/prisma/contract.json';

const migrationsDir = path.join(process.cwd(), 'migrations/app');

describe('prisma migrations', () => {
  const baseline = fs
    .readdirSync(migrationsDir)
    .find((name) => name.endsWith('_baseline'))!;
  const read = (file: string) =>
    fs.readFileSync(path.join(migrationsDir, baseline, file), 'utf8');

  it('starts from an empty database', () => {
    expect(JSON.parse(read('migration.json')).from).toBeNull();
  });

  it('creates every table in the contract', () => {
    const { models } = contract.domain.namespaces.public;
    const created = read('ops.json').match(/CREATE TABLE/g) ?? [];
    expect(created).toHaveLength(Object.keys(models).length);
  });

  // Clerk owns credentials; the column was dropped in 20260814010000
  it('does not bring back the legacy User.password column', () => {
    expect(read('ops.json')).not.toMatch(/password/i);
    expect(contract.domain.namespaces.public.models.User).not.toHaveProperty(
      'fields.password'
    );
  });
});

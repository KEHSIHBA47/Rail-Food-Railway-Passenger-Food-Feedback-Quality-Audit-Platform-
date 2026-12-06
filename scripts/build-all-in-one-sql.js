// Regenerates supabase/all_in_one_setup.sql from supabase/migrations/*.sql (in order).
// Usage: node scripts/build-all-in-one-sql.js
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'supabase', 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
let out = `-- =====================================================================
-- This file is generated from the files in supabase/migrations/ in order.
-- You can paste THIS ONE FILE into the Supabase SQL Editor instead of
-- running the migration files one by one. (Running both is also safe:
-- every statement is written to be re-runnable.)
-- =====================================================================
`;
for (const f of files) {
  out += `\n\n-- >>>>> supabase/migrations/${f}\n` + readFileSync(join(dir, f), 'utf8');
}
writeFileSync(join(process.cwd(), 'supabase', 'all_in_one_setup.sql'), out);
console.log(`Wrote supabase/all_in_one_setup.sql from ${files.length} migrations.`);

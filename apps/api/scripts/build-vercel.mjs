import { build } from 'esbuild';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const apiRoot = resolve(__dirname, '..');
const sharedEntry = resolve(apiRoot, '../../packages/shared/src/index.ts');

await build({
  entryPoints: [resolve(apiRoot, 'src/index.ts')],
  outfile: resolve(apiRoot, 'dist/index.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  sourcemap: false,
  alias: {
    '@sports-ghuru/shared': sharedEntry,
  },
  external: [
    'express',
    '@prisma/client',
    '.prisma/client',
    'bcryptjs',
    'compression',
    'cookie-parser',
    'cors',
    'dotenv',
    'express-rate-limit',
    'helmet',
    'jsonwebtoken',
    'zod',
    'zod/*',
  ],
});

console.log('Bundled apps/api/dist/index.cjs for Vercel.');

import * as fs from 'fs';
import * as path from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require('module');

const candidatePaths = [
  path.join(__dirname, '..', 'backend', 'node_modules'),
  path.join(process.cwd(), 'backend', 'node_modules'),
].filter((p) => fs.existsSync(p));

if (candidatePaths.length > 0) {
  process.env.NODE_PATH = [
    ...candidatePaths,
    process.env.NODE_PATH || '',
  ]
    .filter(Boolean)
    .join(path.delimiter);
  Module._initPaths();
}

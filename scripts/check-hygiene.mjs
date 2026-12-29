import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const CHECK_DIRS = ['src', 'scripts'];
const CHECK_FILES = ['index.html', 'vite.config.ts', 'tsconfig.json', 'README.md'];
const TEXT_EXTS = new Set(['.ts', '.tsx', '.css', '.html', '.json', '.md', '.mjs', '.js']);

const SECRET_PATTERNS = [
  /\.clasprc\.json/i,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AIza[0-9A-Za-z\-_]{35}/,
  /ya29\.[0-9A-Za-z\-_]+/,
  /ws_(adm|vwr)_[a-f0-9]{16,}/i,
  /-----BEGIN (RSA |EC )?PRIVATE KEY-----/
];

// Matches disallowed non-ASCII characters (em-dash, en-dash, smart quotes, emojis, etc.)
const NON_ASCII_RE = /[^\x09\x0A\x0D\x20-\x7E]/;

const issues = [];

function checkFile(filePath, skipDocMentionCheck = false) {
  const rel = path.relative(rootDir, filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    if (NON_ASCII_RE.test(line)) {
      const match = line.match(/[^\x09\x0A\x0D\x20-\x7E]/);
      const code = match ? 'U+' + match[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0') : 'NON-ASCII';
      issues.push(`[ASCII] ${rel}:${idx + 1} contains non-ASCII char (${code})`);
    }
    SECRET_PATTERNS.forEach((re) => {
      // Allow documentation/check script to mention filename .clasprc.json only in warnings
      if (skipDocMentionCheck && re.source === '\\.clasprc\\.json') return;
      if (re.test(line)) {
        issues.push(`[SECRET] ${rel}:${idx + 1} matched forbidden pattern ${re}`);
      }
    });
  });
}

function walkDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full);
    } else if (TEXT_EXTS.has(path.extname(entry.name))) {
      const isSelf = path.basename(full) === 'check-hygiene.mjs';
      checkFile(full, isSelf);
    }
  }
}

for (const dir of CHECK_DIRS) {
  walkDir(path.join(rootDir, dir));
}
for (const file of CHECK_FILES) {
  const full = path.join(rootDir, file);
  if (fs.existsSync(full)) {
    checkFile(full, file === 'SYNC_HANDOFF.md');
  }
}

if (issues.length > 0) {
  console.error('Hygiene check FAILED:');
  issues.forEach((i) => console.error('  - ' + i));
  process.exit(1);
}

console.log('Hygiene check PASSED: 0 emoji, 0 em-dash, 0 non-ASCII, 0 secret leaks.');

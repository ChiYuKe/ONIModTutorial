import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const failures = [];

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', '.vitepress'].includes(entry.name)) return [];
      return walk(full);
    }
    return [full];
  });
}

function slug(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function findTarget(sourceFile, target) {
  const [filePart, fragment] = target.split('#', 2);
  if (!filePart) return { file: sourceFile, fragment };
  const resolved = filePart.startsWith('/')
    ? path.join(root, 'public', filePart.slice(1))
    : path.resolve(path.dirname(sourceFile), filePart);
  const candidates = path.extname(resolved)
    ? [resolved]
    : [resolved, `${resolved}.md`, path.join(resolved, 'index.md')];
  return { file: candidates.find(candidate => fs.existsSync(candidate)), fragment };
}

for (const sourceFile of walk(root).filter(file => file.endsWith('.md'))) {
  const content = fs.readFileSync(sourceFile, 'utf8');
  const targets = [
    ...content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g),
    ...content.matchAll(/href=["']([^"']+)["']/g)
  ];
  for (const match of targets) {
    const target = match[1].trim();
    if (!target || target.startsWith('http://') || target.startsWith('https://') || target.startsWith('mailto:') || target.startsWith('javascript:')) continue;
    const result = findTarget(sourceFile, target);
    if (!result.file) {
      failures.push(`${path.relative(root, sourceFile)} -> ${target}`);
      continue;
    }
    if (result.fragment) {
      const targetContent = fs.readFileSync(result.file, 'utf8');
      const ids = new Set([...targetContent.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]));
      const headings = new Set([...targetContent.matchAll(/^#{1,6}\s+(.+)$/gm)].map(match => slug(match[1])));
      if (!ids.has(result.fragment) && !headings.has(result.fragment.toLowerCase())) {
        failures.push(`${path.relative(root, sourceFile)} -> missing anchor ${target}`);
      }
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log('Checked local Markdown links and anchors.');

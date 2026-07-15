import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parse } from 'yaml';

const root = process.cwd();
const failures = [];

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', '.vitepress', 'bin', 'obj'].includes(entry.name)) return [];
      return walk(full);
    }
    return [full];
  });
}

const markdownFiles = walk(root).filter(file => file.endsWith('.md'));
for (const file of markdownFiles) {
  if (fs.statSync(file).size === 0) failures.push(`Empty Markdown page: ${path.relative(root, file)}`);
}

const versionSensitivePages = [
  'development-environment.md',
  'dnspy-analysis.md',
  'csharp-basics.md',
  'csharp-basics-reference.md',
  'harmony-reference.md',
  'first-mod-tutorial.md',
  'mod-structure.md',
  'version-compatibility.md',
  'content/buildings.md',
  'content/items.md',
  'content/localization.md',
  'content/mod-packaging.md',
  'content/recipes.md',
  'content/research.md'
];
for (const relative of versionSensitivePages) {
  const file = path.join(root, relative);
  const content = fs.readFileSync(file, 'utf8');
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) {
    failures.push(`Missing frontmatter in version-sensitive page: ${relative}`);
    continue;
  }
  const frontmatter = parse(frontmatterMatch[1]) || {};
  for (const key of ['testedGameBuild', 'targetFramework', 'apiVersion', 'lastVerified']) {
    if (!Object.hasOwn(frontmatter, key)) failures.push(`Missing ${key} in ${relative}`);
  }
  if (frontmatter.targetFramework !== 'netstandard2.1') failures.push(`Unexpected targetFramework in ${relative}`);
  if (frontmatter.apiVersion !== 2) failures.push(`Unexpected apiVersion in ${relative}`);
  if (!content.includes('::: info 验证环境')) failures.push(`Missing verification notice in ${relative}`);
}

for (const file of markdownFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(/```(?:yaml|yml)\s*\r?\n([\s\S]*?)\r?\n```/g)) {
    try {
      parse(match[1]);
    } catch (error) {
      failures.push(`Invalid YAML code block in ${path.relative(root, file)}: ${error.message}`);
    }
    if (/requiredDlcId\s*:|supportedContent\s*:\s*ALL/.test(match[1])) {
      failures.push(`Deprecated modern metadata in YAML code block: ${path.relative(root, file)}`);
    }
  }
}

const config = fs.readFileSync(path.join(root, '.vitepress', 'config.mts'), 'utf8');
for (const match of config.matchAll(/link:\s*['"]([^'"]+)['"]/g)) {
  const route = match[1];
  if (!route.startsWith('/')) continue;
  const relative = route.slice(1);
  const candidates = [
    path.join(root, `${relative}.md`),
    path.join(root, relative, 'index.md'),
    path.join(root, `${relative}.html`)
  ];
  if (!candidates.some(candidate => fs.existsSync(candidate))) {
    failures.push(`Navigation target does not exist: ${route}`);
  }
}

const metadataRoots = [
  path.join(root, 'template-source'),
  path.join(root, 'examples')
];
for (const directory of metadataRoots) {
  for (const file of walk(directory).filter(candidate => /^(mod_info|mod)\.yaml$/.test(path.basename(candidate)))) {
    const data = parse(fs.readFileSync(file, 'utf8')) || {};
    const name = path.basename(file);
    if (name === 'mod_info.yaml') {
      if (Object.hasOwn(data, 'supportedContent')) failures.push(`Deprecated supportedContent in ${path.relative(root, file)}`);
      if (data.APIVersion !== 2) failures.push(`Missing APIVersion: 2 in ${path.relative(root, file)}`);
      if (!Number.isInteger(data.minimumSupportedBuild)) failures.push(`minimumSupportedBuild must be an integer in ${path.relative(root, file)}`);
      if (typeof data.version !== 'string') failures.push(`Missing string version in ${path.relative(root, file)}`);
      for (const key of ['requiredDlcIds', 'forbiddenDlcIds']) {
        if (Object.hasOwn(data, key) && !Array.isArray(data[key])) failures.push(`${key} must be a list in ${path.relative(root, file)}`);
      }
    }
    if (name === 'mod.yaml') {
      for (const forbidden of ['version', 'requiredDlcId', 'dependencies']) {
        if (Object.hasOwn(data, forbidden)) failures.push(`Invalid ${forbidden} in ${path.relative(root, file)}`);
      }
      for (const required of ['title', 'description', 'staticID']) {
        if (typeof data[required] !== 'string') failures.push(`Missing ${required} in ${path.relative(root, file)}`);
      }
    }
  }
}

const forbiddenModernPatterns = [
  /requiredDlcId\s*:/,
  /supportedContent:\s*ALL/
];
for (const file of [...walk(path.join(root, 'examples')), ...walk(path.join(root, 'template-source'))].filter(file => file.endsWith('.yaml'))) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of forbiddenModernPatterns) {
    if (pattern.test(content)) failures.push(`Deprecated metadata pattern in ${path.relative(root, file)}: ${pattern}`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`Checked ${markdownFiles.length} Markdown pages and template/example metadata.`);

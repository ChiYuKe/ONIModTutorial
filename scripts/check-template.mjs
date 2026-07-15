import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import AdmZip from 'adm-zip';

const root = process.cwd();
const sourceRoot = path.join(root, 'template-source', 'ONIModTemplate');
const archivePath = path.join(root, 'public', 'templates', 'ONIModTemplate.zip');
const failures = [];

if (!fs.existsSync(archivePath)) failures.push(`Template archive does not exist: ${archivePath}`);
if (!fs.existsSync(sourceRoot)) failures.push(`Template source does not exist: ${sourceRoot}`);

if (!failures.length) {
  const archive = new AdmZip(archivePath);
  for (const name of ['mod.yaml', 'mod_info.yaml']) {
    const sourcePath = path.join(sourceRoot, name);
    const entry = archive.getEntry(name);
    if (!entry) {
      failures.push(`Template archive is missing ${name}`);
      continue;
    }
    const source = fs.readFileSync(sourcePath, 'utf8').replace(/\r\n/g, '\n').trim();
    const packaged = entry.getData().toString('utf8').replace(/\r\n/g, '\n').trim();
    if (source !== packaged) failures.push(`Template archive is out of sync with source for ${name}`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log('Checked template archive against template-source/ONIModTemplate.');

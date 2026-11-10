const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const zipPath = path.resolve('AyuSwar_AI_Evidence_Package.zip');
const extractDir = path.resolve('tmp_zip_verification');

if (fs.existsSync(extractDir)) fs.rmSync(extractDir, { recursive: true, force: true });
fs.mkdirSync(extractDir, { recursive: true });

console.log('Extracting ZIP using PowerShell Expand-Archive...');
execSync(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`);

console.log('Reading MANIFEST.sha256...');
const manifestText = fs.readFileSync(path.join(extractDir, 'MANIFEST.sha256'), 'utf8');
const lines = manifestText.trim().split(/\r?\n/);

let passCount = 0;
let failCount = 0;

for (const line of lines) {
  const parts = line.split(/\s+/);
  if (parts.length < 2) continue;
  const expectedHash = parts[0];
  const relPath = parts.slice(1).join(' ');
  const filePath = path.join(extractDir, relPath);

  if (!fs.existsSync(filePath)) {
    console.error('MISSING FILE:', relPath);
    failCount++;
    continue;
  }

  const buf = fs.readFileSync(filePath);
  const actualHash = crypto.createHash('sha256').update(buf).digest('hex');
  if (actualHash === expectedHash) {
    passCount++;
  } else {
    console.error('CHECKSUM MISMATCH:', relPath, 'expected:', expectedHash, 'actual:', actualHash);
    failCount++;
  }
}

console.log(`Integrity check completed: ${passCount} files verified, ${failCount} failures.`);

fs.rmSync(extractDir, { recursive: true, force: true });
console.log('Temporary verification directory cleaned up.');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('ZIP INTEGRITY 100% VERIFIED!');
}


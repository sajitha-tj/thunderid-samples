// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Runs the bank API, the portal, Sample Email and the sample Personal Agent's host together (run npm install
// first). Ctrl+C stops them all, and if one exits the others stop.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

// The sample's .env holds the settings of every service, which they inherit.
const envFile = join(root, '.env');
if (!existsSync(envFile)) {
  console.error('The sample has no .env. Run npm run setup first (see the README).');
  process.exit(1);
}
process.loadEnvFile(envFile);

const services = [
  { name: 'backend', color: 36, cwd: 'backend', args: ['start'] },
  { name: 'portal ', color: 35, cwd: 'bank-portal', args: ['run', 'dev'] },
  { name: 'email  ', color: 33, cwd: 'smtp-server', args: ['start'] },
  { name: 'agent  ', color: 32, cwd: 'personal-agent', command: process.execPath, args: ['host.mjs'] },
];

const children = [];
let stopping = false;

function stopAll(code) {
  if (stopping) {
    return;
  }
  stopping = true;
  for (const child of children) {
    child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 500);
}

for (const service of services) {
  const child = spawn(service.command ?? npm, service.args, { cwd: join(root, service.cwd), env: process.env });
  const prefix = `\x1b[${service.color}m[${service.name}]\x1b[0m `;
  const relay = (stream, target) => {
    let pending = '';
    stream.on('data', (chunk) => {
      pending += chunk;
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        target.write(`${prefix}${line}\n`);
      }
    });
  };
  relay(child.stdout, process.stdout);
  relay(child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (!stopping) {
      console.log(`${prefix}exited with code ${code}; stopping the others`);
      stopAll(code ?? 1);
    }
  });
  children.push(child);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

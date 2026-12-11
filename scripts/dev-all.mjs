import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const VITE_BIN = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const children = [];
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    try {
      child.kill();
    } catch {
      // Ignore already exited child
    }
  }
  process.exit(exitCode);
}

function launch(label, command, args, options = {}) {
  const proc = spawn(command, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    ...options,
  });
  proc.on('exit', (code) => {
    if (shuttingDown) return;
    if (code !== 0 && code !== null) {
      console.error(`[${label}] exited with code ${code}`);
      shutdown(code);
      return;
    }
    shutdown(0);
  });
  children.push(proc);
  return proc;
}

const nodeMajor = Number(String(process.versions.node || '0').split('.')[0]);
const apiArgs =
  nodeMajor >= 20
    ? ['--watch', '--watch-preserve-output', path.join(ROOT_DIR, 'server', 'index.js')]
    : [path.join(ROOT_DIR, 'server', 'index.js')];

launch('API', process.execPath, apiArgs);

const viteArgs = process.argv.slice(2);
if (fs.existsSync(VITE_BIN)) {
  launch('WEB', process.execPath, [VITE_BIN, ...viteArgs]);
} else {
  launch('WEB', 'npx', ['vite', ...viteArgs], {
    shell: process.platform === 'win32',
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));


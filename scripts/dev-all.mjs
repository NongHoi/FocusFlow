import { spawn } from 'node:child_process';

const children = [];

function launch(label, command, args) {
  const proc = spawn(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  proc.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });
  children.push(proc);
  return proc;
}

launch('API', 'node', ['server/index.js']);
launch('WEB', 'npx', ['vite']);

function shutdown() {
  for (const child of children) {
    try {
      child.kill();
    } catch {
      // Ignore already exited child
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);


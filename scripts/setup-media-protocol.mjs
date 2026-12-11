import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

if (process.platform !== 'win32') {
  console.error('Lệnh này chỉ hỗ trợ Windows (để đăng ký giao thức focusflow-media://).');
  process.exit(1);
}

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const LOCAL_APP_DATA =
  process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local');
const APP_DIR = path.join(LOCAL_APP_DATA, 'FocusFlow');
const LAUNCHER_PATH = path.join(APP_DIR, 'launch-media-bridge.cmd');
const REG_BASE = 'HKCU\\Software\\Classes\\focusflow-media';

if (process.argv.includes('--uninstall')) {
  try {
    execFileSync('reg', ['delete', REG_BASE, '/f'], { stdio: 'ignore' });
  } catch {
    // Ignore if already absent
  }
  try {
    if (fs.existsSync(LAUNCHER_PATH)) fs.unlinkSync(LAUNCHER_PATH);
  } catch {
    // Ignore cleanup errors
  }
  console.log('Đã gỡ giao thức focusflow-media:// khỏi Windows.');
  process.exit(0);
}

fs.mkdirSync(APP_DIR, { recursive: true });

// Escape % for batch scripts if present in path
const safeRoot = ROOT_DIR.replace(/%/g, '%%');
const npmCmd = process.execPath
  ? `set "PATH=${path.dirname(process.execPath).replace(/%/g, '%%')};%PATH%"`
  : '';

const batchContent = [
  '@echo off',
  'setlocal',
  npmCmd,
  `cd /d "${safeRoot}"`,
  'where wt >nul 2>nul',
  'if %errorlevel%==0 (',
  `  start "" wt.exe -d "${safeRoot}" cmd /k "npm run media-bridge"`,
  ') else (',
  '  start "FocusFlow Media Bridge" cmd /k "npm run media-bridge"',
  ')',
  '',
]
  .filter(Boolean)
  .join('\r\n');

fs.writeFileSync(LAUNCHER_PATH, batchContent, 'utf8');

const commandValue = `cmd.exe /c ""${LAUNCHER_PATH}" "%1""`;
execFileSync('reg', ['add', REG_BASE, '/ve', '/d', 'URL:FocusFlow Media Bridge', '/f'], {
  stdio: 'ignore',
});
execFileSync('reg', ['add', REG_BASE, '/v', 'URL Protocol', '/d', '', '/f'], {
  stdio: 'ignore',
});
execFileSync('reg', ['add', `${REG_BASE}\\shell\\open\\command`, '/ve', '/d', commandValue, '/f'], {
  stdio: 'ignore',
});

console.log('Đã đăng ký giao thức focusflow-media:// thành công!');
console.log(`Launcher: ${LAUNCHER_PATH}`);
console.log('Từ giờ khi bấm "Kết nối ngay" trên web, Windows Terminal sẽ tự mở và chạy npm run media-bridge.');


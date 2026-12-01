import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const ENC_PATH = path.join(ROOT_DIR, '.env.enc');

function promptPassphrase(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function resolvePassphrase(cliArg, label) {
  const fromArg = String(cliArg || process.env.ENV_KEY || '').trim();
  if (fromArg) return fromArg;
  const typed = await promptPassphrase(`${label}: `);
  if (!typed) {
    throw new Error('Passphrase không được để trống.');
  }
  return typed;
}

export function encryptEnvBuffer(plainBuffer, passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify(
    {
      v: 1,
      algorithm: 'aes-256-gcm',
      kdf: 'scrypt',
      salt: salt.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: encrypted.toString('base64'),
    },
    null,
    2
  );
}

export function decryptEnvPayload(rawJson, passphrase) {
  const payload = JSON.parse(rawJson);
  const salt = Buffer.from(payload.salt, 'base64');
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const data = Buffer.from(payload.data, 'base64');
  const key = crypto.scryptSync(passphrase, salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

async function main() {
  const [mode, cliPass] = process.argv.slice(2);
  if (mode === 'encrypt') {
    if (!fs.existsSync(ENV_PATH)) {
      throw new Error('Không tìm thấy file .env để mã hóa.');
    }
    const passphrase = await resolvePassphrase(cliPass, 'Nhập mật khẩu mã hóa .env');
    const plain = fs.readFileSync(ENV_PATH);
    const serialized = encryptEnvBuffer(plain, passphrase);
    fs.writeFileSync(ENC_PATH, `${serialized}\n`, 'utf8');
    console.log('Đã mã hóa .env -> .env.enc thành công (AES-256-GCM).');
    return;
  }

  if (mode === 'decrypt') {
    if (!fs.existsSync(ENC_PATH)) {
      throw new Error('Không tìm thấy file .env.enc để giải mã.');
    }
    const passphrase = await resolvePassphrase(cliPass, 'Nhập mật khẩu giải mã .env.enc');
    const raw = fs.readFileSync(ENC_PATH, 'utf8');
    const plain = decryptEnvPayload(raw, passphrase);
    fs.writeFileSync(ENV_PATH, plain);
    console.log('Đã giải mã .env.enc -> .env thành công.');
    return;
  }

  console.error('Cách dùng: node scripts/env-crypto.mjs <encrypt|decrypt> [passphrase]');
  process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}


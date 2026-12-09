import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * Сборка PWA: приложение не требует бандлинга (app.js — классический скрипт,
 * CSS и sw.js подключаются по фиксированным путям, которые кэширует service worker).
 * Поэтому dist — точная копия www: это гарантирует, что precache-пути в sw.js
 * и ссылки в index.html останутся валидными, а Capacitor получит те же файлы.
 */
const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, '..');
const src = path.join(projectRoot, 'www');
const dest = path.join(projectRoot, 'dist');

rmSync(dest, { recursive: true, force: true });
cpSync(src, dest, { recursive: true });

console.log('dist/ собран из www/');

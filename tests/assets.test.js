import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('Встроенный Stockfish (WASM)', () => {
  it('файлы шелла и wasm на месте и корректны', () => {
    const shell = readFileSync(path.join(ROOT, 'www/stockfish.wasm.js'));
    const wasm = readFileSync(path.join(ROOT, 'www/stockfish.wasm'));

    expect(shell.length).toBeGreaterThan(50000);
    expect(shell.toString()).toContain('onmessage');
    expect(shell.toString()).toContain('uci_command');

    expect(wasm.length).toBeGreaterThan(200000);
    // wasm: \0asm — 00 61 73 6D
    expect([wasm[0], wasm[1], wasm[2], wasm[3]]).toEqual([0x00, 0x61, 0x73, 0x6d]);
  });

  it('адаптер пробует локальный wasm-шелл первым', () => {
    const src = readFileSync(path.join(ROOT, 'www/js/app.js'), 'utf8');
    expect(src).toContain("'./stockfish.wasm.js'");
    expect(src).toContain("typeof WebAssembly !== 'undefined'");
  });

  it('service worker кэширует движок', () => {
    const sw = readFileSync(path.join(ROOT, 'www/sw.js'), 'utf8');
    expect(sw).toContain("'./stockfish.wasm.js'");
    expect(sw).toContain("'./stockfish.wasm'");
    expect(sw).toContain('night-chess-pro-v1.0.6');
  });
});

// @vitest-environment node

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

/**
 * Интеграционные проверки реального index.html + app.js в JSDOM:
 * монтирование приложения, ход, ответ ИИ, автосохранение и восстановление,
 * а также pointer-drag (мобильный сценарий).
 */
const html = readFileSync(path.resolve(process.cwd(), 'www/index.html'), 'utf8');
const appSource = readFileSync(path.resolve(process.cwd(), 'www/js/app.js'), 'utf8');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function boot(storageSeed = null) {
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;

  if (storageSeed) {
    Object.entries(storageSeed).forEach(([key, value]) => window.localStorage.setItem(key, value));
  }

  window.eval(appSource);
  if (window.document.readyState === 'loading') {
    window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  }

  return { dom, window, app: window.chessPro };
}

describe('DOM-интеграция NightChessPro', () => {
  it('монтируется и делает ход кликами (e2-e4)', () => {
    const { dom, window, app } = boot();
    expect(app).toBeTruthy();
    expect(window.document.querySelectorAll('#chessboard .square')).toHaveLength(64);

    const squares = window.document.querySelectorAll('#chessboard .square');
    squares[52].click(); // e2
    squares[36].click(); // e4

    expect(app.engine.moveList).toHaveLength(1);
    expect(app.engine.board[4][4]).toBe('wP');
    dom.window.close();
  });

  it('делает ход pointer-drag (мобильный сценарий)', () => {
    const { dom, window, app } = boot();
    const board = window.document.getElementById('chessboard');
    const squares = board.querySelectorAll('.square');
    const from = squares[52]; // e2
    const to = squares[36]; // e4

    window.document.elementFromPoint = () => to;

    from.querySelector('.piece-wrapper').dispatchEvent(
      new window.MouseEvent('pointerdown', { bubbles: true, clientX: 0, clientY: 0, button: 0 })
    );
    window.document.dispatchEvent(
      new window.MouseEvent('pointermove', { bubbles: true, clientX: 40, clientY: 0 })
    );
    window.document.dispatchEvent(
      new window.MouseEvent('pointerup', { bubbles: true, clientX: 40, clientY: 0 })
    );

    expect(app.engine.moveList).toHaveLength(1);
    expect(app.engine.board[4][4]).toBe('wP');
    dom.window.close();
  });

  it('автосохраняет партию и восстанавливает её после перезапуска', async () => {
    const first = boot();
    const squares = first.window.document.querySelectorAll('#chessboard .square');
    squares[52].click();
    squares[36].click();

    await sleep(1800); // даём ИИ ответить

    const raw = first.window.localStorage.getItem('chess_current_game');
    expect(raw).toBeTruthy();
    const saved = JSON.parse(raw);
    expect(saved.pgn).toContain('e4');
    expect(saved.playerColor).toBe('w');

    const plies = first.app.engine.moveList.length;
    const fen = first.app.engine.toFEN();
    first.dom.window.close();

    const second = boot({ chess_current_game: raw });
    expect(second.app.engine.moveList).toHaveLength(plies);
    expect(second.app.engine.toFEN()).toBe(fen);
    expect(second.app.engine.moveList.length).toBeGreaterThanOrEqual(2);
    second.dom.window.close();
  }, 20000);
});

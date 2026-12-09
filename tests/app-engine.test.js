import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * app.js — классический (не ES-модуль) скрипт: он подключается тегом <script>
 * и складывает API в window.NightChessPro. Здесь мы исполняем его в jsdom,
 * чтобы проверить реальный код приложения, а не отдельную копию движка.
 */
const appPath = path.resolve(process.cwd(), 'www/js/app.js');
const appSource = readFileSync(appPath, 'utf8');

function loadApp() {
  // eslint-disable-next-line no-new-func
  new Function(appSource)();
  const api = window.NightChessPro;
  expect(api).toBeTruthy();
  return api;
}

const KNOWN_BROKEN_LESSONS = ['master_anderssen_immortal', 'master_anderssen_evergreen'];

describe('ChessEngine из app.js', () => {
  const { ChessEngine } = loadApp();

  it('парсит и сериализует стартовую позицию', () => {
    const engine = new ChessEngine();
    expect(engine.toFEN()).toBe(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );
  });

  it('видит 20 легальных ходов в начальной позиции', () => {
    const engine = new ChessEngine();
    expect(engine.getLegalMoves('w')).toHaveLength(20);
  });

  it('ходит пешкой, не превращая её в ферзя', () => {
    const engine = new ChessEngine();
    const move = engine.findLegalMoveByAlgebraic('e2', 'e4');
    expect(move).toBeTruthy();
    engine.makeMove(move);
    expect(engine.board[4][4]).toBe('wP');
    expect(engine.turn).toBe('b');
  });

  it('отменяет ход с полным восстановлением позиции', () => {
    const engine = new ChessEngine();
    const before = engine.toFEN();
    engine.makeMove(engine.findLegalMoveByAlgebraic('e2', 'e4'));
    expect(engine.undoMove()).toBe(true);
    expect(engine.toFEN()).toBe(before);
  });

  it('сериализует и восстанавливает партию через PGN', () => {
    const engine = new ChessEngine();
    [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
      ['b8', 'c6'],
    ].forEach(([from, to]) => {
      const move = engine.findLegalMoveByAlgebraic(from, to);
      expect(move).toBeTruthy();
      engine.makeMove(move);
    });

    const fen = engine.toFEN();
    const pgn = engine.toPGN();
    expect(pgn).toContain('e4');

    const restored = new ChessEngine();
    expect(restored.loadPGN(pgn).ok).toBe(true);
    expect(restored.toFEN()).toBe(fen);
    expect(restored.moveList).toHaveLength(4);
  });

  it('делает рокировку и снимает права', () => {
    const engine = new ChessEngine();
    engine.loadFEN('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const castling = engine.findLegalMoveByAlgebraic('e1', 'g1');
    expect(castling).toBeTruthy();
    engine.makeMove(castling);
    expect(engine.board[7][6]).toBe('wK');
    expect(engine.board[7][5]).toBe('wR');
    expect(engine.castling.wK).toBe(false);
    expect(engine.castling.wQ).toBe(false);
  });

  it('выполняет взятие на проходе', () => {
    const engine = new ChessEngine();
    expect(engine.loadFEN('8/8/8/3pP3/8/8/8/K6k w - d6 0 1').ok).toBe(true);
    const move = engine.findLegalMoveByAlgebraic('e5', 'd6');
    expect(move).toBeTruthy();
    engine.makeMove(move);
    expect(engine.board[3][3]).toBeNull();
    expect(engine.board[2][3]).toBe('wP');
  });

  it('превращает пешку в выбранную фигуру', () => {
    const engine = new ChessEngine();
    engine.loadFEN('8/P7/8/8/8/8/8/K6k w - - 0 1');
    const move = engine.findLegalMoveByAlgebraic('a7', 'a8', 'Q');
    expect(move).toBeTruthy();
    engine.makeMove(move);
    expect(engine.board[0][0]).toBe('wQ');
  });

  it('распознаёт мат', () => {
    const engine = new ChessEngine();
    [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ].forEach(([from, to]) => {
      const move = engine.findLegalMoveByAlgebraic(from, to);
      expect(move).toBeTruthy();
      engine.makeMove(move);
    });
    const status = engine.getGameStatus();
    expect(status.over).toBe(true);
    expect(status.type).toBe('checkmate');
    expect(status.winner).toBe('b');
  });

  it('распознаёт пат', () => {
    const engine = new ChessEngine();
    engine.loadFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    const status = engine.getGameStatus();
    expect(status.over).toBe(true);
    expect(status.type).toBe('stalemate');
  });
});

describe('Каталог уроков тренажёра', () => {
  const { ChessEngine, TRAINER_LESSONS } = loadApp();

  function validateLessons(lessons) {
    const valid = [];
    const invalid = [];
    lessons.forEach((lesson) => {
      const engine = new ChessEngine();
      if (lesson.fen && !engine.loadFEN(lesson.fen).ok) {
        invalid.push(lesson.id);
        return;
      }
      for (const step of lesson.steps) {
        const move = engine.findLegalMoveByAlgebraic(step.from, step.to, step.promotion || null);
        if (!move) {
          invalid.push(lesson.id);
          return;
        }
        engine.makeMove(move);
      }
      valid.push(lesson.id);
    });
    return { valid, invalid };
  }

  it('содержит 91 линию', () => {
    expect(TRAINER_LESSONS).toHaveLength(91);
  });

  it('89 линий проходят проверку легальности, а 2 исторические — в карантине', () => {
    const { valid, invalid } = validateLessons(TRAINER_LESSONS);
    expect(valid).toHaveLength(89);
    expect(invalid.sort()).toEqual([...KNOWN_BROKEN_LESSONS].sort());
  });
});

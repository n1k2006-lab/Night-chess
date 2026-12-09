import { ChessPosition } from '../www/js/legacy/chess-engine.js';
import { squareToCoord, coordToSquare, squareIndex } from '../www/js/legacy/chess-engine.js';

describe('Шахматные утилиты', () => {
  it('squareToCoord корректно парсит клетку', () => {
    expect(squareToCoord('e4')).toEqual({ file: 4, rank: 4 });
    expect(squareToCoord('a1')).toEqual({ file: 0, rank: 7 });
    expect(squareToCoord('h8')).toEqual({ file: 7, rank: 0 });
  });

  it('coordToSquare корректно формирует клетку', () => {
    expect(coordToSquare(4, 4)).toBe('e4');
    expect(coordToSquare(0, 7)).toBe('a1');
    expect(coordToSquare(7, 0)).toBe('h8');
  });

  it('squareIndex вычисляет правильный индекс', () => {
    expect(squareIndex(0, 0)).toBe(0);
    expect(squareIndex(7, 7)).toBe(63);
    expect(squareIndex(4, 4)).toBe(36);
  });
});

describe('ChessPosition', () => {
  it('Начальная позиция парсится корректно', () => {
    const pos = new ChessPosition();
    expect(pos.sideToMove).toBe('w');
    expect(pos.getPiece('e1')).toBe('K');
    expect(pos.getPiece('e8')).toBe('k');
    expect(pos.getPiece('a1')).toBe('R');
    expect(pos.getPiece('a8')).toBe('r');
  });

  it('toFEN возвращает корректный FEN для начальной позиции', () => {
    const pos = new ChessPosition();
    expect(pos.toFEN()).toBe(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );
  });

  it('parseFEN корректно парсит произвольный FEN', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const pos = new ChessPosition(fen);
    expect(pos.sideToMove).toBe('w');
    expect(pos.getPiece('e4')).toBe('P');
    expect(pos.getPiece('e5')).toBe('p');
    expect(pos.halfmove).toBe(2);
    expect(pos.fullmove).toBe(3);
  });

  it('isWhite и isBlack определяют цвет фигуры', () => {
    const pos = new ChessPosition();
    expect(pos.isWhite('K')).toBe(true);
    expect(pos.isWhite('k')).toBe(false);
    expect(pos.isBlack('k')).toBe(true);
    expect(pos.isBlack('K')).toBe(false);
    expect(pos.isWhite(null)).toBe(false);
  });

  it('pieceColor возвращает цвет фигуры', () => {
    const pos = new ChessPosition();
    expect(pos.pieceColor('K')).toBe('w');
    expect(pos.pieceColor('k')).toBe('b');
    expect(pos.pieceColor(null)).toBe(null);
  });

  it('getPiece и setPiece работают корректно', () => {
    const pos = new ChessPosition();
    pos.setPiece('e4', 'P');
    expect(pos.getPiece('e4')).toBe('P');
    pos.removePiece('e4');
    expect(pos.getPiece('e4')).toBe(null);
  });
});
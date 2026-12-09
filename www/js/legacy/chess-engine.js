/**
 * Chess Engine — логика шахмат, взаимодействие с Stockfish.js,
 * валидация ходов, оценка позиции, FEN-импорт/экспорт.
 */

import { storage } from './storage.js';

// -----------------------------
// Базовые утилиты шахматной доски
// -----------------------------

const FILES = 'abcdefgh';
const RANKS = '87654321';

export function squareToCoord(sq) {
  return { file: FILES.indexOf(sq[0]), rank: RANKS.indexOf(sq[1]) };
}

export function coordToSquare(file, rank) {
  return FILES[file] + RANKS[rank];
}

export function squareIndex(file, rank) {
  return rank * 8 + file;
}

export function indexToSquare(idx) {
  return coordToSquare(idx % 8, Math.floor(idx / 8));
}

// -----------------------------
// Доска и позиции
// -----------------------------

const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export class ChessPosition {
  constructor(fen = START_FEN) {
    this.fen = fen;
    this.board = new Array(64).fill(null);
    this.sideToMove = 'w';
    this.castling = { K: false, Q: false, k: false, q: false };
    this.enPassant = null;
    this.halfmove = 0;
    this.fullmove = 1;
    this.history = [];
    this.parseFEN(fen);
  }

  parseFEN(fen) {
    const parts = fen.split(' ');
    const rows = parts[0].split('/');
    let idx = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < rows[r].length; ) {
        const ch = rows[r][c];
        if (/[1-8]/.test(ch)) {
          idx += parseInt(ch, 10);
          c++;
        } else {
          this.board[idx] = ch;
          idx++;
          c++;
        }
      }
    }
    this.sideToMove = parts[1] === 'w' ? 'w' : 'b';
    this.castling = { K: false, Q: false, k: false, q: false };
    for (const ch of parts[2]) {
      if (ch === 'K') this.castling.K = true;
      if (ch === 'Q') this.castling.Q = true;
      if (ch === 'k') this.castling.k = true;
      if (ch === 'q') this.castling.q = true;
    }
    this.enPassant = parts[3] === '-' ? null : parts[3];
    this.halfmove = parseInt(parts[4], 10) || 0;
    this.fullmove = parseInt(parts[5], 10) || 1;
  }

  toFEN() {
    let fen = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const piece = this.board[squareIndex(f, r)];
        if (piece === null) {
          empty++;
        } else {
          if (empty > 0) {
            fen += empty;
            empty = 0;
          }
          fen += piece;
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }
    fen += ` ${this.sideToMove}`;
    fen += ` ${[
      this.castling.K ? 'K' : '',
      this.castling.Q ? 'Q' : '',
      this.castling.k ? 'k' : '',
      this.castling.q ? 'q' : '',
    ].join('') || '-'}`;
    fen += ` ${this.enPassant || '-'}`;
    fen += ` ${this.halfmove} ${this.fullmove}`;
    return fen;
  }

  getPiece(sq) {
    const { file, rank } = squareToCoord(sq);
    return this.board[squareIndex(file, rank)];
  }

  setPiece(sq, piece) {
    const { file, rank } = squareToCoord(sq);
    this.board[squareIndex(file, rank)] = piece;
  }

  removePiece(sq) {
    const { file, rank } = squareToCoord(sq);
    this.board[squareIndex(file, rank)] = null;
  }

  isWhite(piece) {
    return !!piece && piece === piece.toUpperCase();
  }

  isBlack(piece) {
    return !!piece && piece === piece.toLowerCase();
  }

  pieceColor(piece) {
    if (!piece) return null;
    return this.isWhite(piece) ? 'w' : 'b';
  }
}

// -----------------------------
// Stockfish.js обёртка
// -----------------------------

export class StockfishEngine {
  constructor() {
    this.worker = null;
    this.isReady = false;
    this.onBestMove = null;
    this.onInfo = null;
    this.currentDepth = 0;
    this.currentEval = 0;
    this.isThinking = false;
  }

  init(stockfishJsUrl) {
    return new Promise((resolve, reject) => {
      try {
        this.worker = new Worker(stockfishJsUrl, { type: 'classic' });

        this.worker.onmessage = (e) => {
          const msg = e.data;
          if (msg === 'readyok') {
            this.isReady = true;
            resolve();
          } else if (msg.startsWith('bestmove')) {
            this.isThinking = false;
            const parts = msg.split(' ');
            const bestmove = parts[1];
            const ponder = parts[3] || null;
            if (this.onBestMove) {
              this.onBestMove(bestmove, ponder);
            }
          } else if (msg.startsWith('info')) {
            if (this.onInfo) {
              this.onInfo(msg);
            }
            this._parseInfo(msg);
          }
        };

        this.worker.onerror = (err) => {
          reject(err);
        };

        this.worker.postMessage('uci');
        this.worker.postMessage('isready');
      } catch (err) {
        reject(err);
      }
    });
  }

  _parseInfo(infoStr) {
    const depthMatch = infoStr.match(/depth (\d+)/);
    if (depthMatch) {
      this.currentDepth = parseInt(depthMatch[1], 10);
    }

    const scoreMatch = infoStr.match(/score (cp|mate) (-?\d+)/);
    if (scoreMatch) {
      const type = scoreMatch[1];
      const value = parseInt(scoreMatch[2], 10);
      if (type === 'cp') {
        this.currentEval = value / 100;
      } else if (type === 'mate') {
        this.currentEval = value > 0 ? 1000 - value : -1000 - value;
      }
    }
  }

  setFEN(fen) {
    if (this.worker && this.isReady) {
      this.worker.postMessage(`position fen ${fen}`);
    }
  }

  setPosition(moves) {
    if (this.worker && this.isReady) {
      this.worker.postMessage(`position startpos moves ${moves.join(' ')}`);
    }
  }

  go(depth, timeMs) {
    if (!this.worker || !this.isReady) return;
    this.isThinking = true;
    if (timeMs) {
      this.worker.postMessage(`go movetime ${timeMs}`);
    } else if (depth) {
      this.worker.postMessage(`go depth ${depth}`);
    } else {
      this.worker.postMessage('go');
    }
  }

  stop() {
    if (this.worker && this.isThinking) {
      this.worker.postMessage('stop');
    }
  }

  quit() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.isReady = false;
    }
  }

  getBestMove(callback) {
    this.onBestMove = callback;
  }

  getInfo(callback) {
    this.onInfo = callback;
  }
}

// -----------------------------
// Управление игрой
// -----------------------------

export class ChessGame {
  constructor() {
    this.position = new ChessPosition();
    this.engine = new StockfishEngine();
    this.difficulty = 2;
    this.timeControl = 'none';
    this.playerColor = 'w';
    this.aiColor = 'b';
    this.gameOver = false;
    this.result = null;
    this.score = { player: 0, ai: 0, draw: 0 };
    this.moveHistory = [];
    this.onMove = null;
    this.onGameOver = null;
    this.onPositionChange = null;
    this.onEvalChange = null;
  }

  async initEngine(stockfishJsUrl) {
    await this.engine.init(stockfishJsUrl);
    this._updateEval();
  }

  setDifficulty(level) {
    this.difficulty = level;
    storage.saveSettings({
      ...storage.loadSettings(),
      difficulty: level,
    });
  }

  setTimeControl(tc) {
    this.timeControl = tc;
    storage.saveSettings({
      ...storage.loadSettings(),
      timeControl: tc,
    });
  }

  setPlayerColor(color) {
    this.playerColor = color;
    this.aiColor = color === 'w' ? 'b' : 'w';
    storage.saveSettings({
      ...storage.loadSettings(),
      side: color,
    });
  }

  _updateEval() {
    if (this.onEvalChange) {
      this.onEvalChange(this.engine.currentEval, this.engine.currentDepth);
    }
  }

  async makeMove(from, to, promotion = 'q') {
    if (this.gameOver) return false;

    const piece = this.position.getPiece(from);
    if (!piece) return false;

    const color = this.position.pieceColor(piece);
    if (color !== this.position.sideToMove) return false;

    if (this.position.sideToMove !== this.playerColor && !this.gameOver) {
      return false;
    }

    const success = this._applyMove(from, to, promotion);

    if (success) {
      this.moveHistory.push({ from, to, san: `${from}-${to}`, promotion, fen: this.position.toFEN() });
      storage.saveGame(this._getGameState());

      if (this.onMove) {
        this.onMove(from, to, `${from}-${to}`, this.position.toFEN());
      }

      if (this._isGameOver()) {
        this._endGame();
      } else if (this.position.sideToMove === this.aiColor) {
        this._makeAIMove();
      } else {
        this._updateEval();
      }

      return true;
    }

    return false;
  }

  _applyMove(from, to, promotion) {
    const piece = this.position.getPiece(from);

    this.position.removePiece(from);
    const promotedPiece =
      this.position.pieceColor(piece) === 'w'
        ? promotion.toUpperCase()
        : promotion.toLowerCase();
    this.position.setPiece(to, promotedPiece || piece);

    this.position.sideToMove = this.position.sideToMove === 'w' ? 'b' : 'w';
    this.position.halfmove++;
    if (this.position.sideToMove === 'w') this.position.fullmove++;

    if (piece === 'K') {
      this.position.castling.K = false;
      this.position.castling.Q = false;
    }
    if (piece === 'k') {
      this.position.castling.k = false;
      this.position.castling.q = false;
    }

    return true;
  }

  async _makeAIMove() {
    if (this.gameOver) return;

    const moves = this.moveHistory.map((m) => `${m.from}${m.to}`);
    this.engine.setPosition(moves);

    const depthMap = { 1: 2, 2: 4, 3: 6, 4: 8 };
    const depth = depthMap[this.difficulty] || 4;

    return new Promise((resolve) => {
      this.engine.getBestMove((bestmove) => {
        if (bestmove && bestmove !== '(none)') {
          const from = bestmove.slice(0, 2);
          const to = bestmove.slice(2, 4);
          const promotion = bestmove.length > 4 ? bestmove[4] : 'q';

          this._applyMove(from, to, promotion);
          this.moveHistory.push({
            from,
            to,
            san: `${from}-${to}`,
            promotion,
            fen: this.position.toFEN(),
          });
          storage.saveGame(this._getGameState());

          if (this.onMove) {
            this.onMove(from, to, `${from}-${to}`, this.position.toFEN());
          }

          this._updateEval();

          if (this._isGameOver()) {
            this._endGame();
          }
        }
        resolve();
      });

      this.engine.go(depth);
    });
  }

  _isGameOver() {
    return this.gameOver;
  }

  _endGame() {
    this.gameOver = true;
    if (this.onGameOver) {
      this.onGameOver(this.result, this.score);
    }
  }

  undoMove() {
    if (this.moveHistory.length === 0) return false;
    if (this.gameOver) {
      this.gameOver = false;
      this.result = null;
    }

    this.moveHistory.pop();
    storage.saveGame(this._getGameState());

    const last = this.moveHistory[this.moveHistory.length - 1];
    if (this.onMove && last) {
      this.onMove(last.from, last.to, last.san, last.fen, true);
    }

    this._updateEval();
    return true;
  }

  newGame() {
    this.position = new ChessPosition();
    this.moveHistory = [];
    this.gameOver = false;
    this.result = null;
    storage.clearGame();
    if (this.onMove) {
      this.onMove(null, null, null, this.position.toFEN(), true);
    }
    this._updateEval();

    if (this.aiColor === this.position.sideToMove) {
      this._makeAIMove();
    }
  }

  resign() {
    this.gameOver = true;
    this.result = this.playerColor === 'w' ? '0-1' : '1-0';
    if (this.playerColor === 'w') {
      this.score.ai++;
    } else {
      this.score.player++;
    }
    storage.saveGame(this._getGameState());
    if (this.onGameOver) {
      this.onGameOver(this.result, this.score);
    }
  }

  offerDraw() {
    this.gameOver = true;
    this.result = '1/2-1/2';
    this.score.draw++;
    storage.saveGame(this._getGameState());
    if (this.onGameOver) {
      this.onGameOver(this.result, this.score);
    }
  }

  _getGameState() {
    return {
      fen: this.position.toFEN(),
      moveHistory: this.moveHistory,
      score: this.score,
      difficulty: this.difficulty,
      timeControl: this.timeControl,
      playerColor: this.playerColor,
      gameOver: this.gameOver,
      result: this.result,
    };
  }

  loadGameState(state) {
    this.position = new ChessPosition(state.fen);
    this.moveHistory = state.moveHistory || [];
    this.score = state.score || { player: 0, ai: 0, draw: 0 };
    this.difficulty = state.difficulty || 2;
    this.timeControl = state.timeControl || 'none';
    this.playerColor = state.playerColor || 'w';
    this.aiColor = this.playerColor === 'w' ? 'b' : 'w';
    this.gameOver = state.gameOver || false;
    this.result = state.result || null;
  }

  getFEN() {
    return this.position.toFEN();
  }

  setFEN(fen) {
    this.position = new ChessPosition(fen);
    this.moveHistory = [];
  }

  getBoardState() {
    return {
      board: this.position.board,
      sideToMove: this.position.sideToMove,
      castling: this.position.castling,
      enPassant: this.position.enPassant,
      halfmove: this.position.halfmove,
      fullmove: this.position.fullmove,
    };
  }
}
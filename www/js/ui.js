/**
 * UI — рендеринг доски, обновление интерфейса, работа с DOM.
 */

import { squareToCoord, coordToSquare, squareIndex } from './chess-engine.js';

export class ChessUI {
  constructor(game) {
    this.game = game;
    this.boardElement = document.getElementById('chessboard');
    this.selectedSquare = null;
    this.lastMove = null;
    this.flipped = false;
    this.pieceStyle = 'classic';
    this.boardTheme = 'wood';

    this._initBoard();
    this._setupBoardThemeSelector();
  }

  _initBoard() {
    this.boardElement.innerHTML = '';
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const square = document.createElement('div');
        const isLight = (rank + file) % 2 === 0;
        square.className = `square ${isLight ? 'sq-light' : 'sq-dark'}`;
        square.dataset.square = coordToSquare(file, rank);

        if (file === 0) {
          const rankLabel = document.createElement('div');
          rankLabel.className = `coord-rank ${isLight ? 'coord-light' : 'coord-dark'}`;
          rankLabel.textContent = 8 - rank;
          square.appendChild(rankLabel);
        }
        if (rank === 7) {
          const fileLabel = document.createElement('div');
          fileLabel.className = `coord-file ${isLight ? 'coord-light' : 'coord-dark'}`;
          fileLabel.textContent = String.fromCharCode(97 + file);
          square.appendChild(fileLabel);
        }

        square.addEventListener('click', () => {
          this._onSquareClick(coordToSquare(file, rank));
        });

        square.setAttribute('tabindex', '0');
        square.setAttribute('role', 'button');
        square.setAttribute('aria-label', coordToSquare(file, rank));
        square.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this._onSquareClick(coordToSquare(file, rank));
          }
        });

        this.boardElement.appendChild(square);
      }
    }
  }

  _setupBoardThemeSelector() {
    const container = document.getElementById('board-theme-selector');
    if (!container) return;

    const themes = [
      { name: 'Классическое дерево', colors: ['#e8cfa6', '#9c6644'] },
      { name: 'Зелёный', colors: ['#c0e6a8', '#7aa96e'] },
      { name: 'Синий', colors: ['#d0e0f0', '#5b7fa6'] },
      { name: 'Красное дерево', colors: ['#e8d4c0', '#a65a3e'] },
      { name: 'Чёрно-белый', colors: ['#e8e8e8', '#333333'] },
      { name: 'Неон', colors: ['#00ff88', '#004400'] },
      { name: 'Ночной', colors: ['#2a3b4c', '#1a1a2e'] },
    ];

    themes.forEach((theme) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-btn w-10 h-10 rounded-lg border border-slate-700 transition hover:scale-105 flex items-center justify-center';
      btn.style.background = `linear-gradient(45deg, ${theme.colors[0]} 25%, ${theme.colors[1]} 25%, ${theme.colors[1]} 50%, ${theme.colors[0]} 50%, ${theme.colors[0]} 75%, ${theme.colors[1]} 75%, ${theme.colors[1]} 100%)`;
      btn.style.backgroundSize = '40px 40px';
      btn.title = theme.name;
      btn.onclick = () => {
        this.setBoardTheme(theme.colors[0], theme.colors[1]);
        document.getElementById('board-theme-name').textContent = theme.name;
      };
      container.appendChild(btn);
    });
  }

  setBoardTheme(lightColor, darkColor) {
    document.documentElement.style.setProperty('--sq-light', lightColor);
    document.documentElement.style.setProperty('--sq-dark', darkColor);
    this.renderBoard();
  }

  renderBoard() {
    const state = this.game.getBoardState();
    const squares = this.boardElement.querySelectorAll('.square');

    squares.forEach((el) => {
      const sq = el.dataset.square;
      const { file, rank } = squareToCoord(sq);
      const piece = state.board[squareIndex(file, rank)];

      const existingPiece = el.querySelector('.piece-wrapper');
      if (existingPiece) existingPiece.remove();

      el.classList.remove('sq-selected', 'sq-last-move', 'sq-hint', 'sq-drag-over', 'sq-check', 'sq-error-flash');

      if (piece) {
        const wrapper = document.createElement('div');
        wrapper.className = `piece-wrapper ${piece === piece.toUpperCase() ? 'piece-white' : 'piece-black'}`;
        wrapper.setAttribute('aria-label', piece);
        wrapper.innerHTML = this._getPieceSVG(piece);
        el.appendChild(wrapper);
      }
    });

    if (this.lastMove) {
      const [from, to] = this.lastMove;
      const fromEl = this.boardElement.querySelector(`[data-square="${from}"]`);
      const toEl = this.boardElement.querySelector(`[data-square="${to}"]`);
      if (fromEl) fromEl.classList.add('sq-last-move');
      if (toEl) toEl.classList.add('sq-last-move');
    }

    if (this.selectedSquare) {
      const selEl = this.boardElement.querySelector(`[data-square="${this.selectedSquare}"]`);
      if (selEl) selEl.classList.add('sq-selected');
    }

    this._renderMoveDots();
  }

  _getPieceSVG(piece) {
    const isWhite = piece === piece.toUpperCase();
    const type = piece.toLowerCase();
    const color = isWhite ? '#ffffff' : '#333333';
    const borderColor = isWhite ? '#cccccc' : '#555555';

    const svgMap = {
      k: `<svg viewBox="0 0 32 32" class="piece-svg"><path d="M16 2 L14 8 L10 8 L10 14 L12 16 L16 18 L20 16 L22 14 L22 8 L18 8 L16 2 Z" fill="${color}" stroke="${borderColor}" stroke-width="1"/></svg>`,
      q: `<svg viewBox="0 0 32 32" class="piece-svg"><path d="M16 4 L12 8 L12 12 L16 14 L20 12 L20 8 L16 4 Z" fill="${color}" stroke="${borderColor}" stroke-width="1"/><circle cx="16" cy="16" r="4" fill="${color}" stroke="${borderColor}" stroke-width="1"/></svg>`,
      r: `<svg viewBox="0 0 32 32" class="piece-svg"><path d="M10 6 H22 V14 H10 Z M8 16 H24 V26 H8 Z" fill="${color}" stroke="${borderColor}" stroke-width="1"/></svg>`,
      b: `<svg viewBox="0 0 32 32" class="piece-svg"><path d="M16 4 L8 14 L8 20 L16 24 L24 20 L24 14 L16 4 Z" fill="${color}" stroke="${borderColor}" stroke-width="1"/></svg>`,
      n: `<svg viewBox="0 0 32 32" class="piece-svg"><path d="M16 6 L12 10 L12 16 L18 18 L22 14 L22 10 L18 6 L16 6 Z" fill="${color}" stroke="${borderColor}" stroke-width="1"/></svg>`,
      p: `<svg viewBox="0 0 32 32" class="piece-svg"><circle cx="16" cy="10" r="4" fill="${color}" stroke="${borderColor}" stroke-width="1"/><path d="M12 14 L16 10 L20 14 L20 22 L12 22 Z" fill="${color}" stroke="${borderColor}" stroke-width="1"/></svg>`,
    };

    return svgMap[type] || svgMap.p;
  }

  _renderMoveDots() {
    document.querySelectorAll('.move-dot').forEach((d) => d.remove());
    document.querySelectorAll('.capture-ring').forEach((r) => r.remove());

    if (!this.selectedSquare) return;

    const legalMoves = this._getLegalMovesForSquare(this.selectedSquare);
    legalMoves.forEach((to) => {
      const targetEl = this.boardElement.querySelector(`[data-square="${to}"]`);
      if (!targetEl) return;

      const hasPiece = targetEl.querySelector('.piece-wrapper');
      if (hasPiece) {
        const ring = document.createElement('div');
        ring.className = 'capture-ring';
        targetEl.appendChild(ring);
      } else {
        const dot = document.createElement('div');
        dot.className = 'move-dot';
        targetEl.appendChild(dot);
      }
    });
  }

  _getLegalMovesForSquare(from) {
    const moves = [];
    const piece = this.game.position.getPiece(from);
    if (!piece) return moves;

    const { file, rank } = squareToCoord(from);
    const isWhite = this.game.position.isWhite(piece);
    const dir = isWhite ? -1 : 1;

    switch (piece.toLowerCase()) {
      case 'p':
        if (this.game.position.getPiece(coordToSquare(file, rank + dir)) === null) {
          moves.push(coordToSquare(file, rank + dir));
        }
        if (rank === (isWhite ? 6 : 1) && this.game.position.getPiece(coordToSquare(file, rank + 2 * dir)) === null) {
          moves.push(coordToSquare(file, rank + 2 * dir));
        }
        [-1, 1].forEach((df) => {
          const nf = file + df;
          const nr = rank + dir;
          if (nf >= 0 && nf < 8) {
            const target = this.game.position.getPiece(coordToSquare(nf, nr));
            if (target && this.game.position.pieceColor(target) !== isWhite) {
              moves.push(coordToSquare(nf, nr));
            }
          }
        });
        break;
      case 'n':
        [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]].forEach(([df, dr]) => {
          const nf = file + df;
          const nr = rank + dr;
          if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            const target = this.game.position.getPiece(coordToSquare(nf, nr));
            if (!target || this.game.position.pieceColor(target) !== isWhite) {
              moves.push(coordToSquare(nf, nr));
            }
          }
        });
        break;
    }

    return moves;
  }

  _onSquareClick(sq) {
    if (this.game.gameOver) return;

    const piece = this.game.position.getPiece(sq);
    const isPlayerTurn = this.game.position.sideToMove === this.game.playerColor;

    if (!this.selectedSquare) {
      if (piece && isPlayerTurn && this.game.position.pieceColor(piece) === this.game.playerColor) {
        this.selectedSquare = sq;
        this.renderBoard();
      }
    } else {
      if (piece && this.game.position.pieceColor(piece) === this.game.playerColor) {
        this.selectedSquare = sq;
        this.renderBoard();
      } else {
        this.game.makeMove(this.selectedSquare, sq).then(() => {
          this.selectedSquare = null;
          this.renderBoard();
        });
        this.selectedSquare = null;
        this.renderBoard();
      }
    }
  }

  setHint(from, to) {
    this.lastMove = [from, to];
    this.renderBoard();
  }

  clearSelection() {
    this.selectedSquare = null;
    this.renderBoard();
  }

  updateEvalBar(evalScore) {
    const bar = document.getElementById('eval-white-bar');
    const text = document.getElementById('eval-score-text');
    if (!bar || !text) return;

    const whitePct = Math.min(100, Math.max(0, 50 + evalScore * 25));
    bar.style.width = `${whitePct}%`;

    if (Math.abs(evalScore) > 900) {
      text.textContent = evalScore > 0 ? 'Мат' : '-Мат';
    } else {
      text.textContent = evalScore.toFixed(1);
    }
  }

  updateTurnIndicator(side) {
    const indicator = document.getElementById('turn-indicator');
    const text = document.getElementById('status-text');
    if (!indicator || !text) return;

    if (side === 'w') {
      indicator.className = 'w-3 h-3 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]';
      text.textContent = 'Ваш ход (Белые)';
    } else {
      indicator.className = 'w-3 h-3 shrink-0 rounded-full bg-rose-400 shadow-[0_0_8px_#f87171]';
      text.textContent = 'Ход компьютера';
    }
  }

  updateScore(score) {
    const badge = document.getElementById('score-badge');
    if (badge) {
      badge.textContent = `${score.player} : ${score.ai} : ${score.draw}`;
    }
  }

  updateEngineStatus(text) {
    const badge = document.getElementById('engine-status-badge');
    if (badge) badge.textContent = text;
  }

  showThinking(show) {
    const el = document.getElementById('ai-thinking');
    if (el) {
      el.classList.toggle('hidden', !show);
    }
  }

  updateMoveHistory(move, isUndo = false) {
    const strip = document.getElementById('move-history-strip');
    if (!strip) return;

    if (isUndo) {
      const lastChild = strip.lastElementChild;
      if (lastChild && lastChild.textContent !== 'Сделайте первый ход') {
        strip.removeChild(lastChild);
      }
      if (strip.children.length === 0) {
        strip.innerHTML = '<span class="text-slate-500 font-sans">Сделайте первый ход</span>';
      }
      return;
    }

    const placeholder = strip.querySelector('.text-slate-500');
    if (placeholder) {
      placeholder.remove();
    }

    const moveEl = document.createElement('span');
    moveEl.className = 'px-1 py-0.5 rounded bg-slate-800 text-emerald-300 text-xs font-mono cursor-pointer hover:bg-slate-700 transition';
    moveEl.textContent = move;
    strip.appendChild(moveEl);
  }

  showPromotionModal(onSelect, onCancel) {
    const modal = document.getElementById('promotion-modal');
    const choices = document.getElementById('promotion-choices');
    if (!modal || !choices) return;

    modal.classList.remove('hidden');
    choices.innerHTML = '';

    ['q', 'r', 'b', 'n'].forEach((piece) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-10 h-10 flex items-center justify-center';
      btn.innerHTML = this._getPieceSVG(piece === 'q' ? 'Q' : piece === 'r' ? 'R' : piece === 'b' ? 'B' : 'N');
      btn.onclick = () => {
        modal.classList.add('hidden');
        onSelect(piece);
      };
      choices.appendChild(btn);
    });

    const cancelBtn = document.getElementById('promotion-cancel-btn');
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        modal.classList.add('hidden');
        onCancel();
      };
    }
  }

  hidePromotionModal() {
    const modal = document.getElementById('promotion-modal');
    if (modal) modal.classList.add('hidden');
  }
}
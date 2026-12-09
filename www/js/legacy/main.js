/**
 * ВНИМАНИЕ: устаревший модульный каркас.
 * Страница (www/index.html) подключает www/js/app.js, а не этот файл.
 * Здесь реализована лишь часть правил (без рокировки, взятия на проходе,
 * мата/пата) и есть фатальные для игры дефекты (настройка стороны 'white',
 * превращение любой фигуры в ферзя и т.п.). Оставлено как заготовка для
 * будущей модуляризации app.js; не используйте в продакшене.
 *
 * Main — точка входа приложения. Инициализирует игру, UI, тренера,
 * подключает все обработчики событий и восстанавливает состояние из LocalStorage.
 */

import { ChessGame } from './chess-engine.js';
import { ChessUI } from './ui.js';
import { Trainer } from './trainer.js';
import { storage } from './storage.js';

// -----------------------------
// Инициализация компонентов
// -----------------------------

const game = new ChessGame();
const ui = new ChessUI(game);
const trainer = new Trainer(ui);

// Настройки из LocalStorage
const settings = storage.loadSettings();
game.setDifficulty(settings.difficulty);
game.setTimeControl(settings.timeControl);
game.setPlayerColor(settings.side);
document.getElementById('volume-slider').value = settings.volume;
document.getElementById('volume-value-text').textContent = `${settings.volume}%`;

document.getElementById('board-theme-name').textContent = 'Классическое дерево';

// -----------------------------
// Колбэки игры
// -----------------------------

game.onMove = (from, to, san, fen, isUndo, isNav) => {
  ui.renderBoard();
  ui.updateEvalBar(game.engine.currentEval);
  ui.updateTurnIndicator(game.position.sideToMove);
  ui.updateScore(game.score);

  if (!isUndo && san) {
    ui.updateMoveHistory(`${san}`);
  }

  if (game.position.sideToMove === game.aiColor) {
    ui.showThinking(true);
    ui.updateEngineStatus('Думаю...');
  } else {
    ui.showThinking(false);
    ui.updateEngineStatus('Готов к ходу');
  }
};

game.onGameOver = (result, score) => {
  ui.showThinking(false);
  ui.updateEngineStatus('Партия завершена');
  ui.updateScore(score);

  let msg = '';
  if (result === '1/2-1/2') msg = 'Ничья!';
  else if (result === '1-0') msg = 'Победа белых!';
  else if (result === '0-1') msg = 'Победа чёрных!';

  if (msg) {
    setTimeout(() => alert(msg), 100);
  }
};

game.onEvalChange = (evalScore, depth) => {
  ui.updateEvalBar(evalScore);
};

// -----------------------------
// Восстановление сохранённой игры
// -----------------------------

const savedGame = storage.loadGame();
if (savedGame) {
  game.loadGameState(savedGame);
  ui.renderBoard();
  ui.updateEvalBar(game.engine.currentEval);
  ui.updateTurnIndicator(game.position.sideToMove);
  ui.updateScore(game.score);
} else {
  game.newGame();
}

// -----------------------------
// Обработчики кнопок управления
// -----------------------------

// Новая партия
document.getElementById('new-game-btn').addEventListener('click', () => {
  game.newGame();
  ui.clearSelection();
  ui.updateEngineStatus('Инициализация движка...');
});

// Отмена хода
document.getElementById('undo-btn').addEventListener('click', () => {
  game.undoMove();
  ui.clearSelection();
});

// Сдаться
document.getElementById('resign-btn').addEventListener('click', () => {
  if (confirm('Сдаться?')) {
    game.resign();
  }
});

// Ничья
document.getElementById('offer-draw-btn').addEventListener('click', () => {
  if (confirm('Предложить ничью?')) {
    game.offerDraw();
  }
});

// Подсказка
document.getElementById('hint-btn').addEventListener('click', async () => {
  ui.showThinking(true);
  ui.updateEngineStatus('Ищу лучший ход...');

  const moves = game.moveHistory.map((m) => `${m.from}${m.to}`);
  game.engine.setPosition(moves);

  const depthMap = { 1: 2, 2: 4, 3: 6, 4: 8 };
  const depth = depthMap[game.difficulty] || 4;

  return new Promise((resolve) => {
    game.engine.getBestMove((bestmove) => {
      if (bestmove && bestmove !== '(none)') {
        const from = bestmove.slice(0, 2);
        const to = bestmove.slice(2, 4);
        ui.setHint(from, to);
        ui.updateEngineStatus(`Подсказка: ${from}${to}`);
      }
      ui.showThinking(false);
      resolve();
    });

    game.engine.go(depth);
  });
});

// Разбор партии
document.getElementById('go-review-btn').addEventListener('click', () => {
  alert('Режим разбора будет доступен в следующем обновлении.');
});

// Навигация по ходам
document.getElementById('nav-first').addEventListener('click', () => {
  if (game.moveHistory.length > 0) {
    game.position = new ChessPosition();
    game.moveHistory = [];
    ui.renderBoard();
    ui.updateEvalBar(game.engine.currentEval);
  }
});

document.getElementById('nav-prev').addEventListener('click', () => {
  game.undoMove();
  ui.clearSelection();
});

document.getElementById('nav-next').addEventListener('click', () => {
  alert('Навигация вперёд будет доступна после загрузки партии.');
});

document.getElementById('nav-last').addEventListener('click', () => {
  ui.renderBoard();
});

// Сложность ИИ
document.querySelectorAll('[data-diff]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const level = parseInt(btn.dataset.diff, 10);
    game.setDifficulty(level);

    document.querySelectorAll('[data-diff]').forEach((b) => {
      b.className = 'diff-btn py-1.5 px-1 rounded-lg text-[11px] font-semibold transition text-slate-400 hover:text-slate-200';
    });
    btn.className = 'diff-btn py-1.5 px-1 rounded-lg text-[11px] font-semibold transition bg-emerald-600 text-white shadow';

    ui.updateEngineStatus(`Уровень: ${btn.textContent}`);
  });
});

// Сторона
document.getElementById('side-white').addEventListener('click', () => {
  game.setPlayerColor('w');
  ui.updateTurnIndicator(game.position.sideToMove);
  _setSideButtonActive('side-white');
});

document.getElementById('side-black').addEventListener('click', () => {
  game.setPlayerColor('b');
  ui.updateTurnIndicator(game.position.sideToMove);
  _setSideButtonActive('side-black');
});

document.getElementById('side-random').addEventListener('click', () => {
  const color = Math.random() < 0.5 ? 'w' : 'b';
  game.setPlayerColor(color);
  ui.updateTurnIndicator(game.position.sideToMove);
  _setSideButtonActive('side-random');
});

function _setSideButtonActive(activeId) {
  ['side-white', 'side-black', 'side-random'].forEach((id) => {
    const btn = document.getElementById(id);
    if (id === activeId) {
      btn.className = 'side-btn py-1.5 px-2 rounded-lg text-xs font-semibold transition bg-slate-800 text-white shadow';
    } else {
      btn.className = 'side-btn py-1.5 px-2 rounded-lg text-xs font-semibold transition text-slate-400 hover:text-slate-200';
    }
  });
}

// Контроль времени
document.querySelectorAll('[data-tc]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tc = btn.dataset.tc;
    game.setTimeControl(tc);

    document.querySelectorAll('[data-tc]').forEach((b) => {
      b.className = 'tc-btn py-1.5 px-1 rounded-lg text-[11px] font-semibold transition text-slate-400 hover:text-slate-200';
    });
    btn.className = 'tc-btn py-1.5 px-1 rounded-lg text-[11px] font-semibold transition bg-emerald-600 text-white shadow';
  });
});

// Стиль фигур
document.querySelectorAll('[data-piece-style]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const style = btn.dataset.pieceStyle;
    settings.pieceStyle = style;
    storage.saveSettings(settings);

    document.querySelectorAll('[data-piece-style]').forEach((b) => {
      b.className = 'piece-style-btn py-1.5 px-1.5 rounded-lg text-xs font-semibold transition text-slate-400 hover:text-slate-200';
    });
    btn.className = 'piece-style-btn py-1.5 px-1.5 rounded-lg text-xs font-semibold transition bg-slate-800 text-white shadow';

    ui.renderBoard();
  });
});

// Переворот доски
document.getElementById('flip-btn').addEventListener('click', () => {
  ui.flipped = !ui.flipped;
  ui.renderBoard();
});

// FEN
document.getElementById('fen-btn').addEventListener('click', () => {
  const fen = game.getFEN();
  const newFEN = prompt('Введите FEN (или оставьте пустым для экспорта):', fen);
  if (newFEN !== null) {
    if (newFEN.trim() === '') {
      navigator.clipboard.writeText(fen).then(() => {
        alert('FEN скопирован в буфер обмена');
      });
    } else {
      try {
        game.setFEN(newFEN);
        game.moveHistory = [];
        ui.renderBoard();
        ui.updateEvalBar(game.engine.currentEval);
        ui.updateTurnIndicator(game.position.sideToMove);
      } catch (e) {
        alert('Неверный FEN');
      }
    }
  }
});

// Громкость
const volumeSlider = document.getElementById('volume-slider');
const volumeText = document.getElementById('volume-value-text');
const muteBtn = document.getElementById('mute-btn');
const soundOnIcon = document.getElementById('sound-on-icon');
const soundOffIcon = document.getElementById('sound-off-icon');

let isMuted = settings.muted;

volumeSlider.addEventListener('input', (e) => {
  const val = parseInt(e.target.value, 10);
  volumeText.textContent = `${val}%`;
  settings.volume = val;
  storage.saveSettings(settings);
});

muteBtn.addEventListener('click', () => {
  isMuted = !isMuted;
  settings.muted = isMuted;
  storage.saveSettings(settings);

  soundOnIcon.classList.toggle('hidden', isMuted);
  soundOffIcon.classList.toggle('hidden', !isMuted);
});

// Архив
document.getElementById('header-archive-btn').addEventListener('click', () => {
  const saved = storage.loadGame();
  if (saved) {
    alert(`Сохранённых партий: 1\nFEN: ${saved.fen}`);
  } else {
    alert('Нет сохранённых партий');
  }
});

// Режимы (вкладки)
document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;

    document.querySelectorAll('[data-mode]').forEach((b) => {
      b.className = 'mode-tab py-2 px-1 rounded-lg text-[11px] sm:text-xs font-semibold transition flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-100';
    });
    btn.className = 'mode-tab py-2 px-1 rounded-lg text-[11px] sm:text-xs font-semibold transition flex flex-col items-center gap-0.5 bg-emerald-600 text-white shadow';

    ['panel-play', 'panel-trainer', 'panel-exam', 'panel-review'].forEach((id) => {
      document.getElementById(id).classList.add('hidden');
    });
    document.getElementById(`panel-${mode}`).classList.remove('hidden');

    if (mode === 'trainer') {
      trainer.setLessons([]);
    }
  });
});

// -----------------------------
// Инициализация Stockfish движка
// -----------------------------

async function initEngine() {
  try {
    ui.updateEngineStatus('Загрузка Stockfish...');
    await game.initEngine('stockfish.js');
    ui.updateEngineStatus('Готов к ходу');

    if (game.aiColor === game.position.sideToMove) {
      ui.showThinking(true);
    }
  } catch (err) {
    console.error('Ошибка инициализации Stockfish:', err);
    ui.updateEngineStatus('Движок недоступен, используется локальная логика');
  }
}

initEngine();

// -----------------------------
// Экспорт для доступа из консоли
// -----------------------------

window.chessPro = { game, ui, trainer, storage };

// -----------------------------
// Регистрация Service Worker (PWA)
// -----------------------------

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      console.log('SW зарегистрирован:', reg.scope);
    })
    .catch((err) => {
      console.warn('Ошибка регистрации SW:', err);
    });
}
/**
 * LocalStorage — сохранение партий, прогресса тренера, настроек
 */

const STORAGE_KEYS = {
  GAME: 'nightchess_game_v1',
  TRAINER_PROGRESS: 'nightchess_trainer_progress_v1',
  SETTINGS: 'nightchess_settings_v1',
  EXAM_HISTORY: 'nightchess_exam_history_v1',
};

export const storage = {
  // Игра
  saveGame(state) {
    try {
      localStorage.setItem(STORAGE_KEYS.GAME, JSON.stringify(state));
    } catch (e) {
      console.warn('Не удалось сохранить игру:', e);
    }
  },

  loadGame() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.GAME);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('Не удалось загрузить игру:', e);
      return null;
    }
  },

  clearGame() {
    try {
      localStorage.removeItem(STORAGE_KEYS.GAME);
    } catch (e) {
      console.warn('Не удалось очистить игру:', e);
    }
  },

  // Прогресс тренера
  saveTrainerProgress(progress) {
    try {
      localStorage.setItem(STORAGE_KEYS.TRAINER_PROGRESS, JSON.stringify(progress));
    } catch (e) {
      console.warn('Не удалось сохранить прогресс тренера:', e);
    }
  },

  loadTrainerProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TRAINER_PROGRESS);
      return raw ? JSON.parse(raw) : { completed: [], accuracy: {}, weakTopics: [] };
    } catch (e) {
      console.warn('Не удалось загрузить прогресс тренера:', e);
      return { completed: [], accuracy: {}, weakTopics: [] };
    }
  },

  // Настройки
  saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.warn('Не удалось сохранить настройки:', e);
    }
  },

  loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return raw
        ? JSON.parse(raw)
        : {
            volume: 135,
            muted: false,
            pieceStyle: 'classic',
            boardTheme: 'wood',
            difficulty: 2,
            timeControl: 'none',
            side: 'white',
          };
    } catch (e) {
      console.warn('Не удалось загрузить настройки:', e);
      return {
        volume: 135,
        muted: false,
        pieceStyle: 'classic',
        boardTheme: 'wood',
        difficulty: 2,
        timeControl: 'none',
        side: 'white',
      };
    }
  },

  // История экзамена
  saveExamHistory(history) {
    try {
      localStorage.setItem(STORAGE_KEYS.EXAM_HISTORY, JSON.stringify(history));
    } catch (e) {
      console.warn('Не удалось сохранить историю экзамена:', e);
    }
  },

  loadExamHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.EXAM_HISTORY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.warn('Не удалось загрузить историю экзамена:', e);
      return [];
    }
  },
};
import { storage } from '../www/js/legacy/storage.js';

describe('LocalStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('saveGame и loadGame', () => {
    const state = { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', score: { player: 1, ai: 0, draw: 0 } };
    storage.saveGame(state);
    const loaded = storage.loadGame();
    expect(loaded.fen).toBe(state.fen);
    expect(loaded.score.player).toBe(1);
  });

  it('clearGame удаляет сохранение', () => {
    storage.saveGame({ fen: 'test' });
    expect(storage.loadGame()).not.toBeNull();
    storage.clearGame();
    expect(storage.loadGame()).toBeNull();
  });

  it('saveSettings и loadSettings с valores по умолчанию', () => {
    const settings = { volume: 100, muted: true, pieceStyle: 'wood' };
    storage.saveSettings(settings);
    const loaded = storage.loadSettings();
    expect(loaded.volume).toBe(100);
    expect(loaded.muted).toBe(true);
    expect(loaded.pieceStyle).toBe('wood');
  });

  it('loadSettings возвращает значения по умолчанию если пусто', () => {
    const loaded = storage.loadSettings();
    expect(loaded.volume).toBe(135);
    expect(loaded.muted).toBe(false);
    expect(loaded.pieceStyle).toBe('classic');
  });

  it('saveTrainerProgress и loadTrainerProgress', () => {
    const progress = { completed: ['lesson-1'], accuracy: { 'lesson-1': 100 }, weakTopics: [] };
    storage.saveTrainerProgress(progress);
    const loaded = storage.loadTrainerProgress();
    expect(loaded.completed).toContain('lesson-1');
  });

  it('saveExamHistory и loadExamHistory', () => {
    const history = [{ date: '2024-01-01', total: 10, correct: 8, percent: 80 }];
    storage.saveExamHistory(history);
    const loaded = storage.loadExamHistory();
    expect(loaded.length).toBe(1);
    expect(loaded[0].correct).toBe(8);
  });
});
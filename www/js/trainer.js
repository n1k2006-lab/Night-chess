/**
 * Trainer — логика режимов Тренажёр и Слепой экзамен.
 */

import { storage } from './storage.js';

export class Trainer {
  constructor(ui) {
    this.ui = ui;
    this.lessons = [];
    this.currentLesson = null;
    this.currentStep = 0;
    this.isPlaying = false;
    this.autoplayTimer = null;
    this.progress = storage.loadTrainerProgress();
    this.examHistory = storage.loadExamHistory();
    this.onLessonComplete = null;
    this.onStepChange = null;
    this.onCoachMessage = null;
  }

  setLessons(lessons) {
    this.lessons = lessons;
    this._renderCategoryFilters();
  }

  _renderCategoryFilters() {
    const container = document.getElementById('tr-category-filters');
    if (!container) return;

    const categories = [...new Set(this.lessons.map((l) => l.category))];
    container.innerHTML = '';

    categories.forEach((cat) => {
      const count = this.lessons.filter((l) => l.category === cat).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'px-2 py-1 rounded-lg text-[10px] font-semibold transition bg-slate-800 text-white shadow';
      btn.textContent = `${cat} (${count})`;
      btn.onclick = () => {
        this._filterLessons(cat);
      };
      container.appendChild(btn);
    });
  }

  _filterLessons(category) {
    const list = document.getElementById('tr-lesson-list');
    if (!list) return;

    const filtered = category === 'Все'
      ? this.lessons
      : this.lessons.filter((l) => l.category === category);

    list.innerHTML = '';
    filtered.forEach((lesson) => {
      const isCompleted = this.progress.completed.includes(lesson.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition text-xs ${isCompleted ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'}`;
      btn.innerHTML = `
        <span>${lesson.title}</span>
        <span class="text-[10px]">${isCompleted ? '✓' : lesson.moves.length} ходов</span>
      `;
      btn.onclick = () => this.startLesson(lesson);
      list.appendChild(btn);
    });

    this._updateMasteryBar();
  }

  _updateMasteryBar() {
    const total = this.lessons.length;
    const completed = this.progress.completed.length;
    const bar = document.getElementById('tr-mastery-bar');
    const text = document.getElementById('tr-total-progress');

    if (bar) bar.style.width = `${(completed / total) * 100}%`;
    if (text) text.textContent = `${completed} / ${total}`;
  }

  startLesson(lesson) {
    this.currentLesson = lesson;
    this.currentStep = 0;
    this.isPlaying = true;

    const title = document.getElementById('tr-lesson-title');
    const desc = document.getElementById('tr-lesson-desc');
    const catBadge = document.getElementById('tr-cat-badge');
    const sideBadge = document.getElementById('tr-side-badge');

    if (title) title.textContent = lesson.title;
    if (desc) desc.textContent = lesson.description || '';
    if (catBadge) catBadge.textContent = lesson.category;
    if (sideBadge) sideBadge.textContent = lesson.side === 'w' ? 'За белых' : 'За чёрных';

    this._updateLessonUI();
    this._showCoach('Сделайте ход по теории или нажмите «Подсказка».');
  }

  _updateLessonUI() {
    const counter = document.getElementById('tr-step-counter');
    const accuracy = document.getElementById('tr-line-accuracy');
    const progressBar = document.getElementById('tr-progress-bar');
    const doneCheck = document.getElementById('tr-done-check');

    if (!this.currentLesson) return;

    const total = this.currentLesson.moves.length;
    const correct = this.currentStep;
    const pct = total > 0 ? (correct / total) * 100 : 0;

    if (counter) counter.textContent = `${correct} / ${total}`;
    if (accuracy) accuracy.textContent = `Точность: ${pct.toFixed(0)}%`;
    if (progressBar) progressBar.style.width = `${pct}%`;
    if (doneCheck) {
      doneCheck.classList.toggle('hidden', !this.progress.completed.includes(this.currentLesson.id));
    }
  }

  checkMove(moveSan) {
    if (!this.currentLesson || !this.isPlaying) return false;

    const expectedMove = this.currentLesson.moves[this.currentStep];
    const isCorrect = moveSan === expectedMove.san;

    if (isCorrect) {
      this.currentStep++;
      this._updateLessonUI();

      if (this.currentStep >= this.currentLesson.moves.length) {
        this._completeLesson();
      } else {
        this._showCoach(this.currentLesson.moves[this.currentStep].comment || 'Продолжайте по теории.');
      }
    } else {
      this._showCoach('Ошибка! Попробуйте ещё раз.');
      this._recordMistake();
    }

    return isCorrect;
  }

  _completeLesson() {
    this.isPlaying = false;
    if (!this.progress.completed.includes(this.currentLesson.id)) {
      this.progress.completed.push(this.currentLesson.id);
      storage.saveTrainerProgress(this.progress);
    }
    this._updateMasteryBar();

    const btn = document.getElementById('tr-done-check');
    if (btn) btn.classList.remove('hidden');

    if (this.onLessonComplete) {
      this.onLessonComplete(this.currentLesson);
    }

    this._showCoach('Урок завершён! Отличная работа.');
  }

  _recordMistake() {
    const weak = this.progress.weakTopics || [];
    if (this.currentLesson && !weak.includes(this.currentLesson.id)) {
      weak.push(this.currentLesson.id);
      this.progress.weakTopics = weak;
      storage.saveTrainerProgress(this.progress);
    }
  }

  _showCoach(text) {
    const el = document.getElementById('tr-coach-text');
    if (el) el.textContent = text;
    if (this.onCoachMessage) this.onCoachMessage(text);
  }

  resetLesson() {
    this.currentStep = 0;
    this._updateLessonUI();
    this._showCoach('Сделайте ход по теории или нажмите «Подсказка».');
  }

  getHint() {
    if (!this.currentLesson || this.currentStep >= this.currentLesson.moves.length) return null;
    return this.currentLesson.moves[this.currentStep];
  }

  // Экзамен
  startExam(lessons, count = 10) {
    this.examLessons = lessons.slice(0, count);
    this.examIndex = 0;
    this.examScore = 0;
    this._showExamQuestion();
  }

  _showExamQuestion() {
    if (this.examIndex >= this.examLessons.length) {
      this._endExam();
      return;
    }

    const lesson = this.examLessons[this.examIndex];
    this._showCoach(`Вопрос ${this.examIndex + 1}/${this.examLessons.length}. Найдите лучший ход.`);
  }

  _endExam() {
    const pct = this.examLessons.length > 0 ? (this.examScore / this.examLessons.length) * 100 : 0;
    const result = {
      date: new Date().toISOString(),
      total: this.examLessons.length,
      correct: this.examScore,
      percent: pct,
    };

    this.examHistory.push(result);
    storage.saveExamHistory(this.examHistory);

    if (this.onLessonComplete) {
      this.onLessonComplete({ type: 'exam', result });
    }
  }

  getProgress() {
    return this.progress;
  }

  getExamHistory() {
    return this.examHistory;
  }
}
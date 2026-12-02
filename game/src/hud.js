// DOM HUD: score, lives, quarter + clock, combo, best, toasts, overlays.
export class Hud {
  constructor() {
    this.el = {
      score: document.getElementById('score'),
      combo: document.getElementById('combo'),
      lives: document.getElementById('lives'),
      quarterLabel: document.getElementById('quarter-label'),
      quarter: document.getElementById('quarter'),
      clock: document.getElementById('clock'),
      best: document.getElementById('best'),
      banner: document.getElementById('banner'),
      statsLine: document.getElementById('stats-line'),
      matchup: document.getElementById('matchup'),
      toast: document.getElementById('toast'),
      title: document.getElementById('title-screen'),
      over: document.getElementById('gameover-screen'),
      pause: document.getElementById('pause-screen'),
      finalScore: document.getElementById('final-score'),
      finalStats: document.getElementById('final-stats'),
      finalBest: document.getElementById('final-best'),
      status: document.getElementById('status'),
    };
    this.toastTimer = 0;
    this.last = {};
  }
  set(key, value) {
    if (this.last[key] === value) return;
    this.last[key] = value;
    if (key === 'score') this.el.score.textContent = value;
    if (key === 'combo') this.el.combo.textContent = value > 1 ? `COMBO x${value} — HOT STREAK!` : '';
    if (key === 'lives') this.el.lives.innerHTML = '&#127936;'.repeat(value) + '<span style="opacity:0.25">' + '&#127936;'.repeat(Math.max(0, 3 - value)) + '</span>';
    if (key === 'quarter') { this.el.quarterLabel.textContent = `QUARTER ${value}`; }
    if (key === 'quarterTime') this.el.quarter.textContent = `Q${this.last.quarter || 1} · ${value}`;
    if (key === 'clock') {
      this.el.clock.textContent = value;
      this.el.clock.classList.toggle('low', value <= 5);
    }
    if (key === 'best') this.el.best.textContent = value;
    if (key === 'banner') this.el.banner.textContent = value;
    if (key === 'stats') this.el.statsLine.textContent = value;
    if (key === 'matchup') this.el.matchup.textContent = value;
  }
  toast(main, sub = '') {
    this.el.toast.innerHTML = sub ? `${main}<small>${sub}</small>` : main;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 1400);
  }
  showTitle(show) { this.el.title.classList.toggle('hidden', !show); }
  showOver(show, stats) {
    this.el.over.classList.toggle('hidden', !show);
    this.el.banner.classList.toggle('hidden', show);
    if (show && stats) {
      this.el.finalScore.textContent = stats.score;
      this.el.finalStats.textContent = `${stats.baskets} baskets · Quarter ${stats.quarter} · Best combo x${stats.bestCombo}`;
      this.el.finalBest.textContent = stats.newBest ? 'NEW BEST! The crowd goes wild!' : `Best score: ${stats.best}`;
    }
  }
  showPause(show) { this.el.pause.classList.toggle('hidden', !show); }
  announce(msg) { this.el.status.textContent = msg; }
}

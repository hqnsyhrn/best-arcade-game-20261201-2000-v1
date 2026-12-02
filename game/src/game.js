// COURT CLASH — game state, input, defender AI, shooting, scoring, quarters.
// Core loop: dribble past defenders, beat the 24s shot clock, drop buckets.
// Lose a life on a steal, a block, or a shot-clock violation. 3 lives.
import * as THREE from 'three';
import { Ball } from './ball.js';
import { makeHuman } from './players.js';
import { buildCourt, COURT } from './court.js';
import { Hud } from './hud.js';
import { Sfx } from './audio.js';
import { clamp, dist2d, lerp, makeLabelSprite, mulberry32 } from './util.js';

const QUARTER_LEN = 75;
const SHOT_CLOCK = 24;
const HERO_SPEED = 7.6;

export class Game {
  constructor(scene, camera, renderer, players = null) {
    this.scene = scene; this.camera = camera; this.renderer = renderer;
    this.rng = mulberry32(1337);
    this.court = buildCourt(scene);
    this.hud = new Hud();
    this.sfx = new Sfx();
    this.ball = new Ball(scene);
    this.state = 'title'; // title | play | over
    this.paused = false;
    this.frozen = false; // screenshot staging: render only, no gameplay
    this.time = 0;
    this.score = 0; this.best = 0; this.lives = 3;
    this.quarter = 1; this.quarterT = QUARTER_LEN; this.clock = SHOT_CLOCK;
    this.combo = 0; this.bestCombo = 0; this.baskets = 0;
    this.hotStreak = false;
    this.shotLock = 0; this.jumpT = 0; this.stealT = 0;
    this.camShake = 0; this.fovPunch = 0;
    this.pickupTimer = 9;
    this.labelTimer = 0;
    try { this.best = parseInt(localStorage.getItem('court-clash-best') || '0', 10) || 0; } catch { this.best = 0; }
    this.keys = {};
    this.heroAngle = 0; this.heroSpeed = 0;

    // --- Hero: RICO #23, red jersey, mid-court start ---
    // Tripo rigged model when loaded, procedural human as fallback.
    this.hero = players?.hero ?? makeHuman({ jersey: 0xe53935, shorts: 0x1e3a5f, skin: 0x8d5a2b, shoes: 0xffffff, number: 23, name: 'RICO #23', band: 0xffb300 });
    this.hero.group.position.set(-6, 0, 0);
    scene.add(this.hero.group);

    // --- Defenders ---
    this.defenders = [];
    const defs = [
      { jersey: 0x1565c0, shorts: 0x0d1b2a, skin: 0xe8b98a, name: 'BRUNO', band: 0x1565c0 },
      { jersey: 0x00897b, shorts: 0x0d1b2a, skin: 0x6d4c41, name: 'MACK', band: 0x00897b },
      { jersey: 0x6a1b9a, shorts: 0x0d1b2a, skin: 0xe8b98a, name: 'VIC', band: 0x6a1b9a },
    ];
    defs.forEach((d, i) => {
      const h = players?.defenders?.[i] ?? makeHuman({ ...d, number: 4 + i, scale: 1.02 });
      h.group.position.set(4 + i * 2, 0, -2 + i * 2);
      scene.add(h.group);
      this.defenders.push({ ...h, home: new THREE.Vector3(4 + i * 2, 0, -2 + i * 2), speed: 5.2, patrol: 0 });
    });

    // --- Pickups (spawned in play) ---
    this.pickup = null;

    // Ball callbacks.
    this.ball.onScore = (three) => this.onBasket(three);
    this.ball.onMiss = () => this.onMiss();

    // Input.
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    document.getElementById('game').addEventListener('pointerdown', () => {
      if (this.state === 'play' && !this.paused) this.tryShoot();
    });
    document.getElementById('title-screen').addEventListener('click', () => this.start());
    document.getElementById('gameover-screen').addEventListener('click', () => this.restart());

    this.hud.set('best', this.best);
    this.hud.set('score', 0);
    this.hud.set('lives', 3);
    this.hud.set('quarter', 1);
    this.hud.set('quarterTime', this.fmtTime(QUARTER_LEN));
    this.hud.set('clock', SHOT_CLOCK);
    this.court.drawScoreboard(0, 1, SHOT_CLOCK, this.best);
    this.ball.place(-6, 0);
    this.hero.label.draw('RICO #23', 'YOU • BALL', 1, '#43a047');
  }

  fmtTime(s) { const m = Math.floor(s / 60); const r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; }
  targetRim() { return this.court.hoops[0].rim; } // attack +x hoop

  onKey(e, down) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    this.keys[k] = down;
    if (!down) return;
    if (k === 'enter') {
      if (this.state === 'title') this.start();
      else if (this.state === 'over') this.restart();
    }
    if (k === ' ' && this.state === 'play' && !this.paused) this.tryShoot();
    if (k === 'r' && (this.state === 'over' || this.state === 'play')) this.restart();
    if (k === 'p' && this.state === 'play') { this.paused = !this.paused; this.hud.showPause(this.paused); }
    if (k === 'm') { this.sfx.muted = !this.sfx.muted; this.hud.toast(this.sfx.muted ? 'MUTED' : 'SOUND ON'); }
    if (k !== ' ' && k !== 'enter') this.sfx.ensure();
  }

  start() {
    if (this.state !== 'title') return;
    this.state = 'play';
    this.hud.showTitle(false);
    this.sfx.ensure(); this.sfx.whistle();
    this.hud.toast('TIP-OFF!', 'First to the rack wins');
    this.hud.announce('Game started. Dribble with WASD, shoot with Space.');
  }

  restart() {
    this.score = 0; this.lives = 3; this.quarter = 1; this.quarterT = QUARTER_LEN;
    this.clock = SHOT_CLOCK; this.combo = 0; this.bestCombo = 0; this.baskets = 0;
    this.hotStreak = false; this.stealT = 0; this.shotLock = 0;
    this.state = 'play'; this.paused = false; this.frozen = false;
    this.hero.group.position.set(-6, 0, 0);
    this.defenders.forEach((d, i) => { d.group.position.copy(d.home); });
    this.clearPickup();
    this.court.setScoreboardVisible(true);
    this.ball.place(-6, 0);
    this.hud.showOver(false); this.hud.showPause(false); this.hud.showTitle(false);
    this.hud.set('score', 0); this.hud.set('lives', 3); this.hud.set('quarter', 1);
    this.hud.set('quarterTime', this.fmtTime(QUARTER_LEN)); this.hud.set('clock', SHOT_CLOCK);
    this.hud.set('combo', 0); this.hud.set('best', this.best);
    this.court.drawScoreboard(0, 1, SHOT_CLOCK, this.best);
    this.sfx.whistle(); this.hud.toast('TIP-OFF!', 'Run it back');
  }

  loseLife(reason) {
    if (this.state !== 'play') return;
    this.lives -= 1; this.combo = 0;
    this.hud.set('lives', this.lives); this.hud.set('combo', 0);
    this.camShake = 0.5; this.sfx.steal();
    this.hud.toast(reason, this.lives > 0 ? `${this.lives} ${this.lives === 1 ? 'LIFE' : 'LIVES'} LEFT` : 'NO LIVES LEFT');
    if (this.lives <= 0) { this.gameOver(); return; }
    // Turnover reset: hero back to mid-court with the ball.
    this.hero.group.position.set(-6, 0, 0);
    this.defenders.forEach((d, i) => { d.group.position.copy(d.home); });
    this.clock = SHOT_CLOCK; this.stealT = 0;
    this.ball.place(-6, 0);
    this.hud.set('clock', SHOT_CLOCK);
  }

  gameOver() {
    this.state = 'over';
    const newBest = this.score > this.best;
    if (newBest) { this.best = this.score; try { localStorage.setItem('court-clash-best', String(this.best)); } catch { /* ignore */ } }
    this.hud.set('best', this.best);
    this.sfx.buzzer();
    this.hud.showOver(true, { score: this.score, baskets: this.baskets, quarter: this.quarter, bestCombo: this.bestCombo, newBest, best: this.best });
    this.hud.announce(`Game over. Final score ${this.score}.`);
    this.court.drawScoreboard(this.score, this.quarter, 0, this.best);
  }

  tryShoot() {
    if (this.shotLock > 0 || this.ball.mode === 'shot' || this.ball.mode === 'loose') return;
    const rim = this.targetRim();
    const heroPos = this.hero.group.position;
    const d = dist2d(heroPos.x, heroPos.z, rim.x, rim.z);
    const three = d > 6.5;
    let p = d < 2.5 ? 0.9 : d < 4.5 ? 0.68 : d < 6.5 ? 0.55 : 0.42;
    const nd = this.nearestDefenderDist();
    if (nd < 1.3) p -= 0.3; else if (nd < 2.5) p -= 0.15;
    if (this.hotStreak) p += 0.25;
    p = clamp(p, 0.08, 0.97);
    const made = this.rng() < p;
    const blocked = nd < 1.3 && this.rng() < 0.35;
    this.shotLock = 0.7; this.jumpT = 0.7;
    this.hero.setPose('shoot', 0, { k: 1 });
    if (blocked) {
      this.ball.mode = 'loose';
      this.ball.pos.set(heroPos.x + 0.8, 1.6, heroPos.z);
      this.ball.vel.set(2.5, 2.0, (this.rng() - 0.5) * 3);
      this.sfx.rim();
      this.loseLife('BLOCKED!');
      return;
    }
    this.ball.shoot(rim, made, three);
    if (!made) this.sfx.tone(500, 0.1, 'triangle', 0.1);
  }

  onBasket(three) {
    this.baskets += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    let pts = (three ? 3 : 2) + Math.min(this.combo - 1, 4);
    if (this.hotStreak) { pts *= 2; this.hotStreak = false; this.hud.set('banner', 'SHOOT WITH SPACE — GET OPEN, BEAT THE CLOCK'); }
    this.score += pts;
    this.clock = SHOT_CLOCK;
    this.hud.set('score', this.score); this.hud.set('combo', this.combo); this.hud.set('clock', SHOT_CLOCK);
    this.hud.toast(three ? `THREE! +${pts}` : `BUCKET! +${pts}`, this.combo > 1 ? `Combo x${this.combo}` : 'Nice shot!');
    this.sfx.swish(); this.sfx.cheer(); this.sfx.ding();
    this.court.cheer(); this.fovPunch = 0.5;
    this.court.drawScoreboard(this.score, this.quarter, Math.ceil(this.clock), this.best);
    this.hero.setPose('celebrate', 0);
    setTimeout(() => { if (this.state === 'play') this.hero.setPose('dribble', 0); }, 450);
  }

  onMiss() {
    this.combo = 0;
    this.hud.set('combo', 0);
    this.hud.toast('OFF THE RIM', 'Chase the rebound!');
    this.sfx.rim();
  }

  nearestDefenderDist() {
    let m = 99;
    for (const d of this.defenders) m = Math.min(m, dist2d(this.hero.group.position.x, this.hero.group.position.z, d.group.position.x, d.group.position.z));
    return m;
  }

  activeDefenders() { return this.quarter >= 3 ? 3 : 2; }

  spawnPickup() {
    this.clearPickup();
    const type = this.rng() < 0.5 ? 'energy' : 'hot';
    const g = new THREE.Group();
    const col = type === 'energy' ? 0xffd54f : 0xff4081;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.3 }));
    core.castShadow = true; g.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }));
    ring.rotation.x = Math.PI / 2.5; g.add(ring);
    const label = makeLabelSprite();
    label.draw(type === 'energy' ? 'ENERGY' : 'HOT BALL', type === 'energy' ? '+50 PTS' : 'NEXT SHOT x2', null);
    label.sprite.position.y = 1.1; g.add(label.sprite);
    const x = (this.rng() * 2 - 1) * 11;
    const z = (this.rng() * 2 - 1) * 5.5;
    g.position.set(x, 1.0, z);
    this.scene.add(g);
    this.pickup = { group: g, type, ring, t: 0 };
  }
  clearPickup() { if (this.pickup) { this.scene.remove(this.pickup.group); this.pickup = null; } }

  update(dt) {
    this.time += dt;
    this.court.update(dt, this.time);
    if (this.state === 'title') {
      // Idle attract mode: hero dribbles in place, defenders shuffle.
      this.hero.setPose('dribble', this.time * 6);
      this.defenders.forEach((d, i) => { d.setPose('guard', this.time * 3 + i * 2); });
      this.ball.update(dt, this.court.hoops);
      this.updateCamera(dt, true);
      return;
    }
    if (this.state === 'over' || this.paused) {
      this.ball.update(dt, this.court.hoops);
      this.updateCamera(dt, false);
      return;
    }
    if (this.frozen) { // screenshot staging: hold the frame, keep crowd alive
      this.updateCamera(dt, false);
      return;
    }
    // --- Timers ---
    this.quarterT -= dt;
    if (this.quarterT <= 0) {
      this.quarter += 1; this.quarterT = QUARTER_LEN; this.clock = SHOT_CLOCK;
      this.hud.set('quarter', this.quarter); this.hud.set('clock', SHOT_CLOCK);
      this.sfx.whistle();
      this.hud.toast(`QUARTER ${this.quarter}`, 'Defence steps up — faster, tighter');
      this.court.drawScoreboard(this.score, this.quarter, SHOT_CLOCK, this.best);
    }
    this.clock -= dt;
    if (this.clock <= 0) { this.clock = SHOT_CLOCK; this.sfx.buzzer(); this.loseLife('SHOT CLOCK!'); }
    this.hud.set('quarterTime', this.fmtTime(Math.max(0, this.quarterT)));
    this.hud.set('clock', Math.ceil(Math.max(0, this.clock)));
    if (Math.ceil(this.clock) !== Math.ceil(this.clock + dt)) this.court.drawScoreboard(this.score, this.quarter, Math.ceil(this.clock), this.best);

    // --- Hero movement ---
    const k = this.keys;
    let mx = (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0);
    let mz = (k['s'] || k['arrowdown'] ? 1 : 0) - (k['w'] || k['arrowup'] ? 1 : 0);
    const moving = (mx !== 0 || mz !== 0) && this.shotLock <= 0;
    if (moving) {
      const len = Math.hypot(mx, mz); mx /= len; mz /= len;
      const hp = this.hero.group.position;
      hp.x = clamp(hp.x + mx * HERO_SPEED * dt, -COURT.halfLen + 0.6, COURT.halfLen - 0.6);
      hp.z = clamp(hp.z + mz * HERO_SPEED * dt, -COURT.halfWid + 0.6, COURT.halfWid - 0.6);
      const targetAngle = Math.atan2(mx, mz);
      let da = targetAngle - this.heroAngle;
      while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      this.heroAngle += da * Math.min(1, dt * 12);
      this.hero.group.rotation.y = this.heroAngle;
      this.heroSpeed = lerp(this.heroSpeed, 1, dt * 8);
    } else {
      this.heroSpeed = lerp(this.heroSpeed, 0, dt * 8);
    }
    // Jump arc on shoot.
    if (this.jumpT > 0) {
      this.jumpT -= dt;
      const t = 1 - this.jumpT / 0.7;
      this.hero.group.position.y = Math.sin(t * Math.PI) * 0.85;
    } else this.hero.group.position.y = 0;
    if (this.shotLock > 0) this.shotLock -= dt;
    // Pose.
    if (this.jumpT > 0) this.hero.setPose('shoot', 0, { k: Math.sin((1 - this.jumpT / 0.7) * Math.PI) });
    else if (this.heroSpeed > 0.15) this.hero.setPose(this.ball.mode === 'dribble' ? 'dribble' : 'run', this.time * 11);
    else this.hero.setPose('idle', this.time * 2);

    // --- Ball follows hero while dribbling ---
    if (this.ball.mode === 'dribble') {
      const hp = this.hero.group.position;
      const fx = Math.sin(this.heroAngle), fz = Math.cos(this.heroAngle);
      this.ball.pos.set(hp.x + fx * 0.55, this.ball.pos.y, hp.z + fz * 0.55);
      if (Math.floor(this.time * 4.6) !== Math.floor((this.time - dt) * 4.6)) this.sfx.bounce();
    }
    this.ball.update(dt, this.court.hoops);
    // Rebound pickup.
    if (this.ball.mode === 'loose') {
      const bp = this.ball.pos, hp = this.hero.group.position;
      if (dist2d(bp.x, bp.z, hp.x, hp.z) < 0.85 && bp.y < 1.2) {
        this.ball.mode = 'dribble';
        this.hud.toast('REBOUND!', 'Reset — take the shot');
        this.clock = Math.max(this.clock, 14);
      }
    }

    // --- Defender AI ---
    const nDef = this.activeDefenders();
    this.defenders.forEach((d, i) => {
      const active = i < nDef;
      d.group.visible = active;
      d.label.sprite.visible = active;
      if (!active) return;
      const dp = d.group.position; const hp = this.hero.group.position;
      const rim = this.targetRim();
      let tx, tz;
      if (this.ball.mode === 'loose') { tx = this.ball.pos.x; tz = this.ball.pos.z; }
      else if (i === 0) {
        // Primary: stay between hero and hoop, close in when hero has the ball.
        const gx = lerp(hp.x, rim.x, 0.35), gz = lerp(hp.z, rim.z, 0.35);
        const dd = dist2d(hp.x, hp.z, dp.x, dp.z);
        if (dd > 1.4) { tx = gx; tz = gz; } else { tx = hp.x; tz = hp.z; }
      } else {
        // Help defender: patrol the paint, help when hero is near the hoop.
        const hd = dist2d(hp.x, hp.z, rim.x, rim.z);
        if (hd < 5) { tx = lerp(hp.x, rim.x, 0.5); tz = lerp(hp.z, rim.z, 0.5); }
        else { d.patrol += dt * 0.25; tx = Math.sin(d.patrol + i * 2) * 4; tz = Math.cos(d.patrol * 0.8 + i) * 3; }
      }
      const dx = tx - dp.x, dz = tz - dp.z;
      const dl = Math.hypot(dx, dz);
      if (dl > 0.15) {
        const sp = d.speed + (this.quarter - 1) * 0.45;
        dp.x += (dx / dl) * sp * dt; dp.z += (dz / dl) * sp * dt;
        d.group.rotation.y = Math.atan2(dx, dz);
        d.setPose('guard', this.time * 7 + i * 2);
      } else d.setPose('guard', this.time * 2 + i);
      dp.x = clamp(dp.x, -COURT.halfLen + 0.5, COURT.halfLen - 0.5);
      dp.z = clamp(dp.z, -COURT.halfWid + 0.5, COURT.halfWid - 0.5);
    });
    // Separation between defenders.
    for (let i = 0; i < nDef; i++) for (let j = i + 1; j < nDef; j++) {
      const a = this.defenders[i].group.position, b = this.defenders[j].group.position;
      const dd = dist2d(a.x, a.z, b.x, b.z);
      if (dd < 0.9 && dd > 0.01) {
        const push = (0.9 - dd) / 2;
        const nx = (a.x - b.x) / dd, nz = (a.z - b.z) / dd;
        a.x += nx * push; a.z += nz * push; b.x -= nx * push; b.z -= nz * push;
      }
    }
    // Steal pressure: defender glued to the hero while dribbling.
    const nd = this.nearestDefenderDist();
    if (this.ball.mode === 'dribble' && nd < 1.15) {
      this.stealT += dt;
      if (this.stealT > 0.9) { this.stealT = 0; this.loseLife('STOLEN!'); }
    } else this.stealT = Math.max(0, this.stealT - dt * 2);

    // --- Pickups ---
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0 && !this.pickup) { this.spawnPickup(); this.pickupTimer = 12; }
    if (this.pickup) {
      const p = this.pickup;
      p.t += dt;
      p.group.position.y = 1.0 + Math.sin(p.t * 3) * 0.15;
      p.ring.rotation.z += dt * 2;
      const hp = this.hero.group.position;
      if (dist2d(p.group.position.x, p.group.position.z, hp.x, hp.z) < 1.1) {
        if (p.type === 'energy') { this.score += 50; this.hud.set('score', this.score); this.hud.toast('ENERGY +50', 'Sweet!'); }
        else { this.hotStreak = true; this.hud.set('banner', 'HOT BALL! NEXT SHOT x2 — SHOOT NOW'); this.hud.toast('HOT BALL!', 'Next shot scores double'); }
        this.sfx.ding();
        this.clearPickup();
      }
    }

    // --- Labels (10 Hz) ---
    this.labelTimer += dt;
    if (this.labelTimer > 0.1) {
      this.labelTimer = 0;
      const hp = this.hero.group.position;
      this.hero.label.draw('RICO #23', this.ball.mode === 'dribble' ? 'YOU • BALL' : 'YOU', 1, '#43a047');
      this.defenders.forEach((d, i) => {
        if (i >= nDef) return;
        const dd = dist2d(hp.x, hp.z, d.group.position.x, d.group.position.z);
        const contest = clamp(1 - dd / 4, 0, 1);
        d.label.draw(d.name, `${dd.toFixed(1)}m`, contest, contest > 0.6 ? '#ff5252' : '#ffb300');
      });
      const pressure = this.quarter === 1 ? 'PRESSURE LOW' : this.quarter === 2 ? 'PRESSURE RISING' : 'FULL PRESS';
      const defSpd = (5.2 + (this.quarter - 1) * 0.45).toFixed(1);
      this.hud.set('stats', `${this.baskets} BUCKETS • BEST COMBO x${this.bestCombo}${this.hotStreak ? ' • HOT BALL x2' : ''} • DEF SPD ${defSpd}`);
      const defNames = this.defenders.slice(0, nDef).map((d) => d.name).join(' • ');
      this.hud.set('matchup', `${defNames} — ${nDef} ON COURT • ${pressure}`);
    }

    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt);
    if (this.fovPunch > 0) this.fovPunch = Math.max(0, this.fovPunch - dt * 2);
    this.updateCamera(dt, false);
  }

  updateCamera(dt, attract) {
    const hp = this.hero.group.position;
    const cx = clamp(hp.x - 4.4, -9, 4);
    const target = new THREE.Vector3(cx, 4.9, 6.8);
    const look = new THREE.Vector3(clamp(hp.x + 2.8, -6, 10), 1.1, -0.4);
    if (attract) { target.set(-6, 5.4, 8.2); look.set(2, 1.0, 0); }
    this.camera.position.lerp(target, Math.min(1, dt * 3.2));
    if (this.camShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.25;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.25;
    }
    this.camera.lookAt(look);
    const fov = 55 + this.fovPunch * 6;
    if (Math.abs(this.camera.fov - fov) > 0.1) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  /** Deterministic staged states for screenshots (autopilot OFF, frozen). */
  stageShot(name) {
    this.frozen = true;
    this.state = 'play';
    this.hud.showTitle(false); this.hud.showOver(false); this.hud.showPause(false);
    const hp = this.hero.group.position;
    const setScore = (s, q, c, combo, lives, qt, baskets) => {
      this.score = s; this.quarter = q; this.clock = c; this.combo = combo; this.lives = lives; this.quarterT = qt;
      this.baskets = baskets || 0; this.bestCombo = combo;
      this.hud.set('score', s); this.hud.set('quarter', q); this.hud.set('clock', c);
      this.hud.set('combo', combo); this.hud.set('lives', lives);
      this.hud.set('quarterTime', this.fmtTime(qt));
      const defSpd = (5.2 + (q - 1) * 0.45).toFixed(1);
      this.hud.set('stats', `${this.baskets} BUCKETS • BEST COMBO x${this.bestCombo} • DEF SPD ${defSpd}`);
      this.court.drawScoreboard(s, q, c, this.best);
    };
    const placeDef = (i, x, z, pose) => {
      const d = this.defenders[i];
      d.group.visible = true; d.label.sprite.visible = true;
      d.group.position.set(x, 0, z);
      d.group.rotation.y = Math.atan2(hp.x - x, hp.z - z);
      d.setPose(pose || 'guard', 1.2 + i);
      const dd = dist2d(hp.x, hp.z, x, z);
      const contest = clamp(1 - dd / 4, 0, 1);
      d.label.draw(d.name, `${dd.toFixed(1)}m`, contest, contest > 0.6 ? '#ff5252' : '#ffb300');
    };
    this.clearPickup();
    this.court.setScoreboardVisible(name !== 'end');
    if (name === 'cover') {
      setScore(24, 2, 18, 3, 3, 42, 10);
      this.hud.set('matchup', 'BRUNO • MACK — 2 ON COURT • PRESSURE RISING');
      hp.set(8.2, 0.85, 1.2); this.hero.group.rotation.y = Math.PI / 2;
      this.hero.setPose('shoot', 0, { k: 1 });
      this.hero.label.draw('RICO #23', 'YOU • SHOOTING', 1, '#43a047');
      this.ball.mode = 'shot';
      this.ball.pos.set(10.6, 3.6, 0.6); this.ball.sync();
      placeDef(0, 7.2, -0.5, 'guard'); placeDef(1, 5.2, -3.4, 'guard');
      this.defenders[2].group.visible = false; this.defenders[2].label.sprite.visible = false;
      this.spawnPickup(); this.pickup.group.position.set(-2.5, 1.0, 3.2);
      this.camera.position.set(3.8, 4.9, 6.8);
      this.camera.lookAt(9.8, 1.9, 0.4);
      this.hud.set('banner', 'QUARTER 2 — RICO IS HEATING UP');
    } else if (name === 'play') {
      setScore(12, 1, 21, 1, 3, 58, 5);
      this.hud.set('matchup', 'BRUNO • MACK — 2 ON COURT • PRESSURE LOW');
      hp.set(2.0, 0, 2.0); this.hero.group.rotation.y = Math.PI / 2;
      this.hero.setPose('dribble', 2.1);
      this.hero.label.draw('RICO #23', 'YOU • BALL', 1, '#43a047');
      this.ball.mode = 'dribble';
      this.ball.pos.set(2.55, 0.6, 2.0); this.ball.sync();
      placeDef(0, 4.4, 3.4, 'guard'); placeDef(1, 6.4, -2.6, 'guard');
      this.defenders[2].group.visible = false; this.defenders[2].label.sprite.visible = false;
      this.spawnPickup(); this.pickup.group.position.set(-0.5, 1.0, -3.0);
      this.camera.position.set(-2.4, 4.9, 6.8);
      this.camera.lookAt(4.2, 1.3, 0.3);
      this.hud.set('banner', 'BEAT BRUNO — SPACE TO SHOOT');
    } else if (name === 'action') {
      setScore(31, 3, 9, 4, 2, 30, 13);
      this.hud.set('matchup', 'BRUNO • MACK • VIC — 3 ON COURT • FULL PRESS');
      hp.set(10.4, 0.7, -1.0); this.hero.group.rotation.y = Math.PI / 2;
      this.hero.setPose('shoot', 0, { k: 0.9 });
      this.hero.label.draw('RICO #23', 'YOU • AND-ONE!', 1, '#43a047');
      this.ball.mode = 'shot';
      this.ball.pos.set(12.1, 3.1, -0.3); this.ball.sync();
      placeDef(0, 12.3, 0.8, 'guard'); placeDef(1, 8.2, -4.0, 'guard'); placeDef(2, 5.6, -3.6, 'guard');
      this.camera.position.set(6.0, 4.9, 6.8);
      this.camera.lookAt(11.2, 2.0, -0.6);
      this.hud.set('banner', 'SHOT CLOCK 9 — TAKE IT!');
      this.hud.toast('AND-ONE!', 'Foul on the shot — bonus point');
    } else if (name === 'end') {
      this.state = 'over';
      this.score = 47; this.baskets = 19; this.bestCombo = 5; this.quarter = 3;
      this.best = Math.max(this.best, 47);
      this.lives = 0; this.clock = 0; this.quarterT = 0; this.combo = 0;
      this.hud.set('score', 47); this.hud.set('lives', 0); this.hud.set('quarter', 3);
      this.hud.set('clock', 0); this.hud.set('quarterTime', '0:00'); this.hud.set('combo', 0);
      this.hud.set('best', this.best);
      this.hud.set('stats', '19 BUCKETS • BEST COMBO x5 • DEF SPD 6.1');
      this.hud.set('matchup', 'BRUNO • MACK • VIC — GAME OVER');
      this.court.drawScoreboard(47, 3, 0, this.best);
      hp.set(-2, 0, 0); this.hero.setPose('idle', 1);
      this.hero.label.draw('RICO #23', 'YOU', 1, '#43a047');
      this.defenders.forEach((d) => { d.group.position.set(d.home.x, 0, d.home.z); d.setPose('idle', 1); });
      this.ball.mode = 'loose'; this.ball.pos.set(-1, 0.24, 0.8); this.ball.sync();
      this.camera.position.set(-8.5, 7.0, 10.0);
      this.camera.lookAt(0, 1.2, 0);
      this.hud.showOver(true, { score: 47, baskets: 19, quarter: 3, bestCombo: 5, newBest: true, best: 47 });
    }
  }
}

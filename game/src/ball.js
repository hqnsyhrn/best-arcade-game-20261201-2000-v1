// Basketball: dribble bounce, shot arc, rim/board bounce, loose-ball roll.
import * as THREE from 'three';
import { clamp } from './util.js';

export function makeBall() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8590c, roughness: 0.55 });
  const seamM = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.6 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), mat);
  sphere.castShadow = true; g.add(sphere);
  for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.012, 6, 28), seamM);
    seam.rotation.x = rx; seam.rotation.z = rz; g.add(seam);
  }
  return g;
}

export class Ball {
  constructor(scene) {
    this.mesh = makeBall();
    scene.add(this.mesh);
    this.pos = new THREE.Vector3(0, 0.24, 0);
    this.vel = new THREE.Vector3();
    this.mode = 'held'; // held | dribble | shot | loose
    this.spin = 0;
    this.shot = null; // { from, to, t, dur, made, three }
    this.onScore = null;
    this.onMiss = null;
  }
  place(x, z) { this.pos.set(x, 0.24, z); this.vel.set(0, 0, 0); this.mode = 'dribble'; this.sync(); }
  sync() {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.x += 0.12; this.mesh.rotation.z = this.spin;
  }
  /** Launch a shot at rim; made decides swish vs rim-out. Returns flight time. */
  shoot(rim, made, three) {
    const from = this.pos.clone(); from.y = 1.9;
    const dur = 0.62 + from.distanceTo(rim) * 0.02;
    this.shot = { from, to: rim.clone(), t: 0, dur, made, three, decided: false };
    this.mode = 'shot';
    return dur;
  }
  update(dt, hoops) {
    if (this.mode === 'dribble') {
      // Bounce beside the holder (holder updates pos); keep y bouncing.
      this.pos.y = 0.24 + Math.abs(Math.sin(performance.now() / 130)) * 0.55;
      this.sync(); return;
    }
    if (this.mode === 'shot' && this.shot) {
      const s = this.shot;
      s.t += dt / s.dur;
      const t = clamp(s.t, 0, 1);
      this.pos.lerpVectors(s.from, s.to, t);
      this.pos.y = s.from.y + (s.to.y - s.from.y) * t + Math.sin(t * Math.PI) * 2.4;
      this.spin += dt * 9;
      this.sync();
      if (s.t >= 1 && !s.decided) {
        s.decided = true;
        if (s.made) {
          this.mode = 'loose'; this.vel.set(0, -0.5, 0); this.pos.y = 2.2;
          if (this.onScore) this.onScore(s.three);
        } else {
          // Rim-out: bounce away from the hoop.
          const away = this.pos.clone().sub(s.to).setY(0).normalize();
          this.vel.set(away.x * 3.2, 2.6, away.z * 3.2);
          this.mode = 'loose';
          if (this.onMiss) this.onMiss(s.three);
        }
      }
      return;
    }
    if (this.mode === 'loose') {
      this.vel.y -= 14 * dt;
      this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y < 0.24) { this.pos.y = 0.24; this.vel.y = Math.abs(this.vel.y) * 0.45; this.vel.x *= 0.7; this.vel.z *= 0.7; if (Math.abs(this.vel.y) < 0.6) this.vel.y = 0; }
      // Backboard bounce (simple plane check near each hoop).
      for (const h of hoops) {
        const dx = this.pos.x - h.group.position.x;
        if (Math.abs(this.pos.z) < 1.0 && Math.abs(dx) < 0.6 && this.pos.y > 2.4 && this.pos.y < 4.2) {
          this.vel.x = -this.vel.x * 0.6; this.pos.x = h.group.position.x + Math.sign(dx || 1) * 0.6;
        }
      }
      this.pos.x = clamp(this.pos.x, -14.5, 14.5);
      this.pos.z = clamp(this.pos.z, -8, 8);
      this.spin += dt * 4;
      this.sync();
    }
  }
}

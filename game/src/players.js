// Procedural 3D humans: hero + defenders with real heads, torsos, limbs,
// jerseys, shorts, shoes — posed by run / dribble / shoot / guard cycles.
import * as THREE from 'three';
import { makeLabelSprite } from './util.js';

function limbMat(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
}

function makeLimb(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 10), mat);
  m.position.y = -len / 2; m.castShadow = true;
  const pivot = new THREE.Group();
  pivot.add(m);
  return pivot;
}

/**
 * Build one human. opts: jersey, shorts, skin, shoes, number, name, scale.
 * Returns { group, parts, setPose } — poses driven by a phase + mode.
 */
export function makeHuman(opts) {
  const { jersey = 0xe53935, shorts = 0x1e3a5f, skin = 0xc68642, shoes = 0xffffff, number = 23, name = 'PLAYER', scale = 1 } = opts;
  const g = new THREE.Group();
  const skinM = limbMat(skin);
  const jerseyM = limbMat(jersey);
  const shortsM = limbMat(shorts);
  const shoeM = limbMat(shoes);

  // Legs (pivot at hip, y=0.95).
  const legL = makeLimb(0.09, 0.85, skinM); legL.position.set(-0.14, 0.95, 0);
  const legR = makeLimb(0.09, 0.85, skinM); legR.position.set(0.14, 0.95, 0);
  // Shoes at leg ends.
  for (const leg of [legL, legR]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.3), shoeM);
    shoe.position.set(0, -0.88, 0.05); shoe.castShadow = true; leg.add(shoe);
  }
  // Shorts block.
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.28), shortsM);
  hips.position.y = 1.02; hips.castShadow = true; g.add(hips);
  // Torso (jersey) — slightly tapered box + chest stripe.
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.3), jerseyM);
  torso.position.y = 1.48; torso.castShadow = true; g.add(torso);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.32), limbMat(0xffffff));
  stripe.position.y = 1.32; g.add(stripe);
  // Jersey number: two thin white boxes as a "23"-ish mark on the chest.
  const num = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  num.position.set(0, 1.52, 0.16); g.add(num);
  // Arms (pivot at shoulder, y=1.72).
  const armL = makeLimb(0.07, 0.62, skinM); armL.position.set(-0.32, 1.74, 0);
  const armR = makeLimb(0.07, 0.62, skinM); armR.position.set(0.32, 1.74, 0);
  // Jersey sleeves.
  for (const arm of [armL, armR]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), jerseyM);
    sleeve.position.y = -0.08; arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skinM);
    hand.position.y = -0.64; arm.add(hand);
  }
  // Head + cap / headband.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), skinM);
  head.position.y = 2.02; head.castShadow = true; g.add(head);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 16), limbMat(opts.band || 0xffb300));
  band.position.y = 2.06; band.rotation.x = Math.PI / 2; g.add(band);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), limbMat(opts.cap || jersey));
  cap.position.y = 2.04; g.add(cap);

  g.add(legL, legR, armL, armR);
  g.scale.setScalar(scale);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // Floating nameplate (name + bar + sub-line), above the head.
  const label = makeLabelSprite();
  label.sprite.position.set(0, 2.55, 0);
  g.add(label.sprite);

  const parts = { legL, legR, armL, armR, torso, head, hips };

  function setPose(mode, phase, extra = {}) {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    if (mode === 'run') {
      parts.legL.rotation.x = s * 0.85; parts.legR.rotation.x = -s * 0.85;
      parts.armL.rotation.x = -s * 0.7; parts.armR.rotation.x = s * 0.7;
      parts.armL.rotation.z = 0.25; parts.armR.rotation.z = -0.25;
      parts.torso.rotation.x = 0.12; parts.torso.position.y = 1.48 + Math.abs(c) * 0.05;
    } else if (mode === 'dribble') {
      parts.legL.rotation.x = s * 0.7; parts.legR.rotation.x = -s * 0.7;
      parts.armL.rotation.x = -s * 0.5; parts.armR.rotation.x = 0.5 + s * 0.35;
      parts.armL.rotation.z = 0.2; parts.armR.rotation.z = -0.15;
      parts.torso.rotation.x = 0.16;
    } else if (mode === 'shoot') {
      // Mid-air jumper: legs tucked, both arms up.
      const k = extra.k !== undefined ? extra.k : 1;
      parts.legL.rotation.x = -0.5 * k; parts.legR.rotation.x = 0.35 * k;
      parts.armL.rotation.x = -2.4 * k; parts.armR.rotation.x = -2.6 * k;
      parts.armL.rotation.z = 0.35; parts.armR.rotation.z = -0.3;
      parts.torso.rotation.x = -0.08 * k;
    } else if (mode === 'guard') {
      // Low defensive stance, arms wide, shuffling.
      parts.legL.rotation.x = s * 0.25; parts.legR.rotation.x = -s * 0.25;
      parts.legL.rotation.z = 0.22; parts.legR.rotation.z = -0.22;
      parts.armL.rotation.x = -0.4; parts.armR.rotation.x = -0.4;
      parts.armL.rotation.z = 1.15; parts.armR.rotation.z = -1.15;
      parts.torso.rotation.x = 0.22; parts.torso.position.y = 1.42;
      parts.hips.position.y = 0.96;
    } else if (mode === 'celebrate') {
      parts.armL.rotation.x = -2.8; parts.armR.rotation.x = -2.8;
      parts.armL.rotation.z = 0.4; parts.armR.rotation.z = -0.4;
      parts.legL.rotation.x = 0; parts.legR.rotation.x = 0;
      parts.torso.rotation.x = -0.1;
    } else { // idle
      parts.legL.rotation.x = 0; parts.legR.rotation.x = 0;
      parts.armL.rotation.x = s * 0.06; parts.armR.rotation.x = -s * 0.06;
      parts.armL.rotation.z = 0.12; parts.armR.rotation.z = -0.12;
      parts.torso.rotation.x = 0; parts.torso.position.y = 1.48 + s * 0.015;
    }
  }

  return { group: g, parts, label, setPose, name };
}

// COURT CLASH arena: street court, fences, stands, crowd, buildings, skyline.
// All geometry is procedural Three.js — bright daylight, layered depth.
import * as THREE from 'three';
import { makeCanvasTexture, mulberry32, roundRect } from './util.js';

export const COURT = { halfLen: 14, halfWid: 7.5, hoopX: 12.55, rimH: 3.05 };

function floorTexture() {
  const { canvas, ctx, tex } = makeCanvasTexture(1024, 560);
  // Asphalt base: deep blue with subtle speckle.
  ctx.fillStyle = '#2b5cb8'; ctx.fillRect(0, 0, 1024, 560);
  const rng = mulberry32(7);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rng() * 1024, rng() * 560, 3, 3);
  }
  // Painted key areas (burnt orange) + center circle.
  ctx.fillStyle = '#e8590c';
  ctx.fillRect(24, 130, 190, 300); ctx.fillRect(810, 130, 190, 300);
  ctx.beginPath(); ctx.arc(512, 280, 92, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b5cb8';
  ctx.beginPath(); ctx.arc(512, 280, 78, 0, Math.PI * 2); ctx.fill();
  // Midcourt wordmark.
  ctx.fillStyle = '#ffd54f';
  // Wordmark sits right of centre so it stays inside the staged frames
  // (the camera looks down-court; the left frame edge at the paint is
  // around world x +4). Dark outline keeps the yellow readable on the
  // orange key paint it now crosses.
  ctx.textAlign = 'center';
  ctx.font = '900 40px Arial';
  ctx.strokeStyle = '#0d1b3d'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.strokeText('COURT CLASH', 820, 268);
  ctx.fillStyle = '#ffd54f'; ctx.fillText('COURT CLASH', 820, 268);
  ctx.font = '900 19px Arial';
  ctx.strokeText('STREETBALL  •  SUNSET PARK', 820, 298);
  ctx.fillStyle = '#ffffff'; ctx.fillText('STREETBALL  •  SUNSET PARK', 820, 298);
  // White court lines.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.strokeRect(24, 24, 976, 512);
  ctx.beginPath(); ctx.moveTo(512, 24); ctx.lineTo(512, 536); ctx.stroke();
  ctx.beginPath(); ctx.arc(512, 280, 62, 0, Math.PI * 2); ctx.stroke();
  // 3-point arcs + free-throw lines, both ends.
  for (const s of [-1, 1]) {
    const cx = s < 0 ? 24 : 1000;
    ctx.beginPath(); ctx.arc(cx, 280, 250, s < 0 ? -Math.PI / 2.6 : Math.PI * 0.62, s < 0 ? Math.PI / 2.6 : Math.PI * 1.38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 130); ctx.lineTo(cx + s * -190, 130); ctx.moveTo(cx, 430); ctx.lineTo(cx + s * -190, 430); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + s * -190, 280, 62, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  }
  return tex;
}

function buildingTexture(base, windows) {
  const { canvas, ctx, tex } = makeCanvasTexture(256, 512);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 512);
  const rng = mulberry32(base.length * 31 + windows);
  for (let y = 24; y < 480; y += 52) {
    for (let x = 20; x < 230; x += 44) {
      const lit = rng() > 0.55;
      ctx.fillStyle = lit ? '#ffe9a8' : '#1d2f4d';
      ctx.fillRect(x, y, 28, 34);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x, y, 28, 4);
    }
  }
  return tex;
}

function fenceTexture() {
  const { canvas, ctx, tex } = makeCanvasTexture(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(220,230,240,0.85)'; ctx.lineWidth = 3;
  for (let i = -128; i < 256; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeHoop(side) {
  // side: +1 attacks the +x hoop, -1 the -x hoop. Faces the court centre.
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 10), dark);
  pole.position.set(0, 2.1, 0); pole.castShadow = true; g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), dark);
  arm.position.set(-side * 0.45, 3.9, 0); arm.castShadow = true; g.add(arm);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.1, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35 })
  );
  board.position.set(-side * 0.95, 3.55, 0); board.castShadow = true; g.add(board);
  const square = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.4, side: THREE.DoubleSide })
  );
  square.position.set(-side * 0.99, 3.35, 0); square.rotation.y = side * Math.PI / 2; g.add(square);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, 0.025, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.35, metalness: 0.7 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(-side * 1.25, COURT.rimH, 0); rim.castShadow = true; g.add(rim);
  // Net: cone of crossed lines.
  const netMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22));
    pts.push(new THREE.Vector3(Math.cos(a + 0.4) * 0.13, -0.42, Math.sin(a + 0.4) * 0.13));
  }
  const net = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), netMat);
  net.position.set(-side * 1.25, COURT.rimH, 0); g.add(net);
  g.position.set(side * 13.9, 0, 0);
  const rimWorld = new THREE.Vector3(side * (13.9 - 1.25), COURT.rimH, 0);
  return { group: g, rim: rimWorld, side };
}

export function buildCourt(scene) {
  const rng = mulberry32(20261201);
  const root = new THREE.Group();
  scene.add(root);
  const updaters = [];

  // --- Ground: court + surrounding plaza (warm concrete) ---
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.halfLen * 2 + 1.2, COURT.halfWid * 2 + 1.2),
    new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 60),
    new THREE.MeshStandardMaterial({ color: 0xb9a68e, roughness: 1 })
  );
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = -0.02; plaza.receiveShadow = true; root.add(plaza);
  // Plaza tile grid (thin dark strips) so no empty slab reads blank.
  const stripMat = new THREE.MeshStandardMaterial({ color: 0x8d7d68, roughness: 1 });
  for (let x = -40; x <= 40; x += 5) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 56), stripMat);
    s.position.set(x, -0.015, 0); root.add(s);
  }

  // --- Hoops ---
  const hoops = [makeHoop(1), makeHoop(-1)];
  hoops.forEach((h) => root.add(h.group));

  // --- Chain-link fence + posts around the court ---
  const fenceTex = fenceTexture();
  fenceTex.repeat.set(24, 2);
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, depthWrite: false });
  const fenceH = 3.6;
  const mkFence = (w, x, z, ry) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, fenceH), fenceMat.clone());
    f.material.map = fenceTex.clone();
    f.material.map.repeat.set(w / 1.6, 2);
    f.material.map.needsUpdate = true;
    f.position.set(x, fenceH / 2, z); f.rotation.y = ry; root.add(f);
  };
  mkFence(31, 0, -9.2, 0); mkFence(31, 0, 9.2, 0);
  mkFence(18.4, -15.5, 0, Math.PI / 2); mkFence(18.4, 15.5, 0, Math.PI / 2);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.5, metalness: 0.6 });
  for (const [x, z] of [[-15.5, -9.2], [15.5, -9.2], [-15.5, 9.2], [15.5, 9.2], [0, -9.2], [0, 9.2], [-15.5, 0], [15.5, 0]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, fenceH + 0.3, 8), postMat);
    p.position.set(x, (fenceH + 0.3) / 2, z); p.castShadow = true; root.add(p);
  }

  // --- Stands (far side) + crowd ---
  const standMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
  const standSeat = new THREE.MeshStandardMaterial({ color: 0xff8f00, roughness: 0.8 });
  for (let r = 0; r < 4; r++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 1.1), r % 2 ? standSeat : standMat);
    step.position.set(0, 0.28 + r * 0.55, -10.6 - r * 1.05);
    step.castShadow = true; step.receiveShadow = true; root.add(step);
  }
  // Near-side low bleacher (foreground layer).
  for (let r = 0; r < 2; r++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 1.0), r % 2 ? standSeat : standMat);
    step.position.set(0, 0.25 + r * 0.5, 10.8 + r * 1.0);
    step.castShadow = true; root.add(step);
  }
  // Crowd: instanced bodies + heads, colourful shirts.
  const crowd = { cheer: 0, body: null, head: null, base: [] };
  {
    const bodyGeo = new THREE.CapsuleGeometry(0.22, 0.42, 3, 8);
    const headGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xe8b98a, roughness: 0.8 });
    const spots = [];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) {
      if (rng() < 0.18) continue;
      spots.push([ -13.5 + i * 1.08 + rng() * 0.4, 0.62 + r * 0.55, -10.6 - r * 1.05 ]);
    }
    for (let r = 0; r < 2; r++) for (let i = 0; i < 22; i++) {
      if (rng() < 0.3) continue;
      spots.push([ -11.5 + i * 1.1 + rng() * 0.4, 0.56 + r * 0.5, 10.8 + r * 1.0 ]);
    }
    crowd.body = new THREE.InstancedMesh(bodyGeo, bodyMat, spots.length);
    crowd.head = new THREE.InstancedMesh(headGeo, headMat, spots.length);
    const m = new THREE.Matrix4(); const col = new THREE.Color();
    const palette = [0xe53935, 0xffb300, 0x1e88e5, 0x43a047, 0x8e24aa, 0xffffff, 0x00acc1, 0xf4511e];
    spots.forEach((p, i) => {
      m.makeTranslation(p[0], p[1], p[2]);
      crowd.body.setMatrixAt(i, m); crowd.head.setMatrixAt(i, m.clone().setPosition(p[0], p[1] + 0.55, p[2]));
      col.setHex(palette[Math.floor(rng() * palette.length)]);
      crowd.body.setColorAt(i, col);
      crowd.base.push(p);
    });
    crowd.body.castShadow = true;
    root.add(crowd.body); root.add(crowd.head);
  }
  updaters.push((dt, t) => {
    if (crowd.cheer > 0.01) {
      crowd.cheer = Math.max(0, crowd.cheer - dt * 0.5);
      const m = new THREE.Matrix4();
      crowd.base.forEach((p, i) => {
        const y = p[1] + Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.28 * crowd.cheer;
        m.makeTranslation(p[0], y, p[2]); crowd.body.setMatrixAt(i, m);
        m.makeTranslation(p[0], y + 0.55, p[2]); crowd.head.setMatrixAt(i, m);
      });
      crowd.body.instanceMatrix.needsUpdate = true;
      crowd.head.instanceMatrix.needsUpdate = true;
    }
  });

  // --- Scoreboard (far side, above stands) ---
  const scoreGroup = new THREE.Group();
  root.add(scoreGroup);
  const board = makeCanvasTexture(512, 256);
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 2.75),
    new THREE.MeshStandardMaterial({ map: board.tex, roughness: 0.4, emissive: 0xffffff, emissiveMap: board.tex, emissiveIntensity: 0.55 })
  );
  boardMesh.position.set(-6, 7.8, -13.2); scoreGroup.add(boardMesh);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.9, 3.1, 0.25), new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.5, metalness: 0.4 }));
  boardFrame.position.set(-6, 7.8, -13.35); scoreGroup.add(boardFrame);
  boardMesh.position.z = -13.2;
  const boardPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 8), postMat);
  boardPost.position.set(-6, 3.6, -13.35); scoreGroup.add(boardPost);
  let lastBoard = '';
  function drawScoreboard(score, quarter, clock, best) {
    const key = `${score}|${quarter}|${clock}|${best}`;
    if (key === lastBoard) return;
    lastBoard = key;
    const { ctx } = board;
    ctx.fillStyle = '#0d1b3d'; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, 500, 244);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54f'; ctx.font = '900 30px Arial';
    ctx.fillText('COURT CLASH', 256, 44);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 74px Arial';
    ctx.fillText(String(score), 130, 150);
    ctx.fillStyle = '#ffea00'; ctx.font = '900 74px Arial';
    ctx.fillText(String(clock), 382, 150);
    ctx.fillStyle = '#90caf9'; ctx.font = '900 26px Arial';
    ctx.fillText('SCORE', 130, 188); ctx.fillText('CLOCK', 382, 188);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Arial';
    ctx.fillText(`QUARTER ${quarter}   •   BEST ${best}`, 256, 232);
    board.tex.needsUpdate = true;
  }

  // --- Buildings around the park (skyline layer) ---
  const bColors = [0xef6c00, 0x00897b, 0x5e35b1, 0xc62828, 0x1565c0, 0x6d4c41, 0x2e7d32];
  const bSpots = [
    [-24, -20, 9, 16, 0], [-12, -22, 7, 12, 1], [0, -24, 11, 20, 2], [13, -22, 8, 14, 3], [25, -20, 10, 18, 4],
    [-26, 14, 8, 13, 5], [26, 15, 9, 15, 6], [-20, 20, 7, 11, 0], [18, 21, 8, 12, 1],
  ];
  bSpots.forEach(([x, z, w, h, ci], i) => {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, w * 0.8),
      new THREE.MeshStandardMaterial({ map: buildingTexture('#' + bColors[ci].toString(16).padStart(6, '0'), i), roughness: 0.9 })
    );
    b.position.set(x, h / 2, z); b.castShadow = true; root.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, w * 0.8 + 0.4), new THREE.MeshStandardMaterial({ color: 0x37474f }));
    roof.position.set(x, h + 0.2, z); root.add(roof);
  });
  // Clock-tower landmark (tall, red brick, white clock faces).
  {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 16, 3.2), new THREE.MeshStandardMaterial({ color: 0xb3392e, roughness: 0.9 }));
    tower.position.set(-19, 8, -17); tower.castShadow = true; root.add(tower);
    const face = makeCanvasTexture(128, 128);
    face.ctx.fillStyle = '#fff8e1'; face.ctx.beginPath(); face.ctx.arc(64, 64, 58, 0, Math.PI * 2); face.ctx.fill();
    face.ctx.strokeStyle = '#212121'; face.ctx.lineWidth = 6; face.ctx.stroke();
    face.ctx.beginPath(); face.ctx.moveTo(64, 64); face.ctx.lineTo(64, 28); face.ctx.moveTo(64, 64); face.ctx.lineTo(92, 78); face.ctx.stroke();
    face.tex.needsUpdate = true;
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshStandardMaterial({ map: face.tex }));
      f.position.set(-19 + Math.sin(ry) * 1.62, 13.6, -17 + Math.cos(ry) * 1.62);
      f.rotation.y = ry; root.add(f);
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.4, 4), new THREE.MeshStandardMaterial({ color: 0x37474f }));
    cap.position.set(-19, 17.2, -17); cap.rotation.y = Math.PI / 4; root.add(cap);
  }

  // --- Props: benches, trees, light poles, bins, ball rack ---
  const wood = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 1 });
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 1 });
  function bench(x, z, ry) {
    const b = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.6), wood);
    seat.position.y = 0.5; seat.castShadow = true; b.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1), wood);
    back.position.set(0, 0.85, -0.28); b.add(back);
    for (const sx of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.5), postMat);
      leg.position.set(sx, 0.25, 0); b.add(leg);
    }
    b.position.set(x, 0, z); b.rotation.y = ry; root.add(b);
  }
  bench(-11, 10.6, 0); bench(11, 10.6, 0); bench(-17.5, -4, Math.PI / 2); bench(17.5, 4, -Math.PI / 2);
  function tree(x, z, s = 1) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.6 * s, 8), trunkM);
    trunk.position.y = 0.8 * s; trunk.castShadow = true; t.add(trunk);
    for (const [dx, dy, dz, r] of [[0, 2.1, 0, 1.1], [0.6, 1.7, 0.3, 0.8], [-0.6, 1.8, -0.3, 0.75]]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(r * s, 10, 8), leaf);
      f.position.set(dx * s, dy * s, dz * s); f.castShadow = true; t.add(f);
    }
    t.position.set(x, 0, z); root.add(t);
  }
  tree(-18, 12, 1.2); tree(18.5, -12, 1.1); tree(-19, -12, 1); tree(19, 12.5, 1.3); tree(21, -6, 0.9);
  const flags = [];
  function lightPole(x, z) {
    const p = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.5, 8), postMat);
    pole.position.y = 3.25; pole.castShadow = true; p.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), postMat);
    arm.position.set(0.6, 6.4, 0); p.add(arm);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff9c4, emissive: 0xffee58, emissiveIntensity: 0.7 }));
    lamp.position.set(1.25, 6.3, 0); p.add(lamp);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65), new THREE.MeshStandardMaterial({ color: 0xff5252, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(-0.55, 5.9, 0); p.add(flag); flags.push(flag);
    p.position.set(x, 0, z); root.add(p);
  }
  lightPole(-16, -9.5); lightPole(16, -9.5); lightPole(-16, 9.5); lightPole(16, 9.5);
  updaters.push((dt, t) => { flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.2 + i * 1.3) * 0.35; }); });
  // Ball rack with spare balls near the near bench.
  {
    const rack = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.5), postMat);
    frame.position.y = 0.5; rack.add(frame);
    const ballM = new THREE.MeshStandardMaterial({ color: 0xe8590c, roughness: 0.55 });
    const seamM = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), ballM);
      b.position.set(-0.45 + i * 0.45, 0.78, 0); b.castShadow = true; rack.add(b);
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 6, 20), seamM);
      seam.position.copy(b.position); seam.rotation.x = Math.PI / 2.4; rack.add(seam);
    }
    rack.position.set(8.5, 0, 11.4); root.add(rack);
  }

  // --- Clouds (white puffs, slow drift) ---
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 + rng() * 1.6, 10, 8), cloudMat);
      s.position.set(j * 2.2 - n, rng() * 0.8, rng() * 1.2); s.scale.y = 0.55; c.add(s);
    }
    c.position.set(-34 + rng() * 68, 17 + rng() * 7, -30 - rng() * 12);
    root.add(c); clouds.push(c);
  }
  updaters.push((dt) => { clouds.forEach((c, i) => { c.position.x += dt * (0.25 + i * 0.05); if (c.position.x > 42) c.position.x = -42; }); });

  return {
    root, hoops,
    bounds: { minX: -COURT.halfLen, maxX: COURT.halfLen, minZ: -COURT.halfWid, maxZ: COURT.halfWid },
    drawScoreboard,
    setScoreboardVisible: (v) => { scoreGroup.visible = v; },
    cheer: () => { crowd.cheer = 1; },
    update(dt, t) { updaters.forEach((u) => u(dt, t)); },
  };
}

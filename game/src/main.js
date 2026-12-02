// COURT CLASH bootstrap: renderer, daylight, camera, loop, test hooks.
import * as THREE from 'three';
import { Game } from './game.js';
import { loadTripoPlayers } from './tripo-players.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x9fd8f2, 55, 110);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(-8, 7.5, 10.5);

// --- Bright midday sun + sky fill ---
const sun = new THREE.DirectionalLight(0xfff2d9, 2.6);
sun.position.set(18, 26, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
sun.shadow.camera.far = 80; sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x8a7a5f, 1.1));
const rim = new THREE.DirectionalLight(0xffffff, 0.5);
rim.position.set(-14, 10, -18); scene.add(rim);

// Sun disc in the sky (visible in wide shots).
const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(2.2, 24),
  new THREE.MeshBasicMaterial({ color: 0xfff9c4, fog: false })
);
sunDisc.position.set(28, 30, -45); sunDisc.lookAt(camera.position); scene.add(sunDisc);

// Tripo rigged cast (real 3D humans). If any asset fails to load, the
// game falls back to the procedural cast so it always boots.
let players = null;
try { players = await loadTripoPlayers(); } catch { players = null; }
const game = new Game(scene, camera, renderer, players);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Screenshot staging via query: ?shot=cover|play|action|end&seed=1
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) game.stageShot(shot);

const clock = new THREE.Clock();
let frames = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  game.update(dt);
  renderer.render(scene, camera);
  frames++;
  if (frames === 5) {
    window.__game = window.__game || {};
    window.__game.ready = true;
  }
}
loop();

window.__game = {
  ready: false,
  game,
  stageShot: (name) => game.stageShot(name),
  start: () => game.start(),
  restart: () => game.restart(),
  state: () => ({
    state: game.state, score: game.score, lives: game.lives,
    quarter: game.quarter, clock: Math.ceil(Math.max(0, game.clock)),
    combo: game.combo, baskets: game.baskets, best: game.best,
    hero: game.hero.group.position.toArray(),
    ball: game.ball.pos.toArray(), ballMode: game.ball.mode,
  }),
  shoot: () => game.tryShoot(),
  keys: (k, down) => { game.keys[k] = down; },
};

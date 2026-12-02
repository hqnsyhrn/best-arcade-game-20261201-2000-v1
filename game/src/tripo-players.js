// Tripo rigged players: real 3D humans replace the procedural box figures.
// The hero (RICO #23, red) and the defenders (BRUNO / MACK / VIC, blue) are
// rigged GLB models with retargeted motion clips. Poses are scrubbed: the
// game drives each clip's time from its phase/k, so staged screenshots are
// deterministic and the animation never drifts the character (root motion
// is stripped when the clips load).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeLabelSprite } from './util.js';

// Tripo models are normalised to 1.0 tall; the procedural cast was ~2.1.
const MODEL_SCALE = 2.1;
const LABEL_Y = 2.8;

// The retarget clips carry root motion (the character travels forward as it
// runs / jumps). Keep only the vertical bounce so the figure stays glued to
// its game position; the game moves the group, the clip only poses it.
function cleanClip(clip, zeroY = false) {
  const out = clip.clone();
  for (const track of out.tracks) {
    const dot = track.name.indexOf('.');
    if (dot < 0) continue;
    const node = track.name.slice(0, dot);
    const type = track.name.slice(dot + 1);
    if (type === 'position' && (node === 'BoneRoot' || node === 'Hip')) {
      const v = track.values;
      for (let i = 0; i < v.length; i += 3) { v[i] = 0; v[i + 2] = 0; if (zeroY) v[i + 1] = 0; }
    }
  }
  return out;
}

async function loadClip(loader, url) {
  const g = await loader.loadAsync(url);
  if (!g.animations || g.animations.length === 0) throw new Error(`no clip in ${url}`);
  return cleanClip(g.animations[0]);
}

// Map a game phase (radians, advancing) to a looping clip time.
function cycleTime(phase, duration, rate) {
  const u = (((phase / (Math.PI * 2)) * rate) % 1 + 1) % 1;
  return u * duration;
}

function makeTripoPlayer({ model, clips, name, pose }) {
  const group = new THREE.Group();
  // The model faces +X at rest; the game treats +Z as forward, so the
  // model rides in an inner group turned -90 degrees.
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2;
  inner.scale.setScalar(MODEL_SCALE);
  inner.add(model);
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(inner);

  const label = makeLabelSprite();
  label.sprite.position.set(0, LABEL_Y, 0);
  group.add(label.sprite);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const [key, clip] of Object.entries(clips)) {
    const a = mixer.clipAction(clip);
    a.play();
    a.paused = true;
    a.stop();
    actions[key] = a;
  }
  let current = null;
  function play(key, time) {
    const a = actions[key];
    if (!a) return;
    if (current && current !== a) current.stop();
    a.play();
    a.paused = true;
    const dur = a.getClip().duration;
    a.time = Math.min(Math.max(time, 0), dur - 0.001);
    current = a;
    mixer.update(0);
  }

  function setPose(mode, phase, extra = {}) {
    pose(mode, phase, extra, play, clips);
  }

  return { group, label, setPose, name };
}

// Hero pose map. run/dribble scrub the run cycle; shoot rides one hop of
// the jump clip (takeoff -> apex, arms up) in step with the game's jump
// arc; celebrate holds the jump apex; everything else idles.
function heroPose(mode, phase, extra, play, clips) {
  if (mode === 'run') play('run', cycleTime(phase, clips.run.duration, 0.6));
  else if (mode === 'dribble') play('run', cycleTime(phase, clips.run.duration, 0.5));
  else if (mode === 'shoot') {
    const k = extra.k !== undefined ? extra.k : 1;
    play('jump', (0.05 + k * 0.30) * clips.jump.duration);
  } else if (mode === 'celebrate') play('jump', 0.30 * clips.jump.duration);
  else play('idle', cycleTime(phase, clips.idle.duration, 0.2));
}

// Defender pose map. Guard is an upright contest stance (arms up, knees
// bent, feet planted): a frame of the jump clip with ALL root motion
// stripped, so the defender reads as threatening, not sitting. The old
// deep-crouch frame read as sitting on the floor in stills.
function defPose(mode, phase, extra, play, clips) {
  if (mode === 'guard') play('jump', (0.22 + 0.03 * Math.sin(phase)) * clips.jump.duration);
  else play('idle', cycleTime(phase, clips.idle.duration, 0.2));
}

// Load every Tripo asset and build the hero + 3 defenders. The defender
// model is loaded once per instance so each gets its own skeleton; the
// motion clips are shared across mixers. Throws on any load failure so the
// caller can fall back to the procedural cast.
export async function loadTripoPlayers() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const [heroGltf, runClip, jumpClip, idleClip, defGltf, defIdleClip, crouchClip] = await Promise.all([
    loader.loadAsync('./assets/rico-hero-rigged.glb'),
    loadClip(loader, './assets/anim-run.glb'),
    loadClip(loader, './assets/anim-jump.glb'),
    loadClip(loader, './assets/anim-idle.glb'),
    loader.loadAsync('./assets/defender-rigged.glb'),
    loadClip(loader, './assets/def-anim-idle.glb'),
    loadClip(loader, './assets/anim-shoot.glb'),
  ]);

  const hero = makeTripoPlayer({
    model: heroGltf.scene,
    clips: { run: runClip, jump: jumpClip, idle: idleClip },
    name: 'RICO #23',
    pose: heroPose,
  });

  const names = ['BRUNO', 'MACK', 'VIC'];
  const defenders = [];
  for (let i = 0; i < 3; i++) {
    const g = i === 0 ? defGltf : await loader.loadAsync('./assets/defender-rigged.glb');
    defenders.push(makeTripoPlayer({
      model: g.scene,
      clips: { crouch: crouchClip, idle: defIdleClip, jump: cleanClip(jumpClip, true) },
      name: names[i],
      pose: defPose,
    }));
  }

  return { hero, defenders };
}

// Heartbeat Experiment
// A real 3D heart beats in time with a real recorded heartbeat (or a simulated one).
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = id => document.getElementById(id);
const fig = $('fig');

// ---------- state ----------
let view = 'heart';          // heart | number | trace
let source = 'recording';    // recording | sim
let beats = [];              // beat times in seconds (from the recording)
let ecg = null, ecgFs = 90;  // real ECG samples for the line view
let recDuration = 0;
const startTime = performance.now();
let simBase = 64, simLastBeat = 0, simNextRR = 60 / 64;
let beatIndex = 0, lastBeatAt = -10, currentBpm = 0;

// ---------- load data ----------
Promise.all([
  fetch('data/beats.json').then(r => r.json()),
  fetch('data/ecg.json').then(r => r.json())
]).then(([b, e]) => {
  beats = b.beats;
  recDuration = beats[beats.length - 1];
  ecg = e.ecg; ecgFs = e.fs;
  $('sourceLine').textContent = 'Beating to a real recording: ' + b.source;
}).catch(() => {
  $('sourceLine').textContent = 'Could not load the recording, using a simulated heartbeat.';
  setSource('sim');
});

// ---------- the clock ----------
// Recording time loops over the 30 minute recording.
function recTime(now) { return recDuration ? ((now - startTime) / 1000) % recDuration : 0; }

// Returns seconds since the most recent beat, and fires onBeat when a new one starts.
function beatPhase(now) {
  if (source === 'recording' && beats.length) {
    const t = recTime(now);
    if (t < beats[beatIndex] - 1) beatIndex = 0;              // looped back to start
    while (beatIndex < beats.length - 1 && beats[beatIndex + 1] <= t) beatIndex++;
    const bt = beats[beatIndex];
    if (bt !== lastBeatAt && bt <= t) {
      lastBeatAt = bt;
      const prev = beats[beatIndex - 1];
      if (prev !== undefined) onBeat(60 / (bt - prev));
    }
    return Math.max(0, t - bt);
  }
  // simulated: small changes with a pretend breath every 4 seconds
  const t = (now - startTime) / 1000;
  if (t - simLastBeat >= simNextRR) {
    simLastBeat = t;
    const f = 1 + 0.05 * Math.sin(t * 2 * Math.PI * 0.25) + (Math.random() - 0.5) * 0.02;
    simNextRR = 60 / (simBase * f);
    onBeat(simBase * f);
  }
  return t - simLastBeat;
}

function onBeat(bpm) {
  currentBpm = Math.round(bpm);
  $('bpmBig').textContent = currentBpm;
  const ring = $('ring');
  if (view !== 'number') { ring.classList.remove('on'); void ring.offsetWidth; ring.classList.add('on'); }
  thump();
}

// How squeezed the heart is, t seconds after a beat.
// Small atrial squeeze just before, strong ventricular squeeze, then relax.
function squeeze(t) {
  const ventricle = Math.exp(-(((t - 0.12) / 0.09) ** 2));
  const atrium = 0.25 * Math.exp(-(((t - 0.0) / 0.05) ** 2));
  return ventricle + atrium;
}

// ---------- 3D heart ----------
const canvas = $('three');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
camera.position.set(0, 0, 140);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false;
controls.autoRotate = true; controls.autoRotateSpeed = 0.6;

scene.add(new THREE.HemisphereLight(0xffeeee, 0x330808, 0.9));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(60, 80, 100); scene.add(key);
const rim = new THREE.DirectionalLight(0xff6070, 0.8); rim.position.set(-80, -20, -60); scene.add(rim);

const pivot = new THREE.Group(); scene.add(pivot);
const texture = new THREE.TextureLoader().load('models/heart.jpg');
texture.colorSpace = THREE.SRGBColorSpace;

new OBJLoader().load('models/heart.obj', obj => {
  obj.traverse(c => {
    if (c.isMesh) {
      c.geometry.computeVertexNormals();
      c.material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.0 });
    }
  });
  // the scan is stored lying down; stand it upright
  obj.rotation.x = -Math.PI / 2;
  obj.updateMatrixWorld(true);
  // centre and scale the model
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  obj.position.sub(centre);
  pivot.userData.base = 80 / Math.max(size.x, size.y, size.z);
  pivot.scale.setScalar(pivot.userData.base);
  pivot.add(obj);
  $('loading').hidden = true;
}, xhr => {
  if (xhr.total) $('pct').textContent = Math.round(xhr.loaded / xhr.total * 100) + '%';
});
const baseScale = () => pivot.userData.base ?? 1;

// ---------- ECG line ----------
const trace = $('trace'), tctx = trace.getContext('2d');
function resize() {
  const w = fig.clientWidth, h = fig.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const d = devicePixelRatio || 1;
  trace.width = w * d; trace.height = h * d; tctx.setTransform(d, 0, 0, d, 0, 0);
}
const ro = new ResizeObserver(resize); ro.observe(fig);

// Simulated ECG shape for when no recording is loaded
function fakeEcg(t) {
  return 12 * Math.exp(-((t / 0.03) ** 2)) - 15 * Math.exp(-(((t - 0.16) / 0.012) ** 2)) +
    100 * Math.exp(-(((t - 0.19) / 0.012) ** 2)) - 25 * Math.exp(-(((t - 0.22) / 0.014) ** 2)) +
    25 * Math.exp(-(((t - 0.45) / 0.05) ** 2));
}

function drawTrace(now, phase) {
  const W = trace.clientWidth, H = trace.clientHeight, span = 4; // seconds on screen
  tctx.clearRect(0, 0, W, H);
  tctx.strokeStyle = 'rgba(56,225,255,.07)'; tctx.lineWidth = 1;
  for (let x = 0; x < W; x += W / 20) { tctx.beginPath(); tctx.moveTo(x, 0); tctx.lineTo(x, H); tctx.stroke(); }
  tctx.strokeStyle = '#38e1ff'; tctx.shadowColor = '#38e1ff'; tctx.shadowBlur = 8; tctx.lineWidth = 2.5; tctx.lineJoin = 'round'; tctx.beginPath();
  const n = Math.floor(W);
  for (let i = 0; i <= n; i++) {
    const back = (1 - i / n) * span;
    let v;
    if (source === 'recording' && ecg) {
      let k = Math.floor((recTime(now) - back) * ecgFs);
      if (k < 0) k += ecg.length;
      v = ecg[k] ?? 0;
    } else {
      v = fakeEcg(((phase - back) % simNextRR + simNextRR) % simNextRR);
    }
    const y = H * 0.55 - v * H * 0.0035;
    i ? tctx.lineTo(i, y) : tctx.moveTo(i, y);
  }
  tctx.stroke();
  tctx.shadowBlur = 0;
  // no bpm number here on purpose: numbers belong to condition B only
}

// ---------- loop ----------
function frame(now) {
  const phase = beatPhase(now);
  if (view === 'heart') {
    const s = squeeze(phase), b = baseScale();
    // squeeze: a little narrower and shorter at peak
    pivot.scale.set(b * (1 - 0.06 * s), b * (1 - 0.08 * s), b * (1 - 0.06 * s));
    controls.update();
    renderer.render(scene, camera);
  } else if (view === 'trace') {
    drawTrace(now, phase);
  }
  const rt = Math.floor(recTime(now));
  $('recTime').textContent = Math.floor(rt / 60) + ':' + String(rt % 60).padStart(2, '0');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- sound ----------
let audio = null;
function thump() {
  if (!$('sound').checked) return;
  try {
    audio = audio || new AudioContext();
    [0, 0.28].forEach((d, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.frequency.setValueAtTime(i ? 70 : 55, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.15);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(i ? 0.25 : 0.4, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch (e) { /* sound is optional */ }
}

// ---------- controls ----------
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
  view = b.dataset.v;
  document.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b));
  canvas.hidden = view !== 'heart'; trace.hidden = view !== 'trace'; $('num').hidden = view !== 'number';
  $('loading').hidden = view !== 'heart' || pivot.children.length > 0;
  $('viewName').textContent = { heart: 'Condition A, heart', number: 'Condition B, number', trace: 'Condition C, line' }[view];
});
function setSource(s) {
  source = s;
  document.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === s));
  $('simBox').hidden = s !== 'sim';
  $('srcName').textContent = s === 'sim' ? 'Simulated' : 'Record 100';
}
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => setSource(b.dataset.s));
$('bpm').oninput = e => { simBase = +e.target.value; $('bpmVal').textContent = simBase + ' bpm'; };

let left = 180, timerId = null;
const showTimer = () => { const txt = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); $('timer').textContent = txt; $('hudTimer').textContent = txt; };
// During a session, hide who the heart belongs to so it cannot colour the rating
const setSession = on => { document.body.classList.toggle('session', on); $('statusText').textContent = on ? 'Session running' : (left <= 0 ? 'Session complete' : 'Monitor ready'); };
$('go').onclick = () => {
  if (timerId) { clearInterval(timerId); timerId = null; $('go').textContent = 'Resume'; setSession(false); $('statusText').textContent = 'Paused'; return; }
  $('go').textContent = 'Pause'; setSession(true);
  timerId = setInterval(() => {
    left--; showTimer();
    if (left <= 0) { clearInterval(timerId); timerId = null; $('go').textContent = 'Done. Now rate yourself'; $('go').disabled = true; setSession(false); }
  }, 1000);
};
$('reset').onclick = () => { clearInterval(timerId); timerId = null; left = 180; showTimer(); $('go').disabled = false; $('go').textContent = 'Start 3 minute session'; setSession(false); };

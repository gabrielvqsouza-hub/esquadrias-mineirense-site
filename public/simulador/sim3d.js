// Cena 3D do simulador (three.js). Tudo em centímetros: 1 unidade = 1 cm.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { Sky } from './vendor/jsm/objects/Sky.js';
import { RoundedBoxGeometry } from './vendor/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/jsm/postprocessing/OutputPass.js';

const T = 15; // espessura da parede

/* ---------- texturas feitas no navegador ---------- */
let ANISO = 8;
const tela = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; return t; };
const ruido = (g, w, h, a) => { const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * a; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); };
const madeira = (base, claro, escuro) => tela(256, 1024, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = Math.random() * w, lw = .6 + Math.random() * 2.4; g.strokeStyle = Math.random() < .5 ? claro : escuro; g.globalAlpha = .25 + Math.random() * .45; g.lineWidth = lw; g.beginPath(); g.moveTo(x, 0); let xx = x; for (let y = 0; y <= h; y += 32) { xx += (Math.random() - .5) * 3; g.lineTo(xx, y); } g.stroke(); }
  g.globalAlpha = 1; ruido(g, w, h, 14);
});
/* relevo: desenha um mapa de altura e converte em normal map */
const relevo = (w, h, fn, forca = 2) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h);
  const src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), o = out.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * forca, dy = (H(x, y - 1) - H(x, y + 1)) * forca, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o[i] = (dx / l * .5 + .5) * 255; o[i + 1] = (-dy / l * .5 + .5) * 255; o[i + 2] = (1 / l * .5 + .5) * 255; o[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; return t;
};
const manchas = (g, w, h, n, rMax, a, cor = '0,0,0') => { for (let i = 0; i < n; i++) { const r = 1 + Math.random() * rMax, x = Math.random() * w, y = Math.random() * h, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${cor},${a * Math.random()})`); gr.addColorStop(1, `rgba(${cor},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
const rejunte = (g, w, h, nx, ny, lw, fundo = '#fff', linha = '#000') => { g.fillStyle = fundo; g.fillRect(0, 0, w, h); g.fillStyle = linha; for (let i = 0; i <= nx; i++) g.fillRect(i * w / nx - lw / 2, 0, lw, h); for (let i = 0; i <= ny; i++) g.fillRect(0, i * h / ny - lw / 2, w, lw); };
const TEX = {};
const tex = () => {
  if (TEX.ok) return TEX; TEX.ok = 1;
  TEX.freijo = madeira('#a7744a', '#c99863', '#7a5130');
  TEX.imbuia = madeira('#5b3820', '#8a5a36', '#2e1a0d');
  TEX.reboco = tela(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); manchas(g, w, h, 80, 30, .02); ruido(g, w, h, 7); });
  TEX.concreto = tela(512, 512, (g, w, h) => { g.fillStyle = '#9c9a95'; g.fillRect(0, 0, w, h); ruido(g, w, h, 30); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(60,60,60,.35)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3, 0, 7); g.fill(); } });
  TEX.tijolo = tela(512, 512, (g, w, h) => { g.fillStyle = '#d9c7b2'; g.fillRect(0, 0, w, h); const bh = h / 8, bw = w / 2; for (let r = 0; r < 8; r++) for (let c = -1; c < 3; c++) { const x = c * bw + (r % 2) * bw / 2; g.fillStyle = `hsl(${14 + Math.random() * 8},${42 + Math.random() * 12}%,${36 + Math.random() * 10}%)`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6); } ruido(g, w, h, 18); });
  TEX.azulejo = tela(512, 512, (g, w, h) => { g.fillStyle = '#bdb6aa'; g.fillRect(0, 0, w, h); const s = w / 4; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const v = 232 + Math.random() * 8; g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(c * s + 2.5, r * s + 2.5, s - 5, s - 5); } manchas(g, w, h, 40, 60, .03, '120,110,100'); });
  TEX.piso = tela(512, 512, (g, w, h) => { g.fillStyle = '#6f675d'; g.fillRect(0, 0, w, h); const s = w / 2; for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const v = 196 + Math.random() * 14; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(c * s + 3, r * s + 3, s - 6, s - 6); } manchas(g, w, h, 300, 30, .05, '90,80,70'); manchas(g, w, h, 200, 20, .05, '255,255,255'); ruido(g, w, h, 8); });
  TEX.nReboco = relevo(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); manchas(g, w, h, 900, 4, .4, '255,255,255'); manchas(g, w, h, 900, 4, .4); }, 1);
  TEX.nConcreto = relevo(512, 512, (g, w, h) => { g.fillStyle = '#909090'; g.fillRect(0, 0, w, h); manchas(g, w, h, 1500, 3, .5); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,.9)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 0, 7); g.fill(); } g.fillStyle = '#000'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); }, 2.2);
  TEX.nAzulejo = relevo(512, 512, (g, w, h) => rejunte(g, w, h, 4, 4, 5), 3);
  TEX.nPiso = relevo(512, 512, (g, w, h) => { rejunte(g, w, h, 2, 2, 6); manchas(g, w, h, 600, 3, .25); }, 3);
  TEX.nTijolo = relevo(512, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const bh = h / 8, bw = w / 2; g.fillStyle = '#fff'; for (let r = 0; r < 8; r++) for (let c = -1; c < 3; c++) g.fillRect(c * bw + (r % 2) * bw / 2 + 4, r * bh + 4, bw - 8, bh - 8); manchas(g, w, h, 800, 3, .4); }, 3);
  TEX.nPintura = relevo(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); manchas(g, w, h, 2500, 2.5, .35, '255,255,255'); manchas(g, w, h, 2500, 2.5, .35); }, 1);
  TEX.rEscovado = tela(512, 64, (g, w, h) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { const v = 90 + Math.random() * 90; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, Math.random() * h, w, .6); } }); TEX.rEscovado.colorSpace = THREE.NoColorSpace;
  TEX.nMadeira = relevo(256, 1024, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = Math.random() * w; g.strokeStyle = Math.random() < .5 ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.4)'; g.lineWidth = .5 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, 0); let xx = x; for (let y = 0; y <= h; y += 32) { xx += (Math.random() - .5) * 3; g.lineTo(xx, y); } g.stroke(); } }, 1.6);
  TEX.grama = tela(512, 512, (g, w, h) => { g.fillStyle = '#55693a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { g.fillStyle = `hsl(${70 + Math.random() * 30},${22 + Math.random() * 22}%,${18 + Math.random() * 24}%)`; const x = Math.random() * w, y = Math.random() * h; g.fillRect(x, y, 1.2, 2 + Math.random() * 3); } manchas(g, w, h, 60, 40, .18); });
  TEX.nGrama = relevo(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = Math.random() < .5 ? '#fff' : '#000'; g.fillRect(Math.random() * w, Math.random() * h, 1, 2.5); } }, 2.5);
  { const pedras = []; let y = 0; while (y < 512) { const h = 9 + Math.random() * 14; let x = -Math.random() * 120; while (x < 512) { const w = 40 + Math.random() * 130; pedras.push([x, y, w, h, Math.random()]); x += w + 2 + Math.random() * 2; } y += h + 2; }
    const desenha = (g, cor) => { g.fillStyle = cor ? '#5d554b' : '#000'; g.fillRect(0, 0, 512, 512); pedras.forEach(([x, y, w, h, r]) => { for (const dx of [0, 512]) { if (cor) { const t = r < .33 ? [214, 201, 180] : r < .66 ? [188, 178, 163] : [160, 146, 128], v = (Math.random() - .5) * 18; g.fillStyle = `rgb(${t[0] + v},${t[1] + v},${t[2] + v})`; } else g.fillStyle = `rgb(${150 + r * 100},${150 + r * 100},${150 + r * 100})`; g.fillRect(x + dx - (dx ? 0 : 0), y, w, h); } }); if (cor) { ruido(g, 512, 512, 22); manchas(g, 512, 512, 300, 6, .12); } else manchas(g, 512, 512, 2500, 2, .5); };
    TEX.pedra = tela(512, 512, (g) => desenha(g, 1)); TEX.nPedra = relevo(512, 512, (g) => desenha(g, 0), 4); }
  TEX.ceu = tela(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f97c6'); gr.addColorStop(.75, '#cfe2ee'); gr.addColorStop(1, '#e9eef0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.tela = tela(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(20,20,20,.9)'; g.lineWidth = 1; for (let i = 0; i <= w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  return TEX;
};
const rep = (t, w, h, s) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(w / s, h / s); return c; };
// material com textura de cor + relevo, repetidos pelo tamanho real
let envK = 1, alta = true;
const std = p => { const m = new THREE.MeshStandardMaterial(p); m.envMapIntensity = (p.envMapIntensity ?? 1) * envK; return m; };
const phys = p => { const m = new THREE.MeshPhysicalMaterial(p); m.envMapIntensity = (p.envMapIntensity ?? 1) * envK; return m; };
const sup = (map, nrm, w, h, s, extra = {}, ns = .8) => std({ map: map && rep(map, w, h, s), normalMap: nrm && rep(nrm, w, h, s), normalScale: new THREE.Vector2(ns, ns), ...extra });

/* ---------- materiais ---------- */
const COR = {
  preto: [0x26262a, .25, .62], branco: [0xecebe6, .08, .5], grafite: [0x4b4e53, .45, .45], bronze: [0x4f3d30, .55, .42],
  champagne: [0xc6b18b, .75, .32], natural: [0xb4b8bb, .8, .38], inoxp: [0xe8ebee, 1, .1], inoxe: [0xc9cdd0, 1, .32],
};
const VID = {
  incolor: { c: 0xcfe9ef, o: .22 }, fume: { c: 0x2e2e2e, o: .72 }, verde: { c: 0x86c7a3, o: .42 }, bronzev: { c: 0x8a6a4b, o: .58 },
  jateado: { c: 0xf2f5f5, o: .86, r: .75 }, espelhado: { m: 1, c: 0xc6d1da }, refletivo: { m: 1, c: 0x5f8fb8 },
};

/* vegetação */
const folhaM = () => { if (!TEX.folha) { TEX.folha = tela(256, 256, (g, w, h) => { g.fillStyle = '#3e5a27'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `hsla(${80 + Math.random() * 30},${35 + Math.random() * 25}%,${16 + Math.random() * 30}%,.9)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2.5, 1 + Math.random() * 1.5, Math.random() * 3, 0, 7); g.fill(); } }); TEX.nFolha = relevo(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.7)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2.5, 1 + Math.random() * 1.5, Math.random() * 3, 0, 7); g.fill(); } }, 3); } return [0xffffff, 0xd9e6c9, 0xc4d2b0].map(c => { const m = std({ color: c, map: TEX.folha, normalMap: TEX.nFolha, roughness: .85 }); m.map = TEX.folha.clone(); m.map.repeat.set(4, 3); m.map.needsUpdate = true; m.normalMap = TEX.nFolha.clone(); m.normalMap.repeat.set(4, 3); m.normalMap.needsUpdate = true; return m; }); };
const tufo = (r, mat) => { const g = new THREE.SphereGeometry(r, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + (Math.sin(v.x * .3) * Math.cos(v.y * .27) + Math.sin(v.z * .41)) * .12 + (Math.random() - .5) * .08; p.setXYZ(i, v.x * k, v.y * k * .85, v.z * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
function arvore(pai, x, z, e = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); pai.add(g);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 260, 12), std({ color: 0x4a3a2c, roughness: .95 })); tr.position.y = 130; tr.castShadow = true; g.add(tr);
  const fm = folhaM(); [[0, 330, 0, 120], [-80, 290, 30, 85], [85, 300, -20, 90], [20, 400, -30, 85], [-30, 260, -70, 70], [40, 270, 80, 75]].forEach(([a, b, c, r], i) => { const t = tufo(r, fm[i % 3]); t.position.set(a, b, c); g.add(t); });
  return g;
}
function planta(pai, x, y, z, e = 1) { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(e); pai.add(g); const fm = folhaM(); for (let i = 0; i < 7; i++) { const t = tufo(12 + Math.random() * 8, fm[i % 3]); const a = i / 7 * Math.PI * 2; t.position.set(Math.cos(a) * 10, 18 + Math.random() * 40, Math.sin(a) * 10); g.add(t); } return g; }
function arbusto(pai, x, z, r) { const fm = folhaM(); const g = new THREE.Group(); g.position.set(x, 0, z); pai.add(g); for (let i = 0; i < 4; i++) { const t = tufo(r * (.6 + Math.random() * .35), fm[i % 3]); t.position.set((Math.random() - .5) * r, r * .45 + Math.random() * r * .2, (Math.random() - .5) * r * .6); g.add(t); } return g; }

export function criar3D(view) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  if (!renderer.getContext()) return null;
  ANISO = renderer.capabilities.getMaxAnisotropy() || 8;
  const toque = matchMedia('(pointer:coarse)').matches, fraco = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory && navigator.deviceMemory < 4);
  alta = !fraco;
  const pr = Math.min(window.devicePixelRatio || 1, fraco ? 1.5 : toque ? 1.6 : 1.75);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'gl';
  view.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envSala = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture;

  // céu físico (dia) e mapa de reflexo feito a partir dele
  const SOL_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 38), THREE.MathUtils.degToRad(-35));
  const novoCeu = esc => { const k = new Sky(); k.scale.setScalar(esc); const u = k.material.uniforms; u.turbidity.value = 2.6; u.rayleigh.value = 2.2; u.mieCoefficient.value = .004; u.mieDirectionalG.value = .82; u.sunPosition.value.copy(SOL_DIR); return k; };
  const ceu = new THREE.Group();
  const fazCeu = (cores, nuvem, solp) => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); cores.forEach(([p, k]) => gr.addColorStop(p, k)); g.fillStyle = gr; g.fillRect(0, 0, 2048, 512); const gb = g.createLinearGradient(0, 512, 0, 1024); gb.addColorStop(0, cores[cores.length - 1][1]); gb.addColorStop(.04, '#9aa58f'); gb.addColorStop(1, '#4e5f3a'); g.fillStyle = gb; g.fillRect(0, 512, 2048, 512);
    if (solp) { const [sx, sy, sc] = solp, gs = g.createRadialGradient(sx, sy, 0, sx, sy, 420); gs.addColorStop(0, sc); gs.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gs; g.fillRect(sx - 420, sy - 420, 840, 840); }
    for (let i = 0; i < 26; i++) { const x = Math.random() * 2048, y = 200 + Math.random() * 260, s = .5 + Math.random(); for (let k = 0; k < 14; k++) { const rx = (40 + Math.random() * 70) * s, cx = x + (Math.random() - .5) * 220 * s, cy = y + (Math.random() - .5) * 26 * s, gg = g.createRadialGradient(cx, cy, 0, cx, cy, rx); gg.addColorStop(0, nuvem); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gg; g.beginPath(); g.ellipse(cx, cy, rx, rx * .38, 0, 0, 7); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t; };
  const CEUS = {};
  const HORAS = {
    manha: { el: 22, az: 55, cor: 0xffe6c8, sol: 3.6, hemi: .34, exp: .64, ceu: () => fazCeu([[0, '#3d7cc4'], [.55, '#86b6e2'], [.88, '#d3e3ee'], [1, '#f2ead8']], 'rgba(255,255,255,.55)', [1600, 470, 'rgba(255,240,210,.55)']) },
    tarde: { el: 38, az: -35, cor: 0xffefdc, sol: 4.2, hemi: .3, exp: .6, ceu: () => fazCeu([[0, '#2f6fb8'], [.55, '#6fa6dc'], [.9, '#b9d4ea'], [1, '#dfe9ef']], 'rgba(255,255,255,.55)') },
    por: { el: 7, az: -68, cor: 0xff8c4a, sol: 3.4, hemi: .22, exp: .78, ceu: () => fazCeu([[0, '#1d2f5c'], [.45, '#5a5a8a'], [.75, '#d9826a'], [.92, '#f6b26b'], [1, '#ffd59a']], 'rgba(255,190,150,.5)', [420, 500, 'rgba(255,170,90,.9)']) },
  };
  let solDir = new THREE.Vector3(-.5, .7, .5).normalize(), hora = 'tarde';
  const envCeu = (() => { const sc = new THREE.Scene(); sc.add(novoCeu(60)); const chao = new THREE.Mesh(new THREE.CircleGeometry(95, 32), new THREE.MeshBasicMaterial({ color: 0x8e9283 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -4; sc.add(chao); return pmrem.fromScene(sc, .02, .1, 200).texture; })();
  const fundoNoite = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#04070f'); gr.addColorStop(.55, '#0d1730'); gr.addColorStop(1, '#2a2b3a'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

  const camera = new THREE.PerspectiveCamera(30, 1, 10, 32000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .07; controls.enablePan = true; controls.screenSpacePanning = true; controls.panSpeed = .6;
  controls.minPolarAngle = .2; controls.maxPolarAngle = 1.56;
  controls.minAzimuthAngle = -1.5; controls.maxAzimuthAngle = 1.5;
  controls.rotateSpeed = .55; controls.zoomSpeed = .7;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  let limAlvo = null, acao = null, zMax = 1e9;
  const prende = () => { if (!limAlvo) return; const t = controls.target, antes = t.clone(); t.clamp(limAlvo.min, limAlvo.max); camera.position.add(t.clone().sub(antes)); if (camera.position.y < 15) camera.position.y = 15; if (camera.position.z > zMax) camera.position.z = zMax; };

  const hemi = new THREE.HemisphereLight(0xf3f1ec, 0x6b5d4e, .5); scene.add(hemi);
  const sol = new THREE.DirectionalLight(0xffeedd, 3); sol.castShadow = true;
  const sm = fraco || toque ? 2048 : 4096; sol.shadow.mapSize.set(sm, sm); sol.shadow.bias = -.0002; sol.shadow.normalBias = .4; sol.shadow.radius = 3;
  scene.add(sol); scene.add(sol.target);

  // pós-processamento: sombra de contato (AO), brilho das luzes à noite, saída com cor certa
  let composer = null, gtao = null, bloom = null;
  if (alta) {
    try {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      gtao = null;
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .92); bloom.enabled = false; composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (e) { console.warn('pós-processamento desligado', e); composer = null; }
  }
  let noite = false;
  const ambienteLuz = (tipo, n, h) => {
    noite = n; hora = n ? 'noite' : (h || 'tarde'); const ext = tipo === 'ext';
    if (n) { scene.background = fundoNoite; scene.environment = envSala; envK = .07; ceu.visible = false; sol.intensity = .18; sol.color.set(0x9db4ff); hemi.intensity = .06; renderer.toneMappingExposure = 1.05; }
    else if (ext) { const H = HORAS[hora] || HORAS.tarde; scene.background = CEUS[hora] || (CEUS[hora] = H.ceu()); scene.environment = envCeu; envK = hora === 'por' ? .45 : .65; ceu.visible = true; sol.intensity = H.sol; sol.color.set(H.cor); hemi.intensity = H.hemi; hemi.color.set(hora === 'por' ? 0xffd2b0 : 0xf3f1ec); renderer.toneMappingExposure = H.exp; }
    else { scene.background = new THREE.Color(hora === 'por' ? 0xbfae9c : 0xcbc3b6); scene.environment = envSala; envK = .8; ceu.visible = false; sol.intensity = 1.6; sol.color.set(hora === 'por' ? 0xffb37a : 0xfff2e2); hemi.intensity = .55; renderer.toneMappingExposure = .9; }
    scene.fog = ext && !n ? new THREE.Fog(new THREE.Color(hora === 'por' ? 0xe8b48a : hora === 'manha' ? 0xe6e6dc : 0xcfdde6), 3500, 26000) : n && ext ? new THREE.Fog(0x141a2a, 3000, 20000) : null;
    { const H = HORAS[hora] || HORAS.tarde; solDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - H.el), THREE.MathUtils.degToRad(H.az)); }
    if (bloom) bloom.enabled = n;
  };
  const luzQuente = (pai, x, y, z, forca, alcance = 0) => { const l = new THREE.PointLight(0xffc68a, forca * (noite ? 1 : hora === 'por' ? 1 : .8), alcance, 2); l.position.set(x, y, z); pai.add(l); return l; };
  const arandela = (pai, x, y, z) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(9, 26, 7, 2, 1.2), std({ color: 0x1b1b1b, roughness: .4, metalness: .6 })); m.position.set(x, y, z + 3.5); m.castShadow = true; pai.add(m);
    const lz = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 5), new THREE.MeshStandardMaterial({ color: 0xffd9a8, emissive: 0xffc68a, emissiveIntensity: noite ? 6 : hora === 'por' ? 3 : 0 })); lz.position.set(x, y - 13.2, z + 3.5); pai.add(lz);
    if (noite || hora === 'por') { const l = new THREE.SpotLight(0xffc68a, noite ? 2.6e4 : 1.2e4, 0, .9, .9, 2); l.position.set(x, y - 14, z + 5); l.target.position.set(x, y - 200, z + 8); pai.add(l); pai.add(l.target); }
  };

  const labels = document.createElement('div'); labels.className = 'lbls'; view.appendChild(labels);

  let vidros = [], cubo = null;
  const reflexo = (pos) => {
    if (!cubo) cubo = new THREE.CubeCamera(5, 40000, new THREE.WebGLCubeRenderTarget(alta ? 512 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
    const esc = []; scene.traverse(o => { if (o.isMesh && vidros.includes(o.material) && o.visible) { esc.push(o); o.visible = false; } });
    const lb = labels.style.display; cubo.position.copy(pos); scene.add(cubo); cubo.update(renderer, scene); scene.remove(cubo); esc.forEach(o => o.visible = true);
    vidros.forEach(m => { if (m.metalness > .5 || m.transmission) { m.envMap = cubo.renderTarget.texture; m.envMapIntensity = m.metalness > .5 ? 1 : .8; m.needsUpdate = true; } }); sujo = true;
  };
  let jaVoou = false, alvos = [], escolher = () => {}, realcado = null;
  let root = null, movers = [], dims = [], pins = [], aberto = false, anim = 0, sujo = true, ultimoTipo = '', ultimoP = '', modo = '', focoAtual = null, voo = null, passeio = null, rotaCasa = null;
  const novaCena = () => { if (passeio) passear(false); if (root) { scene.remove(root); limpa(root); } root = new THREE.Group(); scene.add(root); zMax = 1e9; vidros = []; movers = []; dims = []; pins = []; alvos = []; realcado = null; renderer.domElement.style.cursor = ''; labels.innerHTML = ''; };

  const base = () => new Set(Object.values(TEX));
  const limpa = o => { const keep = base(); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach(x => { ['map', 'normalMap', 'roughnessMap'].forEach(k => { if (x[k] && !keep.has(x[k])) x[k].dispose(); }); x.dispose(); }); }); };

  /* móveis vistos pelo vão: sofá, tapete, abajur, planta e cortina */
  const moveis = (root, cx, zF, larg, yb = 0) => {
    const tecido = std({ color: 0x77736b, roughness: .97 }), almof = std({ color: 0xb9a990, roughness: .97 }), mad = std({ map: TEX.freijo, roughness: .55 }), pretoM = std({ color: 0x1a1a1a, roughness: .4, metalness: .5 });
    const sw = Math.min(230, larg * .7), sx = cx - sw / 2, z = zF + 4;
    const rb = (w, h, d, mat, x, y, zz, r = 4) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat); m.position.set(x + w / 2, yb + y + h / 2, zz + d / 2); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
    rb(sw, 22, 92, tecido, sx, 12, z); rb(sw, 46, 22, tecido, sx, 30, z); rb(20, 30, 92, tecido, sx - 18, 12, z); rb(20, 30, 92, tecido, sx + sw - 2, 12, z);
    for (let i = 0; i < 2; i++) rb(sw / 2 - 6, 14, 66, almof, sx + 3 + i * (sw / 2), 34, z + 22, 6);
    [[sx + 6, z + 8], [sx + sw - 10, z + 8], [sx + 6, z + 84], [sx + sw - 10, z + 84]].forEach(([x, zz]) => rb(4, 12, 4, pretoM, x, 0, zz, 1));
    const tap = new THREE.Mesh(new THREE.PlaneGeometry(sw + 60, 160), std({ color: 0xcfc4b3, roughness: 1 })); tap.rotation.x = -Math.PI / 2; tap.position.set(cx, yb + 2.5, z + 150); tap.receiveShadow = true; root.add(tap);
    rb(90, 6, 50, mad, cx - 45, 38, z + 130, 2); [[cx - 40, z + 134], [cx + 36, z + 134], [cx - 40, z + 172], [cx + 36, z + 172]].forEach(([x, zz]) => rb(3, 38, 3, pretoM, x, 0, zz, 1));
    // abajur de chão
    const lx = sx + sw + 40; rb(3, 150, 3, pretoM, lx, 0, z + 20, 1); const cup = new THREE.Mesh(new THREE.CylinderGeometry(14, 20, 26, 28, 1, true), std({ color: 0xf2e6d2, roughness: .9, side: THREE.DoubleSide, emissive: 0xffc68a, emissiveIntensity: noite ? 1.6 : .1 })); cup.position.set(lx + 1.5, yb + 160, z + 21.5); root.add(cup);
    luzQuente(root, lx + 1.5, yb + 150, z + 30, 1.8e4, 700);
    // planta
    const vaso = new THREE.Mesh(new THREE.CylinderGeometry(17, 13, 40, 24), std({ color: 0x2b2a28, roughness: .6 })); vaso.position.set(sx - 50, yb + 20, z + 30); vaso.castShadow = true; root.add(vaso);
    planta(root, sx - 50, yb + 40, z + 30, 1);
    // cortina
    const ct = new THREE.PlaneGeometry(larg * .35, 250, 40, 1); const pp = ct.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) * .35) * 4); ct.computeVertexNormals();
    const cm = new THREE.Mesh(ct, std({ color: 0xe9e1d3, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: .92 })); cm.position.set(cx + larg * .5 - larg * .175, yb + 125, z + 12); cm.castShadow = true; root.add(cm);
  };


  // casas do outro lado da rua (aparecem nos reflexos e quando a câmera gira)
  const vizinhos = (root, cx, z) => { zMax = z - 120; const cores = [0xd9cbb4, 0xbfc7c9, 0xe4ddd2, 0xc9b49a]; for (let i = -3; i <= 3; i++) { const w = 700 + (i * 137 % 3) * 120, h = 300 + ((i + 3) % 2) * 290, x = cx + i * 1050; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 600), sup(TEX.reboco, TEX.nReboco, w, h, 100, { color: cores[(i + 3) % 4], roughness: .9 }, .4)); m.position.set(x, h / 2, z + 300); m.receiveShadow = true; root.add(m); const tel = new THREE.Mesh(new THREE.BoxGeometry(w + 30, 18, 630), std({ color: 0x3a3634, roughness: .8 })); tel.position.set(x, h + 9, z + 300); root.add(tel); for (let k = 0; k < Math.floor(w / 220); k++) for (let a = 0; a < Math.floor(h / 290); a++) { const jn = new THREE.Mesh(new THREE.BoxGeometry(120, 110, 4), std({ color: 0x2a3036, metalness: .6, roughness: .15 })); jn.position.set(x - w / 2 + 110 + k * 220, 110 + a * 290 + 50, z - 1); root.add(jn); } if (i % 2 === 0) arvore(root, x + w / 2 + 130, z + 750, 1.3); } };
  // carro em estilo maquete (branco fosco, vidros escuros), para dar noção de tamanho
  const carro = (pai, x, z, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; pai.add(g);
    const lat = phys({ color: 0xe9e6e1, roughness: .35, clearcoat: .8, clearcoatRoughness: .2 }), vid = std({ color: 0x15181b, metalness: .6, roughness: .08 }), pneu = std({ color: 0x1a1a1a, roughness: .85 }), aro = std({ color: 0xb9bcc0, metalness: 1, roughness: .3 });
    const rb = (w, h, d, m, x, y, zz, r) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m); o.position.set(x, y, zz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    rb(176, 62, 440, lat, 0, 58, 0, 16);
    const cab = rb(158, 52, 240, lat, 0, 108, -20, 18); cab.scale.set(1, 1, 1);
    rb(160, 40, 200, vid, 0, 112, -20, 14);
    rb(170, 8, 10, std({ color: 0xfff6e0, emissive: 0xfff1d0, emissiveIntensity: noite ? 2 : .3 }), 0, 68, 216, 3);
    rb(170, 8, 10, std({ color: 0x7a0f0f, emissive: 0xc01818, emissiveIntensity: noite ? 1.5 : .2 }), 0, 70, -216, 3);
    [[-80, 140], [80, 140], [-80, -140], [80, -140]].forEach(([wx, wz]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 24, 32), pneu); p.rotation.z = Math.PI / 2; p.position.set(wx, 33, wz); p.castShadow = true; g.add(p); const a = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 25, 24), aro); a.rotation.z = Math.PI / 2; a.position.set(wx, 33, wz); g.add(a); });
    return g;
  };
  /* ---------- montagem ---------- */
  function construir(st, P, root, foco, env) {
    const c = st.cor, cc = COR[c], ehMadeira = c === 'freijo' || c === 'imbuia';
    const escovado = ['natural', 'champagne', 'inoxe'].includes(c);
    let metal;
    if (ehMadeira) {
      metal = phys({ map: TEX[c], normalMap: TEX.nMadeira, normalScale: new THREE.Vector2(.5, .5), roughness: .55, metalness: 0, clearcoat: .35, clearcoatRoughness: .35 });
      const mh = metal.clone(); mh.envMapIntensity = metal.envMapIntensity; mh.map = TEX[c].clone(); mh.map.center.set(.5, .5); mh.map.rotation = Math.PI / 2; mh.map.needsUpdate = true;
      mh.normalMap = TEX.nMadeira.clone(); mh.normalMap.center.set(.5, .5); mh.normalMap.rotation = Math.PI / 2; mh.normalMap.needsUpdate = true; metal.userData.alt = mh;
    } else if (escovado) metal = std({ color: cc[0], metalness: cc[1], roughness: cc[2] + .08, roughnessMap: TEX.rEscovado, envMapIntensity: 1.2 });
    else metal = phys({ color: cc[0], metalness: cc[1], roughness: cc[2], normalMap: TEX.nPintura, normalScale: new THREE.Vector2(.12, .12), clearcoat: c === 'inoxp' ? 0 : .25, clearcoatRoughness: .5 });
    metal.userData.round = true; if (metal.userData.alt) metal.userData.alt.userData.round = true;
    const escuro = metal.clone(); escuro.envMapIntensity = metal.envMapIntensity; escuro.color = (metal.color || new THREE.Color(1, 1, 1)).clone().multiplyScalar(.5); escuro.userData = {};
    const fundoRipa = std({ color: 0x0c0b0a, roughness: .9 });
    const inox = std({ color: 0xeef0f2, metalness: 1, roughness: .16, roughnessMap: TEX.rEscovado, envMapIntensity: 1.3 }); inox.userData.round = true;
    const preto = std({ color: 0x141414, roughness: .45, metalness: .3 }); preto.userData.round = true;
    const v = VID[st.vidro] || VID.incolor;
    const ATEN = { incolor: [0xd8f0ea, 60], fume: [0x2a2a2a, .55], verde: [0x6fc39a, 2.2], bronzev: [0x8a5f3a, .9], jateado: [0xffffff, 1e3], refletivo: [0x5f8fb8, 1] };
    const vidroM = v.m
      ? std({ color: v.c, metalness: 1, roughness: .03, envMapIntensity: 1.5 })
      : alta && !noite
        ? phys({ color: 0xffffff, metalness: 0, roughness: v.r ? .38 : .02, transmission: v.r ? .92 : 1, thickness: 1, ior: 1.52, attenuationColor: ATEN[st.vidro][0], attenuationDistance: ATEN[st.vidro][1], specularIntensity: 1, envMapIntensity: 1.2 })
        : phys({ color: v.c, metalness: 0, roughness: v.r || .03, transparent: true, opacity: v.o, envMapIntensity: 1.1, clearcoat: .6, clearcoatRoughness: .05, side: THREE.DoubleSide, depthWrite: false });

    vidros.push(vidroM);
    const geoCache = {};
    const geoCaixa = (w, h, d, round) => {
      if (!round) return new THREE.BoxGeometry(w, h, d);
      const r = Math.min(.5, Math.min(w, h, d) * .22); if (r < .1) return new THREE.BoxGeometry(w, h, d);
      const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}`; return geoCache[k] || (geoCache[k] = new RoundedBoxGeometry(w, h, d, 2, r));
    };
    const caixa = (w, h, d, mat, x, y, z, pai = foco, sombra = true) => {
      if (mat.userData.alt && w > h) mat = mat.userData.alt;
      const m = new THREE.Mesh(geoCaixa(Math.max(w, .05), Math.max(h, .05), Math.max(d, .05), mat.userData.round), mat);
      m.position.set(x + w / 2, y + h / 2, z + d / 2); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m;
    };
    const vidro = (w, h, x, y, z, pai = foco, e = 1) => { const m = caixa(w, h, e, vidroM, x, y, z - e / 2, pai, false); m.renderOrder = 2; if (vidroM.transmission) m.castShadow = false; return m; };
    const tubo = (r, len, mat, x, y, z, pai = foco, horiz = false) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 24), mat); m.castShadow = true; m.receiveShadow = true;
      if (horiz) { m.rotation.z = Math.PI / 2; m.position.set(x + len / 2, y, z); } else m.position.set(x, y + len / 2, z);
      pai.add(m); return m;
    };
    const pivo = (x, y, z, pai = foco) => { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); return g; };
    const mover = (obj, prop, ate) => { movers.push({ obj, prop, de: prop.split('.').reduce((o, k) => o[k], obj), ate }); };

    /* preenchimentos */
    const lambri = (x, y, w, h, d, pai) => { caixa(w, h, d * .6, escuro, x, y, -d * .3, pai, false); const n = Math.max(1, Math.round(h / 10)), s = h / n; for (let i = 0; i < n; i++) caixa(w, s - .5, d, metal, x, y + i * s + .25, -d / 2, pai); };
    const ripas = (x, y, w, h, d, pai, vert) => { caixa(w, h, d * .35, fundoRipa, x, y, -d / 2, pai, false); const L = vert ? w : h, n = Math.max(2, Math.round(L / 10)), s = L / n; for (let i = 0; i < n; i++) vert ? caixa(s - 2, h, d * .65, metal, x + i * s + 1, y, -d / 2 + d * .35, pai) : caixa(w, s - 2, d * .65, metal, x, y + i * s + 1, -d / 2 + d * .35, pai); };
    const quadro = (x, y, w, h, d, b, pai) => { caixa(b, h, d, metal, x, y, -d / 2, pai); caixa(b, h, d, metal, x + w - b, y, -d / 2, pai); caixa(w - 2 * b, b, d, metal, x + b, y, -d / 2, pai); caixa(w - 2 * b, b, d, metal, x + b, y + h - b, -d / 2, pai); };
    const preencher = (x, y, w, h, d, f, pai) => {
      if (f === 'lambri') return lambri(x, y, w, h, d, pai);
      if (f === 'ripadoV') return ripas(x, y, w, h, d, pai, true);
      if (f === 'ripadoH') return ripas(x, y, w, h, d, pai, false);
      if (f === 'chapa') { caixa(w, h, d, metal, x, y, -d / 2, pai); const fr = 6, e = .25; [[x + fr, y + fr, w - 2 * fr, e], [x + fr, y + h - fr, w - 2 * fr, e]].forEach(a => caixa(a[2], a[3], d + .4, escuro, a[0], a[1], -d / 2 - .2, pai, false)); [[x + fr, y + fr], [x + w - fr, y + fr]].forEach(a => caixa(e, h - 2 * fr, d + .4, escuro, a[0], a[1], -d / 2 - .2, pai, false)); return; }
      if (f === 'vidro') { quadro(x, y, w, h, d, 8, pai); return vidro(w - 16, h - 16, x + 8, y + 8, 0, pai); }
      if (f === 'lambriVisor') { const a = Math.min(14, w * .15), vw = Math.min(18, w * .22); lambri(x, y, a, h, d, pai); lambri(x + a + vw, y, w - a - vw, h, d, pai); lambri(x + a, y, vw, 12, d, pai); lambri(x + a, y + h - 12, vw, 12, d, pai); return vidro(vw, h - 24, x + a, y + 12, 0, pai); }
      if (f === 'visores') { const vh = Math.min(40, h * .18), top = y + h - vh - 10; lambri(x, y, w, top - y, d, pai); caixa(w, 10, d, metal, x, y + h - 10, -d / 2, pai); const n = Math.max(1, Math.round(w / 110)), sep = 8, vw = (w - sep * (n + 1)) / n; for (let i = 0; i <= n; i++) caixa(sep, vh, d, metal, x + i * (vw + sep), top, -d / 2, pai); for (let i = 0; i < n; i++) vidro(vw, vh, x + sep + i * (vw + sep), top, 0, pai); return; }
      if (f === 'gradil') { caixa(w, 6, d, metal, x, y, -d / 2, pai); caixa(w, 6, d, metal, x, y + h - 6, -d / 2, pai); caixa(w, 4, d * .8, metal, x, y + h / 2 - 2, -d * .4, pai); for (let xx = x + 4; xx < x + w - 3; xx += 11) caixa(3, h - 12, 3, metal, xx, y + 6, -1.5, pai); return; }
      caixa(w, h, d, metal, x, y, -d / 2, pai);
    };

    /* parede, ambiente, chão */
    const parMat = () => {
      const p = st.parede;
      if (p === 'tijolo') return w => sup(TEX.tijolo, TEX.nTijolo, w[0], w[1], 120, { roughness: .95 });
      if (p === 'concreto') return w => sup(TEX.concreto, TEX.nConcreto, w[0], w[1], 160, { roughness: .88 });
      const col = p === 'grafite' ? 0x45464a : 0xd6cec0;
      return w => sup(TEX.reboco, TEX.nReboco, w[0], w[1], 90, { color: col, roughness: .93 }, .5);
    };
    const pm = parMat();
    const muro = (x, y, w, h, z = -T, d = T) => { if (!env || w <= .1 || h <= .1) return; const m = caixa(w, h, d, pm([w, h]), x, y, z, root); return m; };
    let altP = 1e4;
    const paredeComVao = (X0, X1, alt, ox, oy, ow, oh) => { altP = alt; ox -= .4; ow += .8; oh += .4; if (oy > 0) { oy -= .4; oh += .4; } muro(X0, 0, ox - X0, alt); muro(ox + ow, 0, X1 - ox - ow, alt); muro(ox, oy + oh, ow, alt - oy - oh); muro(ox, 0, ow, oy); };
    const ambiente = (ox, oy, ow, oh, tipo) => {
      if (!env) return;
      const prof = tipo === 'garagem' ? 600 : 420, w = ow + 300, h = Math.min(Math.max(oh + oy + 60, 300), altP - 2);
      const cor = tipo === 'garagem' ? 0x3b352f : tipo === 'predio' ? 0x6b5a47 : 0x8a7258;
      const sala = new THREE.Mesh(new THREE.BoxGeometry(w, h, prof), sup(TEX.reboco, TEX.nReboco, w, h, 120, { color: cor, roughness: .92, side: THREE.BackSide }, .4));
      sala.position.set(ox + ow / 2, h / 2 - .5, -T - prof / 2 - .5); sala.receiveShadow = true; root.add(sala);
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(w, prof), tipo === 'garagem' ? sup(TEX.concreto, TEX.nConcreto, w, prof, 160, { roughness: .8, color: 0xbab4aa }) : sup(TEX.piso, TEX.nPiso, w, prof, 110, { roughness: .32, color: 0xd9cfc0 }));
      piso.rotation.x = -Math.PI / 2; piso.position.set(ox + ow / 2, 1.2, -T - prof / 2); piso.receiveShadow = true; root.add(piso);
      luzQuente(root, ox + ow / 2, Math.min(h - 30, 260), -T - prof * .45, tipo === 'garagem' ? 3e4 : 6e4);
      if (tipo !== 'garagem') moveis(root, ox + ow / 2, -T - prof + 2, Math.min(w - 40, 320), 0);
      if (tipo === 'predio') { const lajeM = std({ color: 0xd8d2c8, roughness: .9 }), painel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0dc, emissiveIntensity: noite ? 3 : 1.2 });
        for (let y = 300; y <= h; y += 300) { if (y < h - 10) caixa(w, 14, prof, lajeM, ox - 150, y - 7, -T - prof, root, false); for (let px = ox - 100; px < ox + ow + 120; px += 160) for (let pz = 80; pz < prof - 40; pz += 140) { const pn = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60), painel); pn.position.set(px + 30, Math.min(y, h) - 8.5, -T - pz); root.add(pn); } luzQuente(root, ox + ow / 2, Math.min(y, h) - 40, -T - prof * .4, 6e4); if (y > 300) moveis(root, ox + ow / 2, -T - prof + 2, Math.min(w - 40, 320), y - 300 + 7); } }
    };
    const chao = (x0, x1, z0, z1, mat) => { if (!env) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .8, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); };
    const calcada = (x0, x1) => { if (!env) return; chao(x0, x1, -T, 170, sup(TEX.concreto, TEX.nConcreto, x1 - x0, 185, 110, { roughness: .85, color: 0xe2ddd5 })); const L = x1 - x0 + 6000, cx = (x0 + x1) / 2; const pl = (w, d, z, mat, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(cx, y, z + d / 2); m.receiveShadow = true; root.add(m); }; pl(L, 730, 170, sup(null, TEX.nConcreto, L, 730, 60, { color: 0x3a3a3c, roughness: .92 }, 1.2), -1); pl(L, 160, 900, sup(TEX.concreto, TEX.nConcreto, L, 160, 110, { roughness: .85, color: 0xd8d2c8 }), -.4); pl(L, 6000, 1060, sup(TEX.grama, TEX.nGrama, L, 6000, 140, { roughness: 1 }, 1), -.6); vizinhos(root, cx, Math.max(1600, 2.7 * Math.max(st.w, st.h + (P[st.p].peitoril || 0)) + 700)); caixa(x1 - x0, 6, 8, sup(TEX.concreto, TEX.nConcreto, x1 - x0, 8, 100, { color: 0xcfc9bf, roughness: .9 }), x0, -2, 168, root); };
    const W = st.w, H = st.h, d = P[st.p]; let peit = d.peitoril;
    if (st.p === 'janela' && ['maxim', 'basc'].includes(st.m)) peit = 160;
    if (st.p === 'armario' && st.m === 'aereo') peit = 150;
    let pessoa = { x: -75, z: 45 };
    const X0 = -Math.max(260, W * .6) - 120, X1 = W + Math.max(260, W * .6);

    /* ===== porta ===== */
    if (st.p === 'porta') {
      paredeComVao(X0, X1, H + 70, 0, 0, W, H); ambiente(0, 0, W, H, 'interior'); calcada(X0, X1);
      const fr = 5, dp = 12;
      caixa(fr, H, dp, metal, -fr, 0, -dp - 1); caixa(fr, H, dp, metal, W, 0, -dp - 1); caixa(W + 2 * fr, fr, dp, metal, -fr, H, -dp - 1);
      if (st.m === 'correr') {
        const lw = W / 2 + 4; caixa(W, 4, 10, metal, 0, H - 4, -11);
        const a = pivo(0, 0, -9), b = pivo(W - lw, 0, -4);
        preencher(0, 0, lw, H - 4, 4, 'vidro', a); preencher(0, 0, lw, H - 4, 4, 'vidro', b);
        caixa(2.5, 16, 1.5, preto, lw - 12, H * .45, 2, b); mover(b, 'position.x', W - lw - (W / 2 - 8));
      } else {
        const lw = W - 1, lh = H - 1, px = st.m === 'pivotante' ? lw * .16 : 0;
        const g = pivo(px, 0, -6);
        const folha = new THREE.Group(); folha.position.x = -px; g.add(folha);
        preencher(0, 0, lw, lh, 5, st.fill, folha);
        puxador(st, lw, lh, folha, caixa, tubo, inox, preto);
        if (st.op.fech === 'digital') { caixa(6, 16, 1.6, preto, lw - 12, 98, 2.5, folha); const tl = caixa(4, 4, .3, std({ color: 0x3b7bd6, emissive: 0x3b7bd6, emissiveIntensity: 1.5 }), lw - 11, 108, 4.1, folha, false); }
        if (st.m === 'abrir') [0.15, 0.5, 0.85].forEach(f => tubo(.8, 10, inox, 0, lh * f - 5, 2.6, folha));
        mover(g, 'rotation.y', 1.35);
      }
    }

    /* ===== janela ===== */
    if (st.p === 'janela') {
      paredeComVao(X0, X1, Math.max(280, peit + H + 60), 0, peit, W, H); ambiente(0, peit, W, H, 'interior'); calcada(X0, X1);
      caixa(W + 16, 3, 22, std({ color: 0xe8e2d6, roughness: .4 }), -8, peit - 2.4, -T - 1);
      const fr = 5, dp = 10, y0 = peit;
      caixa(fr, H, dp, metal, 0, y0, -dp); caixa(fr, H, dp, metal, W - fr, y0, -dp); caixa(W, fr, dp, metal, 0, y0, -dp); caixa(W, fr, dp, metal, 0, y0 + H - fr, -dp);
      const ix = fr, iy = y0 + fr, iw = W - 2 * fr, ih = H - 2 * fr;
      const folha = (x, w, z, tipo) => { const g = pivo(x, iy, z); quadroSash(g, w, ih, tipo); return g; };
      const quadroSash = (g, w, h, tipo) => { quadro(0, 0, w, h, 3.5, 4, g); if (tipo === 'ven') { for (let y = 5; y < h - 6; y += 4.4) { const m = caixa(w - 8, 3.6, .8, metal, 4, y, -.4, g); m.rotation.x = -.5; } } else { vidro(w - 8, h - 8, 4, 4, 0, g); if (st.op.tela === 'sim') { const t = new THREE.Mesh(new THREE.PlaneGeometry(w - 8, h - 8), new THREE.MeshBasicMaterial({ map: rep(TEX.tela, w - 8, h - 8, 6), transparent: true, opacity: .5, depthWrite: false })); t.position.set(w / 2, h / 2, -2.2); g.add(t); } } };
      if (st.m === 'correr2') { const sw = iw / 2 + 2; folha(ix, sw, -7); const b = folha(ix + iw - sw, sw, -3); mover(b, 'position.x', ix + iw - sw - (iw / 2 - 6)); }
      if (st.m === 'correr4') { const sw = iw / 4 + 1.5; folha(ix, sw, -7); folha(ix + iw - sw, sw, -7); const a = folha(ix + sw - 3, sw, -3), b = folha(ix + iw - 2 * sw + 3, sw, -3); mover(a, 'position.x', ix + sw - 3 - (sw - 6)); mover(b, 'position.x', ix + iw - 2 * sw + 3 + (sw - 6)); }
      if (st.m === 'veneziana') { const sw = iw / 3 + 2; folha(ix, sw, -8, 'ven'); folha(ix + iw / 2 - sw / 2, sw, -5); const b = folha(ix + iw - sw, sw, -2, 'ven'); mover(b, 'position.x', ix + iw - sw - (sw - 4)); }
      if (st.m === 'maxim') { const g = pivo(ix, iy + ih, -3); const s = new THREE.Group(); s.position.y = -ih; g.add(s); quadroSash(s, iw, ih); caixa(12, 2, 2, inox, iw / 2 - 6, 3, 1.8, s); mover(g, 'rotation.x', -.55); }
      if (st.m === 'basc') { const n = Math.max(2, Math.round(ih / 20)), lh = ih / n; for (let i = 0; i < n; i++) { const g = pivo(ix, iy + i * lh + lh / 2, -4); quadro(0, -lh / 2, iw, lh, 2.5, 2.5, g); vidro(iw - 5, lh - 5, 2.5, -lh / 2 + 2.5, 0, g); mover(g, 'rotation.x', -1.05); } }
    }

    /* ===== portão ===== */
    if (st.p === 'portao') {
      const alt = H + 40; paredeComVao(X0, X1, alt, 0, 0, W, H); ambiente(0, 0, W, H, 'garagem'); calcada(X0, X1 + (st.m === 'correr' ? W : 0));
      const fr = 6, dp = 6;
      const painel = (pai, w) => { quadro(0, 0, w, H, dp, fr, pai); preencher(fr, fr, w - 2 * fr, H - 2 * fr, dp - 1, st.fill, pai);
        if (st.op.soc === 'sim' && ['correr', 'basc'].includes(st.m)) { const pw = Math.min(95, w * .3), ph = Math.min(210, H - 14); [[12, 7, pw, .5], [12, 7 + ph, pw, .5]].forEach(a => caixa(a[2], a[3], dp + .6, preto, a[0], a[1], -dp / 2 - .3, pai, false)); [[12, 7], [12 + pw, 7]].forEach(a => caixa(.5, ph, dp + .6, preto, a[0], a[1], -dp / 2 - .3, pai, false)); tubo(1, 12, inox, 12 + pw - 9, 100, dp / 2 + 1.5, pai); } };
      if (st.m === 'abrir2') { const lw = W / 2 - .5; const a = pivo(0, 0, -6), b = pivo(W, 0, -6); const pa = new THREE.Group(); a.add(pa); painel(pa, lw); const pb = new THREE.Group(); pb.position.x = -lw; b.add(pb); painel(pb, lw); tubo(1, 30, inox, lw - 8, 95, dp / 2 + 2, pa); mover(a, 'rotation.y', 1.25); mover(b, 'rotation.y', -1.25); }
      else if (st.m === 'basc') { const g = pivo(0, H, -6); const s = new THREE.Group(); s.position.y = -H; g.add(s); painel(s, W); mover(g, 'rotation.x', 1.4); }
      else if (st.m === 'social') { const g = pivo(0, 0, -6); painel(g, W); caixa(6, 16, 1.6, preto, W - 14, 98, dp / 2, g); tubo(1, 30, inox, W - 10, 92, dp / 2 + 2, g); mover(g, 'rotation.y', 1.3); }
      else { const g = pivo(0, 0, 6); painel(g, W); caixa(W * 2.05, 1.5, 3, inox, -W - 6, 0, 4, root); mover(g, 'position.x', -W * .95); }
      if (st.op.auto === 'sim' && st.m !== 'social') { const mot = st.m === 'correr' ? [W + 6, 0, 2] : [W - 40, H - 22, -T - 30]; caixa(28, 22, 18, preto, mot[0], mot[1], mot[2], root); caixa(3, 3, .5, std({ color: 0xe8922e, emissive: 0xe8922e, emissiveIntensity: 1.2 }), mot[0] + 12, mot[1] + 16, mot[2] + 18.2, root, false); }
    }

    /* ===== box ===== */
    if (st.p === 'box') {
      const prof = 95, alt = Math.max(260, H + 20);
      const az = w => sup(TEX.azulejo, TEX.nAzulejo, w[0], w[1], 60, { roughness: .12, metalness: 0 }, 1);
      caixa(W + 560, alt, T, az([W + 560, alt]), -290, 0, -T, root);
      caixa(T, alt, prof + 40, az([prof + 40, alt]), -T, 0, 0, root); caixa(T, alt, prof + 40, az([prof + 40, alt]), W, 0, 0, root);
      chao(-290, W + 290, -T, 500, sup(TEX.piso, TEX.nPiso, W + 580, 520, 60, { roughness: .25, color: 0xe6e1d8 }, 1));
      { // bancada com cuba, espelho com LED e vaso sanitário
        const rb = (w, h, d, mat, x, y, zz, r = 2) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat); m.position.set(x + w / 2, y + h / 2, zz + d / 2); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
        const louca = phys({ color: 0xf7f6f2, roughness: .12, clearcoat: 1, clearcoatRoughness: .05 }), quartzo = phys({ color: 0xe9e6e0, roughness: .2, clearcoat: .6, normalMap: TEX.nPintura, normalScale: new THREE.Vector2(.1, .1) }), mad = std({ map: TEX.freijo, normalMap: TEX.nMadeira, normalScale: new THREE.Vector2(.4, .4), roughness: .5 });
        const bx = -T - 150;
        rb(120, 48, 50, mad, bx, 34, 0, 1.5); rb(124, 4, 54, quartzo, bx - 2, 82, 0, 1); rb(118, 1, 1, std({ color: 0x111111 }), bx + 1, 57.5, 50.2, .3);
        const cuba = new THREE.Mesh(new THREE.CylinderGeometry(19, 15, 13, 40), louca); cuba.scale.z = .75; cuba.position.set(bx + 60, 92, 26); cuba.castShadow = true; root.add(cuba);
        const ag = new THREE.Mesh(new THREE.CylinderGeometry(16, 13, 2, 40), std({ color: 0xbfc4c8, metalness: .4, roughness: .3 })); ag.scale.z = .72; ag.position.set(bx + 60, 98.6, 26); root.add(ag);
        const tor = new THREE.Group(); tor.position.set(bx + 60, 86, 5); root.add(tor); const tc = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 26, 20), inox); tc.position.y = 13; tor.add(tc); const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 14, 16), inox); tb.rotation.x = Math.PI / 2; tb.position.set(0, 25, 7); tor.add(tb);
        const esp = new THREE.Mesh(new RoundedBoxGeometry(96, 76, 1.2, 4, .6), std({ color: 0xf2f4f6, metalness: 1, roughness: .02, envMapIntensity: 2 })); esp.position.set(bx + 60, 150, 2.2); root.add(esp);
        const ledE = new THREE.Mesh(new RoundedBoxGeometry(100, 80, .6, 4, .3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: noite ? 3 : 1.2 })); ledE.position.set(bx + 60, 150, 1.2); root.add(ledE);
        const vx = W + T + 150;
        rb(36, 34, 20, louca, vx - 18, 0, 0, 6); const assento = new THREE.Mesh(new THREE.CylinderGeometry(19, 15, 38, 40), louca); assento.scale.z = 1.35; assento.position.set(vx, 19, 36); assento.castShadow = true; root.add(assento);
        const tampa = new THREE.Mesh(new THREE.CylinderGeometry(19.5, 19.5, 2, 40), louca); tampa.scale.z = 1.35; tampa.position.set(vx, 39, 36); root.add(tampa);
        rb(40, 36, 16, louca, vx - 20, 52, 0, 5); rb(6, 1.4, 4, inox, vx - 3, 88, 6, .6);
        const nicho = rb(60, 30, 2, std({ color: 0x2b2a28, roughness: .8 }), W * .2, 120, .5, .5);
        planta(root, bx + 108, 86, 38, .4);
      }
      { const bar = tubo(1, 60, inox, W + 30, 120, -T + 6 + T, root, true); bar.position.set(W + T + 60, 120, 4); const tw = new THREE.Mesh(new RoundedBoxGeometry(46, 70, 4, 3, 1.8), std({ color: 0xf1ece3, roughness: 1 })); tw.position.set(W + T + 60, 88, 4.5); tw.castShadow = true; root.add(tw); }
      luzQuente(root, W / 2, alt - 20, 120, 2.5e4, 900);
      tubo(1.2, 30, inox, W * .62, H - 40, 4, root); tubo(7, 1.5, inox, W * .62, H - 42, 8, root); caixa(8, 12, 3, inox, W * .62 - 4, 110, 0, root);
      const pr = 2.5, z = prof;
      caixa(W, pr + 1, 5, metal, 0, H - pr - 1, z - 4); caixa(W, pr, 5, metal, 0, 0, z - 4); caixa(pr, H, 5, metal, 0, 0, z - 4); caixa(pr, H, 5, metal, W - pr, 0, z - 4);
      const pux = (g, x) => { if (st.op.puxador === 'barra') { tubo(1.3, H * .38, inox, x, H * .3, 3, g); } else if (st.op.puxador === 'concha') caixa(3, 10, 1, inox, x, 100, .8, g); else tubo(1.2, 30, inox, x, 95, 3, g); };
      if (st.m === 'abrir') { const fw = W * .42; vidro(fw, H - 2 * pr, pr, pr, z - 2, foco, .8); const g = pivo(W - pr, pr, z - 1); const s = new THREE.Group(); s.position.x = -(W - 2 * pr - fw - .6); g.add(s); vidro(W - 2 * pr - fw - .6, H - 2 * pr, 0, 0, 0, s, .8); pux(s, 5); mover(g, 'rotation.y', 1.15); }
      else { const lw = W / 2 + 3; vidro(lw, H - 2 * pr - 2, pr, pr + 1, z - 3, foco, .8); const g = pivo(W - pr - lw, pr + 1, z - .5); vidro(lw, H - 2 * pr - 3, 0, 0, 0, g, .8); pux(g, 5); mover(g, 'position.x', W - pr - lw - (W / 2 - 12)); }
      pessoa = { x: W + T + 75, z: 150 };
    }

    /* ===== guarda-corpo ===== */
    if (st.p === 'guarda') {
      const fundo = 280;
      chao(-200, W + 200, -fundo, 0, sup(TEX.piso, TEX.nPiso, W + 400, fundo, 80, { roughness: .35, color: 0xe3ddd2 }, 1));
      if (env) { muro(-200, -320, W + 400, 320, -fundo - T); }
      if (env) caixa(W + 400, 18, fundo, std({ color: 0xcfc7b9, roughness: .8 }), -200, -18, -fundo, root);
      muro(-200, 0, W + 400, 300, -fundo - T);
      if (env) { const gr = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), sup(TEX.grama, TEX.nGrama, 9000, 9000, 160, { roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.set(W / 2, -320, 0); root.add(gr); }
      if (env) { arvore(root, -260, -1400, 1.3); arvore(root, W + 300, -1800, 1.6); arvore(root, W * .5, -2600, 1.4); }
      const z = -6, vao = st.m === 'tubular' ? 120 : 120, n = Math.max(1, Math.ceil(W / vao)), pw = W / n, cor = st.op.corr === 'sim';
      if (st.m === 'torre') { for (let i = 0; i < n; i++) vidro(pw - 8, H - 12, i * pw + 4, 6, z); for (let i = 0; i <= n; i++) { const x = Math.min(W - 2.5, Math.max(2.5, i * pw)); tubo(2.5, H - (cor ? 2 : 0), metal, x, 0, z, foco); [H * .3, H * .75].forEach(y => { tubo(1.4, 6, inox, x - 3, y, z, foco, true); }); } }
      if (st.m === 'perfil') { for (let i = 0; i < n; i++) vidro(pw - 1, H - 2, i * pw + .5, 2, z, foco, 1.2); caixa(W + 2, 10, 7, metal, -1, 0, z - 3.5); }
      if (st.m === 'tubular') { for (let x = 1; x <= W; x += 11) tubo(.95, H - 8, metal, Math.min(x, W - 1), 6, z); caixa(W, 3, 3, metal, 0, 5, z - 1.5); for (let i = 0; i <= n; i++) tubo(2.5, H, metal, Math.min(W - 2.5, Math.max(2.5, i * pw)), 0, z); }
      if (cor) tubo(2.6, W + 4, metal, -2, H, z, foco, true);
      pessoa = { x: -80, z: -90 };
    }

    /* ===== fachada ===== */
    if (st.p === 'fachada') {
      const alt = H + 60; paredeComVao(X0, X1, alt, 0, 0, W, H); ambiente(0, 0, W, H, 'predio'); calcada(X0, X1);
      const junta = st.m === 'montante' ? 6 : 1.6, cols = Math.max(2, Math.round(W / 125)), rows = Math.max(1, Math.round(H / 150)), cw = W / cols, rh = H / rows;
      const z = -3; let porta = null;
      if (st.m === 'porta') { const pw = Math.min(160, cw * 1.2), ph = Math.min(250, H - 20); porta = [W / 2 - pw / 2, 0, pw, ph]; }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * cw + junta / 2, y = r * rh + junta / 2, w = cw - junta, h = rh - junta;
        if (porta && r === 0 && x + w > porta[0] && x < porta[0] + porta[2]) { const y0 = porta[3] + junta; if (y + h - y0 > 8) vidro(w, y + h - y0, x, y0, z, foco, 1.2); continue; }
        vidro(w, h, x, y, z, foco, 1.2);
      }
      const md = st.m === 'montante' ? 10 : 12, mz = st.m === 'montante' ? -6 : -16;
      for (let c = 0; c <= cols; c++) caixa(junta, H, md, metal, Math.min(W - junta, Math.max(0, c * cw - junta / 2)), 0, mz);
      for (let r = 0; r <= rows; r++) caixa(W, junta, md, metal, 0, Math.min(H - junta, Math.max(0, r * rh - junta / 2)), mz);
      if (st.m === 'pele') for (let c = 1; c < cols; c++) caixa(5, H, 14, metal, c * cw - 2.5, 0, -T - 2);
      if (porta) { const [px, , pw, ph] = porta; caixa(5, ph, 10, metal, px - 5, 0, -10); caixa(5, ph, 10, metal, px + pw, 0, -10); caixa(pw + 10, 5, 10, metal, px - 5, ph, -10); const g = pivo(px + pw * .16, 0, -4); const s = new THREE.Group(); s.position.x = -pw * .16; g.add(s); preencher(0, 0, pw, ph, 5, 'vidro', s); tubo(1.6, 100, inox, pw - 12, 55, 5, s); mover(g, 'rotation.y', 1.3); }
      pessoa = { x: -90, z: 60 };
    }

    /* ===== armário ===== */
    if (st.p === 'armario') {
      const prof = st.m === 'aereo' ? 35 : st.m === 'coluna' ? 58 : 55, alt = 270;
      muro(-250, 0, W + 500, alt); chao(-250, W + 250, 0, 500, sup(TEX.piso, TEX.nPiso, W + 500, 500, 90, { roughness: .28, color: 0xe9e4da }, 1)); luzQuente(root, W / 2, alt - 20, 140, 2.5e4, 900);
      { const rb = (w, h, d, mat, x, y, zz, r = 2) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat); m.position.set(x + w / 2, y + h / 2, zz + d / 2); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
        const aco = std({ color: 0xd9dcdf, metalness: 1, roughness: .28, roughnessMap: TEX.rEscovado });
        const fx = W + 25; rb(75, 185, 68, aco, fx, 0, 0, 3); rb(1.2, 150, 1, std({ color: 0x222222 }), fx + 37, 30, 68.2, .3); [fx + 33, fx + 41].forEach(x => rb(2.2, 50, 3, inox, x - 1, 95, 69, 1));
        if (st.m !== 'aereo') { const pend = (x) => { const fio = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, alt - 200, 6), std({ color: 0x111111 })); fio.position.set(x, 200 + (alt - 200) / 2, 110); root.add(fio); const cup = new THREE.Mesh(new THREE.SphereGeometry(13, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0x1a1a1a, metalness: .6, roughness: .35, side: THREE.DoubleSide })); cup.position.set(x, 187, 110); root.add(cup); const bulbo = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a8, emissiveIntensity: noite ? 6 : 2 })); bulbo.position.set(x, 186, 110); root.add(bulbo); luzQuente(root, x, 180, 110, 9e3, 500); };
          pend(W * .3); pend(W * .7); }
        planta(root, -110, 48, 60, 1.6); const vaso = new THREE.Mesh(new THREE.CylinderGeometry(24, 18, 50, 28), std({ color: 0xc9c2b6, roughness: .8 })); vaso.position.set(-110, 25, 60); vaso.castShadow = true; root.add(vaso); }
      caixa(W, 60, .6, sup(TEX.azulejo, TEX.nAzulejo, W, 60, 30, { roughness: .1 }, 1), 0, 88, 0, root, false);
      const y0 = peit, fr = st.op.frente, px = st.op.puxador;
      const corpo = (x, y, w, h, p) => caixa(w, h, p - 2, std({ color: 0x1a1714, roughness: .8 }), x, y, 0);
      const porta = (x, y, w, h, z, lado) => {
        const g = pivo(lado === 'e' ? x : x + w, y, z); const s = new THREE.Group(); if (lado === 'd') s.position.x = -w; g.add(s);
        if (fr === 'ripada') ripas(0, 0, w, h, 2, s, true); else if (fr === 'vidro') { quadro(0, 0, w, h, 2, 5, s); caixa(w - 10, h - 10, .5, std({ color: 0x14110e }), 5, 5, -1.5, s, false); vidro(w - 10, h - 10, 5, 5, 0, s, .5); } else caixa(w, h, 2, metal, 0, 0, -1, s);
        if (px === 'barra') tubo(1, Math.min(30, h * .4), inox, lado === 'e' ? w - 5 : 5, h / 2 - Math.min(30, h * .4) / 2, 2.5, s);
        else if (px === 'perfil') caixa(w, 1.6, 2.4, inox, 0, st.m === 'aereo' ? 0 : h - 1.6, -1.2, s);
        else caixa(w, 2.4, 2.2, preto, 0, st.m === 'aereo' ? 0 : h - 2.4, -1, s);
        mover(g, 'rotation.y', lado === 'e' ? -1.3 : 1.3);
      };
      if (st.m === 'balcao') {
        const tampo = 3, rod = 10, hc = H - tampo - rod;
        caixa(W + 2, tampo, prof + 4, phys({ color: 0x101012, roughness: .18, metalness: 0, clearcoat: 1, clearcoatRoughness: .08 }), -1, H - tampo, 0);
        if (W >= 90) { const cx = W - Math.min(55, W * .3); const cuba = new THREE.Mesh(new THREE.BoxGeometry(50, .4, 36), inox); cuba.position.set(cx, H + .1, prof / 2); root.add(cuba);
          const tor = new THREE.Group(); tor.position.set(cx, H, prof / 2 - 24); root.add(tor); const a = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 30, 20), inox); a.position.y = 15; tor.add(a);
          const cv = new THREE.Mesh(new THREE.TorusGeometry(10, 1.2, 12, 32, Math.PI), inox); cv.position.set(0, 30, 10); cv.rotation.y = Math.PI / 2; tor.add(cv); [a, cv].forEach(m => m.castShadow = true); }
        caixa(W - 6, rod, prof - 8, preto, 3, 0, 2); corpo(0, rod, W, hc, prof);
        let x = 0;
        if (st.op.gav === 'sim') { const gw = Math.min(50, W * .35), n = 4, gh = hc / n; for (let i = 0; i < n; i++) { const g = pivo(0, rod + i * gh, prof - 1); caixa(gw - .6, gh - .6, 2, metal, .3, .3, -1, g); caixa(gw - 6, gh - 6, prof - 12, std({ color: 0x2a2520, roughness: .8 }), 3, 3, -prof + 9, g, false); px === 'cava' ? caixa(gw, 2.4, 2.2, preto, 0, gh - 2.4, -1, g) : px === 'perfil' ? caixa(gw, 1.6, 2.4, inox, 0, gh - 1.6, -1.2, g) : tubo(1, 14, inox, gw / 2 - 7, gh / 2, 2.5, g, true); mover(g, 'position.z', prof - 1 + 30 - i * 4); } x = gw; }
        const rest = W - x, n = Math.max(1, Math.round(rest / 50)), dw = rest / n;
        for (let i = 0; i < n; i++) porta(x + i * dw + .3, rod + .3, dw - .6, hc - .6, prof, i % 2 ? 'd' : 'e');
      } else if (st.m === 'aereo') {
        corpo(0, y0, W, H, prof); const n = Math.max(1, Math.round(W / 50)), dw = W / n;
        for (let i = 0; i < n; i++) porta(i * dw + .3, y0 + .3, dw - .6, H - .6, prof, i % 2 ? 'd' : 'e');
      } else {
        corpo(0, 0, W, H, prof); const n = Math.max(1, Math.round(W / 45)), dw = W / n, h1 = H * .42;
        for (let i = 0; i < n; i++) { porta(i * dw + .3, .3, dw - .6, h1 - .6, prof, i % 2 ? 'd' : 'e'); porta(i * dw + .3, h1 + .3, dw - .6, H - h1 - .6, prof, i % 2 ? 'd' : 'e'); }
      }
      pessoa = { x: -75, z: 90 };
    }

    return { peit, pessoa };
  }

  function montar(st, P, extras) {
    tex(); novaCena(); modo = 'peca'; ambienteLuz(['box', 'armario'].includes(st.p) ? 'int' : 'ext', !!extras.noite, extras.hora);
    const foco = new THREE.Group(); root.add(foco);
    const { peit, pessoa } = construir(st, P, root, foco, true);
    const W = st.w, H = st.h;
    aberto = !!extras.aberto;
    if (st.p === 'porta') { arandela(root, -32, Math.min(205, H - 20), 0); arandela(root, W + 23, Math.min(205, H - 20), 0); planta(root, -95, 34, 45, 1.2); const v = new THREE.Mesh(new THREE.CylinderGeometry(22, 17, 46, 28), std({ color: 0x2b2a28, roughness: .55 })); v.position.set(-95, 23, 45); v.castShadow = true; root.add(v); }
    if (st.p === 'portao' && W >= 240 && H >= 170) carro(root, W / 2, -T - 290, Math.PI);
    if (st.p === 'portao') { arandela(root, W + 30, Math.min(H + 10, H + 30), 0); arvore(root, X1g(W) + 150, 420, 1); }
    if (['janela', 'fachada'].includes(st.p)) arbusto(root, st.p === 'janela' ? W * .5 : -120, 50, 45);
    /* pessoa de referência */
    if (extras.pessoa) { const pg = new THREE.Group(); pg.position.set(pessoa.x, 0, pessoa.z); pg.rotation.y = .35; pg.userData.naoAR = true; foco.add(pg); construirPessoa(pg); }

    /* cotas */
    const top = peit + H, zc = st.p === 'box' ? 100 : st.p === 'armario' ? (st.m === 'aereo' ? 38 : 62) : 4;
    if (extras.cotas) {
      const yW = st.p === 'guarda' || st.p === 'armario' && st.m !== 'aereo' ? top + 18 : peit > 0 ? peit - 16 : -1e9;
      const wy = yW > -1e8 ? yW : top + 18;
      dims.push({ a: [0, wy, zc], b: [W, wy, zc], t: `${fmtN(W)} cm` });
      dims.push({ a: [W + 18, peit, zc], b: [W + 18, top, zc], t: `${fmtN(H)} cm` });
      if (peit > 0) dims.push({ a: [W + 18, 0, zc], b: [W + 18, peit, zc], t: `${fmtN(peit)} cm do chão`, tr: 1 });
      const lm = new THREE.LineBasicMaterial({ color: 0xe3cc95, depthTest: false, transparent: true });
      dims.forEach(dm => { const A = new THREE.Vector3(...dm.a), B = new THREE.Vector3(...dm.b), dir = B.clone().sub(A).normalize(), n = new THREE.Vector3(-dir.y, dir.x, 0).multiplyScalar(5);
        const pts = [A, B, A.clone().add(n), A.clone().sub(n), B.clone().add(n), B.clone().sub(n)]; const g = new THREE.BufferGeometry().setFromPoints(pts); g.setIndex([0, 1, 2, 3, 4, 5]);
        const l = new THREE.LineSegments(g, lm); l.renderOrder = 10; root.add(l);
        const el = document.createElement('span'); el.textContent = dm.t; if (dm.tr) el.className = 'tr'; labels.appendChild(el); dm.el = el; dm.mid = A.clone().add(B).multiplyScalar(.5); });
    }

    /* luz do sol acompanha o tamanho da cena */
    const tam = Math.max(W, H + peit, 250);
    sol.target.position.set(W / 2, (H + peit) / 2, 0); sol.position.copy(sol.target.position).addScaledVector(solDir, tam * 2.3);
    const sc = sol.shadow.camera; sc.left = -tam * 1.4; sc.right = tam * 1.4; sc.top = tam * 1.4; sc.bottom = -tam * 1.4; sc.near = 10; sc.far = tam * 6; sc.updateProjectionMatrix();

    aplica(false);
    const tipo = st.p + st.m + extras.pessoa;
    if (tipo !== ultimoTipo || extras.refit) enquadra(foco, st.p, st.p !== ultimoP);
    if (!noite && !['box', 'armario'].includes(st.p)) reflexo(new THREE.Vector3(W / 2, peit + H / 2, 220));
    ultimoTipo = tipo; ultimoP = st.p; focoAtual = [foco, st.p]; sujo = true;
  }

  const X1g = W => W + Math.max(260, W * .6);
  function construirPessoa(pg) {
    // manequim de 1,70 m, liso, no estilo de maquete de arquitetura
    const pm2 = std({ color: 0xd9d3c9, roughness: .55 }), sap = std({ color: 0x2a2826, roughness: .6 });
    const add = (geo, x, y, z, rx = 0, rz = 0, mat = pm2, sx = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.scale.set(sx, 1, sz); m.castShadow = true; m.receiveShadow = true; pg.add(m); return m; };
    const perna = s => { const x = 9 * s; add(new THREE.CylinderGeometry(4.2, 3.2, 42, 20), x, 27, 0); add(new THREE.SphereGeometry(4.4, 20, 14), x, 48, 0); add(new THREE.CylinderGeometry(7.2, 4.6, 44, 20), x, 71, 0); add(new THREE.SphereGeometry(3.4, 16, 12), x, 5.5, 2.5, 0, 0, sap, 1, 2.3); };
    perna(1); perna(-1);
    const tronco = new THREE.LatheGeometry([[0, 0], [15, 0], [16.5, 6], [14, 18], [12.5, 26], [15, 38], [17.5, 50], [17, 56], [12, 61], [5.5, 64], [0, 64]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    add(tronco, 0, 88, 0, 0, 0, pm2, 1, .62);
    const braco = s => { const g = new THREE.Group(); g.position.set(17.5 * s, 145, 0); g.rotation.z = .07 * s; pg.add(g); const u = (geo, y) => { const m = new THREE.Mesh(geo, pm2); m.position.y = y; m.castShadow = true; g.add(m); }; u(new THREE.SphereGeometry(5.4, 20, 14), 0); u(new THREE.CylinderGeometry(4.6, 3.6, 30, 18), -16); u(new THREE.SphereGeometry(3.6, 16, 12), -31); u(new THREE.CylinderGeometry(3.5, 2.6, 26, 18), -44); const mao = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 12), pm2); mao.scale.set(.75, 1.5, .5); mao.position.y = -61; g.add(mao); };
    braco(1); braco(-1);
    add(new THREE.CylinderGeometry(4.6, 5.4, 9, 18), 0, 154, 0);
    const cab = add(new THREE.SphereGeometry(10.5, 32, 24), 0, 165, .5); cab.scale.set(.82, 1.08, .95);
  }
  function parMatCasa(p) {
    if (p === 'tijolo') return (w, h) => sup(TEX.tijolo, TEX.nTijolo, w, h, 120, { roughness: .95 });
    if (p === 'concreto') return (w, h) => sup(TEX.concreto, TEX.nConcreto, w, h, 160, { roughness: .88 });
    const col = p === 'grafite' ? 0x45464a : 0xd8cfc1;
    return (w, h) => sup(TEX.reboco, TEX.nReboco, w, h, 90, { color: col, roughness: .93 }, .5);
  }

  const fmtN = n => (Math.round(n * 10) / 10).toString().replace('.', ',');

  function voarPara(pos, alvo, vel) { const lim = [controls.minDistance, controls.maxDistance, controls.minAzimuthAngle, controls.maxAzimuthAngle]; controls.minDistance = 0; controls.maxDistance = Infinity; controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; voo = { de: camera.position.clone(), ate: pos, alvoDe: controls.target.clone(), alvoAte: alvo, t: 0, vel }; setTimeout(() => { [controls.minDistance, controls.maxDistance, controls.minAzimuthAngle, controls.maxAzimuthAngle] = lim; }, 900); }
  function enquadra(foco, p, voar, az0, po0) {
    const b = new THREE.Box3().setFromObject(foco), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); c.y += s.y * .07;
    const asp = camera.aspect, f = THREE.MathUtils.degToRad(camera.fov / 2);
    const dist = Math.max((s.y / 2 + 25) / Math.tan(f), (s.x / 2 + 40) / (Math.tan(f) * asp)) * 1.12 + s.z / 2;
    const az = az0 ?? (p === 'box' ? .32 : .42), po = po0 ?? (p === 'guarda' ? 1.28 : 1.42);
    const alvo = new THREE.Vector3(c.x + dist * Math.sin(po) * Math.sin(az), c.y + dist * Math.cos(po), c.z + dist * Math.sin(po) * Math.cos(az));
    controls.minDistance = dist * .25; controls.maxDistance = dist * 1.9;
    camera.near = THREE.MathUtils.clamp(dist * .02, 8, 40); camera.far = 32000; camera.updateProjectionMatrix();
    limAlvo = new THREE.Box3(new THREE.Vector3(c.x - s.x * .7 - 100, 15, c.z - s.z * .7 - 150), new THREE.Vector3(c.x + s.x * .7 + 100, c.y + s.y * .6 + 80, c.z + s.z * .7 + 150));
    if (voar) {
      const prim = !jaVoou; jaVoou = true;
      const de = prim ? c.clone().add(new THREE.Vector3(-dist * 1.25, dist * .55, dist * .9)) : c.clone().add(alvo.clone().sub(c).multiplyScalar(1.55)); if (!prim) de.x -= dist * .35;
      voo = { de, ate: alvo, alvo: c.clone(), t: 0, vel: prim ? .0075 : .028, prim }; camera.position.copy(de); controls.target.copy(c);
    } else { voo = null; controls.target.copy(c); camera.position.copy(alvo); }
    controls.update();
  }

  /* ---------- casa inteira ---------- */
  function paredeVaos(pai, x0, x1, y0, y1, z, d, vaos, matF) {
    const xs = [...new Set([x0, x1, ...vaos.flatMap(v => [v[0], v[0] + v[2]])])].filter(x => x >= x0 && x <= x1).sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1]; if (b - a < .1) continue;
      const cob = vaos.filter(v => v[0] <= a + .01 && v[0] + v[2] >= b - .01).sort((p, q) => p[1] - q[1]);
      let y = y0; const faz = (ya, yb) => { if (yb - ya < .1) return; const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, yb - ya, d), matF(b - a, yb - ya)); m.position.set((a + b) / 2, (ya + yb) / 2, z + d / 2); m.castShadow = m.receiveShadow = true; pai.add(m); };
      cob.forEach(v => { faz(y, Math.max(y, v[1])); y = Math.max(y, v[1] + v[3]); }); faz(y, y1);
    }
  }

  function montarCasa(casa, P, extras, aoEscolher) {
    tex(); novaCena(); modo = 'casa'; ambienteLuz('ext', !!extras.noite, extras.hora);
    const g = casa.portao, d = casa.porta, j = casa.janela, gc = casa.guarda, fa = casa.fachada;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const peitJ = ['maxim', 'basc'].includes(j.m) ? 160 : 100;
    const F = Math.max(290, g.h + 45, d.h + 45, peitJ + j.h + 40), F2 = 300, LJ = 15;
    const M = 90, gap = 90;
    const xG = M, xD = xG + g.w + gap * 1.4, xJ = xD + d.w + gap, Wt = xJ + j.w + M + 60;
    const prof = 900, faW = cl(fa.w, 150, Wt - 260), faH = cl(fa.h, 200, F2 - 40), xF = 60;
    const gcW = cl(gc.w, 120, Wt - 40), sacada = 150;
    const pm = parMatCasa(extras.parede);
    const casaG = new THREE.Group(); root.add(casaG);
    rotaCasa = { xc: xD + d.w / 2, xp: xD + d.w * .78, xG: xG + g.w / 2, xJ: xJ + j.w / 2, Wt, F };
    // paredes da frente
    const fol = ([x, y, w, h]) => [x - .4, y ? y - .4 : 0, w + .8, h + (y ? .8 : .4)];
    paredeVaos(casaG, 0, Wt, 0, F, -T, T, [[xG, 0, g.w, g.h], [xD, 0, d.w, d.h], [xJ, peitJ, j.w, j.h]].map(fol), pm);
    const xB = Wt - 150, banh = [xB, F + LJ + 150, 70, 60];
    paredeVaos(casaG, 0, Wt, F + LJ, F + LJ + F2, -T, T, [[xF, F + LJ, faW, faH], banh].map(fol), pm);
    const lado = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(T, F + LJ + F2, prof), pm(prof, F + F2)); m.position.set(x, (F + LJ + F2) / 2, -T - prof / 2); m.castShadow = m.receiveShadow = true; casaG.add(m); };
    lado(-T / 2); lado(Wt + T / 2);
    // lajes, sacada e platibanda
    const conc = std({ color: 0xeeeae3, roughness: .85, normalMap: TEX.nReboco, normalScale: new THREE.Vector2(.3, .3) });
    const bloco = (w, h, dd, x, y, z, mat = conc, pai = casaG) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat); m.position.set(x + w / 2, y + h / 2, z + dd / 2); m.castShadow = m.receiveShadow = true; pai.add(m); return m; };
    bloco(Wt + 32, LJ, prof + sacada, -16, F, -prof - T);
    bloco(Wt + 40, 22, prof + 40, -20, F + LJ + F2, -prof - T - 20);
    const cimento = sup(TEX.concreto, TEX.nConcreto, 400, 100, 160, { color: 0x8e8981, roughness: .8 }, .6);
    bloco(Wt + 44, 90, 28, -22, F + LJ + F2 + 12, 2, cimento);
    bloco(Wt + 34, 33, 26, -17, F - 19, .5, cimento);
    // revestimento de pedra (filete) entre portão e porta, e ripado de madeira no andar de cima
    { const pw = xD - (xG + g.w) - 24, px = xG + g.w + 12; if (pw > 20) bloco(pw, F - 20, 3, px, 0, 0, sup(TEX.pedra, TEX.nPedra, pw, F - 20, 110, { roughness: .9 }, 1.2)); }
    { const x0 = xF + faW + 30, x1 = xB - 30; if (x1 - x0 > 60) { const n = Math.floor((x1 - x0) / 9), madM = phys({ map: TEX.freijo, normalMap: TEX.nMadeira, roughness: .55, clearcoat: .3 }); bloco(x1 - x0, F2 - 10, 2, x0, F + LJ + 5, 0, std({ color: 0x1b1917, roughness: .9 })); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new RoundedBoxGeometry(6, F2 - 10, 4, 2, .8), madM); m.position.set(x0 + 4.5 + i * 9, F + LJ + 5 + (F2 - 10) / 2, 4); m.castShadow = m.receiveShadow = true; casaG.add(m); } } }
    // número da casa
    { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g2 = c.getContext('2d'); g2.fillStyle = '#1c1b1a'; g2.font = '600 78px Inter, system-ui, sans-serif'; g2.textAlign = 'center'; g2.fillText('125', 128, 76); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(36, 13.5), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .4, metalness: .3 })); m.position.set(xD + d.w + 45, 175, 1.2); root.add(m); }
    // marquise sobre a porta de entrada
    bloco(d.w + 80, 12, 100, xD - 40, d.h + 25, .5, std({ color: 0x2c2a28, roughness: .7 }));
    // interior iluminado
    const intM = sup(TEX.reboco, TEX.nReboco, Wt, F, 120, { color: 0xc9b69c, roughness: .92, side: THREE.BackSide }, .4), semFrente = new THREE.MeshBasicMaterial({ visible: false });
    const PI = 540; const inter = (y, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Wt - 2, h, PI), [intM, intM, intM, intM, semFrente, intM]); m.position.set(Wt / 2, y + h / 2, -T - PI / 2 - 2); m.receiveShadow = true; root.add(m);
      const pis = new THREE.Mesh(new THREE.PlaneGeometry(Wt - 4, PI - 4), sup(TEX.piso, TEX.nPiso, Wt, prof, 110, { roughness: .3, color: 0xd9cfc0 })); pis.rotation.x = -Math.PI / 2; pis.position.set(Wt / 2, y + 1.2, -T - PI / 2 - 2); pis.receiveShadow = true; root.add(pis);
      luzQuente(root, Wt * .3, y + h - 45, -T - 300, 2.2e5); luzQuente(root, Wt * .72, y + h - 45, -T - 300, 2.2e5); const pnM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0dc, emissiveIntensity: noite ? 3 : 1.4 }); for (let px = 80; px < Wt - 60; px += 170) for (let pz = 90; pz < PI - 40; pz += 160) { const pn = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60), pnM); pn.position.set(px, y + h - 1.5, -T - pz); root.add(pn); } };
    inter(0, F - 1); inter(F + LJ + 1, F2 - 2);
    moveis(root, xF + faW / 2, -T - PI + 6, Math.min(faW, 420), F + LJ + 1.5);
    moveis(root, xJ + j.w / 2 - 40, -T - PI + 6, Math.max(260, j.w + 120), .6);
    { // parede lateral da sala: painel ripado de madeira, aparador e quadro
      const xw = Wt - 3, z0 = -T - 120, z1 = -T - PI + 40, madR = phys({ map: TEX.freijo, normalMap: TEX.nMadeira, roughness: .5, clearcoat: .3 });
      for (let z = z1; z < z0; z += 9) { const r = new THREE.Mesh(new THREE.BoxGeometry(3, F - 6, 5), madR); r.position.set(xw - 1.5, (F - 6) / 2 + 1, z); r.castShadow = true; root.add(r); }
      const ap = new THREE.Mesh(new THREE.BoxGeometry(42, 55, 200), std({ color: 0x1d1b19, roughness: .5 })); ap.position.set(xw - 26, 28, (z0 + z1) / 2); ap.castShadow = ap.receiveShadow = true; root.add(ap);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(44, 3, 202), phys({ color: 0xece8e1, roughness: .15, clearcoat: .8 })); tp.position.set(xw - 26, 57, (z0 + z1) / 2); root.add(tp);
      planta(root, xw - 26, 58, (z0 + z1) / 2 - 70, .7);
    }
    // chão: grama, calçada, rua e entrada de carro
    const plano = (w, dd, x, z, mat, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), mat); m.rotation.x = -Math.PI / 2; m.position.set(x + w / 2, y, z + dd / 2); m.receiveShadow = true; root.add(m); return m; };
    plano(Wt + 50000, 50000, -25000, -25000, sup(TEX.grama, TEX.nGrama, Wt + 60000, 60000, 140, { roughness: 1 }, 1), -.5);
    plano(Wt + 6000, 700, -3000, 700, sup(null, TEX.nConcreto, Wt + 6000, 700, 60, { color: 0x3a3a3c, roughness: .92 }, 1.2), 1.5);
    for (let x = -3000; x < Wt + 3000; x += 600) plano(300, 12, x, 1046, std({ color: 0xe8e4d8, roughness: .8 }), 3);
    plano(Wt + 6000, 120, -3000, 580, sup(TEX.piso, TEX.nPiso, Wt + 6000, 120, 60, { roughness: .8, color: 0xd6cfc4 }, 1), 3);
    bloco(Wt + 6000, 14, 14, -3000, -12, 694, sup(TEX.concreto, TEX.nConcreto, 6000, 14, 100, { color: 0xcac4ba, roughness: .9 }), root);
    plano(g.w + 40, 578, xG - 20, 0, sup(TEX.concreto, TEX.nConcreto, g.w + 40, 580, 130, { roughness: .85, color: 0xd5d0c8 }), 2.5);
    plano(110, 578, xD + d.w / 2 - 55, 0, sup(TEX.piso, TEX.nPiso, 110, 580, 55, { roughness: .6, color: 0xe9e2d6 }, 1), 2.5);
    if (g.w >= 240) carro(root, xG + g.w / 2, 330, Math.PI);
    vizinhos(root, Wt / 2, Math.max(1700, 2.7 * Math.max(Wt, F + F2) + 500));
    // muro da frente com vidro entre pilares, do lado do jardim
    { const x0 = xD + d.w / 2 + 80, x1 = Wt + 150, z = 565, pilM = sup(TEX.reboco, TEX.nReboco, 30, 160, 60, { color: 0xd8cfc1, roughness: .9 }, .4), vg = phys({ color: 0xffffff, transmission: alta ? 1 : 0, transparent: !alta, opacity: alta ? 1 : .25, roughness: .02, thickness: 1, ior: 1.5, envMapIntensity: 1 });
      bloco(x1 - x0, 40, 20, x0, 0, z, cimento, root); const n = Math.max(1, Math.round((x1 - x0) / 190)), passo = (x1 - x0) / n;
      for (let i = 0; i <= n; i++) bloco(30, 165, 30, Math.min(x1 - 30, x0 + i * passo - (i ? 15 : 0)), 0, z - 5, pilM, root);
      for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(passo - 34, 120, 1), vg); m.position.set(x0 + i * passo + passo / 2, 40 + 60, z + 10); root.add(m); vidros.push(vg); } }
    // muros laterais do lote
    const pmM = parMatCasa(extras.parede);
    bloco(15, 180, 580 + T, -150, 0, -T, pmM(580, 180), root); bloco(15, 180, 580 + T, Wt + 135, 0, -T, pmM(580, 180), root);
    // vegetação
    [[xJ + 25, 45], [xJ + j.w * .55, 55], [xJ + j.w + 35, 42], [Wt - 30, 60]].forEach(([x, r]) => arbusto(root, x, 55, r));
    arvore(root, -420, 260, 1.05); arvore(root, Wt + 420, 120, 1.2); arvore(root, -700, -900, 1.4); arvore(root, Wt + 650, -1100, 1.5); arvore(root, Wt * .4, -1900, 1.6);
    // luzes de fachada: arandelas na porta e no portão, fita de LED na marquise
    arandela(root, xD - 26, 205, 0); arandela(root, xD + d.w + 17, 205, 0); arandela(root, xG + g.w + 20, Math.min(g.h + 10, F - 30), 0);
    const led = new THREE.Mesh(new THREE.BoxGeometry(d.w + 70, .6, 2), new THREE.MeshStandardMaterial({ color: 0xfff1dc, emissive: 0xffd9a8, emissiveIntensity: noite ? 5 : 0 })); led.position.set(xD + d.w / 2, d.h + 24.6, 85); root.add(led);
    if (noite) { const l = new THREE.SpotLight(0xffd9a8, 3e4, 0, 1.1, .8, 2); l.position.set(xD + d.w / 2, d.h + 22, 60); l.target.position.set(xD + d.w / 2, 0, 40); root.add(l); root.add(l.target); }
    // peças nos seus lugares
    const poe = (cfg, x, y, z = 0, p) => { const gr = new THREE.Group(); gr.position.set(x, y, z); root.add(gr); construir(cfg, P, gr, gr, false); if (p) { gr.userData.peca = p; alvos.push(gr); } return gr; };
    poe(g, xG, 0, 0, 'portao'); poe(d, xD, 0, 0, 'porta'); poe({ ...j, h: j.h }, xJ, 0, 0, 'janela');
    poe({ ...fa, w: faW, h: faH }, xF, F + LJ, 0, 'fachada');
    poe({ ...gc, w: gcW }, (Wt - gcW) / 2, F + LJ, sacada - 12, 'guarda');
    escolher = p => { const gr = alvos.find(a => a.userData.peca === p); let c, sz; if (gr) { const b = new THREE.Box3().setFromObject(gr); c = b.getCenter(new THREE.Vector3()); sz = b.getSize(new THREE.Vector3()); } else { c = p === 'box' ? new THREE.Vector3(banh[0] + 35, banh[1] + 30, 0) : new THREE.Vector3(Wt, F * .5, -prof * .45); sz = new THREE.Vector3(200, 200, 1); }
      const lado = p === 'armario' ? new THREE.Vector3(1, .15, .25).normalize() : new THREE.Vector3(.18, .1, 1).normalize();
      const dist = Math.max(sz.x, sz.y, 160) * 1.6; voarPara(c.clone().add(lado.multiplyScalar(dist)), c, .045); realce(null); setTimeout(() => aoEscolher(p), 520); };
    // janelinha do banheiro (basculante jateada) e da cozinha nos fundos
    const bj = { ...j, p: 'janela', m: 'basc', w: banh[2], h: banh[3], vidro: 'jateado', op: { tela: 'nao' } };
    const gb = new THREE.Group(); gb.position.set(banh[0], banh[1] - 160, 0); root.add(gb); construir(bj, P, gb, gb, false);
    // pinos para entrar em cada ambiente
    const pin = (p, txt, x, y, z) => { const el = document.createElement('button'); el.type = 'button'; el.className = 'pin'; el.dataset.p = p; el.innerHTML = `<b>+</b>${txt}`; el.onclick = () => escolher(p); labels.appendChild(el); dims.push({ el, mid: new THREE.Vector3(x, y, z), pin: 1 }); };
    pin('portao', 'Portão', xG + g.w / 2, g.h / 2, 20); pin('porta', 'Porta', xD + d.w / 2, d.h * .6, 20); pin('janela', 'Janela', xJ + j.w / 2, peitJ + j.h / 2, 20);
    pin('fachada', 'Fachada', xF + faW * .35, F + LJ + faH * .78, 10); pin('guarda', 'Sacada', (Wt + gcW) / 2 - 70, F + LJ + gc.h * .5, sacada);
    pin('box', 'Banheiro', banh[0] + banh[2] / 2, banh[1] + banh[3] + 22, 10); pin('armario', 'Cozinha', Wt + T + 2, F * .55, -prof * .45);
    // pessoa na calçada
    if (extras.pessoa) { const pg = new THREE.Group(); root.add(pg); construirPessoa(pg); pg.position.set(xD + d.w + 60, 0, 120); pg.rotation.y = -.3; }
    const tam = Math.max(Wt, F + F2);
    sol.target.position.set(Wt / 2, F, 0); sol.position.copy(sol.target.position).addScaledVector(solDir, tam * 2.2);
    const sc = sol.shadow.camera; sc.left = -tam * 1.4; sc.right = tam * 1.4; sc.top = tam * 1.4; sc.bottom = -tam * 1.4; sc.near = 10; sc.far = tam * 6; sc.updateProjectionMatrix();
    aberto = !!extras.aberto; aplica(false);
    const fr = new THREE.Group(); fr.add(new THREE.Mesh(new THREE.BoxGeometry(Wt + 20, F + F2 + 100, 120))); fr.children[0].position.set(Wt / 2, (F + F2 + 100) / 2, 20); fr.visible = false; root.add(fr); fr.updateMatrixWorld(true);
    if (ultimoTipo !== 'casa' || extras.refit) { const b = new THREE.Box3().setFromObject(fr.children[0]); enquadraBox(b, ultimoTipo !== 'casa'); }
    if (!noite) reflexo(new THREE.Vector3(Wt / 2, F + 120, 260));
    ultimoTipo = 'casa'; ultimoP = 'casa'; focoAtual = null; sujo = true;
  }
  function enquadraBox(b, voar) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(...b.getSize(new THREE.Vector3()).toArray())); m.position.copy(b.getCenter(new THREE.Vector3())); g.add(m); g.updateMatrixWorld(true); enquadra(g, 'casa', voar, .5, 1.36); }

  function aplica(animado) {
    movers.forEach(m => { m.alvo = aberto ? m.ate : m.de; if (!animado) set(m, m.alvo); });
    anim = animado ? 1 : 0; sujo = true;
  }
  const get = m => { const k = m.prop.split('.'); return m.obj[k[0]][k[1]]; };
  const set = (m, v) => { const k = m.prop.split('.'); m.obj[k[0]][k[1]] = v; };

  function tamanho() { const r = view.getBoundingClientRect(); const w = Math.max(1, r.width), h = Math.max(1, r.height); renderer.setSize(w, h, false); if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); } camera.aspect = w / h; camera.updateProjectionMatrix(); sujo = true; }
  new ResizeObserver(tamanho).observe(view); tamanho();

  const v3 = new THREE.Vector3();
  function rotula() {
    const r = renderer.domElement.getBoundingClientRect();
    dims.forEach(dm => { v3.copy(dm.mid).project(camera); const vis = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05; dm.el.style.display = vis ? '' : 'none'; let px = (v3.x + 1) / 2 * r.width; if (dm.pin) { const m = dm.el.offsetWidth / 2 + 6; px = Math.max(m, Math.min(r.width - m, px)); } dm.el.style.transform = `translate(${px}px,${(1 - v3.y) / 2 * r.height}px) translate(-50%,-50%)`; });
  }
  const gravando = /[?&]gravar/.test(location.search);
  function loop(dtFixo) {
    if (gravando && dtFixo === undefined) return;
    if (!gravando) requestAnimationFrame(() => loop());
    const agora = performance.now(), dt = dtFixo ?? Math.min(.1, (agora - (loop.t || agora)) / 1000); loop.t = agora;
    if (voo) { voo.t = Math.min(1, voo.t + (voo.vel || .028) * 60 * dt); labels.classList.toggle('intro', !!voo.prim && voo.t < .8); const e = voo.t < .5 ? 4 * voo.t ** 3 : 1 - Math.pow(-2 * voo.t + 2, 3) / 2; camera.position.lerpVectors(voo.de, voo.ate, e); if (voo.alvoDe) controls.target.lerpVectors(voo.alvoDe, voo.alvoAte, e); if (voo.t >= 1) voo = null; sujo = true; }
    if (acao) { const off = camera.position.clone().sub(controls.target), d = off.length();
      if (acao === 'esq' || acao === 'dir') off.applyAxisAngle(new THREE.Vector3(0, 1, 0), acao === 'esq' ? .014 : -.014);
      if (acao === 'perto' || acao === 'longe') off.setLength(THREE.MathUtils.clamp(d * (acao === 'perto' ? .985 : 1.015), controls.minDistance, controls.maxDistance));
      if (acao === 'cima' || acao === 'baixo') { const sph = new THREE.Spherical().setFromVector3(off); sph.phi = THREE.MathUtils.clamp(sph.phi + (acao === 'cima' ? -.012 : .012), controls.minPolarAngle, controls.maxPolarAngle); off.setFromSpherical(sph); }
      if (acao === 'sobe' || acao === 'desce') { const dy = (acao === 'sobe' ? 1 : -1) * Math.max(1.5, d * .006); controls.target.y += dy; camera.position.y += dy; }
      camera.position.copy(controls.target).add(off); voo = null; prende(); sujo = true; }
    if (passeio) { const P = passeio; P.t = Math.min(1, P.t + dt / P.dur); const u = P.t * P.t * (3 - 2 * P.t);
      camera.position.copy(P.pos.getPoint(u)); const a = P.ang.getPoint(u); P.olho.set(Math.sin(a.x) * Math.cos(a.y), Math.sin(a.y), Math.cos(a.x) * Math.cos(a.y)).multiplyScalar(100).add(camera.position); camera.lookAt(P.olho); sujo = true; if (P.t >= 1 && !P.acabou) { P.acabou = true; setTimeout(() => passeio === P && passear(false), 1800); } }
    const mudou = passeio ? false : controls.update();
    if (anim) { let fim = true; movers.forEach(m => { const v = get(m), nv = v + (m.alvo - v) * .085; if (Math.abs(m.alvo - nv) > .002 * Math.max(1, Math.abs(m.alvo - m.de))) fim = false; set(m, Math.abs(m.alvo - nv) < 1e-3 ? m.alvo : nv); }); if (fim) { movers.forEach(m => set(m, m.alvo)); anim = 0; } sujo = true; }
    if (mudou || sujo) { if (composer) composer.render(); else renderer.render(scene, camera); rotula(); sujo = false; }
  }
  controls.addEventListener('change', () => { if (!voo) prende(); sujo = true; });
  controls.addEventListener('start', () => { voo = null; labels.classList.remove('intro'); labels.classList.add('arrasta'); });
  controls.addEventListener('end', () => labels.classList.remove('arrasta'));
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const acerta = ev => { if (!alvos.length) return null; const r = renderer.domElement.getBoundingClientRect(); ptr.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(alvos, true)[0]; if (!h) return null; let o = h.object; while (o && !o.userData.peca) o = o.parent; return o; };
  function realce(gr) { if (realcado === gr) return; const pinta = (g, on) => g && g.traverse(m => { if (m.isMesh && m.material && 'emissive' in m.material) { if (on) { m.userData.em = m.material.emissive.getHex(); m.userData.ei = m.material.emissiveIntensity; m.material.emissive.set(0xc9a96e); m.material.emissiveIntensity = .28; } else if (m.userData.em !== undefined) { m.material.emissive.setHex(m.userData.em); m.material.emissiveIntensity = m.userData.ei; } } });
    pinta(realcado, false); pinta(gr, true); realcado = gr; renderer.domElement.style.cursor = gr ? 'pointer' : ''; labels.querySelectorAll('.pin').forEach(el => el.classList.toggle('on', !!gr && el.dataset.p === gr.userData.peca)); sujo = true; }
  let quadroH = 0, baixo = null;
  renderer.domElement.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse' || ev.buttons) return; cancelAnimationFrame(quadroH); quadroH = requestAnimationFrame(() => realce(acerta(ev))); });
  renderer.domElement.addEventListener('pointerleave', () => realce(null));
  renderer.domElement.addEventListener('pointerdown', ev => { if (passeio) { passear(false); return; } baixo = { x: ev.clientX, y: ev.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', ev => { if (!baixo) return; const ok = Math.hypot(ev.clientX - baixo.x, ev.clientY - baixo.y) < 8 && performance.now() - baixo.t < 450; baixo = null; if (!ok) return; const g = acerta(ev); if (g) { realce(g); escolher(g.userData.peca); } });
  const veu = document.createElement('div'); veu.className = 'veu'; view.appendChild(veu);
  let fila = 0;
  const trocar = (fn, fade) => { const id = ++fila; if (!fade) return fn(); veu.classList.add('on'); setTimeout(() => { if (id !== fila) return; fn(); requestAnimationFrame(() => veu.classList.remove('on')); }, 230); };
  loop();
  if (gravando) window.__grav = { quadro: (dt = 1 / 24) => { sujo = true; loop(dt); }, camera, controls, canvas: renderer.domElement, THREE, copiaAR, passear };



  /* ---------- passeio: entrar na casa pela porta, na altura dos olhos ---------- */
  let aoFimPasseio = null;
  function passear(on, aoFim) {
    if (on) {
      if (!rotaCasa || modo !== 'casa') return false;
      const { xc, xp, xG, xJ, Wt } = rotaCasa, y = 162, V = (x, yy, z) => new THREE.Vector3(x, yy, z);
      const PIi = Math.PI, xs = Math.min(Wt - 120, xc + 90);
      const pos = new THREE.CatmullRomCurve3([V(xc, y + 35, 1250), V(xc, y + 8, 700), V((xc + xp) / 2, y, 260), V(xp, y, 40), V(xp, y, -110), V(xp + 30, y, -240), V(xs, y, -300), V(xs, y, -330), V(xs - 10, y, -345)]);
      const ang = new THREE.CatmullRomCurve3([V(PIi, -.06, 0), V(PIi, -.03, 0), V(PIi, -.01, 0), V(PIi, -.02, 0), V(PIi - .15, -.04, 0), V(PIi - .65, -.08, 0), V(PIi / 2, -.05, 0), V(.45, -.03, 0), V(.12, -.02, 0)]);
      passeio = { pos, ang, t: 0, dur: 26, olho: new THREE.Vector3(), salvo: { p: camera.position.clone(), a: controls.target.clone(), fov: camera.fov, near: camera.near } };
      aoFimPasseio = aoFim || null; voo = null; acao = null; controls.enabled = false; labels.classList.add('intro');
      camera.fov = 52; camera.near = 4; camera.updateProjectionMatrix(); aberto = true; aplica(true); sujo = true; return true;
    }
    if (!passeio) return false;
    const s = passeio.salvo; passeio = null; controls.enabled = true; labels.classList.remove('intro');
    camera.fov = s.fov; camera.near = s.near; camera.updateProjectionMatrix(); camera.position.copy(s.p); controls.target.copy(s.a); controls.update();
    aberto = false; aplica(true); sujo = true; const f = aoFimPasseio; aoFimPasseio = null; if (f) f(); return true;
  }
  /* ---------- realidade aumentada: a peça montada em tamanho real ---------- */
  function copiaAR() {
    if (!focoAtual) return null;
    const src = focoAtual[0], peca = new THREE.Group();
    src.children.forEach(o => { if (!o.userData.naoAR && !o.isLineSegments && !o.isLine) peca.add(o.clone(true)); });
    const vidroAR = new THREE.MeshStandardMaterial({ color: 0xcfe3e0, roughness: .05, metalness: 0, transparent: true, opacity: .3 });
    peca.traverse(o => {
      if (o.isLine || o.isLineSegments || o.isSprite || o.isLight) { o.visible = false; return; }
      if (!o.isMesh) return;
      const m = o.material; if (Array.isArray(m)) { o.material = m[0]; }
      const mm = o.material;
      if (mm.transmission > 0 || (mm.transparent && mm.opacity < .9)) { const v = vidroAR.clone(); if (mm.color && mm.transmission === 0) v.color.copy(mm.color); if (mm.roughness > .2) { v.roughness = .5; v.opacity = .7; v.color.set(0xf2f2f2); } o.material = v; }
      else if (!mm.isMeshStandardMaterial) o.material = new THREE.MeshStandardMaterial({ color: mm.color ? mm.color.clone() : 0x888888, roughness: .6 });
      o.castShadow = o.receiveShadow = false;
    });
    peca.children = peca.children.filter(o => { let vis = false; o.traverse(k => { if (k.isMesh && k.visible) vis = true; }); return vis; });
    const caixa = new THREE.Box3().setFromObject(peca), c = caixa.getCenter(new THREE.Vector3());
    peca.position.set(-c.x, focoAtual[1] === 'janela' ? 0 : -caixa.min.y, -c.z);
    const g = new THREE.Group(); g.add(peca); g.scale.setScalar(.01); g.updateMatrixWorld(true);
    return g;
  }
  async function arIOS() {
    const g = copiaAR(); if (!g) return false;
    const { USDZExporter } = await import('./vendor/jsm/exporters/USDZExporter.js');
    const dados = await new USDZExporter().parse(g, { quickLookCompatible: true, maxTextureSize: 1024 });
    const url = URL.createObjectURL(new Blob([dados], { type: 'model/vnd.usdz+zip' }));
    const a = document.createElement('a'); a.rel = 'ar'; a.href = url + '#allowsContentScaling=0'; a.appendChild(document.createElement('img'));
    document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000);
    return dados.byteLength;
  }
  async function arXR(overlay, aviso) {
    const g = copiaAR(); if (!g) return false;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight); r.xr.enabled = true;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    const cena = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); cena.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
    cena.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(1, 3, 2); cena.add(dl);
    const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .01, 50);
    const mira = new THREE.Mesh(new THREE.RingGeometry(.12, .15, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe3cc95 }));
    mira.matrixAutoUpdate = false; mira.visible = false; cena.add(mira);
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .25 }));
    let posto = false, fonte = null;
    const sessao = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: overlay } });
    r.xr.setReferenceSpaceType('local'); await r.xr.setSession(sessao);
    const ref = await sessao.requestReferenceSpace('viewer'); fonte = await sessao.requestHitTestSource({ space: ref });
    sessao.addEventListener('select', () => {
      if (!mira.visible) return;
      const p = new THREE.Vector3().setFromMatrixPosition(mira.matrix), cp = new THREE.Vector3().setFromMatrixPosition(r.xr.getCamera().matrixWorld);
      g.position.copy(p); g.rotation.y = Math.atan2(cp.x - p.x, cp.z - p.z); if (!posto) { cena.add(g); posto = true; } aviso('Toque em outro lugar para mudar de posição');
    });
    sessao.addEventListener('end', () => { r.setAnimationLoop(null); r.dispose(); pm.dispose(); overlay.hidden = true; });
    overlay.hidden = false; aviso('Aponte o celular para o chão e mova devagar');
    r.setAnimationLoop((t, frame) => {
      if (frame && fonte) { const hs = frame.getHitTestResults(fonte); if (hs.length) { const pose = hs[0].getPose(r.xr.getReferenceSpace()); mira.visible = true; mira.matrix.fromArray(pose.transform.matrix); if (!posto) aviso('Toque na tela para colocar a peça'); } else mira.visible = false; }
      r.render(cena, cam);
    });
    return sessao;
  }
  return {
    montar(st, P, ex) { const novo = st.p !== ultimoP && ultimoP !== ''; trocar(() => montar(st, P, ex), novo); },
    casa(c, P, ex, cb) { trocar(() => montarCasa(c, P, ex, cb), ultimoP !== 'casa' && ultimoP !== ''); },
    mover(a) { acao = a; },
    abrir(v) { aberto = v; aplica(true); },
    temMovimento: () => movers.length > 0,
    foto(logo) {
      if (composer) composer.render(); else renderer.render(scene, camera);
      const src = renderer.domElement, W = src.width, H = src.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
      const k = Math.max(1, W / 900), pad = 16 * k, bh = 64 * k; g.fillStyle = 'rgba(13,12,11,.78)'; const bw = Math.min(W - 2 * pad, 560 * k);
      g.beginPath(); g.roundRect(pad, H - bh - pad, bw, bh, 12 * k); g.fill();
      let x = pad + 14 * k; if (logo && logo.complete && logo.naturalWidth) { const lh = bh - 18 * k, lw = lh * logo.naturalWidth / logo.naturalHeight; g.drawImage(logo, x, H - bh - pad + 9 * k, lw, lh); x += lw + 14 * k; }
      g.fillStyle = '#e3cc95'; g.font = `600 ${15 * k}px Inter, system-ui, sans-serif`; g.fillText('Minha simulação', x, H - pad - bh + 28 * k); g.fillStyle = '#d8d0c2'; g.font = `${12.5 * k}px Inter, system-ui, sans-serif`; g.fillText('esquadriasmineirense.com.br/simulador', x, H - pad - bh + 48 * k);
      return c;
    },
    temAR() { return !!focoAtual; },
    passear, emPasseio() { return !!passeio; },
    arIOS, arXR, copiaAR,
    centralizar() { if (focoAtual) enquadra(focoAtual[0], focoAtual[1], false); sujo = true; },
  };
}

function puxador(st, lw, lh, folha, caixa, tubo, inox, preto) {
  const p = st.op.puxador, x = lw - 12;
  if (p === 'emb') { caixa(4, 36, 1, preto, x - 2, 88, 2.1, folha, false); caixa(4, 36, 1, preto, x - 2, 88, -3.1, folha, false); return; }
  if (p === 'mac') { [3, -3].forEach(s => { caixa(3, 9, 1.5, inox, x, 98, s > 0 ? 2.5 : -4, folha); const m = caixa(14, 2.4, 2.4, inox, x - 11, 101, s > 0 ? 3.4 : -5.8, folha); }); return; }
  const L = { t40: 40, t60: 60, t100: 100, t150: 150 }[p] || 100, y = 105 - L / 2;
  [1, -1].forEach(s => { const z = s > 0 ? 7.5 : -7.5; tubo(1.7, L, inox, x, y, z, folha); [y + 5, y + L - 5].forEach(yy => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, 5, 12), inox); m.rotation.x = Math.PI / 2; m.position.set(x, yy, s * 5); folha.add(m); }); });
}

// Cena 3D do simulador (three.js). Tudo em centímetros: 1 unidade = 1 cm.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const T = 15; // espessura da parede

/* ---------- texturas feitas no navegador ---------- */
const tela = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
const ruido = (g, w, h, a) => { const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * a; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); };
const madeira = (base, claro, escuro) => tela(256, 1024, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = Math.random() * w, lw = .6 + Math.random() * 2.4; g.strokeStyle = Math.random() < .5 ? claro : escuro; g.globalAlpha = .25 + Math.random() * .45; g.lineWidth = lw; g.beginPath(); g.moveTo(x, 0); let xx = x; for (let y = 0; y <= h; y += 32) { xx += (Math.random() - .5) * 3; g.lineTo(xx, y); } g.stroke(); }
  g.globalAlpha = 1; ruido(g, w, h, 14);
});
const TEX = {};
const tex = () => {
  if (TEX.ok) return TEX; TEX.ok = 1;
  TEX.freijo = madeira('#a7744a', '#c99863', '#7a5130');
  TEX.imbuia = madeira('#5b3820', '#8a5a36', '#2e1a0d');
  TEX.reboco = tela(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); ruido(g, w, h, 22); });
  TEX.concreto = tela(512, 512, (g, w, h) => { g.fillStyle = '#9c9a95'; g.fillRect(0, 0, w, h); ruido(g, w, h, 30); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(60,60,60,.35)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3, 0, 7); g.fill(); } });
  TEX.tijolo = tela(512, 512, (g, w, h) => { g.fillStyle = '#d9c7b2'; g.fillRect(0, 0, w, h); const bh = h / 8, bw = w / 2; for (let r = 0; r < 8; r++) for (let c = -1; c < 3; c++) { const x = c * bw + (r % 2) * bw / 2; g.fillStyle = `hsl(${14 + Math.random() * 8},${42 + Math.random() * 12}%,${36 + Math.random() * 10}%)`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6); } ruido(g, w, h, 18); });
  TEX.azulejo = tela(512, 512, (g, w, h) => { g.fillStyle = '#cfc9be'; g.fillRect(0, 0, w, h); const s = w / 4; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const v = 228 + Math.random() * 10; g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4); } });
  TEX.piso = tela(512, 512, (g, w, h) => { g.fillStyle = '#6f675d'; g.fillRect(0, 0, w, h); const s = w / 2; for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const v = 150 + Math.random() * 18; g.fillStyle = `rgb(${v},${v - 8},${v - 18})`; g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4); } ruido(g, w, h, 16); });
  TEX.ceu = tela(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f97c6'); gr.addColorStop(.75, '#cfe2ee'); gr.addColorStop(1, '#e9eef0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.tela = tela(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(20,20,20,.9)'; g.lineWidth = 1; for (let i = 0; i <= w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  return TEX;
};
const rep = (t, w, h, s) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(w / s, h / s); return c; };

/* ---------- materiais ---------- */
const COR = {
  preto: [0x26262a, .25, .62], branco: [0xecebe6, .08, .5], grafite: [0x4b4e53, .45, .45], bronze: [0x4f3d30, .55, .42],
  champagne: [0xc6b18b, .75, .32], natural: [0xb4b8bb, .8, .38], inoxp: [0xe8ebee, 1, .1], inoxe: [0xc9cdd0, 1, .32],
};
const VID = {
  incolor: { c: 0xcfe9ef, o: .22 }, fume: { c: 0x2e2e2e, o: .72 }, verde: { c: 0x86c7a3, o: .42 }, bronzev: { c: 0x8a6a4b, o: .58 },
  jateado: { c: 0xf2f5f5, o: .86, r: .75 }, espelhado: { m: 1, c: 0xc6d1da }, refletivo: { m: 1, c: 0x5f8fb8 },
};

export function criar3D(view) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  if (!renderer.getContext()) return null;
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'gl';
  view.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1816);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 5, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
  controls.minPolarAngle = .55; controls.maxPolarAngle = 1.62;
  controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = 1.15;
  controls.rotateSpeed = .7; controls.zoomSpeed = .8;

  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x3a3128, .55); scene.add(hemi);
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.1); sol.castShadow = true;
  sol.shadow.mapSize.set(pr > 1.5 ? 1024 : 2048, pr > 1.5 ? 1024 : 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .6;
  scene.add(sol); scene.add(sol.target);

  const labels = document.createElement('div'); labels.className = 'lbls'; view.appendChild(labels);

  let root = null, movers = [], dims = [], pins = [], aberto = false, anim = 0, sujo = true, ultimoTipo = '', ultimoP = '', modo = '', focoAtual = null, voo = null;
  const novaCena = () => { if (root) { scene.remove(root); limpa(root); } root = new THREE.Group(); scene.add(root); movers = []; dims = []; pins = []; labels.innerHTML = ''; };

  const limpa = o => { o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach(x => { if (x.map && x.map !== TEX.freijo && x.map !== TEX.imbuia) x.map.dispose(); x.dispose(); }); }); };

  /* ---------- montagem ---------- */
  function construir(st, P, root, foco, env) {
    const c = st.cor, cc = COR[c];
    const metal = c === 'freijo' || c === 'imbuia'
      ? new THREE.MeshStandardMaterial({ map: TEX[c], roughness: .62, metalness: 0 })
      : new THREE.MeshStandardMaterial({ color: cc[0], metalness: cc[1], roughness: cc[2] });
    const escuro = metal.clone(); escuro.color = (metal.color || new THREE.Color(1, 1, 1)).clone().multiplyScalar(.55);
    const fundoRipa = new THREE.MeshStandardMaterial({ color: 0x0c0b0a, roughness: .9 });
    const inox = new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 1, roughness: .14 });
    const preto = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .5, metalness: .2 });
    const v = VID[st.vidro] || VID.incolor;
    const vidroM = v.m
      ? new THREE.MeshStandardMaterial({ color: v.c, metalness: 1, roughness: .04, envMapIntensity: 1.4 })
      : new THREE.MeshPhysicalMaterial({ color: v.c, metalness: 0, roughness: v.r || .03, transparent: true, opacity: v.o, envMapIntensity: 1.1, clearcoat: .6, clearcoatRoughness: .05, side: THREE.DoubleSide, depthWrite: false });

    const caixa = (w, h, d, mat, x, y, z, pai = foco, sombra = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, .05), Math.max(h, .05), Math.max(d, .05)), mat);
      m.position.set(x + w / 2, y + h / 2, z + d / 2); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m;
    };
    const vidro = (w, h, x, y, z, pai = foco, e = 1) => { const m = caixa(w, h, e, vidroM, x, y, z - e / 2, pai, false); m.renderOrder = 2; return m; };
    const tubo = (r, len, mat, x, y, z, pai = foco, horiz = false) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat); m.castShadow = true;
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
      if (p === 'tijolo') return w => new THREE.MeshStandardMaterial({ map: rep(TEX.tijolo, w[0], w[1], 120), roughness: .95 });
      if (p === 'concreto') return w => new THREE.MeshStandardMaterial({ map: rep(TEX.concreto, w[0], w[1], 160), roughness: .9 });
      const col = p === 'grafite' ? 0x45464a : 0xcfc6b6;
      return w => new THREE.MeshStandardMaterial({ color: col, map: rep(TEX.reboco, w[0], w[1], 90), roughness: .92 });
    };
    const pm = parMat();
    const muro = (x, y, w, h, z = -T, d = T) => { if (!env || w <= .1 || h <= .1) return; const m = caixa(w, h, d, pm([w, h]), x, y, z, root); return m; };
    const paredeComVao = (X0, X1, alt, ox, oy, ow, oh) => { muro(X0, 0, ox - X0, alt); muro(ox + ow, 0, X1 - ox - ow, alt); muro(ox, oy + oh, ow, alt - oy - oh); muro(ox, 0, ow, oy); };
    const ambiente = (ox, oy, ow, oh, tipo) => {
      if (!env) return;
      const prof = tipo === 'garagem' ? 600 : 420, w = ow + 300, h = Math.max(oh + oy + 60, 300);
      const cor = tipo === 'garagem' ? 0x3b352f : tipo === 'predio' ? 0x6b5a47 : 0x8a7258;
      const sala = new THREE.Mesh(new THREE.BoxGeometry(w, h, prof), new THREE.MeshStandardMaterial({ color: cor, roughness: .9, side: THREE.BackSide }));
      sala.position.set(ox + ow / 2, h / 2 - .5, -T - prof / 2 - .5); sala.receiveShadow = true; root.add(sala);
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(w, prof), new THREE.MeshStandardMaterial({ map: rep(TEX.piso, w, prof, 120), roughness: .5 }));
      piso.rotation.x = -Math.PI / 2; piso.position.set(ox + ow / 2, .2, -T - prof / 2); piso.receiveShadow = true; root.add(piso);
      const luz = new THREE.PointLight(0xffc98a, tipo === 'garagem' ? 2.2e4 : 4.5e4, 0, 2); luz.position.set(ox + ow / 2, Math.min(h - 30, 260), -T - prof * .45); root.add(luz);
      if (tipo === 'predio') for (let y = 300; y < oy + oh; y += 300) caixa(w, 14, prof, new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: .9 }), ox - 150, y - 7, -T - prof, root, false);
    };
    const chao = (x0, x1, z0, z1, mat) => { if (!env) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); };
    const calcada = (x0, x1) => env && chao(x0, x1, -T, 900, new THREE.MeshStandardMaterial({ map: rep(TEX.concreto, x1 - x0, 900 + T, 110), roughness: .85, color: 0xe2ddd5 }));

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
        if (st.op.fech === 'digital') { caixa(6, 16, 1.6, preto, lw - 12, 98, 2.5, folha); const tl = caixa(4, 4, .3, new THREE.MeshStandardMaterial({ color: 0x3b7bd6, emissive: 0x3b7bd6, emissiveIntensity: 1.5 }), lw - 11, 108, 4.1, folha, false); }
        if (st.m === 'abrir') [0.15, 0.5, 0.85].forEach(f => tubo(.8, 10, inox, 0, lh * f - 5, 2.6, folha));
        mover(g, 'rotation.y', 1.35);
      }
    }

    /* ===== janela ===== */
    if (st.p === 'janela') {
      paredeComVao(X0, X1, Math.max(280, peit + H + 60), 0, peit, W, H); ambiente(0, peit, W, H, 'interior'); calcada(X0, X1);
      caixa(W + 16, 3, 22, new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: .4 }), -8, peit - 3, -T - 1);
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
      if (st.op.auto === 'sim' && st.m !== 'social') { const mot = st.m === 'correr' ? [W + 6, 0, 2] : [W - 40, H - 22, -T - 30]; caixa(28, 22, 18, preto, mot[0], mot[1], mot[2], root); caixa(3, 3, .5, new THREE.MeshStandardMaterial({ color: 0xe8922e, emissive: 0xe8922e, emissiveIntensity: 1.2 }), mot[0] + 12, mot[1] + 16, mot[2] + 18.2, root, false); }
    }

    /* ===== box ===== */
    if (st.p === 'box') {
      const prof = 95, alt = Math.max(260, H + 20);
      const az = w => new THREE.MeshStandardMaterial({ map: rep(TEX.azulejo, w[0], w[1], 60), roughness: .25, metalness: 0 });
      caixa(W + 300, alt, T, az([W + 300, alt]), -150, 0, -T, root);
      caixa(T, alt, prof + 40, az([prof + 40, alt]), -T, 0, 0, root); caixa(T, alt, prof + 40, az([prof + 40, alt]), W, 0, 0, root);
      chao(-150, W + 150, -T, 500, new THREE.MeshStandardMaterial({ map: rep(TEX.piso, W + 300, 520, 60), roughness: .35, color: 0xe6e1d8 }));
      tubo(1.2, 30, inox, W * .62, H - 40, 4, root); tubo(7, 1.5, inox, W * .62, H - 42, 8, root); caixa(8, 12, 3, inox, W * .62 - 4, 110, 0, root);
      const pr = 2.5, z = prof;
      caixa(W, pr + 1, 5, metal, 0, H - pr - 1, z - 4); caixa(W, pr, 5, metal, 0, 0, z - 4); caixa(pr, H, 5, metal, 0, 0, z - 4); caixa(pr, H, 5, metal, W - pr, 0, z - 4);
      const pux = (g, x) => { if (st.op.puxador === 'barra') { tubo(1.3, H * .38, inox, x, H * .3, 3, g); } else if (st.op.puxador === 'concha') caixa(3, 10, 1, inox, x, 100, .8, g); else tubo(1.2, 30, inox, x, 95, 3, g); };
      if (st.m === 'abrir') { const fw = W * .42; vidro(fw, H - 2 * pr, pr, pr, z - 2, foco, .8); const g = pivo(W - pr, pr, z - 1); const s = new THREE.Group(); s.position.x = -(W - 2 * pr - fw - .6); g.add(s); vidro(W - 2 * pr - fw - .6, H - 2 * pr, 0, 0, 0, s, .8); pux(s, 5); mover(g, 'rotation.y', 1.15); }
      else { const lw = W / 2 + 3; vidro(lw, H - 2 * pr - 2, pr, pr + 1, z - 3, foco, .8); const g = pivo(W - pr - lw, pr + 1, z - .5); vidro(lw, H - 2 * pr - 3, 0, 0, 0, g, .8); pux(g, 5); mover(g, 'position.x', W - pr - lw - (W / 2 - 12)); }
      pessoa = { x: -90, z: 160 };
    }

    /* ===== guarda-corpo ===== */
    if (st.p === 'guarda') {
      const fundo = 280;
      chao(-200, W + 200, -fundo, 0, new THREE.MeshStandardMaterial({ map: rep(TEX.piso, W + 400, fundo, 80), roughness: .45, color: 0xe3ddd2 }));
      if (env) caixa(W + 400, 18, fundo, new THREE.MeshStandardMaterial({ color: 0xcfc7b9, roughness: .8 }), -200, -18, -fundo, root);
      muro(-200, 0, W + 400, 300, -fundo - T);
      if (env) { const gr = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0x6f8a4c, roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.set(W / 2, -320, 0); root.add(gr); }
      if (env) { const ceu = new THREE.Mesh(new THREE.PlaneGeometry(9000, 3000), new THREE.MeshBasicMaterial({ map: TEX.ceu })); ceu.position.set(W / 2, 400, 2500); ceu.rotation.y = Math.PI; root.add(ceu);
      const ceu2 = ceu.clone(); ceu2.position.set(W / 2, 300, -3000); ceu2.rotation.y = 0; root.add(ceu2); }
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
      muro(-250, 0, W + 500, alt); chao(-250, W + 250, 0, 500, new THREE.MeshStandardMaterial({ map: rep(TEX.piso, W + 500, 500, 90), roughness: .4, color: 0xe9e4da }));
      caixa(W, 60, .6, new THREE.MeshStandardMaterial({ map: rep(TEX.azulejo, W, 60, 30), roughness: .2 }), 0, 88, 0, root, false);
      const y0 = peit, fr = st.op.frente, px = st.op.puxador;
      const corpo = (x, y, w, h, p) => caixa(w, h, p - 2, new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: .8 }), x, y, 0);
      const porta = (x, y, w, h, z, lado) => {
        const g = pivo(lado === 'e' ? x : x + w, y, z); const s = new THREE.Group(); if (lado === 'd') s.position.x = -w; g.add(s);
        if (fr === 'ripada') ripas(0, 0, w, h, 2, s, true); else if (fr === 'vidro') { quadro(0, 0, w, h, 2, 5, s); caixa(w - 10, h - 10, .5, new THREE.MeshStandardMaterial({ color: 0x14110e }), 5, 5, -1.5, s, false); vidro(w - 10, h - 10, 5, 5, 0, s, .5); } else caixa(w, h, 2, metal, 0, 0, -1, s);
        if (px === 'barra') tubo(1, Math.min(30, h * .4), inox, lado === 'e' ? w - 5 : 5, h / 2 - Math.min(30, h * .4) / 2, 2.5, s);
        else if (px === 'perfil') caixa(w, 1.6, 2.4, inox, 0, st.m === 'aereo' ? 0 : h - 1.6, -1.2, s);
        else caixa(w, 2.4, 2.2, preto, 0, st.m === 'aereo' ? 0 : h - 2.4, -1, s);
        mover(g, 'rotation.y', lado === 'e' ? -1.3 : 1.3);
      };
      if (st.m === 'balcao') {
        const tampo = 3, rod = 10, hc = H - tampo - rod;
        caixa(W + 2, tampo, prof + 4, new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: .12, metalness: .1 }), -1, H - tampo, 0);
        caixa(W - 6, rod, prof - 8, preto, 3, 0, 2); corpo(0, rod, W, hc, prof);
        let x = 0;
        if (st.op.gav === 'sim') { const gw = Math.min(50, W * .35), n = 4, gh = hc / n; for (let i = 0; i < n; i++) { const g = pivo(0, rod + i * gh, prof - 1); caixa(gw - .6, gh - .6, 2, metal, .3, .3, -1, g); caixa(gw - 6, gh - 6, prof - 12, new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: .8 }), 3, 3, -prof + 9, g, false); px === 'cava' ? caixa(gw, 2.4, 2.2, preto, 0, gh - 2.4, -1, g) : px === 'perfil' ? caixa(gw, 1.6, 2.4, inox, 0, gh - 1.6, -1.2, g) : tubo(1, 14, inox, gw / 2 - 7, gh / 2, 2.5, g, true); mover(g, 'position.z', prof - 1 + 30 - i * 4); } x = gw; }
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
    tex(); novaCena(); modo = 'peca'; scene.background = new THREE.Color(['box', 'armario'].includes(st.p) ? 0xcbc3b6 : 0xa9c8de);
    const foco = new THREE.Group(); root.add(foco);
    const { peit, pessoa } = construir(st, P, root, foco, true);
    const W = st.w, H = st.h;
    aberto = !!extras.aberto;
    /* pessoa de referência */
    if (extras.pessoa) { const pg = new THREE.Group(); pg.position.set(pessoa.x, 0, pessoa.z); pg.rotation.y = .35; foco.add(pg); construirPessoa(pg); }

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
    sol.position.set(-tam * .9, tam * 1.6, tam * 1.3); sol.target.position.set(W / 2, (H + peit) / 2, 0);
    const sc = sol.shadow.camera; sc.left = -tam * 1.4; sc.right = tam * 1.4; sc.top = tam * 1.4; sc.bottom = -tam * 1.4; sc.near = 10; sc.far = tam * 6; sc.updateProjectionMatrix();

    aplica(false);
    const tipo = st.p + st.m + extras.pessoa;
    if (tipo !== ultimoTipo || extras.refit) enquadra(foco, st.p, st.p !== ultimoP);
    ultimoTipo = tipo; ultimoP = st.p; focoAtual = [foco, st.p]; sujo = true;
  }

  function construirPessoa(pg) {
    const pm2 = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: .85 });
    const cap = (r, l, x, y, z, sx = 1, sz = 1, rz = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), pm2); m.position.set(x, y, z); m.scale.set(sx, 1, sz); m.rotation.z = rz; m.castShadow = true; pg.add(m); };
    cap(6.5, 70, -8.5, 44, 0); cap(6.5, 70, 8.5, 44, 0); cap(16, 34, 0, 113, 0, 1, .62); cap(4.6, 54, -21, 111, 0, 1, 1, .06); cap(4.6, 54, 21, 111, 0, 1, 1, -.06);
    const pesc = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 10, 14), pm2); pesc.position.set(0, 148, 0); pg.add(pesc);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 18), pm2); cab.position.set(0, 159, 0); cab.scale.set(.86, 1, .95); cab.castShadow = true; pg.add(cab);
  }
  function parMatCasa(p) {
    if (p === 'tijolo') return (w, h) => new THREE.MeshStandardMaterial({ map: rep(TEX.tijolo, w, h, 120), roughness: .95 });
    if (p === 'concreto') return (w, h) => new THREE.MeshStandardMaterial({ map: rep(TEX.concreto, w, h, 160), roughness: .9 });
    const col = p === 'grafite' ? 0x45464a : 0xe6dfd3;
    return (w, h) => new THREE.MeshStandardMaterial({ color: col, map: rep(TEX.reboco, w, h, 90), roughness: .92 });
  }

  const fmtN = n => (Math.round(n * 10) / 10).toString().replace('.', ',');

  function enquadra(foco, p, voar, az0, po0) {
    const b = new THREE.Box3().setFromObject(foco), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); c.y += s.y * .07;
    const asp = camera.aspect, f = THREE.MathUtils.degToRad(camera.fov / 2);
    const dist = Math.max((s.y / 2 + 25) / Math.tan(f), (s.x / 2 + 40) / (Math.tan(f) * asp)) * 1.12 + s.z / 2;
    const az = az0 ?? (p === 'box' ? .32 : .42), po = po0 ?? (p === 'guarda' ? 1.28 : 1.42);
    const alvo = new THREE.Vector3(c.x + dist * Math.sin(po) * Math.sin(az), c.y + dist * Math.cos(po), c.z + dist * Math.sin(po) * Math.cos(az));
    controls.minDistance = dist * .35; controls.maxDistance = dist * 2.4;
    if (voar) {
      const de = c.clone().add(alvo.clone().sub(c).multiplyScalar(1.55)); de.x -= dist * .35;
      voo = { de, ate: alvo, alvo: c.clone(), t: 0 }; camera.position.copy(de); controls.target.copy(c);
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
    tex(); novaCena(); modo = 'casa';
    scene.background = new THREE.Color(0x9fc3dc);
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
    // paredes da frente
    paredeVaos(casaG, 0, Wt, 0, F, -T, T, [[xG, 0, g.w, g.h], [xD, 0, d.w, d.h], [xJ, peitJ, j.w, j.h]], pm);
    const xB = Wt - 150, banh = [xB, F + LJ + 150, 70, 60];
    paredeVaos(casaG, 0, Wt, F + LJ, F + LJ + F2, -T, T, [[xF, F + LJ, faW, faH], banh], pm);
    const lado = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(T, F + LJ + F2, prof), pm(prof, F + F2)); m.position.set(x, (F + LJ + F2) / 2, -T - prof / 2); m.castShadow = m.receiveShadow = true; casaG.add(m); };
    lado(-T / 2); lado(Wt + T / 2);
    // lajes, sacada e platibanda
    const conc = new THREE.MeshStandardMaterial({ color: 0xeeeae3, roughness: .85 });
    const bloco = (w, h, dd, x, y, z, mat = conc, pai = casaG) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat); m.position.set(x + w / 2, y + h / 2, z + dd / 2); m.castShadow = m.receiveShadow = true; pai.add(m); return m; };
    bloco(Wt + 30, LJ, prof + sacada, -15, F, -prof - T);
    bloco(Wt + 40, 22, prof + 40, -20, F + LJ + F2, -prof - T - 20);
    bloco(Wt + 40, 80, 18, -20, F + LJ + F2 + 22, 2, new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: .7 }));
    // marquise sobre a porta de entrada
    bloco(d.w + 80, 12, 110, xD - 40, d.h + 25, -T, new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: .7 }));
    // interior iluminado
    const intM = new THREE.MeshStandardMaterial({ color: 0x8a7258, roughness: .9, side: THREE.BackSide });
    const inter = (y, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Wt - 2, h, prof - 20), intM); m.position.set(Wt / 2, y + h / 2, -T - prof / 2 - 5); root.add(m); const l = new THREE.PointLight(0xffc98a, 9e4, 0, 2); l.position.set(Wt * .35, y + h - 40, -T - 300); root.add(l); const l2 = l.clone(); l2.position.x = Wt * .75; root.add(l2); };
    inter(0, F - 1); inter(F + LJ + 1, F2 - 2);
    // chão: grama, calçada e entrada de carro
    const plano = (w, dd, x, z, mat, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), mat); m.rotation.x = -Math.PI / 2; m.position.set(x + w / 2, y, z + dd / 2); m.receiveShadow = true; root.add(m); };
    const grama = tela(256, 256, (c, w, h) => { c.fillStyle = '#5d7d3c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `hsl(${85 + Math.random() * 20},${35 + Math.random() * 20}%,${25 + Math.random() * 18}%)`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } });
    plano(Wt + 3000, 3000, -1500, -1500 - prof, new THREE.MeshStandardMaterial({ map: rep(grama, Wt + 3000, 3000, 120), roughness: 1 }), -.5);
    plano(Wt + 3000, 200, -1500, 700, new THREE.MeshStandardMaterial({ color: 0x3d3d3f, roughness: .9 }), -.2);
    plano(Wt + 3000, 120, -1500, 580, new THREE.MeshStandardMaterial({ map: rep(TEX.piso, Wt + 3000, 120, 90), roughness: .8, color: 0xd6cfc4 }), 0);
    plano(g.w + 40, 580, xG - 20, 0, new THREE.MeshStandardMaterial({ map: rep(TEX.concreto, g.w + 40, 580, 160), roughness: .85 }), .1);
    plano(110, 580, xD + d.w / 2 - 55, 0, new THREE.MeshStandardMaterial({ map: rep(TEX.piso, 110, 580, 90), roughness: .6, color: 0xe9e2d6 }), .1);
    // arbustos
    const folha = new THREE.MeshStandardMaterial({ color: 0x3f5f2a, roughness: .95 });
    [[xJ + 20, 40], [xJ + j.w * .6, 50], [xJ + j.w + 30, 35], [Wt - 30, 55]].forEach(([x, r]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), folha); m.position.set(x, r * .55, 60); m.scale.y = .8; m.castShadow = true; root.add(m); });
    // peças nos seus lugares
    const poe = (cfg, x, y, z = 0) => { const gr = new THREE.Group(); gr.position.set(x, y, z); root.add(gr); construir(cfg, P, gr, gr, false); return gr; };
    poe(g, xG, 0); poe(d, xD, 0); poe({ ...j, h: j.h }, xJ, 0);
    poe({ ...fa, w: faW, h: faH }, xF, F + LJ);
    poe({ ...gc, w: gcW }, (Wt - gcW) / 2, F + LJ, sacada - 12);
    // janelinha do banheiro (basculante jateada) e da cozinha nos fundos
    const bj = { ...j, p: 'janela', m: 'basc', w: banh[2], h: banh[3], vidro: 'jateado', op: { tela: 'nao' } };
    const gb = new THREE.Group(); gb.position.set(banh[0], banh[1] - 160, 0); root.add(gb); construir(bj, P, gb, gb, false);
    // pinos para entrar em cada ambiente
    const pin = (p, txt, x, y, z) => { const el = document.createElement('button'); el.type = 'button'; el.className = 'pin'; el.innerHTML = `<b>+</b>${txt}`; el.onclick = () => aoEscolher(p); labels.appendChild(el); dims.push({ el, mid: new THREE.Vector3(x, y, z), pin: 1 }); };
    pin('portao', 'Portão', xG + g.w / 2, g.h / 2, 20); pin('porta', 'Porta', xD + d.w / 2, d.h * .6, 20); pin('janela', 'Janela', xJ + j.w / 2, peitJ + j.h / 2, 20);
    pin('fachada', 'Fachada', xF + faW * .35, F + LJ + faH * .78, 10); pin('guarda', 'Sacada', (Wt + gcW) / 2 - 70, F + LJ + gc.h * .5, sacada);
    pin('box', 'Banheiro', banh[0] + banh[2] / 2, banh[1] + banh[3] + 22, 10); pin('armario', 'Cozinha', Wt + T + 2, F * .55, -prof * .45);
    // pessoa na calçada
    if (extras.pessoa) { const pg = new THREE.Group(); root.add(pg); construirPessoa(pg); pg.position.set(xD + d.w + 60, 0, 120); pg.rotation.y = -.3; }
    const tam = Math.max(Wt, F + F2);
    sol.position.set(-tam * .7, tam * 1.3, tam * 1.1); sol.target.position.set(Wt / 2, F, 0);
    const sc = sol.shadow.camera; sc.left = -tam; sc.right = tam; sc.top = tam; sc.bottom = -tam; sc.near = 10; sc.far = tam * 5; sc.updateProjectionMatrix();
    aberto = !!extras.aberto; aplica(false);
    const fr = new THREE.Group(); fr.add(new THREE.Mesh(new THREE.BoxGeometry(Wt + 20, F + F2 + 100, 120))); fr.children[0].position.set(Wt / 2, (F + F2 + 100) / 2, 20); fr.visible = false; root.add(fr); fr.updateMatrixWorld(true);
    if (ultimoTipo !== 'casa' || extras.refit) { const b = new THREE.Box3().setFromObject(fr.children[0]); enquadraBox(b, ultimoTipo !== 'casa'); }
    ultimoTipo = 'casa'; ultimoP = 'casa'; focoAtual = null; sujo = true;
  }
  function enquadraBox(b, voar) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(...b.getSize(new THREE.Vector3()).toArray())); m.position.copy(b.getCenter(new THREE.Vector3())); g.add(m); g.updateMatrixWorld(true); enquadra(g, 'casa', voar, .5, 1.36); }

  function aplica(animado) {
    movers.forEach(m => { m.alvo = aberto ? m.ate : m.de; if (!animado) set(m, m.alvo); });
    anim = animado ? 1 : 0; sujo = true;
  }
  const get = m => { const k = m.prop.split('.'); return m.obj[k[0]][k[1]]; };
  const set = (m, v) => { const k = m.prop.split('.'); m.obj[k[0]][k[1]] = v; };

  function tamanho() { const r = view.getBoundingClientRect(); const w = Math.max(1, r.width), h = Math.max(1, r.height); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sujo = true; }
  new ResizeObserver(tamanho).observe(view); tamanho();

  const v3 = new THREE.Vector3();
  function rotula() {
    const r = renderer.domElement.getBoundingClientRect();
    dims.forEach(dm => { v3.copy(dm.mid).project(camera); const vis = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05; dm.el.style.display = vis ? '' : 'none'; let px = (v3.x + 1) / 2 * r.width; if (dm.pin) { const m = dm.el.offsetWidth / 2 + 6; px = Math.max(m, Math.min(r.width - m, px)); } dm.el.style.transform = `translate(${px}px,${(1 - v3.y) / 2 * r.height}px) translate(-50%,-50%)`; });
  }
  function loop() {
    requestAnimationFrame(loop);
    if (voo) { voo.t = Math.min(1, voo.t + .028); const e = 1 - Math.pow(1 - voo.t, 3); camera.position.lerpVectors(voo.de, voo.ate, e); if (voo.t >= 1) voo = null; sujo = true; }
    const mudou = controls.update();
    if (anim) { let fim = true; movers.forEach(m => { const v = get(m), nv = v + (m.alvo - v) * .085; if (Math.abs(m.alvo - nv) > .002 * Math.max(1, Math.abs(m.alvo - m.de))) fim = false; set(m, Math.abs(m.alvo - nv) < 1e-3 ? m.alvo : nv); }); if (fim) { movers.forEach(m => set(m, m.alvo)); anim = 0; } sujo = true; }
    if (mudou || sujo) { renderer.render(scene, camera); rotula(); sujo = false; }
  }
  controls.addEventListener('change', () => { sujo = true; });
  controls.addEventListener('start', () => { voo = null; });
  const veu = document.createElement('div'); veu.className = 'veu'; view.appendChild(veu);
  let fila = 0;
  const trocar = (fn, fade) => { const id = ++fila; if (!fade) return fn(); veu.classList.add('on'); setTimeout(() => { if (id !== fila) return; fn(); requestAnimationFrame(() => veu.classList.remove('on')); }, 230); };
  loop();

  return {
    montar(st, P, ex) { const novo = st.p !== ultimoP && ultimoP !== ''; trocar(() => montar(st, P, ex), novo); },
    casa(c, P, ex, cb) { trocar(() => montarCasa(c, P, ex, cb), ultimoP !== 'casa' && ultimoP !== ''); },
    abrir(v) { aberto = v; aplica(true); },
    temMovimento: () => movers.length > 0,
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

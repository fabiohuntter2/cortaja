'use strict';
/* CortaJá — editor de vídeo para celular. Tudo roda no aparelho. */

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let PPS = 56;            // pixels por segundo na linha do tempo
const FR = 0.02;           // janela de análise de áudio (s)
const SR = 16000;          // taxa do áudio analisado

const vids = [$('#vid'), $('#vid2')], tv = $('#tv'), cv = $('#cv'), ctx = cv.getContext('2d');
const tl = $('#tl'), tlc = $('#tlc');
/* Dois players alternados: enquanto um toca um trecho, o outro já fica parado no começo do próximo.
   Assim a passagem de um corte para o outro não espera o celular procurar o ponto do vídeo. */
let act = 0, video = vids[0], prepI = -1, waitSwap = false, blessed = false, srcUrl = null;
const other = () => vids[1 - act];
function prepare(i) {
  const n = other();
  if (i < 0 || i >= S.segs.length) { prepI = -1; return; }
  if (prepI === i) return;
  prepI = i; n.pause(); n.currentTime = S.segs[i].s;
}
const prepReady = i => prepI === i && !other().seeking && other().readyState >= 2;
function swap() { video.pause(); act = 1 - act; video = vids[act]; prepI = -1; }

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  magic: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z"/></svg>',
  limpo: '<svg viewBox="0 0 24 24"><path d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6z"/><path d="M17 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/></svg>',
  pausas: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4M9.5 2.5h5"/></svg>',
  legendas: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10.5a2 2 0 1 0 0 3M16.5 10.5a2 2 0 1 0 0 3"/></svg>',
  texto: '<svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>',
  cor: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg>',
  trans: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="7" height="12" rx="2"/><rect x="14.5" y="6" width="7" height="12" rx="2"/><path d="M12 3v18"/></svg>',
  zoom: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5M11 8v6M8 11h6"/></svg>',
  dividir: '<svg viewBox="0 0 24 24"><path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/></svg>',
  moldura: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>',
  ia: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M12 7.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="currentColor"/></svg>',
  audio: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  imagem: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  motion: '<svg viewBox="0 0 24 24"><path d="M4 17c3-8 6-8 8-4s5 4 8-4"/><circle cx="19" cy="6" r="1.6" fill="currentColor"/><path d="M3 21h18"/></svg>',
  tarja: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 14h12l2 3H3z" fill="currentColor"/><path d="M6 11h7"/></svg>',
  marca: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><rect x="12.5" y="6.5" width="6" height="4" rx="1"/></svg>',
  excluir: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
};

const TOOLS = [
  ['ia', 'IA'], ['limpo', 'Corte limpo'], ['legendas', 'Legendas'], ['motion', 'Motion'], ['imagem', 'Imagem'], ['audio', 'Áudio'], ['moldura', 'Moldura'], ['tarja', 'Tarjas'], ['texto', 'Texto'],
  ['trans', 'Transições'], ['cor', 'Cor'], ['marca', 'Marca'], ['zoom', 'Zoom'], ['pausas', 'Pausas'], ['dividir', 'Dividir'], ['excluir', 'Excluir'],
];
const FORMATS = { orig: ['Original', 0], '9:16': ['9:16 Reels', 9 / 16], '4:5': ['4:5 Feed', 4 / 5], '1:1': ['1:1', 1], '16:9': ['16:9', 16 / 9] };
const CAPSTYLES = {
  karaoke: { nome: 'Karaokê', n: 3 }, marcador: { nome: 'Marcador', n: 3 }, impacto: { nome: 'Impacto', n: 1 },
  elegante: { nome: 'Elegante', n: 4 }, classica: { nome: 'Clássica', n: 5 },
};
const COLORS = ['#e11d2a', '#ffe600', '#22d3a6', '#ff5a36', '#8b5cf6', '#ff3d81', '#38bdf8', '#ffffff', '#111111'];
const MODELS = {
  rapido: ['Rápida', 'onnx-community/whisper-tiny_timestamped'],
  bom: ['Boa', 'onnx-community/whisper-base_timestamped'],
  melhor: ['Melhor (mais lenta)', 'onnx-community/whisper-small_timestamped'],
};
const LANGS = { portuguese: 'Português', english: 'Inglês', spanish: 'Espanhol' };
const TRANS = {
  '': 'Nenhuma', punch: 'Punch', zoom: 'Zoom', zoomout: 'Zoom out', whip: 'Chicote →', whipv: 'Chicote ↑',
  spin: 'Giro', shake: 'Tremor', glitch: 'Glitch', blur: 'Desfoque', flash: 'Flash', fade: 'Fade',
};
// transições automáticas: maioria discreta, com uma mais marcante de vez em quando
const AUTO_TR = ['punch', 'zoom', 'punch', 'whip', 'zoom', 'punch', 'glitch', 'zoom', 'punch', 'whipv', 'zoom', 'spin', 'punch', 'shake', 'zoom', 'blur'];
function autoTransitions() {
  let k = 0;
  S.segs.forEach((g, i) => { if (i) g.tr = AUTO_TR[k++ % AUTO_TR.length]; });
}

/* ---------- estado ---------- */
const S = {
  file: null, dur: 0, vw: 0, vh: 0,
  segs: [], words: null, texts: [],
  caps: { on: false, style: 'karaoke', size: 64, y: 0.82, color: '#ffe600', n: 0 },
  zoom: { on: false, amt: 0.14 },
  fmt: 'orig',
  frame: { on: false, style: 'jornal', color: '#e11d2a', text: '', tag: 'URGENTE' },
};
const SAVED = ['segs', 'words', 'texts', 'caps', 'zoom', 'fmt', 'frame', 'vidVol', 'color'];
let offs = [], total = 0, groups = [], zplan = [], visW = [];
let curSeg = 0, curOut = 0, playing = false, exporting = false, dirty = true, pendingT = null;
let sel = -1, selText = null, hist = [], hi = -1;
let A = null, analysisP = null, thumbs = [], thumbN = 0, tileW = 30, segCanvases = [];
let cfg = { model: 'bom', lang: 'portuguese', logo: { on: false, pos: 'tr', size: 0.3, src: 'tv' } };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cortaja') || '{}')); } catch (e) { }
const saveCfg = () => { try { localStorage.setItem('cortaja', JSON.stringify(cfg)); } catch (e) { } };

/* ---------- utilidades de interface ---------- */
const fmtT = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastT;
function toast(msg, ms = 2600) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, ms); }
function busy(title, sub = '', p = null, cancel = null) {
  $('#busy').hidden = false; $('#busyT').textContent = title; $('#busyS').textContent = sub;
  $('#busyB').style.width = p == null ? '100%' : Math.round(p * 100) + '%';
  $('#busyB').style.opacity = p == null ? .35 : 1;
  $('#busyX').hidden = !cancel; $('#busyX').onclick = cancel;
}
const idle = () => { $('#busy').hidden = true; };

/* ---------- mapeamento de tempo (vídeo original <-> vídeo editado) ---------- */
function outToSrc(o) {
  o = clamp(o, 0, total); let i = 0;
  while (i < S.segs.length - 1 && o >= offs[i + 1]) i++;
  const g = S.segs[i];
  return { i, t: Math.min(g.s + (o - offs[i]), g.e) };
}
function recalc() {
  offs = []; let o = 0;
  for (const g of S.segs) { offs.push(o); o += g.e - g.s; }
  total = o; curSeg = clamp(curSeg, 0, S.segs.length - 1); prepI = -1; waitSwap = false;
  if (sel >= S.segs.length) sel = -1;
  buildGroups(); buildZoom(); sizeCanvas(); buildTimeline(); updateTime(); dirty = true;
}

/* ---------- histórico ---------- */
const snap = () => JSON.stringify(Object.fromEntries(SAVED.map(k => [k, S[k]])));
function commit() {
  hist.length = hi + 1; hist.push(snap()); if (hist.length > 40) hist.shift();
  hi = hist.length - 1; recalc(); saveProject();
}
/* ---------- projeto salvo (continua de onde parou se o app fechar ou der erro) ---------- */
const PROJ = 'cortaja-proj';
let saveT = 0;
function saveProject() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (!S.file || !hist[hi]) return;
    try { localStorage.setItem(PROJ, JSON.stringify({ v: 1, at: Date.now(), name: S.file.name, opfs: curOpfs, dur: S.dur, pos: curOut, state: hist[hi] })); }
    catch (e) { console.warn('não salvou', e); }
  }, 400);
}
const savedProject = () => { try { const p = JSON.parse(localStorage.getItem(PROJ) || 'null'); return p && p.v === 1 && p.state ? p : null; } catch (e) { return null; } };
let resumeState = null;
async function resumeProject() {
  const p = savedProject(); if (!p) return;
  if (p.opfs && navigator.storage && navigator.storage.getDirectory) {
    try {
      const fh = await (await navigator.storage.getDirectory()).getFileHandle(p.opfs);
      const f = await fh.getFile();
      p._fromStore = true;
      return loadVideo(new File([f], p.name, { type: f.type || 'video/mp4' }), p);
    } catch (e) { }
  }
  // a cópia não existe mais: pede o mesmo vídeo de novo e aplica a edição salva
  resumeState = p;
  sheetHome(`O app precisa do vídeo <b>${esc(p.name)}</b> de novo para continuar. Escolha o mesmo arquivo.`);
  $('#file').value = ''; $('#file').click();
}
function sheetHome(msg) { toast(msg.replace(/<[^>]+>/g, ''), 6000); }
function showResume() {
  const p = savedProject(), box = $('#resume');
  if (!box) return;
  if (!p) { box.hidden = true; return; }
  const d = new Date(p.at), quando = d.toLocaleDateString('pt-BR') === new Date().toLocaleDateString('pt-BR') ? 'hoje às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  box.hidden = false;
  box.innerHTML = `<button class="btn big" id="bResume">Continuar edição</button>
    <p class="sub" style="margin:8px 0 0">${esc(p.name)} · salva ${quando}</p>
    <button class="chip" id="bDiscard" style="margin-top:8px">Descartar edição salva</button>`;
  $('#bResume').onclick = resumeProject;
  $('#bDiscard').onclick = () => { if (confirm('Apagar a edição salva?')) { localStorage.removeItem(PROJ); showResume(); } };
}
function restore(j) {
  if (j < 0 || j >= hist.length) return;
  pause(); Object.assign(S, JSON.parse(hist[j])); hi = j; sel = -1; recalc(); seekOut(Math.min(curOut, total)); closeSheet();
}

/* ---------- cortes ---------- */
function removeRanges(rs) {
  rs = rs.filter(r => r.e > r.s).sort((a, b) => a.s - b.s);
  let out = [];
  for (const g of S.segs) {
    let parts = [{ s: g.s, e: g.e, tr: g.tr }];
    for (const r of rs) {
      if (r.e <= g.s || r.s >= g.e) continue;
      const np = [];
      for (const p of parts) {
        if (r.e <= p.s || r.s >= p.e) { np.push(p); continue; }
        if (r.s > p.s) np.push({ s: p.s, e: r.s, tr: p.tr });
        if (r.e < p.e) np.push({ s: r.e, e: p.e, tr: '' });
      }
      parts = np;
    }
    out.push(...parts);
  }
  out = out.filter(p => p.e - p.s >= 0.1);
  if (!out.length) return false;
  S.segs = out; return true;
}
function splitHere() {
  const { i, t } = outToSrc(curOut), g = S.segs[i];
  if (t - g.s < 0.12 || g.e - t < 0.12) return toast('Mova a agulha para o meio de um trecho.');
  S.segs.splice(i, 1, { s: g.s, e: t, tr: g.tr }, { s: t, e: g.e, tr: '' });
  sel = i + 1; commit(); toast('Trecho dividido.');
}
function deleteSeg() {
  if (S.segs.length < 2) return toast('Divida o vídeo antes de excluir um trecho.');
  const i = sel >= 0 ? sel : outToSrc(curOut).i;
  S.segs.splice(i, 1); sel = -1; commit();
  seekOut(Math.min(offs[Math.min(i, S.segs.length - 1)], total)); toast('Trecho excluído.');
}

/* ---------- análise de áudio ---------- */
function analyze() {
  A = null;
  analysisP = (async () => {
    try {
      const buf = await S.file.arrayBuffer();
      const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, SR, SR);
      const ab = await oc.decodeAudioData(buf);
      const n = ab.length, pcm = new Float32Array(n), ch = ab.numberOfChannels;
      for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) pcm[i] += d[i] / ch; }
      const hop = Math.round(SR * FR), nf = Math.floor(n / hop), db = new Float32Array(nf), pk = new Float32Array(nf);
      let mx = 1e-6;
      for (let f = 0; f < nf; f++) {
        let s = 0; for (let i = f * hop, e = i + hop; i < e; i++) s += pcm[i] * pcm[i];
        const r = Math.sqrt(s / hop); pk[f] = r; if (r > mx) mx = r; db[f] = 20 * Math.log10(r + 1e-6);
      }
      for (let f = 0; f < nf; f++) pk[f] = Math.sqrt(pk[f] / mx);
      const sorted = Float32Array.from(db).sort();
      A = { pcm, db, pk, noise: sorted[Math.floor(nf * 0.15)] || -60, loud: sorted[Math.floor(nf * 0.95)] || -20 };
      redrawSegs();
    } catch (e) { console.warn('análise de áudio falhou', e); A = null; }
  })();
  return analysisP;
}
/* regiões com fala, em segundos do vídeo original */
function speechRegions(sens = 0.35) {
  const { db } = A, nf = db.length;
  const thr = Math.min(A.noise + (A.loud - A.noise) * sens, A.loud - 6);
  const sp = new Uint8Array(nf);
  for (let f = 0; f < nf; f++) sp[f] = db[f] > thr ? 1 : 0;
  const fill = Math.round(0.12 / FR), minB = Math.round(0.08 / FR);
  let run = 0;                                    // fecha buracos curtos
  for (let f = 0; f < nf; f++) { if (sp[f]) { if (run && run <= fill && f - run > 0) for (let k = f - run; k < f; k++) sp[k] = 1; run = 0; } else run++; }
  const out = []; let st = -1;
  for (let f = 0; f <= nf; f++) {
    const on = f < nf && sp[f];
    if (on && st < 0) st = f;
    if (!on && st >= 0) { if (f - st >= minB) out.push({ s: st * FR, e: f * FR }); st = -1; }
  }
  return out;
}
function pauseRanges(minPause, sens, pad) {
  const sp = speechRegions(sens), out = []; let prev = 0;
  for (const r of sp) {
    if (prev === 0 ? r.s > 0.15 : r.s - prev >= minPause) out.push({ s: prev === 0 ? 0 : prev + pad, e: r.s - pad });
    prev = r.e;
  }
  if (S.dur - prev > 0.3) out.push({ s: prev + pad, e: S.dur });
  return out.filter(r => r.e - r.s > 0.05);
}
/* quanto do vídeo editado atual essas faixas removeriam */
function overlapKept(rs) {
  let n = 0, secs = 0;
  for (const r of rs) { let o = 0; for (const g of S.segs) o += Math.max(0, Math.min(r.e, g.e) - Math.max(r.s, g.s)); if (o > 0.05) { n++; secs += o; } }
  return { n, secs };
}

/* ---------- transcrição (Whisper no aparelho) ---------- */
let wk = null;
function wkCall(msg, transfer, onProg) {
  return new Promise((res, rej) => {
    if (!wk) wk = new Worker('stt-worker.js', { type: 'module' });
    wk.onmessage = e => {
      const m = e.data;
      if (m.type === 'progress') onProg && onProg(m.p);
      else if (m.type === 'info') {
        console.log('voz:', m.device);
        if (m.fallback) { cfg.noGpu = true; saveCfg(); busy('Mudando para o modo compatível…', 'A placa de vídeo do aparelho falhou; seguindo pelo processador.'); }
      }
      else if (m.type === 'error') rej(new Error(m.error));
      else res(m);
    };
    wk.onerror = e => { wk = null; rej(new Error(e.message || 'Falha ao carregar o reconhecimento de voz')); };
    wk.postMessage(msg, transfer || []);
  });
}
async function ensureWords() {
  if (S.words) return true;
  busy('Analisando o áudio…'); await analysisP;
  if (!A) { idle(); toast('Não consegui ler o áudio deste vídeo.'); return false; }
  try {
    const files = {};
    busy('Preparando o reconhecimento de voz…', 'Na primeira vez baixa o modelo (fica salvo no aparelho).', 0);
    await wkCall({ type: 'load', model: MODELS[cfg.model][1], noGpu: !!cfg.noGpu }, null, p => {
      if (p && p.file && p.total) {
        files[p.file] = [p.loaded || 0, p.total];
        let l = 0, t = 0; for (const k in files) { l += files[k][0]; t += files[k][1]; }
        busy('Baixando o modelo de voz…', Math.round(l / 1e6) + ' de ' + Math.round(t / 1e6) + ' MB (só na primeira vez)', l / t);
      }
    });
    const chunks = sttChunks();
    const words = [];
    for (let k = 0; k < chunks.length; k++) {
      busy('Transcrevendo a fala…', 'Trecho ' + (k + 1) + ' de ' + chunks.length, k / chunks.length);
      const a = Math.max(0, Math.floor((chunks[k].s - 0.25) * SR)), b = Math.min(A.pcm.length, Math.ceil((chunks[k].e + 0.25) * SR));
      const audio = cleanAudio(A.pcm.subarray(a, b)), off = a / SR;
      const r = await wkCall({ type: 'run', audio, lang: cfg.lang }, [audio.buffer]);
      for (const c of r.chunks) {
        const text = (c.text || '').trim(); if (!text || !c.timestamp) continue;
        const t0 = c.timestamp[0] + off, t1 = (c.timestamp[1] == null ? c.timestamp[0] + 0.3 : c.timestamp[1]) + off;
        words.push({ t0, t1: Math.max(t1, t0 + 0.06), text });
      }
    }
    words.sort((x, y) => x.t0 - y.t0);
    if (wk) { wk.terminate(); wk = null; }       // tira o modelo de voz da memória antes de editar/exportar
    idle();
    const ws = cleanWords(words);
    if (!ws.some(w => !w.hide)) { toast('Não encontrei fala neste vídeo.'); return false; }
    const nd = applyDict(ws);
    S.words = ws;
    if (cfg.aiCaps && cfg.aiKey) { try { const n = await aiReviewCaps(); idle(); if (n) toast(`A IA corrigiu ${n} palavra(s) das legendas.`, 4000); } catch (e) { idle(); toast('A revisão com IA não funcionou agora; as legendas ficaram sem revisão.', 5000); } }
    else if (nd) toast(`${nd} correção(ões) do dicionário aplicada(s).`, 3000);
    return true;
  } catch (e) {
    console.error(e); idle();
    const msg = String(e.message || e);
    const net = /fetch|network|load|download|404|cors/i.test(msg) && !/device is lost|ortrun/i.test(msg);
    toast(net ? 'Não consegui baixar o modelo de voz. Confira a internet (só precisa na primeira vez).'
              : 'Reconhecimento de voz falhou. Tente de novo ou escolha uma qualidade mais leve.', 5000);
    wk && wk.terminate(); wk = null;
    return false;
  }
}

/* ---------- legendas mais precisas: cortes nas pausas, áudio normalizado, filtros e dicionário ---------- */
const DICT_SEED = [['tv hunter news', 'TV Huntter News'], ['tv hunter', 'TV Huntter'], ['fabio hunter', 'Fabio Huntter'], ['sao luis', 'São Luís']];
const dict = () => (cfg.dict = cfg.dict || DICT_SEED.map(x => [...x]));
/* divide a fala em trechos de até ~25 s, cortando sempre numa pausa (nunca no meio de uma palavra) */
function sttChunks() {
  const regs = speechRegions(0.25), out = []; if (!regs.length) return out;
  const MAX = 25, MIN = 12;
  let cs = regs[0].s, ce = regs[0].e;
  const quietCut = (a, b) => {                  // ponto mais silencioso entre a e b (em segundos)
    let best = b, bv = 1e9; const f0 = Math.floor(a / FR), f1 = Math.min(A.db.length - 1, Math.floor(b / FR));
    for (let f = f0; f <= f1; f++) { const v = A.db[f] + (f > 0 ? A.db[f - 1] : 0) + (f + 1 < A.db.length ? A.db[f + 1] : 0); if (v < bv) { bv = v; best = f * FR; } }
    return best;
  };
  for (let i = 1; i <= regs.length; i++) {
    const r = regs[i];
    while (ce - cs > MAX) { const cut = quietCut(cs + MIN + 6, cs + MAX); out.push({ s: cs, e: cut }); cs = cut; }
    if (!r) break;
    if (r.e - cs <= MAX) { ce = r.e; continue; }
    out.push({ s: cs, e: ce }); cs = r.s; ce = r.e;
  }
  while (ce - cs > MAX) { const cut = quietCut(cs + MIN + 6, cs + MAX); out.push({ s: cs, e: cut }); cs = cut; }
  out.push({ s: cs, e: ce });
  return out.filter(c => c.e - c.s > 0.15);
}
/* tira o ronco grave e deixa o volume da voz num nível bom para o reconhecimento */
function cleanAudio(x) {
  const y = new Float32Array(x.length), rc = 1 / (2 * Math.PI * 80), dt = 1 / SR, al = rc / (rc + dt);
  let py = 0, px = 0; for (let i = 0; i < x.length; i++) { py = al * (py + x[i] - px); px = x[i]; y[i] = py; }
  let pk = 0, ss = 0; for (let i = 0; i < y.length; i++) { const v = Math.abs(y[i]); if (v > pk) pk = v; ss += y[i] * y[i]; }
  const rms = Math.sqrt(ss / Math.max(1, y.length)), g = Math.min(0.95 / Math.max(pk, 1e-4), 0.12 / Math.max(rms, 1e-4), 20);
  for (let i = 0; i < y.length; i++) y[i] = Math.max(-1, Math.min(1, y[i] * g));
  return y;
}
const HALLU = ['legendas pela comunidade amaraorg', 'legenda adriana zanotto', 'obrigado por assistir', 'inscrevase no canal', 'se inscreva no canal', 'ate a proxima', 'tchau tchau'];
/* remove palavras "inventadas" pelo modelo: fora da fala, repetições em loop e frases típicas de alucinação */
function cleanWords(words) {
  const regs = speechRegions(0.2), inSpeech = w => { const m = (w.t0 + w.t1) / 2; return regs.some(r => m >= r.s - 0.35 && m <= r.e + 0.35); };
  let ws = words.filter(inSpeech);
  for (const n of [3, 2, 1]) {                   // "e aí e aí e aí e aí" → uma vez só
    const out = [];
    for (let i = 0; i < ws.length;) {
      let rep = 1; const key = j => ws.slice(j, j + n).map(w => norm(w.text)).join(' ');
      const k0 = key(i); while (i + (rep + 1) * n <= ws.length && key(i + rep * n) === k0 && k0) rep++;
      if (rep >= 3) { out.push(...ws.slice(i, i + n)); i += rep * n; } else { out.push(ws[i]); i++; }
    }
    ws = out;
  }
  const flat = ws.map(w => norm(w.text));
  for (const h of HALLU) { const hw = h.split(' '); for (let i = 0; i + hw.length <= ws.length; i++) if (hw.every((x, j) => flat[i + j] === x.replace(/[^a-z0-9]/g, ''))) { const span = ws[i + hw.length - 1].t1 - ws[i].t0; if (span < hw.length * 0.25 || !inSpeech(ws[i])) for (let j = 0; j < hw.length; j++) ws[i + j].hide = true; } }
  // primeira letra maiúscula no começo de cada frase
  let cap = true; for (const w of ws) { if (w.hide) continue; if (cap && /^\p{Ll}/u.test(w.text)) w.text = w.text[0].toUpperCase() + w.text.slice(1); cap = /[.!?…]$/.test(w.text); }
  return ws;
}
/* aplica o dicionário de correções (nomes, marcas, lugares e erros que se repetem) */
function applyDict(words) {
  const D = dict().filter(r => r[0] && r[1]).map(([de, para]) => [de.split(/\s+/).map(norm).filter(Boolean), para]).sort((a, b) => b[0].length - a[0].length);
  let n = 0; const vis = words.filter(w => !w.hide), nv = vis.map(w => norm(w.text));
  for (let i = 0; i < vis.length; i++) for (const [de, para] of D) {
    if (!de.length || i + de.length > vis.length || !de.every((x, j) => nv[i + j] === x)) continue;
    const pw = para.split(/\s+/), punct = (vis[i + de.length - 1].text.match(/[.,!?;:…]+$/) || [''])[0];
    const seg = vis.slice(i, i + de.length);
    if (seg.map(w => w.text.replace(/[.,!?;:…]+$/, '')).join(' ') === para) break;
    if (pw.length === seg.length) seg.forEach((w, j) => w.text = pw[j] + (j === seg.length - 1 ? punct : ''));
    else { seg[0].text = para + punct; seg[0].t1 = seg[seg.length - 1].t1; seg.slice(1).forEach(w => w.hide = true); }
    n++; i += de.length - 1; break;
  }
  return n;
}
function learnFix(oldT, newT) {                 // aprende com a correção manual de uma palavra
  const a = norm(oldT), b = newT.replace(/[.,!?;:…]+$/, '');
  if (a.length < 4 || !b || norm(b) === a) return false;
  const D = dict(); if (D.some(r => norm(r[0]) === a)) return false;
  D.push([oldT.replace(/[.,!?;:…]+$/, '').toLowerCase(), b]); saveCfg(); return b;
}
/* revisão das legendas pela IA (se houver chave do Claude) */
async function aiReviewCaps() {
  if (!cfg.aiKey) { toast('Para revisar com IA, coloque a chave do Claude em IA → Chave e modelo.', 5000); return 0; }
  const vis = S.words.filter(w => !w.hide); let fixed = 0;
  const voc = dict().map(r => r[1]).join(', ');
  for (let s0 = 0; s0 < vis.length; s0 += 500) {
    const part = vis.slice(s0, s0 + 500);
    busy('A IA está revisando as legendas…', `Palavras ${s0 + 1} a ${s0 + part.length} de ${vis.length}`, s0 / vis.length);
    const r = await within(fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.aiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: cfg.aiModel || 'claude-sonnet-5-5', max_tokens: 4000,
        system: `Você revisa legendas geradas por reconhecimento automático de fala em ${LANGS[cfg.lang] || 'português'} (do Brasil). Corrija SOMENTE palavras reconhecidas errado: palavras que soam parecido mas não fazem sentido no contexto, ortografia, acentos, nomes próprios, siglas, números e pontuação final. Não reescreva o estilo, não troque gírias por palavras formais, não resuma. Cada correção substitui exatamente uma palavra pelo índice; use texto vazio para apagar uma palavra que sobrou. Nomes e termos corretos conhecidos: ${voc}.`,
        tools: [{ name: 'corrigir', description: 'Lista de correções de palavras', input_schema: { type: 'object', required: ['correcoes'], properties: { correcoes: { type: 'array', items: { type: 'object', required: ['indice', 'texto'], properties: { indice: { type: 'integer' }, texto: { type: 'string' } } } } } } }],
        tool_choice: { type: 'tool', name: 'corrigir' },
        messages: [{ role: 'user', content: 'Transcrição (índice:palavra):\n' + part.map((w, i) => `${i}:${w.text}`).join(' ') }] }),
    }), 120000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && j.error.message) || r.statusText);
    const tu = (j.content || []).find(x => x.type === 'tool_use');
    for (const c of (tu && tu.input.correcoes) || []) { const w = part[c.indice]; if (!w) continue; if (c.texto) { if (c.texto !== w.text) { w.text = c.texto; fixed++; } } else { w.hide = true; fixed++; } }
  }
  return fixed;
}
function openDict() {
  const D = dict();
  sheet('Dicionário das legendas', `<p class="note">Toda legenda nova passa por aqui: o que está à esquerda vira o que está à direita. Bom para nomes, marcas, lugares e palavras que o reconhecimento sempre erra. Quando você corrige uma palavra em "Editar texto", o app aprende sozinho.</p>
    ${D.map((r, i) => `<div class="row" style="flex-wrap:nowrap"><input type="text" data-d0="${i}" value="${esc(r[0])}" placeholder="Ouvido como" style="margin:0"><span style="align-self:center">→</span><input type="text" data-d1="${i}" value="${esc(r[1])}" placeholder="Escrever" style="margin:0"><button class="chip" data-dx="${i}">✕</button></div>`).join('')}
    <button class="btn ghost wide" id="dAdd">+ Adicionar correção</button>
    ${S.words ? '<button class="btn wide" id="dApply">Aplicar nas legendas deste vídeo</button>' : ''}
    <button class="chip" id="dBack">← Voltar para as legendas</button>`, b => {
    on(b, '[data-d0]', 'change', el => { D[+el.dataset.d0][0] = el.value.trim(); saveCfg(); });
    on(b, '[data-d1]', 'change', el => { D[+el.dataset.d1][1] = el.value.trim(); saveCfg(); });
    on(b, '[data-dx]', 'click', el => { D.splice(+el.dataset.dx, 1); saveCfg(); openDict(); });
    b.querySelector('#dAdd').onclick = () => { D.push(['', '']); saveCfg(); openDict(); };
    on(b, '#dApply', 'click', () => { const n = applyDict(S.words); commit(); toast(n ? `${n} correção(ões) aplicada(s).` : 'Nada para corrigir com o dicionário.'); });
    b.querySelector('#dBack').onclick = () => openCaps('edit');
  });
}

/* ---------- corte limpo ---------- */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const FILLERS = new Set(['ha', 'ah', 'ahn', 'hum', 'hmm', 'hm', 'uh', 'eh', 'er', 'ee', 'eee', 'aa', 'aaa', 'uhm', 'ahm']);
function retakeRanges() {
  const w = S.words.filter(x => !x.hide), n = w.map(x => norm(x.text)), rs = []; let rep = 0, fil = 0;
  for (let i = 0; i < w.length - 1; i++) {
    if (!n[i]) continue;
    if (FILLERS.has(n[i]) || (n[i] === 'e' && w[i].t1 - w[i].t0 > 0.55)) { rs.push({ s: w[i].t0 - 0.02, e: w[i].t1 + 0.02 }); fil++; continue; }
    if (n[i] === n[i + 1] && n[i].length >= 2) { rs.push({ s: w[i].t0 - 0.03, e: w[i + 1].t0 - 0.03 }); rep++; continue; }
    let hit = -1;
    for (let j = i + 2; j < Math.min(i + 16, w.length - 1); j++) {
      if (w[j].t0 - w[i].t0 > 14) break;
      if (n[j] !== n[i] || n[j + 1] !== n[i + 1]) continue;
      const three = j + 2 < w.length && i + 2 < j && n[j + 2] === n[i + 2];
      if (three || (j - i <= 6 && (n[i] + n[i + 1]).length >= 7)) { hit = j; break; }
    }
    if (hit > 0) { rs.push({ s: w[i].t0 - 0.03, e: w[hit].t0 - 0.03 }); rep++; i = hit - 1; }
  }
  return { rs, rep, fil };
}
async function cleanCut() {
  if (!await ensureWords()) return null;
  const before = total;
  const p = pauseRanges(0.35, 0.35, 0.08), r = retakeRanges();
  const np = overlapKept(p).n;
  if (!removeRanges([...p, ...r.rs])) { toast('Nada para cortar.'); return null; }
  // sobras curtas sem nenhuma palavra dentro (restos de um recomeço) também saem
  const kept = S.segs.filter(g => g.e - g.s >= 0.8 || S.words.some(w => { const m = (w.t0 + w.t1) / 2; return !w.hide && m >= g.s && m <= g.e; }));
  if (kept.length) S.segs = kept;
  return { pausas: np, rep: r.rep, fil: r.fil, before };
}

/* ---------- legendas ---------- */
function buildGroups() {
  groups = []; visW = [];
  if (!S.words) return;
  const N = S.caps.n || CAPSTYLES[S.caps.style].n, maxC = N * 9, vis = [];
  for (const w of S.words) {
    if (!w.text || w.hide) continue;
    const mid = (w.t0 + w.t1) / 2, i = S.segs.findIndex(g => mid >= g.s && mid <= g.e);
    if (i < 0) continue;
    const g = S.segs[i], o0 = offs[i] + Math.max(w.t0, g.s) - g.s, o1 = offs[i] + Math.min(w.t1, g.e) - g.s;
    const so = S.caps.off || 0;                 // sincronia geral das legendas
    vis.push({ w, text: w.text, o0: Math.max(0, o0 + so), o1: Math.max(o1 + so, o0 + so + 0.04) });
  }
  visW = vis;
  let cur = null, chars = 0;
  for (const v of vis) {
    const prev = cur && cur.ws[cur.ws.length - 1];
    const brk = !cur || cur.ws.length >= N || chars + v.text.length > maxC && cur.ws.length > 0 || v.o0 - prev.o1 > 0.5 ||
      /[.!?…]$/.test(prev.text) || (/[,;:]$/.test(prev.text) && cur.ws.length >= 2);
    if (brk) { cur = { ws: [], o0: v.o0, o1: v.o1 }; groups.push(cur); chars = 0; }
    cur.ws.push(v); cur.o1 = v.o1; chars += v.text.length + 1;
  }
  for (let k = 0; k < groups.length; k++) {
    const nx = groups[k + 1];
    groups[k].o1 = nx && nx.o0 - groups[k].o1 < 0.45 ? nx.o0 : groups[k].o1 + 0.2;
  }
}
let gi = 0;
function groupAt(o) {
  if (!groups.length) return null;
  if (gi >= groups.length || o < groups[gi].o0) gi = 0;
  while (gi < groups.length - 1 && o >= groups[gi].o1) gi++;
  const g = groups[gi];
  return o >= g.o0 && o < g.o1 ? g : null;
}
const lum = c => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
const SANS = 'Montserrat, system-ui, sans-serif', SERIF = '"Playfair Display", Georgia, serif';

let capBox = null, capDrag = false;
function drawCaps(c, W, H, o) {
  capBox = null;
  if (!S.caps.on) return;
  const g = groupAt(o); if (!g) return;
  const st = S.caps.style, u = W / 1080, col = S.caps.color;
  const fs = S.caps.size * u * (st === 'impacto' ? 1.5 : 1);
  const up = st === 'karaoke' || st === 'marcador' || st === 'impacto';
  const its = g.ws.map(x => ({ t: up ? x.text.toUpperCase() : x.text, o0: x.o0 }));
  let ai = 0; for (let k = 0; k < its.length; k++) if (o >= its[k].o0) ai = k;
  const fontOf = line => st === 'elegante' && line === 1 ? `italic 700 ${fs * 1.12}px ${SERIF}` : `${st === 'classica' ? 600 : 800} ${fs}px ${SANS}`;
  const sp = fs * 0.27, maxW = W * 0.88;
  // quebra em linhas
  let lines = [[]];
  if (st === 'elegante' && its.length >= 2) { const cut = Math.floor(its.length / 2); lines = [its.slice(0, cut), its.slice(cut)]; }
  else {
    c.font = fontOf(0); let w = 0;
    for (const it of its) {
      const tw = c.measureText(it.t).width;
      if (w + tw > maxW && lines[lines.length - 1].length) { lines.push([]); w = 0; }
      lines[lines.length - 1].push(it); w += tw + sp;
    }
  }
  const lh = fs * 1.2, cy = H * S.caps.y;
  capBox = [W * 0.04, cy - lines.length * lh / 2 - fs * .3, W * 0.92, lines.length * lh + fs * .6];
  if (capDrag && !exporting) { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2 * u + 1; c.setLineDash([8 * u + 2, 6 * u + 2]); c.strokeRect(...capBox); c.restore(); }
  c.save(); c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
  if (st === 'impacto') { const a = Math.min(1, (o - g.o0) / 0.12), k = 0.82 + 0.18 * a; c.translate(W / 2, cy); c.scale(k, k); c.translate(-W / 2, -cy); }
  let idx = 0;
  lines.forEach((ln, li) => {
    c.font = fontOf(li);
    const ws = ln.map(it => c.measureText(it.t).width);
    const lw = ws.reduce((a, b) => a + b, 0) + sp * (ln.length - 1);
    let x = (W - lw) / 2; const y = cy + (li - (lines.length - 1) / 2) * lh;
    if (st === 'classica') { c.fillStyle = 'rgba(0,0,0,.62)'; rr(c, x - fs * .35, y - lh / 2, lw + fs * .7, lh, fs * .22); c.fill(); }
    ln.forEach((it, k) => {
      const act = idx === ai;
      if (st === 'marcador' && act) { c.fillStyle = col; rr(c, x - fs * .14, y - fs * .58, ws[k] + fs * .28, fs * 1.16, fs * .2); c.fill(); }
      if (st === 'karaoke' || st === 'impacto' || (st === 'marcador' && !act)) { c.strokeStyle = '#000'; c.lineWidth = fs * 0.2; c.strokeText(it.t, x, y); }
      if (st === 'elegante') { c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = fs * .22; c.shadowOffsetY = fs * .04; }
      c.fillStyle = st === 'marcador' ? (act ? (lum(col) > .6 ? '#111' : '#fff') : '#fff')
        : st === 'elegante' ? (li === 1 ? col : '#fff')
          : st === 'classica' ? '#fff' : (act ? col : '#fff');
      c.fillText(it.t, x, y);
      x += ws[k] + sp; idx++;
    });
  });
  c.restore();
}

/* ---------- textos ---------- */
function drawTexts(c, W, H, o) {
  const u = W / 1080;
  for (const t of S.texts) {
    t._box = null;
    if (o < t.t0 || o >= t.t1) continue;
    if (t.kind === 'lt') { drawLT(c, W, H, o, t); continue; }
    if (t.kind === 'fx') { drawFX(c, W, H, o, t); continue; }
    if (t.kind === 'img' || t.kind === 'aud') continue;
    const fs = t.size * u, lines = t.text.split('\n'), lh = fs * 1.28;
    c.save(); c.font = `800 ${fs}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const a = Math.min(1, (o - t.t0) / 0.15), cx = t.x * W, cy = t.y * H;
    c.globalAlpha = a; c.translate(cx, cy); c.scale(0.9 + 0.1 * a, 0.9 + 0.1 * a); c.translate(-cx, -cy);
    let bw = 0;
    lines.forEach((ln, k) => {
      const y = cy + (k - (lines.length - 1) / 2) * lh, w = c.measureText(ln).width; bw = Math.max(bw, w);
      if (t.style === 'faixa') { c.fillStyle = t.color; rr(c, cx - w / 2 - fs * .3, y - lh / 2 + fs * .03, w + fs * .6, lh - fs * .06, fs * .18); c.fill(); c.fillStyle = lum(t.color) > .6 ? '#111' : '#fff'; }
      else if (t.style === 'contorno') { c.strokeStyle = t.color; c.lineWidth = fs * .22; c.strokeText(ln, cx, y); c.fillStyle = lum(t.color) > .6 ? '#111' : '#fff'; }
      else { c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = fs * .25; c.fillStyle = t.color; }
      c.fillText(ln, cx, y);
    });
    c.restore();
    const bh = lines.length * lh;
    t._box = [cx - bw / 2 - fs * .4, cy - bh / 2, bw + fs * .8, bh];
    if (selText === t.id && !exporting) { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2 * u + 1; c.setLineDash([8 * u + 2, 6 * u + 2]); c.strokeRect(...t._box); c.restore(); }
  }
}

/* ---------- motion (estilo notícia preto e vermelho; textos sempre tirados da fala) ---------- */
const MX = { red: '#FF4A3A', red2: '#E83426', salmon: '#F69680', white: '#F5F2EE', gray: '#C8BEBA', card: '#1E1817', bg: '#0A0909' };
const FXS = {
  titulo: ['Título numerado', 'Número "01 / 05", título grande e subtítulo em itálico no topo'],
  doodle: ['Palavra rabiscada', 'Uma palavra de impacto com rabisco à mão "fervendo"'],
  mural: ['Mural de manchetes', 'Até 4 etiquetas inclinadas que entram quando são ditas'],
  vidro: ['Texto 3D', 'Frase-síntese em letras 3D vermelhas com brilho'],
  anel: ['Zoom com anel', 'Anel vermelho que se expande e empurra o zoom na frase de virada'],
  cam: ['Câmera em card', 'O vídeo vira um card "CAM · 01" sobre fundo escuro com brilho vermelho'],
  contador: ['Contador', 'Número subindo do zero até o valor falado (R$, %, mil, milhões)'],
  grafico: ['Gráfico', 'Barras crescendo a cada número falado, com o valor em destaque'],
  cta: ['Card de chamada', 'Card de vidro com título, botão "Saiba Mais", selos e cronômetro regressivo'],
  lista: ['Lista com checks', 'Card "Você vai aprender" com itens sendo marcados um a um'],
  tilt: ['Vídeo 3D inclinado', 'O vídeo inclina num card com anel girando e etiquetas flutuando'],
};
const STOP = new Set('a o as os um uma uns umas de da do das dos em na no nas nos por para pra com sem que e é ou se mas mais muito muita já não sim eu tu ele ela nós vós eles elas me te lhe isso isto esse essa este esta aquele aquela aqui ali lá então tá né foi ser ter tem vai vou ao aos à às pelo pela pelos pelas seu sua seus suas meu minha nosso nossa também como quando onde porque porquê qual quais quem'.split(' '));
const clean = w => w.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, '');
const easeBack = p => { p = clamp(p, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const smooth = p => { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); };
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const wordsIn = (a, b) => visW.filter(v => v.o0 >= a - 0.05 && v.o0 < b);
function fitFont(c, txt, weight, size, maxW, fam = SANS) {
  let f = size; c.font = `${weight} ${f}px ${fam}`;
  while (f > 20 && c.measureText(txt).width > maxW) { f -= 2; c.font = `${weight} ${f}px ${fam}`; }
  return f;
}
const logoOff = (W, H) => { if (!logoReady()) return 0; const [, y, , h] = logoRect(W, H); return y < H * 0.18 ? y + h + Math.min(W, H) * 0.02 - Math.min(W, H) * 0.035 : 0; };
function fxFade(o, t, inD = 0.25, outD = 0.3) { return clamp(Math.min((o - t.t0) / inD, (t.t1 - o) / outD), 0, 1); }

/* zoom de empurrão do efeito "anel" */
function fxZoom(o) {
  let z = 1;
  for (const t of S.texts) if (t.kind === 'fx' && t.fx === 'anel' && o >= t.t0 && o < t.t0 + 1.4) {
    const p = (o - t.t0) / 1.4; z *= 1 + 0.45 * Math.sin(Math.PI * smooth(p));
  }
  return z;
}
/* layout "câmera em card": encolhe o quadro já desenhado para dentro de um card */
let camCv = null;
function camLayout(W, H, o) {
  const t = S.texts.find(t => t.kind === 'fx' && t.fx === 'cam' && o >= t.t0 && o < t.t1); if (!t) return;
  const k = Math.min(W, H) / 1080, d = o - t.t0, r = t.t1 - o;
  const pin = smooth(d / 0.45), pout = smooth(r / 0.45), m = Math.min(pin, pout), pop = d < 0.6 ? easeBack(d / 0.6) : 1;
  const top = 330 * k + logoOff(W, H), cw0 = 800 * k, ch = Math.min(H - top - 60 * k, cw0 * H / W), cw = Math.min(cw0, ch * W / H), cx = (W - cw) / 2, cy = top;
  const sc = 0.86 + 0.14 * pop;
  const x = cx + (cw - cw * sc) / 2, y = cy + (ch - ch * sc) / 2, w = cw * sc, h = ch * sc;
  const X = x * m, Y = y * m, Wd = W + (w - W) * m, Hd = H + (h - H) * m;
  if (!camCv) camCv = document.createElement('canvas');
  if (camCv.width !== W || camCv.height !== H) { camCv.width = W; camCv.height = H; }
  const cc = camCv.getContext('2d'); cc.drawImage(cv, 0, 0);
  ctx.save();
  ctx.fillStyle = MX.bg; ctx.fillRect(0, 0, W, H);
  for (const [gx, gy, gr] of [[0, H * .5, W * .9], [W * .6, H, W * 1.1]]) {
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr); g.addColorStop(0, 'rgba(185,28,20,.55)'); g.addColorStop(1, 'rgba(185,28,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const rad = 40 * k * m;
  ctx.save(); rr(ctx, X, Y, Wd, Hd, rad); ctx.clip();
  // mantém o vídeo inteiro no card (corta só o excesso de proporção)
  const s2 = Math.max(Wd / W, Hd / H), sw = Wd / s2, sh = Hd / s2;
  ctx.drawImage(camCv, (W - sw) / 2, (H - sh) * 0.4, sw, sh, X, Y, Wd, Hd); ctx.restore();
  ctx.strokeStyle = MX.red; ctx.lineWidth = 3 * k + 1; ctx.shadowColor = MX.red; ctx.shadowBlur = 24 * k * m;
  rr(ctx, X, Y, Wd, Hd, rad); ctx.globalAlpha = m; ctx.stroke(); ctx.shadowBlur = 0;
  // etiqueta CAM · 01
  const px = X + 26 * k, py = Y + 26 * k; ctx.font = `700 ${28 * k}px ui-monospace, monospace`;
  const lbl = t.text || 'CAM · 01', lw = ctx.measureText(lbl).width + 70 * k;
  ctx.fillStyle = 'rgba(10,9,9,.8)'; rr(ctx, px, py, lw, 50 * k, 25 * k); ctx.fill();
  if (Math.floor(o * 1.6) % 2 === 0) { ctx.fillStyle = MX.red; ctx.beginPath(); ctx.arc(px + 26 * k, py + 25 * k, 9 * k, 0, 7); ctx.fill(); }
  ctx.fillStyle = MX.white; ctx.textBaseline = 'middle'; ctx.fillText(lbl, px + 46 * k, py + 26 * k);
  ctx.restore();
}

function drawFX(c, W, H, o, t) {
  const k = Math.min(W, H) / 1080, d = o - t.t0, a = fxFade(o, t), up = s2 => (s2 || '').toUpperCase();
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'center';
  let box = null;
  if (t.fx === 'titulo') {
    const off = logoOff(W, H);
    c.translate(0, off);
    const g = c.createLinearGradient(0, -off, 0, 380 * k); g.addColorStop(0, `rgba(10,9,9,${.8 * a})`); g.addColorStop(1, 'rgba(10,9,9,0)');
    c.fillStyle = g; c.fillRect(0, -off, W, 380 * k + off);
    c.globalAlpha = a;
    c.font = `700 ${28 * k}px ui-monospace, monospace`; c.fillStyle = MX.red;
    if ('letterSpacing' in c) c.letterSpacing = `${6 * k}px`;
    const pad = n => String(n).padStart(2, '0');
    c.fillText(`${pad(t.n || 1)}  /  ${pad(t.N || 1)}`, W / 2, 78 * k);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    const sc = 0.92 + 0.08 * easeBack(d / 0.5);
    c.save(); c.translate(W / 2, 190 * k); c.scale(sc, sc);
    const f = fitFont(c, up(t.text), 900, 104 * k, 980 * k); c.fillStyle = MX.white; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 12 * k;
    c.fillText(up(t.text), 0, 0); c.restore();
    if (t.sub) { c.globalAlpha = a * clamp((d - 0.2) / 0.3, 0, 1); fitFont(c, t.sub, 'italic 700', 50 * k, 960 * k, SERIF); c.fillStyle = MX.salmon; c.fillText(t.sub, W / 2, 268 * k); }
    box = [40 * k, 40 * k + off, W - 80 * k, 250 * k];
  } else if (t.fx === 'doodle') {
    const y = t.y * H, sc = easeBack(d / 0.35);
    c.globalAlpha = a; c.save(); c.translate(t.x * W, y); c.scale(sc, sc);
    const f = fitFont(c, up(t.text), 'italic 900', 150 * k, 900 * k), tw = c.measureText(up(t.text)).width;
    c.fillStyle = MX.white; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 16 * k; c.fillText(up(t.text), 0, f * 0.35); c.shadowBlur = 0;
    // rabisco redesenhado 8x por segundo (efeito "fervendo")
    const seed = Math.floor(o * 8), rx = tw / 2 + 50 * k, ry = f * 0.85;
    c.strokeStyle = MX.salmon; c.lineWidth = 8 * k; c.lineCap = 'round'; c.lineJoin = 'round';
    const draw = Math.min(1, d / 0.5);
    c.beginPath();
    for (let i = 0; i <= 44 * draw; i++) {
      const an = -Math.PI * .6 + i / 40 * Math.PI * 2, j = 1 + (rnd(seed * 50 + i) - .5) * .08;
      c.lineTo(Math.cos(an) * rx * j, Math.sin(an) * ry * j);
    }
    c.stroke();
    for (let i = 0; i < 3; i++) {
      const an = -Math.PI * (.62 + i * .12), r1 = rx + 20 * k, r2 = rx + (60 + rnd(seed + i) * 20) * k;
      c.beginPath(); c.moveTo(Math.cos(an) * r1, Math.sin(an) * r1 * .8); c.lineTo(Math.cos(an) * r2, Math.sin(an) * r2 * .8); c.stroke();
    }
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const x = -tw / 2 + tw * i / 20; c.lineTo(x, ry + 26 * k + Math.sin(i * 1.4 + seed) * 9 * k); }
    c.stroke(); c.restore();
    box = [t.x * W - rx, y - ry, rx * 2, ry * 2 + 40 * k];
  } else if (t.fx === 'mural') {
    const tags = (t.items && t.items.length ? t.items : (t.text || '').split('|').map(x => ({ text: x.trim() }))).filter(x => x.text).slice(0, 4);
    const cols = [[MX.white, '#111'], [MX.red2, '#fff'], [MX.card, MX.white], [MX.salmon, '#1a0a08']];
    tags.forEach((tg, i) => {
      const at = tg.o != null ? tg.o : t.t0 + i * 0.5, p = (o - at) / 0.35;
      if (o < at) return;
      const e = easeBack(p), y = t.y * H + i * 118 * k, side = i % 2 ? 1 : -1, rot = (i % 2 ? 3 : -3) * Math.PI / 180;
      c.save(); c.globalAlpha = a * clamp(p * 2, 0, 1);
      c.translate(W / 2 + side * 60 * k + side * (1 - e) * 500 * k, y); c.rotate(rot); const sc = 1.25 - 0.25 * e; c.scale(sc, sc);
      const f = fitFont(c, up(tg.text), 900, 60 * k, 820 * k), tw = c.measureText(up(tg.text)).width;
      c.fillStyle = cols[i][0]; c.fillRect(-tw / 2 - 28 * k, -f * .85, tw + 56 * k, f * 1.3);
      c.fillStyle = cols[i][1]; c.textBaseline = 'middle'; c.fillText(up(tg.text), 0, -f * .2);
      c.restore();
    });
    box = [80 * k, t.y * H - 60 * k, W - 160 * k, 118 * k * Math.max(1, tags.length)];
  } else if (t.fx === 'vidro') {
    const y = t.y * H, sc = 0.7 + 0.3 * easeBack(d / 0.45), lines = [up(t.text), up(t.sub)].filter(Boolean);
    c.globalAlpha = a; c.save(); c.translate(t.x * W, y); c.scale(sc, sc);
    lines.forEach((ln, li) => {
      const f = fitFont(c, ln, 900, (li ? 96 : 130) * k, 960 * k), yy = li * f * 1.1 + (li ? 30 * k : 0);
      for (let L = 14; L > 0; L--) { c.fillStyle = `rgb(${40 + L * 3},${8 + L},${6 + L})`; c.fillText(ln, L * 1.3 * k, yy + L * 1.7 * k); }
      const g = c.createLinearGradient(0, yy - f * .8, 0, yy + f * .1);
      g.addColorStop(0, MX.salmon); g.addColorStop(.5, MX.red); g.addColorStop(1, '#8e130c');
      c.shadowColor = 'rgba(255,74,58,.6)'; c.shadowBlur = 30 * k; c.fillStyle = g; c.fillText(ln, 0, yy); c.shadowBlur = 0;
      c.save(); c.beginPath(); c.rect(-W, yy - f * .8, W * 2, f * .22); c.clip(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillText(ln, 0, yy); c.restore();
    });
    c.restore();
    box = [80 * k, y - 140 * k, W - 160 * k, 280 * k];
  } else if (t.fx === 'anel') {
    const p = clamp(d / 0.9, 0, 1), R = 170 * k + (1600 * k - 170 * k) * easeOut(p), cx = W / 2, cy = H * 0.42;
    if (p < 1) { c.globalAlpha = (1 - p) * a; c.strokeStyle = MX.red; c.lineWidth = 16 * k; c.shadowColor = MX.red; c.shadowBlur = 40 * k; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke(); c.shadowBlur = 0; }
    if (t.text) {
      const q = clamp((d - 0.35) / 0.3, 0, 1); c.globalAlpha = a * q;
      c.save(); c.translate(W / 2, t.y * H); const s3 = 0.9 + 0.1 * easeBack(q); c.scale(s3, s3);
      fitFont(c, up(t.text), 900, 92 * k, 960 * k); c.fillStyle = MX.white; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 18 * k; c.fillText(up(t.text), 0, 0); c.restore();
    }
    box = [80 * k, t.y * H - 90 * k, W - 160 * k, 120 * k];
  } else if (t.fx === 'contador') box = drawCounter(c, W, H, o, t, k, a);
  else if (t.fx === 'grafico') box = drawChart(c, W, H, o, t, k, a);
  else if (t.fx === 'cta') box = drawCTA(c, W, H, o, t, k, a);
  else if (t.fx === 'lista') box = drawList(c, W, H, o, t, k, a);
  else if (PRO[t.fx]) box = drawPro(c, W, H, o, t, k, a);
  else if (t.fx === 'cam') {
    box = null;
  }
  c.restore();
  t._box = box;
  if (box && selText === t.id && !exporting) { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2 * k + 1; c.setLineDash([8 * k + 2, 6 * k + 2]); c.strokeRect(...box); c.restore(); }
}

/* escolhas automáticas a partir da fala */
function blocksFromSpeech() {
  const B = []; let cur = null;
  for (let i = 0; i < visW.length; i++) {
    const v = visW[i], prev = visW[i - 1], gap = prev ? v.o0 - prev.o1 : 9;
    const end = /[.!?…]$/.test(prev ? prev.text : '');
    if (!cur || (cur.ws.length && v.o0 - cur.o0 > 6 && (gap > 0.45 || end)) || v.o0 - (cur ? cur.o0 : 0) > 14) { cur = { ws: [], o0: v.o0 }; B.push(cur); }
    cur.ws.push(v); cur.o1 = v.o1;
  }
  // junta blocos muito curtos com o anterior
  for (let i = B.length - 1; i > 0; i--) if (B[i].o1 - B[i].o0 < 3) { B[i - 1].ws.push(...B[i].ws); B[i - 1].o1 = B[i].o1; B.splice(i, 1); }
  return B;
}
const firstPhrase = (ws, n) => { const out = []; for (const w of ws) { out.push(clean(w.text)); if (out.length >= n || /[.!?,;:…]$/.test(w.text)) break; } return out.filter(Boolean).join(' '); };
const keyWords = ws => ws.filter(w => { const c2 = clean(w.text).toLowerCase(); return c2.length >= 5 && !STOP.has(c2); });
function autoMotion() {
  if (!visW.length) return false;
  S.texts = S.texts.filter(t => t.kind !== 'fx');
  const B = blocksFromSpeech(), N = Math.min(B.length, 9), add = t => S.texts.push({ id: 'f' + Math.random().toString(36).slice(2, 9), kind: 'fx', x: 0.5, y: 0.66, ...t });
  const cycle = ['doodle', 'destaque', 'mural', 'palavras', 'vidro', 'impacto', 'anel'];
  add({ fx: 'progresso', text: '', t0: 0, t1: total, y: 0.02, c1: cfg.proColor || MX.red });
  add({ fx: 'cam', text: 'CAM · 01', t0: 0, t1: Math.min(total, Math.max(3.5, B[0] ? B[0].o1 * 0.5 : 4)) });
  B.slice(0, N).forEach((b, i) => {
    const ttl = firstPhrase(b.ws, 4), rest = b.ws.slice(ttl.split(' ').length);
    add({ fx: 'titulo', text: ttl, sub: firstPhrase(rest, 5), n: i + 1, N, t0: b.o0, t1: Math.min(b.o0 + 3.2, b.o1), y: 0.1 });
    const kw = keyWords(b.ws).filter(w => w.o0 > b.o0 + 3.3), kind = cycle[i % cycle.length];
    if (!kw.length) return;
    if (kind === 'destaque') { const w0 = kw[0], idx = b.ws.indexOf(w0), seg = b.ws.slice(Math.max(0, idx - 2), idx + 4), key = seg.filter(w => keyWords([w]).length).reduce((m2, w2) => clean(w2.text).length > clean(m2.text).length ? w2 : m2, w0);
      add({ fx: 'destaque', text: seg.map(w => clean(w.text)).join(' '), sub: clean(key.text), t0: seg[0].o0, t1: Math.min(b.o1, seg[seg.length - 1].o1 + 1.5), y: 0.66 }); }
    else if (kind === 'palavras') { const idx = b.ws.indexOf(kw[0]), seg = b.ws.slice(idx, idx + 6), items = seg.map(w => ({ text: clean(w.text), o: w.o0 })).filter(x => x.text);
      if (items.length) add({ fx: 'palavras', text: items.map(x => x.text).join(' '), items, t0: items[0].o - 0.05, t1: Math.min(b.o1, items[items.length - 1].o + 1), y: 0.62 }); }
    else if (kind === 'impacto') { const w = kw.reduce((m2, w2) => clean(w2.text).length > clean(m2.text).length ? w2 : m2); add({ fx: 'impacto', text: clean(w.text), t0: w.o0, t1: Math.min(b.o1, w.o0 + 1.3), y: 0.5 }); }
    else if (kind === 'doodle') { const w = kw.reduce((m2, w2) => clean(w2.text).length > clean(m2.text).length ? w2 : m2); add({ fx: 'doodle', text: clean(w.text), t0: w.o0, t1: Math.min(b.o1, w.o0 + 1.8) }); }
    else if (kind === 'mural') { const seen = new Set(), items = []; for (const w of kw) { const c2 = clean(w.text); if (!seen.has(c2.toLowerCase())) { seen.add(c2.toLowerCase()); items.push({ text: c2, o: w.o0 }); } if (items.length === 4) break; }
      add({ fx: 'mural', items, text: items.map(x => x.text).join(' | '), t0: items[0].o, t1: Math.min(b.o1, items[items.length - 1].o + 2), y: 0.62 }); }
    else if (kind === 'vidro') {
      const sents = []; let cs = [];
      for (const w of b.ws) { cs.push(w); if (/[.!?…]$/.test(w.text)) { sents.push(cs); cs = []; } }
      if (cs.length) sents.push(cs);
      const cand = sents.filter(x => x.length >= 2 && x[0].o0 > b.o0 + 3.3).sort((p2, q2) => p2.length - q2.length)[0] || sents[sents.length - 1];
      const ws2 = cand.slice(0, 6), ci = ws2.findIndex(w => /,$/.test(w.text)), cut = ci >= 0 && ci < ws2.length - 1 ? ci + 1 : Math.min(2, ws2.length);
      add({ fx: 'vidro', text: ws2.slice(0, cut).map(w => clean(w.text)).join(' '), sub: ws2.slice(cut).map(w => clean(w.text)).join(' '),
        t0: Math.max(ws2[0].o0, b.o0 + 3.3), t1: Math.min(total, ws2[ws2.length - 1].o1 + 1.5), y: 0.7 }); }
    else { const w = kw[0], idx = b.ws.indexOf(w); add({ fx: 'anel', text: b.ws.slice(idx, idx + 3).map(x => clean(x.text)).join(' '), t0: w.o0, t1: Math.min(b.o1, w.o0 + 2.2), y: 0.68 }); }
  });
  autoNumbers();
  return true;
}

function openMotion(id) {
  pause();
  const t = id && S.texts.find(t => t.id === id);
  if (!t) {
    const n = S.texts.filter(x => x.kind === 'fx').length;
    sheet('Motion', `<p>Efeitos no estilo de notícia preto e vermelho. Os textos vêm da sua fala (dá para editar).</p>
      <button class="btn wide" id="mxAuto">Estilo notícia automático</button>
      <button class="btn ghost wide" id="mxNum">Só números e gráficos da fala</button>
      ${S.words ? '' : '<p class="note">Para o automático, gere as legendas primeiro (Legendas → Gerar). Ele precisa saber o que foi falado.</p>'}
      <p class="note">Ou adicione um efeito no ponto da agulha:</p>
      <div class="grid2">${Object.entries(FXS).map(([k2, v]) => `<button class="sty" data-fxa="${k2}"><span style="font-size:13px">${v[0]}</span><small>${v[1]}</small></button>`).join('')}</div>
      ${n ? `<button class="btn danger wide" id="mxClr">Remover os ${n} efeitos</button>` : ''}`, b => {
      b.querySelector('#mxAuto').onclick = () => {
        if (!S.words) return toast('Gere as legendas primeiro: o automático usa as palavras da fala.', 4500);
        if (!autoMotion()) return toast('Não encontrei fala suficiente para montar os efeitos.', 4000);
        commit(); closeSheet(); seekOut(0); toast(`Pronto: ${S.texts.filter(x => x.kind === 'fx').length} efeitos montados com a sua fala. Toque ▶ para ver.`, 4500);
      };
      b.querySelector('#mxNum').onclick = () => {
        if (!S.words) return toast('Gere as legendas primeiro: o app precisa saber os números falados.', 4500);
        S.texts = S.texts.filter(x => !(x.kind === 'fx' && (x.fx === 'contador' || x.fx === 'grafico')));
        const n = autoNumbers(); if (!n) return toast('Não encontrei números na fala.', 4000);
        commit(); closeSheet(); toast(`${n} ${n > 1 ? 'contadores/gráficos montados' : 'contador/gráfico montado'} com os números que você falou.`, 4500);
      };
      on(b, '[data-fxa]', 'click', el => {
        const fx = el.dataset.fxa, t0 = Math.min(curOut, Math.max(0, total - 0.5)), ws = wordsIn(t0, t0 + 3).map(w => clean(w.text)).filter(Boolean);
        const kw = ws.filter(w => w.length >= 5 && !STOP.has(w.toLowerCase()));
        const nums = spokenNumbers().filter(n2 => n2.o0 >= t0 - 0.3 && n2.o0 < t0 + 8);
        const nt = { id: 'f' + Date.now(), kind: 'fx', fx, x: 0.5, y: { titulo: 0.1, mural: 0.62, vidro: 0.7, anel: 0.68, doodle: 0.66, cam: 0.5 }[fx], t0,
          t1: Math.min(total, t0 + ({ cam: 5, titulo: 3.2, mural: 3.5 }[fx] || 2.2)), n: 1, N: 1,
          text: fx === 'cam' ? 'CAM · 01' : fx === 'doodle' ? (kw.sort((p2, q2) => q2.length - p2.length)[0] || ws[0] || 'IMPACTO') : fx === 'mural' ? (kw.slice(0, 4).join(' | ') || 'MANCHETE') : ws.slice(0, fx === 'titulo' ? 4 : 3).join(' ') || 'SEU TEXTO',
          sub: fx === 'titulo' ? ws.slice(4, 9).join(' ') : '' };
        if (fx === 'cta') Object.assign(nt, { text: 'Aula gratuita', chip: 'Acesso liberado', btn: 'Saiba Mais', badge: 'Corre!', timer: 600, timerLbl: 'Restam', y: 0.8, c1: cfg.ctaColor || OR, t1: Math.min(total, t0 + 5) });
        if (fx === 'lista') Object.assign(nt, { text: 'Você vai aprender', sub: 'Primeiro item | Segundo item | Terceiro item', y: 0.78, c1: cfg.ctaColor || OR, t1: Math.min(total, t0 + 4.5) });
        if (fx === 'tilt') Object.assign(nt, { text: 'Legendas | Zoom | Edição dinâmica', c1: cfg.ctaColor || OR, t1: Math.min(total, t0 + 4) });
        if (fx === 'contador' || fx === 'grafico') { nt.text = fx === 'contador' ? (nums[0] ? nums[0].shown : '100') : (nums.length >= 2 ? nums.slice(0, 5).map(n2 => n2.shown).join(' | ') : '10 | 25 | 40'); nt.sub = nums[0] ? nums[0].label : ''; nt.y = 0.68; }
        if (PRO_DEF[fx]) { const dd = PRO_DEF[fx](ws, t0, kw), dur = dd.dur; delete dd.dur; Object.assign(nt, dd); if (dur) nt.t1 = Math.min(total, t0 + dur); nt.c1 = cfg.proColor || MX.red; }
        S.texts.push(nt); commit(); openMotion(nt.id);
      });
      const clr = b.querySelector('#mxClr'); if (clr) clr.onclick = () => { S.texts = S.texts.filter(x => x.kind !== 'fx'); selText = null; commit(); openMotion(); };
    });
    return;
  }
  selText = t.id; dirty = true;
  if (curOut < t.t0 + 0.3 || curOut >= t.t1) seekOut(Math.min(t.t0 + (t.fx === 'titulo' ? 0.8 : 0.6), t.t1 - 0.05));
  const hasSub = ['titulo', 'vidro', 'contador', 'grafico', 'lista', 'destaque', 'citacao', 'plantao', 'local', 'abertura'].includes(t.fx), orange = ['cta', 'lista', 'tilt'].includes(t.fx) || !!PRO[t.fx];
  const PH = { palavras: 'Frase (cada palavra entra de uma vez)', destaque: 'Frase', citacao: 'Frase da citação', impacto: 'Palavra de impacto', foco: 'Legenda do foco (opcional)', seta: 'Etiqueta da seta', plantao: 'Título', local: 'Lugar (ex.: São Luís)', reacoes: 'Emojis (ex.: ❤️ 🔥 👏)', abertura: 'Título da abertura' },
    PH2 = { destaque: 'Palavra destacada (vazio = a mais longa)', citacao: 'Quem falou (ex.: Fabio Huntter)', plantao: 'Linha de baixo (opcional)', local: 'Estado ou bairro (opcional)', abertura: 'Subtítulo (opcional)' };
  sheet(FXS[t.fx][0], `<p class="note">${FXS[t.fx][1]}</p>
    <input type="text" id="mxT" value="${esc(t.fx === 'grafico' && t.items ? t.items.map(x => x.text).join(' | ') : t.text || '')}" placeholder="${PH[t.fx] ? PH[t.fx] : t.fx === 'mural' || t.fx === 'tilt' ? 'Etiquetas separadas por |' : t.fx === 'cta' ? 'Título (ex.: Aula gratuita)' : t.fx === 'lista' ? 'Título (ex.: Você vai aprender)' : t.fx === 'contador' ? 'Número (ex.: R$ 176 MI, 30%, 1.500)' : t.fx === 'grafico' ? 'Valores separados por | (ex.: 10 | 25 | 40)' : 'Texto'}">
    ${hasSub ? `<input type="text" id="mxS" value="${esc(t.sub || '')}" placeholder="${PH2[t.fx] ? PH2[t.fx] : t.fx === 'lista' ? 'Itens separados por |' : t.fx === 'titulo' ? 'Subtítulo (opcional)' : t.fx === 'contador' || t.fx === 'grafico' ? 'Rótulo (ex.: moradores, investimento)' : 'Segunda linha (opcional)'}">` : ''}
    ${t.fx === 'titulo' ? `<div class="row"><label class="fld grow">Número<input type="number" id="mxN" min="1" max="99" value="${t.n || 1}"></label><label class="fld grow">De<input type="number" id="mxNN" min="1" max="99" value="${t.N || 1}"></label></div>` : ''}
    ${t.fx === 'cta' ? `<input type="text" id="mxC" value="${esc(t.chip || '')}" placeholder="Selo de cima (ex.: Acesso liberado)">
      <input type="text" id="mxBt" value="${esc(t.btn || '')}" placeholder="Texto do botão (ex.: Saiba Mais)">
      <input type="text" id="mxBd" value="${esc(t.badge || '')}" placeholder="Aviso no canto (ex.: Corre!) — opcional">
      <div class="row"><label class="fld grow">Cronômetro (minutos, 0 = sem)<input type="number" id="mxTm" min="0" max="99" value="${Math.round((t.timer || 0) / 60)}"></label></div>` : ''}
    ${t.fx === 'plantao' ? `<input type="text" id="mxTag" value="${esc(t.tag || 'PLANTÃO')}" placeholder="Selo (ex.: PLANTÃO, URGENTE, AGORA)">` : ''}
    ${t.fx === 'foco' ? range('mxR', 'Tamanho do círculo', 0.1, 0.5, 0.01, t.r || 0.26) : ''}
    ${t.fx === 'progresso' ? `<div class="row"><button class="chip${t.y < 0.5 ? ' on' : ''}" data-pg="0.02">No topo</button><button class="chip${t.y >= 0.5 ? ' on' : ''}" data-pg="0.98">Embaixo</button><button class="chip" id="mxPall">Vídeo todo</button></div>` : ''}
    ${orange ? `<p class="note">Cor</p><div class="row">${COLORS.concat([OR]).map(cl => `<button class="sw${cl === t.c1 ? ' on' : ''}" data-mc="${cl}" style="background:${cl}"></button>`).join('')}</div>` : ''}
    ${t.fx !== 'titulo' && t.fx !== 'cam' && t.fx !== 'tilt' ? '<p class="note">Dica: arraste o efeito no vídeo para mudar a altura.</p>' : ''}
    <p class="note" id="mxI"></p>
    <div class="row"><button class="chip" id="mxA">Começa na agulha</button><button class="chip" id="mxB">Termina na agulha</button></div>
    <button class="btn ghost wide" id="mxBack">Outros efeitos</button>
    <button class="btn danger wide" id="mxDel">Excluir efeito</button>`, b => {
    const info = () => b.querySelector('#mxI').textContent = `Aparece de ${fmtT(t.t0)} até ${fmtT(Math.min(t.t1, total))}`; info();
    const iT = b.querySelector('#mxT'), iS = b.querySelector('#mxS');
    iT.oninput = () => { t.text = iT.value; if (t.fx === 'mural' || t.fx === 'grafico' || t.fx === 'palavras') t.items = null; dirty = true; };
    on(b, '#mxTag', 'input', el => { t.tag = el.value; dirty = true; }); on(b, '#mxTag', 'change', () => commit());
    on(b, '#mxR', 'input', el => { t.r = +el.value; b.querySelector('#mxRV').textContent = el.value; dirty = true; }); on(b, '#mxR', 'change', () => commit());
    on(b, '[data-pg]', 'click', el => { t.y = +el.dataset.pg; commit(); openMotion(t.id); });
    on(b, '#mxPall', 'click', () => { t.t0 = 0; t.t1 = total; commit(); openMotion(t.id); }); iT.onchange = () => commit();
    if (iS) { iS.oninput = () => { t.sub = iS.value; dirty = true; }; iS.onchange = () => commit(); }
    on(b, '#mxN', 'change', el => { t.n = +el.value || 1; commit(); });
    for (const [id2, key] of [['#mxC', 'chip'], ['#mxBt', 'btn'], ['#mxBd', 'badge']]) { const el = b.querySelector(id2); if (el) { el.oninput = () => { t[key] = el.value; dirty = true; }; el.onchange = () => commit(); } }
    on(b, '#mxTm', 'change', el => { t.timer = Math.max(0, +el.value || 0) * 60; commit(); });
    on(b, '[data-mc]', 'click', el => { t.c1 = el.dataset.mc; if (PRO[t.fx]) cfg.proColor = t.c1; else cfg.ctaColor = t.c1; saveCfg(); commit(); openMotion(t.id); });
    on(b, '#mxNN', 'change', el => { t.N = +el.value || 1; commit(); });
    b.querySelector('#mxA').onclick = () => { if (curOut >= t.t1 - 0.2) t.t1 = Math.min(total, curOut + 2.5); t.t0 = Math.min(curOut, t.t1 - 0.2); if (t.items) t.items = null; commit(); info(); };
    b.querySelector('#mxB').onclick = () => { if (curOut <= t.t0 + 0.2) return toast('Mova a agulha para depois do começo.'); t.t1 = curOut; commit(); info(); };
    b.querySelector('#mxBack').onclick = () => { selText = null; openMotion(); };
    b.querySelector('#mxDel').onclick = () => { S.texts = S.texts.filter(x => x !== t); selText = null; commit(); closeSheet(); };
  });
}

/* ---------- números falados → contador e gráfico ---------- */
const NUM_WORDS = { dois: 2, duas: 2, três: 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quinhentos: 500 };
const fmtNum = (v, dec) => v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
function parseShown(s) {           // "R$ 176,5 MI" → { pre: 'R$ ', v: 176.5, dec: 1, suf: ' MI' }
  const m = String(s || '').match(/^(.*?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(.*)$/);
  if (!m) return null;
  return { pre: m[1], v: parseFloat(m[2].replace(/\./g, '') + (m[3] ? '.' + m[3] : '')), dec: m[3] ? m[3].length : 0, suf: m[4] };
}
/* acha números na fala: dígitos (176, 1.500, 2,5, 30%) e alguns por extenso, com "mil/milhões", "%", "R$/reais" */
function spokenNumbers() {
  const out = [];
  for (let i = 0; i < visW.length; i++) {
    const raw = visW[i].text, w = clean(raw), lw = w.toLowerCase();
    let v = null, dec = 0, pre = '', suf = '', used = 1;
    const dm = raw.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/);
    if (dm) { v = parseFloat(dm[1].replace(/\./g, '') + (dm[2] ? '.' + dm[2] : '')); dec = dm[2] ? dm[2].length : 0; if (/%/.test(raw)) suf = '%'; if (/R\$/.test(raw)) pre = 'R$ '; }
    else if (NUM_WORDS[lw] && i + 1 < visW.length && /^(mil|milh|bilh|por|reais|anos|pessoas|casas|famílias|vezes|dias|meses|metros|quilômetros|km)/i.test(clean(visW[i + 1].text))) v = NUM_WORDS[lw];
    if (v == null || !isFinite(v)) continue;
    const year = !pre && !suf && !dec && v >= 1900 && v <= 2100 && !/\./.test(raw);
    const prev = i ? clean(visW[i - 1].text) : '';
    if (/^R\$$/i.test(visW[i - 1] ? visW[i - 1].text.trim() : '') || /^R\$/.test(prev)) pre = 'R$ ';
    for (let j = i + 1; j < Math.min(visW.length, i + 4); j++) {
      const n = clean(visW[j].text).toLowerCase();
      if (/^mil$/.test(n)) { suf = ' MIL' + suf; used = j - i + 1; }
      else if (/^milh/.test(n)) { suf = ' MI' + suf; used = j - i + 1; }
      else if (/^bilh/.test(n)) { suf = ' BI' + suf; used = j - i + 1; }
      else if (n === 'por' && visW[j + 1] && /^cento/i.test(clean(visW[j + 1].text))) { suf += '%'; used = j - i + 2; break; }
      else if (/^reais/.test(n)) { pre = 'R$ '; used = j - i + 1; break; }
      else if (n === 'de' && /^reais/i.test(clean((visW[j + 1] || {}).text || ''))) { pre = 'R$ '; used = j - i + 2; break; }
      else break;
    }
    const ctx2 = []; for (const x of visW.slice(i + used, i + used + 4)) { const c2 = clean(x.text); if (!c2 || /\d/.test(c2)) break; if (!STOP.has(c2.toLowerCase())) ctx2.push(c2); if (ctx2.length === 2 || /[.,;:!?]$/.test(x.text)) break; }
    out.push({ v, dec, pre, suf, year, o0: visW[i].o0, o1: visW[i + used - 1].o1, label: ctx2.join(' '), shown: year ? String(v) : pre + fmtNum(v, dec) + suf });
    i += used - 1;
  }
  return out;
}
/* agrupa números próximos: 2 ou mais em ~8 s viram gráfico; sozinho vira contador */
function autoNumbers() {
  // ano seguido de um valor ("em 2022 eram 300") vira um par: rótulo = ano, valor = número
  const raw = spokenNumbers().filter(n => !(n.v < 2 && !n.suf && !n.pre)), N = [];
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i], nx = raw[i + 1];
    if (n.year && nx && !nx.year && nx.o0 - n.o1 < 1.6) { N.push({ ...nx, tag: n.shown, o0: n.o0 }); i++; }
    else if (!n.year) N.push(n);
  }
  if (!N.length) return 0;
  const unit = n => n.pre + n.suf;
  const add = t => S.texts.push({ id: 'f' + Math.random().toString(36).slice(2, 9), kind: 'fx', x: 0.5, ...t });
  let made = 0;
  for (let i = 0; i < N.length;) {
    let j = i + 1;
    while (j < N.length && j - i < 5 && N[j].o0 - N[j - 1].o1 < 6 && unit(N[j]) === unit(N[i])) {
      const a2 = !!N[j - 1].tag, b2 = !!N[j].tag;
      if (a2 !== b2 && !(a2 && N[j].o0 - N[j - 1].o1 < 3)) break;    // não mistura série de anos com número solto
      if (a2 && !b2) { const pw = visW.find(v => v.o1 <= N[j].o0 && v.o1 > N[j].o0 - 1.2 && /^(hoje|agora|atualmente)$/i.test(clean(v.text))); N[j].tag = pw ? clean(pw.text).toUpperCase() : N[j].shown; }
      j++;
    }
    const grp = N.slice(i, j), t0 = grp[0].o0 - 0.15, last = grp[grp.length - 1];
    // números ganham prioridade: tira efeitos de texto que coincidem
    S.texts = S.texts.filter(t => !(t.kind === 'fx' && ['doodle', 'mural', 'vidro', 'anel'].includes(t.fx) && t.t0 < last.o1 + 2.5 && t.t1 > t0));
    if (grp.length >= 2) add({ fx: 'grafico', t0, t1: Math.min(total, last.o1 + 3), y: 0.68, text: last.shown, sub: last.label || grp[0].label,
      items: grp.map(n => ({ text: n.tag || n.shown, val: n.shown, v: n.v, o: n.o0 })) });
    else add({ fx: 'contador', t0, t1: Math.min(total, last.o1 + 2.6), y: 0.68, text: last.shown, sub: last.label });
    made++; i = j;
  }
  // um número não fica por cima do outro
  const nf = S.texts.filter(t => t.kind === 'fx' && (t.fx === 'contador' || t.fx === 'grafico')).sort((p2, q2) => p2.t0 - q2.t0);
  for (let i = 0; i < nf.length - 1; i++) if (nf[i].t1 > nf[i + 1].t0) nf[i].t1 = Math.max(nf[i].t0 + 1, nf[i + 1].t0);
  return made;
}
function drawCounter(c, W, H, o, t, k, a) {
  const P = parseShown(t.text) || { pre: '', v: 0, dec: 0, suf: t.text || '' };
  const d = o - t.t0, p = easeOut(d / 1.3), pop = easeBack(d / 0.4), y = t.y * H;
  const cur = P.pre + fmtNum(P.v * p, p < 1 ? (P.v >= 100 ? 0 : P.dec) : P.dec) + P.suf;
  // cantos de mira na tela
  c.globalAlpha = a * 0.9; c.strokeStyle = MX.red; c.lineWidth = 6 * k; c.lineCap = 'round';
  const m = 70 * k + (1 - pop) * 40 * k, L = 70 * k;
  for (const [x, y2, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { c.beginPath(); c.moveTo(x, y2 + dy * L); c.lineTo(x, y2); c.lineTo(x + dx * L, y2); c.stroke(); }
  c.globalAlpha = a;
  c.save(); c.translate(W / 2, y); const sc = 0.85 + 0.15 * pop; c.scale(sc, sc);
  const f = fitFont(c, P.pre + fmtNum(P.v, P.dec) + P.suf, 900, 150 * k, 820 * k), bw = Math.max(c.measureText(P.pre + fmtNum(P.v, P.dec) + P.suf).width + 120 * k, 520 * k), bh = f * 1.25 + (t.sub ? 70 * k : 30 * k);
  c.fillStyle = 'rgba(30,24,23,.93)'; c.shadowColor = MX.red; c.shadowBlur = 40 * k; rr(c, -bw / 2, -bh / 2, bw, bh, 28 * k); c.fill(); c.shadowBlur = 0;
  c.strokeStyle = MX.red; c.lineWidth = 4 * k; rr(c, -bw / 2, -bh / 2, bw, bh, 28 * k); c.stroke();
  if (t.sub) { c.font = `700 ${30 * k}px ui-monospace, monospace`; c.fillStyle = MX.red; if ('letterSpacing' in c) c.letterSpacing = `${5 * k}px`; c.fillText(t.sub.toUpperCase(), 0, -bh / 2 + 52 * k); if ('letterSpacing' in c) c.letterSpacing = '0px'; }
  c.font = `900 ${f}px ${SANS}`; c.fillStyle = MX.white; c.shadowColor = 'rgba(255,74,58,.55)'; c.shadowBlur = 24 * k;
  c.fillText(cur, 0, (t.sub ? 34 * k : 0) + f * 0.36);
  c.restore();
  return [W / 2 - bw / 2, y - bh / 2, bw, bh];
}
function drawChart(c, W, H, o, t, k, a) {
  let items = t.items && t.items.length ? t.items : String(t.text || '').split('|').map(x => ({ text: x.trim() })).filter(x => x.text);
  items = items.slice(0, 5).map((it, i) => ({ ...it, v: it.v != null ? it.v : (parseShown(it.text) || { v: i + 1 }).v, o: it.o != null ? it.o : t.t0 + 0.3 + i * 0.45 }));
  if (!items.length) return null;
  const years = items.every(it => !it.val && it.v >= 1900 && it.v <= 2100 && !/[%$]/.test(it.text));
  const max = Math.max(...items.map(it => Math.abs(it.v))) || 1;
  const cw = 880 * k, ch = 440 * k, x0 = (W - cw) / 2, y0 = t.y * H - ch / 2, d = o - t.t0, pop = easeBack(d / 0.4);
  c.save(); c.globalAlpha = a; c.translate(W / 2, t.y * H); const sc = 0.9 + 0.1 * pop; c.scale(sc, sc); c.translate(-W / 2, -t.y * H);
  c.fillStyle = 'rgba(30,24,23,.93)'; c.shadowColor = 'rgba(255,74,58,.5)'; c.shadowBlur = 36 * k; rr(c, x0, y0, cw, ch, 30 * k); c.fill(); c.shadowBlur = 0;
  c.strokeStyle = 'rgba(255,74,58,.6)'; c.lineWidth = 3 * k; rr(c, x0, y0, cw, ch, 30 * k); c.stroke();
  // número grande: o último já dito
  let lastIdx = 0; items.forEach((it, i) => { if (o >= it.o) lastIdx = i; });
  const big = items[lastIdx], bigT = big.val || big.text, P = parseShown(bigT), bp = easeOut((o - big.o) / 0.9);
  c.textAlign = 'left'; c.font = `900 ${84 * k}px ${SANS}`; c.fillStyle = MX.white;
  c.fillText(P && !years ? P.pre + fmtNum(P.v * clamp(bp, 0, 1), bp < 1 && P.v >= 100 ? 0 : P.dec) + P.suf : bigT, x0 + 44 * k, y0 + 108 * k);
  if (t.sub) { c.font = `700 ${28 * k}px ui-monospace, monospace`; c.fillStyle = MX.red; if ('letterSpacing' in c) c.letterSpacing = `${4 * k}px`; c.fillText(t.sub.toUpperCase(), x0 + 46 * k, y0 + 156 * k); if ('letterSpacing' in c) c.letterSpacing = '0px'; }
  // barras crescendo quando cada número é dito (anos = etapas, não valores)
  const n = items.length, gap = 28 * k, bx0 = x0 + 44 * k, bwid = (cw - 88 * k - gap * (n - 1)) / n, base = y0 + ch - 70 * k, hmax = ch - 250 * k;
  items.forEach((it, i) => {
    const g2 = easeBack((o - it.o) / 0.6); if (o < it.o) return;
    const hgt = (years ? (i + 1) / n : Math.max(0.08, Math.abs(it.v) / max)) * hmax * clamp(g2, 0, 1.08);
    const x = bx0 + i * (bwid + gap), gr = c.createLinearGradient(0, base - hgt, 0, base);
    gr.addColorStop(0, MX.salmon); gr.addColorStop(1, MX.red2);
    c.fillStyle = gr; rr(c, x, base - hgt, bwid, hgt, 10 * k); c.fill();
    c.font = `700 ${Math.min(30 * k, bwid / 4)}px ui-monospace, monospace`; c.fillStyle = MX.gray; c.textAlign = 'center';
    c.fillText(it.text, x + bwid / 2, base + 44 * k);
    if (it.val && g2 > 0.6) { c.fillStyle = MX.white; c.font = `800 ${Math.min(30 * k, bwid / 3.5)}px ${SANS}`; c.fillText(it.val, x + bwid / 2, base - hgt - 14 * k); }
  });
  c.restore();
  return [x0, y0, cw, ch];
}

/* ---------- imagens (PNG, JPEG…): posição, tamanho, esticar, girar, cortar e estilo livres ---------- */
const imgCache = {};
let cropId = null;                       // imagem em "modo cortar"
async function saveImgBytes(id, blob) {
  try { const d = await audDir(); if (!d) return null; const nm = 'image-' + id, fh = await d.getFileHandle(nm, { create: true });
    if (!fh.createWritable) return null; const w = await fh.createWritable(); await w.write(blob); await w.close(); return nm; } catch (e) { return null; }
}
function imgEl(t) {
  let im = imgCache[t.id];
  const key = t.src || t.store;
  if (im && im._key === key) return im;
  im = new Image(); im._key = key; im.onload = () => { dirty = true; }; imgCache[t.id] = im;
  if (t.src) im.src = t.src;
  else if (t.store) {
    const shared = Object.values(imgCache).find(x => x !== im && x._key === key && x.src);
    if (shared) im.src = shared.src;
    else audDir().then(async d => { const f = await (await d.getFileHandle(t.store)).getFile(); im.src = URL.createObjectURL(f); }).catch(() => { im._missing = true; });
  }
  return im;
}
function prepImage(file) {                     // reduz se for enorme; PNG/WebP/GIF mantêm a transparência
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image(), alpha = /png|webp|gif/i.test(file.type);
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res({ blob: b, w: c.width, h: c.height, url: URL.createObjectURL(b) }) : rej(new Error('imagem')), alpha ? 'image/png' : 'image/jpeg', 0.88);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('imagem')); };
    im.src = url;
  });
}
/* geometria: centro (x,y) e tamanho (w,h) em frações do quadro; rot em graus; crop {l,t,r,b} frações cortadas da imagem */
const crp = t => t.crop || (t.crop = { l: 0, t: 0, r: 0, b: 0 });
function imgPx(t, W, H) { return { cx: t.x * W, cy: t.y * H, w: t.w * W, h: t.h * H, a: (t.rot || 0) * Math.PI / 180 }; }
function fitBox(t, im, W, H, bw, bh, cx, cy) {  // encaixa a imagem cobrindo a caixa (corta o excesso, sem distorcer)
  const ar = bw / bh, ia = im.naturalWidth / im.naturalHeight, c = { l: 0, t: 0, r: 0, b: 0 };
  if (ia > ar) { const keep = ar / ia; c.l = c.r = (1 - keep) / 2; } else { const keep = ia / ar; c.t = c.b = (1 - keep) / 2; }
  Object.assign(t, { crop: c, x: cx / W, y: cy / H, w: bw / W, h: bh / H, rot: 0 });
}
function legacyToFree(t, im, W, H) {           // imagens antigas (metade de cima / tela cheia / janela)
  const mode = t.mode; t.mode = 'livre';
  if (mode === 'cheia') fitBox(t, im, W, H, W, H, W / 2, H / 2);
  else if (mode === 'janela') fitBox(t, im, W, H, W * (t.size || 0.5), W * (t.size || 0.5) * 0.62, t.x * W, t.y * H), t.rad = 0.12, t.bw = 4;
  else fitBox(t, im, W, H, W, H * 0.46, W / 2, H * 0.23), t.bw = 0;
  t.anim = t.anim || 'suave'; t.kb = true; if (t.op == null) t.op = 1;
}
function imgVis(t, o) {                         // animação de entrada/saída
  const d = o - t.t0, rem = Math.min(t.t1, total) - o, pin = smooth(d / 0.4), pout = smooth(rem / 0.35), m = Math.min(pin, pout);
  const A = t.anim || 'suave', f = { a: 1, s: 1, dx: 0, dy: 0 };
  if (A === 'nenhuma') return f;
  if (A === 'suave') f.a = m;
  else if (A === 'zoom') { f.a = m; f.s = 0.7 + 0.3 * m; }
  else if (A === 'pop') { f.a = clamp(m * 2, 0, 1); f.s = d < 0.5 ? easeBack(d / 0.5) : Math.max(0.01, pout); }
  else if (A === 'deslizar') { f.a = m; f.dy = (1 - m) * 0.25; }
  else if (A === 'lado') { f.a = m; f.dx = (1 - m) * (t.x < 0.5 ? -0.6 : 0.6); }
  return f;
}
function drawImgs(W, H, o) {
  const k = Math.min(W, H) / 1080;
  for (const t of S.texts) {
    if (t.kind !== 'img') continue;
    t._box = null;
    const sel = selText === t.id && !exporting;
    if ((o < t.t0 || o >= t.t1) && !sel) continue;
    const im = imgEl(t); if (!im.naturalWidth) continue;
    if (t.mode !== 'livre') legacyToFree(t, im, W, H);
    const c = crp(t), nw = im.naturalWidth, nh = im.naturalHeight, inT = o >= t.t0 && o < t.t1;
    const v = inT ? imgVis(t, o) : { a: 0.35, s: 1, dx: 0, dy: 0 };
    const { cx, cy, w, h, a } = imgPx(t, W, H), sc = v.s;
    ctx.save();
    ctx.globalAlpha = clamp(v.a * (t.op == null ? 1 : t.op), 0, 1);
    ctx.translate(cx + v.dx * W, cy + v.dy * H); ctx.rotate(a); ctx.scale(sc * (t.flipX ? -1 : 1), sc * (t.flipY ? -1 : 1));
    const rad = (t.rad || 0) * Math.min(w, h);
    if (t.shadow) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30 * k; ctx.shadowOffsetY = 10 * k; ctx.fillStyle = '#000'; rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.fill(); ctx.restore(); }
    ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.clip();
    const sx = c.l * nw, sy = c.t * nh, sw = Math.max(1, (1 - c.l - c.r) * nw), sh = Math.max(1, (1 - c.t - c.b) * nh);
    const kb = t.kb && inT ? 1 + 0.08 * clamp((o - t.t0) / Math.max(1, t.t1 - t.t0), 0, 1) : 1;
    ctx.drawImage(im, sx, sy, sw, sh, -w / 2 * kb, -h / 2 * kb, w * kb, h * kb);
    ctx.restore();
    if (t.bw > 0) { ctx.strokeStyle = t.c1 || '#ffffff'; ctx.lineWidth = t.bw * k * 2; rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.stroke(); }
    ctx.restore();
    if (sel) drawImgHandles(t, im, W, H, k);
  }
}
/* alças de edição sobre a imagem selecionada */
function imgHandles(t, W, H) {
  const { cx, cy, w, h, a } = imgPx(t, W, H), co = Math.cos(a), si = Math.sin(a), k = Math.min(W, H) / 1080;
  const P = (u, v) => [cx + u * co - v * si, cy + u * si + v * co];
  const hs = [];
  for (const [u, v, id] of [[-1, -1, 'nw'], [1, -1, 'ne'], [1, 1, 'se'], [-1, 1, 'sw'], [0, -1, 'n'], [1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w']]) hs.push({ id, u, v, p: P(u * w / 2, v * h / 2) });
  if (cropId !== t.id) hs.push({ id: 'rot', p: P(0, -h / 2 - 70 * k) });
  return { hs, P, cx, cy, w, h, a, k };
}
function drawImgHandles(t, im, W, H) {
  const { hs, P, w, h, a, cx, cy, k } = imgHandles(t, W, H), crop = cropId === t.id;
  ctx.save();
  if (crop) {                                    // mostra a imagem inteira apagadinha para ver o que está sendo cortado
    const c = crp(t), fw = 1 - c.l - c.r, fh = 1 - c.t - c.b, FW = w / fw, FH = h / fh;
    ctx.translate(cx, cy); ctx.rotate(a); ctx.globalAlpha = 0.28;
    ctx.drawImage(im, -w / 2 - c.l * FW, -h / 2 - c.t * FH, FW, FH); ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.strokeStyle = crop ? '#ff9f1a' : '#fff'; ctx.lineWidth = 3 * k + 1; ctx.setLineDash(crop ? [] : [10 * k + 3, 7 * k + 3]);
  ctx.beginPath(); const c4 = [P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)]; ctx.moveTo(...c4[0]); c4.slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  const rot = hs.find(x => x.id === 'rot');
  if (rot) { ctx.beginPath(); ctx.moveTo(...P(0, -h / 2)); ctx.lineTo(...rot.p); ctx.stroke(); }
  for (const x of hs) {
    ctx.fillStyle = x.id === 'rot' ? '#22d3a6' : crop ? '#ff9f1a' : '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2 * k + 1;
    const r = (x.id === 'rot' ? 20 : x.u && x.v ? 17 : 13) * k + 4;
    ctx.beginPath(); ctx.arc(...x.p, r, 0, 7); ctx.fill(); ctx.stroke();
    if (x.id === 'rot') { ctx.strokeStyle = '#06251d'; ctx.lineWidth = 3 * k + 1; ctx.beginPath(); ctx.arc(...x.p, r * 0.5, -0.4, 4.4); ctx.stroke(); }
  }
  ctx.restore();
}
function inImg(t, x, y, W, H) {
  const { cx, cy, w, h, a } = imgPx(t, W, H), co = Math.cos(-a), si = Math.sin(-a), dx = x - cx, dy = y - cy;
  const u = dx * co - dy * si, v = dx * si + dy * co;
  return Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2;
}
let imgDrag = null;
cv.addEventListener('pointerdown', e => {
  if (exporting) return;
  const [x, y] = cvPos(e), W = cv.width, H = cv.height, o = curOut;
  if (logoReady()) { const [lx, ly, lw, lh] = logoRect(W, H); if (x >= lx - 6 && x <= lx + lw + 30 && y >= ly - 6 && y <= ly + lh + 30) return; }   // a marca fica por cima
  let t = selText && S.texts.find(q => q.id === selText && q.kind === 'img' && q.mode === 'livre'), hd = null;
  if (t) { const { hs, k } = imgHandles(t, W, H); hd = hs.find(h => Math.hypot(h.p[0] - x, h.p[1] - y) < 34 * k + 14); }
  if (!hd) {
    // texto/efeito por cima da imagem tem prioridade
    if ([...S.texts].reverse().some(q => q.kind !== 'img' && q._box && x >= q._box[0] && x <= q._box[0] + q._box[2] && y >= q._box[1] && y <= q._box[1] + q._box[3])) return;
    if (!(t && inImg(t, x, y, W, H))) t = [...S.texts].reverse().find(q => q.kind === 'img' && q.mode === 'livre' && o >= q.t0 && o < q.t1 && inImg(q, x, y, W, H));
    if (!t) return;
  }
  e.stopImmediatePropagation(); pause();
  if (selText !== t.id) { selText = t.id; if (cropId && cropId !== t.id) cropId = null; dirty = true; }
  imgDrag = { t, h: hd ? hd.id : 'move', x, y, s: { x: t.x, y: t.y, w: t.w, h: t.h, rot: t.rot || 0, crop: { ...crp(t) } }, moved: false };
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
}, true);
cv.addEventListener('pointermove', e => {
  const D = imgDrag; if (!D) return;
  const [x, y] = cvPos(e), W = cv.width, H = cv.height, t = D.t, s = D.s;
  if (!D.moved && Math.hypot(x - D.x, y - D.y) < 8) return;
  D.moved = true; e.stopImmediatePropagation();
  const a = s.rot * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), cx = s.x * W, cy = s.y * H, sw = s.w * W, sh = s.h * H;
  const loc = (px, py) => { const dx = px - cx, dy = py - cy; return [dx * co + dy * si, -dx * si + dy * co]; };
  const toW = (u, v) => [cx + u * co - v * si, cy + u * si + v * co];
  if (D.h === 'move') {
    let nx = s.x + (x - D.x) / W, ny = s.y + (y - D.y) / H;
    if (Math.abs(nx - 0.5) < 0.015) nx = 0.5; if (Math.abs(ny - 0.5) < 0.012) ny = 0.5;   // encaixa no centro
    t.x = nx; t.y = ny;
  } else if (D.h === 'rot') {
    let ang = Math.atan2(y - cy, x - cx) * 180 / Math.PI + 90; ang = ((ang + 540) % 360) - 180;
    for (const sn of [-180, -90, 0, 90, 180]) if (Math.abs(ang - sn) < 5) ang = sn;
    t.rot = Math.round(ang);
  } else {
    const hu = /e/.test(D.h) ? 1 : /w/.test(D.h) ? -1 : 0, hv = /s/.test(D.h) ? 1 : /n/.test(D.h) ? -1 : 0, [pu, pv] = loc(x, y);
    if (cropId === t.id) {                     // cortar: move a borda sem mudar o tamanho da imagem
      const c = { ...s.crop }, fw = 1 - c.l - c.r, fh = 1 - c.t - c.b, FW = sw / fw, FH = sh / fh;
      let L = -sw / 2, R = sw / 2, T = -sh / 2, B = sh / 2;
      if (hu === -1) { L = clamp(pu, -sw / 2 - c.l * FW, R - 20); c.l = s.crop.l + (L + sw / 2) / FW; }
      if (hu === 1) { R = clamp(pu, L + 20, sw / 2 + c.r * FW); c.r = s.crop.r - (R - sw / 2) / FW; }
      if (hv === -1) { T = clamp(pv, -sh / 2 - c.t * FH, B - 20); c.t = s.crop.t + (T + sh / 2) / FH; }
      if (hv === 1) { B = clamp(pv, T + 20, sh / 2 + c.b * FH); c.b = s.crop.b - (B - sh / 2) / FH; }
      for (const kk of 'ltrb') c[kk] = clamp(c[kk], 0, 0.95);
      const [ncx, ncy] = toW((L + R) / 2, (T + B) / 2);
      Object.assign(t, { crop: c, w: (R - L) / W, h: (B - T) / H, x: ncx / W, y: ncy / H });
    } else {                                   // redimensionar: cantos mantêm a proporção, lados esticam
      const au = -hu * sw / 2, av = -hv * sh / 2;
      let nw = hu ? Math.max(24, Math.abs(pu - au)) : sw, nh = hv ? Math.max(24, Math.abs(pv - av)) : sh;
      if (hu && hv && !t.free) { const k2 = Math.max(nw / sw, nh / sh); nw = sw * k2; nh = sh * k2; }
      const ncu = hu ? au + hu * nw / 2 : 0, ncv = hv ? av + hv * nh / 2 : 0, [ncx, ncy] = toW(ncu, ncv);
      Object.assign(t, { w: nw / W, h: nh / H, x: ncx / W, y: ncy / H });
    }
  }
  dirty = true; syncImgPanel(t);
}, true);
const imgUp = e => {
  const D = imgDrag; if (!D) return; imgDrag = null; e.stopImmediatePropagation();
  if (D.moved) commit(); else if (!$('#sheet').hidden && $('#shTitle').textContent === 'Imagem') dirty = true; else openImg(D.t.id);
};
cv.addEventListener('pointerup', imgUp, true);
cv.addEventListener('pointercancel', imgUp, true);
function syncImgPanel(t) {                       // atualiza os controles do painel enquanto arrasta no vídeo
  const b = $('#shBody'); if ($('#sheet').hidden || !b.querySelector('#imgPanel')) return;
  const set = (id, v) => { const el = b.querySelector('#' + id); if (el) { el.value = v; const l = b.querySelector('#' + id + 'V'); if (l) l.textContent = v; } };
  set('imW', +(t.w * 100).toFixed(0)); set('imH', +(t.h * 100).toFixed(0)); set('imR', t.rot || 0);
}
let imgPick = null;
function pickImage(cb) {
  let inp = document.getElementById('imgFile');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,image/gif,image/*'; inp.id = 'imgFile'; inp.hidden = true; document.body.appendChild(inp);
    inp.onchange = async () => { const f = inp.files[0]; inp.value = ''; if (!f || !imgPick) return; busy('Preparando a imagem…'); try { const r = await prepImage(f); idle(); imgPick(r, f.name); } catch (e) { idle(); toast('Não consegui abrir essa imagem. Use PNG ou JPEG.'); } }; }
  imgPick = cb; inp.click();
}
async function storeImg(t, r) {
  t.store = await saveImgBytes(t.id, r.blob);
  if (t.store) delete t.src; else t.src = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(r.blob); });
  const im = new Image(); im._key = t.src || t.store; im.onload = () => { dirty = true; }; im.src = r.url; imgCache[t.id] = im;
}
const IMG_FIT = { centro: 'No centro', cheia: 'Tela cheia', cima: 'Metade de cima', baixo: 'Metade de baixo', canto: 'Janela no canto', esq: 'Lado esquerdo', dir: 'Lado direito' };
function applyFit(t, k2) {
  const im = imgEl(t), W = cv.width, H = cv.height; if (!im.naturalWidth) return;
  const ia = im.naturalWidth / im.naturalHeight;
  if (k2 === 'centro') { const w = W * 0.7, h = Math.min(H * 0.6, w / ia); Object.assign(t, { crop: { l: 0, t: 0, r: 0, b: 0 }, x: 0.5, y: 0.45, w: h * ia / W, h: h / H, rot: 0 }); }
  if (k2 === 'cheia') fitBox(t, im, W, H, W, H, W / 2, H / 2);
  if (k2 === 'cima') fitBox(t, im, W, H, W, H * 0.46, W / 2, H * 0.23);
  if (k2 === 'baixo') fitBox(t, im, W, H, W, H * 0.46, W / 2, H * 0.77);
  if (k2 === 'canto') { fitBox(t, im, W, H, W * 0.42, W * 0.42 * 0.7, W * 0.7, H * 0.2); t.rad = t.rad || 0.08; t.bw = t.bw || 3; }
  if (k2 === 'esq') fitBox(t, im, W, H, W * 0.5, H, W * 0.25, H / 2);
  if (k2 === 'dir') fitBox(t, im, W, H, W * 0.5, H, W * 0.75, H / 2);
}
function cropTo(t, ar) {                         // corte rápido numa proporção, mantendo a largura na tela
  const im = imgEl(t); if (!im.naturalWidth) return;
  const ia = im.naturalWidth / im.naturalHeight, c = { l: 0, t: 0, r: 0, b: 0 };
  if (ar) { if (ia > ar) c.l = c.r = (1 - ar / ia) / 2; else c.t = c.b = (1 - ia / ar) / 2; }
  const vis = ar || ia, W = cv.width, H = cv.height, w = t.w * W;
  Object.assign(t, { crop: c, h: (w / vis) / H });
}
function openImg(id) {
  pause();
  const t = id && S.texts.find(x => x.id === id);
  if (!t) {
    return pickImage(async (r, name) => {
      const t0 = curOut >= total - 0.5 ? 0 : curOut, nid = 'i' + Date.now();
      const nt = { id: nid, kind: 'img', mode: 'livre', text: '🖼 ' + (name || 'Imagem').replace(/\.[^.]+$/, ''), t0, t1: Math.min(total, t0 + 4), op: 1, anim: 'suave', rad: 0, bw: 0, c1: '#ffffff', shadow: false, kb: false };
      await storeImg(nt, r);
      S.texts.push(nt); selText = nid;
      const ready = () => { applyFit(nt, 'centro'); commit(); seekOut(Math.min(t0 + 0.5, nt.t1 - 0.05)); openImg(nid); };
      const im = imgCache[nid]; if (im.naturalWidth) ready(); else im.addEventListener('load', ready, { once: true });
    });
  }
  selText = t.id; dirty = true;
  if (curOut < t.t0 + 0.3 || curOut >= t.t1) seekOut(Math.min(t.t0 + 0.5, t.t1 - 0.05));
  const im = imgEl(t); if (im.naturalWidth && t.mode !== 'livre') legacyToFree(t, im, cv.width, cv.height);
  const crop = cropId === t.id, c = crp(t), cut = c.l + c.t + c.r + c.b > 0.001;
  const sw2 = (cur, attr) => `<div class="row">${['#ffffff', '#111111', ...COLORS].map(cl => `<button class="sw${cl === cur ? ' on' : ''}" ${attr}="${cl}" style="background:${cl}"></button>`).join('')}</div>`;
  sheet('Imagem', `<div id="imgPanel"></div>
    <p class="note">No vídeo: arraste a imagem para mover · cantos aumentam/diminuem · lados esticam · bolinha verde gira.</p>
    <div class="row"><button class="chip${crop ? ' on' : ''}" id="imCrop">✂ ${crop ? 'Concluir corte' : 'Cortar'}</button>${cut ? '<button class="chip" id="imUncut">Desfazer corte</button>' : ''}<button class="chip" id="imOrig">Proporção original</button></div>
    ${crop ? `<p class="note">Modo cortar: puxe as bolinhas laranja para cortar as bordas. Ou corte rápido:</p>
      <div class="row">${[['1:1', 1], ['9:16', 9 / 16], ['16:9', 16 / 9], ['4:5', 4 / 5], ['3:4', 3 / 4]].map(([n, v]) => `<button class="chip" data-ar="${v}">${n}</button>`).join('')}</div>` : ''}
    <p class="note">Encaixe rápido</p>
    <div class="row">${Object.entries(IMG_FIT).map(([k2, v]) => `<button class="chip" data-fit="${k2}">${v}</button>`).join('')}</div>
    ${range('imW', 'Largura (%)', 5, 200, 1, +(t.w * 100).toFixed(0))}
    ${range('imH', 'Altura (%)', 5, 200, 1, +(t.h * 100).toFixed(0))}
    <label class="tog">Esticar livre pelos cantos (sem manter proporção)<input type="checkbox" id="imFree"${t.free ? ' checked' : ''}></label>
    ${range('imR', 'Girar (graus)', -180, 180, 1, t.rot || 0)}
    ${range('imO', 'Opacidade', 0.1, 1, 0.05, t.op == null ? 1 : t.op)}
    ${range('imRad', 'Cantos arredondados', 0, 0.5, 0.01, t.rad || 0)}
    ${range('imBw', 'Borda (espessura)', 0, 20, 1, t.bw || 0)}
    ${t.bw > 0 ? sw2(t.c1 || '#ffffff', 'data-ic') : ''}
    <div class="row"><button class="chip" id="imFx">⇋ Espelhar</button><button class="chip" id="imFy">⇵ Virar</button><button class="chip${t.shadow ? ' on' : ''}" id="imSh">Sombra</button><button class="chip${t.kb ? ' on' : ''}" id="imKb">Zoom lento</button><button class="chip" id="imC">Centralizar</button></div>
    <p class="note">Animação de entrada e saída</p>
    <div class="row">${[['nenhuma', 'Nenhuma'], ['suave', 'Suave'], ['zoom', 'Zoom'], ['pop', 'Pop'], ['deslizar', 'Subir'], ['lado', 'Do lado']].map(([k2, v]) => `<button class="chip${(t.anim || 'suave') === k2 ? ' on' : ''}" data-an="${k2}">${v}</button>`).join('')}</div>
    <p class="note" id="imI"></p>
    <div class="row"><button class="chip" id="imA">Começa na agulha</button><button class="chip" id="imB">Termina na agulha</button><button class="chip" id="imAll">Vídeo todo</button></div>
    <div class="row"><button class="chip" id="imUp">Trazer para frente</button><button class="chip" id="imDn">Enviar para trás</button><button class="chip" id="imDup">Duplicar</button></div>
    <button class="btn ghost wide" id="imSw">Trocar imagem</button>
    <button class="btn ghost wide" id="imNew">Adicionar outra imagem</button>
    <button class="btn danger wide" id="imDel">Excluir imagem</button>`, b => {
    const info = () => b.querySelector('#imI').textContent = `Aparece de ${fmtT(t.t0)} até ${fmtT(Math.min(t.t1, total))}`; info();
    const redo = () => { commit(); openImg(t.id); };
    b.querySelector('#imCrop').onclick = () => { cropId = crop ? null : t.id; dirty = true; openImg(t.id); };
    on(b, '#imUncut', 'click', () => { const c0 = crp(t), fw = 1 - c0.l - c0.r, fh = 1 - c0.t - c0.b; t.w /= fw; t.h /= fh; t.crop = { l: 0, t: 0, r: 0, b: 0 }; redo(); });
    b.querySelector('#imOrig').onclick = () => { const c0 = crp(t), ia = im.naturalWidth * (1 - c0.l - c0.r) / (im.naturalHeight * (1 - c0.t - c0.b)); t.h = t.w * cv.width / ia / cv.height; redo(); };
    on(b, '[data-ar]', 'click', el => { cropTo(t, +el.dataset.ar); redo(); });
    on(b, '[data-fit]', 'click', el => { applyFit(t, el.dataset.fit); redo(); });
    on(b, '#imW', 'input', el => { t.w = +el.value / 100; b.querySelector('#imWV').textContent = el.value; dirty = true; });
    on(b, '#imH', 'input', el => { t.h = +el.value / 100; b.querySelector('#imHV').textContent = el.value; dirty = true; });
    on(b, '#imR', 'input', el => { t.rot = +el.value; b.querySelector('#imRV').textContent = el.value; dirty = true; });
    on(b, '#imO', 'input', el => { t.op = +el.value; b.querySelector('#imOV').textContent = el.value; dirty = true; });
    on(b, '#imRad', 'input', el => { t.rad = +el.value; b.querySelector('#imRadV').textContent = el.value; dirty = true; });
    on(b, '#imBw', 'input', el => { t.bw = +el.value; b.querySelector('#imBwV').textContent = el.value; dirty = true; });
    on(b, '#imW,#imH,#imR,#imO,#imRad', 'change', () => commit());
    on(b, '#imBw', 'change', () => redo());
    b.querySelector('#imFree').onchange = e => { t.free = e.target.checked; commit(); };
    on(b, '[data-ic]', 'click', el => { t.c1 = el.dataset.ic; redo(); });
    b.querySelector('#imFx').onclick = () => { t.flipX = !t.flipX; commit(); dirty = true; };
    b.querySelector('#imFy').onclick = () => { t.flipY = !t.flipY; commit(); dirty = true; };
    b.querySelector('#imSh').onclick = () => { t.shadow = !t.shadow; redo(); };
    b.querySelector('#imKb').onclick = () => { t.kb = !t.kb; redo(); };
    b.querySelector('#imC').onclick = () => { t.x = 0.5; t.y = 0.5; commit(); dirty = true; };
    on(b, '[data-an]', 'click', el => { t.anim = el.dataset.an; redo(); seekOut(t.t0 + 0.02); setTimeout(() => play(), 50); });
    b.querySelector('#imA').onclick = () => { if (curOut >= t.t1 - 0.2) t.t1 = Math.min(total, curOut + 4); t.t0 = Math.min(curOut, t.t1 - 0.2); commit(); info(); };
    b.querySelector('#imB').onclick = () => { if (curOut <= t.t0 + 0.2) return toast('Mova a agulha para depois do começo.'); t.t1 = curOut; commit(); info(); };
    b.querySelector('#imAll').onclick = () => { t.t0 = 0; t.t1 = total; commit(); info(); };
    const reorder = d => { const imgs = S.texts.filter(x => x.kind === 'img'), i = imgs.indexOf(t), j = i + d; if (j < 0 || j >= imgs.length) return toast(d > 0 ? 'Já está na frente.' : 'Já está atrás.'); const a = S.texts.indexOf(t), bI = S.texts.indexOf(imgs[j]); S.texts[a] = imgs[j]; S.texts[bI] = t; commit(); dirty = true; };
    b.querySelector('#imUp').onclick = () => reorder(1);
    b.querySelector('#imDn').onclick = () => reorder(-1);
    b.querySelector('#imDup').onclick = () => { const n = JSON.parse(JSON.stringify(t)); n.id = 'i' + Date.now(); n.x = clamp(t.x + 0.05, 0, 1); n.y = clamp(t.y + 0.05, 0, 1); imgCache[n.id] = imgCache[t.id]; S.texts.push(n); commit(); openImg(n.id); };
    b.querySelector('#imSw').onclick = () => pickImage(async r => { await storeImg(t, r); const n = imgCache[t.id], go = () => { const W = cv.width, ia = n.naturalWidth / n.naturalHeight; t.crop = { l: 0, t: 0, r: 0, b: 0 }; t.h = t.w * W / ia / cv.height; redo(); }; if (n.naturalWidth) go(); else n.addEventListener('load', go, { once: true }); });
    b.querySelector('#imNew').onclick = () => { selText = null; cropId = null; openImg(); };
    b.querySelector('#imDel').onclick = () => { S.texts = S.texts.filter(x => x !== t); selText = null; cropId = null; commit(); closeSheet(); };
  });
}

/* ---------- card de chamada (CTA), lista com checks e vídeo em card 3D ---------- */
const OR = '#ff7a1a';
function glassCard(c, x, y, w, h, k, col) {
  c.save();
  c.shadowColor = col; c.shadowBlur = 40 * k; c.fillStyle = 'rgba(18,13,11,.78)'; rr(c, x, y, w, h, 30 * k); c.fill(); c.shadowBlur = 0;
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, col); g.addColorStop(.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, col);
  c.strokeStyle = g; c.lineWidth = 3 * k; rr(c, x, y, w, h, 30 * k); c.stroke();
  const hl = c.createLinearGradient(0, y, 0, y + h * .5); hl.addColorStop(0, 'rgba(255,255,255,.07)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hl; rr(c, x, y, w, h, 30 * k); c.fill();
  c.restore();
}
function chip(c, x, y, txt, k, col, solid) {
  c.font = `800 ${22 * k}px ${SANS}`; const w = c.measureText(txt).width + 34 * k, h = 38 * k;
  c.fillStyle = solid ? col : 'rgba(255,122,26,.16)'; rr(c, x, y, w, h, h / 2); c.fill();
  c.fillStyle = solid ? '#fff' : col; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, x + 17 * k, y + h / 2 + 1);
  return w;
}
function twoTone(c, x, y, txt, f, k, col) {   // última palavra em degradê
  const ws = String(txt || '').trim().split(/\s+/), lastW = ws.length > 1 ? ws.pop() : '', first = ws.join(' ') + (lastW ? ' ' : '');
  c.font = `800 ${f}px ${SANS}`; c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(first, x, y);
  if (lastW) { const fx = x + c.measureText(first).width, g = c.createLinearGradient(fx, 0, fx + c.measureText(lastW).width, 0); g.addColorStop(0, col); g.addColorStop(1, '#ffb347'); c.fillStyle = g; c.fillText(lastW, fx, y); }
}
function drawCTA(c, W, H, o, t, k, a) {
  const col = t.c1 || OR, d = o - t.t0, e = easeBack(d / 0.5), cw = 900 * k, ch = 300 * k, x = (W - cw) / 2, y = t.y * H - ch / 2 + (1 - e) * 80 * k;
  c.globalAlpha = a; glassCard(c, x, y, cw, ch, k, col);
  c.textBaseline = 'middle';
  if (t.chip) chip(c, x + 40 * k, y + 32 * k, '✓ ' + t.chip.toUpperCase(), k, col, false);
  twoTone(c, x + 40 * k, y + 120 * k, t.text || 'Aula gratuita', fitFont(c, t.text || 'Aula gratuita', 800, 62 * k, 520 * k), k, col);
  // botão
  const bl = (t.btn || 'Saiba Mais') + '  →'; c.font = `800 ${36 * k}px ${SANS}`; const bw = c.measureText(bl).width + 70 * k, bh = 78 * k, bx = x + 40 * k, by = y + 170 * k;
  const pulse = 1 + 0.03 * Math.sin(o * 5);
  c.save(); c.translate(bx + bw / 2, by + bh / 2); c.scale(pulse, pulse);
  const bg = c.createLinearGradient(-bw / 2, 0, bw / 2, 0); bg.addColorStop(0, col); bg.addColorStop(1, '#ff4d00');
  c.shadowColor = col; c.shadowBlur = 24 * k; c.fillStyle = bg; rr(c, -bw / 2, -bh / 2, bw, bh, 20 * k); c.fill(); c.shadowBlur = 0;
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(bl, 0, 2 * k); c.restore();
  // cronômetro regressivo
  if (t.timer > 0) {
    const rem = Math.max(0, t.timer - Math.max(0, d)), cx = x + cw - 140 * k, cy = y + ch / 2 + 14 * k, R = 82 * k;
    c.lineWidth = 9 * k; c.strokeStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 16 * k; c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (rem / t.timer)); c.stroke(); c.shadowBlur = 0;
    const mm = String(Math.floor(rem / 60)).padStart(2, '0'), ss = String(Math.floor(rem % 60)).padStart(2, '0');
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `900 ${44 * k}px ${SANS}`; c.fillText(`${mm}:${ss}`, cx, cy);
    c.fillStyle = col; c.font = `700 ${22 * k}px ${SANS}`; c.fillText(t.timerLbl || 'Restam', cx, cy + R + 34 * k);
  }
  if (t.badge) { c.font = `800 ${24 * k}px ${SANS}`; const bwd = c.measureText('⚠ ' + t.badge).width + 34 * k; c.fillStyle = 'rgba(18,13,11,.9)'; rr(c, x + cw - bwd - 24 * k, y - 22 * k, bwd, 44 * k, 22 * k); c.fill(); c.strokeStyle = col; c.lineWidth = 2 * k; c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText('⚠ ' + t.badge, x + cw - bwd - 7 * k, y + 1); }
  return [x, y, cw, ch];
}
function drawList(c, W, H, o, t, k, a) {
  const col = t.c1 || OR, items = String(t.sub || '').split('|').map(s2 => s2.trim()).filter(Boolean).slice(0, 5);
  const d = o - t.t0, e = easeBack(d / 0.5), rowH = 66 * k, cw = 900 * k, ch = 110 * k + items.length * rowH + 20 * k, x = (W - cw) / 2, y = t.y * H - ch / 2 + (1 - e) * 80 * k;
  c.globalAlpha = a; glassCard(c, x, y, cw, ch, k, col); c.textBaseline = 'middle';
  // pino
  c.fillStyle = col; c.beginPath(); c.arc(x + 54 * k, y + 52 * k, 13 * k, Math.PI, 0); c.lineTo(x + 54 * k, y + 78 * k); c.closePath(); c.fill(); c.fillStyle = '#1a0f0a'; c.beginPath(); c.arc(x + 54 * k, y + 52 * k, 5 * k, 0, 7); c.fill();
  twoTone(c, x + 84 * k, y + 58 * k, t.text || 'Você vai aprender', fitFont(c, t.text || 'Você vai aprender', 800, 44 * k, cw - 140 * k), k, col);
  items.forEach((it, i) => {
    const at = (t.times && t.times[i] != null) ? t.times[i] : t.t0 + 0.7 + i * 0.7, p = (o - at) / 0.35; if (o < at) return;
    const yy = y + 110 * k + i * rowH + rowH / 2, cx = x + 58 * k;
    c.globalAlpha = a * clamp(p * 2, 0, 1);
    c.fillStyle = 'rgba(255,255,255,.05)'; rr(c, x + 24 * k, yy - rowH / 2 + 6 * k, cw - 48 * k, rowH - 12 * k, 14 * k); c.fill();
    c.strokeStyle = col; c.lineWidth = 4 * k; c.beginPath(); c.arc(cx, yy, 17 * k, 0, 7); c.stroke();
    const q = clamp(p, 0, 1); c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - 8 * k, yy); c.lineTo(cx - 8 * k + 6 * k * Math.min(1, q * 2), yy + 6 * k * Math.min(1, q * 2));
    if (q > 0.5) c.lineTo(cx - 2 * k + 12 * k * (q - .5) * 2, yy + 6 * k - 14 * k * (q - .5) * 2); c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `700 ${36 * k}px ${SANS}`; c.fillText(it, cx + 40 * k, yy + 2);
  });
  return [x, y, cw, ch];
}
/* vídeo inclinado em card 3D com anel girando */
let tiltCv = null;
function tiltLayout(W, H, o) {
  const t = S.texts.find(t => t.kind === 'fx' && t.fx === 'tilt' && o >= t.t0 && o < t.t1); if (!t) return;
  const k = Math.min(W, H) / 1080, col = t.c1 || OR, d = o - t.t0, m = Math.min(smooth(d / 0.6), smooth((t.t1 - o) / 0.5));
  if (!tiltCv) tiltCv = document.createElement('canvas');
  if (tiltCv.width !== W || tiltCv.height !== H) { tiltCv.width = W; tiltCv.height = H; }
  tiltCv.getContext('2d').drawImage(cv, 0, 0);
  ctx.save();
  ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, W, H);
  const gl = ctx.createRadialGradient(W / 2, H * .4, 0, W / 2, H * .4, W * .9); gl.addColorStop(0, 'rgba(255,122,26,.28)'); gl.addColorStop(1, 'rgba(255,122,26,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
  const cw = W * (1 - 0.2 * m), ch = H * (1 - 0.2 * m), sk = 0.09 * m, rot = -0.05 * m;
  ctx.translate(W / 2, H / 2); ctx.rotate(rot); ctx.transform(1, -sk * 0.5, sk, 1, 0, 0);
  ctx.save(); rr(ctx, -cw / 2, -ch / 2, cw, ch, 36 * k * m); ctx.clip(); ctx.drawImage(tiltCv, -cw / 2, -ch / 2, cw, ch); ctx.restore();
  ctx.strokeStyle = col; ctx.lineWidth = 4 * k; ctx.shadowColor = col; ctx.shadowBlur = 30 * k * m; ctx.globalAlpha = m; rr(ctx, -cw / 2, -ch / 2, cw, ch, 36 * k * m); ctx.stroke();
  ctx.restore();
  // anel girando com ícones
  ctx.save(); ctx.globalAlpha = m;
  const cx = W / 2, cy = H * 0.36, R = W * 0.4;
  ctx.strokeStyle = col; ctx.lineWidth = 5 * k; ctx.shadowColor = col; ctx.shadowBlur = 24 * k;
  ctx.beginPath(); ctx.arc(cx, cy, R, o * 0.6, o * 0.6 + Math.PI * 1.4); ctx.stroke();
  ctx.lineWidth = 2 * k; ctx.globalAlpha = m * .5; ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, -o * 0.4, -o * 0.4 + Math.PI * 1.7); ctx.stroke();
  ctx.globalAlpha = m; ctx.shadowBlur = 12 * k;
  for (let i = 0; i < 6; i++) { const an = o * 0.35 + i * Math.PI / 3, ix = cx + Math.cos(an) * R, iy = cy + Math.sin(an) * R; ctx.fillStyle = '#120c09'; ctx.beginPath(); ctx.arc(ix, iy, 26 * k, 0, 7); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3 * k; ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ix, iy, 8 * k, 0, 7); ctx.fill(); }
  ctx.shadowBlur = 0;
  // etiquetas flutuando
  const tags = String(t.text || '').split('|').map(s2 => s2.trim()).filter(Boolean).slice(0, 4);
  tags.forEach((tg, i) => {
    const p = clamp((d - 0.5 - i * 0.35) / 0.4, 0, 1); if (!p) return;
    ctx.globalAlpha = m * p; const yy = H * 0.7 + i * 74 * k + Math.sin(o * 2 + i) * 6 * k, xx = (i % 2 ? W * 0.52 : W * 0.12) + (1 - easeBack(p)) * 40 * k;
    ctx.font = `800 ${30 * k}px ${SANS}`; const tw = ctx.measureText(tg).width + 48 * k;
    ctx.fillStyle = 'rgba(18,13,11,.88)'; rr(ctx, xx, yy, tw, 58 * k, 29 * k); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2 * k; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(tg, xx + 24 * k, yy + 30 * k);
  });
  ctx.restore();
}

/* ---------- IA: editar por comandos (Claude) ---------- */
const AI_MODELS = { 'claude-sonnet-5-5': 'Sonnet (equilibrado)', 'claude-haiku-5-5': 'Haiku (mais rápido e barato)', 'claude-opus-5-5': 'Opus (mais caprichado)' };
let aiHist = [];          // conversa desta edição (para pedidos como "muda a cor")
const r2 = v => Math.round(v * 10) / 10;
function aiContext() {
  const tr = visW.length ? visW.map((v, i) => `${i}@${r2(v.o0)} ${v.text}`).join(' ') : '(sem transcrição: as legendas ainda não foram geradas)';
  const items = S.texts.map(t => ({ id: t.id, tipo: t.kind === 'fx' ? 'efeito:' + t.fx : t.kind === 'lt' ? 'tarja' : t.kind === 'img' ? 'imagem:' + t.mode : t.kind === 'aud' ? 'audio' : 'texto', texto: t.text, linha2: t.sub, inicio: r2(t.t0), fim: r2(Math.min(t.t1, total)) }));
  return `DURAÇÃO DO VÍDEO EDITADO: ${r2(total)} s
ESTADO ATUAL: ${JSON.stringify({ legendas: S.caps.on ? { estilo: S.caps.style, altura: S.caps.y, cor: S.caps.color } : 'desligadas', moldura: S.frame.on ? { estilo: S.frame.style, cor: S.frame.color, texto: S.frame.text, selo: S.frame.tag } : 'desligada', zoom: S.zoom.on, marca: cfg.logo.on ? cfg.logo.pos : 'desligada', cortes: S.segs.length, itens: items })}
TRANSCRIÇÃO (índice@segundo palavra): ${tr}`;
}
const AI_SYS = `Você é o editor de vídeo do app CortaJá (vídeos verticais de fala, TV Huntter News, criado por Fabio Huntter). O usuário pede mudanças em português e você responde chamando a ferramenta "editar" com a lista de ações e uma resposta curta em português do Brasil.
Regras:
- Tempos em segundos do vídeo editado (os da transcrição). Coloque cada elemento no momento em que o assunto é falado.
- Textos de efeitos, títulos, números e tarjas devem vir da fala; não invente fatos, números ou nomes que não foram ditos ou dados pelo usuário.
- Para mexer num item que já existe, use "remover" com o id e crie de novo, ou use "alterar" com o id.
- Se o pedido não puder ser feito com as ações disponíveis, explique na resposta e não invente ação.
- Sem transcrição, você ainda pode aplicar moldura, marca, zoom, transições e itens com texto que o usuário der.
Cores aceitas: qualquer #rrggbb.`;
const AI_TOOL = {
  name: 'editar',
  description: 'Aplica edições no vídeo aberto no CortaJá.',
  input_schema: {
    type: 'object', required: ['acoes', 'resposta'],
    properties: {
      resposta: { type: 'string', description: 'Mensagem curta para o usuário dizendo o que foi feito.' },
      acoes: {
        type: 'array', items: {
          type: 'object', required: ['tipo'],
          properties: {
            tipo: { type: 'string', enum: ['legendas', 'corrigir_palavras', 'moldura', 'tarja', 'texto', 'efeito', 'transicoes', 'zoom', 'marca', 'alterar', 'remover', 'estilo_noticia_auto', 'numeros_auto', 'corte_limpo'] },
            ligar: { type: 'boolean', description: 'legendas/moldura/zoom/marca: ligar ou desligar' },
            estilo: { type: 'string', description: 'legendas: karaoke|marcador|impacto|elegante|classica. moldura: jornal|social|vlog|criativo|neon|cinema|polaroid. transicoes: auto|nenhuma|punch|zoom|zoomout|whip|whipv|spin|shake|glitch|blur|flash|fade. texto: faixa|limpo|contorno. tarja (modelo): barra|duas|jornal|pilula|linha|caixa' },
            efeito: { type: 'string', enum: ['titulo', 'doodle', 'mural', 'vidro', 'anel', 'cam', 'contador', 'grafico', 'cta', 'lista', 'tilt', 'palavras', 'destaque', 'citacao', 'impacto', 'foco', 'seta', 'plantao', 'progresso', 'local', 'reacoes', 'abertura'], description: 'palavras=tipografia cinética palavra por palavra (texto=frase); destaque=frase com marca-texto (linha2=palavra destacada); citacao=citação (linha2=autor); impacto=tremor+flash+palavra gigante; foco=holofote circular (texto=legenda); seta=seta desenhada com etiqueta; plantao=vinheta de plantão (selo=PLANTÃO/URGENTE, linha2=subtítulo); progresso=barra de progresso no topo; local=alfinete com lugar (linha2=estado); reacoes=emojis subindo (texto=emojis); abertura=abertura cinema com título; titulo=título numerado no topo; doodle=palavra rabiscada; mural=até 4 etiquetas (texto separado por |); vidro=texto 3D; anel=zoom com anel + frase; cam=vídeo em card CAM 01; contador=número subindo (ex.: "R$ 176 MI", "35%"); grafico=barras (texto "10 | 25 | 40"); cta=card de chamada com botão/cronômetro; lista=card com itens marcados (itens em linha2 separados por |); tilt=vídeo 3D inclinado com etiquetas (texto separado por |)' },
            texto: { type: 'string' }, linha2: { type: 'string', description: 'subtítulo / segunda linha / itens da lista / rótulo do contador' },
            inicio: { type: 'number' }, fim: { type: 'number' },
            cor: { type: 'string' }, cor2: { type: 'string', description: 'tarja: cor do fundo' },
            posicao: { type: 'string', description: 'tarja: be|bc|bd|ce|cd|le|ld (embaixo esq/centro/dir, em cima esq/dir, lado esq/dir). marca: tl|tr. legendas: em_cima|meio|embaixo' },
            altura: { type: 'number', description: '0 a 1, posição vertical (0 topo, 1 base) para texto/efeito/legendas' },
            selo: { type: 'string', description: 'moldura jornal: selo (ex. URGENTE); cta: selo de cima' },
            botao: { type: 'string' }, aviso: { type: 'string' }, cronometro_min: { type: 'number' },
            numero: { type: 'integer' }, total: { type: 'integer' },
            id: { type: 'string', description: 'alterar/remover: id do item' },
            alvo: { type: 'string', enum: ['efeitos', 'tarjas', 'textos', 'imagens', 'tudo'], description: 'remover em lote' },
            correcoes: { type: 'array', items: { type: 'object', required: ['indice', 'texto'], properties: { indice: { type: 'integer' }, texto: { type: 'string', description: 'novo texto da palavra; vazio para esconder' } } } },
          },
        },
      },
    },
  },
};
async function aiCall(pedido) {
  const key = cfg.aiKey; if (!key) throw new Error('sem chave');
  const msgs = [...aiHist.slice(-6), { role: 'user', content: aiContext() + '\n\nPEDIDO: ' + pedido }];
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: cfg.aiModel || 'claude-sonnet-5-5', max_tokens: 4000, system: AI_SYS, tools: [AI_TOOL], tool_choice: { type: 'tool', name: 'editar' }, messages: msgs }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = (j.error && j.error.message) || r.statusText;
    if (r.status === 401) throw new Error('A chave de API não foi aceita. Confira se copiou inteira.');
    if (r.status === 429) throw new Error('Muitos pedidos seguidos ou limite da conta atingido. Espere um pouco.');
    if (/credit|balance|billing/i.test(m)) throw new Error('A conta da API está sem créditos. Adicione créditos no site da Anthropic.');
    throw new Error(m);
  }
  const tu = (j.content || []).find(b => b.type === 'tool_use');
  if (!tu) throw new Error('A IA não devolveu edições.');
  aiHist.push({ role: 'user', content: 'PEDIDO: ' + pedido }, { role: 'assistant', content: tu.input.resposta || 'Feito.' });
  return tu.input;
}
const clampT = v => clamp(+v || 0, 0, total);
async function aiApply(res) {
  const acts = res.acoes || [], feitos = [];
  const tm = (a, def) => { const t0 = clampT(a.inicio != null ? a.inicio : curOut); return [t0, Math.max(t0 + 0.3, clampT(a.fim != null ? a.fim : t0 + def))]; };
  for (const a of acts) {
    try {
      if (a.tipo === 'legendas') {
        if (a.ligar === false) S.caps.on = false;
        else { if (!S.words) { feitos.push('legendas: precisa gerar a transcrição primeiro (Legendas → Gerar)'); continue; } S.caps.on = true; }
        if (a.estilo && CAPSTYLES[a.estilo]) S.caps.style = a.estilo;
        if (a.cor) S.caps.color = a.cor;
        if (a.posicao) S.caps.y = { em_cima: 0.16, meio: 0.5, embaixo: 0.84 }[a.posicao] || S.caps.y;
        if (a.altura != null) S.caps.y = clamp(+a.altura, 0.08, 0.94);
      } else if (a.tipo === 'corrigir_palavras') {
        let n = 0; for (const c2 of a.correcoes || []) { const v = visW[c2.indice]; if (v) { if (c2.texto) v.w.text = c2.texto; else v.w.hide = true; n++; } }
        feitos.push(`${n} palavra(s) corrigida(s)`);
      } else if (a.tipo === 'moldura') {
        if (a.ligar === false) S.frame.on = false;
        else { S.frame.on = true; if (a.estilo && FRAMES[a.estilo]) S.frame.style = a.estilo; if (a.cor) S.frame.color = a.cor; if (a.texto != null) S.frame.text = a.texto; if (a.selo) S.frame.tag = a.selo; }
      } else if (a.tipo === 'tarja') {
        const [t0, t1] = tm(a, 5), P = LT_POS[a.posicao] || LT_POS[cfg.ltPos || 'be'];
        S.texts.push({ id: 'l' + Date.now() + Math.random().toString(36).slice(2, 5), kind: 'lt', text: a.texto || '', sub: a.linha2 || '', t0, t1, shape: LT_SHAPES[a.estilo] ? a.estilo : (cfg.ltShape || 'barra'), c1: a.cor || cfg.ltC1 || '#ff5a36', c2: a.cor2 || cfg.ltC2 || '#111111', size: 1, x: P[1], y: P[2], align: P[3] });
      } else if (a.tipo === 'texto') {
        const [t0, t1] = tm(a, 3);
        S.texts.push({ id: 't' + Date.now() + Math.random().toString(36).slice(2, 5), text: a.texto || '', t0, t1, x: 0.5, y: a.altura != null ? clamp(+a.altura, 0.05, 0.95) : 0.18, size: 64, style: ['faixa', 'limpo', 'contorno'].includes(a.estilo) ? a.estilo : 'faixa', color: a.cor || '#ff5a36' });
      } else if (a.tipo === 'efeito') {
        const fx = a.efeito; if (!FXS[fx]) continue;
        const [t0, t1] = tm(a, { cam: 5, titulo: 3.2, mural: 3.5, cta: 5, lista: 4.5, tilt: 4, grafico: 4, contador: 3 }[fx] || 2.2);
        const t = { id: 'f' + Date.now() + Math.random().toString(36).slice(2, 5), kind: 'fx', fx, x: 0.5, t0, t1, text: a.texto || '', sub: a.linha2 || '', n: a.numero || 1, N: a.total || 1,
          y: a.altura != null ? clamp(+a.altura, 0.05, 0.95) : ({ titulo: 0.1, mural: 0.62, vidro: 0.7, anel: 0.68, doodle: 0.66, cam: 0.5, contador: 0.68, grafico: 0.68, cta: 0.8, lista: 0.78 }[fx] || 0.6) };
        if (fx === 'cta') Object.assign(t, { chip: a.selo || '', btn: a.botao || 'Saiba Mais', badge: a.aviso || '', timer: Math.max(0, +a.cronometro_min || 0) * 60, timerLbl: 'Restam', text: a.texto || 'Aula gratuita' });
        if (['cta', 'lista', 'tilt'].includes(fx)) t.c1 = a.cor || cfg.ctaColor || OR;
        if (fx === 'cam' && !t.text) t.text = 'CAM · 01';
        if (PRO[fx]) { const dd = PRO_DEF[fx]([], t0, []); for (const kk of ['x', 'r', 'tag']) if (dd[kk] != null && t[kk] == null) t[kk] = dd[kk]; if (a.selo) t.tag = a.selo; if (a.altura == null && dd.y != null) t.y = dd.y; t.c1 = a.cor || cfg.proColor || MX.red; if (fx === 'progresso' && a.inicio == null) { t.t0 = 0; t.t1 = total; } }
        S.texts.push(t);
      } else if (a.tipo === 'transicoes') {
        if (a.estilo === 'auto') autoTransitions();
        else S.segs.forEach((g, i) => { if (i) g.tr = a.estilo === 'nenhuma' ? '' : (TRANS[a.estilo] != null ? a.estilo : g.tr); });
      } else if (a.tipo === 'zoom') S.zoom.on = a.ligar !== false;
      else if (a.tipo === 'marca') { cfg.logo.on = a.ligar !== false; if (a.posicao === 'tl' || a.posicao === 'tr') cfg.logo.pos = a.posicao; saveCfg(); }
      else if (a.tipo === 'alterar') {
        const t = S.texts.find(x => x.id === a.id); if (!t) continue;
        if (a.texto != null) { t.text = a.texto; if (t.items) t.items = null; }
        if (a.linha2 != null) t.sub = a.linha2;
        if (a.inicio != null) t.t0 = clampT(a.inicio); if (a.fim != null) t.t1 = Math.max(t.t0 + 0.3, clampT(a.fim));
        if (a.cor) { if (t.kind === 'lt' || t.kind === 'img' || ['cta', 'lista', 'tilt'].includes(t.fx)) t.c1 = a.cor; else t.color = a.cor; }
        if (a.cor2 && t.kind === 'lt') t.c2 = a.cor2;
        if (a.estilo && t.kind === 'lt' && LT_SHAPES[a.estilo]) t.shape = a.estilo;
        if (a.posicao && t.kind === 'lt' && LT_POS[a.posicao]) { const P = LT_POS[a.posicao]; t.x = P[1]; t.y = P[2]; t.align = P[3]; }
        if (a.altura != null) t.y = clamp(+a.altura, 0.05, 0.95);
        if (a.selo != null) t.chip = a.selo; if (a.botao != null) t.btn = a.botao; if (a.aviso != null) t.badge = a.aviso;
        if (a.cronometro_min != null) t.timer = Math.max(0, +a.cronometro_min) * 60;
      } else if (a.tipo === 'remover') {
        if (a.id) S.texts = S.texts.filter(x => x.id !== a.id);
        else if (a.alvo) { const k2 = { efeitos: 'fx', tarjas: 'lt', imagens: 'img' }[a.alvo]; S.texts = a.alvo === 'tudo' ? [] : S.texts.filter(x => a.alvo === 'textos' ? x.kind : x.kind !== k2); }
      } else if (a.tipo === 'estilo_noticia_auto') { if (!autoMotion()) feitos.push('estilo notícia: precisa da transcrição'); }
      else if (a.tipo === 'numeros_auto') { S.texts = S.texts.filter(x => !(x.kind === 'fx' && (x.fx === 'contador' || x.fx === 'grafico'))); autoNumbers(); }
      else if (a.tipo === 'corte_limpo') { const r3 = await cleanCut(); if (r3) recalc(); }
    } catch (e) { console.warn('ação da IA falhou', a, e); }
  }
  selText = null; commit(); dirty = true; seekOut(Math.min(curOut, total));
  return feitos;
}
function openAI() {
  pause();
  if (!cfg.aiKey) return openAIKey();
  const log = aiHist.filter(m => m.role === 'assistant').length ? aiHist.slice(-8).map(m => `<p class="${m.role === 'user' ? 'aiU' : 'aiA'}">${esc(String(m.content).replace(/^PEDIDO: /, ''))}</p>`).join('') : '';
  sheet('Pedir para a IA', `<div id="aiLog">${log || `<p class="note">Escreva o que quer no vídeo. Exemplos:</p>
      <div class="row">${['Coloca moldura jornalística e uma tarja com meu nome no começo', 'Corrige os erros das legendas', 'Contador quando eu falar de dinheiro', 'Card de chamada no final com cronômetro de 10 minutos'].map(x => `<button class="chip" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}</div>
    <textarea id="aiQ" rows="3" placeholder="Ex.: coloca legendas amarelas embaixo e um título em cada assunto"></textarea>
    <button class="btn wide" id="aiGo">Enviar para a IA</button>
    ${S.words ? '' : '<p class="note">Dica: gere as legendas antes. Com a transcrição a IA sabe o que você falou e em que momento.</p>'}
    <p class="note">Só o texto da fala e o seu pedido vão para a IA; o vídeo fica no celular. Desfaça com ↶ se não gostar.</p>
    <div class="row"><button class="chip" id="aiCfg">Chave e modelo</button>${aiHist.length ? '<button class="chip" id="aiNew">Nova conversa</button>' : ''}</div>`, b => {
    const q = b.querySelector('#aiQ');
    on(b, '[data-ex]', 'click', el => { q.value = el.dataset.ex; q.focus(); });
    b.querySelector('#aiCfg').onclick = openAIKey;
    const nw = b.querySelector('#aiNew'); if (nw) nw.onclick = () => { aiHist = []; openAI(); };
    b.querySelector('#aiGo').onclick = async () => {
      const pedido = q.value.trim(); if (!pedido) return q.focus();
      busy('A IA está editando…', 'Lendo a sua fala e montando as edições');
      try {
        const res = await within(aiCall(pedido), 90000);
        const avisos = await aiApply(res);
        idle(); openAI();
        toast((res.resposta || 'Feito.') + (avisos.length ? ' (' + avisos.join('; ') + ')' : ''), 6000);
      } catch (e) {
        idle();
        const m = String(e && e.message || e);
        toast(m === 'travou' ? 'A IA demorou demais para responder. Tente de novo.' : /Failed to fetch|NetworkError|network/i.test(m) ? 'Sem internet ou a API não respondeu.' : 'IA: ' + m, 7000);
      }
    };
  });
}
function openAIKey() {
  sheet('IA: chave e modelo', `<p>Para a IA editar, o app precisa de uma <b>chave de API do Claude</b> (Anthropic). Ela fica guardada só neste celular.</p>
    <p class="note">Crie em console.anthropic.com → API Keys. O uso é cobrado pela Anthropic conforme a quantidade de texto.</p>
    <input type="password" id="akK" placeholder="sk-ant-..." value="${esc(cfg.aiKey || '')}" autocomplete="off">
    <label class="fld">Modelo<select id="akM">${Object.entries(AI_MODELS).map(([k2, v]) => `<option value="${k2}"${(cfg.aiModel || 'claude-sonnet-5-5') === k2 ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <button class="btn wide" id="akOk">Salvar</button>
    ${cfg.aiKey ? '<button class="btn danger wide" id="akDel">Apagar a chave deste celular</button>' : ''}`, b => {
    b.querySelector('#akOk').onclick = () => { const k2 = b.querySelector('#akK').value.trim(); if (!/^sk-ant-/.test(k2)) return toast('A chave do Claude começa com "sk-ant-".'); cfg.aiKey = k2; cfg.aiModel = b.querySelector('#akM').value; saveCfg(); toast('Chave salva.'); openAI(); };
    const del = b.querySelector('#akDel'); if (del) del.onclick = () => { delete cfg.aiKey; saveCfg(); toast('Chave apagada.'); closeSheet(); };
  });
}

/* ---------- áudios (MP3, WAV, M4A…): trilha, efeito ou locução por cima do vídeo ---------- */
const audBuf = {}, audMem = {};          // AudioBuffer decodificado e bytes em memória, por id
let audNodes = [], audT0 = 0, audFrom = 0;
const hasAud = () => S.texts.some(t => t.kind === 'aud');
const vidVol = () => (S.vidVol == null ? 1 : S.vidVol);
async function audDir() { return navigator.storage && navigator.storage.getDirectory ? navigator.storage.getDirectory() : null; }
async function saveAudBytes(id, bytes) {
  audMem[id] = bytes;
  try { const d = await audDir(); if (!d) return null; const nm = 'audio-' + id, fh = await d.getFileHandle(nm, { create: true });
    if (!fh.createWritable) return null; const w = await fh.createWritable(); await w.write(bytes); await w.close(); return nm; } catch (e) { return null; }
}
async function loadAud(t) {
  if (audBuf[t.id]) return audBuf[t.id];
  let bytes = audMem[t.id];
  if (!bytes && t.store) { try { const d = await audDir(); bytes = await (await (await d.getFileHandle(t.store)).getFile()).arrayBuffer(); audMem[t.id] = bytes; } catch (e) { } }
  if (!bytes) return null;
  const c = actx || new OfflineAudioContext(2, 1, 48000);
  try { audBuf[t.id] = await c.decodeAudioData(bytes.slice(0)); } catch (e) { return null; }
  return audBuf[t.id];
}
async function loadAllAud() {
  const miss = [];
  for (const t of S.texts) if (t.kind === 'aud' && !(await loadAud(t))) miss.push(t.text);
  if (miss.length) toast('Não encontrei o áudio "' + miss[0] + '" neste celular. Toque nele na linha do tempo e envie de novo.', 6000);
}
function cleanAudFiles(keep) {
  audDir().then(async d => { if (!d) return; for await (const nm of d.keys()) if ((nm.startsWith('audio-') || nm.startsWith('image-')) && !keep.has(nm)) { try { await d.removeEntry(nm); } catch (e) { } } }).catch(() => { });
}
/* volume do áudio no instante o (com entrada/saída suave) */
function audGain(t, o) {
  let v = t.vol == null ? 0.8 : t.vol;
  if (t.fi > 0) v *= clamp((o - t.t0) / t.fi, 0, 1);
  if (t.fo > 0) v *= clamp((Math.min(t.t1, total) - o) / t.fo, 0, 1);
  return v;
}
/* agenda os áudios entre os instantes from e until do vídeo editado, começando em base (tempo do contexto) */
function schedAud(c, dests, from, until, base) {
  const nodes = [];
  for (const t of S.texts) {
    if (t.kind !== 'aud') continue;
    const b = audBuf[t.id]; if (!b) continue;
    const end = Math.min(t.t1, total), a0 = Math.max(t.t0, from), a1 = Math.min(end, until);
    if (a1 - a0 < 0.02) continue;
    const off = clamp(t.off || 0, 0, Math.max(0, b.duration - 0.05)), endS = audEnd(t), L = endS - off, lp = t.loop && L > 0.2;
    let at = off + (a0 - t.t0);
    if (lp) at = off + ((a0 - t.t0 + (t.loopShift || 0)) % L);
    else if (at >= endS - 0.01) continue;
    const src = c.createBufferSource(); src.buffer = b;
    if (lp) { src.loop = true; src.loopStart = off; src.loopEnd = endS; }
    const g = c.createGain(); src.connect(g); dests.forEach(d => g.connect(d));
    // envelope: pontos de controle dentro do trecho
    const pts = [a0, t.t0 + (t.fi || 0), end - (t.fo || 0), a1].filter(p => p >= a0 && p <= a1).sort((p, q) => p - q);
    const st = base + (a0 - from);              // o áudio pode começar mais tarde que o ponto atual
    g.gain.setValueAtTime(audGain(t, pts[0]), st);
    for (const p of pts.slice(1)) g.gain.linearRampToValueAtTime(audGain(t, p), st + (p - a0));
    src.start(st, at); src.stop(st + (lp ? a1 - a0 : Math.min(a1 - a0, endS - at)));
    nodes.push(src);
  }
  return nodes;
}
function audStop() { for (const n of audNodes) { try { n.stop(); } catch (e) { } try { n.disconnect(); } catch (e) { } } audNodes = []; }
function audStart(from, until = total) {
  audStop(); if (!actx || !gOut) return;
  if (gVid) gVid.gain.value = vidVol();
  const now = actx.currentTime + 0.04;
  audNodes = schedAud(actx, [gOut, gRec], from, until, now); audT0 = now; audFrom = from;
}
/* mistura offline para a exportação rápida: devolve um buffer do tamanho do vídeo editado */
async function audMix(ch, sr) {
  const N = Math.max(1, Math.ceil(total * sr)), oc = new OfflineAudioContext(ch, N, sr);
  schedAud(oc, [oc.destination], 0, total, 0);
  return oc.startRendering();
}
function pickAudio(cb) {
  let inp = document.getElementById('audFile');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac'; inp.id = 'audFile'; inp.hidden = true; document.body.appendChild(inp);
    inp.onchange = async () => {
      const f = inp.files[0]; inp.value = ''; if (!f || !audPick) return;
      if (f.size > 60e6) return toast('Esse áudio é grande demais (máx. 60 MB). Use um arquivo menor.', 5000);
      busy('Preparando o áudio…');
      try {
        const bytes = await f.arrayBuffer(), c = actx || new OfflineAudioContext(2, 1, 48000);
        const buf = await c.decodeAudioData(bytes.slice(0));
        idle(); audPick({ bytes, buf, name: f.name.replace(/\.[^.]+$/, '') });
      } catch (e) { idle(); toast('Não consegui ler esse áudio. Tente MP3 ou WAV.', 5000); }
    }; }
  audPick = cb; inp.click();
}
let audPick = null;
function openAudio(id) {
  pause();
  let t = id && S.texts.find(x => x.id === id);
  if (!t) {
    return pickAudio(async ({ bytes, buf, name }) => {
      const nid = 'a' + Date.now(), t0 = curOut >= total - 0.5 ? 0 : curOut;
      const store = await saveAudBytes(nid, bytes); audBuf[nid] = buf;
      const nt = { id: nid, kind: 'aud', text: '♪ ' + name, t0, t1: Math.min(total, t0 + buf.duration), off: 0, end: buf.duration, vol: 0.8, fi: 0.4, fo: 0.8, loop: false, store };
      S.texts.push(nt); selText = nid; commit(); openAudio(nid);
      if (!store) toast('Áudio adicionado. Neste celular ele não fica salvo se o app fechar; exporte antes de sair.', 6000);
    });
  }
  selText = t.id; buildTimeline();
  const b = audBuf[t.id];
  if (!b) { loadAud(t).then(x => { if (x) openAudio(t.id); }); }
  if (b && (curOut < t.t0 || curOut > Math.min(t.t1, total))) seekOut(t.t0 + 0.05);
  const nn = v => String(v).replace('.', ',');
  sheet('Editar áudio', `<p class="note">${esc(t.text)}${b ? ' · arquivo de ' + fmtT(b.duration) : ''}</p>
    ${b ? `<p class="note" style="margin-bottom:4px">✂ Recorte: arraste as alças brancas para escolher o pedaço do áudio</p>
      <canvas id="auWave" style="width:100%;height:84px;touch-action:none;border-radius:10px;background:#1a1420;display:block"></canvas>
      <p class="note" id="auTr"></p>` : '<p class="note">Carregando o áudio… Se não carregar, envie de novo com "Trocar áudio".</p>'}
    <p class="note" id="auI"></p>
    <div class="row"><button class="chip" id="auSp">✂ Dividir na agulha</button><button class="chip" id="auCa">Apagar antes da agulha</button><button class="chip" id="auCb">Apagar depois da agulha</button></div>
    <p class="note">Dica: na faixa rosa da linha do tempo, arraste o bloco para mover e puxe as pontas para encurtar ou aumentar.</p>
    <div class="row"><button class="chip" id="auJp">⇤ Colar no áudio anterior</button><button class="chip" id="auJn">Emendar com o próximo ⇥</button></div>
    <div class="row"><button class="chip" id="auM1">◀ 0,5 s</button><button class="chip" id="auMn">Mover para a agulha</button><button class="chip" id="auM2">0,5 s ▶</button></div>
    ${range('auV', 'Volume do áudio', 0, 1.5, 0.05, t.vol == null ? 0.8 : t.vol)}
    ${range('auFi', 'Entrada suave (segundos)', 0, 4, 0.1, t.fi || 0)}
    ${range('auFo', 'Saída suave (segundos)', 0, 4, 0.1, t.fo || 0)}
    ${range('auW', 'Volume da voz do vídeo (vale para o vídeo todo)', 0, 1, 0.05, vidVol())}
    <label class="tog">Repetir o trecho até o fim do clipe<input type="checkbox" id="auL"${t.loop ? ' checked' : ''}></label>
    <div class="row"><button class="chip" id="auAll">Esticar até o fim do vídeo</button><button class="chip" id="auDup">Duplicar</button></div>
    <button class="btn wide" id="auP">▶ Ouvir este trecho</button>
    <button class="btn ghost wide" id="auSw">Trocar áudio</button>
    <button class="btn ghost wide" id="auNew">Adicionar outro áudio</button>
    <button class="btn danger wide" id="auDel">Excluir este áudio</button>`, bd => {
    const info = () => bd.querySelector('#auI').textContent = `No vídeo: toca de ${fmtT(t.t0)} até ${fmtT(Math.min(t.t1, total))}`; info();
    const len = () => Math.min(t.t1, total) - t.t0;
    const redo = () => { commit(); openAudio(t.id); };
    if (b) trimEditor(bd, t);
    bd.querySelector('#auSp').onclick = () => { const n = splitAud(t, curOut); if (n) { selText = n.id; commit(); toast('Áudio dividido em dois. Toque em cada parte para editar ou excluir.', 4000); openAudio(n.id); } };
    bd.querySelector('#auCa').onclick = () => {
      if (curOut <= t.t0 + 0.1 || curOut >= Math.min(t.t1, total) - 0.1) return toast('Coloque a agulha em cima do áudio.');
      const d = curOut - t.t0; if (!t.loop) t.off = (t.off || 0) + d; else t.loopShift = (t.loopShift || 0) + d;
      t.t0 = curOut; redo();
    };
    bd.querySelector('#auCb').onclick = () => {
      if (curOut <= t.t0 + 0.1 || curOut >= Math.min(t.t1, total) - 0.1) return toast('Coloque a agulha em cima do áudio.');
      t.t1 = curOut; if (!t.loop) t.end = (t.off || 0) + len(); redo();
    };
    const move = to => { const L = len(); t.t0 = clamp(to, 0, Math.max(0, total - 0.2)); t.t1 = Math.min(total, t.t0 + L); redo(); };
    bd.querySelector('#auM1').onclick = () => move(t.t0 - 0.5);
    bd.querySelector('#auJp').onclick = () => { const { prev } = audNeighbors(t); if (!prev) return toast('Não há outro áudio antes deste.'); move(Math.min(prev.t1, total)); };
    bd.querySelector('#auJn').onclick = () => { joinNext(t); openAudio(t.id); };
    bd.querySelector('#auM2').onclick = () => move(t.t0 + 0.5);
    bd.querySelector('#auMn').onclick = () => move(curOut);
    on(bd, '#auV', 'input', el => { t.vol = +el.value; bd.querySelector('#auVV').textContent = el.value; });
    on(bd, '#auFi', 'input', el => { t.fi = +el.value; bd.querySelector('#auFiV').textContent = el.value; });
    on(bd, '#auFo', 'input', el => { t.fo = +el.value; bd.querySelector('#auFoV').textContent = el.value; });
    on(bd, '#auW', 'input', el => { S.vidVol = +el.value; bd.querySelector('#auWV').textContent = el.value; if (gVid) gVid.gain.value = S.vidVol; });
    on(bd, '#auV,#auFi,#auFo,#auW', 'change', () => commit());
    bd.querySelector('#auL').onchange = e => { t.loop = e.target.checked; if (!t.loop) { delete t.loopShift; t.t1 = Math.min(t.t1, t.t0 + (audEnd(t) - (t.off || 0))); } redo(); };
    bd.querySelector('#auAll').onclick = () => { t.t1 = total; if (b && audEnd(t) - (t.off || 0) < total - t.t0 - 0.1) t.loop = true; redo(); };
    bd.querySelector('#auDup').onclick = () => {
      const L = len(), nid = 'a' + Date.now(), n = { ...t, id: nid, t0: Math.min(t.t1, total - 0.3) };
      n.t1 = Math.min(total, n.t0 + L); audBuf[nid] = audBuf[t.id]; audMem[nid] = audMem[t.id]; audPeaks[nid] = audPeaks[t.id];
      S.texts.push(n); selText = nid; commit(); openAudio(nid);
    };
    bd.querySelector('#auP').onclick = () => { closeSheet(); seekOut(Math.max(0, t.t0)); play(); };
    bd.querySelector('#auSw').onclick = () => pickAudio(async ({ bytes, buf, name }) => {
      delete audBuf[t.id]; delete audPeaks[t.id]; t.store = await saveAudBytes(t.id, bytes); audBuf[t.id] = buf; t.text = '♪ ' + name;
      t.off = 0; t.end = buf.duration; delete t.loopShift; if (!t.loop) t.t1 = Math.min(total, t.t0 + buf.duration); redo();
    });
    bd.querySelector('#auNew').onclick = () => { selText = null; openAudio(); };
    bd.querySelector('#auDel').onclick = () => { S.texts = S.texts.filter(x => x !== t); selText = null; commit(); closeSheet(); };
  });
}

/* ---------- edição de áudio: forma de onda, recorte, dividir, mover ---------- */
const audPeaks = {};
function peaksOf(id) {                          // picos da forma de onda (2000 colunas) do arquivo inteiro
  if (audPeaks[id]) return audPeaks[id];
  const b = audBuf[id]; if (!b) return null;
  const n = 2000, d = b.getChannelData(0), d2 = b.numberOfChannels > 1 ? b.getChannelData(1) : null, step = Math.max(1, Math.floor(d.length / n)), p = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0; const a = i * step, e = Math.min(d.length, a + step); for (let k = a; k < e; k += 4) { const v = Math.abs(d[k]) + (d2 ? Math.abs(d2[k]) : 0); if (v > m) m = v; } p[i] = d2 ? m / 2 : m; }
  let mx = 0.0001; for (const v of p) if (v > mx) mx = v; for (let i = 0; i < n; i++) p[i] /= mx;
  return (audPeaks[id] = p);
}
const audEnd = t => { const b = audBuf[t.id]; const D = b ? b.duration : (t.end || 0); return clamp(t.end || D, (t.off || 0) + 0.1, D || 1e9); };
/* desenha a onda do trecho de origem [s0, s1] num canvas (com repetição se o clipe tocar em loop) */
function drawWave(c, t, w, h, col) {
  const k = c.getContext('2d'), b = audBuf[t.id], P = b && peaksOf(t.id);
  k.clearRect(0, 0, w, h); if (!P) return;
  const D = b.duration, off = t.off || 0, end = audEnd(t), L = end - off, len = Math.min(t.t1, total) - t.t0;
  k.fillStyle = col;
  for (let x = 0; x < w; x++) {
    let s = (x / w) * len; if (t.loop) s = (s + (t.loopShift || 0)) % L; else if (s > L) break;
    const i = Math.floor((off + s) / D * P.length), v = P[Math.min(P.length - 1, i)] || 0, hh = Math.max(1, v * h * 0.9);
    k.fillRect(x, (h - hh) / 2, 1, hh);
  }
}
function audLane(frag) {
  const auds = S.texts.filter(t => t.kind === 'aud');
  $('#tlWrap').classList.toggle('aud', auds.length > 0);
  const dpr = Math.min(2, devicePixelRatio || 1);
  for (const t of auds) {
    const w = Math.max(14, (Math.min(t.t1, total) - t.t0) * PPS), el = document.createElement('div');
    el.className = 'abar' + (selText === t.id ? ' sel' : ''); el.dataset.id = t.id; el.style.left = t.t0 * PPS + 'px'; el.style.width = w + 'px';
    const c = document.createElement('canvas'), cw = Math.min(w, 3000); c.width = Math.round(cw * dpr); c.height = Math.round(30 * dpr); c.style.width = w + 'px';
    el.appendChild(c); const s = document.createElement('span'); s.textContent = t.text; el.appendChild(s); frag.appendChild(el);
    const paint = () => drawWave(c, t, c.width, c.height, 'rgba(59,10,36,.55)');
    if (audBuf[t.id]) paint(); else loadAud(t).then(b => { if (b) paint(); });
  }
}
function splitAud(t, at) {                      // divide o clipe no instante "at" do vídeo
  if (at <= t.t0 + 0.15 || at >= Math.min(t.t1, total) - 0.15) { toast('Coloque a agulha no meio do áudio para dividir.'); return null; }
  const nid = 'a' + Date.now(), off = t.off || 0, end = audEnd(t), L = end - off;
  let nOff = off + (at - t.t0); if (t.loop) nOff = off + ((at - t.t0) % L);
  const n = { ...t, id: nid, t0: at, off: nOff, fi: 0.05, end };
  if (t.loop) n.off = off, n.loopShift = nOff - off;     // no loop, a parte 2 continua de onde parou
  audBuf[nid] = audBuf[t.id]; audMem[nid] = audMem[t.id]; audPeaks[nid] = audPeaks[t.id];
  t.t1 = at; t.fo = Math.min(t.fo || 0, 0.05); if (!t.loop) t.end = nOff;
  S.texts.splice(S.texts.indexOf(t) + 1, 0, n);
  return n;
}
/* editor de recorte: duas alças sobre a onda do arquivo inteiro */
function trimEditor(bd, t) {
  const c = bd.querySelector('#auWave'); if (!c) return;
  const b = audBuf[t.id], D = b.duration, dpr = Math.min(2, devicePixelRatio || 1);
  const W = c.clientWidth || 320, H = 84; c.width = W * dpr; c.height = H * dpr;
  const k = c.getContext('2d'), P = peaksOf(t.id);
  const lbl = bd.querySelector('#auTr');
  const paint = () => {
    const off = t.off || 0, end = audEnd(t), x0 = off / D * W, x1 = end / D * W;
    k.setTransform(dpr, 0, 0, dpr, 0, 0); k.clearRect(0, 0, W, H);
    for (let x = 0; x < W; x++) { const v = P[Math.floor(x / W * P.length)] || 0, hh = Math.max(1, v * (H - 20)); k.fillStyle = x >= x0 && x <= x1 ? '#f472b6' : '#4b3a45'; k.fillRect(x, (H - hh) / 2, 1, hh); }
    k.fillStyle = 'rgba(244,114,182,.12)'; k.fillRect(x0, 0, x1 - x0, H);
    for (const x of [x0, x1]) { k.fillStyle = '#fff'; k.fillRect(x - 1.5, 0, 3, H); k.beginPath(); k.arc(x, H / 2, 9, 0, 7); k.fill(); k.fillStyle = '#f472b6'; k.beginPath(); k.arc(x, H / 2, 4, 0, 7); k.fill(); }
    lbl.textContent = `Usando de ${fmtT(off)} até ${fmtT(end)} do áudio (${(end - off).toFixed(1).replace('.', ',')} s)`;
  };
  let drag = null;
  const pos = e => { const r = c.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * D; };
  c.onpointerdown = e => { const s = pos(e), off = t.off || 0, end = audEnd(t); drag = Math.abs(s - off) < Math.abs(s - end) ? 'a' : 'b'; try { c.setPointerCapture(e.pointerId); } catch (_) { } c.onpointermove(e); };
  c.onpointermove = e => {
    if (!drag) return; const s = pos(e);
    if (drag === 'a') t.off = clamp(s, 0, audEnd(t) - 0.2); else t.end = clamp(s, (t.off || 0) + 0.2, D);
    if (!t.loop) t.t1 = Math.min(total, t.t0 + (audEnd(t) - (t.off || 0)));
    delete t.loopShift; paint(); buildTimeline();
  };
  c.onpointerup = c.onpointercancel = () => { if (drag) { drag = null; commit(); bd.querySelector("#auI").textContent = `No vídeo: toca de ${fmtT(t.t0)} até ${fmtT(Math.min(t.t1, total))}`; } };
  paint();
}

/* ---------- arrastar blocos na linha do tempo: mover, encurtar e aumentar pelas pontas ---------- */
let tlDrag = null, tlDragged = false;
const SNAP = 0.15;
function snapT(v, t) {                         // encaixa na agulha e nas pontas dos outros blocos
  const cands = [0, total, curOut];
  for (const x of S.texts) if (x !== t && (x.kind === 'aud') === (t.kind === 'aud')) cands.push(x.t0, Math.min(x.t1, total));
  let best = v, bd = SNAP;
  for (const c of cands) { const d = Math.abs(c - v); if (d < bd) { bd = d; best = c; } }
  if (best !== v && best !== snapT.last) { try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } }
  snapT.last = best !== v ? best : null;
  return best;
}
tlc.addEventListener('pointerdown', e => {
  const el = e.target.closest('.abar,.tbar'); if (!el) return;
  const t = S.texts.find(x => x.id === el.dataset.id); if (!t) return;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, edge = Math.min(22, r.width * 0.3);
  const mode = r.width < 40 ? 'm' : x < edge ? 'l' : x > r.width - edge ? 'r' : 'm';
  tlDrag = { t, el, mode, x0: e.clientX, y0: e.clientY, a: { t0: t.t0, t1: Math.min(t.t1, total), off: t.off || 0, end: t.end, shift: t.loopShift || 0 }, moved: false };
  tlDragged = false;
  try { el.setPointerCapture(e.pointerId); } catch (_) { }
  e.stopPropagation();
});
tlc.addEventListener('pointermove', e => {
  const D = tlDrag; if (!D) return;
  const dx = e.clientX - D.x0;
  if (!D.moved && Math.abs(dx) < 6) return;
  if (!D.moved) { D.moved = true; pause(); D.el.classList.add('drag'); }
  e.preventDefault();
  const t = D.t, a = D.a, dt = dx / PPS, len = a.t1 - a.t0, isA = t.kind === 'aud', b = isA && audBuf[t.id];
  if (D.mode === 'm') {
    let n0 = clamp(a.t0 + dt, 0, Math.max(0, total - Math.min(len, total)));
    const s0 = snapT(n0, t), s1 = snapT(n0 + len, t);
    if (s0 !== n0) n0 = s0; else if (s1 !== n0 + len) n0 = s1 - len;
    t.t0 = clamp(n0, 0, Math.max(0, total - 0.1)); t.t1 = t.t0 + len;
  } else if (D.mode === 'l') {
    let lo = 0;
    if (isA && !t.loop) lo = a.t0 - a.off;              // não dá para começar antes do início do arquivo
    let n0 = clamp(snapT(a.t0 + dt, t), Math.max(0, lo), a.t1 - 0.2), d = n0 - a.t0;
    t.t0 = n0;
    if (isA) { if (t.loop) t.loopShift = a.shift + d; else t.off = a.off + d; }
  } else {
    let hi = total;
    if (isA && !t.loop && b) hi = Math.min(total, a.t0 + (b.duration - a.off));   // até o fim do arquivo
    t.t1 = clamp(snapT(a.t1 + dt, t), a.t0 + 0.2, hi);
    if (isA && !t.loop) t.end = (t.off || 0) + (t.t1 - t.t0);
  }
  D.el.style.left = t.t0 * PPS + 'px'; D.el.style.width = Math.max(14, (Math.min(t.t1, total) - t.t0) * PPS) + 'px';
  D.el.dataset.tip = D.mode === 'm' ? fmtT(t.t0) : D.mode === 'l' ? '⇤ ' + fmtT(t.t0) : fmtT(Math.min(t.t1, total)) + ' ⇥';
  if (isA) { const c = D.el.querySelector('canvas'); if (c) { c.style.width = D.el.style.width; } }
  dirty = true;
});
const tlDragEnd = () => {
  const D = tlDrag; tlDrag = null; if (!D) return;
  if (D.moved) { tlDragged = true; selText = D.t.id; commit(); setTimeout(() => tlDragged = false, 60); }
};
tlc.addEventListener('pointerup', tlDragEnd);
tlc.addEventListener('pointercancel', tlDragEnd);
/* recortar trechos do vídeo puxando as pontas (trecho selecionado) */
let segDrag = null;
tlc.addEventListener('pointerdown', e => {
  const h = e.target.closest('.sh'); if (!h) return;
  const i = +h.dataset.i, g = S.segs[i]; if (!g) return;
  segDrag = { i, sd: h.dataset.sd, x0: e.clientX, s: g.s, e: g.e, el: h.parentElement, left: offs[i] * PPS, moved: false };
  try { h.setPointerCapture(e.pointerId); } catch (_) { }
  pause(); e.stopPropagation(); e.preventDefault();
});
tlc.addEventListener('pointermove', e => {
  const D = segDrag; if (!D) return;
  const dt = (e.clientX - D.x0) / PPS, g = S.segs[D.i]; if (Math.abs(e.clientX - D.x0) > 4) D.moved = true;
  if (D.sd === 'l') g.s = clamp(D.s + dt, 0, D.e - 0.2); else g.e = clamp(D.e + dt, D.s + 0.2, S.dur);
  const w = (g.e - g.s) * PPS; D.el.style.width = Math.max(2, w - 2) + 'px';
  D.el.dataset.tip = D.sd === 'l' ? '⇤ ' + fmtT(g.s) : fmtT(g.e) + ' ⇥'; D.el.classList.add('drag');
  recalc(); seekOut(D.sd === 'l' ? offs[D.i] + 0.01 : offs[D.i] + (g.e - g.s) - 0.04, true);
});
const segEnd = () => { const D = segDrag; segDrag = null; if (D && D.moved) { tlDragged = true; commit(); buildTimeline(); setTimeout(() => tlDragged = false, 60); } };
tlc.addEventListener('pointerup', segEnd); tlc.addEventListener('pointercancel', segEnd);
/* emendar áudios */
function audNeighbors(t) {
  const list = S.texts.filter(x => x.kind === 'aud' && x !== t);
  const prev = list.filter(x => Math.min(x.t1, total) <= t.t0 + 0.05).sort((p, q) => q.t1 - p.t1)[0];
  const next = list.filter(x => x.t0 >= Math.min(t.t1, total) - 0.05).sort((p, q) => p.t0 - q.t0)[0];
  return { prev, next };
}
function joinNext(t) {
  const { next } = audNeighbors(t); if (!next) return toast('Não há outro áudio depois deste.');
  const len = Math.min(next.t1, total) - next.t0;
  const sameFile = (next.store && next.store === t.store) || audBuf[next.id] === audBuf[t.id];
  const contiguous = !t.loop && !next.loop && sameFile && Math.abs((next.off || 0) - audEnd(t)) < 0.05;
  if (contiguous) {                                       // as duas partes eram uma só: vira um bloco de novo
    t.t1 = Math.min(total, t.t1 + len); t.end = audEnd(next); t.fo = next.fo;
    S.texts = S.texts.filter(x => x !== next); toast('Áudios emendados num bloco só.');
  } else { next.t0 = Math.min(t.t1, total); next.t1 = Math.min(total, next.t0 + len); toast('O próximo áudio foi encostado no final deste.'); }
  commit();
}

/* ---------- motion profissional: tipografia cinética, marca-texto, citação, impacto, foco, seta, plantão, progresso, local, reações, abertura ---------- */
const PRO = {
  palavras: ['Palavra por palavra', 'Tipografia cinética: as palavras entram grandes no ritmo da fala'],
  destaque: ['Marca-texto', 'Frase com uma palavra destacada por uma faixa colorida que passa por trás'],
  citacao: ['Citação', 'Aspas grandes, frase em destaque e o nome de quem falou'],
  impacto: ['Impacto', 'Tremor na tela, flash e palavra gigante com efeito RGB'],
  foco: ['Foco (holofote)', 'Escurece em volta e destaca um ponto do vídeo com um círculo e legenda'],
  seta: ['Seta desenhada', 'Seta feita à mão apontando para um ponto, com etiqueta'],
  plantao: ['Vinheta de plantão', 'Faixas diagonais varrem a tela e entram o selo e o título'],
  progresso: ['Barra de progresso', 'Barra no topo mostrando quanto falta do vídeo (prende a atenção)'],
  local: ['Localização', 'Alfinete de mapa pulando com o nome do lugar'],
  reacoes: ['Reações', 'Emojis subindo pela lateral da tela'],
  abertura: ['Abertura cinema', 'Faixas pretas fecham e o título aparece espaçado, estilo filme'],
};
Object.assign(FXS, PRO);
const proCol = t => t.c1 || MX.red;
function wrapLines(c, txt, maxW, maxL = 3) {
  const ws = String(txt || '').split(/\s+/).filter(Boolean), L = []; let cur = '';
  for (const w of ws) { const tst = cur ? cur + ' ' + w : w; if (c.measureText(tst).width > maxW && cur) { L.push(cur); cur = w; } else cur = tst; }
  if (cur) L.push(cur); return L.slice(0, maxL);
}
/* tremor do impacto: mexe o quadro do vídeo já desenhado */
let shakeCv = null;
function shakeLayout(W, H, o) {
  const t = S.texts.find(t => t.kind === 'fx' && t.fx === 'impacto' && o >= t.t0 && o < t.t0 + 0.5); if (!t) return;
  const d = o - t.t0, k = Math.min(W, H) / 1080, amp = 28 * k * (1 - d / 0.5) ** 2, dx = Math.sin(d * 90) * amp, dy = Math.cos(d * 70) * amp * 0.7;
  if (!shakeCv) shakeCv = document.createElement('canvas');
  if (shakeCv.width !== W || shakeCv.height !== H) { shakeCv.width = W; shakeCv.height = H; }
  shakeCv.getContext('2d').drawImage(cv, 0, 0);
  ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); const z = 1.06;
  ctx.drawImage(shakeCv, dx - W * (z - 1) / 2, dy - H * (z - 1) / 2, W * z, H * z); ctx.restore();
}
function drawPro(c, W, H, o, t, k, a) {
  const d = o - t.t0, y = t.y * H, col = proCol(t), up = s2 => String(s2 || '').toUpperCase();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (t.fx === 'palavras') {
    let items = t.items && t.items.length ? t.items : null;
    if (!items) { const ws = String(t.text || '').split(/\s+/).filter(Boolean), span = Math.max(0.4, (Math.min(t.t1, total) - t.t0 - 0.5)) / Math.max(1, ws.length); items = ws.map((w, i) => ({ text: w, o: t.t0 + i * span })); }
    let cur = -1; items.forEach((it, i) => { if (o >= it.o) cur = i; }); if (cur < 0) return null;
    for (let j = Math.max(0, cur - 2); j <= cur; j++) {
      const it = items[j], age = cur - j, p = easeBack((o - it.o) / 0.28), key = clean(it.text).length >= 6 && !STOP.has(clean(it.text).toLowerCase());
      const fs = (age ? 64 : 140) * k, yy = y - age * 110 * k - (age ? 40 * k : 0);
      c.save(); c.globalAlpha = a * (age ? 0.55 / age : 1); c.translate(W / 2, yy); const sc = age ? 1 : 0.6 + 0.4 * p; c.scale(sc, sc);
      const f = fitFont(c, up(it.text), 900, fs, 960 * k);
      if (!age) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillText(up(it.text), 6 * k, 8 * k); }
      c.fillStyle = !age && key ? col : MX.white; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18 * k; c.fillText(up(it.text), 0, 0); c.restore();
    }
    return [60 * k, y - 300 * k, W - 120 * k, 400 * k];
  }
  if (t.fx === 'destaque') {
    const txt = t.text || '', key = (t.sub || '').trim() || txt.split(/\s+/).reduce((m, w) => clean(w).length > clean(m).length ? w : m, '');
    c.save(); c.globalAlpha = a; c.font = `900 ${78 * k}px ${SANS}`;
    const lines = wrapLines(c, up(txt), 900 * k, 3), lh = 100 * k, y0 = y - (lines.length - 1) * lh / 2;
    const ki = lines.findIndex(l => l.includes(up(key)));
    lines.forEach((ln, i) => {
      const yy = y0 + i * lh, tw = c.measureText(ln).width, x0 = W / 2 - tw / 2, pin = clamp((d - i * 0.12) / 0.3, 0, 1);
      c.globalAlpha = a * pin;
      if (i === ki && key) {
        const pre = ln.slice(0, ln.indexOf(up(key))), kx = x0 + c.measureText(pre).width, kw = c.measureText(up(key)).width, sw = clamp((d - 0.35) / 0.45, 0, 1);
        c.fillStyle = col; c.beginPath(); c.moveTo(kx - 14 * k, yy - 46 * k); c.lineTo(kx - 14 * k + (kw + 28 * k) * sw + 8 * k, yy - 50 * k); c.lineTo(kx - 14 * k + (kw + 28 * k) * sw, yy + 44 * k); c.lineTo(kx - 18 * k, yy + 40 * k); c.fill();
      }
      c.fillStyle = MX.white; c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 16 * k; c.fillText(ln, W / 2, yy + 4 * k); c.shadowBlur = 0;
      if (i === ki && key && d > 0.5) { const pre = ln.slice(0, ln.indexOf(up(key))), kx = x0 + c.measureText(pre).width; c.textAlign = 'left'; c.fillStyle = ink(col); c.fillText(up(key), kx, yy + 4 * k); c.textAlign = 'center'; }
    });
    c.restore(); return [60 * k, y0 - 60 * k, W - 120 * k, lines.length * lh + 30 * k];
  }
  if (t.fx === 'citacao') {
    c.save(); c.globalAlpha = a; c.font = `italic 700 ${62 * k}px ${SERIF}`;
    const lines = wrapLines(c, t.text, 820 * k, 4), lh = 78 * k, bh = lines.length * lh + (t.sub ? 120 * k : 70 * k) + 60 * k, bw = 940 * k, x0 = (W - bw) / 2, y0 = y - bh / 2, e = easeBack(d / 0.5);
    c.translate(0, (1 - e) * 60 * k);
    c.fillStyle = 'rgba(14,11,10,.86)'; rr(c, x0, y0, bw, bh, 26 * k); c.fill();
    c.fillStyle = col; c.fillRect(x0, y0 + 30 * k, 10 * k, bh - 60 * k);
    c.font = `900 ${190 * k}px ${SERIF}`; c.fillStyle = col; c.textAlign = 'left'; c.fillText('“', x0 + 30 * k, y0 + 40 * k);
    c.font = `italic 700 ${62 * k}px ${SERIF}`; c.fillStyle = MX.white;
    lines.forEach((ln, i) => { c.globalAlpha = a * clamp((d - 0.25 - i * 0.18) / 0.3, 0, 1); c.fillText(ln, x0 + 70 * k, y0 + 90 * k + i * lh); });
    if (t.sub) { c.globalAlpha = a * clamp((d - 0.4 - lines.length * 0.18) / 0.3, 0, 1); c.font = `800 ${34 * k}px ${SANS}`; c.fillStyle = col; c.fillText('— ' + t.sub, x0 + 70 * k, y0 + bh - 60 * k); }
    c.restore(); return [x0, y0, bw, bh];
  }
  if (t.fx === 'impacto') {
    if (d < 0.14) { c.save(); c.globalAlpha = (1 - d / 0.14) * 0.85; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.restore(); }
    const p = clamp(d / 0.22, 0, 1), sc = 2.4 - 1.4 * easeOut(p);
    c.save(); c.globalAlpha = a; c.translate(W / 2, y); c.scale(sc, sc);
    const f = fitFont(c, up(t.text), 'italic 900', 150 * k, 900 * k), off = (1 - p) * 18 * k + 5 * k;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255,0,60,.85)'; c.fillText(up(t.text), -off, 0); c.fillStyle = 'rgba(0,220,255,.85)'; c.fillText(up(t.text), off, 0);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = MX.white; c.fillText(up(t.text), 0, 0);
    c.lineWidth = 5 * k; c.strokeStyle = col; c.strokeText(up(t.text), 0, 0);
    c.restore(); return [60 * k, y - 110 * k, W - 120 * k, 220 * k];
  }
  if (t.fx === 'foco') {
    const cx = t.x * W, cy = y, R0 = (t.r || 0.26) * W, p = easeOut(d / 0.55), R = R0 + (1 - p) * W;
    c.save(); c.globalAlpha = a;
    const g = c.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.25); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = col; c.lineWidth = 6 * k; c.shadowColor = col; c.shadowBlur = 20 * k; c.setLineDash([24 * k, 14 * k]); c.lineDashOffset = -o * 60 * k;
    c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke(); c.setLineDash([]); c.shadowBlur = 0;
    if (t.text) { c.font = `800 ${38 * k}px ${SANS}`; const tw = c.measureText(t.text).width + 50 * k, ly = Math.min(H - 60 * k, cy + R + 50 * k);
      c.globalAlpha = a * clamp((d - 0.4) / 0.3, 0, 1); c.fillStyle = col; rr(c, cx - tw / 2, ly - 30 * k, tw, 60 * k, 30 * k); c.fill(); c.fillStyle = ink(col); c.fillText(t.text, cx, ly + 2 * k); }
    c.restore(); return [cx - R0, cy - R0, R0 * 2, R0 * 2];
  }
  if (t.fx === 'seta') {
    const tx = t.x * W, ty = y, sx = clamp(tx + (t.x > 0.5 ? -300 : 300) * k, 120 * k, W - 120 * k), sy = ty + (t.y > 0.5 ? -320 : 320) * k;
    const mx = (sx + tx) / 2 + (ty - sy) * 0.25, my = (sy + ty) / 2 - (tx - sx) * 0.25, p = easeOut(d / 0.6);
    const Q = s2 => [(1 - s2) ** 2 * sx + 2 * (1 - s2) * s2 * mx + s2 * s2 * tx, (1 - s2) ** 2 * sy + 2 * (1 - s2) * s2 * my + s2 * s2 * ty];
    c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 11 * k; c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 10 * k;
    const seed = Math.floor(o * 8); c.beginPath();
    for (let i = 0; i <= 30 * p; i++) { const [px, py] = Q(i / 30); c.lineTo(px + (rnd(seed + i) - 0.5) * 3 * k, py + (rnd(seed + i + 50) - 0.5) * 3 * k); }
    c.stroke();
    if (p > 0.9) { const [ax, ay] = Q(0.9), an = Math.atan2(ty - ay, tx - ax), L = 46 * k; c.beginPath(); c.moveTo(tx - Math.cos(an - 0.5) * L, ty - Math.sin(an - 0.5) * L); c.lineTo(tx, ty); c.lineTo(tx - Math.cos(an + 0.5) * L, ty - Math.sin(an + 0.5) * L); c.stroke(); }
    if (t.text) { c.shadowBlur = 0; c.font = `900 ${44 * k}px ${SANS}`; const tw = c.measureText(up(t.text)).width + 50 * k, ly = sy + (t.y > 0.5 ? -40 : 40) * k, lx = clamp(sx, tw / 2 + 20 * k, W - tw / 2 - 20 * k), q = easeBack(d / 0.4);
      c.save(); c.translate(lx, ly); c.scale(q, q); c.rotate(-0.04); c.fillStyle = MX.white; rr(c, -tw / 2, -36 * k, tw, 72 * k, 12 * k); c.fill(); c.fillStyle = '#111'; c.fillText(up(t.text), 0, 2 * k); c.restore(); }
    c.restore(); return [tx - 60 * k, ty - 60 * k, 120 * k, 120 * k];
  }
  if (t.fx === 'plantao') {
    const len = Math.min(t.t1, total) - t.t0, rem = Math.min(t.t1, total) - o, pin = easeOut(d / 0.5), pout = easeOut(rem / 0.45);
    c.save();
    for (let i = 0; i < 3; i++) {             // faixas diagonais varrendo
      const q = clamp((d - i * 0.08) / 0.55, 0, 1), sweep = (easeOut(q) * 2.4 - 1.2) * W;
      if (q <= 0 || q >= 1) continue;
      c.save(); c.translate(W / 2 + sweep, H / 2); c.rotate(-0.35); c.fillStyle = i === 1 ? '#fff' : col; c.globalAlpha = 0.95; c.fillRect(-W * 0.18, -H, W * (0.22 - i * 0.05), H * 2); c.restore();
    }
    const m = Math.min(pin, pout), e = easeBack(clamp((d - 0.35) / 0.4, 0, 1));
    if (d > 0.35) {
      c.globalAlpha = m; const bw = 900 * k, bh = (t.sub ? 230 : 170) * k, x0 = (W - bw) / 2, y0 = y - bh / 2;
      c.save(); c.translate(W / 2, y); c.scale(0.8 + 0.2 * e, 0.8 + 0.2 * e); c.translate(-W / 2, -y);
      c.fillStyle = 'rgba(12,10,9,.92)'; rr(c, x0, y0, bw, bh, 18 * k); c.fill();
      c.fillStyle = col; rr(c, x0, y0, 290 * k, 64 * k, 18 * k); c.fill(); c.fillRect(x0, y0 + 40 * k, 290 * k, 24 * k);
      c.font = `900 ${34 * k}px ${SANS}`; c.fillStyle = ink(col); c.textAlign = 'left';
      if (Math.floor(o * 2.5) % 2 === 0) { c.beginPath(); c.arc(x0 + 34 * k, y0 + 33 * k, 10 * k, 0, 7); c.fill(); }
      c.fillText(up(t.tag || 'PLANTÃO'), x0 + 56 * k, y0 + 34 * k);
      c.fillStyle = MX.white; fitFont(c, up(t.text), 900, 72 * k, bw - 60 * k); c.fillText(up(t.text), x0 + 30 * k, y0 + 116 * k);
      if (t.sub) { c.font = `600 ${36 * k}px ${SANS}`; c.fillStyle = MX.gray; c.fillText(t.sub, x0 + 32 * k, y0 + 184 * k); }
      c.restore();
    }
    c.restore(); return [60 * k, y - 120 * k, W - 120 * k, 240 * k];
  }
  if (t.fx === 'progresso') {
    const top = t.y < 0.5, h = 12 * k, yy = top ? 0 : H - h, p = clamp((o - t.t0) / Math.max(0.1, Math.min(t.t1, total) - t.t0), 0, 1);
    c.save(); c.globalAlpha = 0.9; c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, yy, W, h);
    const g = c.createLinearGradient(0, 0, W * p, 0); g.addColorStop(0, col); g.addColorStop(1, MX.salmon);
    c.fillStyle = g; c.shadowColor = col; c.shadowBlur = 14 * k; c.fillRect(0, yy, W * p, h);
    c.beginPath(); c.arc(W * p, yy + h / 2, h * 0.9, 0, 7); c.fillStyle = '#fff'; c.fill(); c.restore();
    return null;
  }
  if (t.fx === 'local') {
    const x = t.x * W, bounce = Math.abs(Math.sin(Math.min(d, 1.2) * 6)) * (1 - Math.min(d, 1.2) / 1.2) * 40 * k, drop = (1 - easeBack(d / 0.45)) * -200 * k;
    c.save(); c.globalAlpha = a; c.textAlign = 'left';
    c.font = `900 ${46 * k}px ${SANS}`; const tw = Math.max(c.measureText(up(t.text)).width, t.sub ? (c.font = `600 ${32 * k}px ${SANS}`, c.measureText(t.sub).width) : 0) + 140 * k;
    const bh = (t.sub ? 130 : 96) * k, bx = clamp(x - 60 * k, 20 * k, W - tw - 20 * k), by = y - bh / 2, sw = easeOut(clamp((d - 0.3) / 0.4, 0, 1));
    c.save(); c.beginPath(); c.rect(bx, by - 20 * k, tw * sw, bh + 40 * k); c.clip();
    c.fillStyle = 'rgba(12,10,9,.88)'; rr(c, bx, by, tw, bh, bh / 2); c.fill();
    c.font = `900 ${46 * k}px ${SANS}`; c.fillStyle = MX.white; c.fillText(up(t.text), bx + 110 * k, by + (t.sub ? 48 : 50) * k);
    if (t.sub) { c.font = `600 ${32 * k}px ${SANS}`; c.fillStyle = MX.gray; c.fillText(t.sub, bx + 112 * k, by + 98 * k); }
    c.restore();
    const px = bx + 55 * k, py = by + bh / 2 - bounce + drop;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(px, by + bh / 2 + 34 * k, 22 * k * (1 - bounce / (60 * k)), 7 * k, 0, 0, 7); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(px, py - 14 * k, 30 * k, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(px, py + 34 * k); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py - 14 * k, 11 * k, 0, 7); c.fill();
    c.restore(); return [bx, by, tw, bh];
  }
  if (t.fx === 'reacoes') {
    const em = [...String(t.text || '❤️ 🔥 👏')].filter(ch => ch.trim()).join('').match(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*/gu) || ['❤️'];
    const len = Math.min(t.t1, total) - t.t0, n = Math.round(len * 6), x0 = (t.x > 0.5 ? 0.86 : 0.14) * W;
    c.save();
    for (let i = 0; i < n; i++) {
      const born = i / 6, life = 2.2, age = d - born; if (age < 0 || age > life) continue;
      const q = age / life, sz = (60 + rnd(i) * 50) * k, xx = x0 + Math.sin(age * 3 + i) * 50 * k + (rnd(i + 9) - 0.5) * 120 * k, yy = H * 0.92 - q * H * 0.6;
      c.globalAlpha = a * Math.min(1, (1 - q) * 2) * Math.min(1, age * 5); c.font = `${sz}px system-ui, "Apple Color Emoji", "Noto Color Emoji"`;
      c.save(); c.translate(xx, yy); const s2 = Math.min(1, age * 6); c.scale(s2, s2); c.rotate((rnd(i + 3) - 0.5) * 0.5); c.fillText(em[i % em.length], 0, 0); c.restore();
    }
    c.restore(); return null;
  }
  if (t.fx === 'abertura') {
    const rem = Math.min(t.t1, total) - o, m = Math.min(easeOut(d / 0.6), easeOut(rem / 0.5)), bh = H * 0.13 * m;
    c.save(); c.fillStyle = '#000'; c.fillRect(0, 0, W, bh); c.fillRect(0, H - bh, W, bh);
    const q = clamp((d - 0.4) / 1.2, 0, 1);
    c.globalAlpha = Math.min(1, q * 2) * Math.min(1, rem / 0.5);
    c.font = `300 ${80 * k}px ${SANS}`; if ('letterSpacing' in c) c.letterSpacing = `${(6 + 22 * easeOut(q)) * k}px`;
    c.fillStyle = MX.white; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 24 * k; fitFont(c, up(t.text), 300, 80 * k, 900 * k); c.fillText(up(t.text), W / 2, y);
    if (t.sub) { if ('letterSpacing' in c) c.letterSpacing = `${8 * k}px`; c.font = `700 ${30 * k}px ${SANS}`; c.fillStyle = col; c.fillText(up(t.sub), W / 2, y + 80 * k); }
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.globalAlpha = Math.min(1, q * 2) * 0.8; c.fillStyle = col; const lw = 260 * k * easeOut(q); c.fillRect(W / 2 - lw / 2, y - 80 * k, lw, 4 * k);
    c.restore(); return [80 * k, y - 120 * k, W - 160 * k, 240 * k];
  }
  return null;
}
const PRO_DEF = {        // padrões ao adicionar no ponto da agulha
  palavras: (ws, t0) => { const it = wordsIn(t0, t0 + 3.5).slice(0, 8).map(v => ({ text: clean(v.text), o: v.o0 })).filter(x => x.text); return { text: it.map(x => x.text).join(' ') || 'SUA FRASE AQUI', items: it.length ? it : null, y: 0.62, t1: Math.min(total, (it.length ? it[it.length - 1].o : t0 + 2.5) + 1.2) }; },
  destaque: ws => ({ text: ws.slice(0, 6).join(' ') || 'Frase com palavra importante', sub: '', y: 0.66, dur: 3 }),
  citacao: ws => ({ text: ws.slice(0, 12).join(' ') || 'Escreva aqui a frase', sub: 'Fabio Huntter', y: 0.62, dur: 4.5 }),
  impacto: (ws, t0, kw) => ({ text: kw[0] || ws[0] || 'ATENÇÃO', y: 0.5, dur: 1.4 }),
  foco: () => ({ text: 'Olha aqui', x: 0.5, y: 0.42, r: 0.26, dur: 3 }),
  seta: () => ({ text: 'Repare', x: 0.62, y: 0.42, dur: 3 }),
  plantao: ws => ({ text: ws.slice(0, 5).join(' ') || 'Notícia urgente', sub: 'TV Huntter News', tag: 'PLANTÃO', y: 0.7, dur: 3.5 }),
  progresso: () => ({ text: '', y: 0.02, t0: 0, t1: total }),
  local: () => ({ text: 'São Luís', sub: 'Maranhão', x: 0.06, y: 0.17, dur: 4 }),
  reacoes: () => ({ text: '❤️ 🔥 👏 😂', x: 0.86, y: 0.8, dur: 4 }),
  abertura: ws => ({ text: ws.slice(0, 3).join(' ') || 'TV Huntter News', sub: 'Apresenta', y: 0.48, dur: 4 }),
};

/* ---------- legendas soltas na linha do tempo: arrastar para acertar com a fala ---------- */
let capTl = null;
tlc.addEventListener('pointerdown', e => {
  const el = e.target.closest('.cap'); if (!el || !S.words) return;
  const g = groups[+el.dataset.gi]; if (!g) return;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, edge = Math.min(20, r.width * 0.3);
  const mode = r.width < 36 ? 'm' : x < edge ? 'l' : x > r.width - edge ? 'r' : 'm';
  const ws = g.ws.map(v => v.w), gi2 = +el.dataset.gi, pg2 = groups[gi2 - 1], ng = groups[gi2 + 1];
  const lo = pg2 ? pg2.ws[pg2.ws.length - 1].w.t1 + 0.02 : 0, hi = ng ? ng.ws[0].w.t0 - 0.02 : S.dur;
  capTl = { el, g, ws, mode, lo, hi, x0: e.clientX, orig: ws.map(w => [w.t0, w.t1]), gs: ws[0].t0, ge: ws[ws.length - 1].t1, o0: g.o0, o1: g.o1, moved: false };
  try { el.setPointerCapture(e.pointerId); } catch (_) { }
  e.stopPropagation();
});
tlc.addEventListener('pointermove', e => {
  const D = capTl; if (!D) return;
  const dx = e.clientX - D.x0; if (!D.moved && Math.abs(dx) < 6) return;
  if (!D.moved) { D.moved = true; pause(); D.el.classList.add('drag'); }
  e.preventDefault();
  const dt = dx / PPS;
  let ns = D.gs, ne = D.ge;
  // cada frase anda até encostar na vizinha (o que se vê na linha do tempo é o que aparece no vídeo)
  if (D.mode === 'm') { const sh = clamp(dt, D.lo - D.gs, D.hi - D.ge); ns += sh; ne += sh; }
  else if (D.mode === 'l') ns = clamp(D.gs + dt, D.lo, D.ge - 0.15); else ne = clamp(D.ge + dt, D.gs + 0.15, D.hi);
  const k = (ne - ns) / Math.max(0.01, D.ge - D.gs);
  D.ws.forEach((w, i) => { w.t0 = ns + (D.orig[i][0] - D.gs) * k; w.t1 = ns + (D.orig[i][1] - D.gs) * k; });
  const o0 = D.o0 + (ns - D.gs), o1 = D.o0 + (ne - D.gs);
  D.el.style.left = o0 * PPS + 'px'; D.el.style.width = Math.max(4, (o1 - o0) * PPS - 2) + 'px';
  const sh = ns - D.gs; D.el.dataset.tip = D.mode === 'm' ? (sh >= 0 ? '+' : '') + sh.toFixed(2).replace('.', ',') + ' s' : D.mode === 'l' ? '⇤ ' + fmtT(o0) : fmtT(o1) + ' ⇥';
  buildGroups(); dirty = true;
  if (!playing) seekOut(Math.max(0, D.mode === 'r' ? o1 - 0.05 : o0 + 0.02), true);
});
const capTlEnd = () => { const D = capTl; capTl = null; if (D && D.moved) { tlDragged = true; commit(); setTimeout(() => tlDragged = false, 60); } };
tlc.addEventListener('pointerup', capTlEnd); tlc.addEventListener('pointercancel', capTlEnd);

/* ---------- zoom da linha do tempo ---------- */
function tlZoom(f) {
  const n = clamp(Math.round(PPS * f), 14, 240); if (n === PPS) return;
  PPS = n; buildTimeline(); tl.scrollLeft = curOut * PPS; toast(`Zoom da linha do tempo: ${Math.round(PPS / 56 * 100)}%`, 1200);
}
(() => {
  const z = document.createElement('div'); z.className = 'tlzoom';
  z.innerHTML = '<button aria-label="Diminuir zoom">−</button><button aria-label="Aumentar zoom">+</button>';
  z.children[0].onclick = () => tlZoom(1 / 1.5); z.children[1].onclick = () => tlZoom(1.5);
  $('#tlWrap').appendChild(z);
  // pinça com dois dedos na linha do tempo
  const pts = new Map(); let d0 = 0, p0 = 0;
  tl.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = Math.abs(e.touches[0].clientX - e.touches[1].clientX); p0 = PPS; } }, { passive: true });
  tl.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !d0) return;
    const d = Math.abs(e.touches[0].clientX - e.touches[1].clientX), n = clamp(Math.round(p0 * d / d0), 14, 240);
    if (Math.abs(n - PPS) >= 4) { PPS = n; buildTimeline(); tl.scrollLeft = curOut * PPS; }
  }, { passive: true });
  tl.addEventListener('touchend', () => { d0 = 0; }, { passive: true });
  tl.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); tlZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
})();

/* ---------- cor do vídeo: filtros e ajustes ---------- */
const COLOR_PRESETS = {
  original: ['Original', { b: 1, c: 1, s: 1, temp: 0, vig: 0, fade: 0 }],
  noticia: ['Notícia', { b: 1.03, c: 1.08, s: 1.1, temp: 0, vig: 0.15, fade: 0 }],
  vivo: ['Vivo', { b: 1.04, c: 1.12, s: 1.4, temp: 0.05, vig: 0, fade: 0 }],
  cinema: ['Cinema', { b: 0.96, c: 1.18, s: 0.88, temp: -0.12, vig: 0.4, fade: 0.05 }],
  quente: ['Quente', { b: 1.03, c: 1.05, s: 1.12, temp: 0.35, vig: 0.1, fade: 0 }],
  frio: ['Frio', { b: 1.01, c: 1.06, s: 1, temp: -0.35, vig: 0.1, fade: 0 }],
  dramatico: ['Dramático', { b: 0.94, c: 1.32, s: 1.05, temp: 0, vig: 0.55, fade: 0 }],
  vintage: ['Vintage', { b: 1.05, c: 0.9, s: 0.75, temp: 0.25, vig: 0.3, fade: 0.18 }],
  pb: ['Preto e branco', { b: 1.02, c: 1.18, s: 0, temp: 0, vig: 0.25, fade: 0 }],
};
const CF_OK = 'filter' in CanvasRenderingContext2D.prototype;
const colorOf = () => S.color || COLOR_PRESETS.original[1];
function colorFilter() {
  const C = colorOf(); if (!CF_OK) return '';
  if (C.b === 1 && C.c === 1 && C.s === 1) return '';
  return `brightness(${C.b}) contrast(${C.c}) saturate(${C.s})`;
}
function colorPass(W, H) {                       // temperatura, desbotado e vinheta por cima do vídeo
  const C = colorOf();
  if (C.temp) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = Math.min(0.6, Math.abs(C.temp)); ctx.fillStyle = C.temp > 0 ? '#ff9a2e' : '#2e8bff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  if (C.fade) { ctx.save(); ctx.globalCompositeOperation = 'lighten'; ctx.fillStyle = `rgba(40,36,32,${C.fade * 2})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  if (C.vig) { const g = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.45, Math.hypot(W, H) * 0.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${C.vig})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
}
function openColor() {
  pause();
  const C = { ...colorOf() };
  const cur = Object.entries(COLOR_PRESETS).find(([, v]) => JSON.stringify(v[1]) === JSON.stringify(C));
  sheet('Cor', `<p class="note">Filtros e ajustes de cor do vídeo (as imagens, textos e marca não mudam).</p>
    <div class="row">${Object.entries(COLOR_PRESETS).map(([k, v]) => `<button class="chip${cur && cur[0] === k ? ' on' : ''}" data-cp="${k}">${v[0]}</button>`).join('')}</div>
    ${range('ccB', 'Brilho', 0.6, 1.4, 0.01, C.b)}${range('ccC', 'Contraste', 0.6, 1.6, 0.01, C.c)}${range('ccS', 'Saturação (cor)', 0, 2, 0.01, C.s)}
    ${range('ccT', 'Temperatura (frio ↔ quente)', -0.6, 0.6, 0.01, C.temp)}${range('ccF', 'Desbotado', 0, 0.3, 0.01, C.fade)}${range('ccV', 'Vinheta (bordas escuras)', 0, 0.8, 0.01, C.vig)}
    ${CF_OK ? '' : '<p class="note">Neste navegador, brilho, contraste e saturação não estão disponíveis; temperatura, desbotado e vinheta funcionam.</p>'}
    <button class="chip" id="ccCmp">Segure para ver o original</button>`, b => {
    on(b, '[data-cp]', 'click', el => { S.color = { ...COLOR_PRESETS[el.dataset.cp][1] }; commit(); dirty = true; openColor(); });
    const map = { ccB: 'b', ccC: 'c', ccS: 's', ccT: 'temp', ccF: 'fade', ccV: 'vig' };
    on(b, '#ccB,#ccC,#ccS,#ccT,#ccF,#ccV', 'input', el => { S.color = { ...colorOf(), [map[el.id]]: +el.value }; b.querySelector('#' + el.id + 'V').textContent = el.value; dirty = true; });
    on(b, '#ccB,#ccC,#ccS,#ccT,#ccF,#ccV', 'change', () => commit());
    const cmp = b.querySelector('#ccCmp'); let keep = null;
    cmp.onpointerdown = () => { keep = S.color; S.color = null; dirty = true; };
    cmp.onpointerup = cmp.onpointerleave = cmp.onpointercancel = () => { if (keep !== null) { S.color = keep; keep = null; dirty = true; } };
  });
}

/* ---------- guias de área segura (onde o Reels/TikTok põem botões e textos) ---------- */
function drawGuides(W, H) {
  if (!cfg.guides || exporting) return;
  const k = Math.min(W, H) / 1080;
  ctx.save(); ctx.fillStyle = 'rgba(255,60,60,.16)'; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2 * k + 1; ctx.setLineDash([12 * k + 2, 8 * k + 2]);
  const top = H * 0.11, bot = H * 0.22, right = W * 0.15;
  ctx.fillRect(0, 0, W, top); ctx.fillRect(0, H - bot, W, bot); ctx.fillRect(W - right, top, right, H - top - bot);
  ctx.strokeRect(W * 0.05, top, W * 0.8, H - top - bot);
  ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `700 ${26 * k}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('área coberta pelo app (perfil, legenda, botões)', W / 2, H - bot / 2); ctx.fillText('área coberta pelo app', W / 2, top / 2);
  ctx.restore();
}

/* ---------- molduras ---------- */
const FRAMES = {
  jornal: ['Jornalístico', 'Faixa de notícias correndo embaixo + selo "AO VIVO"'],
  social: ['Redes sociais', 'Borda em degradê, @ do perfil e ícones de curtir'],
  vlog: ['Vlog', 'Visor de câmera: cantos, REC piscando e tempo'],
  criativo: ['Criativo', 'Borda colorida que muda de cor e formas flutuando'],
  neon: ['Animado (neon)', 'Contorno brilhante com luz correndo em volta'],
  cinema: ['Cinema', 'Faixas pretas de filme em cima e embaixo'],
  polaroid: ['Polaroid', 'Borda branca de foto com legenda escrita à mão'],
};
const FR_TEXT = { jornal: 'Acompanhe a TV Huntter News • (98) 99981-0660', social: '@tvhuntternews', vlog: '', criativo: '', neon: '', cinema: 'TV HUNTTER NEWS', polaroid: 'TV Huntter News' };
function frameInset(W, H) {
  const F = S.frame; if (!F || !F.on) return 0;
  const k = Math.min(W, H) / 1080;
  return ({ social: 26, criativo: 24, neon: 30, polaroid: 40, vlog: 40, cinema: 0, jornal: 0 }[F.style] || 0) * k;
}
function holeRect(c, W, H, b, r) {         // pinta a borda: retângulo cheio menos o "buraco" arredondado
  c.beginPath(); c.rect(0, 0, W, H);
  if (c.roundRect) c.roundRect(b, b, W - 2 * b, H - 2 * b, r); else c.rect(b, b, W - 2 * b, H - 2 * b);
  c.fill('evenodd');
}
function heart(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y + r * .9);
  c.bezierCurveTo(x - r * 1.6, y - r * .1, x - r * .7, y - r * 1.3, x, y - r * .45);
  c.bezierCurveTo(x + r * .7, y - r * 1.3, x + r * 1.6, y - r * .1, x, y + r * .9); c.fill();
}
function drawFrame(c, W, H, o) {
  const F = S.frame; if (!F || !F.on) return;
  const k = Math.min(W, H) / 1080, A = F.color, txt = F.text || FR_TEXT[F.style] || '';
  c.save(); c.textBaseline = 'middle';
  if (F.style === 'jornal') {
    const bh = 92 * k, by = H - bh - 46 * k, tagW = Math.max(200 * k, (c.font = `900 ${40 * k}px ${SANS}`, c.measureText((F.tag || 'URGENTE').toUpperCase()).width + 56 * k));
    c.fillStyle = A; c.fillRect(0, by - 8 * k, W, 8 * k);
    c.fillStyle = 'rgba(10,12,18,.92)'; c.fillRect(0, by, W, bh);
    // texto correndo
    c.save(); c.beginPath(); c.rect(tagW, by, W - tagW, bh); c.clip();
    c.font = `700 ${38 * k}px ${SANS}`; c.fillStyle = '#fff';
    const item = txt + '     •     ', iw = c.measureText(item).width, sp = 150 * k;
    let x = tagW + W - ((o * sp) % (iw)) - W; while (x < W) { c.fillText(item, x, by + bh / 2); x += iw; }
    c.restore();
    c.fillStyle = A; c.beginPath(); c.moveTo(0, by); c.lineTo(tagW, by); c.lineTo(tagW - 24 * k, by + bh); c.lineTo(0, by + bh); c.fill();
    c.font = `900 ${40 * k}px ${SANS}`; c.fillStyle = ink(A); c.fillText((F.tag || 'URGENTE').toUpperCase(), 24 * k, by + bh / 2);
    // selo AO VIVO
    const left = !(cfg.logo && cfg.logo.on && cfg.logo.pos === 'tl'), pw = 230 * k, ph = 62 * k, px = left ? 40 * k : W - pw - 40 * k, py = 44 * k;
    c.fillStyle = 'rgba(10,12,18,.85)'; rr(c, px, py, pw, ph, 12 * k); c.fill();
    c.fillStyle = '#ff2d2d'; c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(o * 3)); c.beginPath(); c.arc(px + 34 * k, py + ph / 2, 13 * k, 0, 7); c.fill(); c.globalAlpha = 1;
    c.font = `900 ${32 * k}px ${SANS}`; c.fillStyle = '#fff'; c.fillText('AO VIVO', px + 60 * k, py + ph / 2 + 1);
  } else if (F.style === 'social') {
    const b = 26 * k, g = c.createLinearGradient(0, 0, W, H), t = o * 0.15;
    g.addColorStop(0, A); g.addColorStop((Math.sin(t) + 1) / 4 + 0.25, '#ff2d95'); g.addColorStop(1, '#ffb020');
    c.fillStyle = g; holeRect(c, W, H, b, 46 * k);
    // @perfil
    c.font = `800 ${36 * k}px ${SANS}`; const tw = c.measureText(txt).width, ph = 72 * k, pw = tw + ph + 40 * k, px = 50 * k, py = H - ph - 70 * k;
    c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, px, py, pw, ph, ph / 2); c.fill();
    c.fillStyle = g; c.beginPath(); c.arc(px + ph / 2, py + ph / 2, ph / 2 - 8 * k, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.fillText(txt, px + ph + 10 * k, py + ph / 2 + 1);
    // ícones na lateral
    const ix = W - 90 * k, iy = H * 0.62, beat = 1 + 0.18 * Math.max(0, Math.sin(o * 4)) ** 8;
    c.fillStyle = '#ff2d55'; heart(c, ix, iy, 30 * k * beat);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ix, iy + 110 * k, 30 * k, 26 * k, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(ix - 18 * k, iy + 128 * k); c.lineTo(ix - 30 * k, iy + 148 * k); c.lineTo(ix - 2 * k, iy + 134 * k); c.fill();
    c.beginPath(); c.moveTo(ix - 28 * k, iy + 240 * k); c.lineTo(ix + 30 * k, iy + 212 * k); c.lineTo(ix + 10 * k, iy + 270 * k); c.lineTo(ix + 2 * k, iy + 246 * k); c.closePath(); c.fill();
  } else if (F.style === 'vlog') {
    const m = 40 * k, L = 90 * k; c.strokeStyle = '#fff'; c.lineWidth = 7 * k; c.lineCap = 'round';
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 8 * k;
    for (const [x, y, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { c.beginPath(); c.moveTo(x, y + dy * L); c.lineTo(x, y); c.lineTo(x + dx * L, y); c.stroke(); }
    c.lineWidth = 3 * k; c.globalAlpha = .6; c.beginPath(); c.moveTo(W / 2 - 30 * k, H / 2); c.lineTo(W / 2 + 30 * k, H / 2); c.moveTo(W / 2, H / 2 - 30 * k); c.lineTo(W / 2, H / 2 + 30 * k); c.stroke(); c.globalAlpha = 1;
    const ry = m + 60 * k;
    if (Math.floor(o * 1.5) % 2 === 0) { c.fillStyle = '#ff2d2d'; c.beginPath(); c.arc(m + 50 * k, ry, 15 * k, 0, 7); c.fill(); }
    c.fillStyle = '#fff'; c.font = `800 ${36 * k}px ${SANS}`; c.fillText('REC', m + 76 * k, ry + 1);
    const tc = new Date(o * 1000).toISOString().slice(11, 19);
    c.font = `700 ${34 * k}px ui-monospace, monospace`; c.fillText(tc, m + 50 * k, H - m - 56 * k);
    if (txt) { c.textAlign = 'right'; c.font = `700 ${32 * k}px ${SANS}`; c.fillText(txt, W - m - 40 * k, H - m - 56 * k); }
  } else if (F.style === 'criativo') {
    const b = 24 * k, hue = (o * 40) % 360, g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `hsl(${hue},95%,60%)`); g.addColorStop(.5, A); g.addColorStop(1, `hsl(${(hue + 160) % 360},95%,60%)`);
    c.fillStyle = g; holeRect(c, W, H, b, 40 * k);
    const shapes = [[.12, .16, 0], [.88, .3, 1], [.1, .78, 2], [.86, .86, 0], [.5, .07, 1]];
    shapes.forEach(([fx, fy, t], i) => {
      const x = fx * W, y = fy * H + Math.sin(o * 1.6 + i) * 18 * k, r = 26 * k, rot = o * (i % 2 ? .8 : -.8);
      c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = .9; c.fillStyle = i % 2 ? A : `hsl(${(hue + i * 70) % 360},95%,62%)`;
      if (t === 0) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
      else if (t === 1) { c.beginPath(); for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5, rr2 = j % 2 ? r * .45 : r; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } c.fill(); }
      else { c.strokeStyle = c.fillStyle; c.lineWidth = 8 * k; c.lineCap = 'round'; c.beginPath(); for (let j = -2; j <= 2; j++) c.lineTo(j * 16 * k, (j % 2 ? 1 : -1) * 12 * k); c.stroke(); }
      c.restore();
    });
  } else if (F.style === 'neon') {
    const m = 30 * k, per = 2 * (W + H - 4 * m), pulse = 0.7 + 0.3 * Math.sin(o * 3);
    c.strokeStyle = A; c.lineWidth = 8 * k; c.shadowColor = A; c.shadowBlur = 30 * k * pulse;
    rr(c, m, m, W - 2 * m, H - 2 * m, 36 * k); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 6 * k; c.shadowBlur = 24 * k; c.setLineDash([per * 0.12, per * 0.88]); c.lineDashOffset = -o * per * 0.25;
    rr(c, m, m, W - 2 * m, H - 2 * m, 36 * k); c.stroke();
  } else if (F.style === 'cinema') {
    const bh = H * 0.09; c.fillStyle = '#000'; c.fillRect(0, 0, W, bh); c.fillRect(0, H - bh, W, bh);
    if (txt) { c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `600 ${30 * k}px ${SANS}`; if ('letterSpacing' in c) c.letterSpacing = `${8 * k}px`; c.globalAlpha = .85; c.fillText(txt.toUpperCase(), W / 2, H - bh / 2); }
  } else if (F.style === 'polaroid') {
    const b = 40 * k, bb = 150 * k;
    c.fillStyle = '#fbfaf6'; c.beginPath(); c.rect(0, 0, W, H); c.rect(b, b, W - 2 * b, H - b - bb); c.fill('evenodd');
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(b, b, W - 2 * b, 6 * k);
    if (txt) { c.fillStyle = '#222'; c.textAlign = 'center'; c.font = `italic 700 ${54 * k}px ${SERIF}`; c.fillText(txt, W / 2, H - bb / 2); }
    c.fillStyle = A; c.globalAlpha = .7; c.save(); c.translate(W / 2, b * .4); c.rotate(-.04); c.fillRect(-90 * k, -22 * k, 180 * k, 44 * k); c.restore();
  }
  c.restore();
}
function openFrame() {
  pause();
  const F = S.frame, txt = F.text || FR_TEXT[F.style] || '';
  const hasText = ['jornal', 'social', 'vlog', 'cinema', 'polaroid'].includes(F.style);
  sheet('Moldura', `<div class="box">${F.on ? '<span class="ok">Ligada</span><button class="btn danger" id="frT">Desligar</button>' : '<span>Desligada</span><button class="btn" id="frT">Ligar</button>'}</div>
    <div class="row">${Object.entries(FRAMES).map(([k2, v]) => `<button class="chip${F.style === k2 && F.on ? ' on' : ''}" data-fr="${k2}">${v[0]}</button>`).join('')}</div>
    <p class="note">${FRAMES[F.style][1]}</p>
    ${F.style === 'jornal' ? `<input type="text" id="frG" value="${esc(F.tag || '')}" placeholder="Selo (ex.: URGENTE, AGORA)">` : ''}
    ${hasText ? `<input type="text" id="frX" value="${esc(txt)}" placeholder="${F.style === 'jornal' ? 'Texto que corre na faixa' : F.style === 'social' ? '@perfil' : 'Texto'}">` : ''}
    <p class="note">Cor</p>
    <div class="row">${COLORS.map(cl => `<button class="sw${cl === F.color ? ' on' : ''}" data-frc="${cl}" style="background:${cl}"></button>`).join('')}</div>`, b => {
    const keep = () => { cfg.frStyle = F.style; cfg.frColor = F.color; saveCfg(); };
    b.querySelector('#frT').onclick = () => { F.on = !F.on; commit(); dirty = true; openFrame(); };
    on(b, '[data-fr]', 'click', el => { F.style = el.dataset.fr; F.on = true; F.text = ''; keep(); commit(); dirty = true; if (!playing) seekOut(curOut); openFrame(); });
    on(b, '[data-frc]', 'click', el => { F.color = el.dataset.frc; keep(); commit(); dirty = true; openFrame(); });
    const ix = b.querySelector('#frX'), ig = b.querySelector('#frG');
    if (ix) { ix.oninput = () => { F.text = ix.value; dirty = true; }; ix.onchange = () => commit(); }
    if (ig) { ig.oninput = () => { F.tag = ig.value; dirty = true; }; ig.onchange = () => commit(); }
  });
}

/* ---------- tarjas (lower thirds) ---------- */
const LT_SHAPES = { barra: 'Barra', duas: 'Duas faixas', jornal: 'Jornal', pilula: 'Pílula', linha: 'Linha', caixa: 'Caixa' };
const LT_BG = ['#111111', '#ffffff', '#1e293b', '#0b3d91', '#7f1d1d', '#14532d'];
const LT_POS = {           // [x, y, alinhamento]
  be: ['Embaixo esq.', 0.05, 0.8, 'l'], bc: ['Embaixo centro', 0.5, 0.8, 'c'], bd: ['Embaixo dir.', 0.95, 0.8, 'r'],
  ce: ['Em cima esq.', 0.05, 0.2, 'l'], cd: ['Em cima dir.', 0.95, 0.2, 'r'],
  le: ['Lado esquerdo', 0.03, 0.5, 'l'], ld: ['Lado direito', 0.97, 0.5, 'r'],
};
const ink = col => lum(col) > .6 ? '#111' : '#fff';
function drawLT(c, W, H, o, t) {
  const u = W / 1080 * t.size, side = t.align;
  const fT = 50 * u, fS = 32 * u, pad = 26 * u;
  c.save();
  c.font = t.shape === 'jornal' ? `900 italic ${fT}px ${SANS}` : `800 ${fT}px ${SANS}`;
  const wT = c.measureText(t.shape === 'jornal' ? t.text.toUpperCase() : t.text).width;
  c.font = `600 ${fS}px ${SANS}`; const wS = t.sub ? c.measureText(t.sub).width : 0;
  const hT = fT * 1.55, hS = t.sub ? fS * 1.6 : 0;
  const w = Math.max(wT, wS) + pad * 2 + (t.shape === 'barra' || t.shape === 'caixa' ? 14 * u : 0) + (t.shape === 'pilula' ? hT * 0.7 : 0) + (t.shape === 'jornal' ? hT * 0.6 : 0);
  const h = hT + hS + (t.shape === 'linha' ? 10 * u : 0);
  const x0 = side === 'l' ? t.x * W : side === 'r' ? t.x * W - w : t.x * W - w / 2, y0 = t.y * H - h / 2;
  // entrada (revela do lado de onde vem) e saída
  const pin = easeOut((o - t.t0) / 0.45), pout = easeOut((t.t1 - o) / 0.3), r = Math.min(pin, pout);
  c.globalAlpha = clamp(r * 1.6, 0, 1);
  c.beginPath();
  if (side === 'r') c.rect(x0 + w * (1 - r), y0 - 4 * u, w * r + 2, h + 8 * u);
  else if (side === 'c') c.rect(x0 + w * (1 - r) / 2, y0 - 4 * u, w * r + 2, h + 8 * u);
  else c.rect(x0 - 2, y0 - 4 * u, w * r + 2, h + 8 * u);
  c.clip();
  c.textBaseline = 'middle';
  const A = t.c1, B = t.c2, tx = (x, y, s, f, col, al = 'left') => { c.font = f; c.fillStyle = col; c.textAlign = al; c.fillText(s, x, y); };
  const FT = `800 ${fT}px ${SANS}`, FS = `600 ${fS}px ${SANS}`, yT = y0 + hT / 2, yS = y0 + hT + hS / 2;
  if (t.shape === 'barra') {
    c.fillStyle = A; c.fillRect(x0, y0, 14 * u, h);
    c.fillStyle = B; c.fillRect(x0 + 14 * u, y0, w - 14 * u, hT);
    if (t.sub) { c.fillStyle = A; c.fillRect(x0 + 14 * u, y0 + hT, w - 14 * u, hS); }
    tx(x0 + 14 * u + pad, yT, t.text, FT, ink(B)); if (t.sub) tx(x0 + 14 * u + pad, yS, t.sub, FS, ink(A));
  } else if (t.shape === 'duas') {
    c.font = FT; const w1 = wT + pad * 2; c.font = FS; const w2 = wS + pad * 2;
    const a1 = side === 'r' ? x0 + w - w1 : side === 'c' ? x0 + (w - w1) / 2 : x0, a2 = side === 'r' ? x0 + w - w2 : side === 'c' ? x0 + (w - w2) / 2 : x0;
    c.fillStyle = A; c.fillRect(a1, y0, w1, hT); tx(a1 + pad, yT, t.text, FT, ink(A));
    if (t.sub) { c.fillStyle = B; c.fillRect(a2, y0 + hT, w2, hS); tx(a2 + pad, yS, t.sub, FS, ink(B)); }
  } else if (t.shape === 'jornal') {
    const sk = hT * 0.3;
    c.fillStyle = A; c.beginPath(); c.moveTo(x0 + sk, y0); c.lineTo(x0 + w, y0); c.lineTo(x0 + w - sk, y0 + hT); c.lineTo(x0, y0 + hT); c.closePath(); c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x0, y0, w, hT * 0.42); c.restore();
    tx(x0 + sk + pad, yT, t.text.toUpperCase(), `900 italic ${fT}px ${SANS}`, ink(A));
    if (t.sub) { c.fillStyle = B; c.beginPath(); c.moveTo(x0, y0 + hT); c.lineTo(x0 + w - sk, y0 + hT); c.lineTo(x0 + w - sk * 2, y0 + h); c.lineTo(x0, y0 + h); c.closePath(); c.fill(); tx(x0 + pad, yS, t.sub, FS, ink(B)); }
  } else if (t.shape === 'pilula') {
    c.fillStyle = B; rr(c, x0, y0, w, h, Math.min(h / 2, 60 * u)); c.fill();
    const d = hT * 0.5; c.fillStyle = A; c.beginPath(); c.arc(x0 + pad + d / 2, y0 + h / 2, d / 2, 0, 7); c.fill();
    const lx = x0 + pad + d + 16 * u;
    tx(lx, t.sub ? yT + 4 * u : y0 + h / 2, t.text, FT, ink(B)); if (t.sub) tx(lx, yS - 6 * u, t.sub, FS, A === B ? ink(B) : A);
  } else if (t.shape === 'linha') {
    c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 14 * u;
    const al = side === 'r' ? 'right' : side === 'c' ? 'center' : 'left', ax = side === 'r' ? x0 + w - pad : side === 'c' ? x0 + w / 2 : x0 + pad;
    tx(ax, yT, t.text, FT, '#fff', al);
    c.shadowBlur = 0; const lw = (Math.max(wT, wS)) * pin, lx = side === 'r' ? ax - lw : side === 'c' ? ax - lw / 2 : ax;
    c.fillStyle = A; c.fillRect(lx, y0 + hT, lw, 8 * u);
    if (t.sub) { c.shadowBlur = 14 * u; tx(ax, yS + 10 * u, t.sub, FS, '#fff', al); }
  } else {                                                // caixa
    c.fillStyle = B; c.globalAlpha *= 0.82; rr(c, x0, y0, w, h, 16 * u); c.fill(); c.globalAlpha = clamp(r * 1.6, 0, 1);
    c.fillStyle = A; rr(c, x0, y0, 14 * u, h, 7 * u); c.fill();
    tx(x0 + 14 * u + pad, yT, t.text, FT, ink(B)); if (t.sub) tx(x0 + 14 * u + pad, yS, t.sub, FS, A);
  }
  c.restore();
  t._box = [x0, y0, w, h];
  if (selText === t.id && !exporting) { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2 * u + 1; c.setLineDash([8 * u + 2, 6 * u + 2]); c.strokeRect(x0 - 4, y0 - 4, w + 8, h + 8); c.restore(); }
}
function openLT(id) {
  pause();
  let t = S.texts.find(t => t.id === id);
  if (!t) {
    const t0 = Math.min(curOut, Math.max(0, total - 0.5)), P = LT_POS[cfg.ltPos || 'be'];
    t = { id: 'l' + Date.now(), kind: 'lt', text: 'Nome do convidado', sub: 'Cargo ou informação', t0, t1: Math.min(total, t0 + 5),
      shape: cfg.ltShape || 'barra', c1: cfg.ltC1 || '#ff5a36', c2: cfg.ltC2 || '#111111', size: 1, x: P[1], y: P[2], align: P[3] };
    S.texts.push(t); commit();
  }
  selText = t.id; dirty = true;
  if (curOut < t.t0 + 0.5 || curOut >= t.t1) seekOut(Math.min(t.t0 + 0.6, t.t1 - 0.05));
  const keep = () => { cfg.ltShape = t.shape; cfg.ltC1 = t.c1; cfg.ltC2 = t.c2; saveCfg(); };   // próxima tarja já vem no mesmo estilo
  sheet('Tarja', `<input type="text" id="lT" value="${esc(t.text)}" placeholder="Título (nome)">
    <input type="text" id="lS" value="${esc(t.sub || '')}" placeholder="Linha de baixo (opcional)">
    <p class="note">Modelo</p>
    <div class="row">${Object.entries(LT_SHAPES).map(([k, v]) => `<button class="chip${t.shape === k ? ' on' : ''}" data-sh="${k}">${v}</button>`).join('')}</div>
    <p class="note">Posição (ou arraste a tarja no vídeo)</p>
    <div class="row">${Object.entries(LT_POS).map(([k, v]) => `<button class="chip" data-ps="${k}">${v[0]}</button>`).join('')}</div>
    <p class="note">Cor de destaque</p>
    <div class="row">${COLORS.map(cl => `<button class="sw${cl === t.c1 ? ' on' : ''}" data-c1="${cl}" style="background:${cl}"></button>`).join('')}</div>
    <p class="note">Cor do fundo</p>
    <div class="row">${[...new Set([...LT_BG, ...COLORS])].map(cl => `<button class="sw${cl === t.c2 ? ' on' : ''}" data-c2="${cl}" style="background:${cl}"></button>`).join('')}</div>
    ${range('lZ', 'Tamanho', 0.6, 1.6, 0.05, t.size)}
    <p class="note" id="lI"></p>
    <div class="row"><button class="chip" id="lA">Começa na agulha</button><button class="chip" id="lB">Termina na agulha</button><button class="chip" id="lAll">Vídeo todo</button></div>
    <button class="btn danger wide" id="lDel">Excluir tarja</button>`, b => {
    const info = () => b.querySelector('#lI').textContent = `Aparece de ${fmtT(t.t0)} até ${fmtT(Math.min(t.t1, total))}`; info();
    const iT = b.querySelector('#lT'), iS = b.querySelector('#lS');
    iT.oninput = () => { t.text = iT.value; dirty = true; }; iS.oninput = () => { t.sub = iS.value; dirty = true; };
    iT.onchange = iS.onchange = () => commit();
    on(b, '[data-sh]', 'click', el => { t.shape = el.dataset.sh; keep(); commit(); openLT(t.id); });
    on(b, '[data-ps]', 'click', el => { const P = LT_POS[el.dataset.ps]; t.x = P[1]; t.y = P[2]; t.align = P[3]; cfg.ltPos = el.dataset.ps; saveCfg(); commit(); dirty = true; });
    on(b, '[data-c1]', 'click', el => { t.c1 = el.dataset.c1; keep(); commit(); openLT(t.id); });
    on(b, '[data-c2]', 'click', el => { t.c2 = el.dataset.c2; keep(); commit(); openLT(t.id); });
    on(b, '#lZ', 'input', el => { t.size = +el.value; b.querySelector('#lZV').textContent = el.value; dirty = true; });
    on(b, '#lZ', 'change', () => commit());
    b.querySelector('#lA').onclick = () => { if (curOut >= t.t1 - 0.2) t.t1 = Math.min(total, curOut + 5); t.t0 = Math.min(curOut, t.t1 - 0.2); commit(); info(); };
    b.querySelector('#lB').onclick = () => { if (curOut <= t.t0 + 0.2) return toast('Mova a agulha para depois do começo.'); t.t1 = curOut; commit(); info(); };
    b.querySelector('#lAll').onclick = () => { t.t0 = 0; t.t1 = total + 999; commit(); info(); };
    b.querySelector('#lDel').onclick = () => { S.texts = S.texts.filter(x => x !== t); selText = null; commit(); closeSheet(); };
  });
}

/* ---------- zoom dinâmico ---------- */
function buildZoom() {
  zplan = [];
  if (!S.zoom.on) return;
  const pieces = [];
  S.segs.forEach((g, i) => {
    const len = g.e - g.s, n = len > 7 ? Math.ceil(len / 4.5) : 1;
    for (let k = 0; k < n; k++) pieces.push({ o0: offs[i] + len * k / n, o1: offs[i] + len * (k + 1) / n });
  });
  const pat = ['none', 'in', 'none', 'slow']; let k = 0;
  for (const p of pieces) {
    const last = zplan[zplan.length - 1];
    if (last && p.o1 - p.o0 < 1.2) { last.o1 = p.o1; continue; }
    zplan.push({ ...p, type: pat[k++ % 4] });
  }
}
function zoomAt(o) {
  if (!S.zoom.on || !zplan.length) return 1;
  const p = zplan.find(p => o >= p.o0 && o < p.o1) || zplan[zplan.length - 1], z = S.zoom.amt;
  if (p.type === 'in') return 1 + z * (0.5 + 0.5 * Math.min(1, (o - p.o0) / 0.15));
  if (p.type === 'slow') return 1 + z * Math.min(1, (o - p.o0) / Math.max(0.5, p.o1 - p.o0));
  return 1;
}

/* ---------- desenho do quadro ---------- */
function sizeCanvas(long = 960) {
  if (!S.vw) return;
  const a = FORMATS[S.fmt][1] || S.vw / S.vh;
  let W, H;
  if (a < 1) { H = long; W = Math.round(long * a / 2) * 2; } else { W = long; H = Math.round(long / a / 2) * 2; }
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  fitCanvas();
}
function fitCanvas() {
  const st = $('#stage'), sw = st.clientWidth - 20, sh = st.clientHeight - 8;
  if (sw <= 0 || sh <= 0) return;
  const k = Math.min(sw / cv.width, sh / cv.height), w = cv.width * k, h = cv.height * k;
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  cv.style.left = (st.clientWidth - w) / 2 + 'px'; cv.style.top = (st.clientHeight - h) / 2 + 'px';
  $('#bMagic').style.left = Math.max(8, (st.clientWidth - w) / 2 + 8) + 'px';
}
const easeOut = p => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
/* efeito de transição no instante: d = segundos desde o corte (entrada), rest = segundos até o próximo corte (saída) */
function trFx(tr, d, ntr, rest, W, H) {
  const f = { z: 1, tx: 0, ty: 0, rot: 0, blur: 0, ghost: 0, glitch: 0, ov: null };
  const u = W / 1080;
  if (tr && d < 0.6) {
    if (tr === 'punch' && d < 0.28) f.z = 1 + 0.2 * Math.pow(1 - d / 0.28, 2);
    if (tr === 'flash' && d < 0.28) f.ov = ['#fff', 0.9 * (1 - d / 0.28)];
    if (tr === 'fade' && d < 0.3) f.ov = ['#000', 1 - d / 0.3];
    if (tr === 'zoom' && d < 0.3) { const k = 1 - easeOut(d / 0.3); f.z = 1 + 0.4 * k; f.blur = 14 * u * k; }
    if (tr === 'zoomout' && d < 0.5) { const k = 1 - easeOut(d / 0.5); f.z = 1 + 0.6 * k; }
    if (tr === 'whip' && d < 0.3) { const k = 1 - easeOut(d / 0.3); f.tx = W * 0.6 * k; f.ghost = k; }
    if (tr === 'whipv' && d < 0.3) { const k = 1 - easeOut(d / 0.3); f.ty = H * 0.6 * k; f.ghost = k; }
    if (tr === 'spin' && d < 0.4) { const k = 1 - easeOut(d / 0.4); f.rot = -0.22 * k; f.z = 1 + 0.65 * k; f.blur = 8 * u * k; }
    if (tr === 'shake' && d < 0.4) { const k = 1 - d / 0.4, a = W * 0.03 * k; f.tx = a * Math.sin(d * 95); f.ty = a * Math.cos(d * 73); f.z = 1 + 0.08 * k; }
    if (tr === 'glitch' && d < 0.25) { const k = 1 - d / 0.25; f.glitch = k; f.ov = [Math.floor(d * 30) % 2 ? '#ff00aa' : '#00e5ff', 0.18 * k]; }
    if (tr === 'blur' && d < 0.35) { const k = 1 - easeOut(d / 0.35); f.blur = 22 * u * k; f.z = 1 + 0.1 * k; }
  }
  // lado de saída: o trecho anterior já começa o movimento antes do corte
  if (ntr && rest < 0.25) {
    if (ntr === 'fade') f.ov = ['#000', 1 - rest / 0.25];
    if (rest < 0.15) {
      const k = easeOut(1 - rest / 0.15);
      if (ntr === 'zoom') { f.z *= 1 + 0.4 * k; f.blur = Math.max(f.blur, 14 * u * k); }
      if (ntr === 'whip') { f.tx = -W * 0.6 * k; f.ghost = k; }
      if (ntr === 'whipv') { f.ty = -H * 0.6 * k; f.ghost = k; }
      if (ntr === 'blur') f.blur = Math.max(f.blur, 22 * u * k);
      if (ntr === 'spin') { f.rot = 0.22 * k; f.z *= 1 + 0.65 * k; }
    }
  }
  return f;
}
/* desfoque barato: reduz o quadro e amplia de volta (leve no celular e funciona em qualquer navegador) */
let blurCv = null;
function softBlur(b) {
  const W = cv.width, H = cv.height, k = clamp(Math.round(b / 2), 3, 14);
  const w = Math.max(8, Math.round(W / k)), h = Math.max(8, Math.round(H / k));
  if (!blurCv) blurCv = document.createElement('canvas');
  if (blurCv.width !== w || blurCv.height !== h) { blurCv.width = w; blurCv.height = h; }
  const bc = blurCv.getContext('2d'); bc.imageSmoothingEnabled = true; bc.drawImage(cv, 0, 0, w, h);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = clamp(b / 10, 0, 1);
  ctx.drawImage(blurCv, 0, 0, W, H); ctx.restore();
}
/* ---------- marca (logo animado no canto, em toda edição) ---------- */
const MARCA = { fw: 260, fh: 153, n: 60, cols: 10, fps: 10 };
const marcaImg = new Image(); marcaImg.onload = () => { dirty = true; }; marcaImg.src = 'marca.webp?v=1';
/* marca própria do cliente: imagem guardada só neste celular */
const ownLogo = new Image(); ownLogo.onload = () => { dirty = true; };
try { const d = localStorage.getItem('cortaja-logo'); if (d) ownLogo.src = d; } catch (e) { }
const useOwn = () => cfg.logo.src === 'own' && ownLogo.naturalWidth;
function logoReady() { const L = cfg.logo; return !!(L && L.on && (useOwn() || (L.src !== 'own' && marcaImg.naturalWidth))); }
function logoSize(W, H) {                       // largura e altura do logo na tela
  const sm = Math.min(W, H), w = sm * cfg.logo.size;
  if (useOwn()) { const r = ownLogo.naturalHeight / ownLogo.naturalWidth, h = Math.min(w * r, sm * 0.3); return [h / r, h]; }
  return [w, w * MARCA.fh / MARCA.fw];
}
/* lugar do logo: posição livre (cx, cy = centro em frações do quadro) ou um dos cantos */
function logoRect(W, H) {
  const L = cfg.logo, sm = Math.min(W, H), [w, h] = logoSize(W, H), m = Math.max(sm * 0.035, frameInset(W, H) + sm * 0.015);
  if (L.cx != null && L.cy != null) return [clamp(L.cx * W - w / 2, 0, W - w), clamp(L.cy * H - h / 2, 0, H - h), w, h];
  return [L.pos === 'tl' ? m : W - w - m, m, w, h];
}
let logoSel = false, logoDrag = null;
function drawLogo(c, W, H, o) {
  if (!logoReady()) return;
  const sm = Math.min(W, H), [x, y, w, h] = logoRect(W, H);
  if (useOwn()) { c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = sm * 0.012; c.drawImage(ownLogo, x, y, w, h); c.restore(); }
  else { const k = Math.floor(o * MARCA.fps) % MARCA.n, sx = (k % MARCA.cols) * MARCA.fw, sy = Math.floor(k / MARCA.cols) * MARCA.fh; c.drawImage(marcaImg, sx, sy, MARCA.fw, MARCA.fh, x, y, w, h); }
  if ((logoSel || logoDrag) && !exporting) {
    const k = sm / 1080; c.save(); c.strokeStyle = '#fff'; c.lineWidth = 3 * k + 1; c.setLineDash([10 * k + 3, 7 * k + 3]); c.strokeRect(x - 4, y - 4, w + 8, h + 8); c.setLineDash([]);
    c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2 * k + 1; c.beginPath(); c.arc(x + w + 4, y + h + 4, 17 * k + 4, 0, 7); c.fill(); c.stroke(); c.restore();
  }
}
/* arrastar a marca no vídeo: o meio move, a bolinha do canto muda o tamanho */
cv.addEventListener('pointerdown', e => {
  if (exporting || !logoReady()) return;
  const [px, py] = cvPos(e), W = cv.width, H = cv.height, [x, y, w, h] = logoRect(W, H), k = Math.min(W, H) / 1080;
  const corner = logoSel && Math.hypot(px - (x + w + 4), py - (y + h + 4)) < 34 * k + 14;
  if (!corner && !(px >= x - 6 && px <= x + w + 6 && py >= y - 6 && py <= y + h + 6)) { if (logoSel) { logoSel = false; dirty = true; } return; }
  e.stopImmediatePropagation(); pause();
  logoDrag = { mode: corner ? 'size' : 'move', px, py, x, y, w, size: cfg.logo.size, moved: false };
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
}, true);
cv.addEventListener('pointermove', e => {
  const D = logoDrag; if (!D) return;
  const [px, py] = cvPos(e), W = cv.width, H = cv.height, L = cfg.logo;
  if (!D.moved && Math.hypot(px - D.px, py - D.py) < 8) return;
  D.moved = true; e.stopImmediatePropagation();
  if (D.mode === 'move') {
    const [, , w, h] = logoRect(W, H);
    let cx = (D.x + w / 2 + px - D.px) / W, cy = (D.y + h / 2 + py - D.py) / H;
    if (Math.abs(cx - 0.5) < 0.015) cx = 0.5;                    // encaixa no centro
    L.cx = clamp(cx, w / 2 / W, 1 - w / 2 / W); L.cy = clamp(cy, h / 2 / H, 1 - h / 2 / H);
  } else {
    const nw = Math.max(40, D.w + (px - D.px)), sm = Math.min(W, H);
    if (L.cx == null) { const [x, y, w, h] = logoRect(W, H); L.cx = (x + w / 2) / W; L.cy = (y + h / 2) / H; }
    const [x0, y0] = [D.x, D.y]; L.size = clamp(D.size * nw / D.w, 0.06, 0.8);
    const [, , w2, h2] = logoRect(W, H); L.cx = (x0 + w2 / 2) / W; L.cy = (y0 + h2 / 2) / H;   // o canto de cima fica parado
  }
  dirty = true;
  const sl = $('#lgS'); if (sl) { sl.value = L.size; const v = $('#lgSV'); if (v) v.textContent = (+L.size).toFixed(2); }
}, true);
const logoUp = e => {
  const D = logoDrag; if (!D) return; logoDrag = null; e.stopImmediatePropagation();
  if (D.moved) { saveCfg(); logoSel = true; dirty = true; }
  else if (logoSel && !$('#sheet').hidden && $('#shTitle').textContent === 'Marca') dirty = true;
  else { logoSel = true; openMarca(); }
};
cv.addEventListener('pointerup', logoUp, true); cv.addEventListener('pointercancel', logoUp, true);
function shrinkLogo(file) {                     // mantém a transparência (PNG) e reduz para caber no celular
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/png'));
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('imagem')); };
    im.src = url;
  });
}
function pickLogo() {
  let inp = document.getElementById('logoFile');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'logoFile'; inp.hidden = true; document.body.appendChild(inp);
    inp.onchange = async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      busy('Preparando a sua marca…');
      try {
        const d = await shrinkLogo(f);
        try { localStorage.setItem('cortaja-logo', d); } catch (e) { idle(); return toast('A imagem é grande demais para guardar. Tente uma menor.', 5000); }
        ownLogo.src = d; await ownLogo.decode().catch(() => { });
        cfg.logo.src = 'own'; cfg.logo.on = true; saveCfg(); idle(); dirty = true; openMarca();
        toast('Sua marca foi aplicada.', 3000);
      } catch (e) { idle(); toast('Não consegui abrir essa imagem.'); }
    }; }
  inp.click();
}
function openMarca() {
  pause(); logoSel = !!cfg.logo.on; dirty = true;
  const L = cfg.logo;
  const hasOwn = !!ownLogo.naturalWidth;
  sheet('Marca', `<p>Coloque o logo da sua empresa no canto de cima dos vídeos, inclusive no exportado. Você escolhe se aparece ou não.</p>
    <div class="box">${L.on ? '<span class="ok">Aparecendo nos vídeos</span><button class="btn danger" id="lgT">Não mostrar</button>' : '<span>Não aparece</span><button class="btn" id="lgT">Mostrar</button>'}</div>
    <p class="note">Qual marca</p>
    <div class="row"><button class="chip${L.src === 'own' ? ' on' : ''}" data-ls="own">Minha marca</button><button class="chip${L.src !== 'own' ? ' on' : ''}" data-ls="tv">TV Huntter News</button></div>
    ${L.src === 'own' ? (hasOwn ? `<div class="box"><img src="${ownLogo.src}" alt="" style="max-height:56px;max-width:55%;object-fit:contain"><button class="btn ghost" id="lgUp">Trocar</button></div>
      <button class="chip" id="lgRm">Remover minha marca</button>`
      : `<button class="btn wide" id="lgUp">Enviar o logo da minha empresa</button>
      <p class="note">Use de preferência um PNG com fundo transparente. A imagem fica guardada só neste celular.</p>`) : ''}
    ${L.on ? `<p class="note">Arraste a marca no próprio vídeo para colocar onde quiser. Puxe a bolinha do canto para mudar o tamanho.</p>
    <div class="row">${[['tl', 'Canto esquerdo'], ['tr', 'Canto direito'], ['bl', 'Embaixo esq.'], ['br', 'Embaixo dir.'], ['tc', 'Centro em cima']].map(([k, n]) => `<button class="chip${L.cx == null && L.pos === k ? ' on' : ''}" data-lp="${k}">${n}</button>`).join('')}</div>
    ${range('lgS', 'Tamanho', 0.15, 0.5, 0.01, L.size)}` : ''}`, b => {
    b.querySelector('#lgT').onclick = () => { if (!L.on && L.src === 'own' && !ownLogo.naturalWidth) return pickLogo(); L.on = !L.on; saveCfg(); dirty = true; openMarca(); };
    on(b, '[data-ls]', 'click', el => { L.src = el.dataset.ls; if (L.src === 'own' && !ownLogo.naturalWidth) { saveCfg(); return pickLogo(); } saveCfg(); dirty = true; openMarca(); });
    on(b, '#lgUp', 'click', () => pickLogo());
    on(b, '#lgRm', 'click', () => { if (!confirm('Remover a sua marca deste celular?')) return; try { localStorage.removeItem('cortaja-logo'); } catch (e) { } ownLogo.removeAttribute('src'); L.src = 'tv'; L.on = false; saveCfg(); dirty = true; openMarca(); });
    on(b, '[data-lp]', 'click', el => {
      const p2 = el.dataset.lp; delete L.cx; delete L.cy;
      if (p2 === 'tl' || p2 === 'tr') L.pos = p2;
      else { const W = cv.width, H = cv.height, [, , w, h] = logoRect(W, H), m = Math.min(W, H) * 0.05; L.pos = p2 === 'bl' ? 'tl' : 'tr';
        L.cx = p2 === 'tc' ? 0.5 : p2 === 'bl' ? (m + w / 2) / W : 1 - (m + w / 2) / W; L.cy = p2 === 'tc' ? (m + h / 2) / H : 1 - (m * 3.2 + h / 2) / H; }
      saveCfg(); logoSel = true; dirty = true; openMarca();
    });
    on(b, '#lgS', 'input', el => { L.size = +el.value; b.querySelector('#lgSV').textContent = el.value; dirty = true; });
    on(b, '#lgS', 'change', () => saveCfg());
  });
}
function draw(paint) {
  const W = cv.width, H = cv.height, o = curOut;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  let ov = null;
  if (paint || video.readyState >= 2) {
    const g = S.segs[curSeg], d = o - offs[curSeg], nx = S.segs[curSeg + 1];
    const f = trFx(g && curSeg > 0 ? g.tr : '', d, nx ? nx.tr : '', g ? (g.e - g.s) - d : 9, W, H);
    ov = f.ov;
    const z = zoomAt(o) * f.z * fxZoom(o);
    const s0 = Math.max(W / S.vw, H / S.vh), x0 = (W - S.vw * s0) / 2, y0 = (H - S.vh * s0) / 2, cx = W / 2, cy = H * 0.42;
    const dx = cx - (cx - x0) * z, dy = cy - (cy - y0) * z, dw = S.vw * s0 * z, dh = S.vh * s0 * z;
    const src = (x, y) => paint ? paint(ctx, dx + x, dy + y, dw, dh) : ctx.drawImage(video, dx + x, dy + y, dw, dh);
    ctx.save();
    const cf = colorFilter(); if (cf) ctx.filter = cf;
    if (f.rot) { ctx.translate(W / 2, H / 2); ctx.rotate(f.rot); ctx.translate(-W / 2, -H / 2); }
    if (f.tx || f.ty) {
      // o quadro "dá a volta" para não aparecer fundo preto no movimento
      const sx = f.tx ? Math.sign(f.tx) * W : 0, sy = f.ty ? Math.sign(f.ty) * H : 0;
      src(f.tx, f.ty); src(f.tx - sx, f.ty - sy);
      if (f.ghost > 0.05) {                     // rastro de movimento
        ctx.globalAlpha = 0.3 * f.ghost;
        for (const m of [0.06, 0.12]) { const gx = f.tx ? -Math.sign(f.tx) * W * m * f.ghost : 0, gy = f.ty ? -Math.sign(f.ty) * H * m * f.ghost : 0; src(f.tx + gx, f.ty + gy); src(f.tx + gx - sx, f.ty + gy - sy); }
        ctx.globalAlpha = 1;
      }
    } else src(0, 0);
    if (f.glitch > 0) {                          // faixas deslocadas
      const n = 7, fr = Math.floor(d * 30);
      for (let k = 0; k < n; k++) {
        const r = Math.sin((k + 1) * 12.9898 + fr * 78.233) * 43758.5453, off = (r - Math.floor(r) - 0.5) * W * 0.12 * f.glitch;
        if (Math.abs(off) < 2) continue;
        ctx.save(); ctx.beginPath(); ctx.rect(0, H * k / n + (r % 1) * H * 0.05, W, H / n * 0.45); ctx.clip(); src(off, 0); ctx.restore();
      }
    }
    ctx.restore();
    if (f.blur > 0.5) softBlur(f.blur * 1080 / W);
    colorPass(W, H);
  }
  if (ov) { ctx.globalAlpha = clamp(ov[1], 0, 1); ctx.fillStyle = ov[0]; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  drawImgs(W, H, o);
  camLayout(W, H, o);
  tiltLayout(W, H, o);
  shakeLayout(W, H, o);
  drawFrame(ctx, W, H, o);
  drawCaps(ctx, W, H, o);
  drawTexts(ctx, W, H, o);
  drawLogo(ctx, W, H, o);
  drawGuides(W, H);
}

/* ---------- reprodução ---------- */
let actx, gOut, gRec, dest, gVid;
function audioInit() {
  try {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      gOut = actx.createGain(); gRec = actx.createGain(); dest = actx.createMediaStreamDestination();
      gVid = actx.createGain(); gOut.connect(actx.destination); gRec.connect(dest); gVid.connect(gOut); gVid.connect(gRec);
      for (const v of vids) { const src = actx.createMediaElementSource(v); src.connect(gVid); }
    }
    if (actx.state !== 'running') actx.resume();
    gVid.gain.value = vidVol();
  } catch (e) { console.warn(e); }
}
function setPlayIcon() { $('#bPlay').innerHTML = playing ? ICON.pause : ICON.play; }
function play() {
  if (!S.file || exporting) return;
  audioInit();
  if (curOut >= total - 0.05) seekOut(0);
  if (pendingT != null) { video.currentTime = pendingT; pendingT = null; }
  playing = true; waitSwap = false; setPlayIcon();
  video.play().catch(e => { playing = false; setPlayIcon(); audStop(); toast('Não consegui reproduzir (' + (e && e.name || 'erro') + '). Toque de novo.'); });
  if (hasAud()) loadAllAud().then(() => { if (playing) audStart(curOut); });
  if (!blessed) {            // libera o segundo player dentro do toque do usuário
    blessed = true; const n = other(); n.muted = true;
    n.play().then(() => { n.pause(); n.muted = false; prepI = -1; if (playing) prepare(curSeg + 1); }).catch(() => { n.muted = false; });
  } else prepare(curSeg + 1);
}
function pause() { audStop(); if (playing) { playing = false; waitSwap = false; vids.forEach(v => v.pause()); setPlayIcon(); } }
function seekOut(o, fromScroll) {
  o = clamp(o, 0, total);
  const r = outToSrc(o); curSeg = r.i; curOut = o; waitSwap = false;
  if (video.seeking) pendingT = r.t; else { pendingT = null; video.currentTime = r.t; }
  if (!fromScroll) tl.scrollLeft = o * PPS;
  updateTime(); dirty = true;
}
function updateTime() { $('#tCur').textContent = fmtT(curOut); $('#tTot').textContent = fmtT(total); $('#bUndo').disabled = hi <= 0; $('#bRedo').disabled = hi >= hist.length - 1; }
vids.forEach(v => {
  v.addEventListener('seeked', () => { if (v === video && pendingT != null && !playing && !exporting) { const t = pendingT; pendingT = null; video.currentTime = t; } dirty = true; });
  v.addEventListener('loadeddata', () => dirty = true);
});

function loop() {
  requestAnimationFrame(loop);
  if (!S.file || exporting) return;
  if (playing) {
    const g = S.segs[curSeg], t = video.currentTime;
    if (!waitSwap && !video.seeking) {
      if (t >= g.e - 0.03 || video.ended) {
        if (curSeg < S.segs.length - 1) { video.pause(); waitSwap = true; }
        else { pause(); curOut = total; }
      } else if (t < g.s - 0.05) video.currentTime = g.s;
      else curOut = offs[curSeg] + Math.max(0, t - g.s);
    }
    if (waitSwap) {
      const nx = curSeg + 1;
      if (prepReady(nx)) { swap(); curSeg = nx; curOut = offs[nx]; waitSwap = false; video.play().catch(() => { }); prepare(nx + 1); }
      else if (prepI !== nx) prepare(nx);
    }
    // mantém os áudios no compasso do vídeo (seek, troca de trecho)
    if (hasAud() && actx) { const exp = audFrom + (actx.currentTime - audT0); if (!waitSwap && Math.abs(exp - curOut) > 0.3) audStart(curOut); }
    tl.scrollLeft = curOut * PPS; updateTime(); draw();
  } else if (dirty) { dirty = false; draw(); }
}

/* ---------- linha do tempo ---------- */
function buildTimeline() {
  tlc.style.width = Math.max(1, total * PPS) + 'px';
  tlc.innerHTML = ''; segCanvases = [];
  const dpr = Math.min(2, devicePixelRatio || 1), frag = document.createDocumentFragment();
  audLane(frag);
  for (const t of S.texts) {
    if (t.kind === 'aud') continue;
    const el = document.createElement('div'); el.className = 'tbar' + (t.kind === 'lt' ? ' lt' : t.kind === 'fx' ? ' fx' : t.kind === 'img' ? ' img' : t.kind === 'aud' ? ' aud' : ''); el.dataset.id = t.id; el.textContent = t.text.replace(/\n/g, ' ');
    el.style.left = t.t0 * PPS + 'px'; el.style.width = Math.max(14, (Math.min(t.t1, total) - t.t0) * PPS) + 'px'; frag.appendChild(el);
  }
  if (S.caps.on) groups.forEach((g, gi2) => {
    const el = document.createElement('div'); el.className = 'cap'; el.dataset.gi = gi2; el.textContent = g.ws.map(x => x.text).join(' ');
    el.style.left = g.o0 * PPS + 'px'; el.style.width = Math.max(4, (g.o1 - g.o0) * PPS - 2) + 'px'; frag.appendChild(el);
  });
  S.segs.forEach((g, i) => {
    const el = document.createElement('div'); el.className = 'seg' + (i === sel ? ' sel' : ''); el.dataset.i = i;
    const w = (g.e - g.s) * PPS; el.style.left = offs[i] * PPS + 1 + 'px'; el.style.width = Math.max(2, w - 2) + 'px';
    for (let x = 0; x < w; x += 512) {
      const cw = Math.min(512, w - x), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(cw * dpr)); c.height = Math.round(62 * dpr); c.style.width = cw + 'px';
      c._d = { g, x, cw, dpr }; el.appendChild(c); segCanvases.push(c);
    }
    if (i === sel) for (const sd of ['l', 'r']) { const h = document.createElement('div'); h.className = 'sh ' + sd; h.dataset.i = i; h.dataset.sd = sd; el.appendChild(h); }
    frag.appendChild(el);
    if (i > 0 && g.tr) { const m = document.createElement('div'); m.className = 'trm'; m.style.left = offs[i] * PPS + 'px'; frag.appendChild(m); }
  });
  tlc.appendChild(frag); redrawSegs();
  if (!playing) tl.scrollLeft = curOut * PPS;
}
let redrawT = 0;
function redrawSegs() { cancelAnimationFrame(redrawT); redrawT = requestAnimationFrame(() => segCanvases.forEach(drawSegChunk)); }
function drawSegChunk(c) {
  const { g, x, cw, dpr } = c._d, k = c.getContext('2d');
  k.setTransform(dpr, 0, 0, dpr, 0, 0); k.fillStyle = '#222733'; k.fillRect(0, 0, cw, 62);
  if (thumbN) for (let tx = -(x % tileW); tx < cw; tx += tileW) {
    const time = g.s + (x + tx + tileW / 2) / PPS, th = thumbs[clamp(Math.floor(time / S.dur * thumbN), 0, thumbN - 1)];
    if (th) k.drawImage(th, tx, 0, tileW, 44);
  }
  k.fillStyle = '#0f1218'; k.fillRect(0, 44, cw, 18);
  if (A) {
    k.fillStyle = '#cfd5e6';
    for (let px = 0; px < cw; px += 2) {
      const f = Math.floor((g.s + (x + px) / PPS) / FR), v = A.pk[f] || 0, h = Math.max(1, v * 15);
      k.fillRect(px, 53 - h / 2, 1.2, h);
    }
  }
}
async function makeThumbs() {
  thumbs = []; thumbN = clamp(Math.round(S.dur / 2), 6, 70);
  tileW = clamp(Math.round(44 * S.vw / S.vh), 22, 90);
  const file = S.file, n = thumbN;
  for (let k = 0; k < n; k++) {
    if (S.file !== file) return;
    await new Promise(res => {
      const done = () => { tv.removeEventListener('seeked', done); res(); };
      tv.addEventListener('seeked', done); tv.currentTime = Math.min(S.dur - 0.05, (k + 0.5) * S.dur / n); setTimeout(done, 2500);
    });
    const c = document.createElement('canvas'); c.width = tileW * 2; c.height = 88;
    try { c.getContext('2d').drawImage(tv, 0, 0, c.width, c.height); thumbs[k] = c; } catch (e) { }
    if (k % 3 === 0 || k === n - 1) redrawSegs();
  }
  if (S.file === file) { tv.removeAttribute('src'); tv.load(); }
}
tl.addEventListener('scroll', () => {
  if (playing || exporting || !S.file) return;
  const o = tl.scrollLeft / PPS;
  if (Math.abs(o - curOut) > 0.008) seekOut(o, true);
}, { passive: true });
tl.addEventListener('pointerdown', () => pause());
tlc.addEventListener('click', e => {
  if (tlDragged) return;
  const tb = e.target.closest('.tbar'); if (tb) return openAny(tb.dataset.id);
  const ab = e.target.closest('.abar'); if (ab) return openAudio(ab.dataset.id);
  if (e.target.closest('.cap')) return openCaps('edit');
  const sg = e.target.closest('.seg'); if (!sg) return;
  sel = sel === +sg.dataset.i ? -1 : +sg.dataset.i;
  buildTimeline(); if (sel >= 0) toast('Trecho selecionado: puxe as pontas amarelas para cortar o começo ou o fim.', 3500);
});

/* ---------- toque no vídeo (arrastar textos / tocar para reproduzir) ---------- */
let drag = null;
const cvPos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
cv.addEventListener('pointerdown', e => {
  if (exporting) return;
  const [x, y] = cvPos(e);
  const t = [...S.texts].reverse().find(t => t._box && x >= t._box[0] && x <= t._box[0] + t._box[2] && y >= t._box[1] && y <= t._box[1] + t._box[3]);
  const cap = !t && capBox && x >= capBox[0] && x <= capBox[0] + capBox[2] && y >= capBox[1] && y <= capBox[1] + capBox[3];
  drag = { t, cap, x, y, ox: t && t.x, oy: t ? t.y : S.caps.y, moved: false };
  if (t) { selText = t.id; dirty = true; try { cv.setPointerCapture(e.pointerId); } catch (_) { } }
  if (cap) { capDrag = true; dirty = true; try { cv.setPointerCapture(e.pointerId); } catch (_) { } }
});
cv.addEventListener('pointermove', e => {
  if (!drag || !(drag.t || drag.cap)) return;
  const [x, y] = cvPos(e);
  if (Math.abs(x - drag.x) + Math.abs(y - drag.y) > 8) drag.moved = true;
  if (drag.cap) { if (drag.moved) { S.caps.y = clamp(drag.oy + (y - drag.y) / cv.height, 0.08, 0.94); dirty = true; } return; }
  if (drag.moved) { drag.t.x = clamp(drag.ox + (x - drag.x) / cv.width, 0.05, 0.95); drag.t.y = clamp(drag.oy + (y - drag.y) / cv.height, 0.04, 0.96); dirty = true; }
});
cv.addEventListener('pointerup', () => {
  if (!drag) return; const d = drag; drag = null;
  if (d.cap) { capDrag = false; dirty = true; if (d.moved) { commit(); return; } }
  if (d.t) { if (d.moved) commit(); else openAny(d.t.id); }
  else playing ? pause() : play();
});
cv.addEventListener('pointercancel', () => { drag = null; if (capDrag) { capDrag = false; dirty = true; } });

/* ---------- painéis ---------- */
let sheetClose = null;
function sheet(title, html, mount) {
  if (sheetClose) { const f = sheetClose; sheetClose = null; f(); }
  if (title !== 'Marca' && logoSel) { logoSel = false; dirty = true; }
  $('#shTitle').textContent = title; $('#shBody').innerHTML = html; $('#sheet').hidden = false;
  if (mount) mount($('#shBody'));
}
function closeSheet() { cropId = null; if (logoSel) { logoSel = false; dirty = true; } $('#sheet').hidden = true; if (sheetClose) { const f = sheetClose; sheetClose = null; f(); } if (selText) { selText = null; dirty = true; } }
$('#shClose').onclick = closeSheet;
const on = (root, sel, ev, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener(ev, e => fn(el, e)));
const range = (id, label, min, max, step, val, unit = '') =>
  `<label class="fld"><span>${label}<b id="${id}V">${val}${unit}</b></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const sws = cur => `<div class="row">${COLORS.map(c => `<button class="sw${c === cur ? ' on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>`;

function openPausas() {
  pause();
  sheet('Remover pausas', `<p>Corta os silêncios entre as falas, direto pelo som.</p>
    ${range('pMin', 'Cortar pausas maiores que', 0.2, 1.5, 0.05, 0.5, ' s')}
    ${range('pSens', 'Sensibilidade (ruído de fundo)', 0.15, 0.6, 0.05, 0.35)}
    <p class="note" id="pInfo">Analisando o áudio…</p>
    <button class="btn wide" id="pGo">Remover pausas</button>`, async b => {
    await analysisP;
    if (!A) { b.querySelector('#pInfo').textContent = 'Não consegui ler o áudio deste vídeo.'; b.querySelector('#pGo').disabled = true; return; }
    let rs = [];
    const upd = () => {
      const m = +b.querySelector('#pMin').value, s = +b.querySelector('#pSens').value;
      b.querySelector('#pMinV').textContent = m.toFixed(2) + ' s'; b.querySelector('#pSensV').textContent = s.toFixed(2);
      rs = pauseRanges(m, s, 0.1); const k = overlapKept(rs);
      b.querySelector('#pInfo').textContent = k.n ? `Vai cortar ${k.n} pausas: ${fmtT(total)} → ${fmtT(total - k.secs)}` : 'Nenhuma pausa encontrada com esses ajustes.';
    };
    on(b, 'input', 'input', upd); upd();
    b.querySelector('#pGo').onclick = () => {
      const k = overlapKept(rs); if (!k.n) return toast('Nada para cortar.');
      const before = total; if (!removeRanges(rs)) return;
      commit(); seekOut(0); closeSheet(); toast(`${k.n} pausas removidas: ${fmtT(before)} → ${fmtT(total)}`);
    };
  });
}

function openLimpo() {
  pause();
  sheet('Corte limpo', `<p>Ouve a sua fala e tira sozinho as pausas, as palavras repetidas e as frases que você recomeçou. O vídeo fica direto ao ponto.</p>
    <p>Usa reconhecimento de voz no próprio aparelho. Pode levar um ou dois minutos.</p>
    <button class="btn wide" id="lGo">Aplicar corte limpo</button>`, b => {
    b.querySelector('#lGo').onclick = async () => {
      const r = await cleanCut(); if (!r) return;
      commit(); seekOut(0);
      sheet('Corte limpo', `<div class="box"><span class="ok">Aplicado</span><span>${fmtT(r.before)} → ${fmtT(total)}</span></div>
        <p class="note">Removi ${r.pausas} pausas, ${r.rep} repetições ou recomeços e ${r.fil} vícios de fala.</p>
        <p>Não gostou de algum corte? Use o botão desfazer.</p>`);
    };
  });
}

function sttOptions() {
  return `<div class="row nw">
    <label class="fld grow">Idioma<select id="oLang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === cfg.lang ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld grow">Qualidade<select id="oModel">${Object.entries(MODELS).map(([k, v]) => `<option value="${k}"${k === cfg.model ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label></div>
    <p class="note" id="oWarn"${cfg.model === 'melhor' ? '' : ' hidden'}>"Melhor" acerta mais, mas usa bastante memória. Feche os outros apps antes; se a página fechar sozinha, volte para "Boa".</p>`;
}
function bindStt(b) {
  on(b, '#oLang', 'change', el => { cfg.lang = el.value; saveCfg(); });
  on(b, '#oModel', 'change', el => { cfg.model = el.value; saveCfg(); const w = b.querySelector('#oWarn'); if (w) w.hidden = el.value !== 'melhor'; });
}
const STY_HTML = {
  karaoke: 'SUA <span style="color:#ffe600">LEGENDA</span>',
  marcador: 'SUA <span style="background:#8b5cf6;border-radius:5px;padding:0 5px">LEGENDA</span>',
  impacto: '<span style="font-size:25px">LEGENDA</span>',
  elegante: 'sua<br><i style="font-family:Georgia,serif;color:#ff5a36">legenda</i>',
  classica: '<span style="background:#000a;border-radius:5px;padding:3px 7px;font-weight:600;font-size:14px">Sua legenda</span>',
};
function openCaps(tab = 'style') {
  pause();
  if (!S.words) {
    return sheet('Legendas', `<p>Gera as legendas sozinho, sincronizadas palavra por palavra com a sua fala.</p>${sttOptions()}
      <button class="btn wide" id="cGo">Gerar legendas automáticas</button>`, b => {
      bindStt(b);
      b.querySelector('#cGo').onclick = async () => { if (!await ensureWords()) return; S.caps.on = true; commit(); openCaps(); toast('Legendas prontas.'); };
    });
  }
  const tabs = `<div class="tabs">${[['style', 'Estilos'], ['custom', 'Personalizar'], ['edit', 'Editar texto']].map(([k, v]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'style') body = `<div class="grid2">${Object.entries(CAPSTYLES).map(([k, v]) => `<button class="sty${S.caps.on && S.caps.style === k ? ' on' : ''}" data-sty="${k}"><span>${STY_HTML[k]}</span><small>${v.nome}</small></button>`).join('')}
      <button class="sty${S.caps.on ? '' : ' on'}" data-sty=""><span style="font-size:13px;font-weight:600;color:#8b92a5">Sem legenda</span></button></div>`;
  if (tab === 'custom') body = `<p class="note">Dica: arraste a legenda no próprio vídeo para mudar de lugar.</p>
      <div class="row">${[['Em cima', 0.16], ['No meio', 0.5], ['Embaixo', 0.84]].map(([n, v]) => `<button class="chip${Math.abs(S.caps.y - v) < 0.03 ? ' on' : ''}" data-cpos="${v}">${n}</button>`).join('')}</div>
      ${range('cSize', 'Tamanho', 36, 110, 2, S.caps.size)}${range('cY', 'Altura na tela', 0.08, 0.94, 0.01, S.caps.y)}
      ${range('cN', 'Palavras por vez (0 = automático)', 0, 7, 1, S.caps.n)}
      ${range('cOff', 'Sincronia: adiantar (−) ou atrasar (+) todas as legendas, em segundos', -1, 1, 0.05, S.caps.off || 0)}
      <p class="note">Para acertar uma frase só, arraste o bloco verde dela na linha do tempo (as pontas encurtam ou esticam).</p><label class="fld">Cor de destaque${sws(S.caps.color)}</label>
      <button class="btn ghost wide" id="cRedo">Refazer transcrição</button>`;
  if (tab === 'edit') body = (groups.length ? `<div class="row"><button class="chip" id="cAi">✨ Revisar com IA</button><button class="chip" id="cDict">📖 Dicionário (${dict().length})</button></div>
      <label class="tog">Revisar com IA sempre que transcrever<input type="checkbox" id="cAiAuto"${cfg.aiCaps ? ' checked' : ''}></label>
      <p class="note">Corrija uma palavra aqui e o app aprende para os próximos vídeos.</p>` : '') + (groups.length ? groups.map((g, k) => `<div class="capl"><button data-go="${k}">${fmtT(g.o0)}</button><input type="text" data-g="${k}" value="${esc(g.ws.map(x => x.text).join(' '))}"></div>`).join('')
    : '<p>Nenhuma legenda no trecho mantido.</p>');
  sheet('Legendas', tabs + body, b => {
    on(b, '[data-tab]', 'click', el => openCaps(el.dataset.tab));
    on(b, '[data-sty]', 'click', el => { if (el.dataset.sty) { S.caps.on = true; S.caps.style = el.dataset.sty; } else S.caps.on = false; commit(); openCaps('style'); });
    on(b, '#cSize,#cY,#cN,#cOff', 'input', el => {
      S.caps[{ cSize: 'size', cY: 'y', cN: 'n', cOff: 'off' }[el.id]] = +el.value; b.querySelector('#' + el.id + 'V').textContent = el.value;
      if (el.id === 'cN' || el.id === 'cOff') buildGroups(); dirty = true;
    });
    on(b, '#cSize,#cY,#cN,#cOff', 'change', () => commit());
    on(b, '[data-cpos]', 'click', el => { S.caps.y = +el.dataset.cpos; commit(); openCaps('custom'); });
    on(b, '.sw', 'click', el => { S.caps.color = el.dataset.c; commit(); openCaps('custom'); });
    on(b, '#cRedo', 'click', () => { S.words = null; S.caps.on = false; commit(); openCaps(); });
    on(b, '[data-go]', 'click', el => seekOut(groups[+el.dataset.go].o0 + 0.02));
    on(b, '#cDict', 'click', () => openDict());
    on(b, '#cAiAuto', 'change', el => { cfg.aiCaps = el.checked; saveCfg(); if (el.checked && !cfg.aiKey) toast('Coloque a chave do Claude em IA → Chave e modelo para isso funcionar.', 5000); });
    on(b, '#cAi', 'click', async () => { try { const n = await aiReviewCaps(); idle(); commit(); openCaps('edit'); toast(n ? `A IA corrigiu ${n} palavra(s).` : 'A IA não encontrou erros.', 4000); } catch (e) { idle(); toast('IA: ' + (e.message === 'travou' ? 'demorou demais, tente de novo.' : e.message), 6000); } });
    on(b, '[data-g]', 'focus', el => seekOut(groups[+el.dataset.g].o0 + 0.02));
    on(b, '[data-g]', 'change', el => {
      const g = groups[+el.dataset.g], ws = g.ws.map(x => x.w), val = el.value.trim(), tk = val.split(/\s+/);
      if (!val) ws.forEach(w => w.hide = true);
      else if (tk.length === ws.length) { const learned = []; ws.forEach((w, k) => { if (w.text !== tk[k]) { const l = learnFix(w.text, tk[k]); if (l) learned.push(l); } w.text = tk[k]; }); if (learned.length) toast(`Aprendido: "${learned.join('", "')}" será corrigido nas próximas legendas.`, 4000); }
      else { ws[0].text = val; ws[0].t1 = ws[ws.length - 1].t1; ws.slice(1).forEach(w => w.hide = true); }
      const sc = b.scrollTop; commit(); openCaps('edit'); $('#shBody').scrollTop = sc;
    });
  });
}

const openAny = id => { const t = S.texts.find(t => t.id === id); return t && t.kind === 'lt' ? openLT(id) : t && t.kind === 'fx' ? openMotion(id) : t && t.kind === 'img' ? openImg(id) : t && t.kind === 'aud' ? openAudio(id) : openText(id); };
function openText(id) {
  pause();
  let t = S.texts.find(t => t.id === id);
  if (!t) {
    const t0 = Math.min(curOut, Math.max(0, total - 0.5));
    t = { id: 't' + Date.now(), text: 'SEU TEXTO', t0, t1: Math.min(total, t0 + 3), x: 0.5, y: 0.18, size: 64, style: 'faixa', color: '#ff5a36' };
    S.texts.push(t); commit();
  }
  selText = t.id; dirty = true;
  if (curOut < t.t0 || curOut >= t.t1) seekOut(t.t0 + 0.2);
  sheet('Texto', `<textarea id="xT" rows="2">${esc(t.text)}</textarea>
    <div class="row">${[['faixa', 'Faixa'], ['limpo', 'Limpo'], ['contorno', 'Contorno']].map(([k, v]) => `<button class="chip${t.style === k ? ' on' : ''}" data-st="${k}">${v}</button>`).join('')}</div>
    ${sws(t.color)}${range('xS', 'Tamanho', 30, 150, 2, t.size)}
    <p class="note" id="xI"></p>
    <div class="row"><button class="chip" id="xA">Começa na agulha</button><button class="chip" id="xB">Termina na agulha</button><button class="chip" id="xAll">Vídeo todo</button></div>
    <p>Arraste o texto na tela para mudar a posição.</p>
    <button class="btn danger wide" id="xDel">Excluir texto</button>`, b => {
    const info = () => b.querySelector('#xI').textContent = `Aparece de ${fmtT(t.t0)} até ${fmtT(Math.min(t.t1, total))}`; info();
    const ta = b.querySelector('#xT');
    ta.oninput = () => { t.text = ta.value; dirty = true; }; ta.onchange = () => commit();
    on(b, '[data-st]', 'click', el => { t.style = el.dataset.st; commit(); openText(t.id); });
    on(b, '.sw', 'click', el => { t.color = el.dataset.c; commit(); openText(t.id); });
    on(b, '#xS', 'input', el => { t.size = +el.value; b.querySelector('#xSV').textContent = el.value; dirty = true; });
    on(b, '#xS', 'change', () => commit());
    b.querySelector('#xA').onclick = () => { if (curOut >= t.t1 - 0.2) t.t1 = Math.min(total, curOut + 3); t.t0 = Math.min(curOut, t.t1 - 0.2); commit(); info(); };
    b.querySelector('#xB').onclick = () => { if (curOut <= t.t0 + 0.2) return toast('Mova a agulha para depois do começo.'); t.t1 = curOut; commit(); info(); };
    b.querySelector('#xAll').onclick = () => { t.t0 = 0; t.t1 = total + 999; commit(); info(); };
    b.querySelector('#xDel').onclick = () => { S.texts = S.texts.filter(x => x !== t); selText = null; commit(); closeSheet(); };
  });
}

function openTrans() {
  pause();
  const cuts = S.segs.length - 1, used = S.segs.filter((g, i) => i > 0 && g.tr).length;
  let pick = 'flash';
  sheet('Transições', cuts ? `<p>Este vídeo tem ${cuts} cortes, ${used} com transição.</p>
    <div class="row">${Object.entries(TRANS).map(([k, v]) => `<button class="chip${k === pick ? ' on' : ''}" data-tr="${k}">${v}</button>`).join('')}</div>
    <button class="btn wide" id="trOne">Aplicar no corte mais perto da agulha</button>
    <button class="btn ghost wide" id="trAll">Aplicar em todos os cortes</button>
    <button class="btn ghost wide" id="trAuto">Automático (variadas em todos os cortes)</button>`
    : '<p>As transições entram nos cortes. Use Dividir, Pausas ou Corte limpo para criar cortes primeiro.</p>', b => {
    on(b, '[data-tr]', 'click', el => { pick = el.dataset.tr; b.querySelectorAll('[data-tr]').forEach(x => x.classList.toggle('on', x === el)); });
    on(b, '#trOne', 'click', () => {
      let bi = 1; for (let i = 1; i < S.segs.length; i++) if (Math.abs(offs[i] - curOut) < Math.abs(offs[bi] - curOut)) bi = i;
      S.segs[bi].tr = pick; commit(); seekOut(Math.max(0, offs[bi] - 0.8)); openTrans(); play();
    });
    on(b, '#trAuto', 'click', () => { autoTransitions(); commit(); openTrans(); seekOut(0); toast('Transições variadas aplicadas. Toque no vídeo para ver.'); });
    on(b, '#trAll', 'click', () => { S.segs.forEach((g, i) => { if (i) g.tr = pick; }); commit(); openTrans(); toast(pick ? 'Transição aplicada em todos os cortes.' : 'Transições removidas.'); });
  });
}

function openZoom() {
  pause();
  const nin = zplan.filter(p => p.type === 'in').length, ns = zplan.filter(p => p.type === 'slow').length;
  sheet('Zoom dinâmico', `<p>Aplica zoom automático ao longo do vídeo para dar ritmo.</p>
    <div class="box">${S.zoom.on ? '<span class="ok">Aplicado</span><button class="btn danger" id="zT">Remover</button>' : '<span>Não aplicado</span><button class="btn" id="zT">Aplicar</button>'}</div>
    ${S.zoom.on ? `<p class="note">Zoom in em ${nin} trechos e zoom lento em ${ns} trechos de ênfase.</p>${range('zA', 'Intensidade', 0.06, 0.35, 0.01, S.zoom.amt)}` : ''}`, b => {
    b.querySelector('#zT').onclick = () => { S.zoom.on = !S.zoom.on; commit(); openZoom(); };
    on(b, '#zA', 'input', el => { S.zoom.amt = +el.value; b.querySelector('#zAV').textContent = el.value; dirty = true; });
    on(b, '#zA', 'change', () => commit());
  });
}

function openFmt() {
  sheet('Formato', `<div class="row">${Object.entries(FORMATS).map(([k, v]) => `<button class="chip${S.fmt === k ? ' on' : ''}" data-f="${k}">${v[0]}</button>`).join('')}</div>
    <p>O vídeo preenche o quadro; o que sobrar nas bordas é cortado.</p>
    <label class="tog">Mostrar guias de área segura (Reels/TikTok)<input type="checkbox" id="fGd"${cfg.guides ? ' checked' : ''}></label>
    <p class="note">As guias mostram onde o Instagram e o TikTok colocam botões e textos por cima do vídeo. Elas não saem no vídeo exportado.</p>`, b => {
    on(b, '[data-f]', 'click', el => { S.fmt = el.dataset.f; commit(); openFmt(); });
    b.querySelector('#fGd').onchange = e => { cfg.guides = e.target.checked; saveCfg(); dirty = true; };
  });
}

function openMagic() {
  pause();
  sheet('Edição automática', `<p>Um toque e o vídeo sai editado. Escolha o que aplicar:</p>
    <label class="tog">Corte limpo (pausas e repetições)<input type="checkbox" id="mL" checked></label>
    <label class="tog">Legendas automáticas<input type="checkbox" id="mC" checked></label>
    <label class="tog">Zoom dinâmico<input type="checkbox" id="mZ" checked></label>
    <label class="tog">Transições automáticas<input type="checkbox" id="mT" checked></label>
    ${sttOptions()}
    <button class="btn wide" id="mGo">Editar meu vídeo</button>`, b => {
    bindStt(b);
    b.querySelector('#mGo').onclick = async () => {
      const L = b.querySelector('#mL').checked, C = b.querySelector('#mC').checked, Z = b.querySelector('#mZ').checked, T = b.querySelector('#mT').checked, before = total;
      if (L || C) { if (!await ensureWords()) return; }
      if (L) await cleanCut();
      if (C) S.caps.on = true;
      if (Z) S.zoom.on = true;
      if (T) autoTransitions();
      commit(); seekOut(0); closeSheet(); toast(`Pronto: ${fmtT(before)} → ${fmtT(total)}. Toque no vídeo para assistir.`, 4000);
    };
  });
}

/* ---------- exportação ---------- */
function pickMime() {
  const c = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return c.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
const seekSrc = t => new Promise(res => {
  let fin = false; const done = () => { if (fin) return; fin = true; video.removeEventListener('seeked', done); res(); };
  video.addEventListener('seeked', done); video.currentTime = t; setTimeout(done, 3000);
});
function openExport() {
  pause();
  const fast = canFast();
  if (!fast && (!window.MediaRecorder || !cv.captureStream)) return toast('Este navegador não consegue exportar. Use o Chrome (Android) ou o Safari atualizado.', 5000);
  const webm = !fast && !pickMime().startsWith('video/mp4');
  sheet('Exportar', `<p>O vídeo final tem ${fmtT(total)}. ${fast ? 'Exportação rápida ligada: deve levar bem menos que isso.' : 'A exportação leva mais ou menos esse tempo.'} Deixe o app aberto e a tela ligada.</p>
    ${webm ? '<p class="note">Este navegador grava em WebM. Para sair em MP4 (aceito pelo Instagram), use o Chrome atualizado ou o Safari.</p>' : ''}
    <div class="row"><button class="chip on" data-q="1920">Alta (1080p)</button><button class="chip" data-q="1280">Leve (720p)</button></div>
    <label class="tog">Mostrar a marca (logo no canto)<input type="checkbox" id="eLogo"${cfg.logo.on ? ' checked' : ''}></label>
    <button class="btn wide" id="eGo">Exportar vídeo</button>`, b => {
    b.querySelector('#eLogo').onchange = e => { cfg.logo.on = e.target.checked; saveCfg(); dirty = true; };
    let q = 1920;
    on(b, '[data-q]', 'click', el => { q = +el.dataset.q; b.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('on', x === el)); });
    b.querySelector('#eGo').onclick = () => exportVideo(q);
  });
}
let exCancel = false, exPaused = false;
document.addEventListener('visibilitychange', () => {
  if (!exporting) return;
  if (document.hidden) { exPaused = !video.paused; video.pause(); } else if (exPaused) { exPaused = false; video.play(); }
});
const canFast = () => !cfg.noFast && window.isSecureContext && 'VideoEncoder' in window && 'AudioEncoder' in window && 'VideoDecoder' in window;
/* alguns celulares travam o codificador/decodificador de vídeo sem dar erro: se nada andar por um tempo, desiste */
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, rej) => t = setTimeout(() => rej(new Error('travou')), ms))]).finally(() => clearTimeout(t)); };
let fastErr = '';
async function exportVideo(q) {
  fastErr = '';
  closeSheet(); pause();
  try { await within(marcaImg.decode(), 5000); } catch (e) { }
  if (ownLogo.src) { try { await within(ownLogo.decode(), 5000); } catch (e) { } }
  for (const t of S.texts) if (t.kind === 'img') { const im = imgEl(t); for (let i = 0; i < 50 && !im.naturalWidth && !im._missing; i++) await new Promise(r => setTimeout(r, 100)); try { await im.decode(); } catch (e) { } }
  if (canFast()) {
    try { const r = await exportFast(q); if (r) showResult(r, 'mp4'); return; }
    catch (e) {
      console.warn('exportação rápida falhou', e); fastErr = String(e && e.message || e); idle(); exporting = false; sizeCanvas(); seekOut(0);
      if (exCancel) return toast('Exportação cancelada.');
      if (String(e && e.message) === 'travou') { cfg.noFast = true; saveCfg(); }
      toast('Exportação rápida não funcionou neste vídeo; usando o modo normal.', 3500);
    }
  }
  return exportRealtime(q);
}

/* Exportação rápida: decodifica os quadros direto do arquivo e codifica em MP4 (WebCodecs), sem tocar o vídeo. */
const MB_URL = 'https://cdn.jsdelivr.net/npm/mediabunny@1.50.9/dist/bundles/mediabunny.min.mjs';
let MBp = null;
async function exportFast(q) {
  exporting = true; exCancel = false; selText = null;
  busy('Preparando a exportação…', '', null, () => exCancel = true);
  const MB = await (MBp = MBp || import(MB_URL).catch(e => { MBp = null; throw e; }));
  const input = new MB.Input({ formats: MB.ALL_FORMATS, source: new MB.BlobSource(S.file) });
  const vt = await input.getPrimaryVideoTrack();
  if (!vt || !(await within(vt.canDecode(), 15000))) throw new Error('decodificação não suportada');
  sizeCanvas(q);
  const W = cv.width, H = cv.height, br = q >= 1920 ? 10e6 : 5e6;
  if (MB.canEncodeVideo && !(await within(MB.canEncodeVideo('avc', { width: W, height: H, bitrate: br }), 15000))) throw new Error('codificação H.264 não suportada');

  // áudio: monta a trilha final já cortada, com micro-fades nos cortes para não estalar
  let abOut = [], acodec = null, ch = 2, sr = 48000;
  try {
    const src = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await S.file.arrayBuffer());
    ch = Math.min(2, src.numberOfChannels); sr = src.sampleRate;
    acodec = await MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: ch, sampleRate: sr });
    if (acodec) {
      const fade = Math.round(sr * 0.006);
      for (const g of S.segs) {
        const a = Math.round(g.s * sr), n = Math.max(1, Math.round((g.e - g.s) * sr));
        const buf = new AudioBuffer({ length: n, numberOfChannels: ch, sampleRate: sr });
        for (let c = 0; c < ch; c++) {
          const d = buf.getChannelData(c); d.set(src.getChannelData(c).subarray(a, a + n));
          for (let k = 0; k < fade && k < n; k++) { const f = k / fade; d[k] *= f; d[n - 1 - k] *= f; }
        }
        abOut.push(buf);
      }
    }
  } catch (e) { console.warn('vídeo sem áudio legível', e); abOut = []; }
  // áudios extras (música, efeitos, locução) e volume da voz
  if (hasAud() || vidVol() !== 1) {
    try {
      if (hasAud()) await loadAllAud();
      if (!abOut.length) {                       // vídeo sem som: cria trilha em silêncio para receber a música
        ch = 2; sr = 48000; acodec = await MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: ch, sampleRate: sr });
        if (acodec && hasAud()) for (const g of S.segs) abOut.push(new AudioBuffer({ length: Math.max(1, Math.round((g.e - g.s) * sr)), numberOfChannels: ch, sampleRate: sr }));
      }
      const vv = vidVol(), mix = hasAud() && abOut.length ? await audMix(ch, sr) : null;
      abOut.forEach((buf, i) => {
        const a = Math.round(offs[i] * sr);
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const d = buf.getChannelData(c), m = mix ? mix.getChannelData(Math.min(c, mix.numberOfChannels - 1)) : null;
          for (let k = 0; k < d.length; k++) { let v = d[k] * vv; if (m) v += m[a + k] || 0; d[k] = v > 1 ? 1 : v < -1 ? -1 : v; }
        }
      });
    } catch (e) { console.warn('mistura de áudio falhou', e); }
  }

  const output = new MB.Output({ format: new MB.Mp4OutputFormat(), target: new MB.BufferTarget() });
  const vs = new MB.CanvasSource(cv, { codec: 'avc', bitrate: br, keyFrameInterval: 2 });
  output.addVideoTrack(vs, { frameRate: 30 });
  let as = null;
  if (abOut.length) { as = new MB.AudioBufferSource({ codec: acodec, bitrate: 160000 }); output.addAudioTrack(as); }
  await within(output.start(), 15000);
  let wl = null; try { wl = await navigator.wakeLock.request('screen'); } catch (e) { }
  try {
    if (as) { for (const b of abOut) await within(as.add(b), 15000); as.close(); }
    abOut = null;
    const sink = new MB.VideoSampleSink(vt), t0 = performance.now();
    let last = -1, shown = 0;
    for (let i = 0; i < S.segs.length && !exCancel; i++) {
      const g = S.segs[i];
      const it = sink.samples(g.s, g.e)[Symbol.asyncIterator]();
      try { while (true) {
        const nx = await within(it.next(), 12000);
        if (nx.done) break;
        const smp = nx.value;
        try {
          if (exCancel) break;
          const ot = offs[i] + Math.max(0, smp.timestamp - g.s);
          if (smp.timestamp >= g.e || ot > total) continue;
          if (last >= 0 && ot - last < 1 / 30 - 0.004) continue;      // no máximo 30 quadros por segundo
          curSeg = i; curOut = ot; last = ot;
          draw((c, x, y, w, h) => smp.draw(c, x, y, w, h));
          await within(vs.add(ot, 1 / 30), 12000);
          const now = performance.now();
          if (now - shown > 200) {
            shown = now; const el = (now - t0) / 1000, rate = ot / Math.max(el, 0.01);
            busy('Exportando…', fmtT(ot) + ' de ' + fmtT(total) + (el > 2 ? ` · ${rate.toFixed(1)}× mais rápido que o vídeo` : ''), ot / total, () => exCancel = true);
          }
        } finally { smp.close(); }
      } } finally { try { it.return && it.return().catch(() => { }); } catch (_) { } }
    }
    vs.close();
    if (exCancel) { try { await within(output.cancel(), 3000); } catch (_) { } return null; }
    busy('Finalizando o arquivo…', '', 1);
    await within(output.finalize(), 60000);
    return new Blob([output.target.buffer], { type: 'video/mp4' });
  } catch (e) { try { await within(output.cancel(), 3000); } catch (_) { } throw e; }
  finally {
    try { wl && wl.release(); } catch (e) { }
    exporting = false; idle(); sizeCanvas(); seekOut(0);
    if (exCancel) toast('Exportação cancelada.');
  }
}

async function exportRealtime(q) {
  audioInit();
  if (!dest) return toast('Não consegui preparar o áudio para exportar.');
  try { await actx.resume(); } catch (e) { }
  if (hasAud()) await loadAllAud();
  gVid.gain.value = vidVol();
  const mime = pickMime();
  exporting = true; exCancel = false; selText = null; prepI = -1; waitSwap = false;
  sizeCanvas(q);
  let wl = null; try { wl = await navigator.wakeLock.request('screen'); } catch (e) { }
  const stream = cv.captureStream(30), at = dest.stream.getAudioTracks()[0]; if (at) stream.addTrack(at);
  const parts = []; let rec, started = false, err = null;
  try {
    rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: q >= 1920 ? 10e6 : 5e6, audioBitsPerSecond: 160000 });
    rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const stopped = new Promise(r => rec.onstop = r);
    gOut.gain.value = 0;
    busy('Exportando…', '', 0, () => exCancel = true);
    for (let i = 0; i < S.segs.length && !exCancel; i++) {
      const g = S.segs[i];
      if (i === 0) await seekSrc(g.s);
      else {                                   // o outro player já foi posicionado durante o trecho anterior
        const t0 = performance.now();
        while (!prepReady(i) && performance.now() - t0 < 5000) { if (prepI !== i) prepare(i); await new Promise(r => setTimeout(r, 15)); }
        swap();
      }
      curSeg = i; curOut = offs[i]; draw();
      await within(video.play(), 10000);
      if (!started) { rec.start(); started = true; } else rec.resume();
      audStart(offs[i], offs[i] + (g.e - g.s));
      prepare(i + 1);
      await new Promise((res, rej) => {
        let lastT = -1, lastAt = performance.now();
        const tick = () => {
          if (exCancel || video.ended || video.currentTime >= g.e - 0.012) return res();
          const now = performance.now();
          if (video.currentTime !== lastT || document.hidden) { lastT = video.currentTime; lastAt = now; }
          else if (now - lastAt > 4000 && video.paused) video.play().catch(() => { });
          if (now - lastAt > 15000) return rej(new Error('o vídeo parou de tocar no meio. Deixe a tela ligada e o app aberto, e tente de novo'));
          curOut = offs[i] + Math.max(0, video.currentTime - g.s); draw();
          busy('Exportando…', fmtT(curOut) + ' de ' + fmtT(total), curOut / total, () => exCancel = true);
          requestAnimationFrame(tick);
        }; tick();
      });
      if (rec.state === 'recording') rec.pause();
      audStop(); video.pause();
    }
    if (started) { if (rec.state === 'paused') rec.resume(); rec.stop(); await within(stopped, 15000); }
  } catch (e) { err = e; console.error(e); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (_) { } }
  audStop(); vids.forEach(v => v.pause()); gOut.gain.value = 1; exporting = false; idle();
  try { wl && wl.release(); } catch (e) { }
  stream.getVideoTracks().forEach(t => t.stop());
  sizeCanvas(); seekOut(0);
  if (err && (lostFile(String(err.message || err)) || lostFile(fastErr) || (video.error && video.error.code))) return askRelink();
  if (err) return sheet('A exportação falhou', `<p>${esc(String(err.message || err))}</p>
    ${fastErr ? `<p class="note">Modo rápido: ${esc(fastErr)}</p>` : ''}
    <p class="note">Tire um print desta tela e mande para o suporte. Tente de novo com a qualidade "Leve (720p)".</p>
    <button class="btn wide" id="fxOk">Fechar</button>`, b => b.querySelector('#fxOk').onclick = closeSheet);
  if (exCancel || !parts.length) return toast('Exportação cancelada.');
  const type = (rec.mimeType || mime || 'video/webm').split(';')[0], ext = type.includes('mp4') ? 'mp4' : 'webm';
  showResult(new Blob(parts, { type }), ext);
}
function showResult(blob, ext) {
  const type = blob.type, url = URL.createObjectURL(blob), name = 'cortaja-' + Date.now() + '.' + ext;
  const file = new File([blob], name, { type });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });
  sheet('Vídeo pronto', `<video id="resV" src="${url}" controls playsinline></video>
    <p class="note">${(blob.size / 1e6).toFixed(1)} MB · ${ext.toUpperCase()}</p>
    <a class="btn wide" href="${url}" download="${name}">Salvar no aparelho</a>
    ${canShare ? '<button class="btn ghost wide" id="rShare">Compartilhar</button>' : ''}`, b => {
    on(b, '#rShare', 'click', () => navigator.share({ files: [file] }).catch(() => { }));
    sheetClose = () => setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
}

/* ---------- abrir vídeo ---------- */
/* Cópia própria do vídeo: no Android o acesso ao arquivo escolhido pode expirar
   (a prévia fica preta e a exportação dá "network error"). Copiamos para o armazenamento do app. */
let curOpfs = null;
async function ownCopy(file) {
  curOpfs = null;
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) throw 0;
    const dir = await navigator.storage.getDirectory();
    for await (const name of dir.keys()) if (name.startsWith('video-')) { try { await dir.removeEntry(name); } catch (_) { } }
    const nm = 'video-' + Date.now(), fh = await dir.getFileHandle(nm, { create: true });
    if (!fh.createWritable) throw 0;
    const w = await fh.createWritable(), rd = file.stream().getReader(); let done = 0;
    for (; ;) {
      const { value, done: end } = await rd.read(); if (end) break;
      await w.write(value); done += value.byteLength;
      busy('Preparando o vídeo…', 'Fazendo uma cópia para não perder o acesso ao arquivo', done / file.size);
    }
    await w.close();
    const f = await fh.getFile(); curOpfs = nm;
    return new File([f], file.name, { type: file.type || f.type });
  } catch (e) {
    if (file.size < 250e6) { try { return new File([await file.arrayBuffer()], file.name, { type: file.type }); } catch (_) { } }
    return file;
  }
}
let relink = false, loadingVid = false, relinkAsked = 0;
async function relinkVideo(raw) {
  busy('Abrindo o vídeo…'); loadingVid = true;
  try { await relinkInner(raw); } finally { loadingVid = false; }
}
async function relinkInner(raw) {
  const file = await ownCopy(raw), url = URL.createObjectURL(file);
  const probe = document.createElement('video'); probe.muted = true; probe.preload = 'metadata';
  try { await new Promise((res, rej) => { probe.onloadedmetadata = res; probe.onerror = rej; probe.src = url; }); }
  catch (e) { idle(); URL.revokeObjectURL(url); return toast('Não consegui abrir este vídeo.', 4000); }
  if (Math.abs(probe.duration - S.dur) > 0.25) { idle(); URL.revokeObjectURL(url); return toast('Esse não parece ser o mesmo vídeo (a duração é diferente). Escolha o mesmo arquivo.', 6000); }
  probe.removeAttribute('src');
  vids.forEach(v => v.pause()); if (srcUrl) URL.revokeObjectURL(srcUrl); srcUrl = url;
  vids.forEach(v => v.src = url); tv.src = url; S.file = file; prepI = -1; waitSwap = false; act = 0; video = vids[0];
  idle(); seekOut(curOut); dirty = true; thumbs = []; thumbN = 0; makeThumbs();
  saveProject(); toast('Pronto! Vídeo reconectado, sua edição foi mantida.', 4000);
}
const lostFile = m => /network error|notreadable|could not be read|not.?found|permission|interrupted by a call to pause/i.test(m);
function askRelink() {
  sheet('Reconectar o vídeo', `<p>O celular parou de deixar o app ler o arquivo do vídeo (isso acontece no Android depois de um tempo ou se o vídeo está na nuvem).</p>
    <p>Escolha <b>o mesmo vídeo</b> de novo: sua edição continua do jeito que está.</p>
    <button class="btn wide" id="rlGo">Escolher o vídeo de novo</button>`, b => {
    b.querySelector('#rlGo').onclick = () => { closeSheet(); relink = true; $('#file').value = ''; $('#file').click(); };
  });
}
async function loadVideo(raw, proj = null) {
  loadingVid = true;
  try { await loadInner(raw, proj); } finally { loadingVid = false; }
}
async function loadInner(raw, proj) {
  busy('Abrindo o vídeo…');
  if (!proj && resumeState) { proj = resumeState; resumeState = null; }   // vídeo escolhido de novo para continuar
  let file;
  if (proj && proj._fromStore) { file = raw; curOpfs = proj.opfs; }   // já é a cópia guardada no app
  else { file = await ownCopy(raw); cleanAudFiles(new Set()); }
  vids.forEach(v => v.pause()); act = 0; video = vids[0]; prepI = -1; waitSwap = false;
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  const url = srcUrl = URL.createObjectURL(file);
  try {
    await new Promise((res, rej) => { video.onloadedmetadata = res; video.onerror = () => rej(new Error('formato')); video.src = url; });
  } catch (e) { idle(); return toast('Não consegui abrir este vídeo. Tente outro arquivo (MP4 ou MOV).', 5000); }
  vids[1].src = url; tv.src = url;
  S.file = file; S.dur = video.duration; S.vw = video.videoWidth; S.vh = video.videoHeight;
  if (!isFinite(S.dur) || !S.vw) { idle(); return toast('Este arquivo não tem vídeo legível.', 5000); }
  S.segs = [{ s: 0, e: S.dur, tr: '' }]; S.words = null; S.texts = []; S.caps.on = false; S.zoom.on = false; S.fmt = 'orig';
  S.frame = { on: false, style: cfg.frStyle || 'jornal', color: cfg.frColor || '#e11d2a', text: '', tag: 'URGENTE' };
  S.vidVol = 1; S.color = null;
  hist = []; hi = -1; sel = -1; curSeg = 0; curOut = 0; thumbs = []; thumbN = 0; playing = false; aiHist = [];
  let pos = 0;
  if (proj) {
    if (Math.abs(proj.dur - S.dur) > 0.25) toast('Esse vídeo é diferente do salvo; comecei uma edição nova.', 5000);
    else { try { Object.assign(S, JSON.parse(proj.state)); pos = proj.pos || 0; } catch (e) { } }
  }
  $('#home').hidden = true; $('#editor').hidden = false; closeSheet(); nudgeTools();
  commit(); seekOut(Math.min(pos, total)); idle();
  if (proj && Math.abs(proj.dur - S.dur) <= 0.25) toast('Edição recuperada. Continue de onde parou.', 3500);
  try { await document.fonts.load('800 40px Montserrat'); await document.fonts.load('italic 700 40px "Playfair Display"'); } catch (e) { }
  dirty = true;
  analyze(); makeThumbs();
}

/* ---------- ligações ---------- */
$('#bPlay').innerHTML = ICON.play; $('#bUndo').innerHTML = ICON.undo; $('#bRedo').innerHTML = ICON.redo;
$('#bHome').innerHTML = ICON.home; $('#shClose').innerHTML = ICON.close; $('#bMagic').innerHTML = ICON.magic;
$('#tools').innerHTML = TOOLS.map(([k, n]) => `<button data-tool="${k}">${ICON[k]}<span>${n}</span></button>`).join('');
const ACT = { limpo: openLimpo, pausas: openPausas, legendas: () => openCaps(), texto: () => openText(), trans: openTrans, cor: openColor, zoom: openZoom, marca: openMarca, tarja: () => openLT(), moldura: openFrame, motion: () => openMotion(), imagem: () => openImg(), audio: () => openAudio(), ia: openAI, dividir: splitHere, excluir: deleteSeg };
// mostra que a barra de ferramentas desliza para o lado
function nudgeTools() { const t = $('#tools'); setTimeout(() => { t.scrollTo({ left: 140, behavior: 'smooth' }); setTimeout(() => t.scrollTo({ left: 0, behavior: 'smooth' }), 700); }, 900); }
$('#tools').addEventListener('scroll', e => e.target.classList.toggle('end', e.target.scrollLeft + e.target.clientWidth >= e.target.scrollWidth - 4), { passive: true });
$('#tools').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b && !exporting) ACT[b.dataset.tool](); });
$('#bPlay').onclick = () => playing ? pause() : play();
$('#bUndo').onclick = () => restore(hi - 1);
$('#bRedo').onclick = () => restore(hi + 1);
$('#bMagic').onclick = openMagic;
$('#bFmt').onclick = openFmt;
$('#bExport').onclick = openExport;
document.addEventListener('visibilitychange', () => { if (document.hidden && S.file) saveProject(); });
$('#bHome').onclick = () => { if (confirm('Começar com outro vídeo? A edição atual fica salva só até você abrir o próximo.')) { pause(); resumeState = null; $('#file').value = ''; $('#file').click(); } };
showResume();
$('#file').onchange = e => { const f = e.target.files[0]; if (!f) { relink = false; return; } if (relink) { relink = false; relinkVideo(f); } else loadVideo(f); };
window.addEventListener('resize', () => { fitCanvas(); dirty = true; });
// se o arquivo ficar ilegível no meio da edição, oferece reconectar sem perder nada
vids.forEach(v => v.addEventListener('error', () => {
  if (loadingVid || exporting || !S.file || $('#editor').hidden || Date.now() - relinkAsked < 8000) return;
  relinkAsked = Date.now(); pause(); askRelink();
}));
requestAnimationFrame(loop);

// modo de teste: index.html?v=arquivo.mp4 abre um vídeo da própria pasta
const demo = new URLSearchParams(location.search).get('v');
if (demo) fetch(demo).then(r => r.blob()).then(b => loadVideo(new File([b], demo, { type: b.type || 'video/mp4' })));

// instalação como app (só funciona em https ou localhost)
if ('serviceWorker' in navigator && window.isSecureContext && location.hostname !== 'localhost') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

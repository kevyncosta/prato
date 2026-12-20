import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, onSnapshot, arrayUnion, Timestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { getMessaging, getToken, isSupported } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js';

/* ---------- utilidades ---------- */
const $app = document.getElementById('app');
const CFG = self.APP_CONFIG || {};
// conector do Claude (somente leitura), veja mcp/worker.js
const MCP_URL = 'https://prato-mcp.costakevyn.workers.dev';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });
const z2 = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate());
const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const weekStart = (s) => { const d = pd(s); d.setDate(d.getDate() - d.getDay()); return ymd(d); }; // semana de domingo a sábado
// a semana já começou na segunda; datas salvas antes da mudança contam como a mesma semana
const sameWk = (a, b) => !!a && !!b && Math.abs(pd(a) - pd(b)) < 7 * 864e5;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9.,%/\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WDL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dLabel = (s) => { const d = pd(s); return WDL[d.getDay()][0].toUpperCase() + WDL[d.getDay()].slice(1) + ', ' + d.getDate() + ' ' + MON[d.getMonth()]; };
const dShort = (s) => { const d = pd(s); return d.getDate() + ' ' + MON[d.getMonth()]; };
const MEALS = [['cafe', 'Café da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['jantar', 'Jantar']];
const mealName = (k) => (MEALS.find((m) => m[0] === k) || MEALS[0])[1];
const defaultMeal = () => { const h = new Date().getHours(); return h < 10 ? 'cafe' : h < 15 ? 'almoco' : h < 18 ? 'lanche' : 'jantar'; };
const ACT = {
  sedentario: { f: 1.2, l: 'Sedentário · pouco ou nenhum exercício' },
  leve: { f: 1.375, l: 'Leve · exercício 1–3×/semana' },
  moderado: { f: 1.55, l: 'Moderado · exercício 3–5×/semana' },
  intenso: { f: 1.725, l: 'Intenso · exercício 6–7×/semana' },
  atleta: { f: 1.9, l: 'Muito intenso · 2×/dia ou trabalho físico' }
};
const KCAL_PER_KG = 7700;
const I = {
  trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  pen: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
  plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  chart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
  user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>',
  text: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7V5h16v2M9 19h6M12 5v14"/></svg>',
  fora: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3v8a2 2 0 0 0 2 2h1v8M7 3v6M10 3v8a2 2 0 0 1-2 2M17 21V3c-2 1-3 4-3 7v3h3"/></svg>',
  search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  code: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>',
  label: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  warn: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
  logo: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" aria-hidden="true"><circle cx="12" cy="12" r="7.2" stroke-width="1.6"/><circle cx="12" cy="12" r="4.1" stroke-width="0.9"/></svg>'
};

/* ---------- alimentos (TACO + base da família) ---------- */
const FOODS = self.TACO.map(([id, name, kcal, p, c, f]) => ({ key: 't' + id, name, per: { kcal, p, c, f }, src: 'TACO', n: norm(name) }));
// A TACO não traz dados do leite de vaca líquido: média de rótulos brasileiros (por 100 ml)
FOODS.push({ key: 'x1', name: 'Leite de vaca integral (média de rótulos)', per: { kcal: 59, p: 3.1, c: 4.6, f: 3.1 }, src: 'Média de rótulos', n: norm('leite de vaca integral media rotulos') });
FOODS.push({ key: 'x2', name: 'Leite de vaca desnatado (média de rótulos)', per: { kcal: 33, p: 3.1, c: 4.7, f: 0.2 }, src: 'Média de rótulos', n: norm('leite de vaca desnatado media rotulos') });
// A TACO não tem pizza: média do IBGE (Tabela de Composição dos Alimentos Consumidos no Brasil, POF 2008-2009), por 100 g
FOODS.push({ key: 'x3', name: 'Pizza (média IBGE)', per: { kcal: 281, p: 14.6, c: 29.8, f: 11.4 }, src: 'IBGE', n: norm('pizza media ibge') });
// Restaurantes (restaurantes.js): itens com peso viram valores por 100 g; os sem peso publicado contam por unidade
const R_ALIAS = { 'Burger King': 'bk burger king burguer', "McDonald's": 'mcdonalds mc donalds mequi mc', 'Jerônimo': 'jeronimo', Subway: 'subway', Kalzone: 'kalzone calzone mini' };
(self.RESTAURANTES || []).forEach(([r, nm, g, kcal, c, p, f, src, uo], i) => {
  const name = nm + ' · ' + r, ct = norm(R_ALIAS[r] || r).split(' ');
  const sz = { P: 'pequeno pequena', M: 'medio media', G: 'grande', GG: 'gigante extra grande' }[(nm.match(/ (P|M|G|GG)\b/) || [])[1]] || '';
  const per = uo || !g ? { kcal, p, c, f } : { kcal: Math.round(kcal * 100 / g), p: Math.round(p * 1000 / g) / 10, c: Math.round(c * 1000 / g) / 10, f: Math.round(f * 1000 / g) / 10 };
  FOODS.push({ key: 'r' + i, name, per, src: self.RESTAURANTES_SRC[src], serving: uo || !g ? 100 : g, uo: !!uo || !g, ct, n: norm(name + ' ' + R_ALIAS[r] + ' ' + sz) });
});
const BYKEY = Object.fromEntries(FOODS.map((f) => [f.key, f]));
const SYN = { mussarela: 'mozarela', mucarela: 'mozarela', muzarela: 'mozarela', mozzarella: 'mozarela', aipim: 'mandioca', macaxeira: 'mandioca', file: 'file', bife: 'bife', cha: 'cha' };
const GENERIC = ['salada', 'porcao', 'prato', 'pedaco', 'fatia', 'copo', 'xicara', 'pote', 'unidade'];
// apelido -> [id TACO, gramas de 1 unidade]
const ALIAS = {
  'arroz': [3], 'arroz branco': [3], 'arroz integral': [1], 'feijao': [561], 'feijao carioca': [561], 'feijao preto': [567],
  'frango': [410], 'peito de frango': [410], 'file de frango': [410, 120], 'frango grelhado': [410], 'frango cozido': [408],
  'patinho': [377], 'patinho moido': [377], 'carne moida': [326], 'acem': [328], 'ovo': [488, 50], 'ovo cozido': [488, 50],
  'ovo frito': [490, 50], 'ovos mexidos': [490, 50], 'omelete': [490, 50], 'pao': [53, 50], 'pao frances': [53, 50], 'pao de forma integral': [52, 25],
  'pao integral': [52, 25], 'pao de queijo': [140, 20], 'banana': [182, 86], 'banana prata': [182, 86], 'banana nanica': [179, 100],
  'maca': [222, 130], 'batata': [91], 'batata inglesa': [91], 'batata doce': [88], 'mandioca': [129], 'aipim': [129], 'macaxeira': [129],
  'azeite': [260, 8], 'azeite de oliva': [260, 8], 'oleo': [272, 8], 'alface': [78], 'tomate': [157, 100], 'cenoura': [110, 70], 'brocolis': [100],
  'aveia': [7, 15], 'queijo': [461, 30], 'queijo minas': [461, 30], 'mussarela': [463, 20], 'mucarela': [463, 20], 'muzarela': [463, 20],
  'requeijao': [468, 30], 'presunto': [439, 15], 'iogurte': [448, 170], 'iogurte natural': [448, 170], 'cafe': [471, 50], 'acucar': [494, 5],
  'laranja': [214, 180], 'mamao': [226, 150], 'abacate': [163], 'salmao': [317], 'atum': [277], 'tapioca': [551], 'cuscuz': [533],
  'lentilha': [577], 'manteiga': [261, 5], 'mel': [507, 15], 'amendoim': [558], 'chocolate': [495], 'uva': [256], 'morango': [239],
  'melancia': [235], 'manga': [231, 200], 'abacaxi': [164], 'couve': [116], 'tofu': [584], 'lombo': [432], 'sardinha': [318],
  'pepino': [142], 'pizza': ['x3', 110], 'fatia pizza': ['x3', 110], 'leite': ['x1', 200], 'leite integral': ['x1', 200], 'leite desnatado': ['x2', 200], 'queijo mussarela': [463, 20], 'queijo mozarela': [463, 20], 'abobrinha': [72], 'milho': [45], 'mortadela': [424, 15], 'creme de leite': [447, 15], 'leite condensado': [453, 20],
  'carne': [377], 'carne bovina': [377], 'carne de boi': [377], 'carne de gado': [377], 'carne vermelha': [377], 'bife': [377, 100], 'bife de patinho': [377, 100],
  'alcatra': [370], 'picanha': [381], 'contra file': [346], 'file mignon': [358], 'maminha': [368], 'fraldinha': [361], 'costela': [347], 'cupim': [353], 'musculo': [371], 'lagarto': [363], 'coxao mole': [351]
};
const ALIASN = Object.fromEntries(Object.entries(ALIAS).map(([k, v]) => [k.replace(/\b(de|do|da)\b/g, ' ').replace(/\s+/g, ' ').trim(), v]));
const QUALS = new Set(['branco', 'branca', 'cozido', 'cozida', 'cozidos', 'grelhado', 'grelhada', 'assado', 'assada', 'cru', 'crua', 'frito', 'frita', 'refogado', 'refogada', 'temperado', 'temperada', 'caseiro', 'caseira', 'natural', 'fresco', 'fresca', 'normal', 'comum', 'pedaco', 'porcao', 'prato', 'salada', 'file']);
const UNITS = [
  [/colher(?:es)? de cha/, 5], [/colher(?:es)?(?: de sopa)?/, 15], [/xicaras?/, 160], [/conchas?/, 140], [/escumadeiras?/, 90],
  [/copos?/, 200], [/fatias?/, 25], [/potes?/, 170], [/pedacos?/, 60], [/files?/, 120], [/punhados?/, 30], [/pratos?/, 30], [/unidades?|un\b/, 0]
];
const NUMW = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, meio: 0.5, meia: 0.5 };

function sharedFoods() { return S.shared; }
// Na receita os ingredientes são pesados crus: a busca prefere as versões cruas.
let rawCtx = false;
function searchLocal(q, limit = 8) {
  const nq = norm(q).replace(/\b(de|do|da|dos|das|com|sem|o|a|um|uma|e)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (!nq) return [];
  // "mc chicken" → "mcchicken" (nomes do McDonald's)
  if (/\bmc [a-z]/.test(nq)) { const m = searchLocal(nq.replace(/\bmc ([a-z])/g, 'mc$1'), limit); if (m.length) return m; }
  const sing = (t) => { t = SYN[t] || t; return (SYN[t.replace(/s$/, '')] || t).replace(/(oes|aes)$/, 'ao').replace(/eses$/, 'es').replace(/s$/, ''); };
  let raw = nq.split(' ');
  while (raw.length > 1 && GENERIC.includes(raw[0])) raw = raw.slice(1);
  const toks = raw.map(sing), head = toks[0];
  const out = new Map();
  for (let n = toks.length; n >= 1; n--) {
    const a = ALIASN[raw.slice(0, n).join(' ')] || ALIASN[toks.slice(0, n).join(' ')];
    const ak = a && (typeof a[0] === 'string' ? a[0] : 't' + a[0]);
    if (ak && BYKEY[ak]) {
      let fk = BYKEY[ak];
      if (rawCtx && /cozid|grelhad|assad|frit/.test(fk.name)) { const rn = fk.name.replace(/\b(cozid|grelhad|assad|frit)([oa])s?\b/i, (m, w, g) => (g === 'a' ? 'crua' : 'cru')); fk = FOODS.find((f) => f.name === rn) || fk; }
      out.set(fk.key, { ...fk, unit: a[1], score: n === toks.length ? 1000 : n * 10 + 6 }); break;
    }
  }
  const wantRaw = toks.includes('cru') || toks.includes('crua');
  let cands = [];
  for (const f of [...sharedFoods(), ...FOODS]) {
    const words = f.n.split(/[^a-z0-9]+/).filter(Boolean).map(sing);
    let sc = 0, m = 0, headHit = false;
    toks.forEach((t, i) => {
      let hit = 0;
      if (words.includes(t)) hit = 10; else if (t.length >= 3 && words.some((w) => w.startsWith(t) || (w.length >= 4 && t.startsWith(w)))) hit = 6;
      if (hit) { sc += hit; m++; if (i === 0) headHit = true; }
    });
    if (!m) continue;
    if (words[0] === head) sc += 5;
    if (rawCtx) { if (/\bcrua?s?\b/.test(f.n)) sc += 3; } else if (!wantRaw && /cozid|grelhad|assad/.test(f.n)) sc += 3;
    if (f.ct) sc += toks.some((t) => f.ct.includes(t)) ? 8 : -8; else if (f.src !== 'TACO') sc += 4;
    sc -= f.n.length / 30;
    cands.push({ f, sc, headHit, m });
  }
  if (cands.some((c) => c.headHit)) cands = cands.filter((c) => c.headHit);
  for (const { f, sc } of cands) if (!out.has(f.key) || out.get(f.key).score < sc) out.set(f.key, { ...f, score: sc });
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
function unitGrams(food) {
  if (food.unit) return food.unit;
  if (food.serving) return food.serving;
  for (const v of Object.values(ALIAS)) if (v[1] && (typeof v[0] === 'string' ? v[0] : 't' + v[0]) === food.key) return v[1];
  return 100;
}
// A fala costuma vir sem vírgulas: "160 g de arroz 200 g de feijão 150 g de carne".
// Se um trecho tem mais de uma quantidade, separamos em um item por quantidade.
function splitQty(c) {
  const re = /\d+(?:[.,]\d+)?(?:\s*(?:kg|quilos?|g|gr|grs|gramas?|ml|mls|mililitros?|l|litros?)\b|\s+(?=de\b))/g;
  const ms = [...c.matchAll(re)];
  if (ms.length < 2) return [c];
  const out = []; let st = 0;
  if (/^\d/.test(c)) { ms.slice(1).forEach((m) => { out.push(c.slice(st, m.index)); st = m.index; }); }
  else { ms.slice(0, -1).forEach((m) => { const end = m.index + m[0].length; out.push(c.slice(st, end)); st = end; }); }
  out.push(c.slice(st));
  return out.map((x) => x.trim()).filter(Boolean);
}
// "160g de arroz, 200 de feijão e um filé de frango de uns 150 gramas"
function parseFoods(text) {
  let t = norm(text)
    .replace(/\b(eu|hoje|comi|almocei|jantei|tomei|bebi|lanchei|merendei|no cafe da manha|de manha|no almoco|no jantar|no lanche|tambem|aproximadamente|cerca de|uns|umas|mais ou menos)\b/g, ' ');
  const chunks = t.split(/,|;|\n|\s+e\s+|\s+com\s+|\s+mais\s+|\s+\+\s+/).map((c) => c.trim()).filter(Boolean).flatMap(splitQty);
  const res = [];
  for (let c of chunks) {
    let grams = null, est = false, count = null, unitG = null, unitW = '';
    const mg = c.match(/(\d+(?:[.,]\d+)?)\s*(kg|quilos?|g|gr|grs|gramas?|ml|mls|mililitros?|l|litros?)\b/);
    if (mg) {
      const v = parseFloat(mg[1].replace(',', '.'));
      grams = /^(kg|quilo)/.test(mg[2]) || /^(l|litro)/.test(mg[2]) ? v * 1000 : v;
      c = c.replace(mg[0], ' ');
      c = c.replace(/\b(um|uma|dois|duas|tres|meio|meia)\b/g, ' ');
      for (const [re] of UNITS) c = c.replace(re, ' ');
    } else {
      const mn = c.match(/(\d+(?:[.,]\d+)?|\b(?:um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|meio|meia)\b)/);
      if (mn) { count = NUMW[mn[1]] ?? parseFloat(mn[1].replace(',', '.')); c = c.replace(mn[0], ' '); }
      for (const [re, g] of UNITS) { const mu = c.match(re); if (mu) { unitG = g; unitW = mu[0]; c = c.replace(mu[0], ' '); break; } }
      if (count != null && count >= 30 && unitG == null) { grams = count; count = null; } // "200 de feijão"
    }
    const name = c.replace(/\b(de|do|da|dos|das|gramas?|g)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    let alts = searchLocal(name, 6);
    if (!alts.length) {
      const toks = name.split(' ');
      const core = toks.filter((w) => !QUALS.has(w));
      if (core.length && core.length < toks.length) alts = searchLocal(core.join(' '), 6);
      for (let n = core.length - 1; !alts.length && n >= 1; n--) alts = searchLocal(core.slice(0, n).join(' '), 6);
    }
    if (!alts.length) { res.push({ id: rid(), raw: name, alts: [], food: null, grams: grams || 100, est: grams == null, on: false }); continue; }
    const food = alts[0];
    // "fatia", "pedaço" e "unidade" usam o tamanho próprio do alimento quando ele tem um (fatia de pizza ≠ fatia de pão)
    if (grams == null) { est = true; const own = unitGrams(food); const hasOwn = own !== 100 || !!food.unit; const g = unitG != null && !(hasOwn && /fatia|pedaco|unidade|^un/.test(unitW)) ? (unitG || own) : own; grams = Math.round((count ?? 1) * g); }
    res.push({ id: rid(), raw: name, alts, food, grams, est, on: true });
  }
  return res;
}

/* ---------- estado ---------- */
const S = {
  user: null, admin: false, member: null, profile: null, view: 'hoje', date: today(), days: {}, weights: {}, combos: [], shared: [], recipes: [], rec: null,
  sheet: null, fora: null, foraModels: [], reg: { mode: 'buscar', meal: defaultMeal(), date: today(), draft: [], text: '', transcript: '', q: '', results: [], off: [], offLoading: false, saveCombo: false, comboName: '', label: null, scanning: false, manualCode: '' },
  progWeek: weekStart(today()), histTab: 'comida', pending: [], membersAll: [], inviteLink: '', pdraft: null, toast: '', loading: true
};
let fb = null;

/* ---------- metas ---------- */
function curWeight() {
  const ks = Object.keys(S.weights).sort();
  return ks.length ? S.weights[ks[ks.length - 1]] : S.profile?.weight;
}
function targets(p = S.profile) {
  if (!p) return null;
  const w = Number(curWeight() || p.weight);
  const bmr = 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === 'F' ? -161 : 5);
  const tdee = bmr * (ACT[p.activity]?.f || 1.55);
  const delta = p.goal === 'perder' ? -p.rate * KCAL_PER_KG / 7 : p.goal === 'ganhar' ? p.rate * KCAL_PER_KG / 7 : 0;
  const adj = p.adjust || 0;
  const manual = p.kcalMode === 'manual' && +p.manualKcal > 0;
  const auto = Math.round((tdee + delta + adj) / 10) * 10;
  const kcal = manual ? Math.round(+p.manualKcal) : auto;
  const prot = Math.round(2 * w), fat = Math.round(w), carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { w, bmr, tdee, delta, adj, kcal, auto, manual, prot, fat, carb };
}
const qty = (x, food) => (food && food.uo) || x.uo ? nf(x.grams / 100, 1) + ' un.' : nf(x.grams) + ' g';
const eTot = (e) => ({ kcal: e.per.kcal * e.grams / 100, p: e.per.p * e.grams / 100, c: e.per.c * e.grams / 100, f: e.per.f * e.grams / 100 });
function sumE(list) { return list.reduce((a, e) => { const t = eTot(e); a.kcal += t.kcal; a.p += t.p; a.c += t.c; a.f += t.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 }); }
const dayEntries = (d) => S.days[d] || [];
const confirmed = (d) => dayEntries(d).filter((e) => !e.planned);
const isFuture = (d) => d > today();

/* ---------- Firebase ---------- */
function configured() { return CFG.firebase && CFG.firebase.apiKey && CFG.firebase.apiKey !== 'COLE_AQUI'; }
function initFb() {
  const app = initializeApp(CFG.firebase);
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  fb = { app, db, auth: getAuth(app) };
}
const uref = (...p) => doc(fb.db, 'users', S.user.uid, ...p);
const ucol = (...p) => collection(fb.db, 'users', S.user.uid, ...p);

async function saveDay(d) {
  const entries = dayEntries(d);
  await setDoc(uref('days', d), { date: d, entries });
}
async function loadData() {
  const from = addDays(today(), -84), to = addDays(today(), 30);
  const [pSnap, dSnap, wSnap, cSnap, fSnap, rSnap, oSnap] = await Promise.all([
    getDoc(uref()),
    getDocs(query(ucol('days'), where('date', '>=', from), where('date', '<=', to))),
    getDocs(query(ucol('weights'), where('date', '>=', addDays(today(), -180)))),
    getDocs(ucol('combos')),
    getDocs(collection(fb.db, 'foods')),
    getDocs(ucol('receitas')).catch(() => ({ docs: [] })),
    getDocs(ucol('fora')).catch(() => ({ docs: [] }))
  ]);
  S.recipes = rSnap.docs.map((s) => ({ id: s.id, ...s.data() }));
  S.foraModels = oSnap.docs.map((s) => ({ id: s.id, ...s.data() })).filter((x) => x.cfg && FORA[x.cfg.sel]);
  S.profile = pSnap.exists() ? pSnap.data() : null;
  dSnap.forEach((s) => { S.days[s.id] = s.data().entries || []; });
  wSnap.forEach((s) => { S.weights[s.id] = s.data().kg; });
  S.combos = cSnap.docs.map((s) => ({ id: s.id, ...s.data() }));
  S.shared = fSnap.docs.filter((s) => s.data().src !== RECDEL).map((s) => { const x = s.data(); const name = x.name + (x.brand ? ' · ' + x.brand : ''); return { key: 'f' + s.id, id: s.id, name, per: x.per, src: x.src === 'Receita' ? 'Receita' : 'Base da família', barcode: x.barcode || '', serving: x.serving || null, n: norm(name) }; });
}
async function ensureDay(d) {
  if (S.days[d]) return;
  const s = await getDoc(uref('days', d));
  S.days[d] = s.exists() ? (s.data().entries || []) : [];
}
async function loadRangeIfNeeded(from, to) {
  const s = await getDocs(query(ucol('days'), where('date', '>=', from), where('date', '<=', to)));
  s.forEach((x) => { S.days[x.id] = x.data().entries || []; });
}

/* ---------- acesso da família ---------- */
async function resolveAccess() {
  const uid = S.user.uid;
  const cfgRef = doc(fb.db, 'config', 'app');
  const cfgSnap = await getDoc(cfgRef);
  const invite = new URLSearchParams(location.search).get('convite') || localStorage.getItem('prato_convite');
  if (!cfgSnap.exists()) {
    if (invite) return 'noadmin';
    try { await setDoc(cfgRef, { adminUid: uid, createdAt: Timestamp.now() }); } catch (e) { return 'noadmin'; }
    await setDoc(doc(fb.db, 'members', uid), { name: S.user.displayName || '', email: S.user.email || '', status: 'approved', createdAt: Timestamp.now() });
    S.admin = true; return 'ok';
  }
  S.admin = cfgSnap.data().adminUid === uid;
  if (S.admin) return 'ok';
  const mRef = doc(fb.db, 'members', uid);
  let m = await getDoc(mRef);
  if (!m.exists()) {
    if (!invite) return 'noinvite';
    try {
      await setDoc(mRef, { name: S.user.displayName || '', email: S.user.email || '', status: 'pending', inviteCode: invite, createdAt: Timestamp.now() });
    } catch (e) { return 'badinvite'; }
    m = await getDoc(mRef);
  }
  S.member = m.data();
  return S.member.status === 'approved' ? 'ok' : S.member.status;
}

/* ---------- ações ---------- */
function toast(msg) { S.toast = msg; render(); clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = ''; render(); }, 3200); }
function go(view) { if (camStream) stopCam(); if (view === 'perfil') S.pdraft = null; S.view = view; S.sheet = null; render(); window.scrollTo(0, 0); }
function openReg(meal, date) {
  S.reg = { ...S.reg, mode: 'buscar', meal: meal || defaultMeal(), date: date || S.date, draft: [], transcript: '', text: '', q: '', results: [], off: [], label: null, saveCombo: false, comboName: '' };
  if (S.fora) { S.fora.editId = null; S.fora.delOk = false; }
  go('registrar');
  setTimeout(() => { if (S.view === 'registrar' && S.reg.mode === 'buscar') document.getElementById('q')?.focus(); }, 80);
}
function mkEntry(food, grams, meal, date) {
  return { id: rid(), meal, name: food.name, ...(food.uo ? { uo: true } : {}), grams: Math.round(grams), per: { kcal: +food.per.kcal || 0, p: +food.per.p || 0, c: +food.per.c || 0, f: +food.per.f || 0 }, src: food.src || 'TACO', planned: date > today() };
}
async function addEntries(list, meal, date) {
  await ensureDay(date);
  S.days[date] = [...dayEntries(date), ...list.map((x) => mkEntry(x.food, x.grams, meal, date))];
  render();
  await saveDay(date);
}
async function saveWeight(date, kg) {
  S.weights[date] = kg;
  await setDoc(uref('weights', date), { date, kg });
  const last = Object.keys(S.weights).sort().pop();
  if (last === date) { S.profile.weight = kg; await updateDoc(uref(), { weight: kg }); }
  maybeAutoAdjust();
}
async function saveProfile(p) {
  S.profile = { ...(S.profile || {}), ...p };
  // grava só os campos alterados: regravar o perfil inteiro apagava o celular cadastrado no lembrete
  await setDoc(uref(), p, { merge: true });
}

/* ---------- tendência de peso e ajuste automático ---------- */
function weekAvg(ws) {
  const v = []; for (let i = 0; i < 7; i++) { const k = addDays(ws, i); if (S.weights[k] != null) v.push(S.weights[k]); }
  return v.length ? { avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null;
}
function trend() {
  const p = S.profile; if (!p) return null;
  const thisW = weekStart(today());
  const last = addDays(thisW, -7), prev = addDays(thisW, -14);
  const a = weekAvg(last), b = weekAvg(prev), cur = weekAvg(thisW);
  if (!a || !b) return { cur, last: a, prev: b, status: 'poucos', week: last };
  const change = a.avg - b.avg;
  let status = 'ok';
  if (p.goal === 'perder') status = change <= -p.rate * 1.5 ? 'rapido' : change > -p.rate * 0.5 ? 'devagar' : 'ok';
  else if (p.goal === 'ganhar') status = change >= p.rate * 1.5 ? 'rapido' : change < p.rate * 0.5 ? 'devagar' : 'ok';
  else status = change < -0.25 ? 'perdendo' : change > 0.25 ? 'ganhando' : 'ok';
  return { cur, last: a, prev: b, change, status, week: last, enough: a.n >= 4 && b.n >= 4 };
}
function suggestion() {
  const p = S.profile; if (!p) return null;
  const t = trend(); if (!t || !t.enough) return null;
  let d = 0;
  if (p.goal === 'perder') d = t.status === 'devagar' ? -100 : t.status === 'rapido' ? 100 : 0;
  else if (p.goal === 'ganhar') d = t.status === 'devagar' ? 100 : t.status === 'rapido' ? -100 : 0;
  else d = t.status === 'perdendo' ? 100 : t.status === 'ganhando' ? -100 : 0;
  return d ? { d, week: t.week, t } : null;
}
function pendingSuggestion() {
  const p = S.profile, s = suggestion();
  if (!s || sameWk(p.lastAdjustWeek, s.week) || sameWk(p.dismissWeek, s.week)) return null;
  if (p.kcalMode !== 'manual' && p.autoAdjust) return null;
  return s;
}
async function applySuggestion() {
  const p = S.profile, s = suggestion(); if (!s) return;
  if (p.kcalMode === 'manual') await saveProfile({ manualKcal: Math.round(+p.manualKcal + s.d), lastAdjustWeek: s.week });
  else await saveProfile({ adjust: Math.max(-600, Math.min(600, (p.adjust || 0) + s.d)), lastAdjustWeek: s.week });
  toast('Meta ajustada em ' + (s.d > 0 ? '+' : '−') + Math.abs(s.d) + ' kcal.');
}
async function maybeAutoAdjust() {
  const p = S.profile; if (!p || !p.autoAdjust || p.kcalMode === 'manual') return;
  const t = trend(); if (!t || !t.enough || sameWk(p.lastAdjustWeek, t.week)) return;
  let d = 0;
  if (p.goal === 'perder') d = t.status === 'devagar' ? -100 : t.status === 'rapido' ? 100 : 0;
  else if (p.goal === 'ganhar') d = t.status === 'devagar' ? 100 : t.status === 'rapido' ? -100 : 0;
  else d = t.status === 'perdendo' ? 100 : t.status === 'ganhando' ? -100 : 0;
  const adjust = Math.max(-600, Math.min(600, (p.adjust || 0) + d));
  await saveProfile({ adjust, lastAdjustWeek: t.week });
  if (d) toast('Meta ajustada em ' + (d > 0 ? '+' : '−') + Math.abs(d) + ' kcal pela tendência de peso.');
}

/* ---------- lembrete (notificação) ---------- */
async function enableReminder() {
  try {
    if (!('Notification' in window) || !(await isSupported())) { toast('Este navegador não aceita notificações. Use o Chrome no Android.'); return; }
    if (!CFG.vapidKey || CFG.vapidKey === 'COLE_AQUI') { toast('Falta configurar a chave de notificações (vapidKey).'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Permissão de notificação negada. Libere nas configurações do Chrome.'); render(); return; }
    await registerPush();
    toast('Lembrete das 6h ativado neste celular.');
  } catch (e) { console.error(e); toast('Não consegui ativar: ' + (e.message || e)); }
}
async function registerPush() {
  const reg = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(fb.app), { vapidKey: CFG.vapidKey, serviceWorkerRegistration: reg });
  if (!token) throw new Error('sem token');
  if (S.profile.reminder !== true || !(S.profile.fcmTokens || []).includes(token)) {
    await setDoc(uref(), { reminder: true, fcmTokens: arrayUnion(token), reminderHour: 6 }, { merge: true });
    S.profile.fcmTokens = [...new Set([...(S.profile.fcmTokens || []), token])];
  }
  S.profile.reminder = true;
}
// Lembrete ligado por padrão: só fica desligado se a pessoa desligou no Perfil.
// Se a permissão já foi dada, recadastra o celular em silêncio a cada abertura (o token do Chrome muda de tempos em tempos).
const reminderWanted = () => S.profile && S.profile.reminder !== false;
const pushReady = () => 'Notification' in window && 'serviceWorker' in navigator && CFG.vapidKey && CFG.vapidKey !== 'COLE_AQUI';
async function syncReminder() {
  try {
    if (!reminderWanted() || !pushReady() || Notification.permission !== 'granted' || !(await isSupported())) return;
    await registerPush();
  } catch (e) { console.warn('lembrete', e); }
}
function reminderNudge() {
  if (!reminderWanted() || !pushReady() || Notification.permission !== 'default') return '';
  try { if (+localStorage.getItem('prato_notif_later') > Date.now()) return ''; } catch (e) {}
  return `<div class="alert a-g"><b>Ative o lembrete das 6h</b>Todo dia às 06:00 chega um aviso para se pesar, mesmo com o app fechado.<div class="row g8" style="margin-top:8px"><button class="btn sm pri" data-act="notif">Ativar</button><button class="btn sm ghost" data-act="notiflater">Agora não</button></div></div>`;
}

/* ---------- Open Food Facts ---------- */
const OFF_FIELDS = 'code,product_name,product_name_pt,brands,quantity,nutriments,serving_quantity';
function offMap(p) {
  if (!p) return null;
  const n = p.nutriments || {};
  const name = String(p.product_name_pt || p.product_name || '').trim();
  const brand = String(p.brands || '').split(',')[0].trim();
  const sq = +p.serving_quantity || null;
  const v100 = (k) => { const a = n[k + '_100g']; if (a != null && a !== '') return +a; const s = n[k + '_serving']; return sq && s != null && s !== '' ? +s * 100 / sq : null; };
  let kcal = v100('energy-kcal');
  if (kcal == null) { const kj = v100('energy-kj') ?? v100('energy'); if (kj != null) kcal = kj / 4.184; }
  const per = { kcal, p: v100('proteins'), c: v100('carbohydrates'), f: v100('fat') };
  const complete = ['kcal', 'p', 'c', 'f'].every((k) => per[k] != null && isFinite(per[k]));
  const r1 = (x) => Math.round(x * 10) / 10;
  return { key: 'o' + p.code, name: (name || 'Produto ' + p.code) + (brand ? ' · ' + brand : ''), rawName: name, brand, qty: p.quantity || '',
    per: complete ? { kcal: Math.round(per.kcal), p: r1(per.p), c: r1(per.c), f: r1(per.f) } : per, complete, src: 'Open Food Facts', serving: sq, barcode: p.code };
}
const offCache = new Map();
async function offProduct(code) {
  if (offCache.has(code)) return offCache.get(code);
  const p = await offProductFetch(code);
  offCache.set(code, p); return p;
}
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; }
async function offProductFetch(code) {
  const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + OFF_FIELDS);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('off ' + r.status);
  const j = await r.json();
  return j.status === 1 && j.product ? offMap({ ...j.product, code }) : null;
}
async function offSearch(q) {
  const r = await fetch('https://search.openfoodfacts.org/search?page_size=24&langs=pt&fields=code&q=' + encodeURIComponent(q.replace(/[":]/g, ' ') + ' states_tags:"en:nutrition-facts-completed"'));
  if (!r.ok) throw new Error('search ' + r.status);
  const j = await r.json();
  const br = (c) => (/^(789|790)/.test(c) ? 0 : 1);
  const codes = [...new Set((j.hits || []).map((h) => String(h.code || '')).filter((c) => /^\d{8,14}$/.test(c)))].sort((x, y) => br(x) - br(y)).slice(0, 8);
  const res = await pool(codes, 2, (c) => offProduct(c).catch(() => null));
  return res.filter((x) => x && x.complete && x.rawName);
}

/* ---------- leitura de rótulo (OCR) ---------- */
const TESS_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const TESS_SRI = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';
function loadScript(src, integrity) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; } s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
function parseLabel(text) {
  const clean = String(text).replace(/\r/g, '').replace(/\(\s*[a-z0-9]{0,5}\s*\)?/gi, ' ').replace(/[|\[\]{}“”"'‘’]/g, ' ');
  const lines = clean.split('\n').map((l) => norm(l).replace(/(?<=\d)o+/g, (m) => '0'.repeat(m.length)).replace(/o(?=[.,]\d)/g, '0')).filter(Boolean);
  const all = lines.join(' ');
  let portion = null;
  const mp = all.match(/porcao[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s?(g|ml|q|9)\b/);
  if (mp) portion = parseFloat(mp[1].replace(',', '.'));
  const has100txt = /(^|\s)100\s?(g|ml|9|q)\b|(^|\s)1009(\s|$)/.test(all);
  const numsOf = (l) => { const out = []; const re = /(\d+(?:[.,]\d+)?)\s*(%|mg|kj|g|kcal)?/g; let m; while ((m = re.exec(l))) { if (m[2] === '%' || m[2] === 'mg' || m[2] === 'kj') continue; out.push(parseFloat(m[1].replace(',', '.'))); } return out; };
  const KW = { kcal: /energ|kcal/, c: /carbo|cabo/, p: /prote/, f: /gord|lipid/ };
  const rows = {
    kcal: lines.find((l) => KW.kcal.test(l) && !/dieta|2\.?000/.test(l)),
    c: lines.find((l) => KW.c.test(l)),
    p: lines.find((l) => KW.p.test(l)),
    f: lines.find((l) => KW.f.test(l) && !/satur|trans|mono|poli/.test(l))
  };
  const f = portion ? portion / 100 : null, near = (x, y) => Math.abs(x - y) <= Math.max(0.6, y * 0.2);
  const ns = {}; let ratioHits = 0;
  for (const [k, l] of Object.entries(rows)) {
    if (!l) continue;
    const n = numsOf(l.slice(l.search(KW[k])).replace(/^[^0-9]*/, ''));
    if (n.length) { ns[k] = n; if (f && n.length >= 2 && near(n[1], n[0] * f)) ratioHits++; }
  }
  const has100 = has100txt || ratioHits >= 2;
  const per = {}, conf = {};
  for (const [k, n] of Object.entries(ns)) {
    let v = n[0], c = 1;
    if (has100 && f && n.length >= 2) {
      const [a, b] = n;
      if (near(b, a * f)) c = 3;
      else if (near(a, b * f)) { v = b; c = 2; }
      else if (near(b, a / 10 * f)) { v = a / 10; c = 2; }
      else if (b > 0) { v = Math.round(b / f * 10) / 10; c = 1; }
      else c = 0;
    } else if (!has100 && f) { v = Math.round(n[0] / f * 10) / 10; c = 1; }
    if ((k === 'kcal' && v > 900) || (k !== 'kcal' && v > 100)) continue;
    per[k] = v; conf[k] = c;
  }
  return { portion, per: { kcal: per.kcal ?? null, p: per.p ?? null, c: per.c ?? null, f: per.f ?? null }, conf, basis: has100 ? '100 g' : portion ? 'porção' : '?' };
}
function mergeLabel(a, b) {
  const per = { ...a.per }, conf = { ...(a.conf || {}) };
  for (const k in b.per) if (b.per[k] != null && (per[k] == null || (b.conf?.[k] ?? 0) > (conf[k] ?? 0))) { per[k] = b.per[k]; conf[k] = b.conf?.[k] ?? 0; }
  return { portion: a.portion ?? b.portion, per, conf, basis: a.basis !== '?' ? a.basis : b.basis };
}
async function fileToCanvas(file, maxSide, minSide) {
  const bmp = await createImageBitmap(file);
  let s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  if (minSide && Math.max(bmp.width, bmp.height) * s < minSide) s = Math.min(2.5, minSide / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
  cv.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, cv.width, cv.height);
  return cv;
}
function enhance(cv) {
  const W = cv.width, H = cv.height, N = W * H, ctx = cv.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, W, H), d = img.data, g = new Float32Array(N), hist = new Uint32Array(256);
  for (let i = 0, j = 0; j < N; i += 4, j++) { const v = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0; g[j] = v; hist[v]++; }
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > N * 0.01) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > N * 0.01) { hi = i; break; } }
  const kk = 255 / Math.max(1, hi - lo);
  for (let j = 0; j < N; j++) g[j] = Math.max(0, Math.min(255, Math.round((g[j] - lo) * kk)));
  // média local (imagem integral) para separar tinta do fundo
  const IW = W + 1, ii = new Uint32Array(IW * (H + 1)), r = Math.max(15, (W / 40) | 0);
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += g[y * W + x]; ii[(y + 1) * IW + x + 1] = ii[y * IW + x + 1] + row; } }
  const mean = new Float32Array(N), ink = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), j = y * W + x;
      mean[j] = (ii[y1 * IW + x1] - ii[y0 * IW + x1] - ii[y1 * IW + x0] + ii[y0 * IW + x0]) / ((y1 - y0) * (x1 - x0));
      ink[j] = g[j] < mean[j] * 0.85 ? 1 : 0;
    }
  }
  // apaga as linhas da tabela (traços longos horizontais e verticais)
  const mask = new Uint8Array(N), minH = (W * 0.06) | 0, minV = (H * 0.03) | 0;
  for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x <= W; x++) { if (x < W && ink[y * W + x]) run++; else { if (run >= minH) for (let t = x - run; t < x; t++) mask[y * W + t] = 1; run = 0; } } }
  for (let x = 0; x < W; x++) { let run = 0; for (let y = 0; y <= H; y++) { if (y < H && ink[y * W + x]) run++; else { if (run >= minV) for (let t = y - run; t < y; t++) mask[t * W + x] = 1; run = 0; } } }
  const m2 = new Uint8Array(N), R = 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) for (let t = Math.max(0, x - R); t <= Math.min(W - 1, x + R); t++) m2[y * W + t] = 1;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (m2[y * W + x]) for (let t = Math.max(0, y - R); t <= Math.min(H - 1, y + R); t++) mask[t * W + x] = 1;
  for (let i = 0, j = 0; j < N; i += 4, j++) { const v = mask[j] || g[j] > mean[j] * 0.92 ? 255 : g[j]; d[i] = d[i + 1] = d[i + 2] = v; }
  ctx.putImageData(img, 0, 0); return cv;
}
let ocrWorker = null;
async function getOcr() {
  if (!window.Tesseract) await loadScript(TESS_URL, TESS_SRI);
  if (!ocrWorker) ocrWorker = await Tesseract.createWorker('por', 1, { logger: (m) => { if (m.status === 'recognizing text' && S.reg.label && S.reg.label.status === 'reading') { S.reg.label.progress = m.progress; render(); } } });
  return ocrWorker;
}
async function readLabel(file) {
  S.reg.camKilled = false;
  const L = S.reg.label; L.status = 'reading'; L.progress = 0; render();
  try {
    const orig = await fileToCanvas(file, 2400, 1800);
    L.via = 'OCR';
    const cv = enhance(orig);
    const w = await getOcr();
    let best = null; const texts = [];
    for (const psm of ['4', '6', '11']) {
      await w.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1' });
      const res = await w.recognize(cv);
      texts.push(res.data.text);
      const r = parseLabel(res.data.text);
      best = best ? mergeLabel(best, r) : r;
      if (['kcal', 'p', 'c', 'f'].every((k) => best.per[k] != null && (best.conf[k] ?? 0) >= 2) && best.portion) break;
    }
    if (best.portion) L.portion = best.portion;
    L.basis = best.basis; L.raw = texts.join('\n----\n');
    for (const k of ['kcal', 'p', 'c', 'f']) if (best.per[k] != null && isFinite(best.per[k])) L.per[k] = best.per[k];
    L.kcalCalc = false;
    if (best.per.kcal == null && ['p', 'c', 'f'].every((k) => best.per[k] != null)) { L.per.kcal = Math.round(best.per.c * 4 + best.per.p * 4 + best.per.f * 9); L.kcalCalc = true; }
    L.got = ['kcal', 'p', 'c', 'f'].filter((k) => L.per[k] !== '' && L.per[k] != null).length;
    L.status = 'read';
  } catch (e) { console.error(e); L.status = 'idle'; toast('Não consegui ler a foto. Preencha os valores à mão.'); }
  render();
}

/* ---------- câmera / código de barras ---------- */
const ZX_URL = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
const ZX_SRI = 'sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB';
function eanOk(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const d = c.split('').map(Number), chk = d.pop(); let s = 0;
  d.reverse().forEach((x, i) => { s += x * (i % 2 === 0 ? 3 : 1); });
  return (10 - (s % 10)) % 10 === chk;
}
let zx = null, nativeDet = null, nativeOk = 'BarcodeDetector' in window;
async function getZx() {
  if (zx) return zx;
  if (!window.ZXing) await loadScript(ZX_URL, ZX_SRI);
  const Z = window.ZXing, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const rd = new Z.MultiFormatReader(); rd.setHints(hints);
  zx = { Z, rd }; return zx;
}
async function detectCode(cv) {
  if (nativeOk) {
    try {
      nativeDet = nativeDet || new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const r = await nativeDet.detect(cv); const c = r.map((x) => x.rawValue).find(eanOk); if (c) return c;
    } catch (e) { nativeOk = false; }
  }
  try {
    const { Z, rd } = await getZx();
    const bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)));
    const c = rd.decodeWithState(bmp).getText(); if (eanOk(c)) return c;
  } catch (e) {}
  return null;
}
let camStream = null, camTimer = null;
async function getRearStream(hi, devId) {
  const base = { width: { ideal: hi ? 3840 : 1920 }, height: { ideal: hi ? 2160 : 1080 } };
  let st;
  if (devId) {
    st = await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: devId } } });
    const t = st.getVideoTracks()[0];
    try { const caps = t.getCapabilities ? t.getCapabilities() : {}; if (caps.focusMode && caps.focusMode.includes('continuous')) await t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}
    return st;
  }
  try { st = await navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: { exact: 'environment' } } }); }
  catch (e) { st = await navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: 'environment' } }); }
  let t = st.getVideoTracks()[0], set = t.getSettings ? t.getSettings() : {};
  if (set.facingMode === 'user' || /front|frontal|user|selfie/i.test(t.label)) {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const back = devs.find((d) => /back|rear|tras|environment/i.test(d.label)) || devs[devs.length - 1];
    if (back && back.deviceId && back.deviceId !== set.deviceId) { st.getTracks().forEach((x) => x.stop()); st = await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: back.deviceId } } }); t = st.getVideoTracks()[0]; }
  }
  try { const caps = t.getCapabilities ? t.getCapabilities() : {}; if (caps.focusMode && caps.focusMode.includes('continuous')) await t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}
  return st;
}
// lentes traseiras na ordem do celular; sem permissão ainda, os ids vêm vazios
async function backLenses() { try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId && !/front|frontal|user|selfie/i.test(d.label)).map((d) => d.deviceId); } catch (e) { return []; } }
function lensPref(list) { let s = null; try { s = localStorage.getItem('prato_lens'); } catch (e) {} return s && list.includes(s) ? s : list.length > 1 ? list[1] : null; }
async function openCam(kind, devId) {
  stopCam(true);
  if (!devId) devId = lensPref(await backLenses());
  else { try { localStorage.setItem('prato_lens', devId); } catch (e) {} }
  try { camStream = await getRearStream(true, devId); }
  catch (e) { if (devId) { try { camStream = await getRearStream(true); } catch (e2) {} } }
  if (!camStream) { S.reg.cam = null; render(); toast('Não consegui abrir a câmera. Libere a câmera para o site nas configurações do Chrome.'); return; }
  await setupLabelCam(); // zoom, troca de lente e foco manual também no código de barras
  // primeira vez (antes da permissão não dá para saber as lentes): reabre já na lente preferida
  const o = S.reg.camOpt, want = o && lensPref(o.lenses);
  if (!devId && want && want !== o.cur) return openCam(kind, want);
  S.reg.cam = kind; render();
  if (kind === 'scan' && !nativeOk) getZx().catch(() => {});
  const v = document.getElementById('cam'); v.srcObject = camStream; await v.play().catch(() => {});
  if (kind !== 'scan') return;
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
  // Uma leitura de quadro borrado pode passar no dígito verificador por acaso (1 em 10).
  // Só aceitamos o código quando o mesmo número aparece em duas leituras.
  let busy = false, n = 0, last = null, hinted = false; const t0 = Date.now();
  camTimer = setInterval(async () => {
    if (busy || !v.videoWidth) return; busy = true; n++;
    const W = v.videoWidth, H = v.videoHeight;
    // alterna: retângulo-guia em resolução cheia (mais nítido) e quadro inteiro reduzido
    const cr = n % 2 ? [W * 0.15, H * 0.3, W * 0.7, H * 0.4] : [0, 0, W, H];
    const sc = Math.min(1, 1280 / cr[2]); cv.width = Math.round(cr[2] * sc); cv.height = Math.round(cr[3] * sc);
    ctx.drawImage(v, cr[0], cr[1], cr[2], cr[3], 0, 0, cv.width, cv.height);
    const code = await detectCode(cv);
    busy = false;
    if (!camStream) return;
    if (code && code === last) { if (navigator.vibrate) navigator.vibrate(80); stopCam(); lookupCode(code); return; }
    if (code) last = code;
    if (!hinted && Date.now() - t0 > 7000) { hinted = true; toast('Afaste o celular e use o zoom, ou toque em Tirar foto.'); }
  }, 200);
}
// Foto da tabela sem sair do app: o Android não fecha o Prato porque a câmera é a do próprio app.
// takePhoto() tira uma foto de verdade (resolução cheia, com foco automático), bem mais nítida que um quadro do vídeo.
function camTrack() { return camStream && camStream.getVideoTracks()[0]; }
async function camFocusAt(x, y) {
  const t = camTrack(); if (!t || !t.getCapabilities) return false;
  const caps = t.getCapabilities(), adv = {};
  if (caps.focusMode && caps.focusMode.includes('single-shot')) adv.focusMode = 'single-shot';
  if ('pointsOfInterest' in (t.getSettings() || {}) || caps.pointsOfInterest !== undefined) adv.pointsOfInterest = [{ x, y }];
  if (!Object.keys(adv).length) return false;
  try { await t.applyConstraints({ advanced: [adv] }); return true; } catch (e) { return false; }
}
// A câmera principal do celular não foca muito perto. Por isso: zoom (segura mais longe, onde o foco funciona),
// troca de lente (alguns celulares expõem a teleobjetiva/macro) e foco manual quando o celular permite.
async function setupLabelCam() {
  const t = camTrack(); const caps = t && t.getCapabilities ? t.getCapabilities() : {};
  const o = { zooms: [], zoom: 1, focus: null, lenses: [], cur: (t.getSettings() || {}).deviceId };
  if (caps.zoom && caps.zoom.max >= 1.5) {
    o.zooms = [1, 2, 3, 4].filter((z) => z >= (caps.zoom.min || 1) && z <= caps.zoom.max);
    const z0 = o.zooms.includes(2) ? 2 : 1;
    try { await t.applyConstraints({ advanced: [{ zoom: z0 }] }); o.zoom = z0; } catch (e) {}
  }
  if (caps.focusDistance && caps.focusDistance.max > caps.focusDistance.min && caps.focusMode && caps.focusMode.includes('manual')) o.focus = { min: caps.focusDistance.min, max: caps.focusDistance.max, step: caps.focusDistance.step || 0.01, val: null };
  try { o.lenses = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId && !/front|frontal|user|selfie/i.test(d.label)).map((d) => d.deviceId); } catch (e) {}
  S.reg.camOpt = o;
}
// nitidez = variância do laplaciano no centro da imagem (quanto maior, mais nítido)
function sharpness(src, w, h) {
  const W = 400, H = Math.round(W * 0.6), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, w * 0.2, h * 0.25, w * 0.6, h * 0.5, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let k = 1; k < W - 1; k++) { const i = y * W + k, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W]; s += l; s2 += l * l; n++; }
  return s2 / n - (s / n) ** 2;
}
async function snapLabel() {
  const blob = await captureSharp(); if (blob === undefined) return;
  stopCam();
  if (blob) readLabel(blob); else { render(); toast('Não consegui tirar a foto. Tente de novo ou use a galeria.'); }
}
// código de barras por foto: mesma captura nítida da tabela; lê primeiro o retângulo-guia em resolução cheia
async function snapCode() {
  const blob = await captureSharp(); if (blob === undefined) return;
  if (!camStream) return; // o leitor contínuo já achou o código enquanto a foto era tirada
  stopCam();
  if (!blob) { render(); toast('Não consegui tirar a foto. Tente de novo.'); return; }
  try {
    const bmp = await createImageBitmap(blob), W = bmp.width, H = bmp.height;
    for (const cr of [[0.15, 0.3, 0.7, 0.4], [0.05, 0.2, 0.9, 0.6]]) {
      const cw = W * cr[2], ch = H * cr[3], sc = Math.min(1, 1600 / cw), cv = document.createElement('canvas');
      cv.width = Math.round(cw * sc); cv.height = Math.round(ch * sc);
      cv.getContext('2d', { willReadFrequently: true }).drawImage(bmp, W * cr[0], H * cr[1], cw, ch, 0, 0, cv.width, cv.height);
      const code = await detectCode(cv);
      if (code) { if (bmp.close) bmp.close(); if (navigator.vibrate) navigator.vibrate(80); lookupCode(code); return; }
    }
    if (bmp.close) bmp.close();
  } catch (e) {}
  scanPhoto(blob);
}
// undefined = já estava capturando; null = falhou
async function captureSharp() {
  const v = document.getElementById('cam'), t = camTrack();
  if (!t || !v || S.reg.snapping) return undefined;
  S.reg.snapping = true; render();
  let blob = null, best = null, bestS = -1;
  const o = S.reg.camOpt || {};
  try {
    if (!(o.focus && o.focus.val != null) && await camFocusAt(0.5, 0.5)) await new Promise((r) => setTimeout(r, 700));
    // rajada de quadros do vídeo: fica com o mais nítido
    let a = document.createElement('canvas');
    for (let i = 0; i < 8 && v.videoWidth; i++) {
      a.width = v.videoWidth; a.height = v.videoHeight; a.getContext('2d').drawImage(v, 0, 0);
      const sc = sharpness(a, a.width, a.height);
      if (sc > bestS) { const tmp = best; best = a; bestS = sc; a = tmp || document.createElement('canvas'); }
      await new Promise((r) => setTimeout(r, 120));
    }
    if ('ImageCapture' in window) {
      const ic = new ImageCapture(t); let opts = {};
      try { const pc = await ic.getPhotoCapabilities(); if (pc.imageWidth && pc.imageWidth.max) { const w = Math.min(pc.imageWidth.max, 4032); opts = { imageWidth: w, imageHeight: Math.round(pc.imageHeight.max * w / pc.imageWidth.max) }; } } catch (e) {}
      const tp = (o) => Promise.race([ic.takePhoto(o), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 6000))]);
      try { blob = await tp(opts); } catch (e) { try { blob = await tp(); } catch (e2) { blob = null; } }
    }
  } catch (e) { blob = null; }
  // compara a foto com o melhor quadro do vídeo e usa a mais nítida
  if (blob && best) { try { const bm = await createImageBitmap(blob); const ps = sharpness(bm, bm.width, bm.height); if (bm.close) bm.close(); if (ps >= bestS * 0.8) best = null; } catch (e) { best = null; } }
  if (best) { const b2 = await new Promise((r) => best.toBlob(r, 'image/jpeg', 0.95)); if (b2) blob = b2; }
  S.reg.snapping = false;
  return blob || null;
}
function stopCam(keep) { clearInterval(camTimer); camTimer = null; if (camStream) camStream.getTracks().forEach((t) => t.stop()); camStream = null; if (S.reg.cam && !keep) { S.reg.cam = null; render(); } }
async function scanPhoto(file) {
  toast('Lendo o código…');
  try {
    const bmp = await createImageBitmap(file);
    for (const maxSide of [1600, 1000, 2400]) {
      for (const rot of [0, 90]) {
        const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
        const cv = document.createElement('canvas'); cv.width = rot ? h : w; cv.height = rot ? w : h;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        if (rot) { ctx.translate(cv.width / 2, cv.height / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(bmp, -w / 2, -h / 2, w, h); } else ctx.drawImage(bmp, 0, 0, w, h);
        const code = await detectCode(cv);
        if (code) { lookupCode(code); return; }
      }
    }
  } catch (e) { console.error(e); }
  toast('Não achei o código na foto. Chegue mais perto, deixe o código reto e bem iluminado, ou digite os números.');
}
async function lookupCode(code) {
  code = String(code).replace(/\D/g, ''); if (!code) return;
  S.reg.manualCode = code; toast('Procurando ' + code + '…');
  const vars = [code]; if (code.length === 12) vars.push('0' + code); if (code.length === 13 && code[0] === '0') vars.push(code.slice(1));
  const local = S.shared.find((f) => vars.includes(f.barcode));
  if (local) { addDraft(local, local.serving || 100); toast('Encontrado na base da família.'); return; }
  let p = null;
  try { for (const c of vars) { p = await offProduct(c); if (p) break; } } catch (e) { toast('O Open Food Facts não respondeu. Tente de novo em instantes ou fotografe a tabela.'); return; }
  if (p && p.complete) { addDraft(p, p.serving || 100); toast('Encontrado no Open Food Facts. Confira as gramas.'); return; }
  const per = p ? p.per : {}, val = (x, r) => (x != null && isFinite(x) ? (r ? Math.round(x) : Math.round(x * 10) / 10) : '');
  S.reg.mode = 'rotulo';
  S.reg.label = { barcode: code, name: p?.rawName || '', brand: p?.brand || '', portion: p?.serving || '', per: { kcal: val(per.kcal, true), p: val(per.p), c: val(per.c), f: val(per.f) }, status: 'idle', eat: '' };
  toast(p ? 'Achei o produto, mas a tabela está incompleta. Fotografe a tabela nutricional.' : 'Esse código não está nas bases públicas. Fotografe a tabela nutricional; ele fica salvo para a família.');
  render();
}
/* ---------- receitas ----------
   Soma os ingredientes (pesados crus), divide pelo peso da receita pronta e vira um alimento "por 100 g".
   A receita completa fica com quem criou (para editar); o alimento resultante vai para a base da família. */
const RECDEL = 'Receita apagada';
const r1 = (x) => Math.round(x * 10) / 10;
function recTotals(R) {
  const tot = sumE(R.items);
  const raw = R.items.filter((x) => !x.uo).reduce((a, x) => a + (+x.grams || 0), 0);
  const total = +R.total || 0;
  const per = total > 0 ? { kcal: Math.round(tot.kcal * 100 / total), p: r1(tot.p * 100 / total), c: r1(tot.c * 100 / total), f: r1(tot.f * 100 / total) } : null;
  return { tot, raw, total, per };
}
function newRec(r) {
  S.rec = r ? { id: r.id, name: r.name, items: r.items.map((x) => ({ ...x, id: rid() })), total: r.total || '', portion: r.portion || '', nport: '', q: '', results: [], off: [], offLoading: false, text: '', confirmDel: false }
    : { id: null, name: '', items: [], total: '', portion: '', nport: '', q: '', results: [], off: [], offLoading: false, text: '', confirmDel: false };
  go('receita');
}
function recAdd(f, grams) {
  S.rec.items.push({ id: rid(), name: f.name, per: { kcal: +f.per.kcal || 0, p: +f.per.p || 0, c: +f.per.c || 0, f: +f.per.f || 0 }, src: f.src || 'TACO', grams: Math.round(grams), ...(f.uo ? { uo: true } : {}) });
  S.rec.q = ''; S.rec.results = []; S.rec.off = []; S.rec.offLoading = false; clearTimeout(qTimer);
  render();
  setTimeout(() => { const els = $app.querySelectorAll('[data-rg]'); const el = els[els.length - 1]; if (el) { el.focus(); el.select(); } }, 60);
}
async function recSave() {
  const R = S.rec, name = (R.name || '').trim(), { per, total } = recTotals(R);
  if (!name) { toast('Dê um nome para a receita.'); return; }
  if (!R.items.length) { toast('Adicione pelo menos um ingrediente.'); return; }
  if (!per) { toast('Informe o peso da receita pronta.'); return; }
  if (per.kcal > 1000 || per.p > 100 || per.c > 100 || per.f > 100) { toast('Os valores por 100 g ficaram impossíveis. Confira o peso final e as gramas dos ingredientes.'); return; }
  const id = R.id || rid(), portion = +R.portion > 0 ? Math.round(+R.portion) : null;
  const rec = { name, items: R.items.map(({ id: _, ...x }) => ({ ...x, grams: +x.grams || 0 })), total: Math.round(total), portion, at: Timestamp.now() };
  const food = { name, brand: '', barcode: '', per, serving: portion, src: 'Receita', by: S.user.uid, at: Timestamp.now() };
  try { await Promise.all([setDoc(uref('receitas', id), rec), setDoc(doc(fb.db, 'foods', 'r' + id), food)]); }
  catch (e) { console.error(e); toast('Não consegui salvar. Verifique a internet e tente de novo.'); return; }
  S.recipes = [...S.recipes.filter((x) => x.id !== id), { id, ...rec }];
  const f = { key: 'fr' + id, id: 'r' + id, name, per, src: 'Receita', barcode: '', serving: portion, n: norm(name) };
  S.shared = [...S.shared.filter((x) => x.id !== 'r' + id), f];
  S.rec = null; go('registrar');
  addDraft(f, portion || 200, !portion);
  toast('Receita salva. Ajuste quanto você vai comer e confirme.');
}
async function recDelete() {
  const R = S.rec; if (!R || !R.id) return;
  const sf = S.shared.find((x) => x.id === 'r' + R.id);
  try {
    await deleteDoc(uref('receitas', R.id));
    // a base da família não permite apagar; marcamos o alimento como receita apagada e ele some da busca
    if (sf) await setDoc(doc(fb.db, 'foods', 'r' + R.id), { name: sf.name, brand: '', barcode: '', per: sf.per, serving: sf.serving || null, src: RECDEL, by: S.user.uid, at: Timestamp.now() });
  } catch (e) { console.error(e); toast('Não consegui apagar agora.'); return; }
  S.recipes = S.recipes.filter((x) => x.id !== R.id); S.shared = S.shared.filter((x) => x.id !== 'r' + R.id);
  S.rec = null; go('registrar'); toast('Receita apagada.');
}
function addDraft(food, grams, est = false) {
  S.reg.draft.push({ id: rid(), raw: food.name, alts: [food], food, grams: Math.round(grams), est, on: true });
  render();
}

/* ---------- voz ---------- */
let rec = null;
function toggleVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Reconhecimento de voz indisponível. Use o Chrome no Android.'); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let text = '', done = false;
  rec.onresult = (ev) => { text = Array.from(ev.results).map((r) => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); S.reg.transcript = text; render(); };
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Erro no microfone: ' + e.error); };
  rec.onend = () => { rec = null; if (!done && text) { done = true; const items = parseFoods(text); if (!items.length) toast('Não entendi nenhum alimento. Tente de novo.'); S.reg.draft.push(...items); } render(); };
  S.reg.transcript = ''; rec.start(); render();
}

/* ---------- renderização ---------- */
function ring(pct, color) {
  const C = 314, v = Math.max(0, Math.min(1, pct)) * C;
  return `<svg width="92" height="92" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#E7E9E5" stroke-width="12"/><circle cx="60" cy="60" r="50" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${v} ${C}" transform="rotate(-90 60 60)" data-am="ring" data-av="${v}"/><text x="60" y="67" text-anchor="middle" font-family="Inter" font-size="21" font-weight="700" fill="#14161A" data-an="ringpct" data-anv="${Math.round(pct * 100)}" data-asuf="%">${Math.round(pct * 100)}%</text></svg>`;
}
function macroBars(tot, T) {
  const m = [['Proteína', tot.p, T.prot, 'var(--p)'], ['Carbo', tot.c, T.carb, 'var(--c)'], ['Gordura', tot.f, T.fat, 'var(--f)']];
  return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">${m.map(([l, v, g, c], i) => `<div class="col g8"><span class="sm mut b">${l}</span><div class="bar"><div data-am="mb${i}" data-av="${Math.min(100, g ? v / g * 100 : 0)}" style="width:${Math.min(100, g ? v / g * 100 : 0)}%;background:${c}"></div></div><span style="font-size:16px;font-weight:700">${nf(v)}<span class="sm mut" style="font-weight:500"> / ${nf(g)} g</span></span></div>`).join('')}</div>`;
}
function nav() {
  const b = (v, ic, l) => `<button data-act="go" data-v="${v}" class="${S.view === v ? 'on' : ''}">${ic}${l}</button>`;
  return `<nav class="tab">${b('hoje', I.home, 'Hoje')}${b('progresso', I.chart, 'Progresso')}<button class="plus" data-act="reg" aria-label="Registrar comida">${I.plus}</button>${b('historico', I.cal, 'Histórico')}${b('perfil', I.user, 'Perfil')}</nav>`;
}
function dayStatus(d) {
  const T = targets(); const e = confirmed(d);
  if (isFuture(d)) return dayEntries(d).length ? 'plan' : 'fut';
  if (!e.length) return 'none';
  if (d === today()) return 'today';
  const k = sumE(e).kcal; return k > T.kcal * 1.1 ? 'over' : k < T.kcal * 0.85 ? 'under' : 'ok';
}
function vHoje() {
  const T = targets(), d = S.date, fut = isFuture(d), isT = d === today();
  const all = dayEntries(d);
  const tot = sumE(fut ? all : all.filter((e) => !e.planned));
  const ws = weekStart(d);
  const title = isT ? 'Hoje' : d === addDays(today(), 1) ? 'Amanhã' : d === addDays(today(), -1) ? 'Ontem' : WDL[pd(d).getDay()][0].toUpperCase() + WDL[pd(d).getDay()].slice(1);
  const days = [...Array(7)].map((_, i) => {
    const k = addDays(ws, i), st = dayStatus(k);
    const col = { ok: 'var(--g)', over: 'var(--c)', under: 'var(--c)', today: '#7FD6A3', plan: 'var(--bt)', fut: 'var(--bt)', none: '#CDD1CB' }[st];
    const mark = st === 'fut' || st === 'plan' ? '+' : '•';
    return `<button class="day ${k === d ? 'sel' : ''} ${k > today() ? 'fut' : ''}" data-act="date" data-d="${k}" aria-label="${dLabel(k)}"><span class="w">${WD[pd(k).getDay()]}</span><span class="n">${pd(k).getDate()}</span><span class="m" style="color:${k === d ? '#fff' : col}">${mark}</span></button>`;
  }).join('');
  const rem = T.kcal - tot.kcal;
  const alerts = homeAlerts(d, tot, T);
  const meals = MEALS.map(([k, l]) => {
    const list = all.filter((e) => e.meal === k); const s = sumE(list.filter((e) => fut || !e.planned));
    return `<div class="card col g10"><div class="row between"><div class="col g4"><span style="font-size:16px;font-weight:700">${l}</span><span class="sm mut">${nf(s.kcal)} kcal · ${nf(s.p)} P · ${nf(s.c)} C · ${nf(s.f)} G</span></div><button class="icon" style="background:var(--ink);color:#fff" data-act="regmeal" data-m="${k}" aria-label="Adicionar em ${l}">${I.plus}</button></div>
    ${list.map((e) => { const t = eTot(e); return `<div class="swr">${swBtn('e', e.id, e.name)}<div class="item ${e.planned ? 'plan' : ''}" data-ak="${e.id}"><button data-act="edit" data-id="${e.id}" class="grow col g4" style="border:0;background:transparent;text-align:left;padding:0"><span style="font-size:14px;font-weight:600">${esc(e.name)}</span>${foraEst(e) ? `<span class="row g6" style="flex-wrap:wrap;align-items:center"><span class="badge" style="background:#FFF4E0;color:#8A5300">Estimado ±${Math.round(e.est.u * 100)}%</span><span class="xs mut">${nf(e.est.k[0] * e.grams / 100)}–${nf(e.est.k[1] * e.grams / 100)} kcal · P ${nf(eTot(e).p)} g${e.planned ? ' · planejado' : ''}</span></span>` : `<span class="xs mut">${qty(e)} · ${esc(e.src)}${e.planned ? ' · planejado' : ''}</span>`}</button>${e.planned && !fut ? `<button class="btn sm pri" data-act="ate" data-id="${e.id}">Comi</button>` : ''}<span class="b" style="font-size:14px">${nf(t.kcal)}</span></div></div>`; }).join('')}
    ${!list.length ? `<div class="sm mut" style="padding:10px;border:1.5px dashed #CDD1CB;border-radius:12px;text-align:center">${fut ? 'Nada planejado ainda' : 'Nada registrado ainda'}</div>` : ''}</div>`;
  }).join('');
  return `<div class="pad col g16">
    <div class="row between"><div class="col g4"><span class="sm mut" style="font-weight:500">${dLabel(d)}</span><span class="h1">${title}</span></div><button class="icon" style="background:var(--gd);color:#fff;font-weight:700" data-act="go" data-v="perfil" aria-label="Perfil">${esc((S.profile.name || S.user.displayName || '?')[0].toUpperCase())}</button></div>
    <div class="days"><button class="arrow" data-act="week" data-n="-7" aria-label="Semana anterior">‹</button>${days}<button class="arrow" data-act="week" data-n="7" aria-label="Próxima semana">›</button></div>
    ${!isT ? `<button class="btn ghost" data-act="date" data-d="${today()}" style="align-self:flex-start;padding:0;min-height:30px">Voltar para hoje</button>` : ''}
    <div class="card col g16" style="border-radius:24px;padding:22px">
      <div class="row between"><div class="col g4"><span class="sm mut b">${fut ? 'Planejado' : isT ? 'Meta de hoje' : 'Meta do dia'} · ${goalLabel()}</span>
      <div class="row g6" style="align-items:baseline"><span style="font-size:38px;font-weight:800;letter-spacing:-1px;font-variant-numeric:tabular-nums" data-an="kcal" data-anv="${Math.round(tot.kcal)}">${nf(tot.kcal)}</span><span class="mut b">/ ${nf(T.kcal)} kcal</span></div>
      <span class="b sm" style="color:${rem >= 0 ? 'var(--gd)' : 'var(--rt)'}">${rem >= 0 ? (fut ? 'Faltam ' : 'Restam ') + nf(rem) + ' kcal' : 'Passou ' + nf(-rem) + ' kcal'}</span></div>
      ${ring(tot.kcal / T.kcal, rem >= 0 ? 'var(--g)' : '#C0392B')}</div>
      ${(() => { const ed = estDay(fut ? all : all.filter((e) => !e.planned)); return ed ? `<div class="row g10" style="background:#FFF4E0;border-radius:12px;padding:10px 12px;flex-wrap:wrap"><span class="sm" style="font-weight:800;color:#8A5300">${nf(ed.pct * 100)}% estimado</span><span class="sm" style="color:#6B4100">Faixa do dia: ${nf(ed.lo)}–${nf(ed.hi)} kcal</span></div>` : ''; })()}
      ${macroBars(tot, T)}</div>
    ${fut ? `<div class="alert a-b"><b>Modo planejamento</b>Toque no + de cada refeição para adicionar. No dia, cada item ganha o botão “Comi”.</div>` : ''}
    ${alerts}
    <div class="row between" style="margin-top:6px"><span class="h2">Refeições</span><span class="sm mut b">${all.length} ${all.length === 1 ? 'item' : 'itens'}</span></div>
    ${meals}</div>`;
}
function goalLabel() { const p = S.profile; return p.goal === 'perder' ? 'Perda de peso' : p.goal === 'ganhar' ? 'Ganho de massa' : 'Manutenção'; }
function homeAlerts(d, tot, T) {
  const out = [];
  if (isFuture(d)) {
    if (tot.p < T.prot * 0.9 && dayEntries(d).length) out.push(['a-w', 'Plano com pouca proteína', 'Faltam ' + nf(T.prot - tot.p) + ' g de proteína para a meta.']);
    return out.map(alertHtml).join('');
  }
  const h = new Date().getHours(), isT = d === today();
  if (tot.kcal > T.kcal * 1.1) out.push(['a-r', 'Acima da meta de calorias', 'Passou ' + nf(tot.kcal - T.kcal) + ' kcal (' + nf((tot.kcal / T.kcal - 1) * 100) + '%).']);
  const late = !isT || h >= 16;
  if (late && confirmed(d).length) {
    if (tot.p < T.prot * 0.9) out.push(['a-w', 'Faltam ' + nf(T.prot - tot.p) + ' g de proteína', isT ? 'Priorize proteína nas próximas refeições.' : 'O dia fechou abaixo da meta de proteína.']);
    if (tot.c < T.carb * 0.8) out.push(['a-w', 'Carboidrato abaixo do previsto', nf(tot.c) + ' de ' + nf(T.carb) + ' g.']);
    if (!isT && tot.kcal < T.kcal * 0.85) out.push(['a-w', 'Comeu menos do que a meta', nf(tot.kcal) + ' de ' + nf(T.kcal) + ' kcal. Comer muito abaixo atrapalha a recuperação e a massa muscular.']);
  }
  if (isT) {
    const w = weekStats(weekStart(today()));
    if (w.n >= 2 && w.avg.p < T.prot * 0.9) out.push(['a-w', 'Proteína abaixo nesta semana', 'Média de ' + nf(w.avg.p) + ' g contra ' + nf(T.prot) + ' g.']);
    if (S.weights[today()] == null) out.push(['a-b', 'Peso de hoje ainda não registrado', '<button class="btn sm" data-act="weight" style="margin-top:8px">Registrar peso</button>']);
  }
  return (isT ? sugHtml() + reminderNudge() : '') + out.map(alertHtml).join('');
}
const alertHtml = ([c, t, d]) => `<div class="alert ${c}"><b>${t}</b>${d}</div>`;
function sugHtml() {
  const s = pendingSuggestion(); if (!s) return '';
  const T = targets(), up = s.d > 0;
  const why = S.profile.goal === 'manter' ? (up ? 'Seu peso caiu na última semana.' : 'Seu peso subiu na última semana.') : s.t.status === 'devagar' ? 'O peso mudou menos do que o ritmo escolhido.' : 'O peso mudou mais rápido do que o ritmo escolhido.';
  return `<div class="alert a-b"><b>Sugestão: ${up ? 'aumentar' : 'diminuir'} ${Math.abs(s.d)} kcal por dia</b>${why} Meta: ${nf(T.kcal)} → ${nf(T.kcal + s.d)} kcal.<div class="row g8" style="margin-top:8px"><button class="btn sm pri" data-act="sugapply">Aplicar</button><button class="btn sm sec" data-act="sugdismiss">Agora não</button></div></div>`;
}

function weekStats(ws) {
  const days = [...Array(7)].map((_, i) => addDays(ws, i));
  const complete = days.filter((d) => d < today() && confirmed(d).length);
  const sums = complete.map((d) => sumE(confirmed(d)));
  const n = sums.length;
  const avg = n ? { kcal: sums.reduce((a, s) => a + s.kcal, 0) / n, p: sums.reduce((a, s) => a + s.p, 0) / n, c: sums.reduce((a, s) => a + s.c, 0) / n, f: sums.reduce((a, s) => a + s.f, 0) / n } : { kcal: 0, p: 0, c: 0, f: 0 };
  const total = days.filter((d) => d <= today()).reduce((a, d) => a + sumE(confirmed(d)).kcal, 0);
  return { days, n, avg, total, complete };
}
function vProgresso() {
  const T = targets(), ws = S.progWeek, st = weekStats(ws);
  const max = Math.max(T.kcal * 1.35, ...st.days.map((d) => sumE(confirmed(d)).kcal));
  const H = 130;
  const bars = st.days.map((d) => {
    const k = sumE(confirmed(d)).kcal; const c = !k ? '#E7E9E5' : d === today() ? '#B9E3C9' : k > T.kcal * 1.1 || k < T.kcal * 0.85 ? 'var(--c)' : 'var(--p)';
    return `<div class="c"><span class="v">${k ? nf(k) : '—'}</span><div class="k" data-am="pb${d}" data-av="${Math.max(4, k / max * H)}" data-ap="height" style="height:${Math.max(4, k / max * H)}px;background:${c}"></div><span class="xs mut b">${WD[pd(d).getDay()]}</span></div>`;
  }).join('');
  const diff = st.n ? (st.avg.kcal / T.kcal - 1) * 100 : 0;
  const mac = [['Proteína', st.avg.p, T.prot, 'var(--p)', 0.9, 1.25], ['Carboidrato', st.avg.c, T.carb, 'var(--c)', 0.8, 1.15], ['Gordura', st.avg.f, T.fat, 'var(--f)', 0.8, 1.2]];
  const alerts = [];
  if (st.n) {
    if (st.avg.kcal > T.kcal * 1.1) alerts.push(['a-r', 'Calorias acima da meta', 'Média de ' + nf(st.avg.kcal) + ' kcal, ' + nf(diff) + '% acima.']);
    else if (st.avg.kcal < T.kcal * 0.85) alerts.push(['a-w', 'Comendo menos do que deveria', 'Média de ' + nf(st.avg.kcal) + ' kcal, ' + nf(-diff) + '% abaixo da meta.']);
    if (st.avg.p < T.prot * 0.9) alerts.push(['a-r', 'Proteína abaixo', 'Média de ' + nf(st.avg.p) + ' g contra ' + nf(T.prot) + ' g por dia. Faltam ' + nf(T.prot - st.avg.p) + ' g/dia.']);
    if (st.avg.c < T.carb * 0.8) alerts.push(['a-w', 'Carboidrato abaixo', 'Média de ' + nf(st.avg.c) + ' g contra ' + nf(T.carb) + ' g.']);
    if (st.avg.c > T.carb * 1.15) alerts.push(['a-w', 'Carboidrato acima', '+' + nf(st.avg.c - T.carb) + ' g por dia.']);
    if (st.avg.f > T.fat * 1.2) alerts.push(['a-w', 'Gordura acima', '+' + nf(st.avg.f - T.fat) + ' g por dia.']);
    const over = st.complete.filter((d) => sumE(confirmed(d)).kcal > T.kcal * 1.1).length;
    if (over) alerts.push(['a-w', over + (over > 1 ? ' dias acima' : ' dia acima') + ' da meta', 'Mais de 10% acima das calorias.']);
    if (!alerts.length) alerts.push(['a-g', 'Semana dentro das metas', 'Calorias e macros dentro da faixa.']);
  }
  const goalY = 20 + T.kcal / max * H;
  return `<div class="pad col g14">
    <div class="row between"><div class="col g4"><span class="sm mut">Semana · ${dShort(ws)} a ${dShort(addDays(ws, 6))}</span><span class="h1">Progresso</span></div>
    <div class="row"><button class="icon" data-act="pweek" data-n="-7" aria-label="Semana anterior">‹</button><button class="icon" data-act="pweek" data-n="7" aria-label="Próxima semana">›</button></div></div>
    <div class="card col g16" style="border-radius:24px">
      <div class="row between" style="align-items:flex-start"><div class="col g4"><span class="sm mut b">Média diária (dias completos)</span><span style="font-size:30px;font-weight:800">${st.n ? nf(st.avg.kcal) : '—'} <span class="mut" style="font-size:15px;font-weight:600">/ ${nf(T.kcal)} kcal</span></span></div>
      ${st.n ? `<span class="badge" style="background:${Math.abs(diff) <= 10 ? 'var(--gl)' : 'var(--wb)'};color:${Math.abs(diff) <= 10 ? 'var(--gt)' : 'var(--wt)'};padding:6px 10px;border-radius:99px">${diff >= 0 ? '+' : '−'}${nf(Math.abs(diff))}%</span>` : ''}</div>
      <div class="bars">${bars}<div class="goalline" style="bottom:${goalY}px"></div><span class="xs b" style="position:absolute;right:0;bottom:${goalY + 3}px;background:#fff;padding:0 4px">meta ${nf(T.kcal)}</span></div>
      <div class="row between sm" style="padding-top:12px;border-top:1px solid var(--line)"><span class="mut">Semana até agora</span><span class="b">${nf(st.total)} / ${nf(T.kcal * 7)} kcal</span></div>
    </div>
    <div class="card col g16"><span class="h3">Macros · média diária</span>${mac.map(([l, v, g, c, lo, hi]) => { const s = !st.n ? ['', 'var(--mut)', 'Sem dias completos'] : v < g * lo ? ['', 'var(--rt)', 'Abaixo · faltam ' + nf(g - v) + ' g por dia'] : v > g * hi ? ['', '#8A5300', 'Acima · +' + nf(v - g) + ' g por dia'] : ['', 'var(--gd)', 'Dentro da meta']; return `<div class="col g8"><div class="row between"><span class="b sm">${l}</span><span class="b sm">${nf(v)} <span class="mut" style="font-weight:500">/ ${nf(g)} g</span></span></div><div class="bar" style="position:relative;overflow:visible"><div data-am="am${l}" data-av="${Math.min(100, v / g * 80)}" style="width:${Math.min(100, v / g * 80)}%;background:${c}"></div><div style="position:absolute;left:80%;top:-4px;width:2px;height:16px;background:var(--ink)"></div></div><span class="xs b" style="color:${s[1]}">${s[2]}</span></div>`; }).join('')}</div>
    ${alerts.length ? `<div class="col g8"><span class="h3" style="padding-top:4px">Avisos da semana</span>${alerts.map(alertHtml).join('')}</div>` : ''}
    ${weightCard()}
  </div>`;
}
function weightCard() {
  const p = S.profile, t = trend();
  const ks = Object.keys(S.weights).sort(); const lastK = ks[ks.length - 1];
  const from = addDays(today(), -27);
  const pts = ks.filter((k) => k >= from).map((k) => [k, S.weights[k]]);
  let chart = '<div class="sm mut" style="padding:20px 0;text-align:center">Registre o peso por alguns dias para ver a tendência.</div>';
  if (pts.length >= 2) {
    const vals = pts.map((x) => x[1]); const mn = Math.min(...vals) - 0.3, mx = Math.max(...vals) + 0.3;
    const X = (k) => 10 + (pd(k) - pd(from)) / 864e5 / 27 * 320, Y = (v) => 10 + (mx - v) / (mx - mn) * 110;
    const ma = pts.map(([k]) => { const w = ks.filter((x) => x <= k && x > addDays(k, -7)).map((x) => S.weights[x]); return [k, w.reduce((a, b) => a + b, 0) / w.length]; });
    chart = `<svg class="wchart" viewBox="0 0 340 140" role="img" aria-label="Peso dos últimos 28 dias com média móvel de 7 dias"><line x1="0" x2="340" y1="10" y2="10" stroke="#EEF0EC"/><line x1="0" x2="340" y1="120" y2="120" stroke="#EEF0EC"/>
      <polyline fill="none" stroke="#B9BEC4" stroke-width="1.5" points="${pts.map(([k, v]) => X(k) + ',' + Y(v)).join(' ')}"/>${pts.map(([k, v]) => `<circle cx="${X(k)}" cy="${Y(v)}" r="3" fill="#fff" stroke="#5B6168" stroke-width="1.5"/>`).join('')}
      <polyline fill="none" stroke="#1F9D55" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${ma.map(([k, v]) => X(k) + ',' + Y(v)).join(' ')}"/>
      <text x="0" y="136" font-size="10" fill="#5B6168" font-family="Inter">${dShort(from)}</text><text x="340" y="136" font-size="10" fill="#5B6168" text-anchor="end" font-family="Inter">${nf(mx - 0.3, 1)}–${nf(mn + 0.3, 1)} kg</text></svg>`;
  }
  const weeks = [-21, -14, -7, 0].map((o) => { const w = addDays(weekStart(today()), o); const a = weekAvg(w); return `<div class="col g4" style="background:var(--bg);border-radius:10px;padding:8px;align-items:center"><span class="xs mut b">${dShort(w)}</span><span class="b" style="font-size:14px">${a ? nf(a.avg, 1) : '—'}</span></div>`; }).join('');
  let st = ['a-b', 'Tendência', 'Registre o peso pelo menos 4 vezes por semana, por 2 semanas, para avaliar o ritmo.'];
  if (t && t.status !== 'poucos') {
    const ch = t.change, pctw = ch / t.prev.avg * 100;
    const txt = (ch <= 0 ? '−' : '+') + nf(Math.abs(ch), 2) + ' kg na última semana (' + (pctw <= 0 ? '−' : '+') + nf(Math.abs(pctw), 1) + '%). Ritmo escolhido: ' + (p.goal === 'manter' ? 'manter' : nf(p.rate, 2) + ' kg/semana') + '.';
    st = t.status === 'ok' ? ['a-g', 'No caminho certo', txt] : t.status === 'devagar' ? ['a-w', 'Mais devagar que o planejado', txt + (p.autoAdjust && p.kcalMode !== 'manual' ? ' A meta será ajustada automaticamente.' : ' Considere ajustar a meta em 100 kcal.')] : t.status === 'rapido' ? ['a-w', 'Mais rápido que o planejado', txt + ' Ritmo rápido demais aumenta o risco de perder massa muscular (ou ganhar gordura).'] : ['a-w', t.status === 'perdendo' ? 'Peso caindo' : 'Peso subindo', txt];
  }
  return `<div class="card col g14" style="border-radius:24px">
    <div class="row between" style="align-items:flex-start"><div class="col g4"><span class="sm mut b">Peso · média desta semana</span><span style="font-size:30px;font-weight:800">${t?.cur ? nf(t.cur.avg, 1) + ' kg' : '—'}</span>
    ${t?.last && t?.cur ? `<span class="sm b" style="color:var(--gd)">${t.cur.avg - t.last.avg <= 0 ? '−' : '+'}${nf(Math.abs(t.cur.avg - t.last.avg), 1)} kg vs semana anterior</span>` : ''}</div>
    <div class="col g4" style="align-items:flex-end"><span class="xs mut">Último</span><span class="b" style="font-size:17px">${lastK ? nf(S.weights[lastK], 1) : '—'}</span></div></div>
    ${chart}<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${weeks}</div>${alertHtml(st)}${sugHtml()}
    <button class="btn" data-act="weight">Registrar peso</button></div>`;
}
function vHistorico() {
  const T = targets();
  const daysK = Object.keys(S.days).filter((d) => S.days[d].length).sort().reverse();
  const fut = daysK.filter((d) => d > today()).reverse(), past = daysK.filter((d) => d <= today());
  const dayRow = (d) => { const e = isFuture(d) ? dayEntries(d) : confirmed(d); const s = sumE(e); const df = s.kcal - T.kcal; const ok = Math.abs(df) <= T.kcal * 0.1;
    return `<button data-act="openday" data-d="${d}" class="item" style="width:100%;border:0;border-top:1px solid var(--line);background:transparent;text-align:left"><span style="width:10px;height:10px;border-radius:50%;background:${isFuture(d) ? 'var(--f)' : ok ? 'var(--g)' : 'var(--c)'};flex-shrink:0"></span><span class="grow col g4"><span class="b sm">${dLabel(d)}</span><span class="xs mut">${nf(s.p)} P · ${nf(s.c)} C · ${nf(s.f)} G</span></span><span class="col g4" style="align-items:flex-end"><span class="b">${nf(s.kcal)}</span><span class="xs b" style="color:${isFuture(d) ? 'var(--bt)' : ok ? 'var(--gd)' : '#8A5300'}">${isFuture(d) ? 'planejado' : (df >= 0 ? '+' : '−') + nf(Math.abs(df))}</span></span></button>`; };
  const wk = Object.keys(S.weights).sort().reverse();
  return `<div class="pad col g14"><span class="h1">Histórico</span>
    <div class="seg" style="grid-template-columns:1fr 1fr"><button class="${S.histTab === 'comida' ? 'on' : ''}" data-act="htab" data-t="comida">Comida</button><button class="${S.histTab === 'peso' ? 'on' : ''}" data-act="htab" data-t="peso">Peso</button></div>
    ${S.histTab === 'comida' ? `
      ${fut.length ? `<span class="h3">Próximos dias · planejado</span><div class="card" style="padding:4px 16px">${fut.map(dayRow).join('')}</div>` : ''}
      <button class="btn sec" data-act="openday" data-d="${addDays(today(), 1)}">+ Planejar amanhã</button>
      <span class="h3">Dias anteriores</span>
      ${past.length ? `<div class="card" style="padding:4px 16px">${past.map(dayRow).join('')}</div>` : '<span class="sm mut">Nenhum registro ainda.</span>'}`
    : `<button class="btn" data-act="weight">Registrar peso</button>${wk.length ? `<div class="card" style="padding:4px 16px">${wk.map((k, i) => { const nx = wk[i + 1]; const d = nx ? S.weights[k] - S.weights[nx] : null; return `<button data-act="weight" data-d="${k}" class="item" style="width:100%;border:0;border-top:1px solid var(--line);background:transparent;text-align:left"><span class="grow b sm">${dLabel(k)}</span><span class="xs mut b">${d == null ? '' : (d <= 0 ? '−' : '+') + nf(Math.abs(d), 1)}</span><span class="b">${nf(S.weights[k], 1)} kg</span></button>`; }).join('')}</div>` : '<span class="sm mut">Nenhum peso registrado.</span>'}`}
  </div>`;
}
function rateOpts(goal) { return goal === 'perder' ? [0.25, 0.5, 0.75, 1] : goal === 'ganhar' ? [0.1, 0.25, 0.5] : []; }
const risky = (goal, r) => (goal === 'perder' && r > 0.5) || (goal === 'ganhar' && r > 0.25);
function vPerfil() {
  const p = S.pdraft || (S.pdraft = { ...S.profile });
  const T = targets(p);
  const kgL = (r) => nf(r, 2).replace(/0$/, '') + ' kg';
  const dirty = JSON.stringify(p) !== JSON.stringify(S.profile);
  const reminderOn = reminderWanted() && 'Notification' in window && Notification.permission === 'granted';
  return `<div class="pad col g14">
    <div class="row between"><span class="h1">Perfil e metas</span></div>
    <div class="card row g12"><span class="icon" style="background:var(--gd);color:#fff;font-weight:700;width:48px;height:48px">${esc((p.name || '?')[0].toUpperCase())}</span><span class="col g4 grow"><span class="b">${esc(p.name || S.user.displayName || '')}</span><span class="sm mut">${S.admin ? 'Administrador da família' : 'Membro da família'} · ${esc(S.user.email || '')}</span></span></div>
    <div class="card col g14"><span class="h3">Objetivo</span>
      <div class="seg" style="grid-template-columns:repeat(3,1fr)">${[['perder', 'Perder peso'], ['manter', 'Manter'], ['ganhar', 'Ganhar massa']].map(([k, l]) => `<button class="${p.goal === k ? 'on' : ''}" data-act="pgoal" data-g="${k}">${l}</button>`).join('')}</div>
      ${p.goal !== 'manter' ? `<span class="sm" style="color:var(--mut2)">Ritmo por semana</span><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${rateOpts(p.goal).map((r) => `<button class="chip ${p.rate === r ? 'on' : ''} ${risky(p.goal, r) ? 'risk' : ''}" data-act="prate" data-r="${r}">${kgL(r)}</button>`).join('')}</div>` : ''}
      ${risky(p.goal, p.rate) && p.goal !== 'manter' ? `<div class="alert a-w row g10" style="align-items:flex-start">${I.warn}<span>${p.goal === 'perder' ? 'Perder mais de 0,5 kg por semana não é o ideal: aumenta o risco de perder massa muscular junto com a gordura.' : 'Ganhar mais de 0,25 kg por semana não é o ideal: a tendência é acumular mais gordura do que músculo.'}</span></div>` : ''}
      <label class="field"><span>Peso alvo (kg, opcional)</span><input type="number" step="0.1" inputmode="decimal" data-pf="target" value="${p.target ?? ''}"></label>
    </div>
    <div class="card col g10"><span class="h3">Seus dados</span>
      <label class="field"><span>Nome</span><input data-pf="name" value="${esc(p.name || '')}"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label class="field"><span>Idade</span><input type="number" inputmode="numeric" data-pf="age" value="${p.age}"></label>
        <label class="field"><span>Sexo</span><select data-pf="sex"><option value="M" ${p.sex === 'M' ? 'selected' : ''}>Masculino</option><option value="F" ${p.sex === 'F' ? 'selected' : ''}>Feminino</option></select></label>
        <label class="field"><span>Altura (cm)</span><input type="number" inputmode="numeric" data-pf="height" value="${p.height}"></label>
        <label class="field"><span>Peso atual (kg)</span><input type="number" step="0.1" inputmode="decimal" data-pf="weight" value="${curWeight() ?? p.weight}"></label>
      </div>
      <label class="field"><span>Nível de atividade</span><select data-pf="activity">${Object.entries(ACT).map(([k, v]) => `<option value="${k}" ${p.activity === k ? 'selected' : ''}>${v.l}</option>`).join('')}</select></label>
    </div>
    <div class="card col g12"><span class="h3">Meta de calorias</span>
      <div class="seg" style="grid-template-columns:1fr 1fr"><button class="${p.kcalMode !== 'manual' ? 'on' : ''}" data-act="kmode" data-k="auto">Calculada pelo app</button><button class="${p.kcalMode === 'manual' ? 'on' : ''}" data-act="kmode" data-k="manual">Definir eu mesmo</button></div>
      ${p.kcalMode === 'manual' ? `<label class="field"><span>Calorias por dia (kcal)</span><input type="number" inputmode="numeric" data-pf="manualKcal" value="${p.manualKcal ?? ''}"></label><span class="xs mut" style="line-height:1.45">Pelo cálculo seria ${nf(T.auto)} kcal. Proteína (2 g/kg) e gordura (1 g/kg) continuam iguais; o carboidrato fecha a conta. Se o peso não andar no ritmo escolhido, o app sugere aumentar ou diminuir.</span>` : ''}
    </div>
    ${dirty ? `<button class="btn pri" data-act="psave">Salvar alterações</button>` : ''}
    <div class="card col g10" style="background:var(--ink);color:#fff"><span class="h3">Como sua meta é calculada</span>
      ${[['Metabolismo basal (Mifflin-St Jeor)', nf(T.bmr) + ' kcal'], ['× atividade (' + nf(ACT[p.activity].f, 3).replace(/0+$/, '') + ')', nf(T.tdee) + ' kcal'], [p.goal === 'manter' ? 'Manutenção' : (p.goal === 'perder' ? 'Déficit para ' : 'Superávit para ') + kgL(p.rate) + '/semana', (T.delta < 0 ? '−' : '+') + nf(Math.abs(T.delta)) + ' kcal'], ...(T.adj ? [['Ajuste automático acumulado', (T.adj < 0 ? '−' : '+') + nf(Math.abs(T.adj)) + ' kcal']] : []), ...(T.manual ? [['Definida por você (cálculo: ' + nf(T.auto) + ')', nf(T.kcal) + ' kcal']] : [])].map(([k, v]) => `<div class="row between sm" style="color:#C9CDD2;gap:10px"><span>${k}</span><span class="b" style="color:#fff">${v}</span></div>`).join('')}
      <div style="height:1px;background:#2C3036"></div><div class="row between"><span class="sm" style="color:#C9CDD2">Meta diária</span><span style="font-size:24px;font-weight:800;color:#7FD6A3">${nf(T.kcal)} kcal</span></div></div>
    <div class="card col g12"><span class="h3">Macros</span>
      <div class="row" style="height:12px;border-radius:99px;overflow:hidden"><div style="height:100%;width:${T.prot * 4 / T.kcal * 100}%;background:var(--p)"></div><div style="height:100%;width:${T.fat * 9 / T.kcal * 100}%;background:var(--f)"></div><div style="height:100%;flex:1;background:var(--c)"></div></div>
      ${[['Proteína', '2 g/kg', T.prot, 'var(--p)'], ['Gordura', '1 g/kg', T.fat, 'var(--f)'], ['Carboidrato', 'o restante', T.carb, 'var(--c)']].map(([k, r, g, c]) => `<div class="row g10 sm"><span style="width:10px;height:10px;border-radius:3px;background:${c}"></span><span class="grow"><b>${k}</b> <span class="mut">· ${r}</span></span><b>${nf(g)} g</b></div>`).join('')}
      ${T.carb < 100 ? alertHtml(['a-w', 'Pouco carboidrato', 'Com esse ritmo sobram só ' + nf(T.carb) + ' g de carboidrato por dia. Considere um ritmo mais lento.']) : ''}
    </div>
    <div class="card row between g12"><span class="col g4"><span class="h3">Ajuste automático</span><span class="sm" style="color:var(--mut2);line-height:1.45">${p.kcalMode === 'manual' ? 'Com a meta definida por você, o app só sugere ajustes de 100 kcal e você decide.' : 'Toda semana compara a média de peso com o ritmo escolhido e ajusta a meta em 100 kcal. Desligado, o app só sugere.'}</span></span><button class="toggle ${S.profile.autoAdjust ? 'on' : ''}" data-act="autoadj" aria-label="Ajuste automático" aria-pressed="${!!S.profile.autoAdjust}"><i></i></button></div>
    <div class="card col g12"><span class="h3">Lembrete no celular</span>
      ${reminderOn ? alertHtml(['a-g', 'Lembrete das 6h ativado', 'Todo dia às 06:00 chega uma notificação para pesar e registrar, mesmo com o app fechado. Se você já registrou, ela não aparece.']) : `<span class="sm" style="color:var(--mut2);line-height:1.45">Receba às 06:00 uma notificação para se pesar e registrar, mesmo com o app fechado.</span><button class="btn pri" data-act="notif">Ativar lembrete das 6h</button>`}
      ${reminderOn ? `<button class="btn ghost" data-act="notifoff" style="align-self:flex-start">Desativar lembrete</button>` : ''}
      ${'Notification' in window && Notification.permission === 'denied' && reminderWanted() ? alertHtml(['a-w', 'Notificações bloqueadas no Chrome', 'Toque no cadeado ao lado do endereço (ou em Configurações do site) e permita notificações para o Prato.']) : ''}
    </div>
    <div class="card col g12"><span class="h3">Claude</span>
      <span class="sm" style="color:var(--mut2);line-height:1.45">Se você conectou o Prato ao Claude, ele pode ler seu perfil, refeições e peso (sem alterar nada). Desconectar corta o acesso na hora.</span>
      <button class="btn sec" data-act="claudeoff">Desconectar o Claude</button>
    </div>
    ${S.admin ? vFamilia() : ''}
    <button class="btn sec" data-act="logout">Sair da conta</button>
    <span class="xs mut" style="text-align:center;line-height:1.5">Dados de alimentos: TACO (NEPA/UNICAMP), Open Food Facts e rótulos lidos pela família.</span>
  </div>`;
}
function vFamilia() {
  const pend = S.membersAll.filter((m) => m.status === 'pending'), ok = S.membersAll.filter((m) => m.status === 'approved');
  return `<div class="card col g12"><div class="row between"><span class="h3">Família</span><span class="xs mut b">${ok.length} ${ok.length === 1 ? 'membro' : 'membros'}</span></div>
    ${pend.map((m) => `<div class="item"><span class="grow col g4"><span class="b sm">${esc(m.name || m.email)}</span><span class="xs mut">${esc(m.email)} · pediu acesso</span></span><button class="btn sm sec" data-act="mreject" data-u="${esc(m.uid)}">Recusar</button><button class="btn sm pri" data-act="mapprove" data-u="${esc(m.uid)}">Aprovar</button></div>`).join('')}
    ${ok.map((m) => `<div class="item"><span class="grow col g4"><span class="b sm">${esc(m.name || m.email)}</span><span class="xs mut">${esc(m.email)}${m.uid === S.user.uid ? ' · você' : ''}</span></span>${m.uid !== S.user.uid ? `<button class="btn sm sec" data-act="mreject" data-u="${esc(m.uid)}">Remover</button>` : ''}</div>`).join('')}
    <button class="btn" data-act="invite">Gerar link de convite</button>
    ${S.inviteLink ? `<div class="alert a-g" style="word-break:break-all"><b>Link criado (vale 7 dias)</b>${esc(S.inviteLink)}<div class="row g8" style="margin-top:8px"><button class="btn sm pri" data-act="share">Compartilhar</button><button class="btn sm sec" data-act="copy">Copiar</button></div></div>` : ''}
    <span class="xs mut" style="line-height:1.45">Quem abre o link entra com a conta Google e só acessa depois da sua aprovação. Cada pessoa vê apenas os próprios dados.</span></div>`;
}
function vRegistrar() {
  const r = S.reg;
  const tab = (k, ic, l, on) => `<button class="${(on || r.mode === k) ? 'on' : ''}" data-act="mode" data-m="${k}">${ic}${l}</button>`;
  let body = '';
  if (r.mode === 'voz') body = `<div class="card col" style="align-items:center;gap:10px"><button class="mic ${rec ? 'rec' : ''}" data-act="voice" aria-label="${rec ? 'Parar' : 'Gravar'}"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true">${rec ? '<rect x="7" y="7" width="10" height="10" rx="2" fill="#fff"/>' : '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>'}</svg></button>
    <span class="xs b" style="color:${rec ? '#C0392B' : 'var(--gd)'};letter-spacing:.5px">${rec ? 'OUVINDO · TOQUE PARA TERMINAR' : 'TOQUE E FALE O QUE COMEU'}</span>
    <p style="margin:0;font-size:16px;line-height:1.5;text-align:center">${r.transcript ? '“' + esc(r.transcript) + '”' : '<span class="mut sm">Ex.: “Almocei 160 gramas de arroz, 200 de feijão e um filé de frango de 150 gramas”</span>'}</p></div>`;
  if (r.mode === 'texto') body = `<div class="col g10"><textarea id="txt" placeholder="160g de arroz, 200g de feijão, 1 ovo cozido">${esc(r.text)}</textarea><button class="btn" data-act="parse">Interpretar</button><span class="xs mut">Itens sem quantidade usam a porção padrão e ficam marcados para conferir.</span></div>`;
  if (r.mode === 'buscar') body = `<div class="col g10"><input class="search" id="q" placeholder="Alimento ou marca" value="${esc(r.q)}" autocomplete="off">
    ${r.results.length ? `<div class="card" style="padding:4px 16px">${r.results.map((f, i) => resRow(f, 'res', i)).join('')}</div>` : r.q ? '<span class="sm mut">Nada na TACO nem na base da família.</span>' : ''}
    ${!r.q.trim() ? ((S.reg.recent = recentFoods()).length ? `<span class="h3" style="margin-top:6px">Últimos registrados</span><div class="card" style="padding:4px 16px">${S.reg.recent.map((f, i) => histRow(f, i)).join('')}</div>` : '') : ''}
    ${r.q.length >= 3 ? `<span class="h3" style="margin-top:6px">Open Food Facts ${r.offLoading ? '<span class="spin" style="display:inline-block;width:14px;height:14px;vertical-align:middle"></span>' : ''}</span>${r.off.length ? `<div class="card" style="padding:4px 16px">${r.off.map((f, i) => resRow(f, 'off', i)).join('')}</div>` : r.offLoading ? '' : r.offErr ? '<span class="sm mut">O Open Food Facts não respondeu agora. Tente de novo em instantes.</span>' : '<span class="sm mut">Nenhum produto com tabela completa.</span>'}` : ''}</div>`;
  if (r.mode === 'codigo') body = `<div class="col g10">${r.cam === 'scan' ? `<div class="scanwrap"><video id="cam" class="lab" playsinline muted data-act="camtap"></video><span class="scanbox"></span></div>
    ${camCtl()}
    <span class="xs mut" style="text-align:center;line-height:1.45">Afaste o celular (uns 30 cm) e use o zoom para o código encher o retângulo: de perto a câmera não foca. Toque na imagem para focar. Ele lê sozinho; se demorar, tire uma foto.</span>
    <div class="row g10"><button class="btn sec" data-act="camstop">Parar</button><button class="btn pri grow" data-act="snapcode" ${S.reg.snapping ? 'disabled' : ''}>${S.reg.snapping ? '<span class="spin"></span> Focando…' : 'Tirar foto'}</button></div>` : `<button class="btn" data-act="scan">Abrir câmera</button>`}
    <label class="btn sec" style="display:flex;align-items:center;justify-content:center;gap:8px">${I.code} Foto do código (galeria)<input type="file" accept="image/*" data-act-change="barphoto" style="display:none"></label>
    <div class="row g8"><input class="search" id="code" inputmode="numeric" placeholder="Ou digite o código de barras" value="${esc(r.manualCode)}"><button class="btn" data-act="codego" style="min-width:76px">Buscar</button></div>
    <span class="xs mut">Procura na base da família e no Open Food Facts. Se não achar, você fotografa a tabela nutricional e o produto fica salvo para todos.</span>
    <button class="btn ghost" data-act="mode" data-m="rotulo" style="align-self:flex-start;display:flex;gap:8px;align-items:center">${I.label} Sem código? Fotografar a tabela nutricional</button></div>`;
  if (r.mode === 'rotulo') body = `<button class="btn ghost" data-act="mode" data-m="codigo" style="align-self:flex-start;display:flex;gap:8px;align-items:center;padding:0 2px;min-height:32px">${I.code} Ler código de barras</button>` + vLabel();
  const draft = r.draft;
  const sel = draft.filter((x) => x.on && x.food);
  const tot = sumE(sel.map((x) => ({ per: x.food.per, grams: x.grams })));
  const T = targets(); const after = sumE(isFuture(r.date) ? dayEntries(r.date) : confirmed(r.date));
  return `<div class="pad col g14">
    <div class="row g12"><button class="icon" data-act="go" data-v="hoje" aria-label="Voltar">${I.back}</button><span class="h1 grow" style="font-size:22px">Registrar</span></div>
    <div class="row g8" style="flex-wrap:wrap"><select class="field" style="width:auto;font-weight:700;font-size:14px;padding:10px 12px;background:#fff" data-rf="meal">${MEALS.map(([k, l]) => `<option value="${k}" ${r.meal === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <input type="date" class="field" style="width:auto;font-weight:700;font-size:14px;padding:9px 12px;background:#fff" data-rf="date" value="${r.date}">
    ${isFuture(r.date) ? '<span class="badge" style="background:var(--bb);color:var(--bt)">planejamento</span>' : ''}</div>
    <div class="tabs5">${tab('buscar', I.search, 'Buscar')}${tab('codigo', I.code, 'Embalagem', r.mode === 'rotulo')}${tab('fora', I.fora, 'Fora')}${tab('voz', I.mic, 'Voz')}${tab('texto', I.text, 'Texto')}</div>
    ${r.mode === 'fora' ? vFora() : ''}
    ${r.mode !== 'fora' && S.combos.length ? `<div class="col g8"><span class="h3">Combinações salvas</span><div class="row g8" style="overflow-x:auto;padding-bottom:4px">${S.combos.map((c) => `<button class="card col g4" style="border:0;padding:10px 14px;flex-shrink:0;text-align:left;border-radius:14px" data-act="combo" data-id="${c.id}"><span class="b sm">${esc(c.name)}</span><span class="xs mut">${c.items.length} itens · ${nf(sumE(c.items).kcal)} kcal</span></button>`).join('')}</div></div>` : ''}
    ${r.mode !== 'fora' ? recStrip() : ''}
    ${body}
    ${draft.length ? `<div class="row between" style="margin-top:4px"><span class="h2">Confira a lista</span><span class="row g8"><span class="sm mut b">${sel.length} ${sel.length === 1 ? 'item' : 'itens'}</span><button class="btn ghost" data-act="dclear" style="min-height:32px;padding:4px 6px">Limpar</button></span></div>
    <div class="card" style="padding:4px 16px">${draft.map((x) => draftRow(x)).join('')}</div>
    <div class="card col g8" style="background:var(--ink);color:#fff"><div class="row between"><span class="sm" style="color:#C9CDD2">Total</span><span style="font-size:22px;font-weight:800">${nf(tot.kcal)} kcal</span></div><span class="sm" style="color:#C9CDD2">${nf(tot.p)} P · ${nf(tot.c)} C · ${nf(tot.f)} G</span><span class="sm b" style="color:#7FD6A3">Depois disso: ${T.kcal - after.kcal - tot.kcal >= 0 ? 'restam ' + nf(T.kcal - after.kcal - tot.kcal) + ' kcal' : 'passa ' + nf(after.kcal + tot.kcal - T.kcal) + ' kcal'} · proteína ${nf(after.p + tot.p)}/${nf(T.prot)} g</span></div>
    <div class="card row between g12"><span class="col g4 grow"><span class="b sm">Salvar como combinação</span>${r.saveCombo ? `<input class="search" style="padding:9px 10px;font-size:14px" data-rf="comboName" placeholder="Nome, ex.: Meu café de sempre" value="${esc(r.comboName)}">` : '<span class="xs mut">Para registrar tudo com um toque depois</span>'}</span><button class="toggle ${r.saveCombo ? 'on' : ''}" data-act="savecombo" aria-label="Salvar como combinação" aria-pressed="${r.saveCombo}"><i></i></button></div>
    <div class="row g10">${r.mode === 'voz' ? `<button class="btn sec grow" data-act="voice">Falar mais</button>` : ''}<button class="btn pri grow" data-act="confirm" ${sel.length ? '' : 'disabled'}>${isFuture(r.date) ? 'Planejar' : 'Confirmar'} ${sel.length} ${sel.length === 1 ? 'item' : 'itens'}</button></div>` : ''}
  </div>`;
}
function recStrip() {
  const recs = S.shared.filter((f) => f.src === 'Receita').sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="col g8"><div class="row between"><span class="h3">Receitas</span><button class="btn ghost" data-act="recnew" style="min-height:32px;padding:4px 6px">+ Nova receita</button></div>
    ${recs.length ? `<div class="row g8" style="overflow-x:auto;padding-bottom:4px">${recs.map((f) => { const own = S.recipes.find((r) => 'r' + r.id === f.id);
      return `<div class="card row g4" style="padding:0;flex-shrink:0;border-radius:14px;align-items:stretch"><button class="col g4" style="border:0;background:none;padding:10px 4px 10px 14px;text-align:left" data-act="recadd" data-id="${esc(f.id)}"><span class="b sm">${esc(f.name)}</span><span class="xs mut">${nf(f.per.kcal)} kcal/100 g${f.serving ? ' · porção ' + nf(f.serving) + ' g' : ''}</span></button>${own ? `<button class="icon" style="background:none;width:38px;height:auto;border-radius:0 14px 14px 0" data-act="recedit" data-id="${esc(own.id)}" aria-label="Editar ${esc(f.name)}">${I.pen}</button>` : '<span style="width:10px"></span>'}</div>`; }).join('')}</div>`
    : '<span class="xs mut" style="line-height:1.45">Cadastre uma receita inteira (sopa, molho, nhoque…) e registre só a porção que comer.</span>'}</div>`;
}
/* ---------- comi fora ----------
   Estimativa rápida para quando não dá para pesar. Modelos calibrados pela TACO (média de cada prato).
   Restaurante costuma vir com mais óleo e porção maior: as calorias, o carboidrato e a gordura entram com +10%;
   a proteína fica na média. A faixa (±%) é guardada no item para o dia mostrar quanto é estimado. */
const FORA_BIAS = 1.1;
const FORA = {
  pf_frango: { g: 'ref', nome: 'PF frango grelhado', k: 647, p: 51, c: 76, f: 14, u: 0.25 },
  pf_bife: { g: 'ref', nome: 'PF bife', k: 831, p: 49, c: 76, f: 35, u: 0.25 },
  pf_gorda: { g: 'ref', nome: 'PF carne gordurosa', k: 1093, p: 56, c: 100, f: 51, u: 0.25 },
  self: { g: 'ref', nome: 'Self-service por quilo', kind: 'kg', k: 145, p: 8.3, c: 16, f: 5.5, u: 0.15 },
  buffet: { g: 'ref', nome: 'Buffet livre', kind: 'pratos', k: 737, p: 42, c: 81, f: 28, u: 0.3 },
  strog: { g: 'ref', nome: 'Strogonoff com arroz', k: 801, p: 42, c: 72, f: 37, u: 0.25 },
  macarr: { g: 'ref', nome: 'Macarronada', k: 696, p: 27, c: 102, f: 19, u: 0.25 },
  maos: { g: 'ref', nome: 'Montar pelas mãos', kind: 'maos', k: 0, p: 0, c: 0, f: 0, u: 0.25 },
  xis: { g: 'lanche', nome: 'Xis', k: 1255, p: 60, c: 102, f: 68, u: 0.3 },
  hamb: { g: 'lanche', nome: 'Hambúrguer artesanal', k: 989, p: 52, c: 63, f: 58, u: 0.3 },
  pizza: { g: 'lanche', nome: 'Pizza', kind: 'qtd', un: 'Fatias', k: 337, p: 18, c: 36, f: 14, u: 0.3 },
  pastel: { g: 'lanche', nome: 'Pastel', kind: 'qtd', un: 'Pastéis', k: 527, p: 12, c: 60, f: 28, u: 0.3 },
  coxinha: { g: 'lanche', nome: 'Coxinha / salgado', kind: 'qtd', un: 'Salgados', k: 340, p: 12, c: 41, f: 14, u: 0.3 },
  padaria: { g: 'lanche', nome: 'Lanche de padaria', k: 360, p: 14, c: 36, f: 17, u: 0.3 }
};
const FXIS = [
  ['frango', 'Frango', { k: -120, p: 14, c: -8, f: -17 }], ['coracao', 'Coração', { k: -60, p: 3, c: -7, f: -6 }],
  ['calabresa', 'Calabresa', { k: 150, p: 8, c: 1, f: 13 }], ['bacon', 'Bacon', { k: 200, p: 8, c: 0, f: 19 }],
  ['tudo', 'Tudo', { k: 450, p: 25, c: 4, f: 37 }], ['dupla', 'Carne dupla', { k: 290, p: 20, c: 6, f: 21 }],
  ['palha', 'Batata palha', { k: 150, p: 2, c: 14, f: 10 }], ['maio', '+Maionese', { k: 150, p: 0, c: 4, f: 15 }], ['meio', '½', null]
];
const FEX = [['fritura', 'Teve fritura', { k: 250, p: 2, c: 6, f: 25 }], ['molho', 'Molho cremoso ou queijo', { k: 150, p: 4, c: 3, f: 14 }], ['sobremesa', 'Sobremesa', { k: 300, p: 5, c: 45, f: 11 }]];
const FPALMA = { magra: { k: 190, p: 35, c: 0, f: 5 }, media: { k: 250, p: 30, c: 0, f: 14 }, gorda: { k: 360, p: 30, c: 0, f: 27 } };
const FMAOS = [
  ['palma', 'Palmas de proteína', 'carne, frango ou peixe · ≈ 30 g P'],
  ['punho', 'Punhos de carboidrato', 'arroz ou macarrão · ≈ 210 kcal', { k: 210, p: 4, c: 42, f: 3 }],
  ['concha', 'Conchas de feijão', '≈ 85 kcal cada', { k: 85, p: 5, c: 14, f: 1 }],
  ['polegar', 'Polegares de gordura', 'óleo, manteiga, maionese · ≈ 90 kcal', { k: 90, p: 0, c: 0, f: 10 }]
];
// opções do hambúrguer artesanal; a batata frita (150 g, TACO) é opcional
const FHAMB = [['batata', '+ Batata frita', { k: 400, p: 7.5, c: 53, f: 20 }], ['dupla', 'Carne dupla', { k: 290, p: 20, c: 6, f: 21 }], ['bacon', 'Bacon', { k: 200, p: 8, c: 0, f: 19 }]];
// itens salvos antes da mudança não têm hb: eles eram com batata
const hbOf = (c) => c.hb || { batata: true };
const FPORC = [['Pequena', 0.75], ['Normal', 1], ['Grande', 1.3]];
const foraNew = (sel = 'pf_frango') => ({ sel, porc: 1, xis: {}, hb: {}, extras: {}, peso: 500, qtd: 1, tipo: 'media', palma: 1, punho: 1, concha: 1, polegar: 0, salada: true });
function foraCalc(c) {
  const m = FORA[c.sel] || FORA.pf_frango, b = { k: 0, p: 0, c: 0, f: 0 };
  const add = (o, x) => { b.k += o.k * x; b.p += o.p * x; b.c += o.c * x; b.f += o.f * x; };
  if (m.kind === 'kg') add(m, c.peso / 100);
  else if (m.kind === 'pratos') add(m, c.qtd);
  else if (m.kind === 'maos') { add(FPALMA[c.tipo] || FPALMA.media, c.palma); FMAOS.slice(1).forEach(([k, , , o]) => add(o, c[k])); if (c.salada) add({ k: 15, p: 1, c: 3, f: 0 }, 1); }
  else { add(m, m.kind === 'qtd' ? c.qtd : 1); if (c.sel === 'xis') FXIS.forEach(([id, , d]) => { if (d && c.xis[id]) add(d, 1); }); if (c.sel === 'hamb') { const h = hbOf(c); FHAMB.forEach(([id, , d]) => { if (h[id]) add(d, 1); }); } }
  const mult = (x) => { b.k *= x; b.p *= x; b.c *= x; b.f *= x; };
  if (!m.kind || m.kind === 'qtd') mult(c.porc);
  if (c.sel === 'xis' && c.xis.meio) mult(0.5);
  FEX.forEach(([id, , d]) => { if (c.extras[id]) add(d, 1); });
  const u = m.u;
  return { m, u, mean: b, kcal: b.k * FORA_BIAS, p: b.p, c: b.c * FORA_BIAS, f: b.f * FORA_BIAS, k: [b.k * (1 - u), b.k * (1 + u)], pr: [b.p * (1 - u), b.p * (1 + u)] };
}
function foraName(c) {
  const m = FORA[c.sel];
  if (c.sel === 'xis') { const on = FXIS.filter(([id]) => c.xis[id]).map(([, n]) => n.replace('+', '').toLowerCase()); return 'Xis' + (on.length ? ' ' + on.join(', ') : ''); }
  if (c.sel === 'hamb') { const h = hbOf(c), on = FHAMB.filter(([id]) => h[id]).map(([id, n]) => (id === 'batata' ? 'batata' : n.toLowerCase())); return 'Hambúrguer artesanal' + (on.length ? ' + ' + on.join(', ') : ''); }
  if (m.kind === 'kg') return 'Self-service ' + nf(c.peso) + ' g';
  if (m.kind === 'pratos') return 'Buffet livre · ' + c.qtd + (c.qtd === 1 ? ' prato' : ' pratos');
  if (m.kind === 'maos') return 'Refeição fora (pelas mãos)';
  if (m.kind === 'qtd') return m.nome + (c.qtd > 1 ? ' × ' + c.qtd : '');
  return m.nome;
}
function vFora() {
  const F = S.fora || (S.fora = { grupo: 'ref', cfg: foraNew(), salvar: false, nome: '', modelo: null });
  const c = F.cfg, r = foraCalc(c), m = r.m;
  const seg = (on, act, data, l) => `<button class="${on ? 'on' : ''}" data-act="${act}" ${data}>${l}</button>`;
  const chip = (on, act, data, l) => `<button class="fchip ${on ? 'on' : ''}" data-act="${act}" ${data}>${l}</button>`;
  const step = (k, n, l, sub) => `<div class="row between g10"><span class="col g4"><span class="b sm">${l}</span>${sub ? `<span class="xs mut">${sub}</span>` : ''}</span><span class="row g10" style="align-items:center"><button class="icon" style="background:var(--bg);border-radius:12px;width:40px;height:40px;font-size:20px;font-weight:700" data-act="fstep" data-k="${k}" data-d="-1" aria-label="Menos">−</button><span style="min-width:${k === 'peso' ? 64 : 26}px;text-align:center;font-size:18px;font-weight:800">${n}</span><button class="icon" style="background:var(--bg);border-radius:12px;width:40px;height:40px;font-size:20px;font-weight:700" data-act="fstep" data-k="${k}" data-d="1" aria-label="Mais">+</button></span></div>`;
  const base = (id) => { const x = FORA[id]; if (x.kind === 'kg') return '≈ ' + nf(x.k * 5 * FORA_BIAS) + ' kcal por 500 g'; if (x.kind === 'pratos') return '≈ ' + nf(x.k * FORA_BIAS) + ' kcal por prato'; if (x.kind === 'maos') return 'palmas, punhos, conchas'; return '≈ ' + nf(x.k * FORA_BIAS) + ' kcal' + (x.kind === 'qtd' ? ' cada' : ''); };
  const mine = (S.foraModels || []).filter((x) => (FORA[x.cfg.sel] || {}).g === F.grupo);
  const card = (on, act, data, nome, sub) => `<button class="card col g4 fcard ${on ? 'on' : ''}" data-act="${act}" ${data}><span class="b sm" style="line-height:1.3">${esc(nome)}</span><span class="xs mut">${sub}</span></button>`;
  const cards = mine.map((x) => card(F.modelo === x.id, 'fmine', `data-id="${x.id}"`, x.nome, '★ seu · ≈ ' + nf(foraCalc(x.cfg).kcal) + ' kcal')).join('')
    + Object.keys(FORA).filter((id) => FORA[id].g === F.grupo).map((id) => card(!F.modelo && c.sel === id, 'fsel', `data-id="${id}"`, FORA[id].nome, base(id))).join('');
  const T = targets(), after = sumE(isFuture(S.reg.date) ? dayEntries(S.reg.date) : confirmed(S.reg.date)).kcal - (F.editId ? (dayEntries(S.reg.date).find((e) => e.id === F.editId)?.per.kcal || 0) : 0);
  const rest = T.kcal - after - r.kcal;
  let opts = '';
  if (!m.kind || m.kind === 'qtd') opts += `<div class="col g8"><span class="b sm">Porção</span><div class="seg" style="grid-template-columns:repeat(3,1fr)">${FPORC.map(([n, v]) => seg(c.porc === v, 'fporc', `data-v="${v}"`, n)).join('')}</div></div>`;
  if (m.kind === 'qtd' || m.kind === 'pratos') opts += step('qtd', c.qtd, m.kind === 'pratos' ? 'Pratos cheios' : m.un);
  if (m.kind === 'kg') opts += `<div class="col g8">${step('peso', nf(c.peso) + ' g', 'Peso do ticket', '145 kcal a cada 100 g')}<span class="xs mut" style="line-height:1.45">Sem ticket, deixe 500 g, um prato cheio. Com o peso do ticket a faixa cai para ±15%.</span></div>`;
  if (c.sel === 'xis') opts += `<div class="col g8"><span class="b sm">Como era o xis</span><div class="row g8" style="flex-wrap:wrap">${FXIS.map(([id, n]) => chip(!!c.xis[id], 'fxis', `data-id="${id}"`, n)).join('')}</div></div>`;
  if (c.sel === 'hamb') { const h = hbOf(c); opts += `<div class="col g8"><span class="b sm">Como era o hambúrguer</span><div class="row g8" style="flex-wrap:wrap">${FHAMB.map(([id, n]) => chip(!!h[id], 'fhamb', `data-id="${id}"`, n)).join('')}</div></div>`; }
  if (m.kind === 'maos') opts += `<div class="col g12"><span class="b sm">Conte com a mão</span><div class="seg" style="grid-template-columns:repeat(3,1fr)">${[['magra', 'Magra'], ['media', 'Média'], ['gorda', 'Gorda']].map(([id, n]) => seg(c.tipo === id, 'ftipo', `data-v="${id}"`, n)).join('')}</div>${FMAOS.map(([k, l, sub]) => step(k, c[k], l, sub)).join('')}${chip(c.salada, 'fsalada', 'style="align-self:flex-start"', 'Salada à vontade (15 kcal)')}</div>`;
  opts += `<div class="col g8"><span class="b sm">Teve mais alguma coisa?</span><div class="row g8" style="flex-wrap:wrap">${FEX.map(([id, n]) => chip(!!c.extras[id], 'fext', `data-id="${id}"`, n)).join('')}</div></div>`;
  return `<div class="col g14">
    <div class="seg" style="grid-template-columns:1fr 1fr">${seg(F.grupo === 'ref', 'fgrupo', 'data-g="ref"', 'Refeição')}${seg(F.grupo === 'lanche', 'fgrupo', 'data-g="lanche"', 'Lanche')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${cards}</div>
    <div class="card col g16" style="border-radius:24px">
      <div class="col g4"><span class="sm mut b">${esc(F.modelo ? F.nome : m.nome)}</span>
        <div class="row g8" style="align-items:baseline"><span style="font-size:38px;font-weight:800;letter-spacing:-1px">${nf(r.kcal)}</span><span class="mut b">kcal</span><span class="badge" style="margin-left:auto;background:#FFF4E0;color:#8A5300">Estimado ±${Math.round(r.u * 100)}%</span></div>
        <span class="sm mut">Faixa ${nf(r.k[0])}–${nf(r.k[1])} kcal · Proteína ${nf(r.p)} g (${nf(r.pr[0])}–${nf(r.pr[1])} g)</span></div>
      ${opts}</div>
    <div class="card col g8" style="background:var(--ink);color:#fff"><div class="row between"><span class="sm" style="color:#C9CDD2">Entra no seu dia</span><span style="font-size:22px;font-weight:800">${nf(r.kcal)} kcal</span></div><span class="sm" style="color:#C9CDD2">${nf(r.p)} P · ${nf(r.c)} C · ${nf(r.f)} G · já com +10% nas calorias</span><span class="sm b" style="color:#7FD6A3">Depois disso: ${rest >= 0 ? 'restam ' + nf(rest) + ' kcal' : 'passa ' + nf(-rest) + ' kcal'}</span></div>
    ${F.modelo ? `<button class="btn ghost" data-act="fmdel" style="align-self:flex-start;color:var(--rt)">${F.delOk ? 'Toque de novo para apagar o modelo' : 'Apagar este modelo'}</button>` : `<div class="card row between g12"><span class="col g4 grow"><span class="b sm">Salvar como meu modelo</span>${F.salvar ? `<input class="search" style="padding:9px 10px;font-size:14px" data-ff="nome" placeholder="Nome, ex.: Xis da Lancheria do Zé" value="${esc(F.nome)}">` : '<span class="xs mut">Aparece junto dos modelos, com um toque</span>'}</span><button class="toggle ${F.salvar ? 'on' : ''}" data-act="fsalvar" aria-label="Salvar como meu modelo" aria-pressed="${F.salvar}"><i></i></button></div>`}
    <button class="btn pri" data-act="fsave">${F.editId ? 'Salvar alteração' : (isFuture(S.reg.date) ? 'Planejar no ' : 'Registrar no ') + mealName(S.reg.meal)}</button></div>`;
}
const foraEst = (e) => e.est && e.est.k ? e.est : null;
function estDay(list) {
  const es = list.filter(foraEst); if (!es.length) return null;
  const tot = sumE(list).kcal, ek = sumE(es).kcal;
  const lo = es.reduce((a, e) => a + e.est.k[0] * e.grams / 100, 0), hi = es.reduce((a, e) => a + e.est.k[1] * e.grams / 100, 0);
  return { pct: tot ? ek / tot : 0, lo: tot - ek + lo, hi: tot - ek + hi };
}
async function foraSave() {
  const F = S.fora, c = F.cfg, r = foraCalc(c), date = S.reg.date;
  if (F.salvar) {
    const nome = (F.nome || '').trim(); if (!nome) { toast('Dê um nome para o modelo, ex.: Xis da Lancheria do Zé.'); return; }
    const id = rid(), x = { nome: nome.slice(0, 60), cfg: JSON.parse(JSON.stringify(c)) };
    S.foraModels = [...(S.foraModels || []), { id, ...x }]; setDoc(uref('fora', id), x).catch(() => {});
    F.modelo = id; F.nome = x.nome;
  }
  const name = F.modelo ? F.nome : foraName(c);
  const rd = (v) => Math.round(v * 10) / 10;
  const e = { name, per: { kcal: Math.round(r.kcal), p: rd(r.p), c: rd(r.c), f: rd(r.f) }, src: 'Estimativa ±' + Math.round(r.u * 100) + '%', est: { u: r.u, k: [Math.round(r.k[0]), Math.round(r.k[1])], p: [Math.round(r.pr[0]), Math.round(r.pr[1])], cfg: JSON.parse(JSON.stringify(c)), ...(F.modelo ? { modelo: F.modelo } : {}) } };
  await ensureDay(date);
  if (F.editId) {
    S.days[date] = dayEntries(date).map((x) => (x.id === F.editId ? { ...x, ...e, meal: S.reg.meal } : x));
  } else {
    S.days[date] = [...dayEntries(date), { id: rid(), meal: S.reg.meal, uo: true, grams: 100, planned: date > today(), ...e }];
  }
  const wasEdit = !!F.editId;
  S.fora = { grupo: F.grupo, cfg: foraNew(F.grupo === 'lanche' ? 'xis' : 'pf_frango'), salvar: false, nome: '', modelo: null };
  S.date = date; go('hoje');
  toast(wasEdit ? 'Estimativa atualizada.' : 'Registrado em ' + mealName(S.reg.meal) + ' como estimativa.');
  await saveDay(date);
}
function foraEdit(e) {
  const est = foraEst(e); if (!est || !est.cfg) return false;
  const cfg = { ...foraNew(), hb: undefined, ...est.cfg }, mod = est.modelo && (S.foraModels || []).find((x) => x.id === est.modelo);
  S.reg = { ...S.reg, meal: e.meal, date: S.date, draft: [], mode: 'fora' };
  S.fora = { grupo: (FORA[cfg.sel] || {}).g || 'ref', cfg, salvar: false, nome: mod ? mod.nome : '', modelo: mod ? mod.id : null, editId: e.id };
  go('registrar'); return true;
}
const FORA_ACT = {
  fgrupo: (el) => { const F = S.fora; F.grupo = el.dataset.g; F.modelo = null; F.cfg = foraNew(F.grupo === 'lanche' ? 'xis' : 'pf_frango'); render(); },
  fsel: (el) => { const F = S.fora; F.modelo = null; F.nome = F.salvar ? F.nome : ''; F.cfg = foraNew(el.dataset.id); render(); },
  fmine: (el) => { const F = S.fora, x = (S.foraModels || []).find((m) => m.id === el.dataset.id); if (!x) return; F.modelo = x.id; F.nome = x.nome; F.salvar = false; F.delOk = false; F.cfg = { ...foraNew(), hb: undefined, ...JSON.parse(JSON.stringify(x.cfg)) }; render(); },
  fmdel: () => { const F = S.fora; if (!F.delOk) { F.delOk = true; render(); return; } const id = F.modelo; S.foraModels = (S.foraModels || []).filter((x) => x.id !== id); deleteDoc(uref('fora', id)).catch(() => {}); F.modelo = null; F.nome = ''; F.delOk = false; render(); toast('Modelo apagado.'); },
  fporc: (el) => { S.fora.cfg.porc = +el.dataset.v; render(); },
  ftipo: (el) => { S.fora.cfg.tipo = el.dataset.v; render(); },
  fstep: (el) => { const c = S.fora.cfg, k = el.dataset.k, d = +el.dataset.d; if (k === 'peso') c.peso = Math.max(100, Math.min(2000, c.peso + d * 20)); else c[k] = Math.max(k === 'qtd' ? 1 : 0, Math.min(20, c[k] + d)); render(); },
  fxis: (el) => {
    const x = S.fora.cfg.xis, id = el.dataset.id; x[id] = !x[id];
    if (x[id] && id === 'frango') x.coracao = false;
    if (x[id] && id === 'coracao') x.frango = false;
    if (x[id] && id === 'tudo') { x.bacon = false; x.calabresa = false; x.dupla = false; }
    if (x[id] && ['bacon', 'calabresa', 'dupla'].includes(id)) x.tudo = false;
    render();
  },
  fhamb: (el) => { const c = S.fora.cfg; c.hb = { ...hbOf(c) }; c.hb[el.dataset.id] = !c.hb[el.dataset.id]; render(); },
  fext: (el) => { const x = S.fora.cfg.extras; x[el.dataset.id] = !x[el.dataset.id]; render(); },
  fsalada: () => { S.fora.cfg.salada = !S.fora.cfg.salada; render(); },
  fsalvar: () => { S.fora.salvar = !S.fora.salvar; render(); if (S.fora.salvar) setTimeout(() => document.querySelector('[data-ff="nome"]')?.focus(), 50); },
  fsave: () => foraSave()
};
/* ---------- conectar ao Claude ----------
   O Claude abre este app com #claude=<pedido>. A pessoa aprova aqui, já logada, e o app manda
   o login para o conector (mcp/worker.js), que só lê os dados dela. */
function vClaude() {
  const c = S.claude || {};
  return `<div class="pad col g14" style="padding-bottom:40px">
    <div class="row g12"><button class="icon" data-act="claudeno" aria-label="Recusar">${I.back}</button><span class="h1 grow" style="font-size:22px">Conectar ao Claude</span></div>
    <div class="card col g12">
      <span class="b">O Claude quer ler seus dados do Prato</span>
      <span class="sm" style="line-height:1.5">Se você permitir, o Claude poderá <b>consultar</b>:</span>
      <span class="sm" style="line-height:1.7">• seu perfil e suas metas<br>• o que você registrou em cada dia<br>• seu histórico de peso</span>
      <span class="sm" style="line-height:1.5"><b>Somente leitura:</b> o Claude não consegue registrar, editar nem apagar nada, e não vê os dados de outras pessoas da família. Você pode desconectar quando quiser em Perfil.</span>
    </div>
    ${alertHtml(['a-w', 'Só permita se foi você', 'Toque em Permitir apenas se você acabou de pedir essa conexão no Claude. Se recebeu este link de alguém, toque em Recusar.'])}
    <div class="row g10"><button class="btn sec" data-act="claudeno" ${c.busy ? 'disabled' : ''}>Recusar</button><button class="btn pri grow" data-act="claudeok" ${c.busy ? 'disabled' : ''}>${c.busy ? '<span class="spin"></span> Conectando…' : 'Permitir'}</button></div>
  </div>`;
}
async function claudeAnswer(approve) {
  const c = S.claude; if (!c || c.busy) return;
  c.busy = true; render();
  try {
    const body = { req: c.req, approve };
    if (approve) body.refreshToken = fb.auth.currentUser && fb.auth.currentUser.refreshToken;
    const r = await fetch(MCP_URL + '/authorize/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    try { sessionStorage.removeItem('prato_claude'); } catch (e) {}
    if (j.redirect && /^https:\/\/(claude\.ai|claude\.com)\//.test(j.redirect)) { location.href = j.redirect; return; }
    S.claude = null; S.view = 'hoje'; toast(j.error || 'Não consegui conectar. Tente de novo pelo Claude.'); render();
  } catch (e) { c.busy = false; toast('Sem conexão. Tente de novo.'); render(); }
}
function vReceita() {
  const R = S.rec; if (!R) return vRegistrar();
  const { tot, raw, total, per } = recTotals(R);
  const pt = per && +R.portion > 0 ? { kcal: per.kcal * R.portion / 100, p: per.p * R.portion / 100, c: per.c * R.portion / 100, f: per.f * R.portion / 100 } : null;
  return `<div class="pad col g14" style="padding-bottom:40px">
    <div class="row g12"><button class="icon" data-act="rback" aria-label="Voltar">${I.back}</button><span class="h1 grow" style="font-size:22px">${R.id ? 'Editar receita' : 'Nova receita'}</span></div>
    <div class="card col g10"><label class="field"><span>Nome da receita</span><input data-rcf="name" value="${esc(R.name)}" placeholder="Ex.: Nhoque à bolonhesa"></label></div>
    <div class="col g10"><span class="h2">1. Ingredientes</span>
      <span class="xs mut" style="line-height:1.45">Pese cada ingrediente antes de cozinhar e adicione aqui.</span>
      <input class="search" id="rq" placeholder="Buscar ingrediente (ex.: nhoque, patinho moído)" value="${esc(R.q)}" autocomplete="off">
      ${R.results.length ? `<div class="card" style="padding:4px 16px">${R.results.map((f, i) => resRow(f, 'rres', i)).join('')}</div>` : R.q ? '<span class="sm mut">Nada na TACO nem na base da família.</span>' : ''}
      ${R.q.length >= 3 ? `<span class="h3">Open Food Facts ${R.offLoading ? '<span class="spin" style="display:inline-block;width:14px;height:14px;vertical-align:middle"></span>' : ''}</span>${R.off.length ? `<div class="card" style="padding:4px 16px">${R.off.map((f, i) => resRow(f, 'roff', i)).join('')}</div>` : R.offLoading ? '' : '<span class="sm mut">Nenhum produto com tabela completa.</span>'}` : ''}
      ${R.q ? '' : `<div class="row g8"><input class="search" id="rtxt" placeholder="Ou escreva: 500g nhoque, 400g carne moída" value="${esc(R.text)}"><button class="btn" data-act="rparse" style="min-width:76px;flex-shrink:0">Adicionar</button></div>`}
      ${R.items.length ? `<div class="card" style="padding:4px 16px">${R.items.map((x) => `<div class="item" data-ak="${x.id}"><span class="grow col g4"><span class="b sm">${esc(x.name)}</span><span class="row g6"><span class="badge">${esc(x.src)}</span><span class="xs mut" data-rk="${x.id}">${nf(x.per.kcal * x.grams / 100)} kcal</span></span></span>
        <span class="row g4"><input class="num" type="number" inputmode="decimal" step="${x.uo ? 0.5 : 1}" data-rg="${x.id}" value="${x.uo ? x.grams / 100 : x.grams}"><span class="xs mut b">${x.uo ? 'un.' : 'g'}</span></span>
        <button class="icon" style="width:34px;height:34px;background:none;color:var(--rt)" data-act="rrm" data-id="${x.id}" aria-label="Remover ${esc(x.name)}">✕</button></div>`).join('')}</div>
      <span class="sm mut b">${R.items.length} ${R.items.length === 1 ? 'ingrediente' : 'ingredientes'} · ${nf(raw)} g crus · ${nf(tot.kcal)} kcal no total</span>` : ''}
    </div>
    <div class="col g10"><span class="h2">2. Peso da receita pronta</span>
      <div class="card col g10">
        <label class="field"><span>Peso total pronto (g)</span><input type="number" inputmode="decimal" data-rcf="total" value="${esc(R.total)}" placeholder="Ex.: 1850"></label>
        <span class="xs mut" style="line-height:1.45">Pese tudo depois de pronto: a água que evapora ou que o nhoque absorve muda o peso. Dica: pese a panela vazia antes e desconte.</span>
        ${!R.total && raw > 0 ? `<button class="btn sm sec" data-act="rsum">Usar a soma dos ingredientes (${nf(raw)} g)</button>` : ''}
      </div></div>
    <div class="col g10"><span class="h2">3. Porção</span>
      <div class="card col g10">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label class="field"><span>Porção padrão (g)</span><input type="number" inputmode="decimal" data-rcf="portion" value="${esc(R.portion)}" placeholder="Opcional"></label>
          <label class="field"><span>Ou: rende quantas porções?</span><input type="number" inputmode="numeric" data-rcf="nport" value="${esc(R.nport)}" placeholder="Ex.: 6"></label>
        </div>
        <span class="xs mut" style="line-height:1.45">Na hora de comer, você ajusta as gramas do seu prato.</span>
      </div></div>
    ${per ? `<div class="card col g8" style="background:var(--ink);color:#fff"><div class="row between"><span class="sm" style="color:#C9CDD2">A cada 100 g</span><span style="font-size:22px;font-weight:800">${nf(per.kcal)} kcal</span></div><span class="sm" style="color:#C9CDD2">${nf(per.p, 1)} P · ${nf(per.c, 1)} C · ${nf(per.f, 1)} G</span>${pt ? `<span class="sm b" style="color:#7FD6A3">Porção de ${nf(R.portion)} g: ${nf(pt.kcal)} kcal · ${nf(pt.p)} P · ${nf(pt.c)} C · ${nf(pt.f)} G</span>` : ''}</div>` : ''}
    ${per && (per.kcal > 1000 || per.p > 100 || per.c > 100 || per.f > 100) ? alertHtml(['a-w', 'Confira o peso final', 'Os valores por 100 g ficaram impossíveis: o peso pronto parece pequeno demais para esses ingredientes.']) : ''}
    <button class="btn pri" data-act="rsave">Salvar receita</button>
    ${R.id ? `<button class="btn ghost" data-act="rdel" style="color:var(--rt)">${R.confirmDel ? 'Toque de novo para apagar a receita' : 'Apagar receita'}</button>` : ''}
    <span class="xs mut" style="line-height:1.45;text-align:center">A receita aparece para toda a família. Só quem criou pode editar.</span>
  </div>`;
}
// os 10 últimos alimentos registrados (sem repetir), com a quantidade usada da última vez
function recentFoods() {
  const out = [], seen = new Set(), t = today();
  for (const d of Object.keys(S.days).filter((k) => k <= t).sort().reverse()) {
    const list = S.days[d] || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]; if (!e || !e.per || e.planned) continue;
      const k = norm(e.name); if (seen.has(k)) continue; seen.add(k);
      out.push({ key: 'h' + k, name: e.name, per: e.per, src: e.src || 'TACO', ...(e.uo ? { uo: true } : {}), last: e.grams, n: k });
      if (out.length >= 10) return out;
    }
  }
  return out;
}
function histRow(f, i) {
  return `<div class="item"><span class="grow col g4"><span class="b sm">${esc(f.name)}</span><span class="row g6"><span class="badge">${esc(f.src)}</span><span class="xs mut">última vez: ${f.uo ? nf(f.last / 100, 1) + ' un.' : nf(f.last) + ' g'} · ${nf(f.per.kcal * f.last / 100)} kcal</span></span></span><button class="icon" style="background:var(--g);color:#fff;width:40px;height:40px" data-act="histadd" data-i="${i}" aria-label="Adicionar ${esc(f.name)}">${I.plus}</button></div>`;
}
function resRow(f, kind, i) {
  return `<div class="item"><span class="grow col g4"><span class="b sm">${esc(f.name)}</span><span class="row g6"><span class="badge">${esc(f.src)}</span><span class="xs mut">${nf(f.per.kcal)} kcal · ${nf(f.per.p, 1)} P · ${nf(f.per.c, 1)} C · ${nf(f.per.f, 1)} G ${f.uo ? '/unidade' : '/100 g'}</span></span></span><button class="icon" style="background:var(--g);color:#fff;width:40px;height:40px" data-act="${kind}add" data-i="${i}" aria-label="Adicionar ${esc(f.name)}">${I.plus}</button></div>`;
}
function draftRow(x) {
  if (!x.food) return `<div class="swr">${swBtn('d', x.id, x.raw)}<div class="item" data-ak="${x.id}"><span class="grow col g4"><span class="b sm">“${esc(x.raw)}”</span><span class="xs" style="color:var(--rt);font-weight:600">Não encontrei. Use a busca para escolher o alimento.</span></span><button class="btn sm sec" data-act="drm" data-id="${x.id}">Remover</button></div></div>`;
  const t = sumE([{ per: x.food.per, grams: x.grams }]);
  const alts = x.alts.length > 1 ? `<select class="alt" data-dalt="${x.id}">${x.alts.map((a, i) => `<option value="${i}" ${a.key === x.food.key ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>` : `<span class="b sm">${esc(x.food.name)}</span>`;
  return `<div class="swr">${swBtn('d', x.id, x.food.name)}<div class="item" data-ak="${x.id}" style="align-items:flex-start"><button class="toggle" style="width:24px;height:24px;border-radius:7px;padding:0;align-items:center;justify-content:center;background:${x.on ? 'var(--g)' : '#CDD1CB'};color:#fff;margin-top:2px" data-act="don" data-id="${x.id}" aria-label="Incluir" aria-pressed="${x.on}">${x.on ? I.check : ''}</button>
    <span class="grow col g4">${alts}<span class="row g6" style="flex-wrap:wrap"><span class="badge">${esc(x.food.src)}</span><span class="xs mut">${nf(t.p)} P · ${nf(t.c)} C · ${nf(t.f)} G</span></span>${x.est ? `<span class="xs" style="color:#8A5300;font-weight:600">Quantidade estimada — confira</span>` : ''}</span>
    <span class="col g4" style="align-items:flex-end"><span class="row g4"><input class="num" type="number" inputmode="decimal" step="${x.food.uo ? 0.5 : 1}" data-dg="${x.id}" value="${x.food.uo ? x.grams / 100 : x.grams}"><span class="xs mut b">${x.food.uo ? 'un.' : 'g'}</span></span><span class="xs mut b" data-dk="${x.id}">${nf(t.kcal)} kcal</span></span></div></div>`;
}
// botão de excluir que aparece ao arrastar o item para a esquerda
function swBtn(k, id, name) { return `<button class="swdel" data-act="swdel" data-k="${k}" data-id="${id}" tabindex="-1" aria-label="Excluir ${esc(name || '')}">${I.trash}<span>Excluir</span></button>`; }
function camCtl() {
  const o = S.reg.camOpt; if (!o) return '';
  const zs = o.zooms.length > 1 ? `<div class="seg" style="flex:1;grid-template-columns:repeat(${o.zooms.length},1fr)">${o.zooms.map((z) => `<button class="${o.zoom === z ? 'on' : ''}" data-act="camzoom" data-z="${z}">${z}×</button>`).join('')}</div>` : '';
  const ln = o.lenses.length > 1 ? `<button class="btn sm sec" data-act="camlens">Trocar lente (${o.lenses.indexOf(o.cur) + 1}/${o.lenses.length})</button>` : '';
  const fc = o.focus ? `<div class="row g10" style="align-items:center"><span class="xs mut b">Foco</span><input type="range" class="grow" data-camfocus min="${o.focus.min}" max="${o.focus.max}" step="${o.focus.step}" value="${o.focus.val ?? o.focus.min}" aria-label="Foco manual"><button class="btn sm ${o.focus.val == null ? 'pri' : 'sec'}" data-act="camauto">Auto</button></div>` : '';
  return zs || ln || fc ? `<div class="col g8">${zs || ln ? `<div class="row g10" style="align-items:center">${zs}${ln}</div>` : ''}${fc}</div>` : '';
}
function vLabel() {
  const L = S.reg.label || (S.reg.label = { barcode: '', name: '', brand: '', portion: '', per: { kcal: '', p: '', c: '', f: '' }, status: 'idle', eat: '' });
  const v = (k) => L.per[k] === '' || L.per[k] == null ? '' : L.per[k];
  const calc = (+L.per.c || 0) * 4 + (+L.per.p || 0) * 4 + (+L.per.f || 0) * 9;
  const okC = L.per.kcal && Math.abs(calc - L.per.kcal) / L.per.kcal <= 0.15;
  return `<div class="col g12">
    ${S.reg.camKilled ? alertHtml(['a-w', 'O Android fechou o Prato enquanto a câmera estava aberta', 'Isso acontece quando falta memória no celular. Tire a foto da tabela com o app de câmera normal e depois toque em “Escolher foto da galeria”.']) : ''}
    ${S.reg.cam === 'label' ? `<div class="scanwrap"><video id="cam" class="lab" playsinline muted data-act="camtap"></video></div>
    ${camCtl()}
    <span class="xs mut" style="text-align:center;line-height:1.45">Afaste o celular (uns 30 cm) e use o zoom para a tabela encher a tela: de perto a câmera não foca. Toque na imagem para focar.</span>
    <div class="row g10"><button class="btn sec" data-act="camstop">Cancelar</button><button class="btn pri grow" data-act="snaplabel" ${S.reg.snapping ? 'disabled' : ''}>${S.reg.snapping ? '<span class="spin"></span> Focando…' : 'Tirar foto'}</button></div>`
    : `<button class="btn" style="display:flex;align-items:center;justify-content:center;gap:8px" data-act="labelcam">${I.label} Fotografar tabela nutricional</button>
    <label class="btn sec" style="display:flex;align-items:center;justify-content:center">Escolher foto da galeria<input type="file" accept="image/*" data-act-change="ocr" style="display:none"></label>
    <span class="xs mut" style="line-height:1.45">Dica: fotografe só a tabela, reta, sem reflexo, ocupando a tela toda.</span>`}
    ${L.status === 'reading' ? `<div class="row g10 sm mut"><span class="spin"></span>Lendo o rótulo… ${L.progress ? nf(L.progress * 100) + '%' : ''}</div>` : ''}
    ${L.status === 'read' ? alertHtml([L.got === 4 && !L.kcalCalc ? 'a-b' : 'a-w', L.got === 4 ? 'Rótulo lido' : 'Li ' + L.got + ' de 4 valores', (L.got === 4 ? 'Valores por 100 g (base: ' + esc(L.basis) + '). ' : 'Complete os campos vazios olhando a embalagem. ') + (L.kcalCalc ? 'As calorias NÃO foram lidas: o número abaixo é só uma estimativa pelos macros. ' : '') + 'Confira cada número com a embalagem antes de salvar.']) : ''}
    ${L.raw ? `<details class="xs mut"><summary>Ver texto que o app leu</summary><pre style="white-space:pre-wrap;font-size:11px">${esc(L.raw)}</pre></details>` : ''}
    <div class="card col g10">
      <label class="field"><span>Produto</span><input data-lf="name" value="${esc(L.name)}" placeholder="Ex.: Granola tradicional"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label class="field"><span>Marca</span><input data-lf="brand" value="${esc(L.brand)}"></label>
        <label class="field"><span>Código de barras</span><input data-lf="barcode" inputmode="numeric" value="${esc(L.barcode)}"></label>
        <label class="field"><span>Porção (g)</span><input type="number" inputmode="decimal" data-lf="portion" value="${esc(L.portion)}"></label>
        <label class="field"><span>Kcal / 100 g</span><input type="number" inputmode="decimal" data-lp="kcal" value="${v('kcal')}"></label>
        <label class="field"><span>Carboidratos / 100 g</span><input type="number" inputmode="decimal" data-lp="c" value="${v('c')}"></label>
        <label class="field"><span>Proteínas / 100 g</span><input type="number" inputmode="decimal" data-lp="p" value="${v('p')}"></label>
        <label class="field"><span>Gorduras totais / 100 g</span><input type="number" inputmode="decimal" data-lp="f" value="${v('f')}"></label>
        <label class="field"><span>Quanto comeu (g)</span><input type="number" inputmode="decimal" data-lf="eat" value="${esc(L.eat || L.portion || '')}"></label>
      </div>
      ${L.per.kcal && !L.kcalCalc ? alertHtml(okC ? ['a-g', 'Conferência automática', 'Carboidrato×4 + proteína×4 + gordura×9 = ' + nf(calc) + ' kcal, bate com os ' + nf(L.per.kcal) + ' kcal do rótulo.'] : ['a-w', 'Os números não batem', 'Os macros somam ' + nf(calc) + ' kcal, mas o rótulo diz ' + nf(L.per.kcal) + ' kcal. Confira se algum valor foi lido errado.']) : ''}
      <button class="btn pri" data-act="labelsave">Salvar na base da família e adicionar</button>
    </div></div>`;
}
function vSheet() {
  const s = S.sheet; if (!s) return '';
  let inner = '';
  if (s.type === 'weight') inner = `<span class="h2">Registrar peso</span><span class="sm mut">Em jejum, depois de ir ao banheiro.</span>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="field" style="background:#fff"><span>Peso (kg)</span><input id="wkg" type="number" step="0.1" inputmode="decimal" value="${s.kg ?? ''}"></label><label class="field" style="background:#fff"><span>Data</span><input id="wdate" type="date" value="${s.date}" max="${today()}"></label></div>
    <div class="row g10"><button class="btn sec grow" data-act="close">Cancelar</button><button class="btn pri grow" data-act="wsave">Salvar</button></div>${S.weights[s.date] != null ? `<button class="btn ghost" data-act="wdel">Apagar registro deste dia</button>` : ''}`;
  if (s.type === 'edit') { const e = dayEntries(S.date).find((x) => x.id === s.id); if (!e) return '';
    inner = `<span class="h2">${esc(e.name)}</span><span class="sm mut">${esc(e.src)} · ${nf(e.per.kcal)} kcal ${e.uo ? 'por unidade' : '/ 100 g'}</span>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="field" style="background:#fff"><span>Quantidade (${e.uo ? 'unidades' : 'g'})</span><input id="eg" type="number" inputmode="decimal" step="${e.uo ? 0.5 : 1}" value="${e.uo ? e.grams / 100 : e.grams}"></label><label class="field" style="background:#fff"><span>Refeição</span><select id="em">${MEALS.map(([k, l]) => `<option value="${k}" ${e.meal === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="row g10"><button class="btn sec grow" data-act="edel" style="color:var(--rt)">Apagar</button><button class="btn pri grow" data-act="esave">Salvar</button></div>`; }
  return `<div class="sheetbg" data-act="closebg"><div class="sheet col g14" role="dialog" aria-modal="true">${inner}</div></div>`;
}
function vOnboarding() {
  const p = S.pdraft || (S.pdraft = { name: (S.user.displayName || '').split(' ')[0], sex: 'M', age: '', height: '', weight: '', activity: 'moderado', goal: 'perder', rate: 0.5, autoAdjust: true });
  return `<div class="pad col g14" style="padding-bottom:40px"><span class="h1">Bem-vindo ao Prato</span><span class="sm mut">Preencha seus dados para calcular sua meta diária.</span>
    <div class="card col g10"><label class="field"><span>Nome</span><input data-pf="name" value="${esc(p.name)}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="field"><span>Idade</span><input type="number" inputmode="numeric" data-pf="age" value="${p.age}"></label>
    <label class="field"><span>Sexo</span><select data-pf="sex"><option value="M" ${p.sex === 'M' ? 'selected' : ''}>Masculino</option><option value="F" ${p.sex === 'F' ? 'selected' : ''}>Feminino</option></select></label>
    <label class="field"><span>Altura (cm)</span><input type="number" inputmode="numeric" data-pf="height" value="${p.height}"></label>
    <label class="field"><span>Peso (kg)</span><input type="number" step="0.1" inputmode="decimal" data-pf="weight" value="${p.weight}"></label></div>
    <label class="field"><span>Nível de atividade</span><select data-pf="activity">${Object.entries(ACT).map(([k, v]) => `<option value="${k}" ${p.activity === k ? 'selected' : ''}>${v.l}</option>`).join('')}</select></label></div>
    <div class="card col g12"><span class="h3">Objetivo</span><div class="seg" style="grid-template-columns:repeat(3,1fr)">${[['perder', 'Perder peso'], ['manter', 'Manter'], ['ganhar', 'Ganhar massa']].map(([k, l]) => `<button class="${p.goal === k ? 'on' : ''}" data-act="pgoal" data-g="${k}">${l}</button>`).join('')}</div>
    ${p.goal !== 'manter' ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${rateOpts(p.goal).map((r) => `<button class="chip ${p.rate === r ? 'on' : ''} ${risky(p.goal, r) ? 'risk' : ''}" data-act="prate" data-r="${r}">${nf(r, 2).replace(/0$/, '')} kg</button>`).join('')}</div>` : ''}
    ${risky(p.goal, p.rate) && p.goal !== 'manter' ? alertHtml(['a-w', 'Ritmo acima do ideal', p.goal === 'perder' ? 'Mais de 0,5 kg por semana aumenta o risco de perder massa muscular.' : 'Mais de 0,25 kg por semana tende a acumular mais gordura do que músculo.']) : ''}</div>
    <button class="btn pri" data-act="onbsave">Calcular minha meta</button></div>`;
}
function vGate(kind) {
  const msg = {
    login: ['Prato', 'Contagem de calorias da família.', `<button class="btn pri" data-act="login" style="width:100%">Entrar com Google</button>`],
    invite: ['Você foi convidado', 'Entre com sua conta Google. Seu acesso fica liberado depois que o administrador aprovar. Seu peso e o que você come ficam só com você.', `<button class="btn pri" data-act="login" style="width:100%">Entrar com Google</button>`],
    pending: ['Aguardando aprovação', 'Seu pedido foi enviado ao administrador da família. Assim que for aprovado, esta tela abre o app sozinha.', `<button class="btn sec" data-act="logout">Sair</button>`],
    rejected: ['Acesso não liberado', 'O administrador não aprovou este acesso.', `<button class="btn sec" data-act="logout">Sair</button>`],
    noinvite: ['Precisa de convite', 'Este app é só para a família. Peça um link de convite ao administrador.', `<button class="btn sec" data-act="logout">Sair</button>`],
    badinvite: ['Convite inválido', 'O link expirou ou não existe. Peça um novo ao administrador.', `<button class="btn sec" data-act="logout">Sair</button>`],
    noadmin: ['App ainda não configurado', 'O administrador ainda não entrou pela primeira vez.', `<button class="btn sec" data-act="logout">Sair</button>`],
    setup: ['Falta configurar', 'Preencha o arquivo config.js com os dados do Firebase (veja o README do repositório).', '']
  }[kind];
  return `<div class="center"><div class="logo">${I.logo}</div><span class="h1">${msg[0]}</span><span class="mut" style="line-height:1.5;max-width:320px">${msg[1]}</span>${msg[2]}</div>`;
}
let gate = null;
function render() {
  const ae = document.activeElement; let keep = null;
  if (ae && ae !== document.body) { for (const a of ['id', 'data-pf', 'data-lp', 'data-lf', 'data-dg', 'data-rf', 'data-rg', 'data-rcf', 'data-ff']) { const v = ae.getAttribute(a); if (v) { keep = { sel: a === 'id' ? '#' + v : '[' + a + '="' + v + '"]' }; try { keep.s = ae.selectionStart; } catch (e) {} break; } } }
  let html;
  if (gate) html = vGate(gate);
  else if (S.loading) html = '<div class="center"><div class="spin"></div></div>';
  else if (!S.profile || !S.profile.age) html = vOnboarding();
  else {
    const v = { hoje: vHoje, progresso: vProgresso, historico: vHistorico, perfil: vPerfil, registrar: vRegistrar, receita: vReceita, claude: vClaude }[S.view] || vHoje;
    html = v() + (!['registrar', 'receita', 'claude'].includes(S.view) ? nav() : '') + vSheet();
  }
  if (S.toast) html += `<div class="toast" role="status">${esc(S.toast)}</div>`;
  // reaproveita o campo em que a pessoa está digitando e o vídeo da câmera:
  // trocar esses elementos interrompe o backspace segurado e faz o teclado perder letras
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const cam = document.getElementById('cam');
  if (cam && S.reg.cam && S.view === 'registrar') { const nv = tmp.querySelector('#cam'); if (nv) nv.replaceWith(cam); }
  let kept = false;
  if (keep && ae && $app.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) {
    const nv = tmp.querySelector(keep.sel);
    if (nv && nv.tagName === ae.tagName && nv.type === ae.type) {
      for (const a of ['placeholder', 'class', 'style', 'min', 'max', 'step']) { const v = nv.getAttribute(a); if (v == null) ae.removeAttribute(a); else if (ae.getAttribute(a) !== v) ae.setAttribute(a, v); }
      nv.replaceWith(ae); kept = true;
    }
  }
  const snap = motionSnap();
  $app.replaceChildren(...tmp.childNodes);
  if (kept) { if (document.activeElement !== ae) ae.focus({ preventScroll: true }); keep = null; }
  if (keep) { const el = $app.querySelector(keep.sel); if (el && document.activeElement !== el) { el.focus(); try { if (keep.s != null) el.setSelectionRange(keep.s, keep.s); } catch (e) {} } }
  motionPlay(snap);
}

/* ---------- movimento ----------
   A tela é redesenhada a cada mudança, então comparamos o antes e o depois
   e animamos só o que mudou. Tudo curto (até ~300 ms) e nada bloqueia o toque. */
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const MGROUPS = ['.seg', '.tabs5', '.days', 'nav.tab'];
let mLast = { scene: null, sheet: null, toast: '' };
const sceneKey = () => (gate ? 'gate' : S.loading ? 'load' : S.view + '|' + S.date + '|' + (S.view === 'registrar' ? S.reg.mode : '') + '|' + (S.histTab || ''));
function motionSnap() {
  const m = {}, n = {}, k = new Set(), g = {};
  $app.querySelectorAll('[data-am]').forEach((el) => { m[el.dataset.am] = +el.dataset.av; });
  $app.querySelectorAll('[data-an]').forEach((el) => { n[el.dataset.an] = +el.dataset.anv; });
  $app.querySelectorAll('[data-ak]').forEach((el) => k.add(el.dataset.ak));
  MGROUPS.forEach((sel) => $app.querySelectorAll(sel).forEach((grp, i) => {
    const a = grp.querySelector(':scope > .on, :scope > .sel'); if (!a) return;
    const gr = grp.getBoundingClientRect(), r = a.getBoundingClientRect(); g[sel + i] = { x: r.left - gr.left, w: r.width };
  }));
  const sheet = $app.querySelector('.sheetbg'), toastEl = $app.querySelector('.toast');
  const tg = [...$app.querySelectorAll('.toggle > i')].map((i) => i.parentElement.classList.contains('on'));
  return { m, n, k, g, tg, sheet: sheet && sheet.cloneNode(true), toastEl: toastEl && toastEl.cloneNode(true), scene: mLast.scene };
}
function ghostOut(node, anims) {
  // o elemento que saiu da tela ganha uma cópia que anima a saída e some
  node.style.pointerEvents = 'none'; document.body.appendChild(node);
  const a = anims(node); Promise.all(a.map((x) => x.finished)).catch(() => {}).then(() => node.remove());
}
function tween(el, from, to, suf) {
  const t0 = performance.now(), d = 450;
  const step = (t) => { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = nf(from + (to - from) * e) + (suf || ''); if (p < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
let mSwipe = false; // troca de dia pelo gesto: sem cascata de entrada, os números e o anel deslizam do dia anterior
function motionPlay(o) {
  const swiping = mSwipe; mSwipe = false;
  const scene = sceneKey(), entering = scene !== o.scene && !swiping, sheetType = S.sheet ? S.sheet.type : null;
  mLast.scene = scene;
  if (reduceMotion() || !$app.animate) { mLast.sheet = sheetType; mLast.toast = S.toast; return; }
  // 1. troca de tela: o conteúdo sobe de leve, em cascata curta
  if (entering && o.scene) {
    const blocks = [...$app.querySelectorAll('.pad > *, .center > *')].filter((el) => el.getBoundingClientRect().top < innerHeight).slice(0, 8);
    blocks.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: Math.min(i, 5) * 28, easing: EASE, fill: 'backwards' }));
  }
  // 2. anel e barras deslizam do valor anterior para o novo
  $app.querySelectorAll('[data-am]').forEach((el) => {
    const to = +el.dataset.av, from = o.m[el.dataset.am] != null && !entering ? o.m[el.dataset.am] : entering && o.scene ? 0 : null;
    if (from == null || from === to || !isFinite(from) || !isFinite(to)) return;
    const prop = el.dataset.am === 'ring' ? 'strokeDasharray' : el.dataset.ap || 'width';
    const fmt = (v) => prop === 'strokeDasharray' ? v + ' 314' : prop === 'height' ? v + 'px' : v + '%';
    el.animate([{ [prop]: fmt(from) }, { [prop]: fmt(to) }], { duration: entering ? 650 : 500, delay: entering ? 80 : 0, easing: EASE, fill: 'backwards' });
  });
  $app.querySelectorAll('[data-an]').forEach((el) => {
    const to = +el.dataset.anv, from = !entering ? o.n[el.dataset.an] : null;
    if (from != null && from !== to && isFinite(from) && isFinite(to)) tween(el, from, to, el.dataset.asuf);
  });
  // 3. itens novos na lista aparecem suavemente
  if (!entering && !swiping) $app.querySelectorAll('[data-ak]').forEach((el) => {
    if (!o.k.has(el.dataset.ak)) el.animate([{ opacity: 0, transform: 'translateY(-6px)', background: 'var(--gl)' }, { opacity: 1, transform: 'none', background: 'transparent' }], { duration: 420, easing: EASE });
  });
  // 4. seleção desliza entre as opções (abas, dias, barra inferior)
  MGROUPS.forEach((sel) => $app.querySelectorAll(sel).forEach((grp, i) => {
    if (entering && sel !== 'nav.tab' && !(sel === '.days' && S.view === 'hoje')) return;
    const prev = o.g[sel + i], a = grp.querySelector(':scope > .on, :scope > .sel'); if (!prev || !a) return;
    const gr = grp.getBoundingClientRect(), r = a.getBoundingClientRect(), dx = prev.x - (r.left - gr.left);
    if (Math.abs(dx) < 1) return;
    try { a.animate([{ transform: `translateX(${dx}px) scaleX(${prev.w / r.width})` }, { transform: 'none' }], { duration: 300, easing: EASE, pseudoElement: '::before' }); } catch (e) {}
  }));
  // chaves liga/desliga: a bolinha corre para o outro lado
  if (!entering) [...$app.querySelectorAll('.toggle > i')].forEach((i, idx) => { const on = i.parentElement.classList.contains('on'); if (o.tg[idx] != null && o.tg[idx] !== on) i.animate([{ transform: `translateX(${on ? -20 : 20}px)` }, { transform: 'none' }], { duration: 220, easing: EASE }); });
  // 5. folha inferior: sobe ao abrir, desce ao fechar
  const sh = $app.querySelector('.sheetbg');
  if (sh && sheetType !== mLast.sheet && !o.sheet) {
    sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    sh.firstElementChild.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: EASE });
  } else if (!sh && o.sheet) {
    ghostOut(o.sheet, (n) => [n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }), n.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 240, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' })]);
  }
  mLast.sheet = sheetType;
  // 6. aviso (toast): entra subindo, sai desbotando
  const te = $app.querySelector('.toast');
  if (te && S.toast !== mLast.toast) te.animate([{ opacity: 0, transform: 'translate(-50%, 12px) scale(.97)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 260, easing: EASE });
  else if (!te && o.toastEl) ghostOut(o.toastEl, (n) => [n.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, 6px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' })]);
  mLast.toast = S.toast;
}

/* ---------- eventos ---------- */
const A = {
  ...FORA_ACT,
  go: (el) => go(el.dataset.v),
  reg: () => openReg(null, S.date),
  regmeal: (el) => openReg(el.dataset.m, S.date),
  date: async (el) => { S.date = el.dataset.d; await ensureDay(S.date); render(); },
  week: async (el) => { S.date = addDays(S.date, +el.dataset.n); const ws = weekStart(S.date); await loadRangeIfNeeded(ws, addDays(ws, 6)); render(); },
  pweek: async (el) => { S.progWeek = addDays(S.progWeek, +el.dataset.n); await loadRangeIfNeeded(S.progWeek, addDays(S.progWeek, 6)); render(); },
  openday: async (el) => { S.date = el.dataset.d; await ensureDay(S.date); go('hoje'); },
  htab: (el) => { S.histTab = el.dataset.t; render(); },
  edit: (el) => { const e = dayEntries(S.date).find((x) => x.id === el.dataset.id); if (e && foraEst(e) && foraEdit(e)) return; S.sheet = { type: 'edit', id: el.dataset.id }; render(); },
  esave: async () => { const e = dayEntries(S.date).find((x) => x.id === S.sheet.id); e.grams = Math.max(0, +document.getElementById('eg').value || 0) * (e.uo ? 100 : 1); e.meal = document.getElementById('em').value; S.sheet = null; render(); await saveDay(S.date); },
  edel: async () => { S.days[S.date] = dayEntries(S.date).filter((x) => x.id !== S.sheet.id); S.sheet = null; render(); await saveDay(S.date); },
  ate: async (el) => { const e = dayEntries(S.date).find((x) => x.id === el.dataset.id); e.planned = false; render(); await saveDay(S.date); },
  close: () => { S.sheet = null; render(); },
  closebg: (el, ev) => { if (ev.target === el) { S.sheet = null; render(); } },
  weight: (el) => { const d = el.dataset.d || today(); S.sheet = { type: 'weight', date: d, kg: S.weights[d] ?? curWeight() }; render(); },
  wsave: async () => { const kg = parseFloat(String(document.getElementById('wkg').value).replace(',', '.')); const d = document.getElementById('wdate').value || today(); if (!(kg > 20 && kg < 400)) { toast('Peso inválido.'); return; } S.sheet = null; render(); await saveWeight(d, Math.round(kg * 10) / 10); toast('Peso registrado.'); render(); },
  wdel: async () => { const d = S.sheet.date; delete S.weights[d]; S.sheet = null; render(); await deleteDoc(uref('weights', d)); },
  mode: (el) => { if (S.reg.cam) stopCam(); S.reg.mode = el.dataset.m; render(); if (S.reg.mode === 'buscar') setTimeout(() => document.getElementById('q')?.focus(), 50); },
  voice: () => toggleVoice(),
  parse: () => { const t = document.getElementById('txt').value; S.reg.text = t; const r = parseFoods(t); if (!r.length) toast('Não entendi nenhum alimento.'); S.reg.draft.push(...r); render(); },
  histadd: (el) => { const f = (S.reg.recent || [])[+el.dataset.i]; if (!f) return; addDraft(f, f.last, false); toast('Adicionado com a quantidade da última vez. Ajuste se precisar.'); },
  resadd: (el) => { const f = S.reg.results[+el.dataset.i]; addDraft(f, unitGrams(f), true); toast(f.uo ? 'Adicionado à lista (1 unidade).' : 'Adicionado à lista. Ajuste as gramas.'); },
  offadd: (el) => { const f = S.reg.off[+el.dataset.i]; addDraft(f, f.serving || 100, true); toast('Adicionado à lista. Ajuste as gramas.'); },
  scan: () => openCam('scan'),
  labelcam: () => openCam('label'),
  camzoom: async (el) => { const o = S.reg.camOpt, t = camTrack(), z = +el.dataset.z; if (!o || !t) return; try { await t.applyConstraints({ advanced: [{ zoom: z }] }); o.zoom = z; } catch (e) {} render(); },
  camlens: () => { const o = S.reg.camOpt; if (!o || o.lenses.length < 2) return; const i = (o.lenses.indexOf(o.cur) + 1) % o.lenses.length; openCam(S.reg.cam || 'label', o.lenses[i]); },
  camauto: async () => { const o = S.reg.camOpt, t = camTrack(); if (!o || !o.focus || !t) return; o.focus.val = null; try { await t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {} render(); },
  snaplabel: () => snapLabel(),
  snapcode: () => snapCode(),
  camtap: (el, e) => { const r = el.getBoundingClientRect(); if (e && e.clientX != null) camFocusAt(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))).then((ok) => { if (ok) toast('Focando…'); }); },
  camstop: () => stopCam(),
  dclear: () => { S.reg.draft = []; S.reg.transcript = ''; render(); },
  codego: () => lookupCode(document.getElementById('code').value),
  don: (el) => { const x = S.reg.draft.find((d) => d.id === el.dataset.id); x.on = !x.on; render(); },
  swdel: (el) => {
    const row = el.closest('.swr'), k = el.dataset.k, id = el.dataset.id; rOpen = null;
    const done = async () => {
      if (k === 'e') { S.days[S.date] = dayEntries(S.date).filter((x) => x.id !== id); render(); await saveDay(S.date); }
      else { S.reg.draft = S.reg.draft.filter((d) => d.id !== id); render(); }
    };
    if (!row || reduceMotion()) { done(); return; }
    const h = row.offsetHeight, it = row.querySelector('.item');
    if (it) { it.style.transition = 'transform .16s ' + EASE; it.style.transform = 'translate3d(-100%,0,0)'; }
    row.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 220, delay: 90, easing: EASE, fill: 'forwards' }).finished.then(done, done);
  },
  drm: (el) => { S.reg.draft = S.reg.draft.filter((d) => d.id !== el.dataset.id); render(); },
  recnew: () => newRec(),
  recedit: (el) => { const r = S.recipes.find((x) => x.id === el.dataset.id); if (r) newRec(r); },
  recadd: (el) => { const f = S.shared.find((x) => x.id === el.dataset.id); if (!f) return; addDraft(f, f.serving || 200, !f.serving); toast(f.serving ? 'Porção adicionada. Ajuste as gramas se precisar.' : 'Adicionado à lista. Ajuste as gramas do seu prato.'); },
  rback: () => { S.rec = null; go('registrar'); },
  rresadd: (el) => { const f = S.rec.results[+el.dataset.i]; recAdd(f, f.uo ? 100 : unitGrams(f)); },
  roffadd: (el) => { const f = S.rec.off[+el.dataset.i]; recAdd(f, f.serving || 100); },
  rrm: (el) => { S.rec.items = S.rec.items.filter((x) => x.id !== el.dataset.id); render(); },
  rparse: () => { const t = document.getElementById('rtxt').value; rawCtx = true; let r; try { r = parseFoods(t); } finally { rawCtx = false; } const ok = r.filter((x) => x.food); if (!ok.length) { toast('Não entendi nenhum ingrediente. Use a busca.'); return; } ok.forEach((x) => S.rec.items.push({ id: rid(), name: x.food.name, per: { kcal: +x.food.per.kcal || 0, p: +x.food.per.p || 0, c: +x.food.per.c || 0, f: +x.food.per.f || 0 }, src: x.food.src || 'TACO', grams: Math.round(x.grams), ...(x.food.uo ? { uo: true } : {}) })); S.rec.text = ''; render(); const miss = r.length - ok.length; toast(ok.length + (ok.length === 1 ? ' ingrediente adicionado' : ' ingredientes adicionados') + (miss ? '; ' + miss + ' não encontrado(s), use a busca' : '') + '. Confira as gramas.'); },
  rsum: () => { S.rec.total = Math.round(recTotals(S.rec).raw); render(); },
  rsave: () => recSave(),
  rdel: () => { if (!S.rec.confirmDel) { S.rec.confirmDel = true; render(); return; } recDelete(); },
  savecombo: () => { S.reg.saveCombo = !S.reg.saveCombo; render(); },
  combo: (el) => { const c = S.combos.find((x) => x.id === el.dataset.id); c.items.forEach((it) => S.reg.draft.push({ id: rid(), raw: it.name, alts: [{ key: 'c' + rid(), name: it.name, per: it.per, src: it.src, uo: !!it.uo }], food: { key: 'c', name: it.name, per: it.per, src: it.src, uo: !!it.uo }, grams: it.grams, est: false, on: true })); render(); },
  confirm: async () => {
    const r = S.reg; const sel = r.draft.filter((x) => x.on && x.food);
    if (r.saveCombo) {
      const name = (r.comboName || '').trim() || mealName(r.meal) + ' salvo';
      const c = { name, items: sel.map((x) => ({ name: x.food.name, grams: x.grams, per: x.food.per, src: x.food.src, ...(x.food.uo ? { uo: true } : {}) })) };
      const id = rid(); S.combos.push({ id, ...c }); setDoc(uref('combos', id), c);
    }
    await addEntries(sel, r.meal, r.date);
    S.date = r.date; toast(sel.length + (sel.length === 1 ? ' item registrado' : ' itens registrados') + ' em ' + mealName(r.meal) + '.'); go('hoje');
  },
  labelsave: async () => {
    const L = S.reg.label; if (!L.name || [L.per.kcal, L.per.p, L.per.c, L.per.f].some((v) => v === '' || v == null || isNaN(+v))) { toast('Preencha nome, calorias, carboidratos, proteínas e gorduras.'); return; } const per = { kcal: +L.per.kcal, p: +L.per.p, c: +L.per.c, f: +L.per.f };
    const id = L.barcode ? L.barcode.replace(/\D/g, '') : rid();
    const data = { name: L.name.trim(), brand: (L.brand || '').trim(), barcode: L.barcode || '', per, serving: +L.portion || null, src: 'Rótulo', by: S.user.uid, at: Timestamp.now() };
    await setDoc(doc(fb.db, 'foods', id), data);
    const name = data.name + (data.brand ? ' · ' + data.brand : '');
    const food = { key: 'f' + id, id, name, per, src: 'Base da família', barcode: data.barcode, serving: data.serving, n: norm(name) };
    S.shared = [...S.shared.filter((f) => f.id !== id), food];
    addDraft(food, +L.eat || +L.portion || 100); S.reg.label = null; toast('Salvo na base da família.');
  },
  pgoal: (el) => { const p = S.pdraft; p.goal = el.dataset.g; p.rate = p.goal === 'ganhar' ? 0.25 : p.goal === 'perder' ? 0.5 : 0; render(); },
  prate: (el) => { S.pdraft.rate = +el.dataset.r; render(); },
  psave: async () => { const p = S.pdraft; const wChanged = +p.weight !== +curWeight(); await saveProfile({ ...p }); if (wChanged && p.weight > 0) await saveWeight(today(), +p.weight); S.pdraft = null; toast('Perfil salvo.'); render(); },
  onbsave: async () => { const p = S.pdraft; if (!(p.name && +p.age > 0 && +p.height > 0 && +p.weight > 0)) { toast('Preencha nome, idade, altura e peso.'); return; } ['age', 'height', 'weight'].forEach((k) => { p[k] = +p[k]; }); p.adjust = 0; S.pdraft = null; await saveProfile(p); await saveWeight(today(), p.weight); render(); },
  sugapply: async () => { await applySuggestion(); S.pdraft = null; render(); },
  sugdismiss: async () => { const s = suggestion(); if (s) await saveProfile({ dismissWeek: s.week }); render(); },
  kmode: (el) => { S.pdraft.kcalMode = el.dataset.k; if (el.dataset.k === 'manual' && !(+S.pdraft.manualKcal > 0)) S.pdraft.manualKcal = targets(S.pdraft).auto; render(); },
  autoadj: async () => { await saveProfile({ autoAdjust: !S.profile.autoAdjust }); if (S.pdraft) S.pdraft.autoAdjust = S.profile.autoAdjust; render(); },
  notif: async () => { await enableReminder(); render(); },
  notiflater: () => { try { localStorage.setItem('prato_notif_later', String(Date.now() + 3 * 864e5)); } catch (e) {} render(); },
  claudeoff: async () => { await saveProfile({ mcpRevokedAt: Date.now() }); toast('Claude desconectado. Para usar de novo, conecte pelo Claude.'); },
  claudeok: () => claudeAnswer(true),
  claudeno: () => claudeAnswer(false),
  notifoff: async () => { await saveProfile({ reminder: false }); S.pdraft = null; toast('Lembrete desativado.'); render(); },
  invite: async () => {
    const code = (crypto.getRandomValues(new Uint32Array(3))).reduce((a, n) => a + n.toString(36), '').slice(0, 14);
    await setDoc(doc(fb.db, 'invites', code), { createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() + 7 * 864e5), by: S.user.uid });
    S.inviteLink = location.origin + location.pathname + '?convite=' + code; render();
  },
  share: async () => { try { await navigator.share({ title: 'Convite para o Prato', text: 'Entre no Prato, nosso app de calorias da família:', url: S.inviteLink }); } catch (e) {} },
  copy: async () => { try { await navigator.clipboard.writeText(S.inviteLink); toast('Link copiado.'); } catch (e) { toast('Não consegui copiar.'); } },
  mapprove: async (el) => { await updateDoc(doc(fb.db, 'members', el.dataset.u), { status: 'approved' }); await loadMembers(); toast('Acesso aprovado.'); },
  mreject: async (el) => { await updateDoc(doc(fb.db, 'members', el.dataset.u), { status: 'rejected' }); await loadMembers(); },
  reload: () => location.reload(),
  login: async () => { try { await signInWithPopup(fb.auth, new GoogleAuthProvider()); } catch (e) { toast('Não foi possível entrar: ' + (e.code || e.message)); } },
  logout: async () => { await signOut(fb.auth); location.href = location.pathname; }
};
// Ao abrir o app de câmera, o Android pode fechar o Prato para liberar memória.
// Antes de sair, liberamos o leitor de texto e marcamos a tela; se o app reabrir, voltamos para ela.
const PENDKEY = 'prato_cam_pendente';
/* ---------- arrastar um alimento para a esquerda mostra "Excluir" ---------- */
const SWW = 92;
let rs = null, rOpen = null;
function rowTo(it, x, anim) {
  it.style.transition = anim ? 'transform .22s ' + EASE : 'none';
  it.style.transform = x ? `translate3d(${x}px,0,0)` : '';
}
function rowClose(anim = true) { if (rOpen && rOpen.isConnected) { const it = rOpen.querySelector('.item'); if (it) rowTo(it, 0, anim); rOpen.classList.remove('open'); } rOpen = null; }
document.addEventListener('touchstart', (ev) => {
  rs = null;
  const row = ev.target.closest('.swr');
  if (rOpen && rOpen !== row) rowClose();
  if (!row || ev.touches.length !== 1 || ev.target.closest('.swdel,input,select,textarea')) return;
  const t = ev.touches[0];
  if (t.clientX < 20 || t.clientX > window.innerWidth - 20) return; // gesto de voltar do Android
  rs = { row, it: row.querySelector('.item'), x: t.clientX, y: t.clientY, base: row === rOpen ? -SWW : 0, off: 0, lock: null, raf: 0 };
}, { passive: true });
document.addEventListener('touchmove', (ev) => {
  if (!rs || !rs.it) return;
  const t = ev.touches[0], dx = t.clientX - rs.x, dy = t.clientY - rs.y;
  if (rs.lock == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) rs.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
  if (rs.lock !== 'x') return;
  let x = rs.base + dx;
  if (x > 0) x = 0;
  if (x < -SWW) x = -SWW - (-SWW - x) * 0.3; // resistência depois do botão
  rs.off = x; rs.row.classList.add('open');
  if (!rs.raf) rs.raf = requestAnimationFrame(() => { if (!rs) return; rs.raf = 0; rowTo(rs.it, rs.off, false); });
}, { passive: true });
function rowEnd() {
  if (!rs) return;
  const r = rs; rs = null; if (r.raf) cancelAnimationFrame(r.raf);
  if (r.lock !== 'x' || !r.it) return;
  const open = r.off < -SWW * 0.45;
  rowTo(r.it, open ? -SWW : 0, true);
  if (open) { rOpen = r.row; r.row.classList.add('open'); if (navigator.vibrate) navigator.vibrate(6); }
  else { r.row.classList.remove('open'); if (rOpen === r.row) rOpen = null; }
  r.row.dataset.swiped = String(Date.now()); // o toque que terminou o arrasto não deve abrir a edição
}
document.addEventListener('touchend', rowEnd, { passive: true });
document.addEventListener('touchcancel', rowEnd, { passive: true });
// com o item aberto, tocar nele só fecha; logo depois de arrastar, ignora o clique
document.addEventListener('click', (ev) => {
  const row = ev.target.closest('.swr');
  if (!row || ev.target.closest('.swdel')) return;
  if (row === rOpen || Date.now() - (+row.dataset.swiped || 0) < 350) { ev.preventDefault(); ev.stopPropagation(); if (row === rOpen) rowClose(); }
}, true);

/* ---------- arrastar para o lado troca o dia (tela Hoje) ----------
   O conteúdo acompanha o dedo; ao soltar, sai para o lado, o dia novo entra pelo outro lado
   e o anel/números deslizam do dia anterior. Os dias vizinhos são carregados antes, para não travar. */
let sw = null, swBusy = false;
const swEl = () => $app.querySelector('.pad');
function swSet(el, x) { el.style.transform = x ? `translate3d(${x}px,0,0)` : ''; }
async function swipeDay(dir, from) {
  swBusy = true;
  const nd = addDays(S.date, dir), load = ensureDay(nd).catch(() => {});
  let el = swEl(); const rm = reduceMotion();
  if (el && !rm) {
    const a = el.animate([{ transform: `translate3d(${from}px,0,0)`, opacity: 1 }, { transform: `translate3d(${-dir * 90}px,0,0)`, opacity: 0 }], { duration: 120, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    swSet(el, 0);
    await Promise.all([a.finished.catch(() => {}), load]);
  } else await load;
  mSwipe = true; S.date = nd; render();
  el = swEl();
  if (el && !rm) el.animate([{ transform: `translate3d(${dir * 70}px,0,0)`, opacity: 0 }, { transform: 'translate3d(0,0,0)', opacity: 1 }], { duration: 230, easing: EASE });
  if (navigator.vibrate) navigator.vibrate(8);
  swBusy = false;
  ensureDay(addDays(nd, dir)).catch(() => {});
}
document.addEventListener('touchstart', (ev) => {
  sw = null;
  if (swBusy || S.view !== 'hoje' || S.sheet || gate || S.loading || ev.touches.length !== 1) return;
  const t = ev.touches[0];
  // perto da borda é o gesto de voltar do Android; campos e controles também ficam de fora
  if (t.clientX < 28 || t.clientX > window.innerWidth - 28) return;
  if (ev.target.closest('input,select,textarea,.sheet,[data-noswipe],.swr')) return;
  sw = { x: t.clientX, y: t.clientY, dx: 0, lock: null, raf: 0 };
  ensureDay(addDays(S.date, 1)).catch(() => {}); ensureDay(addDays(S.date, -1)).catch(() => {});
}, { passive: true });
document.addEventListener('touchmove', (ev) => {
  if (!sw) return;
  const t = ev.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (sw.lock == null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
    sw.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
    if (sw.lock === 'x') { sw.base = dx; const el = swEl(); if (el) el.style.willChange = 'transform'; }
  }
  if (sw.lock !== 'x' || reduceMotion()) return;
  sw.dx = (dx - Math.sign(dx) * 10) * 0.55;
  if (!sw.raf) sw.raf = requestAnimationFrame(() => { if (!sw) return; sw.raf = 0; const el = swEl(); if (el) swSet(el, sw.dx); });
}, { passive: true });
function swEnd(ev, cancel) {
  if (!sw) return;
  const s0 = sw; sw = null; if (s0.raf) cancelAnimationFrame(s0.raf);
  const el = swEl(); if (el) el.style.willChange = '';
  if (s0.lock !== 'x') return;
  const t = ev.changedTouches && ev.changedTouches[0], dx = t ? t.clientX - s0.x : 0, dy = t ? t.clientY - s0.y : 0;
  if (!cancel && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) { swipeDay(dx < 0 ? 1 : -1, s0.dx); return; }
  if (el) { swSet(el, 0); if (s0.dx && !reduceMotion()) el.animate([{ transform: `translate3d(${s0.dx}px,0,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: 200, easing: EASE }); }
}
document.addEventListener('touchend', (ev) => swEnd(ev, false), { passive: true });
document.addEventListener('touchcancel', (ev) => swEnd(ev, true), { passive: true });

document.addEventListener('click', (ev) => {
  const f = ev.target;
  if (f.matches && f.matches('input[type=file][data-act-change="ocr"]')) {
    try { sessionStorage.setItem(PENDKEY, JSON.stringify({ t: Date.now(), meal: S.reg.meal, date: S.reg.date, cam: f.hasAttribute('capture') })); } catch (e) {}
    if (ocrWorker) { try { ocrWorker.terminate(); } catch (e) {} ocrWorker = null; }
  }
}, true);
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const fn = A[el.dataset.act]; if (fn) { if (el.tagName === 'BUTTON' || el.tagName === 'A') ev.preventDefault(); fn(el, ev); }
});
let qTimer = null;
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.hasAttribute && el.hasAttribute('data-camfocus')) { const o = S.reg.camOpt, t = camTrack(); if (o && o.focus && t) { o.focus.val = +el.value; t.applyConstraints({ advanced: [{ focusMode: 'manual', focusDistance: o.focus.val }] }).catch(() => {}); } return; }
  if (el.id === 'q') {
    S.reg.q = el.value; S.reg.offErr = false; S.reg.results = searchLocal(el.value, 10); render();
    clearTimeout(qTimer);
    if (el.value.trim().length >= 3) { S.reg.offLoading = true; qTimer = setTimeout(async () => { const q = S.reg.q; try { const r = await offSearch(q); if (q === S.reg.q) S.reg.off = r; } catch (e) { S.reg.off = []; S.reg.offErr = true; } S.reg.offLoading = false; render(); }, 900); }
    else { S.reg.off = []; S.reg.offLoading = false; }
    return;
  }
  if (el.id === 'txt') { S.reg.text = el.value; return; }
  if (el.id === 'rq' && S.rec) {
    const R = S.rec; R.q = el.value; rawCtx = true; R.results = searchLocal(el.value, 8); rawCtx = false; render();
    clearTimeout(qTimer);
    if (el.value.trim().length >= 3) { R.offLoading = true; qTimer = setTimeout(async () => { const q = R.q; try { const r = await offSearch(q); if (S.rec === R && q === R.q) R.off = r; } catch (e) { R.off = []; } R.offLoading = false; if (S.rec === R) render(); }, 900); }
    else { R.off = []; R.offLoading = false; }
    return;
  }
  if (el.id === 'rtxt' && S.rec) { S.rec.text = el.value; return; }
  if (el.dataset.rg && S.rec) { const x = S.rec.items.find((d) => d.id === el.dataset.rg); if (!x) return; x.grams = Math.max(0, +el.value || 0) * (x.uo ? 100 : 1); const k = $app.querySelector('[data-rk="' + x.id + '"]'); if (k) k.textContent = nf(x.per.kcal * x.grams / 100) + ' kcal'; return; }
  if (el.dataset.rcf && S.rec) { const k = el.dataset.rcf; S.rec[k] = k === 'name' ? el.value : (el.value === '' ? '' : +el.value); if (k === 'nport' && +el.value > 0 && +S.rec.total > 0) { S.rec.portion = Math.round(S.rec.total / +el.value); const pe = $app.querySelector('[data-rcf="portion"]'); if (pe) pe.value = S.rec.portion; } if (k === 'portion') S.rec.nport = ''; return; }
  if (el.id === 'code') { S.reg.manualCode = el.value; return; }
  if (el.dataset.dg) { const x = S.reg.draft.find((d) => d.id === el.dataset.dg); x.grams = Math.max(0, +el.value || 0) * (x.food && x.food.uo ? 100 : 1); x.est = false; const k = $app.querySelector('[data-dk="' + x.id + '"]'); if (k && x.food) k.textContent = nf(x.food.per.kcal * x.grams / 100) + ' kcal'; return; }
  if (el.dataset.rf === 'comboName') { S.reg.comboName = el.value; return; }
  if (el.dataset.ff === 'nome') { S.fora.nome = el.value; return; }
  if (el.dataset.lf) { S.reg.label[el.dataset.lf] = el.value; return; }
  if (el.dataset.lp) { S.reg.label.per[el.dataset.lp] = el.value === '' ? '' : +el.value; return; }
  if (el.dataset.pf) { const k = el.dataset.pf; S.pdraft[k] = ['age', 'height', 'weight', 'target', 'manualKcal'].includes(k) ? (el.value === '' ? '' : +el.value) : el.value; return; }
});
document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.dg || el.dataset.lp || el.dataset.lf || el.dataset.pf || el.dataset.rg || (el.dataset.rcf && el.dataset.rcf !== 'name')) { setTimeout(render, 0); return; }
  if (el.dataset.dalt) { const x = S.reg.draft.find((d) => d.id === el.dataset.dalt); const nf2 = x.alts[+el.value]; if (!!nf2.uo !== !!x.food.uo) x.grams = Math.round(unitGrams(nf2)); x.food = nf2; render(); return; }
  if (el.dataset.rf === 'meal') { S.reg.meal = el.value; return; }
  if (el.dataset.rf === 'date') { S.reg.date = el.value || today(); await ensureDay(S.reg.date); render(); return; }
  if (el.dataset.actChange === 'ocr') { try { sessionStorage.removeItem(PENDKEY); } catch (e) {} }
  if (el.dataset.actChange === 'ocr' && el.files[0]) { const f = el.files[0]; el.value = ''; readLabel(f); return; }
  if (el.dataset.actChange === 'barphoto' && el.files[0]) { const f = el.files[0]; el.value = ''; scanPhoto(f); return; }
});

/* ---------- início ---------- */
async function loadMembers() {
  if (!S.admin) return;
  const s = await getDocs(collection(fb.db, 'members'));
  S.membersAll = s.docs.map((d) => ({ uid: d.id, ...d.data() })); render();
}
async function start() {
  if (window.top !== window.self) { $app.innerHTML = '<div class="center"><span class="h2">Abra o Prato pelo endereço oficial.</span></div>'; return; }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const cm = location.hash.match(/^#claude=([A-Za-z0-9_-]{20,100})$/);
  if (cm) { try { sessionStorage.setItem('prato_claude', JSON.stringify({ req: cm[1], t: Date.now() })); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); }
  const inv = new URLSearchParams(location.search).get('convite');
  if (inv) localStorage.setItem('prato_convite', inv);
  if (!configured()) { gate = 'setup'; render(); return; }
  initFb();
  let unsubMember = null;
  onAuthStateChanged(fb.auth, async (user) => {
    S.user = user; if (unsubMember) { unsubMember(); unsubMember = null; }
    if (!user) { gate = localStorage.getItem('prato_convite') ? 'invite' : 'login'; render(); return; }
    gate = null; S.loading = true; render();
    try {
      const st = await resolveAccess();
      if (st !== 'ok') {
        gate = st; render();
        if (st === 'pending') unsubMember = onSnapshot(doc(fb.db, 'members', user.uid), (s) => { if (s.data()?.status === 'approved') location.reload(); else if (s.data()?.status === 'rejected') { gate = 'rejected'; render(); } });
        return;
      }
      localStorage.removeItem('prato_convite');
      if (location.search) history.replaceState(null, '', location.pathname + location.hash);
      await loadData();
      S.loading = false;
      loadMembers();
      maybeAutoAdjust();
      if (location.hash === '#peso') { S.sheet = { type: 'weight', date: today(), kg: curWeight() }; history.replaceState(null, '', location.pathname); }
      try { const c = JSON.parse(sessionStorage.getItem('prato_claude') || 'null'); if (c && Date.now() - c.t < 14 * 60000 && S.profile) { S.claude = { req: c.req, busy: false }; S.view = 'claude'; } else sessionStorage.removeItem('prato_claude'); } catch (e) {}
      syncReminder();
      try {
        const p = JSON.parse(sessionStorage.getItem(PENDKEY) || 'null'); sessionStorage.removeItem(PENDKEY);
        if (p && Date.now() - p.t < 15 * 60000) {
          S.view = 'registrar'; S.reg.mode = 'rotulo'; if (p.meal) S.reg.meal = p.meal; if (p.date) S.reg.date = p.date;
          if (p.cam) S.reg.camKilled = true;
        }
      } catch (e) {}
      render();
    } catch (e) { console.error(e); S.loading = false; gate = null; $app.innerHTML = '<div class="center"><span class="h2">Erro ao carregar</span><span class="sm mut">' + esc(e.message) + '</span><button class="btn" data-act="reload">Tentar de novo</button></div>'; }
  });
}
window.addEventListener('hashchange', () => { if (location.hash === '#peso' && S.profile) { S.sheet = { type: 'weight', date: today(), kg: curWeight() }; history.replaceState(null, '', location.pathname); render(); } });
start();

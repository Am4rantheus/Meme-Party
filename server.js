'use strict';
/*
  Meme-Party – ein "Make it Meme"-Klon für das lokale Schulnetzwerk.
  Eine einzige Datei, keine npm-Abhängigkeiten. Start:  node server.js [Port]
  Voraussetzung: Node.js 16+ (getestet mit Node 22).

  Enthält die QR-Code-Bibliothek "qrcode-generator" (Version 1.4.4)
  von Kazuhiko Arase, MIT-Lizenz, eingebettet für den Offline-Betrieb.
*/

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const MAX_PLAYERS = 30;
// Als gepacktes Programm (pkg) zeigt __dirname auf ein virtuelles Abbild;
// dann liegen die Vorlagen neben der Programmdatei (oder unter $MEME_DIR).
const APP_DIR = process.pkg ? path.dirname(process.execPath) : __dirname;
const MEME_DIR = process.env.MEME_DIR || path.join(APP_DIR, 'memes');
const RATE_SECONDS = 10;          // Zeit zum Bewerten pro Meme
const MEME_RESULT_SECONDS = 5;    // Einblendung der Punkte pro Meme
const ROUND_RESULT_SECONDS = 14;  // Runden-Ergebnisanzeige
const ROOM_TTL_MS = 4 * 60 * 60 * 1000;

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml'
};

/* ---------------------------------------------------------------- */
/* Beispieldatei: Vorlagen werden beim ersten Start erzeugt.        */
/* Eigene Bilder einfach in den Ordner "memes" legen.               */
/* ---------------------------------------------------------------- */
const SAMPLE_MEMES = {
  'beispiel-1-schueler-schlaeft.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#fdf6e3"/><rect x="60" y="330" width="360" height="24" rx="6" fill="#c9a36b"/><rect x="95" y="354" width="22" height="90" fill="#8d6e42"/><rect x="363" y="354" width="22" height="90" fill="#8d6e42"/><rect x="150" y="290" width="150" height="40" rx="8" fill="#3a6ea5"/><circle cx="215" cy="270" r="30" fill="#ffe0bd"/><path d="M205 278 q10 8 20 0" stroke="#333" stroke-width="3" fill="none"/><ellipse cx="330" cy="250" rx="55" ry="34" fill="#fff"/><rect x="180" y="238" width="16" height="12" rx="3" fill="#fff"/><text x="315" y="245" font-family="Arial" font-size="30" fill="#888">Z z z</text><path d="M330 214 l0 -26 m14 14 l-28 0" stroke="#888" stroke-width="4" stroke-linecap="round"/><text x="240" y="70" font-family="Impact, Arial" font-size="26" fill="#b3a58c" text-anchor="middle" opacity="0.65">Unterricht, Minute 42</text></svg>',
  'beispiel-2-heft-brennt.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#f4f4f9"/><rect x="150" y="250" width="180" height="130" rx="6" fill="#fff" stroke="#333" stroke-width="4"/><line x1="240" y1="250" x2="240" y2="380" stroke="#333" stroke-width="3"/><line x1="160" y1="290" x2="230" y2="290" stroke="#9aa0b4" stroke-width="3"/><line x1="160" y1="320" x2="230" y2="320" stroke="#9aa0b4" stroke-width="3"/><line x1="250" y1="290" x2="320" y2="290" stroke="#9aa0b4" stroke-width="3"/><path d="M180 250 q-20 -50 10 -70 q-5 35 15 40 q-2 -45 30 -60 q-8 40 12 55 q0 -30 28 -42 q-14 40 5 77 z" fill="#ff7a2e"/><path d="M215 250 q-10 -30 8 -40 q0 22 12 26 q2 -22 16 -30 q-6 22 4 44 z" fill="#ffb02e"/><rect x="150" y="388" width="180" height="14" rx="4" fill="#d9d9e3"/><text x="240" y="70" font-family="Impact, Arial" font-size="26" fill="#b0b0c0" text-anchor="middle" opacity="0.65">Hausaufgaben</text></svg>',
  'beispiel-3-handy-unterm-tisch.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#eef4f7"/><rect x="70" y="300" width="340" height="22" rx="6" fill="#c9a36b"/><rect x="100" y="322" width="20" height="110" fill="#8d6e42"/><rect x="360" y="322" width="20" height="110" fill="#8d6e42"/><rect x="150" y="330" width="52" height="90" rx="8" fill="#222"/><rect x="158" y="342" width="36" height="60" rx="3" fill="#7ec8ff"/><circle cx="176" cy="412" r="4" fill="#555"/><circle cx="330" cy="200" r="34" fill="#ffe0bd"/><circle cx="330" cy="240" r="6" fill="#333"/><rect x="316" y="246" width="28" height="54" rx="12" fill="#3a6ea5"/><path d="M316 262 q-70 10 -110 40" stroke="#3a6ea5" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M206 302 l-14 -18 m14 18 l-20 -4" stroke="#3a6ea5" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M316 262 q-60 40 -130 30" stroke="#3a6ea5" stroke-width="14" fill="none" stroke-linecap="round"/><ellipse cx="200" cy="330" rx="46" ry="16" fill="#fff" stroke="#888" stroke-width="3"/><text x="330" y="120" font-family="Impact, Arial" font-size="24" fill="#b0b0c0" text-anchor="middle" opacity="0.65">Kein WLAN …</text></svg>',
  'beispiel-4-gruppenarbeit.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#f7f4ee"/><rect x="90" y="290" width="300" height="120" rx="10" fill="#fff" stroke="#333" stroke-width="4"/><circle cx="150" cy="180" r="26" fill="#ffe0bd"/><rect x="136" y="208" width="28" height="52" rx="10" fill="#3a6ea5"/><circle cx="240" cy="180" r="26" fill="#ffe0bd"/><rect x="226" y="208" width="28" height="52" rx="10" fill="#7a3a95"/><circle cx="330" cy="180" r="26" fill="#ffe0bd"/><rect x="316" y="208" width="28" height="52" rx="10" fill="#2e8b57"/><path d="M124 236 q26 14 52 0" stroke="#3a6ea5" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M214 236 q26 14 52 0" stroke="#7a3a95" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M366 220 q30 -10 44 -46 m-10 12 q16 -6 22 -18" stroke="#2e8b57" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M310 240 l40 30 m0 -30 l-40 30" stroke="#888" stroke-width="4" stroke-linecap="round"/><rect x="310" y="196" width="40" height="14" rx="6" fill="#c8922a"/><text x="240" y="70" font-family="Impact, Arial" font-size="26" fill="#b0b0c0" text-anchor="middle" opacity="0.65">Gruppenarbeit</text></svg>',
  'beispiel-5-rennender-schueler.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#eaf6ee"/><rect x="0" y="420" width="480" height="60" fill="#9db8a5"/><circle cx="260" cy="130" r="30" fill="#ffe0bd"/><path d="M252 160 q4 8 16 0" stroke="#333" stroke-width="3" fill="none"/><path d="M260 162 L250 240 L222 300" stroke="#3a6ea5" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M260 240 L306 274" stroke="#3a6ea5" stroke-width="14" stroke-linecap="round"/><path d="M252 300 L288 368" stroke="#3a6ea5" stroke-width="14" stroke-linecap="round"/><path d="M252 300 L200 356" stroke="#3a6ea5" stroke-width="14" stroke-linecap="round"/><rect x="204" y="170" width="52" height="70" rx="10" fill="#c85a2a"/><rect x="60" y="180" width="30" height="6" rx="3" fill="#b0b0c0"/><rect x="40" y="220" width="60" height="6" rx="3" fill="#b0b0c0"/><rect x="70" y="260" width="40" height="6" rx="3" fill="#b0b0c0"/><text x="250" y="80" font-family="Impact, Arial" font-size="26" fill="#8aa895" text-anchor="middle" opacity="0.7">7:58 Uhr</text></svg>',
  'beispiel-6-lehrer-kaffee.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#fbf3e4"/><rect x="60" y="60" width="360" height="220" rx="8" fill="#2e5d3b"/><path d="M90 100 l300 140" stroke="#fff" stroke-width="4" opacity="0.5"/><path d="M90 150 l300 120" stroke="#fff" stroke-width="3" opacity="0.4"/><path d="M120 240 q30 -30 60 0 q30 -40 60 -10 q20 -20 40 10" stroke="#fff" stroke-width="5" fill="none" opacity="0.8"/><circle cx="200" cy="350" r="32" fill="#ffe0bd"/><path d="M168 358 q32 20 64 0" stroke="#333" stroke-width="5" fill="none"/><rect x="184" y="382" width="32" height="60" rx="12" fill="#5a4a7a"/><rect x="260" y="330" width="56" height="66" rx="8" fill="#fff" stroke="#333" stroke-width="4"/><path d="M316 342 q34 8 0 30" stroke="#333" stroke-width="4" fill="none"/><path d="M300 350 l10 14 l-10 14 m-14 0 l-6 -14 l6 -14" stroke="#6b4f2a" stroke-width="4" fill="none"/><text x="288" y="428" font-family="Impact, Arial" font-size="20" fill="#a08c6a" text-anchor="middle">Kaffee Nr. 4</text></svg>',
  'beispiel-7-uhr-starrer.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#f2f2f7"/><circle cx="240" cy="150" r="110" fill="#fff" stroke="#333" stroke-width="8"/><circle cx="240" cy="150" r="6" fill="#333"/><line x1="240" y1="150" x2="240" y2="80" stroke="#333" stroke-width="7" stroke-linecap="round"/><line x1="240" y1="150" x2="290" y2="150" stroke="#333" stroke-width="5" stroke-linecap="round"/><text x="240" y="290" font-family="Impact, Arial" font-size="30" fill="#c00" text-anchor="middle">14:59</text><circle cx="160" cy="390" r="28" fill="#ffe0bd"/><circle cx="150" cy="386" r="6" fill="#fff"/><circle cx="170" cy="386" r="6" fill="#fff"/><circle cx="151" cy="386" r="3" fill="#333"/><circle cx="171" cy="386" r="3" fill="#333"/><ellipse cx="160" cy="402" rx="7" ry="5" fill="#333"/><rect x="146" y="418" width="28" height="44" rx="10" fill="#2e6da4"/><path d="M138 372 q-8 -14 4 -22" stroke="#7ec8ff" stroke-width="4" fill="none"/></svg>',
  'beispiel-8-klassenarbeit.svg':
'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#f6f2ef"/><rect x="110" y="240" width="260" height="190" rx="6" fill="#fff" stroke="#333" stroke-width="4"/><line x1="130" y1="290" x2="300" y2="290" stroke="#bbb" stroke-width="3"/><line x1="130" y1="320" x2="300" y2="320" stroke="#bbb" stroke-width="3"/><line x1="130" y1="350" x2="300" y2="350" stroke="#bbb" stroke-width="3"/><text x="340" y="345" font-family="Impact, Arial" font-size="52" fill="#c0392b" text-anchor="middle">?</text><circle cx="240" cy="140" r="40" fill="#ffe0bd"/><circle cx="226" cy="132" r="9" fill="#fff"/><circle cx="254" cy="132" r="9" fill="#fff"/><circle cx="226" cy="132" r="4" fill="#333"/><circle cx="254" cy="132" r="4" fill="#333"/><ellipse cx="240" cy="162" rx="10" ry="14" fill="#333"/><rect x="216" y="182" width="48" height="58" rx="14" fill="#3a6ea5"/></svg>'
};

function ensureMemes() {
  try { fs.mkdirSync(MEME_DIR, { recursive: true }); } catch (e) {}
  let files = [];
  try { files = fs.readdirSync(MEME_DIR); } catch (e) { return; }
  if (!files.some(f => MIME[path.extname(f).toLowerCase()])) {
    for (const [name, svg] of Object.entries(SAMPLE_MEMES)) {
      try { fs.writeFileSync(path.join(MEME_DIR, name), svg); } catch (e) {}
    }
    console.log('Beispiel-Vorlagen in "' + MEME_DIR + '" erstellt.');
  }
}
ensureMemes();

function listTemplates() {
  let a = [];
  try { a = fs.readdirSync(MEME_DIR); } catch (e) { return []; }
  const sel = loadSelection();
  const files = a.filter(f => MIME[path.extname(f).toLowerCase()] && sel[f.replace(/\.[^.]+$/, '')] !== false).sort();
  return files.map(f => {
    const base = f.replace(/\.[^.]+$/, '');
    const meta = a.includes(base + '.json')
      ? loadMeta(base)
      : { boxes: DEFAULT_BOXES, defaults: null };
    return { file: f, boxes: meta.boxes, defaults: meta.defaults };
  });
}

/* Textboxen: Standard ist der klassische obere/untere Text. Vorlagen mit
   gleichnamiger Beigabedatei (Bildendung ersetzt durch .json, etwa
   "001-drake.jpg" -> "001-drake.json") verwenden eigene Positionen:
   { "boxes": [{ "x": 51, "y": 1, "w": 48, "h": 48 }] }
   x/y/w/h in Prozent der Bildgröße; y von oben. "texts" (optional) füllt die
   Eingabefelder vor – bewusst NICHT automatisch gesetzt, sondern nur dann,
   wenn die Lehrkraft einen Text manuell einträgt, der im Bild eingebrannt
   ist. Der Schriftstil ist bewusst vereinheitlicht: große weiße Impact-Schrift
   in Großbuchstaben mit dünnem schwarzem Rand für besseren Kontrast;
   Position, Größe und Ausrichtung folgen der Vorlage. */
const DEFAULT_BOXES = [
  { x: 2, y: 2.5, w: 96, h: 15, size: 70, caps: true, align: 'center', valign: 'top', color: '#ffffff', stroke: '#000000', font: 'impact', rotation: 0 },
  { x: 2, y: 78, w: 96, h: 20, size: 70, caps: true, align: 'center', valign: 'top', color: '#ffffff', stroke: '#000000', font: 'impact', rotation: 0 }
];

function sanitizeBoxes(boxes) {
  if (!Array.isArray(boxes)) return DEFAULT_BOXES;
  const out = [];
  for (const b of boxes.slice(0, 6)) {
    if (!b || typeof b !== 'object') continue;
    out.push({
      x: clamp(Number(b.x) || 0, 0, 100),
      y: clamp(Number(b.y) || 0, 0, 100),
      w: clamp(Number(b.w) || 20, 1, 100),
      h: clamp(Number(b.h) || 10, 1, 100),
      size: clamp(Number(b.size) || 100, 10, 200),
      caps: true,
      align: ['left', 'center', 'right'].includes(b.align) ? b.align : 'center',
      valign: ['top', 'middle'].includes(b.valign) ? b.valign : 'top',
      color: '#ffffff',
      stroke: '#000000',
      font: 'impact',
      rotation: clamp(Number(b.rotation) || 0, -90, 90)
    });
  }
  return out.length ? out : DEFAULT_BOXES;
}

function sanitizeDefaults(texts, boxes) {
  if (!Array.isArray(texts)) return null;
  const out = [];
  for (let i = 0; i < boxes.length; i++) {
    out.push(texts[i] === undefined ? '' : String(texts[i]).slice(0, 80));
  }
  return out.some(s => s.trim()) ? out : null;
}

function loadMeta(baseName) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(MEME_DIR, baseName + '.json'), 'utf8'));
    const boxes = sanitizeBoxes(j && j.boxes);
    return { boxes, defaults: sanitizeDefaults(j && j.texts, boxes), name: (j && typeof j.name === 'string' && j.name.trim()) ? j.name.trim() : null };
  } catch (e) { return { boxes: DEFAULT_BOXES, defaults: null, name: null }; }
}

/* Auswahl der Lehrkraft: abgewählte Vorlagen werden im Spiel nicht mehr
   verwendet. Die Auswahl wird in der Datei ".auswahl.json" im Vorlagen-
   ordner gespeichert und bleibt über Neustarts hinweg erhalten. */
const SEL_FILE = path.join(MEME_DIR, '.auswahl.json');

function loadSelection() {
  try {
    const j = JSON.parse(fs.readFileSync(SEL_FILE, 'utf8'));
    return j && typeof j === 'object' ? j : {};
  } catch (e) { return {}; }
}

function saveSelection(sel) {
  try { fs.writeFileSync(SEL_FILE, JSON.stringify(sel, null, 1) + '\n'); } catch (e) { /* Datei nicht schreibbar */ }
}

function templateEnabled(base) {
  return loadSelection()[base] !== false;
}

/* Vorlagen für den Testmodus: alle, inklusive abgewählter. */
function listAllTemplates() {
  let a = [];
  try { a = fs.readdirSync(MEME_DIR); } catch (e) { return []; }
  const sel = loadSelection();
  return a.filter(f => MIME[path.extname(f).toLowerCase()]).sort().map(f => {
    const base = f.replace(/\.[^.]+$/, '');
    const meta = a.includes(base + '.json')
      ? loadMeta(base)
      : { boxes: DEFAULT_BOXES, defaults: null, name: null };
    return { file: f, name: meta.name || base, boxes: meta.boxes, enabled: sel[base] !== false };
  });
}

/* ---------------------------------------------------------------- */
/* Hilfsfunktionen                                                   */
/* ---------------------------------------------------------------- */
const rooms = new Map();
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function rid() { return crypto.randomBytes(8).toString('hex'); }
function rtoken() { return crypto.randomBytes(16).toString('hex'); }
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[crypto.randomInt(LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
}
function cleanName(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 16);
}
function lanIp() {
  try {
    const ifs = os.networkInterfaces();
    let best = null;
    for (const name of Object.keys(ifs)) {
      for (const i of ifs[name]) {
        if (i.family === 'IPv4' && !i.internal) { best = best || i.address; if (/^192\.168\./.test(i.address)) return i.address; }
      }
    }
    return best || '127.0.0.1';
  } catch (e) { return '127.0.0.1'; }
}
function joinUrlFor(hostHeader, code) {
  let host = String(hostHeader || '').split(',')[0].trim() || ('127.0.0.1:' + PORT);
  let m = /^(.*?)(:\d+)?$/.exec(host);
  let hostname = m[1], port = m[2] || (':' + PORT);
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') hostname = lanIp();
  return 'http://' + hostname + port + '/?room=' + code;
}
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function normSettings(s) {
  s = s || {};
  const allowedTimes = [30, 45, 60, 90, 120, 180, 300];
  return {
    rounds: clamp(Number(s.rounds) || 3, 1, 5),
    time: allowedTimes.includes(Number(s.time)) ? Number(s.time) : 60,
    mode: s.mode === 'mixed' ? 'mixed' : 'same',
    tags: normTags(s.tags === undefined ? s.topics : s.tags)
  };
}

/* Raumtags: kommagetrennte Eingabe oder Feldliste; ohne
   Dubletten, auf 40 Zeichen je Tag und 8 Tags begrenzt. */
function normTags(t) {
  let list = Array.isArray(t) ? t : String(t || '').split(',');
  list = list
    .map(x => String(x).trim().slice(0, 40))
    .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const x of list) {
    const k = x.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(x);
    if (out.length >= 8) break;
  }
  return out;
}

/* ---------------------------------------------------------------- */
/* Raum- und Spiellogik                                              */
/* ---------------------------------------------------------------- */
function createRoom(hostHeader, settings) {
  const code = newCode();
  const room = {
    code,
    joinUrl: joinUrlFor(hostHeader, code),
    hostId: null,
    players: [],
    sse: new Map(),
    phase: 'lobby',
    settings: normSettings(settings),
    round: 0,
    tagOrder: [], roundTag: null,
    memes: [], order: [], rateIndex: -1,
    buddy: {},
    deadline: null, duration: 0,
    timer: null,
    templatePool: [], templateMap: {},
    roundResults: [],
    templateCount: listTemplates().length,
    lastActivity: Date.now()
  };
  rooms.set(code, room);
  return room;
}

function findRoom(code) { return rooms.get(String(code || '').toUpperCase()) || null; }

function addPlayer(room, name, isHost) {
  const existing = room.players.find(p => p.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    // Wiedereinstieg nach Absturz/Standby: nur mit exakt gleichem Namen und nur im laufenden Spiel.
    if (room.phase !== 'lobby' && !existing.connected && name === existing.name) {
      existing.token = rtoken();
      return { p: existing };
    }
    return { error: 'Dieser Nickname ist bereits vergeben. Bitte einen anderen wählen.' };
  }
  if (room.phase !== 'lobby') {
    // Kein Beitritt in laufender Runde mit neuem Namen.
    return { error: 'Das Spiel läuft bereits. Bitte zur nächsten Runde warten.' };
  }
  if (room.players.length >= MAX_PLAYERS) return { error: 'Der Raum ist voll (maximal 30 Spieler).' };
  const p = { id: rid(), token: rtoken(), name, score: 0, isHost: !!isHost, connected: false, submitted: false };
  room.players.push(p);
  if (isHost && !room.hostId) room.hostId = p.id;
  return { p };
}

function removePlayer(room, p) {
  const res = room.sse.get(p.id);
  if (res) { room.sse.delete(p.id); try { res.end(); } catch (e) {} }
  room.players = room.players.filter(x => x.id !== p.id);
  delete room.buddy[p.id];
  for (const m of room.memes) {
    m.votes.up = m.votes.up.filter(x => x !== p.id);
    m.votes.down = m.votes.down.filter(x => x !== p.id);
    m.votes.meh = m.votes.meh.filter(x => x !== p.id);
  }
  room.memes = room.memes.filter(m => m.pid !== p.id);
  room.order = room.order.filter(m => m.pid !== p.id);
  if (room.rateIndex >= room.order.length) room.rateIndex = room.order.length - 1;
  if (room.phase === 'rate' && room.rateIndex < 0) endRound(room);
}

function setDeadline(room, ms) { room.duration = ms; room.deadline = Date.now() + ms; }

function schedule(room, ms, fn) {
  clearTimeout(room.timer);
  room.timer = setTimeout(() => { room.timer = null; try { fn(room); } catch (e) { console.error(e); } }, ms);
}

function writeSse(res, obj) { try { res.write('data: ' + JSON.stringify(obj) + '\n\n'); } catch (e) {} }

function broadcast(room) {
  room.lastActivity = Date.now();
  for (const [pid, res] of room.sse) {
    const p = room.players.find(x => x.id === pid);
    if (p) writeSse(res, stateFor(room, p));
  }
}

function startGame(room) {
  if (room.phase !== 'lobby') return 'Das Spiel läuft bereits.';
  const n = room.players.length;
  if (n < 2) return 'Es müssen mindestens 2 Spieler im Raum sein.';
  room.templateCount = listTemplates().length;
  if (room.templateCount === 0) return 'Keine Meme-Vorlagen gefunden. Bitte Bilder in den Ordner "memes" legen.';
  room.templatePool = shuffle(listTemplates());
  room.tagOrder = shuffle(room.settings.tags);
  for (const p of room.players) p.score = 0;
  room.round = 0;
  nextRound(room);
  return null;
}

function nextRound(room) {
  room.round++;
  if (room.round > room.settings.rounds) {
    room.phase = 'final';
    room.roundTag = null;
    room.deadline = null; room.duration = 0; room.memes = []; room.order = []; room.buddy = {};
    broadcast(room);
    return;
  }
  room.roundTag = room.tagOrder.length
    ? room.tagOrder[(room.round - 1) % room.tagOrder.length]
    : null;
  room.memes = []; room.order = []; room.rateIndex = -1; room.buddy = {}; room.roundResults = [];
  for (const p of room.players) p.submitted = false;
  if (room.settings.mode === 'same') {
    const f = room.templatePool[(room.round - 1) % room.templatePool.length];
    for (const p of room.players) room.templateMap[p.id] = f;
  } else {
    const sp = shuffle(room.templatePool);
    room.players.forEach((p, i) => { room.templateMap[p.id] = sp[i % sp.length]; });
  }
  room.phase = 'caption';
  setDeadline(room, room.settings.time * 1000);
  schedule(room, room.settings.time * 1000, endCaption);
  broadcast(room);
}

function submitCaption(room, p, texts, top, bottom) {
  if (room.phase !== 'caption') return 'Zu spät – die Zeit ist um.';
  if (p.submitted) return null;
  const t = room.templateMap[p.id] || { file: null, boxes: DEFAULT_BOXES };
  if (!Array.isArray(texts)) {
    // Abwärtskompatibilität: top/bottom statt texts-Array
    texts = [top, bottom];
  }
  texts = texts
    .map(s => String(s || '').slice(0, 80))
    .slice(0, t.boxes.length);
  while (texts.length < t.boxes.length) texts.push('');
  if (!texts.some(s => s.trim())) return 'Bitte mindestens einen Text eingeben.';
  p.submitted = true;
  room.memes.push({
    id: rid(), pid: p.id, texts,
    file: t.file, boxes: t.boxes,
    votes: { up: [], down: [], meh: [] },
    score: null
  });
  if (room.players.every(x => !x.connected || x.submitted)) schedule(room, 800, endCaption);
  return null;
}

function endCaption(room) {
  if (room.phase !== 'caption') return;
  room.order = shuffle(room.memes);
  if (room.order.length === 0) { nextRound(room); return; }
  room.rateIndex = -1;
  nextMeme(room);
}

function nextMeme(room) {
  room.rateIndex++;
  if (room.rateIndex >= room.order.length) { endRound(room); return; }
  room.phase = 'rate';
  setDeadline(room, RATE_SECONDS * 1000);
  schedule(room, RATE_SECONDS * 1000, endMeme);
  broadcast(room);
}

function voteKind(m, pid) {
  if (m.votes.up.includes(pid)) return 'up';
  if (m.votes.down.includes(pid)) return 'down';
  if (m.votes.meh.includes(pid)) return 'meh';
  return null;
}

function vote(room, p, memeId, kind) {
  if (room.phase !== 'rate') return null;
  const m = room.order[room.rateIndex];
  if (!m || m.id !== memeId) return null;
  if (m.pid === p.id) return null;
  if (!['up', 'down', 'meh'].includes(kind)) return null;
  for (const k of ['up', 'down', 'meh']) m.votes[k] = m.votes[k].filter(x => x !== p.id);
  m.votes[kind].push(p.id);
  // Vorzeitig weiter, wenn alle aktiven Nicht-Autoren bewertet haben.
  const pending = room.players.some(x => x.connected && x.id !== m.pid && !voteKind(m, x.id));
  if (!pending) schedule(room, 1500, endMeme);
  return null;
}

function setBuddy(room, p, memeId) {
  if (room.phase !== 'rate') return null;
  const m = room.order[room.rateIndex];
  if (!m || m.id !== memeId || m.pid === p.id) return null;
  room.buddy[p.id] = memeId;
  return null;
}

function endMeme(room) {
  if (room.phase !== 'rate') return;
  const m = room.order[room.rateIndex];
  if (!m) { nextMeme(room); return; }
  m.score = clamp(m.votes.up.length * 100 - m.votes.down.length * 100, -1000, 1000);
  room.phase = 'memeResult';
  setDeadline(room, MEME_RESULT_SECONDS * 1000);
  schedule(room, MEME_RESULT_SECONDS * 1000, nextMeme);
  broadcast(room);
}

function endRound(room) {
  clearTimeout(room.timer); room.timer = null;
  for (const m of room.memes) {
    if (m.score === null) {
      m.score = clamp(m.votes.up.length * 100 - m.votes.down.length * 100, -1000, 1000);
    }
    const author = room.players.find(x => x.id === m.pid);
    if (author) author.score += m.score;
  }
  const buddyNames = {};
  for (const [gid, mid] of Object.entries(room.buddy)) {
    const giver = room.players.find(x => x.id === gid);
    const m = room.memes.find(x => x.id === mid);
    if (!giver || !m || m.pid === gid) continue;
    const gain = Math.trunc(m.score / 2);
    giver.score += gain;
    (buddyNames[m.id] = buddyNames[m.id] || []).push({ name: giver.name, gain });
  }
  room.roundResults = room.memes
    .map(m => ({
      name: (room.players.find(x => x.id === m.pid) || { name: '?' }).name,
      texts: m.texts, file: m.file, boxes: m.boxes, score: m.score,
      ups: m.votes.up.length, downs: m.votes.down.length, mehs: m.votes.meh.length
    }))
    .sort((a, b) => b.score - a.score);
  room.phase = 'roundResult';
  setDeadline(room, ROUND_RESULT_SECONDS * 1000);
  schedule(room, ROUND_RESULT_SECONDS * 1000, nextRound);
  broadcast(room);
}

function skip(room) {
  if (room.phase === 'caption') endCaption(room);
  else if (room.phase === 'rate') endMeme(room);
  else if (room.phase === 'memeResult') nextMeme(room);
  else if (room.phase === 'roundResult') nextRound(room);
}

function restart(room) {
  room.phase = 'lobby';
  room.memes = []; room.order = []; room.buddy = {}; room.roundResults = [];
  room.rateIndex = -1; room.round = 0; room.deadline = null; room.duration = 0;
  room.tagOrder = []; room.roundTag = null;
  clearTimeout(room.timer); room.timer = null;
  for (const p of room.players) { p.score = 0; p.submitted = false; }
  room.templateCount = listTemplates().length;
  broadcast(room);
}

/* ---------------------------------------------------------------- */
/* Zustand für einen Spieler                                         */
/* ---------------------------------------------------------------- */
function stateFor(room, p) {
  const st = {
    phase: room.phase,
    round: room.round,
    rounds: room.settings.rounds,
    settings: room.settings,
    code: room.code,
    joinUrl: room.joinUrl,
    hostId: room.hostId,
    templateCount: room.templateCount,
    deadline: room.deadline,
    duration: room.duration,
    you: { id: p.id, name: p.name, score: p.score, submitted: p.submitted, host: p.isHost },
    players: room.players.map(x => ({ id: x.id, name: x.name, score: x.score, connected: x.connected, host: x.isHost })),
    tags: (room.settings.tags || []).slice(0, 8),
    roundTag: room.roundTag
  };
  if (p.isHost) st.canSkip = ['caption', 'rate', 'memeResult', 'roundResult'].includes(room.phase);

  if (room.phase === 'caption') {
    const mine = room.memes.find(m => m.pid === p.id);
    const t = room.templateMap[p.id] || { file: null, boxes: DEFAULT_BOXES, defaults: null };
    st.caption = {
      file: t.file,
      boxes: t.boxes,
      defaults: (t.defaults && !p.submitted) ? t.defaults : null,
      mySubmitted: !!p.submitted,
      texts: mine ? mine.texts : null,
      done: room.players.filter(x => x.submitted).length,
      total: room.players.length
    };
  } else if (room.phase === 'rate') {
    const m = room.order[room.rateIndex];
    st.rate = {
      i: room.rateIndex + 1,
      n: room.order.length,
      meme: m ? {
        id: m.id, file: m.file, boxes: m.boxes, texts: m.texts,
        mine: m.pid === p.id,
        myVote: voteKind(m, p.id),
        buddyHere: room.buddy[p.id] === m.id,
        buddyUsed: !!room.buddy[p.id]
      } : null
    };
  } else if (room.phase === 'memeResult') {
    const m = room.order[room.rateIndex];
    if (m) {
      const buddies = room.players.filter(x => room.buddy[x.id] === m.id);
      st.result = {
        meme: {
          id: m.id, file: m.file, boxes: m.boxes, texts: m.texts,
          author: (room.players.find(x => x.id === m.pid) || { name: '?' }).name,
          mine: m.pid === p.id,
          ups: m.votes.up.length, downs: m.votes.down.length, mehs: m.votes.meh.length,
          buddies: buddies.length,
          score: m.score,
          buddyGain: room.buddy[p.id] === m.id ? Math.trunc(m.score / 2) : null
        }
      };
    }
  } else if (room.phase === 'roundResult') {
    st.roundResults = room.roundResults;
  } else if (room.phase === 'final') {
    st.final = true;
  }
  return st;
}

/* ---------------------------------------------------------------- */
/* HTTP-Server                                                       */
/* ---------------------------------------------------------------- */
function send(res, code, type, body) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(body);
}
function sendJson(res, code, obj) { send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj)); }

function readBody(req) {
  return new Promise((ok) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 200000) { req.destroy(); ok({}); } });
    req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { ok({}); } });
    req.on('error', () => ok({}));
  });
}

function auth(room, playerId, token) {
  if (!room) return null;
  const p = room.players.find(x => x.id === playerId);
  if (!p || p.token !== token) return null;
  return p;
}

function attachStream(room, p, req, res) {
  const old = room.sse.get(p.id);
  if (old) { try { old.end(); } catch (e) {} }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write('retry: 2000\n\n');
  room.sse.set(p.id, res);
  p.connected = true;
  writeSse(res, stateFor(room, p));
  broadcast(room);
  req.on('close', () => {
    if (room.sse.get(p.id) === res) room.sse.delete(p.id);
    p.connected = false;
    broadcast(room);
    if (room.phase === 'caption' && room.players.every(x => !x.connected || x.submitted)) schedule(room, 800, endCaption);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://local');
  const route = u.pathname;

  if (req.method === 'GET') {
    if (route === '/' || route === '/index.html') {
      return send(res, 200, 'text/html; charset=utf-8', CLIENT_HTML);
    }
    if (route === '/qr.js') {
      return send(res, 200, 'application/javascript; charset=utf-8', QR_LIB_SRC);
    }
    if (route.startsWith('/memes/')) {
      let name = route.slice('/memes/'.length);
      try { name = decodeURIComponent(name); } catch (e) {}
      if (!/^[A-Za-z0-9][A-Za-z0-9 _.\-()]*$/.test(name) || name.includes('..')) return send(res, 404, 'text/plain', 'Nicht gefunden');
      const ext = path.extname(name).toLowerCase();
      if (!MIME[ext]) return send(res, 404, 'text/plain', 'Nicht gefunden');
      const fp = path.join(MEME_DIR, name);
      fs.readFile(fp, (err, buf) => {
        if (err) return send(res, 404, 'text/plain', 'Nicht gefunden');
        res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': 'no-cache' });
        res.end(buf);
      });
      return;
    }
    if (route === '/api/stream') {
      const room = findRoom(u.searchParams.get('code'));
      const p = auth(room, u.searchParams.get('playerId'), u.searchParams.get('token'));
      if (!p) return sendJson(res, 403, { removed: true });
      return attachStream(room, p, req, res);
    }
    if (route === '/api/state') {
      const room = findRoom(u.searchParams.get('code'));
      const p = auth(room, u.searchParams.get('playerId'), u.searchParams.get('token'));
      if (!p) return sendJson(res, 403, { removed: true });
      return sendJson(res, 200, stateFor(room, p));
    }
    if (route === '/test') {
      /* Testmodus für die Lehrkraft: alle Vorlagen mit Textfeldern ansehen,
         Haken setzen oder entfernen – ohne eine Partie zu spielen. */
      return send(res, 200, 'text/html; charset=utf-8', TEST_HTML);
    }
    if (route === '/api/templates') {
      return sendJson(res, 200, { ok: true, templates: listAllTemplates() });
    }
    return send(res, 404, 'text/plain', 'Nicht gefunden');
  }

  if (req.method === 'POST' && route.startsWith('/api/')) {
    const body = await readBody(req);
    const sub = route.slice('/api/'.length);

    if (sub === 'create') {
      const name = cleanName(body.name);
      if (name.length < 2) return sendJson(res, 200, { ok: false, error: 'Bitte einen Nickname mit mindestens 2 Zeichen angeben.' });
      const room = createRoom(req.headers.host, body.settings);
      const r = addPlayer(room, name, true);
      if (r.error) { rooms.delete(room.code); return sendJson(res, 200, { ok: false, error: r.error }); }
      room.hostId = r.p.id;
      broadcast(room);
      return sendJson(res, 200, { ok: true, code: room.code, playerId: r.p.id, token: r.p.token });
    }
    if (sub === 'join') {
      const room = findRoom(body.code);
      if (!room) return sendJson(res, 200, { ok: false, error: 'Raum nicht gefunden. Code prüfen.' });
      const name = cleanName(body.name);
      if (name.length < 2) return sendJson(res, 200, { ok: false, error: 'Bitte einen Nickname mit mindestens 2 Zeichen angeben.' });
      const r = addPlayer(room, name, false);
      if (r.error) return sendJson(res, 200, { ok: false, error: r.error });
      broadcast(room);
      return sendJson(res, 200, { ok: true, code: room.code, playerId: r.p.id, token: r.p.token });
    }
    if (sub === 'reconnect') {
      const room = findRoom(body.code);
      const p = auth(room, body.playerId, body.token);
      if (!p) return sendJson(res, 200, { ok: false });
      return sendJson(res, 200, { ok: true });
    }
    if (sub === 'templates/toggle') {
      /* Hakenoption: Vorlage für kommende Partien aktivieren oder
         abwählen; die Auswahl bleibt über Neustarts hinweg gespeichert. */
      const file = String(body.file || '');
      const base = file.replace(/\.[^.]+$/, '');
      let a = [];
      try { a = fs.readdirSync(MEME_DIR); } catch (e) {}
      if (!/^[A-Za-z0-9][A-Za-z0-9 _.\-()]*$/.test(file) || file.includes('..') ||
          !MIME[path.extname(file).toLowerCase()] || !a.includes(file)) {
        return sendJson(res, 200, { ok: false, error: 'Unbekannte Vorlage.' });
      }
      const sel = loadSelection();
      if (body.enabled === false) sel[base] = false;
      else delete sel[base];
      saveSelection(sel);
      return sendJson(res, 200, { ok: true, enabled: body.enabled !== false, file: file });
    }
    if (sub === 'action') {
      const room = findRoom(body.code);
      const p = auth(room, body.playerId, body.token);
      if (!p) return sendJson(res, 200, { ok: false, error: 'Ungültige Sitzung. Bitte neu beitreten.' });
      let err = null;
      switch (body.type) {
        case 'start': err = startGame(room); break;
        case 'settings':
          if (p.isHost && room.phase === 'lobby') {
            room.settings = normSettings(Object.assign({}, room.settings, body.settings || {}));
            broadcast(room);
          }
          break;
        case 'submit': err = submitCaption(room, p, body.texts, body.top, body.bottom); if (!err) broadcast(room); break;
        case 'vote': err = vote(room, p, body.memeId, body.kind); if (!err) broadcast(room); break;
        case 'buddy': err = setBuddy(room, p, body.memeId); if (!err) broadcast(room); break;
        case 'skip': if (p.isHost) skip(room); break;
        case 'kick':
          if (p.isHost && body.targetId !== p.id) {
            const t = room.players.find(x => x.id === body.targetId);
            if (t) { removePlayer(room, t); broadcast(room); }
          }
          break;
        case 'restart': if (p.isHost && room.phase === 'final') restart(room); break;
        default: err = 'Unbekannte Aktion.';
      }
      if (err) return sendJson(res, 200, { ok: false, error: err });
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 404, { ok: false, error: 'Unbekannter Aufruf.' });
  }

  return send(res, 404, 'text/plain', 'Nicht gefunden');
});

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.lastActivity > ROOM_TTL_MS && room.sse.size === 0) rooms.delete(code);
  }
}, 15 * 60 * 1000).unref();

server.listen(PORT, () => {
  console.log('');
  console.log('  Meme-Party läuft.');
  console.log('  ------------------');
  console.log('  Lokal:      http://localhost:' + PORT + '/');
  console.log('  Im Netz:    http://' + lanIp() + ':' + PORT + '/');
  console.log('');
  console.log('  Lehrkraft: obige Adresse im Browser öffnen, "Neues Spiel erstellen" wählen,');
  console.log('  QR-Code groß anzeigen (Projektor) und Spiel starten.');
  console.log('  iPads: QR-Code scannen, Nickname eingeben, beitreten.');
  console.log('');
});

/* Eingebettete Assets (bei der Zusammensetzung der Datei injiziert): */
const CLIENT_HTML = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
const QR_LIB_SRC = "var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(l=4*u+17),e(0,0),e(l-7,0),e(0,l-7),i(),o(),v(t,r),7<=u&&h(t),null==n&&(n=w(u,f,c)),d(n,r)}var u=t,f=y[r],g=null,l=0,n=null,c=[],s={},e=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||l<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||l<=r+n||(g[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},o=function(){for(var t=8;t<l-8;t+=1)null==g[t][6]&&(g[t][6]=t%2==0);for(var r=8;r<l-8;r+=1)null==g[6][r]&&(g[6][r]=r%2==0)},i=function(){for(var t=B.getPatternPosition(u),r=0;r<t.length;r+=1)for(var e=0;e<t.length;e+=1){var n=t[r],o=t[e];if(null==g[n][o])for(var i=-2;i<=2;i+=1)for(var a=-2;a<=2;a+=1)g[n+i][o+a]=-2==i||2==i||-2==a||2==a||0==i&&0==a}},h=function(t){for(var r=B.getBCHTypeNumber(u),e=0;e<18;e+=1){var n=!t&&1==(r>>e&1);g[Math.floor(e/3)][e%3+l-8-3]=n}for(e=0;e<18;e+=1){n=!t&&1==(r>>e&1);g[e%3+l-8-3][Math.floor(e/3)]=n}},v=function(t,r){for(var e=f<<3|r,n=B.getBCHTypeInfo(e),o=0;o<15;o+=1){var i=!t&&1==(n>>o&1);o<6?g[o][8]=i:o<8?g[o+1][8]=i:g[l-15+o][8]=i}for(o=0;o<15;o+=1){i=!t&&1==(n>>o&1);o<8?g[8][l-o-1]=i:o<9?g[8][15-o-1+1]=i:g[8][15-o-1]=i}g[l-8][8]=!t},d=function(t,r){for(var e=-1,n=l-1,o=7,i=0,a=B.getMaskFunction(r),u=l-1;0<u;u-=2)for(6==u&&(u-=1);;){for(var f=0;f<2;f+=1)if(null==g[n][u-f]){var c=!1;i<t.length&&(c=1==(t[i]>>>o&1)),a(n,u-f)&&(c=!c),g[n][u-f]=c,-1==(o-=1)&&(i+=1,o=7)}if((n+=e)<0||l<=n){n-=e,e=-e;break}}},w=function(t,r,e){for(var n=b.getRSBlocks(t,r),o=M(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw\"code length overflow. (\"+o.getLengthInBits()+\">\"+8*u+\")\";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=C(i[u],l.getLength()-1).mod(l);a[u]=new Array(l.getLength()-1);for(g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=0<=s?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};s.addData=function(t,r){var e=null;switch(r=r||\"Byte\"){case\"Numeric\":e=x(t);break;case\"Alphanumeric\":e=m(t);break;case\"Byte\":e=L(t);break;case\"Kanji\":e=D(t);break;default:throw\"mode:\"+r}c.push(e),n=null},s.isDark=function(t,r){if(t<0||l<=t||r<0||l<=r)throw t+\",\"+r;return g[t][r]},s.getModuleCount=function(){return l},s.make=function(){if(u<1){for(var t=1;t<40;t++){for(var r=b.getRSBlocks(t,f),e=M(),n=0;n<c.length;n++){var o=c[n];e.put(o.getMode(),4),e.put(o.getLength(),B.getLengthInBits(o.getMode(),t)),o.write(e)}var i=0;for(n=0;n<r.length;n++)i+=r[n].dataCount;if(e.getLengthInBits()<=8*i)break}u=t}a(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){a(!0,e);var n=B.getLostPoint(s);(0==e||n<t)&&(t=n,r=e)}return r}())},s.createTableTag=function(t,r){t=t||2;var e=\"\";e+='<table style=\"',e+=\" border-width: 0px; border-style: none;\",e+=\" border-collapse: collapse;\",e+=\" padding: 0px; margin: \"+(r=void 0===r?4*t:r)+\"px;\",e+='\">',e+=\"<tbody>\";for(var n=0;n<s.getModuleCount();n+=1){e+=\"<tr>\";for(var o=0;o<s.getModuleCount();o+=1)e+='<td style=\"',e+=\" border-width: 0px; border-style: none;\",e+=\" border-collapse: collapse;\",e+=\" padding: 0px; margin: 0px;\",e+=\" width: \"+t+\"px;\",e+=\" height: \"+t+\"px;\",e+=\" background-color: \",e+=s.isDark(n,o)?\"#000000\":\"#ffffff\",e+=\";\",e+='\"/>';e+=\"</tr>\"}return e+=\"</tbody>\",e+=\"</table>\"},s.createSvgTag=function(t,r,e,n){var o={};\"object\"==typeof t&&(t=(o=t).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e=\"string\"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||\"qrcode-description\":null,(n=\"string\"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||\"qrcode-title\":null;var i,a,u,f,c=s.getModuleCount()*t+2*r,g=\"\";for(f=\"l\"+t+\",0 0,\"+t+\" -\"+t+\",0 0,-\"+t+\"z \",g+='<svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\"',g+=o.scalable?\"\":' width=\"'+c+'px\" height=\"'+c+'px\"',g+=' viewBox=\"0 0 '+c+\" \"+c+'\" ',g+=' preserveAspectRatio=\"xMinYMin meet\"',g+=n.text||e.text?' role=\"img\" aria-labelledby=\"'+p([n.id,e.id].join(\" \").trim())+'\"':\"\",g+=\">\",g+=n.text?'<title id=\"'+p(n.id)+'\">'+p(n.text)+\"</title>\":\"\",g+=e.text?'<description id=\"'+p(e.id)+'\">'+p(e.text)+\"</description>\":\"\",g+='<rect width=\"100%\" height=\"100%\" fill=\"white\" cx=\"0\" cy=\"0\"/>',g+='<path d=\"',a=0;a<s.getModuleCount();a+=1)for(u=a*t+r,i=0;i<s.getModuleCount();i+=1)s.isDark(a,i)&&(g+=\"M\"+(i*t+r)+\",\"+u+f);return g+='\" stroke=\"transparent\" fill=\"black\"/>',g+=\"</svg>\"},s.createDataURL=function(o,t){o=o||2,t=void 0===t?4*o:t;var r=s.getModuleCount()*o+2*t,i=t,a=r-t;return I(r,r,function(t,r){if(i<=t&&t<a&&i<=r&&r<a){var e=Math.floor((t-i)/o),n=Math.floor((r-i)/o);return s.isDark(n,e)?0:1}return 1})},s.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=s.getModuleCount()*t+2*r,o=\"\";return o+=\"<img\",o+=' src=\"',o+=s.createDataURL(t,r),o+='\"',o+=' width=\"',o+=n,o+='\"',o+=' height=\"',o+=n,o+='\"',e&&(o+=' alt=\"',o+=p(e),o+='\"'),o+=\"/>\"};var p=function(t){for(var r=\"\",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case\"<\":r+=\"&lt;\";break;case\">\":r+=\"&gt;\";break;case\"&\":r+=\"&amp;\";break;case'\"':r+=\"&quot;\";break;default:r+=n}}return r};return s.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*s.getModuleCount()+2*t,u=t,f=a-t,c={\"\u2588\u2588\":\"\u2588\",\"\u2588 \":\"\u2580\",\" \u2588\":\"\u2584\",\"  \":\" \"},g={\"\u2588\u2588\":\"\u2580\",\"\u2588 \":\"\u2580\",\" \u2588\":\" \",\"  \":\" \"},l=\"\";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i=\"\u2588\",u<=e&&e<f&&u<=r&&r<f&&s.isDark(n,Math.floor((e-u)/1))&&(i=\" \"),u<=e&&e<f&&u<=r+1&&r+1<f&&s.isDark(o,Math.floor((e-u)/1))?i+=\" \":i+=\"\u2588\",l+=t<1&&f<=r+1?g[i]:c[i];l+=\"\\n\"}return a%2&&0<t?l.substring(0,l.length-a-1)+Array(1+a).join(\"\u2580\"):l.substring(0,l.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=s.getModuleCount()*t+2*r,u=r,f=a-r,c=Array(t+1).join(\"\u2588\u2588\"),g=Array(t+1).join(\"  \"),l=\"\",h=\"\";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),h=\"\",n=0;n<a;n+=1)i=1,u<=n&&n<f&&u<=e&&e<f&&s.isDark(o,Math.floor((n-u)/t))&&(i=0),h+=i?c:g;for(o=0;o<t;o+=1)l+=h+\"\\n\"}return l.substring(0,l.length-1)},s.renderTo2dContext=function(t,r){r=r||2;for(var e=s.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=s.isDark(n,o)?\"black\":\"white\",t.fillRect(n*r,o*r,r,r)},s}i.stringToBytes=(i.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,i.createStringToBytes=function(u,f){var i=function(){function t(){var t=r.read();if(-1==t)throw\"eof\";return t}for(var r=S(u),e=0,n={};;){var o=r.read();if(-1==o)break;var i=t(),a=t()<<8|t();n[String.fromCharCode(o<<8|i)]=a,e+=1}if(e!=f)throw e+\" != \"+f;return n}(),a=\"?\".charCodeAt(0);return function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);if(n<128)r.push(n);else{var o=i[t.charAt(e)];\"number\"==typeof o?(255&o)==o?r.push(o):(r.push(o>>>8),r.push(255&o)):r.push(a)}}return r}};var r,t,a=1,u=2,o=4,f=8,y={L:1,M:0,Q:3,H:2},e=0,n=1,c=2,g=3,l=4,h=5,s=6,v=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],(t={}).getBCHTypeInfo=function(t){for(var r=t<<10;0<=d(r)-d(1335);)r^=1335<<d(r)-d(1335);return 21522^(t<<10|r)},t.getBCHTypeNumber=function(t){for(var r=t<<12;0<=d(r)-d(7973);)r^=7973<<d(r)-d(7973);return t<<12|r},t.getPatternPosition=function(t){return r[t-1]},t.getMaskFunction=function(t){switch(t){case e:return function(t,r){return(t+r)%2==0};case n:return function(t,r){return t%2==0};case c:return function(t,r){return r%3==0};case g:return function(t,r){return(t+r)%3==0};case l:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case h:return function(t,r){return t*r%2+t*r%3==0};case s:return function(t,r){return(t*r%2+t*r%3)%2==0};case v:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw\"bad maskPattern:\"+t}},t.getErrorCorrectPolynomial=function(t){for(var r=C([1],0),e=0;e<t;e+=1)r=r.multiply(C([1,w.gexp(e)],0));return r},t.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case o:case f:return 8;default:throw\"mode:\"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case o:return 16;case f:return 10;default:throw\"mode:\"+t}else{if(!(r<41))throw\"type:\"+r;switch(t){case a:return 14;case u:return 13;case o:return 16;case f:return 12;default:throw\"mode:\"+t}}},t.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);5<i&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},t);function d(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r}var w=function(){for(var r=new Array(256),e=new Array(256),t=0;t<8;t+=1)r[t]=1<<t;for(t=8;t<256;t+=1)r[t]=r[t-4]^r[t-5]^r[t-6]^r[t-8];for(t=0;t<255;t+=1)e[r[t]]=t;var n={glog:function(t){if(t<1)throw\"glog(\"+t+\")\";return e[t]},gexp:function(t){for(;t<0;)t+=255;for(;256<=t;)t-=255;return r[t]}};return n}();function C(n,o){if(void 0===n.length)throw n.length+\"/\"+o;var r=function(){for(var t=0;t<n.length&&0==n[t];)t+=1;for(var r=new Array(n.length-t+o),e=0;e<n.length-t;e+=1)r[e]=n[e+t];return r}(),i={getAt:function(t){return r[t]},getLength:function(){return r.length},multiply:function(t){for(var r=new Array(i.getLength()+t.getLength()-1),e=0;e<i.getLength();e+=1)for(var n=0;n<t.getLength();n+=1)r[e+n]^=w.gexp(w.glog(i.getAt(e))+w.glog(t.getAt(n)));return C(r,0)},mod:function(t){if(i.getLength()-t.getLength()<0)return i;for(var r=w.glog(i.getAt(0))-w.glog(t.getAt(0)),e=new Array(i.getLength()),n=0;n<i.getLength();n+=1)e[n]=i.getAt(n);for(n=0;n<t.getLength();n+=1)e[n]^=w.gexp(w.glog(t.getAt(n))+r);return C(e,0).mod(t)}};return i}function p(){var e=[],o={writeByte:function(t){e.push(255&t)},writeShort:function(t){o.writeByte(t),o.writeByte(t>>>8)},writeBytes:function(t,r,e){r=r||0,e=e||t.length;for(var n=0;n<e;n+=1)o.writeByte(t[n+r])},writeString:function(t){for(var r=0;r<t.length;r+=1)o.writeByte(t.charCodeAt(r))},toByteArray:function(){return e},toString:function(){var t=\"\";t+=\"[\";for(var r=0;r<e.length;r+=1)0<r&&(t+=\",\"),t+=e[r];return t+=\"]\"}};return o}var k,A,b=(k=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],(A={}).getRSBlocks=function(t,r){var e=function(t,r){switch(r){case y.L:return k[4*(t-1)+0];case y.M:return k[4*(t-1)+1];case y.Q:return k[4*(t-1)+2];case y.H:return k[4*(t-1)+3];default:return}}(t,r);if(void 0===e)throw\"bad rs block @ typeNumber:\"+t+\"/errorCorrectionLevel:\"+r;for(var n,o,i=e.length/3,a=[],u=0;u<i;u+=1)for(var f=e[3*u+0],c=e[3*u+1],g=e[3*u+2],l=0;l<f;l+=1)a.push((n=g,o=void 0,(o={}).totalCount=c,o.dataCount=n,o));return a},A),M=function(){var e=[],n=0,o={getBuffer:function(){return e},getAt:function(t){var r=Math.floor(t/8);return 1==(e[r]>>>7-t%8&1)},put:function(t,r){for(var e=0;e<r;e+=1)o.putBit(1==(t>>>r-e-1&1))},getLengthInBits:function(){return n},putBit:function(t){var r=Math.floor(n/8);e.length<=r&&e.push(0),t&&(e[r]|=128>>>n%8),n+=1}};return o},x=function(t){var r=a,n=t,e={getMode:function(){return r},getLength:function(t){return n.length},write:function(t){for(var r=n,e=0;e+2<r.length;)t.put(o(r.substring(e,e+3)),10),e+=3;e<r.length&&(r.length-e==1?t.put(o(r.substring(e,e+1)),4):r.length-e==2&&t.put(o(r.substring(e,e+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if(\"0\"<=t&&t<=\"9\")return t.charCodeAt(0)-\"0\".charCodeAt(0);throw\"illegal char :\"+t};return e},m=function(t){var r=u,n=t,e={getMode:function(){return r},getLength:function(t){return n.length},write:function(t){for(var r=n,e=0;e+1<r.length;)t.put(45*o(r.charAt(e))+o(r.charAt(e+1)),11),e+=2;e<r.length&&t.put(o(r.charAt(e)),6)}},o=function(t){if(\"0\"<=t&&t<=\"9\")return t.charCodeAt(0)-\"0\".charCodeAt(0);if(\"A\"<=t&&t<=\"Z\")return t.charCodeAt(0)-\"A\".charCodeAt(0)+10;switch(t){case\" \":return 36;case\"$\":return 37;case\"%\":return 38;case\"*\":return 39;case\"+\":return 40;case\"-\":return 41;case\".\":return 42;case\"/\":return 43;case\":\":return 44;default:throw\"illegal char :\"+t}};return e},L=function(t){var r=o,e=i.stringToBytes(t),n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=0;r<e.length;r+=1)t.put(e[r],8)}};return n},D=function(t){var r=f,e=i.stringToBytesFuncs.SJIS;if(!e)throw\"sjis not supported.\";!function(){var t=e(\"\u53cb\");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw\"sjis not supported.\"}();var o=e(t),n={getMode:function(){return r},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw\"illegal char at \"+(e+1)+\"/\"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw\"illegal char at \"+(e+1)}};return n},S=function(t){var e=t,n=0,o=0,i=0,r={read:function(){for(;i<8;){if(n>=e.length){if(0==i)return-1;throw\"unexpected end of file./\"+i}var t=e.charAt(n);if(n+=1,\"=\"==t)return i=0,-1;t.match(/^\\s$/)||(o=o<<6|a(t.charCodeAt(0)),i+=6)}var r=o>>>i-8&255;return i-=8,r}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw\"c:\"+t};return r},I=function(t,r,e){for(var n=function(t,r){var n=t,o=r,l=new Array(t*r),e={setPixel:function(t,r,e){l[r*n+t]=e},write:function(t){t.writeString(\"GIF87a\"),t.writeShort(n),t.writeShort(o),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(\",\"),t.writeShort(0),t.writeShort(0),t.writeShort(n),t.writeShort(o),t.writeByte(0);var r=i(2);t.writeByte(2);for(var e=0;255<r.length-e;)t.writeByte(255),t.writeBytes(r,e,255),e+=255;t.writeByte(r.length-e),t.writeBytes(r,e,r.length-e),t.writeByte(0),t.writeString(\";\")}},i=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,o=h(),i=0;i<r;i+=1)o.add(String.fromCharCode(i));o.add(String.fromCharCode(r)),o.add(String.fromCharCode(e));var a=p(),u=function(t){var e=t,n=0,o=0,r={write:function(t,r){if(t>>>r!=0)throw\"length over\";for(;8<=n+r;)e.writeByte(255&(t<<n|o)),r-=8-n,t>>>=8-n,n=o=0;o|=t<<n,n+=r},flush:function(){0<n&&e.writeByte(o)}};return r}(a);u.write(r,n);var f=0,c=String.fromCharCode(l[f]);for(f+=1;f<l.length;){var g=String.fromCharCode(l[f]);f+=1,o.contains(c+g)?c+=g:(u.write(o.indexOf(c),n),o.size()<4095&&(o.size()==1<<n&&(n+=1),o.add(c+g)),c=g)}return u.write(o.indexOf(c),n),u.write(e,n),u.flush(),a.toByteArray()},h=function(){var r={},e=0,n={add:function(t){if(n.contains(t))throw\"dup key:\"+t;r[t]=e,e+=1},size:function(){return e},indexOf:function(t){return r[t]},contains:function(t){return void 0!==r[t]}};return n};return e}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=p();n.write(a);for(var u=function(){function e(t){a+=String.fromCharCode(r(63&t))}var n=0,o=0,i=0,a=\"\",t={},r=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw\"n:\"+t};return t.writeByte=function(t){for(n=n<<8|255&t,o+=8,i+=1;6<=o;)e(n>>>o-6),o-=6},t.flush=function(){if(0<o&&(e(n<<6-o),o=n=0),i%3!=0)for(var t=3-i%3,r=0;r<t;r+=1)a+=\"=\"},t.toString=function(){return a},t}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),\"data:image/gif;base64,\"+u};return i}();qrcode.stringToBytesFuncs[\"UTF-8\"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||57344<=n?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){\"function\"==typeof define&&define.amd?define([],t):\"object\"==typeof exports&&(module.exports=t())}(function(){return qrcode});";

const TEST_HTML = fs.readFileSync(path.join(__dirname, 'public', 'test.html'), 'utf8');

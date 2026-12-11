// Baut aus dem Design-Canvas (source/Main.dc.html) die statische Seite fuer Vercel.
// Einmalig: cd tools && npm install
// Danach:   node tools/build.js [Ordner mit neuen Canvas-Bildern <id>.jpg]
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'source', 'Main.dc.html');
const ASSETS = process.argv[2] || null;
const FONTMODS = path.join(__dirname, 'node_modules');
const OUT = ROOT;
const src = fs.readFileSync(SRC, 'utf8');

// ---------- Teile herausloesen ----------
const css = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>'));
const tplStart = src.indexOf('<div id="top"');
const tplEnd = src.indexOf('</x-dc>');
let tpl = src.slice(tplStart, tplEnd).trim();
const code = src.slice(src.indexOf('class Component extends DCLogic'), src.lastIndexOf('</script>'));

// ---------- Daten aus renderVals holen ----------
class DCLogic { constructor() { this.props = {}; this.state = { picked: 0 }; } setState() {} }
global.window = { innerWidth: 1400, scrollY: 0, addEventListener() {}, matchMedia: () => ({ matches: false }) };
const Component = new Function('DCLogic', code + '\nreturn Component;')(DCLogic);
const vals = new Component().renderVals();

// ---------- Bilder ----------
const IMG = {
  '0c65f3cbf07c02da7616964fc57514ae': 'karate.jpg',
  '9785a2a618ac48322fc558dc4b857e4d': 'kickboxen.jpg',
  '5d4bd4416e6be1a0a2b4baf099d5085c': 'taiho-jutsu.jpg',
  'fe271b0560f3afe02d1c79a3e9289d10': 'toyama-ryu.jpg',
  'f7b843719ecbc5086c3018beb7b03653': 'kobudo.jpg',
  'b3f2a43ce2c1f3707355e8497a646465': 'fist.jpg',
  'dcd684f987d6cbab750c2a832e95168f': 'mma.jpg',
  'c258c45d550894cc837aee4a5a46434d': 'tugenden.jpg',
  'ef64f9cfc1a0863b90ee0b0978885d36': 'logo.jpg',
  'b899830a3b2b92282804e1046bf64950': 'imaf-siegel.jpg'
};
fs.mkdirSync(path.join(OUT, 'images'), { recursive: true });
for (const [id, name] of Object.entries(IMG)) {
  const from = ASSETS && path.join(ASSETS, id + '.jpg');
  if (from && fs.existsSync(from)) fs.copyFileSync(from, path.join(OUT, 'images', name));
  else if (!fs.existsSync(path.join(OUT, 'images', name))) throw new Error('Bild fehlt: ' + name + ' (Canvas-Asset ' + id + ')');
}
const fixBlobs = (s) => s.replace(/\/_blob\/([a-f0-9]{32})/g, (m, id) => {
  if (!IMG[id]) throw new Error('unbekanntes Asset ' + id);
  return '/images/' + IMG[id];
});

// ---------- Interaktive Stellen fuer Vanilla-JS vorbereiten ----------
const must = (from, to) => { if (!tpl.includes(from)) throw new Error('nicht gefunden: ' + from.slice(0, 60)); tpl = tpl.replace(from, to); };
must(' onFocus="{{showHeader}}"', ' id="tk-header"');
must('; translate: 0 {{headerY}}"', '"');
must(' onClick="{{item.pick}}"', ' data-i="{{item.idx}}"');
must('<sc-if value="{{item.open}}" hint-placeholder-val="{{ false }}">\n<div class="tk-inl"', '<sc-if value="{{ true }}">\n<div class="tk-inl" data-i="{{item.idx}}"{{item.hid}}');
must('<sc-if value="{{p.on}}" hint-placeholder-val="{{ true }}">\n<div style="display: flex; flex-wrap: wrap; align-items: stretch; min-height: 560px">',
     '<sc-if value="{{ true }}">\n<div class="tk-sp" data-i="{{p.idx}}"{{p.hid}} style="display: flex; flex-wrap: wrap; align-items: stretch; min-height: 560px">');
vals.items.forEach((it, i) => { it.idx = i; it.hid = i === 0 ? '' : ' hidden'; });
vals.panels.forEach((p, i) => { p.idx = i; p.hid = i === 0 ? '' : ' hidden'; });

// ---------- Mini-Renderer fuer sc-for / sc-if / {{...}} ----------
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function lookup(expr, scope) {
  expr = expr.trim();
  if (expr === 'true') return true;
  if (expr === 'false') return false;
  let v = scope;
  for (const k of expr.split('.')) { if (v == null || !(k in Object(v))) throw new Error('Loch ohne Wert: ' + expr); v = v[k]; }
  return v;
}
function findClose(s, tag, from) {
  const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g');
  re.lastIndex = from; let depth = 1, m;
  while ((m = re.exec(s))) { depth += m[1] ? -1 : 1; if (depth === 0) return m; }
  throw new Error('kein Ende fuer ' + tag);
}
function render(s, scope) {
  let out = '', i = 0;
  const open = /<sc-(for|if)\b([^>]*)>/g;
  let m;
  while ((m = open.exec(s))) {
    out += subst(s.slice(i, m.index), scope);
    const tag = 'sc-' + m[1];
    const close = findClose(s, tag, open.lastIndex);
    const inner = s.slice(open.lastIndex, close.index);
    const attr = (n) => { const a = m[2].match(new RegExp(n + '="\\{\\{([^}]*)\\}\\}"')) || m[2].match(new RegExp(n + '="([^"]*)"')); return a && a[1]; };
    if (m[1] === 'for') {
      const list = lookup(attr('list'), scope); const as = attr('as');
      for (const el of list) out += render(inner, Object.assign(Object.create(scope), { [as]: el }));
    } else if (lookup(attr('value'), scope)) {
      out += render(inner, scope);
    }
    i = close.index + close[0].length; open.lastIndex = i;
  }
  return out + subst(s.slice(i), scope);
}
function subst(s, scope) {
  return s.replace(/\{\{([^}]+)\}\}/g, (all, e) => {
    const v = lookup(e, scope);
    if (/\.hid$/.test(e.trim())) return v; // Attribut, nicht escapen
    return esc(v);
  });
}
let body = fixBlobs(render(tpl, vals));
if (/\{\{|<sc-|on[A-Z]\w*=/.test(body)) throw new Error('Reste der Vorlage im Ergebnis');

// ---------- Schriften: nur benoetigte Unicode-Teilmengen ----------
const text = body.replace(/<[^>]+>/g, ' ') + css.replace(/[^]*?content:\s*"([^"]*)"/g, '$1 ');
const used = new Set([...text].map((c) => c.codePointAt(0)));
for (let c = 0x20; c < 0x7f; c++) used.add(c); // ASCII immer
function inRange(r) {
  return r.split(',').some((part) => {
    part = part.trim().replace(/^U\+/i, '');
    let [a, b] = part.split('-'); if (a.includes('?')) { b = a.replace(/\?/g, 'f'); a = a.replace(/\?/g, '0'); }
    const lo = parseInt(a, 16), hi = parseInt(b || a, 16);
    for (const cp of used) if (cp >= lo && cp <= hi) return true;
    return false;
  });
}
const FONTS = [['shippori-mincho-b1', [500, 700, 800]], ['zen-kaku-gothic-new', [400, 500, 700]]];
let fontCss = '';
fs.rmSync(path.join(OUT, 'fonts'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
let nFiles = 0;
for (const [pkg, weights] of FONTS) {
  for (const w of weights) {
    const fc = fs.readFileSync(path.join(FONTMODS, '@fontsource', pkg, w + '.css'), 'utf8');
    for (const block of fc.match(/@font-face\s*\{[^}]*\}/g)) {
      const range = (block.match(/unicode-range:\s*([^;]+);/) || [])[1];
      if (range && !inRange(range)) continue;
      const file = block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)[1];
      fs.copyFileSync(path.join(FONTMODS, '@fontsource', pkg, 'files', file), path.join(OUT, 'fonts', file));
      nFiles++;
      fontCss += block.replace(/src:[^;]+;/, `src: url(/fonts/${file}) format('woff2');`) + '\n';
    }
  }
}

// ---------- Vanilla-JS: Kopfzeile und Disziplin-Auswahl ----------
const js = `
(function () {
  var accent = '${vals.accent}';
  var head = document.getElementById('tk-header');
  var lastY = window.scrollY || 0, hidden = false;
  function setHidden(h) { hidden = h; head.style.translate = h ? '0 -100%' : '0 0'; }
  window.addEventListener('scroll', function () {
    var y = window.scrollY || 0;
    if (y > 140 && y > lastY + 6 && !hidden) setHidden(true);
    else if ((y < lastY - 6 || y < 80) && hidden) setHidden(false);
    if (Math.abs(y - lastY) > 6) lastY = y;
  }, { passive: true });
  head.addEventListener('focusin', function () { if (hidden) setHidden(false); });

  var btns = [].slice.call(document.querySelectorAll('.tk-dbtn'));
  var inl = [].slice.call(document.querySelectorAll('.tk-inl'));
  var side = [].slice.call(document.querySelectorAll('.tk-sp'));
  var picked = 0;
  function narrow() { return window.innerWidth <= 1100; }
  function show(n) {
    picked = n;
    var s = n < 0 ? 0 : n;
    btns.forEach(function (b, i) {
      var on = i === n;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('data-tk-open', on ? 'true' : 'false');
      b.style.color = on ? accent : '#000000';
    });
    inl.forEach(function (el, i) { el.hidden = i !== n; });
    side.forEach(function (el, i) { el.hidden = i !== s; });
  }
  btns.forEach(function (b, i) {
    b.addEventListener('click', function () {
      var small = narrow();
      show(small && i === picked ? -1 : i);
      if (!small) return;
      setTimeout(function () {
        var o = document.querySelector('[data-tk-open="true"]');
        if (o && o.getBoundingClientRect().top < 0) {
          var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          o.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
        }
      }, 60);
    });
  });
})();
`;

const title = (src.match(/<title>([^<]*)<\/title>/) || [])[1];
const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="Tokon e.V. in Emden: Karate, Kickboxen, Nihon Taiho Jutsu, Toyama-Ryu, Kobudo, F.I.S.T. und MMA. Probetraining per WhatsApp anfragen.">
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="/images/logo.jpg">
<link rel="preload" href="/images/logo.jpg" as="image">
<link rel="stylesheet" href="/fonts/fonts.css">
<style>
[hidden]{display:none !important}
${fixBlobs(css).trim()}
</style>
</head>
<body>
${body}
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, 'fonts', 'fonts.css'), fontCss);
console.log('index.html', html.length, 'Zeichen;', nFiles, 'Schriftdateien;', used.size, 'Zeichen im Einsatz');

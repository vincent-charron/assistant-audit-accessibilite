/*
 * Construit les paquets Chrome/Edge et Firefox à partir du dossier extension/.
 *   node build.mjs          -> dist/chrome/ et dist/firefox/
 *   node build.mjs --zip    -> + dist/assistant-audit-accessibilite-chrome.zip et dist/assistant-audit-accessibilite-firefox.zip
 *
 * Le zip est écrit sans dépendance (zlib natif) : les archives produites par
 * `tar -a` sous Windows ne sont pas lisibles par Firefox.
 */
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { join, relative, sep } from 'node:path';

const SRC = 'extension';
const DIST = 'dist';
/*
 * extension/manifest.json est universel : il se charge tel quel dans Chrome/Edge
 * et dans Firefox (chaque navigateur ignore les clés de l'autre, avec un
 * avertissement). Pour des paquets sans avertissement, le build retire de chaque
 * manifeste les clés propres à l'autre navigateur.
 */
const targets = {
  chrome(m) {
    delete m.browser_specific_settings;
    delete m.sidebar_action;
    m.background = { service_worker: m.background.service_worker };
    return m;
  },
  firefox(m) {
    delete m.minimum_chrome_version;
    delete m.side_panel;
    m.permissions = m.permissions.filter((p) => p !== 'sidePanel');
    m.background = { scripts: m.background.scripts };
    return m;
  },
};

/* ---------- Écriture d'une archive zip (deflate, sans zip64) ---------- */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });

function zipDir(dir, outFile) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  // Date DOS fixe (2026-01-01 00:00) pour des archives reproductibles
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const file of listFiles(dir).sort()) {
    const name = Buffer.from(relative(dir, file).split(sep).join('/'), 'utf8');
    const data = readFileSync(file);
    const comp = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version
    local.writeUInt16LE(0x0800, 6); // noms en UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + comp.length;
  }

  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(outFile, Buffer.concat([...locals, centralBuf, end]));
}

/* ---------- Build ---------- */
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);

for (const [name, clean] of Object.entries(targets)) {
  const out = join(DIST, name);
  cpSync(SRC, out, { recursive: true });
  const manifest = clean(JSON.parse(readFileSync(join(SRC, 'manifest.json'), 'utf8')));
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  // background.js : ne garde que le bloc <chrome> ou <firefox> du navigateur ciblé
  const bg = join(out, 'background.js');
  const other = name === 'chrome' ? 'firefox' : 'chrome';
  writeFileSync(
    bg,
    readFileSync(bg, 'utf8')
      .replace(new RegExp(`// <${other}>[\\s\\S]*?// </${other}>\\n?`, 'g'), '')
      .replace(new RegExp(`// </?${name}>\\n?`, 'g'), '')
  );
  console.log(`✔ ${out}`);

  if (process.argv.includes('--zip')) {
    const zip = join(DIST, `assistant-audit-accessibilite-${name}.zip`);
    zipDir(out, zip);
    console.log(`✔ ${zip}`);
  }
}

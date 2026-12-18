// PDF preview of an attached file in a note (desktop, Chromium): the tile draws the first page onto a canvas and
// shows the page count; a click opens the large viewer with "Seite 1 von N" and the zoom buttons, Escape closes it.
// The PDF (two pages, a coloured box and a line of text each) is made here. Needs a server in demo mode (account
// admin/admin); see e2e/README.md.
import { chromium } from 'playwright';

const BASE = process.env.MINDSIFT_URL || 'http://localhost:18080';
let failures = 0;
const check = (cond, msg, detail) => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${msg}${!cond && detail !== undefined ? `\n     got: ${JSON.stringify(detail)}` : ''}`);
  if (!cond) failures++;
};

async function api(token, method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

// Test notes go again at the end, also when a check or the run fails: to the trash and out of it
async function removeNotes(token, ids) {
  for (const id of ids) {
    await api(token, 'DELETE', `/api/v1/documents/${id}`).catch(() => {});
    await api(token, 'DELETE', `/api/v1/documents/${id}/permanent`).catch(() => {});
  }
}

// A small PDF with `pages` A4 pages: a blue box and a line of text on each
function makePdf(pages) {
  const objs = [];
  const add = (body) => objs.push(body);
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); // object 1
  for (let n = 1; n <= pages; n++) {
    const stream = `0.2 0.4 0.8 rg 60 640 475 80 re f 0 0 0 rg BT /F1 28 Tf 60 590 Td (Wartungsbericht Seite ${n}) Tj ET`;
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`); // objects 2 .. pages + 1
  }
  const pagesId = 2 * pages + 2;
  const kids = [];
  for (let n = 1; n <= pages; n++) {
    add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 1 0 R >> >> /Contents ${n + 1} 0 R >>`);
    kids.push(`${pages + 1 + n} 0 R`); // objects pages + 2 .. 2 * pages + 1
  }
  add(`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`);
  add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${objs.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const PAGES = 2;

const main = async () => {
  const admin = (await api(null, 'POST', '/api/v1/auth/login', { login: 'admin', password: 'admin' })).token;
  const created = [];
  try {
    const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    // The PDF lives in a note of its own, the test note links to it (as in copy.e2e.mjs)
    const holder = await api(admin, 'POST', '/api/v1/documents', { title: `PDF-Test Ablage ${stamp}`, blocks: [] });
    created.push(holder.id);
    const form = new FormData();
    form.append('kind', 'file');
    form.append('file', new Blob([makePdf(PAGES)], { type: 'application/pdf' }), 'Wartungsbericht.pdf');
    const up = await fetch(`${BASE}/api/v1/documents/${holder.id}/media`, { method: 'POST', headers: { Authorization: `Bearer ${admin}` }, body: form });
    if (!up.ok) throw new Error(`upload: ${up.status} ${await up.text()}`);
    const pdfId = (await up.json()).id;
    const title = `PDF-Vorschau ${stamp}`;
    const doc = await api(admin, 'POST', '/api/v1/documents', {
      title,
      blocks: [
        { id: `pd0_${stamp}`, type: 'text', content: 'Der Bericht:', level: 0 },
        { id: `pd1_${stamp}`, type: 'file', content: `[Wartungsbericht.pdf](media:${pdfId})`, level: 0 },
      ],
    });
    created.push(doc.id);

    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'de-DE' });
      await ctx.addInitScript((t) => {
        localStorage.setItem('mindsift_jwt_token', t);
        localStorage.setItem('mindsift:tour-offered', '1');
      }, admin);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(BASE);
      await page.getByRole('button', { name: /^Workspace/ }).locator('visible=true').first().click();
      await page.getByText(title, { exact: true }).first().click();

      // The tile: first page drawn (not blank), page count shown
      await page.waitForSelector('[data-pdf-preview="ready"]', { timeout: 20000 }).catch(() => {});
      const state = await page.getAttribute('[data-pdf-preview]', 'data-pdf-preview').catch(() => null);
      check(state === 'ready', 'Kachel: erste Seite ist gezeichnet', state);
      const ink = await page
        .$eval('[data-pdf-preview] canvas', (c) => {
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let drawn = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] < 200) drawn++;
          return { drawn, w: c.width, h: c.height };
        })
        .catch((e) => ({ error: String(e) }));
      check(ink.drawn > 100, 'Kachel: Canvas ist nicht leer', ink);
      const tile = (await page.locator('[data-pdf-open]').textContent().catch(() => '')) || '';
      check(tile.includes(`${PAGES} Seiten`), `Kachel: Hinweis "${PAGES} Seiten"`, tile);

      // The large viewer: page indicator, closed by Escape
      await page.locator('[data-pdf-open]').click();
      await page.waitForSelector('[data-pdf-viewer] [data-pdf-page="1"] canvas', { timeout: 15000 }).catch(() => {});
      const pageOf = await page.textContent('[data-pdf-page-of]').catch(() => null);
      check(pageOf === `Seite 1 von ${PAGES}`, `Großes Fenster: "Seite 1 von ${PAGES}"`, pageOf);
      check((await page.getByRole('button', { name: 'Vergrößern (+)' }).count()) === 1, 'Großes Fenster: Zoom-Knöpfe da');
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-pdf-viewer]', { state: 'detached', timeout: 5000 }).catch(() => {});
      check((await page.locator('[data-pdf-viewer]').count()) === 0, 'Escape schließt das große Fenster');
      check(errors.length === 0, 'keine Fehler in der Konsole', errors);
      await ctx.close();
    } finally {
      await browser.close();
    }
  } finally {
    await removeNotes(admin, created);
  }

  console.log(failures === 0 ? '\nAlle Prüfungen bestanden' : `\n${failures} Prüfung(en) fehlgeschlagen`);
  process.exit(failures === 0 ? 0 : 1);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

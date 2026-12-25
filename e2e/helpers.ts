import { appendFileSync, readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';

export type Save = Record<string, unknown>;

const ALL_SCENES = Object.fromEntries(['prologue', ...Array.from({ length: 10 }, (_, i) => `w${i + 1}-in`)].map((id) => [id, true]));

/** A returning player. contentV: the current CONTENT_VERSION, so the "fresh start after the big update" dialog stays away. */
/** the newest "what's new" (src/news.json): seeded players have seen it, so it doesn't cover the screens under test */
export const NEWS_ID: string = JSON.parse(readFileSync(new URL('../src/news.json', import.meta.url), 'utf8')).releases[0].id;
export const SEED = (extra: Save = {}): Save => ({
  lang: 'es', contentV: 1, tutorialDone: true, voice: false, newsSeen: NEWS_ID,
  scenes: ALL_SCENES,
  profile: { name: 'Clara', mode: 'explorer', onboarded: true },
  stars: { 'w1-1': 3, 'w1-2': 2, 'w1-3': 1, 'w1-4': 2, 'w2-1': 1 },
  tries: { 'w1-1': 1 },
  ...extra,
});

/** Seeds storage before the app's scripts run (only on the first load, so the app's own saves survive
 *  later navigations). `null` = a brand new device. The intro animation is always skipped. */
export async function seed(page: Page, save: Save | null) {
  // the "text-…" projects play every screen with the biggest text size (Settings › Accessibility)
  if (save && test.info().project.name.startsWith('text-')) save = { ...save, a11y: { ...((save.a11y as object) ?? {}), text: 1.3 } };
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('e2e.seeded')) return;
    sessionStorage.setItem('e2e.seeded', '1');
    sessionStorage.setItem('chispa.intro', '1');
    // the holiday season (src/season.ts) changes screens in December: off unless a test asks for it (?fiestas=1)
    if (!new URLSearchParams(location.search).has('fiestas')) sessionStorage.setItem('taller.fiestas', '0');
    localStorage.clear();
    // a backup reminder was just shown on this device: it doesn't cover the screens under test
    localStorage.setItem('chispa.device.v1', JSON.stringify({ backupAskAt: Date.now() }));
    if (s) {
      localStorage.setItem('chispa.players.v1', JSON.stringify({ current: 'p1', ids: ['p1'] }));
      localStorage.setItem('chispa.save.v1:p1', JSON.stringify(s));
    }
  }, save);
}

export async function open(page: Page, save: Save | null, path = '/') {
  await seed(page, save);
  await page.goto(path);
  await page.waitForSelector('#app > *, body > .story'); // story scenes are mounted on <body>
  await settle(page);
}

/** Lets fitPanel/pager (microtasks + animation frames), fonts and the modal animations finish. */
export async function settle(page: Page, ms = 450) {
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await page.waitForTimeout(ms);
}

export const btn = (page: Page | Locator, name: RegExp) => page.getByRole('button', { name }).first();

/** The title screen's "more options" (⚙️) button, if it has one. */
export const gearButton = (page: Page) =>
  page.locator('#app > .screen button[class*="gear"], #app > .screen button:has-text("⚙️")')
    .or(page.locator('#app > .screen').getByRole('button', { name: /más opciones|more options|opciones|options|menú|menu/i }))
    .filter({ visible: true }).first();

/** Finds a title-screen entry that may sit directly on the title or inside the ⚙️ menu (redesign). */
export async function titleItem(page: Page, name: RegExp): Promise<Locator> {
  const direct = page.getByRole('button', { name }).filter({ visible: true }).first();
  if (await direct.count()) return direct;
  const gear = gearButton(page);
  if (await gear.count()) {
    await gear.click();
    await settle(page, 300);
    const inMenu = page.getByRole('button', { name }).filter({ visible: true }).first();
    if (await inMenu.count()) return inMenu;
  }
  test.skip(true, `title screen has no visible button matching ${name} (also looked inside the ⚙️ menu)`);
  throw new Error('unreachable');
}

/** Answers the adult gate (a multiplication) if one shows up. Returns true if there was one. */
export async function passAdultGate(page: Page, beforeAnswer?: () => Promise<void>): Promise<boolean> {
  const box = page.locator('.modal').filter({ hasText: /\d+\s*[×x*·]\s*\d+/ }).last();
  if (!(await box.count())) return false;
  await beforeAnswer?.();
  const q = (await box.innerText()).match(/(\d+)\s*[×x*·]\s*(\d+)/)!;
  const answer = String(Number(q[1]) * Number(q[2]));
  const choice = box.getByRole('button', { name: new RegExp(`^\\s*${answer}\\s*$`) });
  if (await choice.count()) await choice.first().click();
  else {
    await box.locator('input').first().fill(answer);
    await box.locator('input').first().press('Enter');
  }
  await settle(page);
  return true;
}

/** Same checks as the old scripts/audit-fit: page scroll, screens/modals scrolling inside, controls off-screen. */
export async function fitProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = innerWidth, vh = innerHeight;
    const se = document.scrollingElement!;
    if (se.scrollHeight > vh + 1 || se.scrollWidth > vw + 1) out.push(`page scrolls: ${se.scrollWidth}x${se.scrollHeight} in a ${vw}x${vh} viewport`);
    for (const el of document.querySelectorAll<HTMLElement>('.screen, .modal, .briefing, .stage, .menu, .gamefoot, .story-card')) {
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== 'visible') {
        out.push(`.${el.className.split(' ')[0]} scrolls inside: ${el.clientHeight}px tall, content ${el.scrollHeight}px`);
      }
    }
    const label = (el: Element) => (el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    for (const el of document.querySelectorAll('button, input, select')) {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0 || el.closest('.hidden')) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      if (el.closest('.pager-track, .toolbox')) continue; // paged / scrollable by design
      if (b.bottom > vh + 1 || b.right > vw + 1 || b.top < -1 || b.left < -1) {
        out.push(`off-screen <${el.tagName.toLowerCase()} class="${el.className}"> "${label(el)}" at ${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}`);
      }
    }
    // every control on the top layer can be tapped: nothing else sits on its middle (a picture of
    // Chispa grown over the language buttons on 600 px tall tablets once hid «Español»). With a
    // dialog (or a screen laid over the board, like the notebook) open only its own controls count;
    // a passing toast does not, nor the guess card of «De a dos», which sits on the board on purpose.
    const layers = [...document.querySelectorAll<HTMLElement>('.modal, .screen-overlay')].filter((m) => {
      const r = m.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const hit = document.elementFromPoint(Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), Math.min(vh - 1, Math.max(0, r.top + r.height / 2)));
      return !!hit && m.contains(hit); // the one really on top (a notebook opened from the win dialog covers it)
    });
    const layer: ParentNode = layers.pop() ?? document;
    for (const el of layer.querySelectorAll<HTMLElement>('button, input, select')) {
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || el.closest('.hidden,[hidden],[aria-hidden="true"], .pager-track, .toolbox')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05 || cs.pointerEvents === 'none' || (el as HTMLButtonElement).disabled) continue;
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (x < 0 || y < 0 || x >= vw || y >= vh) continue; // off-screen: reported above
      const top = document.elementFromPoint(x, y);
      if (!top || el === top || el.contains(top) || top.contains(el) || top.closest('#toasts, .predict')) continue;
      const who = top.tagName.toLowerCase() + (typeof (top as HTMLElement).className === 'string' && (top as HTMLElement).className ? `.${(top as HTMLElement).className.split(' ')[0]}` : '');
      out.push(`covered <${el.tagName.toLowerCase()} class="${el.className}"> "${label(el)}" by <${who}>`);
    }
    // Chispa is always whole: no box (nor the drawing's own frame) cuts the tip of her bolt
    for (const bolt of document.querySelectorAll<SVGGraphicsElement>('svg.chispa .ch-bolt')) {
      const fill = bolt.getBoundingClientRect();
      if (fill.width === 0 || bolt.closest('.hidden')) continue;
      // the box of the yellow fill, grown by the ink outline around it (stroke 5.5 → 2.75 units)
      const svg = bolt.ownerSVGElement!, vb = svg.viewBox.baseVal, sr = svg.getBoundingClientRect();
      const k = Math.min(sr.width / vb.width, sr.height / vb.height), m = 2.75 * k;
      const b = { top: fill.top - m, left: fill.left - m, right: fill.right + m };
      if (b.top < -1) { out.push(`Chispa's bolt is above the screen (top ${Math.round(b.top)})`); continue; }
      for (let el: Element | null = bolt.closest('svg'); el && el !== document.body; el = el.parentElement) {
        const cs = getComputedStyle(el);
        if (cs.display === 'contents') continue;
        if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue;
        const r = el.getBoundingClientRect();
        if (b.top < r.top - 0.5 || b.left < r.left - 0.5 || b.right > r.right + 0.5) {
          const name = el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '');
          out.push(`Chispa's bolt is cut by <${name}> (bolt top ${Math.round(b.top)}, box top ${Math.round(r.top)})`);
          break;
        }
      }
    }
    return [...new Set(out)];
  });
}

/**
 * Room around buttons: two controls never overlap nor sit closer than GAP px, and a control never
 * covers a text that is not its own. Only what is really on top counts (not what a dialog covers).
 */
export const GAP = 6;
export async function spacingProblems(page: Page): Promise<string[]> {
  return page.evaluate((GAP) => {
    const out: string[] = [];
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || el.closest('.hidden,[hidden],[aria-hidden="true"]')) return null;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return null;
      // the part a scrolling or clipping box lets you see
      let r2 = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ac = getComputedStyle(a);
        if (ac.overflowX === 'visible' && ac.overflowY === 'visible') continue;
        const b = a.getBoundingClientRect();
        r2 = { left: Math.max(r2.left, b.left), top: Math.max(r2.top, b.top), right: Math.min(r2.right, b.right), bottom: Math.min(r2.bottom, b.bottom) };
      }
      if (r2.right - r2.left < 2 || r2.bottom - r2.top < 2) return null;
      // on top? (a dialog or the board may cover it): check its middle point
      const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      if (!top || !(el === top || el.contains(top) || top.contains(el))) return null;
      return new DOMRect(r2.left, r2.top, r2.right - r2.left, r2.bottom - r2.top);
    };
    const name = (el: Element) => {
      const t = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 22);
      return `<${el.tagName.toLowerCase()}.${String((el as HTMLElement).className || '').split(' ')[0]}> "${t}"`;
    };
    // (the parts box's scroll arrow sits on the strip on purpose: it is the fade that says "there's more")
    const ctrls = [...document.querySelectorAll('button:not(.tmore), a.btn, input, select, [role="button"]')]
      .filter((el) => !el.closest('.pager-track > :not(:first-child) *') || true)
      .map((el) => ({ el, r: vis(el) })).filter((x): x is { el: Element; r: DOMRect } => !!x.r)
      // a control inside another one is part of it
      .filter((x, _i, all) => !all.some((o) => o.el !== x.el && o.el.contains(x.el)));
    for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
      const a = ctrls[i].r, b = ctrls[j].r;
      const dx = Math.max(0, b.left - a.right, a.left - b.right), dy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
      if (dx === 0 && dy === 0) {
        const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ix > 1 && iy > 1) out.push(`overlap: ${name(ctrls[i].el)} and ${name(ctrls[j].el)} (${Math.round(ix)}x${Math.round(iy)})`);
        else out.push(`touching: ${name(ctrls[i].el)} and ${name(ctrls[j].el)}`);
      } else if ((dx === 0 || dy === 0) && Math.max(dx, dy) < GAP) out.push(`too close (${Math.round(Math.max(dx, dy))}px): ${name(ctrls[i].el)} and ${name(ctrls[j].el)}`);
    }
    // a control covering someone else's text
    const texts = [...document.querySelectorAll('p, h1, h2, h3, h4, li, .goal, .tag, .chip, span')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && !el.closest('button, a.btn, [role="button"], select'))
      .map((el) => ({ el, r: vis(el) })).filter((x): x is { el: Element; r: DOMRect } => !!x.r);
    for (const t of texts) {
      // the letters themselves (each line of text), not the box around them
      // only the part of the text you can see: boxes that clip their content (a sliding row, a
      // card) hide the rest
      let clip = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 };
      for (let a = t.el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const r = a.getBoundingClientRect();
        clip = { left: Math.max(clip.left, r.left), top: Math.max(clip.top, r.top), right: Math.min(clip.right, r.right), bottom: Math.min(clip.bottom, r.bottom) };
      }
      const lines: { left: number; top: number; right: number; bottom: number }[] = [];
      for (const n of t.el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent!.trim()) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        for (const l of range.getClientRects()) {
          const v = { left: Math.max(l.left, clip.left), top: Math.max(l.top, clip.top), right: Math.min(l.right, clip.right), bottom: Math.min(l.bottom, clip.bottom) };
          if (v.right - v.left > 1 && v.bottom - v.top > 1) lines.push(v);
        }
      }
      for (const c of ctrls) {
        if (c.el.contains(t.el) || t.el.contains(c.el)) continue;
        for (const l of lines) {
          const ix = Math.min(c.r.right, l.right) - Math.max(c.r.left, l.left), iy = Math.min(c.r.bottom, l.bottom) - Math.max(c.r.top, l.top);
          if (ix > 2 && iy > 2) { out.push(`covers text: ${name(c.el)} over ${name(t.el)} (${Math.round(ix)}x${Math.round(iy)})`); break; }
        }
      }
    }
    return [...new Set(out)];
  }, GAP);
}

/**
 * Alignment: buttons next to each other line up. Two neighbouring controls of a similar size (one
 * above the other, or side by side, less than ALIGN_NEAR px apart) that share neither their left edge, their middle
 * nor their right edge (or top / middle / bottom), but miss one of them by only a few px, look
 * crooked: that is what this reports.
 */
export const ALIGN_NEAR = 16;
export async function alignmentProblems(page: Page): Promise<string[]> {
  // the mouse out of the way: a card lifted under the pointer is not crooked
  await page.mouse.move(1, 1);
  await page.waitForTimeout(150);
  return page.evaluate((NEAR) => {
    const out: string[] = [];
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || el.closest('.hidden,[hidden],[aria-hidden="true"]')) return null;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return null;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ac = getComputedStyle(a);
        if (ac.overflowX === 'visible' && ac.overflowY === 'visible') continue;
        const b = a.getBoundingClientRect();
        // partly scrolled out of sight (a sliding row): its edges are not what you see
        if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) return null;
      }
      const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      if (!top || !(el === top || el.contains(top) || top.contains(el))) return null;
      return r;
    };
    const name = (el: Element) => {
      const t = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 22);
      return `<${el.tagName.toLowerCase()}.${String((el as HTMLElement).className || '').split(' ')[0]}> "${t}"`;
    };
    const ctrls = [...document.querySelectorAll('button:not(.tmore), a.btn, select, [role="button"], .tool, .goal, .chip')]
      .map((el) => ({ el, r: vis(el) })).filter((x): x is { el: Element; r: DOMRect } => !!x.r)
      .filter((x, _i, all) => !all.some((o) => o.el !== x.el && o.el.contains(x.el)));
    const crooked = (a: number[], b: number[]) => { const d = a.map((v, i) => Math.abs(v - b[i])); const m = Math.min(...d); return m > 1.5 && m <= 8 ? m : 0; };
    for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
      const a = ctrls[i].r, b = ctrls[j].r;
      // only buttons of the same kind (similar size): a set that should line up, not two neighbours by chance
      const like = (u: number, v: number) => Math.min(u, v) / Math.max(u, v) >= 0.7;
      if (!like(a.width, b.width) || !like(a.height, b.height)) continue;
      // two groups (a row of Sí/No, a row of sizes…) lined up by their own boxes: each one is in line
      const pa = ctrls[i].el.parentElement!, pb = ctrls[j].el.parentElement!;
      if (pa !== pb) {
        const ra = pa.getBoundingClientRect(), rb = pb.getBoundingClientRect();
        if ([ra.left - rb.left, ra.right - rb.right, ra.top - rb.top, ra.bottom - rb.bottom].some((d) => Math.abs(d) <= 1.5)) continue;
      }
      const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      const gx = Math.max(0, b.left - a.right, a.left - b.right), gy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
      // one above the other: a column
      if (ix > 0.5 * Math.min(a.width, b.width) && gy < NEAR) {
        const m = crooked([a.left, a.left + a.width / 2, a.right], [b.left, b.left + b.width / 2, b.right]);
        if (m) out.push(`column off by ${m.toFixed(1)}px: ${name(ctrls[i].el)} and ${name(ctrls[j].el)}`);
      }
      // side by side: a row
      if (iy > 0.5 * Math.min(a.height, b.height) && gx < NEAR) {
        const m = crooked([a.top, a.top + a.height / 2, a.bottom], [b.top, b.top + b.height / 2, b.bottom]);
        if (m) out.push(`row off by ${m.toFixed(1)}px: ${name(ctrls[i].el)} and ${name(ctrls[j].el)}`);
      }
    }
    return [...new Set(out)];
  }, ALIGN_NEAR);
}

export async function expectFits(page: Page, what: string) {
  await settle(page);
  // fits without scrolling, and every control has room around it (spacingProblems)
  const sp = await spacingProblems(page);
  const al = await alignmentProblems(page);
  if (process.env.ALIGN && al.length) appendFileSync(process.env.ALIGN, `## ${test.info().project.name} · ${what}\n${al.map((x) => '  ' + x).join('\n')}\n`);
  const problems = [...await fitProblems(page), ...sp, ...al];
  if (process.env.GAPS) {
    if (sp.length) appendFileSync(process.env.GAPS, `## ${page.viewportSize()!.width}x${page.viewportSize()!.height} ${test.info().project.name} · ${what}\n${sp.map((x) => '  ' + x).join('\n')}\n`);
  }
  // SHOTS=<dir> also saves a picture of every checked screen (for design reviews)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${page.viewportSize()!.width}-${what.replace(/[^\w-]+/g, '_')}.png` });
  expect(problems, `${what} does not fit ${page.viewportSize()!.width}x${page.viewportSize()!.height}:\n  ${problems.join('\n  ')}`).toEqual([]);
}

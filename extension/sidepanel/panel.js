/* global RGAA_THEMES, BOOKMARKLETS, AUTOCOMPLETE_TOKENS */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const BM_BY_ID = Object.fromEntries(BOOKMARKLETS.map((b) => [b.id, b]));
const BM_BY_CRIT = {};
BOOKMARKLETS.forEach((b) => b.criteres.forEach((c) => (BM_BY_CRIT[c] ||= []).push(b)));
const HOSTS = { origins: ['<all_urls>'] };
const VALIDATOR_URL = 'https://validator.w3.org/nu/?showsource=yes&nocache=';

let activeIds = new Set();
const OPT_KEY = 'vcbm-options';
let options = (() => {
  try {
    return JSON.parse(localStorage.getItem(OPT_KEY)) || {};
  } catch {
    return {};
  }
})();
/** Valeur d'une option (choix mémorisé, sinon valeur par défaut du catalogue) */
const optValue = (o) => (o.id in options ? !!options[o.id] : !!o.default);
/** Options d'un bookmarklet à transmettre à la page */
const optsFor = (bm) => Object.fromEntries((bm.options || []).map((o) => [o.id, optValue(o)]));
/** Nom d'un bookmarklet dans les messages (« Bookmarklet Images »), sans numéro */
const bmName = (bm) => `Bookmarklet ${bm.label}`;
/** Libellé du switch selon son état (et le critère, si le bookmarklet en couvre plusieurs) */
const switchText = (bm, on, crit) => {
  const l = (crit && bm.labelsByCrit?.[crit]) || bm.labels;
  return l ? (on ? l.on || l.off : l.off) : bm.label;
};
let counts = []; // compteurs des bookmarklets actifs (VCBM.counts), affichés en bas du panneau
let reports = {}; // id du bookmarklet -> résultats renvoyés par la page (VCBM.report)
const cssInjected = new Map(); // tabId -> url pour laquelle core.css est injecté

/* ------------------------------------------------------------------ */
/* Accès à l'onglet actif                                              */
/* ------------------------------------------------------------------ */

async function getTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function isScriptable(tab) {
  return tab && /^(https?|file):/.test(tab.url || '');
}

async function exec(tabId, opts) {
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, ...opts });
  if (res?.error) throw new Error(String(res.error.message || res.error));
  return res?.result;
}

/** Appelle VCBM dans la page en renvoyant les exceptions sous forme de message lisible */
async function callPage(tabId, method, ...args) {
  const r = await exec(tabId, {
    func: async (m, a) => {
      try {
        if (!window.VCBM) return { error: 'Moteur des bookmarklets non chargé dans la page.' };
        return { value: await window.VCBM[m](...a) };
      } catch (e) {
        return { error: `${e.message}` };
      }
    },
    args: [method, args],
  });
  if (r?.error) throw new Error(r.error);
  return r?.value;
}

async function inject(tab, bm) {
  if (cssInjected.get(tab.id) !== tab.url) {
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['/content/core.css'] });
    cssInjected.set(tab.id, tab.url);
  }
  // Chemins absolus : Firefox résout les chemins relatifs depuis la page appelante (sidepanel/)
  const files = ['/content/core.js'];
  if (bm && bm.type !== 'reset') files.push(`/content/bm/${bm.id}.js`);
  await exec(tab.id, { files });
}

/* ------------------------------------------------------------------ */
/* Actions                                                              */
/* ------------------------------------------------------------------ */

/* Firefox : les permissions d'hôte MV3 doivent être accordées explicitement */
async function hasHostAccess() {
  try {
    return await chrome.permissions.contains(HOSTS);
  } catch {
    return true;
  }
}

async function checkPermission() {
  $('#permission').hidden = await hasHostAccess();
}

async function requestPermission() {
  const ok = await chrome.permissions.request(HOSTS);
  await checkPermission();
  setStatus(ok ? 'Accès aux sites autorisé.' : 'Accès aux sites refusé : les bookmarklets ne pourront pas être lancés.', !ok);
  if (ok) refreshState();
}

async function runBookmarklet(id) {
  const bm = BM_BY_ID[id];
  if (!(await hasHostAccess())) {
    $('#permission').hidden = false;
    setStatus('Autorisez d\'abord l\'accès aux sites (bouton en haut du panneau).', true);
    $('#grant').focus();
    return;
  }
  const tab = await getTab();
  if (!isScriptable(tab)) {
    setStatus('Les bookmarklets ne peuvent pas être lancés sur cette page (page interne du navigateur).', true);
    return;
  }
  setBusy(id, true);
  try {
    await inject(tab, bm);
    if (bm.type === 'reset') {
      await callPage(tab.id, 'reset');
      setStatus('Toutes les annotations ont été retirées.');
    } else if (bm.type === 'validate') {
      await callPage(tab.id, 'toggle', id);
      const source = await exec(tab.id, { func: () => window.__vcBmSource });
      sendToValidator(source);
      setStatus('Code source envoyé au validateur W3C (nouvel onglet).');
    } else {
      const on = await callPage(tab.id, 'toggle', id, optsFor(bm));
      const report = on ? await callPage(tab.id, 'report', id) : null;
      const summary = report ? ` : ${reportSummary(report)}` : '';
      if (bm.id === 'keyboard') await keyboardTest(tab);
      else if (bm.type === 'action') setStatus(`${switchText(bm, false)} : test lancé.`);
      else setStatus(`${bmName(bm)} ${on ? 'activé' : 'désactivé'}${summary}.`);
    }
  } catch (e) {
    console.error(e);
    setStatus(`Erreur : ${e.message}`, true);
  } finally {
    setBusy(id, false);
    await refreshState();
  }
}

/** 12.10 : spinner animé sur le bouton pendant le test des raccourcis clavier */
async function keyboardTest(tab) {
  const btns = [...document.querySelectorAll('.bm-btn[data-bm="keyboard"]')];
  btns.forEach((b) => {
    b.classList.add('is-running');
    b.dataset.label = b.textContent;
    b.textContent = 'Test en cours…';
  });
  setStatus('Test des raccourcis clavier en cours : appui simulé sur chaque touche caractère…');
  try {
    await exec(tab.id, { func: async () => window.__vcBmKeyboardDone && (await window.__vcBmKeyboardDone) });
    setStatus('Test des raccourcis clavier terminé : vérifiez si des raccourcis ont eu des effets sur la page.');
  } finally {
    btns.forEach((b) => {
      b.classList.remove('is-running');
      b.textContent = b.dataset.label;
    });
  }
}

/** Envoi au validateur Nu du W3C (formulaire POST multipart) */
function sendToValidator(source) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = VALIDATOR_URL + Math.random();
  form.target = '_blank';
  form.enctype = 'multipart/form-data';
  form.hidden = true;
  const ta = document.createElement('textarea');
  ta.name = 'content';
  ta.value = source || '';
  form.appendChild(ta);
  document.body.appendChild(form);
  form.submit();
  form.remove();
}

/** Récupère les bookmarklets actifs dans l'onglet courant */
async function refreshState() {
  const tab = await getTab();
  $('#page-url').textContent = tab?.url || '—';
  activeIds = new Set();
  reports = {};
  counts = [];
  if (isScriptable(tab)) {
    try {
      const st = await exec(tab.id, {
        func: () => {
          if (!window.VCBM) return { active: [], reports: {}, counts: [] };
          const active = window.VCBM.state().active;
          const reports = {};
          active.forEach((id) => {
            const r = window.VCBM.report(id);
            if (r) reports[id] = r;
          });
          return { active, reports, counts: window.VCBM.counts ? window.VCBM.counts() : [] };
        },
      });
      (st?.active || []).forEach((id) => activeIds.add(id));
      reports = st?.reports || {};
      counts = st?.counts || [];
    } catch {
      /* page non accessible */
    }
  }
  renderReports();
  renderCounter();
  document.querySelectorAll('input.bm-toggle[data-bm]').forEach((i) => (i.checked = activeIds.has(i.dataset.bm)));
  document.querySelectorAll('.bm-switch[data-bm]').forEach((l) => {
    l.querySelector('.switch__label').textContent = switchText(BM_BY_ID[l.dataset.bm], activeIds.has(l.dataset.bm), l.dataset.crit);
  });
  // Les options (et contenus associés) d'un bookmarklet ne sont proposés que lorsqu'il est actif
  document.querySelectorAll('.bm-option[data-bm], .bm-extra[data-bm]').forEach((o) => (o.hidden = !activeIds.has(o.dataset.bm)));
  // 8.5 : titre de la page
  pageTitle = tab?.title || null;
  if (isScriptable(tab)) {
    try {
      pageTitle = (await exec(tab.id, { func: () => document.title })) ?? '';
    } catch {
      /* page non accessible : titre de l'onglet */
    }
  }
  document.querySelectorAll('[data-role="page-title"]').forEach((p) => (p.textContent = pageTitleText()));
}

/* ------------------------------------------------------------------ */
/* Rendu                                                                */
/* ------------------------------------------------------------------ */

/*
 * Bookmarklet à état (toggle) : composant Switch du Design System VC
 * (_switch.css du site vincentcharron.fr, celui du sélecteur de thème).
 */
let switchUid = 0;
function bmSwitch(bm, crit) {
  const label = document.createElement('label');
  label.className = 'switch switch--sm bm-switch';
  label.title = bm.description;
  label.dataset.bm = bm.id;
  if (crit) label.dataset.crit = crit;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.className = 'switch__input sr-only bm-toggle';
  input.setAttribute('role', 'switch');
  input.id = `bm-${bm.id}-${++switchUid}`;
  input.dataset.bm = bm.id;
  input.checked = activeIds.has(bm.id);
  input.addEventListener('change', () => runBookmarklet(bm.id));
  const track = document.createElement('span');
  track.className = 'switch__track';
  track.setAttribute('aria-hidden', 'true');
  const thumb = document.createElement('span');
  thumb.className = 'switch__thumb';
  track.appendChild(thumb);
  const text = document.createElement('span');
  text.className = 'switch__label';
  text.textContent = switchText(bm, input.checked, crit);
  label.append(input, track, text);
  return label;
}

/** Bouton (bookmarklets ponctuels) ou switch (bookmarklets à état) */
function bmButton(bm, crit) {
  if (bm.type === 'toggle') return bmSwitch(bm, crit);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn btn--sm ${bm.type === 'reset' ? 'btn--accent' : 'btn--secondary'} bm-btn`;
  btn.dataset.bm = bm.id;
  btn.title = bm.description;
  btn.textContent = switchText(bm, false, crit);
  if (bm.type === 'validate') btn.append(document.createTextNode(' ↗'));
  btn.addEventListener('click', () => runBookmarklet(bm.id));
  return btn;
}

/** Case à cocher d'une option de bookmarklet */
function optionCheckbox(bm, o, suffix) {
  const label = document.createElement('label');
  label.className = 'checkbox-label bm-option';
  label.dataset.bm = bm.id;
  label.hidden = !activeIds.has(bm.id);
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = `opt-${o.id}-${suffix}`;
  input.dataset.opt = o.id;
  input.checked = optValue(o);
  input.addEventListener('change', () => setOption(bm, o, input.checked));
  label.htmlFor = input.id;
  label.append(input, ` ${o.label}`);
  return label;
}

async function setOption(bm, o, value) {
  options[o.id] = value;
  try {
    localStorage.setItem(OPT_KEY, JSON.stringify(options));
  } catch {
    /* stockage indisponible : l'option vaut pour la session */
  }
  document.querySelectorAll(`input[data-opt="${o.id}"]`).forEach((i) => (i.checked = value));
  const what = `« ${o.label} » ${value ? 'coché' : 'décoché'}`;
  if (!activeIds.has(bm.id)) {
    setStatus(`${what} : appliqué au prochain lancement.`);
    return;
  }
  try {
    const tab = await getTab();
    await inject(tab, bm);
    await callPage(tab.id, 'restart', bm.id, optsFor(bm));
    setStatus(`${what} : annotations mises à jour dans la page.`);
  } catch (e) {
    setStatus(`Erreur : ${e.message}`, true);
  }
  await refreshState();
}

function renderGeneralTools() {
  const row = $('#general-tools');
  BOOKMARKLETS.filter((b) => b.general).forEach((b) => row.appendChild(bmButton(b)));
  row.appendChild(themeSwitch());
}

/* ------------------------------------------------------------------ */
/* Mode sombre / clair du panneau                                       */
/* Par défaut : préférence du navigateur (suivie en direct). Un choix   */
/* de l'utilisateur est mémorisé et force les règles « dark » du CSS.   */
/* ------------------------------------------------------------------ */

const THEME_KEY = 'vcbm-theme';
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const darkRules = [];
for (const sheet of document.styleSheets) {
  try {
    for (const r of sheet.cssRules) {
      if (r instanceof CSSMediaRule && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) darkRules.push([r, r.media.mediaText]);
    }
  } catch {
    /* feuille inaccessible */
  }
}
const savedTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
};
function applyTheme() {
  const saved = savedTheme();
  const dark = saved ? saved === 'dark' : darkMQ.matches;
  // Choix forcé : les règles « dark » s'appliquent toujours (all) ou jamais (not all)
  darkRules.forEach(([r, orig]) => (r.media.mediaText = saved ? (dark ? 'all' : 'not all') : orig));
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelectorAll('input.theme-toggle').forEach((i) => (i.checked = dark));
}
darkMQ.addEventListener('change', applyTheme);

function themeSwitch() {
  const label = document.createElement('label');
  label.className = 'switch switch--sm';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.className = 'switch__input sr-only theme-toggle';
  input.setAttribute('role', 'switch');
  input.addEventListener('change', () => {
    try {
      localStorage.setItem(THEME_KEY, input.checked ? 'dark' : 'light');
    } catch {
      /* stockage indisponible */
    }
    applyTheme();
    setStatus(`Mode ${input.checked ? 'sombre' : 'clair'} activé.`);
  });
  const track = document.createElement('span');
  track.className = 'switch__track';
  track.setAttribute('aria-hidden', 'true');
  const thumb = document.createElement('span');
  thumb.className = 'switch__thumb';
  track.appendChild(thumb);
  const text = document.createElement('span');
  text.className = 'switch__label';
  text.textContent = 'Mode sombre';
  label.append(input, track, text);
  return label;
}

function renderThemeSelect() {
  const sel = $('#theme');
  sel.add(new Option('Toutes les thématiques', ''));
  RGAA_THEMES.forEach((t) => sel.add(new Option(`${t.num}. ${t.titre}`, String(t.num))));
}

const RGAA_URL = 'https://accessibilite.numerique.gouv.fr/methode/criteres-et-tests/';

function renderCriteres() {
  const list = $('#criteres-list');
  list.textContent = '';
  const theme = $('#theme').value;
  let total = 0;

  for (const t of RGAA_THEMES) {
    if (theme && String(t.num) !== theme) continue;
    const crits = t.criteres;

    const h3 = document.createElement('h3');
    h3.className = 'theme-title';
    h3.dataset.theme = String(t.num);
    h3.textContent = `${t.num}. ${t.titre}`;
    const ul = document.createElement('ul');
    ul.className = 'crit-list';

    // Bookmarklets communs à la thématique : un seul bouton en tête du bloc
    const head = BOOKMARKLETS.filter((b) => b.enTete && t.criteres.some((c) => b.criteres.includes(c.id)));
    let tools = null;
    if (head.length) {
      tools = document.createElement('div');
      tools.className = 'theme-tools';
      tools.setAttribute('role', 'group');
      tools.setAttribute('aria-label', `Bookmarklet de la thématique ${t.titre}`);
      head.forEach((b) => {
        tools.append(bmButton(b));
        (b.options || []).forEach((o) => tools.appendChild(optionCheckbox(b, o, `theme${t.num}`)));
      });
    }

    for (const c of crits) {
      total++;
      const bms = BM_BY_CRIT[c.id] || [];
      const li = document.createElement('li');
      li.className = 'crit' + (bms.length ? '' : ' untooled');
      li.id = `crit-${c.id.replace('.', '-')}`;
      li.tabIndex = -1;

      const h4 = document.createElement('h4');
      // Lien vers le critère sur le site officiel du RGAA (nouvel onglet)
      const num = document.createElement('a');
      num.className = 'num crit-link';
      num.href = `${RGAA_URL}#${c.id}`;
      num.target = '_blank';
      num.rel = 'noopener';
      const nw = document.createElement('span');
      nw.className = 'sr-only';
      nw.textContent = ' sur le site du RGAA (nouvel onglet)';
      num.append(`Critère ${c.id}`, nw);
      const badge = document.createElement('span');
      badge.className = 'badge' + (c.niveau === 'AA' ? ' badge--yellow' : '');
      badge.textContent = c.niveau;
      badge.setAttribute('aria-label', `niveau ${c.niveau}`);
      h4.append(num, badge);

      const p = document.createElement('p');
      p.className = 'title';
      p.textContent = c.titre;
      li.append(h4, p);

      // Critères de contraste : le bloc de vérification manuelle précède le switch
      if (CONTRAST_TOOLS[c.id]) li.appendChild(contrastTool(c.id));
      const rowBms = bms.filter((b) => !b.enTete);
      if (rowBms.length) {
        const row = document.createElement('div');
        row.className = 'bm-row';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', `Bookmarklets du critère ${c.id}`);
        rowBms.forEach((b) => row.appendChild(bmButton(b, c.id)));
        li.appendChild(row);
      }
      // Outils propres à certains critères (sans bookmarklet dans la page)
      if (c.id === '8.5') li.appendChild(pageTitleInfo());
      if (c.id === '11.13') li.appendChild(autocompleteValues());
      ul.appendChild(li);
    }
    list.append(h3, ...(tools ? [tools] : []), ul);
  }
  renderReports();
  $('#crit-count').textContent = `${total} critère${total > 1 ? 's' : ''} affiché${total > 1 ? 's' : ''}`;
}

/* ------------------------------------------------------------------ */
/* Outils propres à certains critères                                  */
/* ------------------------------------------------------------------ */

/** 8.5 : titre de la page, affiché directement (mis à jour à chaque changement d'onglet) */
function pageTitleInfo() {
  const p = document.createElement('p');
  p.className = 'page-title-info';
  p.dataset.role = 'page-title';
  p.textContent = pageTitle == null ? 'Titre de la page détecté : …' : pageTitleText();
  return p;
}
let pageTitle = null; // null : inconnu (page non accessible)
const pageTitleText = () =>
  pageTitle ? `Titre de la page détecté : « ${pageTitle} »` : 'Titre de la page détecté : aucun (élément <title> absent ou vide)';

/** 11.13 : valeurs possibles de autocomplete, sous le switch, et switch de désactivation en bas de liste */
function autocompleteValues() {
  const bm = BM_BY_ID.autocomplete;
  const box = document.createElement('div');
  box.className = 'bm-extra ac-values';
  box.dataset.bm = bm.id;
  box.hidden = !activeIds.has(bm.id);
  const h = document.createElement('h5');
  h.className = 'ct-title';
  h.textContent = 'Valeurs possibles de autocomplete';
  const ul = document.createElement('ul');
  ul.className = 'ac-list';
  AUTOCOMPLETE_TOKENS.forEach(([t, d]) => {
    const li = document.createElement('li');
    const code = document.createElement('code');
    code.textContent = t;
    li.append(code, ` – ${d}`);
    ul.appendChild(li);
  });
  box.append(h, ul, bmSwitch(bm, '11.13'));
  return box;
}

function setStatus(msg, error = false) {
  const s = $('#status');
  s.textContent = msg;
  s.classList.toggle('error', error);
  clearTimeout(setStatus.t);
  setStatus.t = setTimeout(() => (s.textContent = ''), 6000);
}

function setBusy(id, busy) {
  document.querySelectorAll(`.bm-btn[data-bm="${id}"], input.bm-toggle[data-bm="${id}"]`).forEach((b) => {
    b.disabled = busy;
    b.setAttribute('aria-busy', String(busy));
  });
}

/* ------------------------------------------------------------------ */
/* Résultats affichés dans le panneau (ex. 02 Cadres)                  */
/* ------------------------------------------------------------------ */

const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

function reportSummary(r) {
  if (r.kind === 'frames') {
    if (!r.total) return 'aucun cadre dans la page';
    return `${plural(r.total, 'cadre')}${r.missing ? `, ${r.missing} sans titre` : ''}`;
  }
  if (r.kind === 'contrast') {
    if (!r.total) return 'aucun texte visible';
    let s = `${plural(r.total, 'élément texte', 'éléments texte')}, ${r.fails} sous le seuil`;
    if (r.images) s += `, ${r.images} sur image de fond`;
    return s;
  }
  if (r.kind === 'headings') return r.total ? plural(r.total, 'titre') : 'aucun titre';
  if (r.kind === 'landmarks') return r.total ? plural(r.total, 'élément de structure', 'éléments de structure') : "aucun élément de structure";
  return '';
}

/** Bouton « Montrer » d'un élément listé dans un résultat */
function showButton(id, index, label, text = 'Montrer') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn--sm btn--secondary';
  btn.textContent = text;
  if (text === 'Montrer') btn.setAttribute('aria-label', `Montrer : ${label}`);
  btn.addEventListener('click', () => revealItem(id, index, label));
  return btn;
}

/*
 * 9.1 : structure simplifiée des titres, indentée selon le niveau (à la manière de
 * HeadingsMap). Signale les niveaux sautés et l'absence de h1 ; les titres cachés ne sont pas affichés.
 */
function headingsMap(sec, id, r) {
  if (!r.items.length) return;
  const h1 = r.items.filter((i) => i.level === 1).length;
  if (!h1) {
    const p = document.createElement('p');
    p.className = 'report-hint is-warn';
    p.textContent = '⚠ Aucun titre de niveau 1.';
    sec.appendChild(p);
  }
  const ol = document.createElement('ol');
  ol.className = 'hmap';
  let prev = 0;
  r.items.forEach((it) => {
    const li = document.createElement('li');
    li.className = 'hmap-item';
    li.style.setProperty('--lvl', String(Math.min(it.level, 9) - 1));
    const before = prev;
    const skipped = before && it.level > before + 1;
    if (skipped || it.error) li.classList.add('is-warn');
    prev = it.level;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hmap-btn';
    const lvl = document.createElement('span');
    lvl.className = 'hmap-lvl';
    lvl.textContent = `H${it.level}`;
    const txt = document.createElement('span');
    txt.className = 'hmap-text';
    txt.textContent = it.text || '(titre vide)';
    btn.append(lvl, txt);
    btn.title = `Montrer ce titre dans la page (<${it.tag}>)`;
    btn.addEventListener('click', () => revealItem(id, it.index, `Titre « ${(it.text || '').slice(0, 40)} »`));
    li.appendChild(btn);
    const notes = [];
    if (skipped) notes.push(`⚠ niveau sauté (H${before} → H${it.level})`);
    if (it.error) notes.push('erreur, voir l’encart');
    if (it.tag !== `h${it.level}`) notes.push(`<${it.tag}>`);
    if (notes.length) {
      const n = document.createElement('span');
      n.className = 'hmap-note';
      n.textContent = notes.join(' · ');
      li.appendChild(n);
    }
    ol.appendChild(li);
  });
  sec.appendChild(ol);
}

/** 9.2 : liste des éléments de structure (landmarks) */
function landmarksList(sec, id, r) {
  if (!r.items.length) return;
  const ol = document.createElement('ol');
  ol.className = 'report-list lm-list';
  r.items.forEach((it) => {
    const li = document.createElement('li');
    li.className = `report-item ${it.error ? 'is-ko' : 'is-ok'}`;
    const head = document.createElement('p');
    head.className = 'report-head';
    const code = document.createElement('code');
    code.textContent = `<${it.tag}>`;
    head.append(code, ` ${it.role ? `role ${it.role}` : 'sans rôle'}`);
    if (it.name) head.append(` « ${it.name} »`);
    if (it.error) {
      const b = document.createElement('span');
      b.className = 'badge badge--error';
      b.textContent = 'Erreur';
      head.append(' ', b);
    }
    li.append(head, showButton(id, it.index, `<${it.tag}>${it.name ? ` « ${it.name} »` : ''}`));
    ol.appendChild(li);
  });
  sec.appendChild(ol);
}

/** Construit le bloc de résultats d'un bookmarklet */
function reportBlock(id, r, headingLevel = 4) {
  const bm = BM_BY_ID[id];
  const sec = document.createElement('section');
  sec.className = 'report';
  const hid = `report-${id}-${headingLevel}`;
  sec.setAttribute('aria-labelledby', hid);

  const h = document.createElement(`h${headingLevel}`);
  h.id = hid;
  h.className = 'report-title';
  h.textContent = `Résultats du bookmarklet ${bm.label} : ${reportSummary(r)}`;
  sec.appendChild(h);

  if (r.kind === 'contrast') {
    contrastList(sec, id, r);
    return sec;
  }
  if (r.kind === 'headings') {
    headingsMap(sec, id, r);
    return sec;
  }
  if (r.kind === 'landmarks') {
    landmarksList(sec, id, r);
    return sec;
  }

  if (r.kind === 'frames' && r.items.length) {
    const ol = document.createElement('ol');
    ol.className = 'report-list';
    r.items.forEach((it) => {
      const li = document.createElement('li');
      li.className = `report-item ${it.ok ? 'is-ok' : 'is-ko'}`;

      const head = document.createElement('p');
      head.className = 'report-head';
      const badge = document.createElement('span');
      badge.className = `badge ${it.ok ? '' : 'badge--error'}`;
      badge.textContent = it.ok ? 'Titre présent' : 'Titre manquant';
      const label = document.createElement('span');
      label.className = 'report-label';
      label.textContent = `Cadre ${it.index + 1}`;
      const tagEl = document.createElement('code');
      tagEl.textContent = `<${it.tag}>`;
      head.append(label, ' ', tagEl, ' ', badge);
      li.appendChild(head);

      const dl = document.createElement('dl');
      dl.className = 'report-props';
      const prop = (k, v, cls = '') => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        if (cls) dd.className = cls;
        dl.append(dt, dd);
      };
      if (it.title === null) prop('title', 'absent', 'ko');
      else if (!it.title.trim()) prop('title', 'vide ("")', 'ko');
      else prop('title', `"${it.title}"`);
      if (it.ariaHidden) prop('aria-hidden', 'true');
      if (it.hiddenCss) prop('Affichage', 'caché en CSS');
      if (it.src) {
        prop('src', it.src, 'src');
        dl.lastElementChild.title = it.src;
      }
      li.appendChild(dl);

      if (it.ok) {
        const hint = document.createElement('p');
        hint.className = 'report-hint';
        hint.textContent = 'Pertinence du titre à contrôler (critère 2.2).';
        li.appendChild(hint);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--sm btn--secondary';
      btn.textContent = `Montrer le cadre ${it.index + 1}`;
      btn.addEventListener('click', () => revealItem(id, it.index, `Cadre ${it.index + 1}`));
      li.appendChild(btn);
      ol.appendChild(li);
    });
    sec.appendChild(ol);
  }
  return sec;
}

/**
 * Insère les résultats : sous le switch de thématique (bookmarklet en tête de bloc)
 * ou à la fin de la carte du critère (ex. 3.2).
 */
function renderReports() {
  document.querySelectorAll('.report').forEach((n) => n.remove());
  for (const [id, r] of Object.entries(reports)) {
    const bm = BM_BY_ID[id];
    if (!bm) continue;
    if (!bm.enTete) {
      const card = document.getElementById(`crit-${bm.criteres[0].replace('.', '-')}`);
      if (card) card.appendChild(reportBlock(id, r, 5));
      continue;
    }
    const theme = bm.criteres[0]?.split('.')[0];
    const h3 = theme && document.querySelector(`.theme-title[data-theme="${theme}"]`);
    if (h3) {
      const after = h3.nextElementSibling?.classList.contains('theme-tools') ? h3.nextElementSibling : h3;
      after.after(reportBlock(id, r, 4));
    }
  }
}

/* ------------------------------------------------------------------ */
/* Compteur (bandeau bas du panneau)                                   */
/* ------------------------------------------------------------------ */

let lastCounts = '';
function renderCounter() {
  const key = JSON.stringify(counts);
  if (key === lastCounts) return;
  lastCounts = key;
  const box = $('#counter');
  box.textContent = '';
  box.hidden = !counts.length;
  for (const { id, items } of counts) {
    const bm = BM_BY_ID[id];
    const p = document.createElement('p');
    p.className = 'counter-line';
    const name = document.createElement('strong');
    name.textContent = bm ? bm.label : id;
    const ul = document.createElement('ul');
    items.forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    });
    p.append(name, ' : ');
    box.append(p, ul);
  }
}

/** Mise à jour régulière du compteur (la page peut relancer une analyse, ex. images ajoutées) */
setInterval(async () => {
  if (!activeIds.size || document.hidden) return;
  const tab = await getTab();
  if (!isScriptable(tab)) return;
  try {
    counts = (await exec(tab.id, { func: () => (window.VCBM?.counts ? window.VCBM.counts() : []) })) || [];
    renderCounter();
  } catch {
    /* page indisponible */
  }
}, 2000);

/* ------------------------------------------------------------------ */
/* Contrastes (critères 3.2 et 3.3)                                    */
/* ------------------------------------------------------------------ */

const hexToRgb = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
};
const rgbStringToHex = (s) => {
  const p = String(s).match(/[\d.]+/g);
  if (!p) return null;
  return '#' + p.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('');
};
function contrastRatio(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return null;
  const lum = (c) =>
    ['r', 'g', 'b']
      .map((k) => {
        const v = c[k] / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      })
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
const fmtRatio = (v) => `${(Math.floor(v * 100) / 100).toFixed(2)}:1`;

/** Verdict ✓ / ✗ avec une alternative textuelle */
function verdict(ok) {
  const s = document.createElement('span');
  s.className = `verdict ${ok ? 'is-ok' : 'is-ko'}`;
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = ok ? '✓' : '✗';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = ok ? 'conforme' : 'non conforme';
  s.append(icon, sr);
  return s;
}

/**
 * Regroupe les textes qui partagent les mêmes informations de contraste :
 * couleurs du texte et du fond, taille, graisse et présence d'une image de fond
 * (donc même rapport, même seuil, même verdict).
 */
function groupContrasts(items) {
  const groups = new Map();
  for (const it of items) {
    const key = [it.fg, it.bg, it.size, it.weight, it.image].join('|');
    if (!groups.has(key)) groups.set(key, { ...it, members: [] });
    groups.get(key).members.push(it);
  }
  return [...groups.values()];
}

/** Liste des contrastes groupés : non conformes d'abord (du plus faible au plus fort), conformes repliés */
function contrastList(sec, id, r) {
  if (r.truncated) {
    const p = document.createElement('p');
    p.className = 'report-hint';
    p.textContent = `Analyse limitée aux ${r.total} premiers éléments texte.`;
    sec.appendChild(p);
  }
  const showBtn = (it, label) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--sm btn--secondary';
    btn.textContent = label;
    btn.setAttribute('aria-label', `Montrer le texte ${it.index + 1} : ${it.text.slice(0, 40)}`);
    btn.addEventListener('click', () => revealItem(id, it.index, `Texte ${it.index + 1}`));
    return btn;
  };
  const row = (g) => {
    const n = g.members.length;
    const li = document.createElement('li');
    li.className = `contrast-item ${g.ok ? 'is-ok' : 'is-ko'}`;
    const sample = document.createElement('span');
    sample.className = 'contrast-sample';
    sample.style.color = g.fg;
    sample.style.backgroundColor = g.bg;
    sample.setAttribute('aria-hidden', 'true');
    sample.textContent = 'Aa';
    const main = document.createElement('div');
    main.className = 'contrast-main';
    const line = document.createElement('p');
    line.className = 'contrast-line';
    const ratio = document.createElement('strong');
    ratio.textContent = fmtRatio(g.ratio);
    const seuil = document.createElement('span');
    seuil.className = 'contrast-meta';
    seuil.textContent = `seuil ${g.threshold}:1 (${g.large ? 'grand texte' : 'texte'} ${g.size}px, ${g.weight})`;
    line.append(verdict(g.ok), ' ', ratio, ' ', seuil);
    const colors = document.createElement('p');
    colors.className = 'contrast-meta';
    colors.textContent = `Texte ${g.fg} · Fond ${g.bg}${g.image ? ' · ⚠ image de fond : à vérifier' : ''}`;
    main.append(line, colors);

    if (n === 1) {
      const txt = document.createElement('p');
      txt.className = 'contrast-text';
      txt.textContent = `<${g.tag}> ${g.text}`;
      main.insertBefore(txt, colors);
      main.appendChild(showBtn(g, 'Montrer')); // sous le texte auquel il se rapporte
      li.append(sample, main);
      return li;
    }
    // Plusieurs éléments : liste repliable et un seul bouton qui les montre tous
    const det = document.createElement('details');
    det.className = 'contrast-members';
    const sum = document.createElement('summary');
    sum.textContent = `${n} éléments`;
    const ol = document.createElement('ol');
    g.members.forEach((m) => {
      const mi = document.createElement('li');
      mi.className = 'contrast-text';
      mi.textContent = `<${m.tag}> ${m.text}`;
      ol.appendChild(mi);
    });
    det.append(sum, ol);
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'btn btn--sm btn--secondary';
    all.textContent = `Montrer les ${n} éléments`;
    all.addEventListener('click', () =>
      revealItem(id, g.members.map((m) => m.index), `${n} éléments`)
    );
    main.append(det, all);
    li.append(sample, main);
    li.classList.add('is-group');
    return li;
  };
  const groups = groupContrasts(r.items);
  const ko = groups.filter((g) => !g.ok).sort((a, b) => a.ratio - b.ratio);
  const ok = groups.filter((g) => g.ok);
  const count = (gs) => gs.reduce((s, g) => s + g.members.length, 0);
  if (ko.length) {
    const p = document.createElement('p');
    p.className = 'contrast-count';
    p.textContent = `Sous le seuil : ${plural(count(ko), 'élément')} en ${plural(ko.length, 'groupe')}`;
    const ul = document.createElement('ul');
    ul.className = 'contrast-list';
    ko.forEach((g) => ul.appendChild(row(g)));
    sec.append(p, ul);
  }
  if (ok.length) {
    const det = document.createElement('details');
    det.className = 'contrast-ok';
    const sum = document.createElement('summary');
    sum.textContent = `Textes conformes : ${plural(count(ok), 'élément')} en ${plural(ok.length, 'groupe')}`;
    const ul = document.createElement('ul');
    ul.className = 'contrast-list';
    ok.forEach((g) => ul.appendChild(row(g)));
    det.append(sum, ul);
    sec.appendChild(det);
  }
}

/*
 * Vérification manuelle :
 *  - 3.2 : « Texte » (couleur, taille et graisse lues sur l'élément cliqué dans la page)
 *          et « Fonds » (pipette) ; seuils 4.5:1 et 3:1 (grand texte) ;
 *  - 3.3 : « Premier plan » et « Fonds » (pipettes) ; seuil 3:1.
 */
const CONTRAST_TOOLS = {
  '3.2': { fg: 'Texte', fgMode: 'element' },
  '3.3': { fg: 'Premier plan', fgMode: 'pipette' },
};
const manual = {
  '3.2': { fg: '#000000', bg: '#ffffff', size: null, weight: null, source: '' },
  '3.3': { fg: '#000000', bg: '#ffffff' },
};

function colorField(critId, key, labelText, actionLabel, onAction) {
  const base = `ct-${critId.replace('.', '-')}-${key}`;
  const wrap = document.createElement('div');
  wrap.className = 'ct-field';
  const lab = document.createElement('label');
  lab.className = 'field__label';
  lab.htmlFor = base;
  lab.textContent = labelText;
  const row = document.createElement('div');
  row.className = 'ct-inputs';
  const color = document.createElement('input');
  color.type = 'color';
  color.id = base;
  color.className = 'ct-color';
  color.value = manual[critId][key];
  const hex = document.createElement('input');
  hex.type = 'text';
  hex.className = 'input ct-hex';
  hex.value = manual[critId][key];
  hex.setAttribute('aria-label', `${labelText} : code hexadécimal`);
  hex.spellcheck = false;
  const set = (v) => {
    manual[critId][key] = v;
    color.value = v;
    hex.value = v;
    updateContrast(critId);
  };
  color.addEventListener('input', () => set(color.value));
  hex.addEventListener('change', () => {
    const v = hex.value.trim().replace(/^([0-9a-f]{6})$/i, '#$1').toLowerCase();
    if (hexToRgb(v)) set(v);
    else hex.value = manual[critId][key];
  });
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn--sm btn--secondary';
  btn.textContent = actionLabel;
  btn.addEventListener('click', () => onAction(set, btn));
  row.append(color, hex, btn);
  wrap.append(lab, row);
  return wrap;
}

function contrastTool(critId) {
  const conf = CONTRAST_TOOLS[critId];
  const sec = document.createElement('section');
  sec.className = 'contrast-tool';
  sec.id = `ct-${critId.replace('.', '-')}`;
  sec.setAttribute('aria-labelledby', `${sec.id}-title`);
  const h = document.createElement('h5');
  h.id = `${sec.id}-title`;
  h.className = 'ct-title';
  h.textContent = 'Vérification manuelle';
  sec.appendChild(h);

  if (conf.fgMode === 'element') {
    sec.appendChild(
      colorField(critId, 'fg', conf.fg, 'Choisir un texte dans la page', (set, btn) => pickTextElement(critId, set, btn))
    );
    const meta = document.createElement('p');
    meta.className = 'ct-meta';
    meta.dataset.role = 'meta';
    sec.appendChild(meta);
  } else {
    sec.appendChild(colorField(critId, 'fg', conf.fg, 'Pipette', (set, btn) => pipette(set, btn, conf.fg)));
  }
  sec.appendChild(colorField(critId, 'bg', 'Fonds', 'Pipette', (set, btn) => pipette(set, btn, 'Fonds')));

  // Pipette : survols de la page bloqués par défaut, sauf si l'auditeur veut les vérifier
  const hov = document.createElement('label');
  hov.className = 'checkbox-label ct-hover';
  const hin = document.createElement('input');
  hin.type = 'checkbox';
  hin.id = `${sec.id}-hover`;
  hin.dataset.opt = 'pipetteHover';
  hin.checked = !!options.pipetteHover;
  hin.addEventListener('change', () => {
    options.pipetteHover = hin.checked;
    try {
      localStorage.setItem(OPT_KEY, JSON.stringify(options));
    } catch {
      /* stockage indisponible */
    }
    document.querySelectorAll('input[data-opt="pipetteHover"]').forEach((i) => (i.checked = hin.checked));
  });
  hov.htmlFor = hin.id;
  hov.append(hin, ' Vérifier les survols');
  sec.appendChild(hov);

  const out = document.createElement('div');
  out.className = 'ct-result';
  out.dataset.role = 'result';
  out.setAttribute('aria-live', 'polite');
  sec.appendChild(out);
  queueMicrotask(() => updateContrast(critId));
  return sec;
}

/**
 * Lien vers Contrast-Finder avec les couleurs préremplies et la recherche lancée
 * (page de résultats : couleurs de premier plan proposées, fond conservé).
 */
function contrastFinderLink(fg, bg, ratio) {
  const params = new URLSearchParams({
    foreground: fg.toUpperCase(),
    background: bg.toUpperCase(),
    isBackgroundTested: 'false',
    ratio: String(ratio),
    algo: 'HSV',
    lang: 'fr',
  });
  const p = document.createElement('p');
  p.className = 'ct-finder';
  const a = document.createElement('a');
  a.href = `https://app.contrast-finder.org/result.html?${params}`;
  a.target = '_blank';
  a.rel = 'noopener';
  const nw = document.createElement('span');
  nw.className = 'sr-only';
  nw.textContent = ' (nouvel onglet)';
  a.append('Trouver des couleurs conformes avec Contrast-Finder', nw);
  p.appendChild(a);
  return p;
}

function updateContrast(critId) {
  const sec = document.getElementById(`ct-${critId.replace('.', '-')}`);
  if (!sec) return;
  const st = manual[critId];
  const out = sec.querySelector('[data-role="result"]');
  out.textContent = '';
  const v = contrastRatio(st.fg, st.bg);
  if (v == null) return;
  const head = document.createElement('p');
  head.className = 'ct-ratio';
  head.append('Contraste : ');
  const strong = document.createElement('strong');
  strong.textContent = fmtRatio(v);
  head.appendChild(strong);
  out.appendChild(head);
  const line = (label, threshold, current) => {
    const p = document.createElement('p');
    p.className = 'ct-line' + (current ? ' is-current' : '');
    p.append(verdict(v >= threshold), ` ${label} (${threshold}:1)`);
    out.appendChild(p);
  };
  if (critId === '3.3') {
    line('Composant d\'interface ou élément graphique', 3, true);
    if (v < 3) out.appendChild(contrastFinderLink(st.fg, st.bg, 3));
    return;
  }
  const meta = sec.querySelector('[data-role="meta"]');
  if (st.size) {
    const large = st.size >= 24 || (st.size >= 18.66 && st.weight >= 700);
    meta.textContent = `${st.source} : ${Math.round(st.size * 10) / 10}px, graisse ${st.weight} → ${large ? 'grand texte' : 'texte'}`;
    line('Texte', 4.5, !large);
    line('Grand texte', 3, large);
  } else {
    meta.textContent = '';
    line('Texte', 4.5, false);
    line('Grand texte (≥ 24px, ou ≥ 18.66px en gras)', 3, false);
  }
}

/** Prépare l'onglet pour une sélection dans la page */
async function pageForPicking() {
  if (!(await hasHostAccess())) {
    $('#permission').hidden = false;
    setStatus('Autorisez d\'abord l\'accès aux sites (bouton en haut du panneau).', true);
    return null;
  }
  const tab = await getTab();
  if (!isScriptable(tab)) {
    setStatus('Sélection impossible sur cette page (page interne du navigateur).', true);
    return null;
  }
  await inject(tab, null);
  return tab;
}

/** « Choisir un texte dans la page » : couleur, taille et graisse de l'élément cliqué */
async function pickTextElement(critId, set, btn) {
  const tab = await pageForPicking();
  if (!tab) return;
  btn.disabled = true;
  setStatus('Cliquez sur un texte dans la page (Échap pour annuler).');
  try {
    const info = await callPage(tab.id, 'pick', { hover: !!options.pipetteHover });
    if (!info) return setStatus('Sélection annulée.');
    Object.assign(manual[critId], {
      size: info.fontSize,
      weight: info.fontWeight,
      source: `<${info.tag}> ${info.text.slice(0, 30)}`,
    });
    set(rgbStringToHex(info.color));
    setStatus(`Texte sélectionné : couleur ${rgbStringToHex(info.color)}, ${info.fontSize}px, graisse ${info.fontWeight}.`);
  } catch (e) {
    setStatus(`Erreur : ${e.message}`, true);
  } finally {
    btn.disabled = false;
  }
}

/**
 * Pipette en temps réel : capture de l'onglet (annotations masquées), transmise à
 * la page qui affiche une loupe sous le curseur (zoom, pastille, code hexa). Le champ
 * et le contraste sont mis à jour en direct ; Échap rétablit la couleur précédente.
 * Défilement de la page : nouvelle capture. Identique dans Chrome/Edge et Firefox.
 */
async function capture(tab) {
  await callPage(tab.id, 'captureMode', true);
  try {
    return await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  } finally {
    await callPage(tab.id, 'captureMode', false);
  }
}

async function pipette(set, btn, label) {
  const tab = await pageForPicking();
  if (!tab) return;
  const color = btn.parentElement.querySelector('.ct-color');
  const prev = color.value;
  const result = btn.closest('.contrast-tool')?.querySelector('[data-role="result"]');
  result?.setAttribute('aria-live', 'off'); // pas d'annonce à chaque couleur survolée
  btn.disabled = true;
  const onMessage = (msg, sender) => {
    if (sender.tab?.id !== tab.id || !msg) return;
    if (msg.type === 'vcbm-pipette-hover' && /^#[0-9a-f]{6}$/.test(msg.hex)) set(msg.hex);
    if (msg.type === 'vcbm-pipette-rescan') {
      capture(tab)
        .then((url) => callPage(tab.id, 'pipetteImage', url))
        .catch(() => {});
    }
  };
  chrome.runtime.onMessage.addListener(onMessage);
  try {
    const url = await capture(tab);
    const hover = !!options.pipetteHover;
    setStatus(
      `${label} : survolez la page, la loupe indique la couleur ; cliquez pour la retenir (Échap pour annuler).` +
        (hover ? ' Survols actifs : immobilisez le curseur pour mettre à jour la capture.' : '')
    );
    const hex = await callPage(tab.id, 'pipette', url, { hover });
    if (!hex) {
      set(prev);
      setStatus('Pipette annulée.');
      return;
    }
    set(hex);
    setStatus(`${label} : couleur ${hex} relevée.`);
  } catch (e) {
    set(prev);
    setStatus(`Erreur : ${e.message}`, true);
  } finally {
    chrome.runtime.onMessage.removeListener(onMessage);
    result?.setAttribute('aria-live', 'polite');
    btn.disabled = false;
  }
}

async function revealItem(id, index, label) {
  const tab = await getTab();
  try {
    const res = await callPage(tab.id, 'reveal', id, index);
    const many = Array.isArray(index) && index.length > 1;
    if (res === true) setStatus(`${label} ${many ? 'affichés et signalés' : 'affiché et signalé'} dans la page.`);
    else if (res === 'hidden')
      setStatus(`${label} : ${many ? 'éléments masqués, ils ne sont pas visibles' : "élément masqué, il n'est pas visible"} à l'écran.`, true);
    else setStatus(`${label} introuvable${many ? 's' : ''} : relancez le bookmarklet (la page a changé).`, true);
  } catch (e) {
    setStatus(`Erreur : ${e.message}`, true);
  }
}

/* ------------------------------------------------------------------ */
/* Initialisation                                                       */
/* ------------------------------------------------------------------ */

renderGeneralTools();
applyTheme();
renderThemeSelect();
renderCriteres();
refreshState();
checkPermission();
$('#grant').addEventListener('click', requestPermission);

$('#theme').addEventListener('change', renderCriteres);

chrome.tabs.onActivated.addListener(refreshState);
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') cssInjected.delete(tabId);
  if (info.status === 'complete') refreshState();
});
chrome.tabs.onRemoved.addListener((tabId) => cssInjected.delete(tabId));
window.addEventListener('focus', refreshState);

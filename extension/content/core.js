/*
 * Moteur commun des bookmarklets RGAA.
 *
 * Mécanique partagée par tous les bookmarklets :
 *  - réinitialisation globale, raccourcis Ctrl/Cmd+Alt+Retour arrière / N / H ;
 *  - calque superposé (cadres + messages positionnés) : la page n'est jamais modifiée ;
 *  - compteurs (affichés dans le panneau latéral) ;
 *  - calcul simplifié des noms / descriptions accessibles.
 *
 * Exécuté dans le monde isolé de l'extension (chrome.scripting) : la page ne peut
 * pas altérer ce code et sa CSP ne bloque ni le script ni les styles.
 * Chaque fichier content/bm/*.js enregistre son bookmarklet via VCBM.define().
 */
(() => {
  if (window.VCBM) return;

  /* Éléments créés par l'extension, à exclure de toutes les analyses */
  const OURS =
    '#vc-bm-layer, .vc-bm-class-message-group, #vc-bm-toast';
  const PROPERTY_CLASSES = [
    'vc-bm-property-accessible-name',
    'vc-bm-property-name-property',
    'vc-bm-property-message-group',
  ];
  const NAMING_ATTRS = ['aria-labelledby', 'aria-label', 'aria-describedby', 'value', 'title', 'alt', 'label'];

  const registry = {}; // id -> définition
  const active = {}; // id -> contexte en cours

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                          */
  /* ------------------------------------------------------------------ */

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  /*
   * Insertion de balisage sans innerHTML : le fragment est analysé par DOMParser dans
   * un document inerte (aucun script exécuté, aucune ressource chargée), puis ses
   * nœuds sont déplacés. Les valeurs venant de la page sont toujours échappées (esc).
   */
  const parser = new DOMParser();
  const fragment = (html) => parser.parseFromString(`<!doctype html><body>${html}`, 'text/html').body;
  /** Ajoute un fragment de balisage à la fin d'un élément */
  const appendHTML = (el, html) => {
    el.append(...fragment(html).childNodes);
    return el;
  };
  /** Remplace le contenu d'un élément par un fragment de balisage */
  const setHTML = (el, html) => {
    el.replaceChildren(...fragment(html).childNodes);
    return el;
  };

  const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const nonEmpty = (s) => s != null && String(s).trim() !== '';
  const isOurs = (el) => !!(el && el.nodeType === 1 && el.closest(OURS));
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)].filter((el) => !isOurs(el));
  const tag = (el) => el.tagName.toLowerCase();
  /** Retire des classes et supprime l'attribut class s'il devient vide */
  const unclass = (el, cls) => {
    el.classList.remove(...cls);
    if (!el.classList.length) el.removeAttribute('class');
  };

  /** Élément masqué par display/visibility ou aria-hidden="true" */
  function isHidden(el) {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    return cs.display === 'none' || cs.visibility === 'hidden' || el.getAttribute('aria-hidden') === 'true';
  }

  /** Élément visible à l'écran */
  function isVisible(el) {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.hasAttribute('hidden')) return false;
    return el.offsetParent !== null || cs.position === 'fixed' || el === document.body;
  }

  /** Nom fourni par un élément embarqué (img, svg, canvas, object, embed), ou null */
  function embeddedName(el) {
    const t = tag(el);
    const ref = () => idrefTexts(el, 'aria-labelledby').join(' ');
    if (t === 'img' || (t === 'input' && el.type === 'image')) {
      if (el.hasAttribute('aria-labelledby')) return ref();
      return el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title') || '';
    }
    if (t === 'svg' || t === 'canvas') {
      if (el.hasAttribute('aria-labelledby')) return ref();
      return el.getAttribute('aria-label') || '';
    }
    if (t === 'object' || t === 'embed') {
      if (el.hasAttribute('aria-labelledby')) return ref();
      return el.getAttribute('aria-label') || el.getAttribute('title') || '';
    }
    return null;
  }

  /**
   * Texte d'un nœud, en remplaçant les éléments embarqués par leur alternative.
   * opts.skipHidden : ignore display:none / visibility:hidden
   * opts.skipAriaHidden : ignore aria-hidden="true"
   * opts.alts : prend en compte les alternatives des images (défaut true)
   * opts.exclude : élément à ignorer (ex. le champ dans son <label>)
   */
  function textOf(node, opts = {}, depth = 0) {
    const { skipHidden = false, skipAriaHidden = false, alts = true, exclude = null } = opts;
    if (!node || depth > 50) return '';
    if (node.nodeType === Node.TEXT_NODE) return node.textContent + ' ';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    if (node === exclude || isOurs(node)) return '';
    if (['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(node.tagName)) return '';
    if (depth > 0) {
      if (skipAriaHidden && node.getAttribute('aria-hidden') === 'true') return '';
      if (skipHidden) {
        const cs = getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden') return '';
      }
    }
    if (alts) {
      const emb = embeddedName(node);
      if (emb !== null && depth > 0) return emb + ' ';
    }
    let out = '';
    for (const child of node.childNodes) out += textOf(child, opts, depth + 1);
    return out;
  }

  /** Textes des éléments référencés par aria-labelledby / aria-describedby */
  function idrefTexts(el, attrName) {
    const ids = norm(el.getAttribute(attrName)).split(' ').filter(Boolean);
    const out = [];
    for (const id of ids) {
      const ref = document.getElementById(id);
      if (ref) {
        const t = norm(textOf(ref));
        if (t) out.push(t);
      }
    }
    return out;
  }

  /** Contenu restitué d'un élément (texte + alternatives, sans contenus cachés) */
  const contentName = (el) => norm(textOf(el, { skipHidden: true, skipAriaHidden: true }));

  /** Texte visible d'un élément (sans alternatives) */
  const visibleText = (el) => norm(textOf(el, { skipHidden: true, alts: false }));

  /** Étiquette <label> associée à un champ (for= ou label englobant) */
  function labelText(el) {
    if (el.id) {
      for (const lab of document.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`)) {
        if (!isHidden(lab)) {
          const t = norm(textOf(lab, { skipHidden: true, skipAriaHidden: true }));
          if (t) return t;
        }
      }
    }
    const wrap = el.closest('label');
    if (wrap && !isHidden(wrap)) {
      const t = norm(textOf(wrap, { skipHidden: true, skipAriaHidden: true, exclude: el }));
      if (t) return t;
    }
    return '';
  }

  /** Bandeau de notification (Ctrl+Alt+H) */
  function toast(text) {
    let t = document.getElementById('vc-bm-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'vc-bm-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(window.__vcBmToast);
    window.__vcBmToast = setTimeout(() => t.classList.remove('show'), 2000);
  }

  /* ------------------------------------------------------------------ */
  /* Calque superposé : entourages et messages                           */
  /* ------------------------------------------------------------------ */
  /*
   * Rien n'est inséré dans le flux de la page ni ajouté sur ses éléments :
   * un calque `position: fixed` (enfant de <html>, hors du <body>) contient
   * des cadres et des étiquettes positionnés avec getBoundingClientRect(),
   * recalculés au défilement, au redimensionnement et à intervalle régulier.
   */
  const L = { root: null, boxes: null, cards: null, raf: 0, timer: 0, flash: null };
  const BOXED = /outline|error|focus|contrast/; // classes de marquage qui dessinent un cadre

  function schedule() {
    if (L.root && !L.raf) L.raf = requestAnimationFrame(layout);
  }

  function ensureLayer() {
    if (L.root && L.root.isConnected) return;
    const root = document.createElement('div');
    root.id = 'vc-bm-layer';
    root.className = 'vc-bm-layer';
    L.boxes = document.createElement('div');
    L.boxes.className = 'vc-bm-boxes';
    L.cards = document.createElement('div');
    L.cards.className = 'vc-bm-cards';
    root.append(L.boxes, L.cards);
    document.documentElement.appendChild(root);
    L.root = root;
    // Les boîtes/cartes existantes (calque recréé) sont rattachées de nouveau
    for (const ctx of Object.values(active)) {
      ctx.boxes.forEach((b) => L.boxes.appendChild(b));
      ctx.cards.forEach((c) => L.cards.appendChild(c));
    }
    addEventListener('scroll', schedule, { capture: true, passive: true });
    addEventListener('resize', schedule);
    // Sous-menus et infobulles affichés au survol ou au focus (:hover, :focus-within)
    addEventListener('mouseover', schedule, { capture: true, passive: true });
    addEventListener('focusin', schedule, true);
    addEventListener('focusout', schedule, true);
    L.timer = setInterval(schedule, 500); // transitions, chargements différés
    // Changements de la page (carrousel, menu déplié…) : mise à jour à la frame suivante.
    // Le calque est hors du <body> : ses propres modifications ne sont pas observées.
    L.obs = new MutationObserver(schedule);
    L.obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-hidden'] });
  }

  function dropLayerIfEmpty() {
    if (!L.root) return;
    if (L.flash || picking || pipetteState || Object.values(active).some((c) => c.boxes.size || c.cards.size)) return schedule();
    removeEventListener('scroll', schedule, { capture: true });
    removeEventListener('resize', schedule);
    removeEventListener('mouseover', schedule, { capture: true });
    removeEventListener('focusin', schedule, true);
    removeEventListener('focusout', schedule, true);
    clearInterval(L.timer);
    L.obs?.disconnect();
    if (L.raf) cancelAnimationFrame(L.raf);
    L.root.remove();
    L.root = L.boxes = L.cards = null;
    L.raf = 0;
  }

  /*
   * Barre d'outils des encarts : poignée de déplacement et bouton masquer/rétablir
   * le contenu supplémentaire. Seule cette barre capte la souris (le reste du calque
   * laisse passer les clics). Boutons hors de l'ordre de tabulation (tabindex=-1)
   * pour ne pas fausser l'audit du parcours clavier de la page.
   */
  const EXTRA = '.vc-bm-class-accessible-name, .vc-bm-accessible-description, .vc-bm-class-name-property';
  const LIST_SEL = 'ul, ol, menu, [role="list"], [role="menu"], [role="menubar"], [role="tablist"], [role="listbox"]';

  function cardTools(card) {
    const bar = document.createElement('div');
    bar.className = 'vc-bm-card-tools';
    const button = (cls, text, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.className = cls;
      b.textContent = text;
      b.title = label;
      b.setAttribute('aria-label', label);
      return b;
    };
    const grip = button('vc-bm-card-grip', '⠿', "Déplacer l'encart le long de l'élément (double-clic : position automatique)");
    const fold = button('vc-bm-card-fold', '−', 'Masquer le contenu supplémentaire');
    fold.setAttribute('aria-expanded', 'true');
    fold.hidden = true;

    fold.addEventListener('click', () => {
      const folded = card.classList.toggle('vc-bm-card-folded');
      fold.textContent = folded ? '+' : '−';
      const list = card.classList.contains('vc-bm-card-list'); // encart commun d'une liste
      const label = list
        ? folded
          ? 'Afficher la liste'
          : 'Réduire la liste'
        : folded
          ? 'Rétablir le contenu supplémentaire'
          : 'Masquer le contenu supplémentaire';
      fold.title = label;
      fold.setAttribute('aria-label', label);
      fold.setAttribute('aria-expanded', String(!folded));
      schedule();
    });

    let drag = null;
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      drag = { x: e.clientX, y: e.clientY, left: parseFloat(card.style.left) || 0, top: parseFloat(card.style.top) || 0 };
      grip.setPointerCapture(e.pointerId);
      card.classList.add('vc-bm-card-dragging');
    });
    grip.addEventListener('pointermove', (e) => {
      if (!drag) return;
      card.vcbmWant = { left: drag.left + e.clientX - drag.x, top: drag.top + e.clientY - drag.y };
      schedule();
    });
    const end = () => {
      drag = null;
      card.classList.remove('vc-bm-card-dragging');
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', () => {
      card.vcbmOff = card.vcbmWant = null;
      schedule();
    });
    // Les clics sur la barre ne parviennent pas aux gestionnaires de la page
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach((t) =>
      bar.addEventListener(t, (e) => e.stopPropagation())
    );
    bar.append(grip, fold);
    card.vcbmFold = fold;
    return bar;
  }

  /** L'élément, ou son premier ancêtre affiché (élément masqué) */
  function rectOf(el) {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const r = e.getBoundingClientRect();
      if (r.width || r.height) return e;
    }
    return null;
  }

  /*
   * Élément « hors écran » : jamais visible quel que soit le défilement de la page
   * (non affiché, réduit à 1 px, placé hors du document, invisible, ou entièrement
   * rogné par un conteneur en overflow hidden/clip – ex. carrousel).
   */
  function isOffscreen(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 && r.height < 2) return true;
    if (getComputedStyle(el).visibility === 'hidden') return true;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      if (parseFloat(getComputedStyle(e).opacity) < 0.05) return true; // ex. diapositive en fondu
    }
    const de = document.documentElement;
    const x = r.left + scrollX;
    const y = r.top + scrollY;
    if (x + r.width <= 0 || y + r.height <= 0 || x >= de.scrollWidth || y >= de.scrollHeight) return true;
    let { left, top, right, bottom } = r;
    for (let a = el.parentElement; a && a !== document.body && a !== de; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const cx = /hidden|clip/.test(cs.overflowX);
      const cy = /hidden|clip/.test(cs.overflowY);
      if (!cx && !cy) continue;
      const c = a.getBoundingClientRect();
      if (cx) {
        left = Math.max(left, c.left);
        right = Math.min(right, c.right);
      }
      if (cy) {
        top = Math.max(top, c.top);
        bottom = Math.min(bottom, c.bottom);
      }
      if (right - left < 2 || bottom - top < 2) return true;
    }
    return false;
  }

  /** Premier ancêtre qui n'est pas hors écran (point d'accroche d'un message groupé) */
  function visibleAncestor(el) {
    for (let a = el.parentElement; a; a = a.parentElement) {
      if (a === document.body || a === document.documentElement || !isOffscreen(a)) return a;
    }
    return document.body;
  }

  /*
   * Rognage par les conteneurs : un cadre ne doit pas déborder d'un ancêtre en
   * overflow hidden/clip/auto/scroll (ex. diapositives cachées d'un carrousel),
   * comme le ferait un outline. Ancêtres mis en cache, rafraîchis régulièrement.
   */
  let layoutCount = 0;
  const clipCache = new WeakMap();
  const CLIPS = /hidden|clip|auto|scroll/;
  function clipAncestors(el) {
    const hit = clipCache.get(el);
    if (hit && layoutCount - hit.t < 20) return hit.list;
    const list = [];
    for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const x = CLIPS.test(cs.overflowX);
      const y = CLIPS.test(cs.overflowY);
      if (x || y) list.push([a, x, y]);
      if (cs.position === 'fixed') break;
    }
    clipCache.set(el, { list, t: layoutCount });
    return list;
  }
  /** Rectangle visible de l'élément après rognage par ses conteneurs, ou null */
  function clippedRect(el) {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    let { left, top, right, bottom } = r;
    for (const [a, x, y] of clipAncestors(el)) {
      const c = a.getBoundingClientRect();
      if (x) {
        left = Math.max(left, c.left);
        right = Math.min(right, c.right);
      }
      if (y) {
        top = Math.max(top, c.top);
        bottom = Math.min(bottom, c.bottom);
      }
      if (right <= left || bottom <= top) return null;
    }
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  /*
   * Visibilité stricte (ctx.strict) : l'élément lui-même doit être réellement
   * affiché (pas d'ancêtre de repli, ni réduit à 1 px, ni visibility: hidden, ni
   * opacité nulle – ex. diapositives d'un carrousel en fondu). Évaluée à chaque
   * mise à jour du calque : les encarts apparaissent et disparaissent avec l'élément.
   */
  function shownRect(el) {
    if (!el.isConnected) return null;
    const r = clippedRect(el);
    if (!r || (r.width < 2 && r.height < 2)) return null;
    if (getComputedStyle(el).visibility === 'hidden') return null;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      if (parseFloat(getComputedStyle(e).opacity) < 0.05) return null;
    }
    return r;
  }

  /*
   * Contenu masqué visuellement mais restitué aux lecteurs d'écran (classe sr-only :
   * 1 px, clip). Contrairement à un sous-menu en display: none, il ne s'affiche
   * jamais : son encart reste accroché au premier ancêtre affiché.
   */
  function srOnly(el) {
    if (!el.getClientRects().length) return false; // display: none (menu, dialogue fermé…)
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return true;
    const cs = getComputedStyle(el);
    return (cs.clip && cs.clip !== 'auto') || /inset\(50%\)|circle\(0/.test(cs.clipPath);
  }

  /*
   * Rectangle d'accroche d'un cadre ou d'un encart (mode non strict).
   * L'élément doit être réellement affiché : un élément visible seulement au survol
   * (sous-menu, infobulle…) n'a d'encart que lorsqu'il apparaît, à côté de lui.
   * Exceptions, accrochées au premier ancêtre affiché : contenus sr-only, et
   * bookmarklets dont le but est de montrer les contenus cachés (ctx.showHidden).
   */
  function anchorRect(el, vw, vh, showHidden, fallback) {
    if (!el.isConnected) return null;
    const b = el.getBoundingClientRect();
    // Hors de l'écran : inutile de calculer la visibilité
    if ((b.width || b.height) && (b.bottom < -8 || b.top > vh + 8 || b.right < -8 || b.left > vw + 8)) return null;
    const r = shownRect(el);
    if (r) return r;
    if (!showHidden && !srOnly(el)) return null;
    if (!fallback) return clippedRect(el);
    const shown = rectOf(el);
    return shown && clippedRect(shown);
  }

  function placeBox(box, el, vw, vh, strict, showHidden) {
    const r = strict ? shownRect(el) : anchorRect(el, vw, vh, showHidden, false);
    const show = r && r.bottom > -8 && r.top < vh + 8 && r.right > -8 && r.left < vw + 8;
    box.hidden = !show;
    if (!show) return;
    box.style.left = `${r.left}px`;
    box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
  }

  /**
   * Couleur de fond de l'encart d'un élément, pour accorder la bordure de son cadre.
   * Message prioritaire : alerte (rouge), puis nom visible ≠ nom accessible (accent),
   * puis le premier message affiché. null si l'encart n'affiche aucun message.
   */
  function cardColor(card) {
    if (!card) return null;
    const shown = [...card.querySelectorAll('.vc-bm-class-message-group')].filter((m) => m.getClientRects().length);
    const m =
      shown.find((x) => x.classList.contains('vc-bm-alert')) ||
      shown.find((x) => x.classList.contains('vc-bm-name-mismatch')) ||
      shown[0];
    if (!m) return null;
    const bg = getComputedStyle(m).backgroundColor;
    return /^rgba\(.*,\s*0\)$|^transparent$/.test(bg) ? null : bg;
  }

  function layout() {
    L.raf = 0;
    layoutCount++;
    if (!L.root) return;
    // Les options d'affichage (messages, noms accessibles, éléments cachés…) restent
    // pilotées par les classes du <body> : on les reporte sur le calque.
    const state = [...document.body.classList].filter((c) => c.startsWith('vc-bm')).join(' ');
    if (L.root.className !== `vc-bm-layer ${state}`) L.root.className = `vc-bm-layer ${state}`;
    const vw = document.documentElement.clientWidth || innerWidth;
    const vh = document.documentElement.clientHeight || innerHeight;

    for (const ctx of Object.values(active)) {
      for (const [el, box] of ctx.boxes) {
        // Mode solo (contrastes) : rien n'est mis en avant avant le premier « Montrer »,
        // puis seul l'élément montré l'est
        if (ctx.soloReveal && !ctx.solo?.has(el)) {
          box.hidden = true;
          continue;
        }
        const cls = ['vc-bm-box', ...(ctx.marks.get(el) || [])].join(' ');
        if (box.className !== cls) box.className = cls;
        placeBox(box, el, vw, vh, ctx.strict, ctx.showHidden);
        // Bordure raccord avec la couleur de l'encart associé (vert, accent, rouge…)
        const color = box.hidden ? null : cardColor(ctx.cards.get(el));
        if (color) {
          if (box.style.getPropertyValue('outline-color') !== color) box.style.setProperty('outline-color', color, 'important');
        } else if (!box.hidden && box.style.outlineColor) box.style.removeProperty('outline-color');
      }
    }
    if (L.flash) placeBox(L.flash.box, L.flash.el, vw, vh);

    // Étiquettes : 1) affichage et mesure, 2) placement sans chevauchement
    const todo = [];
    for (const ctx of Object.values(active)) {
      for (const [anchor, card] of ctx.cards) {
        const r = ctx.strict ? shownRect(anchor) : anchorRect(anchor, vw, vh, ctx.showHidden, true);
        const inView = r && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
        card.hidden = !inView;
        if (inView) todo.push({ card, r });
      }
    }
    for (const t of todo) {
      t.card.style.left = '0px';
      t.card.style.top = '0px';
      if (t.card.vcbmFold) t.card.vcbmFold.hidden = false;
    }
    for (const t of todo) {
      const kids = [...t.card.children].filter((c) => !c.classList.contains('vc-bm-card-tools'));
      t.empty = !kids.some((c) => c.getClientRects().length); // aucun message visible (options masquées)
      // Bouton masquer/rétablir : seulement si l'encart a du contenu supplémentaire affiché
      t.extra =
        t.card.classList.contains('vc-bm-card-folded') ||
        t.card.classList.contains('vc-bm-card-list') ||
        [...t.card.querySelectorAll(EXTRA)].some((e) => e.getClientRects().length);
    }
    for (const t of todo) {
      if (t.card.vcbmFold) t.card.vcbmFold.hidden = !t.extra;
      t.w = t.card.offsetWidth;
      t.h = t.card.offsetHeight;
    }
    // Encarts déplacés par l'utilisateur : placés en premier, les autres les évitent
    const manual = (t) => !!(t.card.vcbmOff || t.card.vcbmWant);
    // puis les pastilles numérotées (positions fixes), puis les autres encarts
    const badge = (t) => !!t.card.vcbmBadge;
    todo.sort((a, b) => manual(b) - manual(a) || badge(b) - badge(a) || a.r.top - b.r.top || a.r.left - b.r.left);
    const placed = [];
    for (const t of todo) {
      if (t.empty || !t.w || !t.h) {
        t.card.hidden = true;
        continue;
      }
      const clampL = (x) => Math.max(2, Math.min(x, vw - t.w - 2));
      if (manual(t)) {
        // Le long de l'élément : l'encart reste accolé à (ou sur) l'élément
        const c = t.card;
        if (c.vcbmWant) {
          c.vcbmOff = { x: c.vcbmWant.left - t.r.left, y: c.vcbmWant.top - t.r.top };
          c.vcbmWant = null;
        }
        const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
        c.vcbmOff.x = clamp(c.vcbmOff.x, -t.w, t.r.width);
        c.vcbmOff.y = clamp(c.vcbmOff.y, -t.h, t.r.height);
        const left = clampL(t.r.left + c.vcbmOff.x);
        const top = clamp(t.r.top + c.vcbmOff.y, 2, vh - t.h - 2);
        c.style.left = `${left}px`;
        c.style.top = `${top}px`;
        placed.push({ l: left, t: top, r: left + t.w, b: top + t.h });
        continue;
      }
      if (t.card.vcbmBadge) {
        // Pastille : au-dessus de l'élément (coin gauche) ou dans son coin supérieur gauche
        const above = t.r.top - t.h;
        const top = t.card.vcbmBadge === 'inside' || above < 2 ? Math.max(2, t.r.top + 1) : above;
        const left = clampL(t.r.left + (t.card.vcbmBadge === 'inside' ? 1 : 0));
        t.card.style.left = `${left}px`;
        t.card.style.top = `${top}px`;
        placed.push({ l: left, t: top, r: left + t.w, b: top + t.h });
        continue;
      }
      const hits = (l, tp) => placed.some((p) => l < p.r && l + t.w > p.l && tp < p.b && tp + t.h > p.t);
      // Positions candidates : au-dessus, en dessous, puis alignées à droite de l'élément.
      // Pour un grand bloc dont le haut est hors écran : dans son coin supérieur visible.
      const above = t.r.top - t.h - 2;
      const below = t.r.bottom + 2;
      const inside = Math.max(t.r.top, 0) + 2;
      const cands = [];
      for (const l of [clampL(t.r.left), clampL(t.r.right - t.w)]) {
        const big = t.r.height > 120; // grand bloc : coin intérieur plutôt que sous le bloc
        if (above >= 2) cands.push([l, above]);
        if (big) cands.push([l, inside]);
        if (below + t.h <= vh) cands.push([l, below]);
        if (!big) cands.push([l, inside]);
      }
      let [left, top] = cands.find(([l, tp]) => !hits(l, tp)) || cands[0];
      for (let guard = 0, moved = true; moved && guard < 60; guard++) {
        moved = false;
        for (const p of placed) {
          if (left < p.r && left + t.w > p.l && top < p.b && top + t.h > p.t) {
            top = p.b + 2;
            moved = true;
          }
        }
      }
      if (top > vh) {
        t.card.hidden = true;
        continue;
      }
      t.card.style.left = `${left}px`;
      t.card.style.top = `${top}px`;
      placed.push({ l: left, t: top, r: left + t.w, b: top + t.h });
    }
  }

  /*
   * Sélection dans la page (outils de contraste du panneau).
   * pick()      : survol + clic sur un élément -> couleur, taille et graisse du texte
   * pickPoint() : clic sur un point -> coordonnées (pipette par capture d'écran)
   * Échap annule. Les clics sont interceptés : la page ne réagit pas.
   * opts.hover = false (défaut) : un écran transparent recouvre la page, les survols
   * (:hover) ne se déclenchent pas ; l'élément visé est trouvé sous cet écran.
   */
  let picking = null;
  /** Premier élément de la page sous un point, sous l'écran anti-survol et le calque */
  const pageElementAt = (x, y) => document.elementsFromPoint(x, y).find((el) => el.id !== 'vc-bm-shield' && !isOurs(el)) || null;
  function addShield() {
    const s = document.createElement('div');
    s.id = 'vc-bm-shield';
    document.documentElement.appendChild(s);
    return s;
  }
  function startPicking(withHover, opts = {}) {
    if (picking) picking.finish(null);
    ensureLayer();
    document.body.classList.add('vc-bm-picking');
    const shield = opts.hover ? null : addShield();
    const box = document.createElement('div');
    box.className = 'vc-bm-box vc-bm-pick';
    box.hidden = true;
    L.boxes.appendChild(box);
    return new Promise((resolve) => {
      let target = null;
      const block = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      };
      const move = (e) => {
        if (!withHover) return;
        const el = pageElementAt(e.clientX, e.clientY);
        if (!el || el === target) return;
        target = el;
        const r = el.getBoundingClientRect();
        Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
        box.hidden = false;
      };
      const click = (e) => {
        block(e);
        const el = pageElementAt(e.clientX, e.clientY);
        if (!withHover) return finish({ x: e.clientX, y: e.clientY, width: innerWidth, height: innerHeight });
        if (!el) return finish(null);
        const cs = getComputedStyle(el);
        finish({
          color: cs.color,
          fontSize: parseFloat(cs.fontSize),
          fontWeight: parseInt(cs.fontWeight, 10) || (cs.fontWeight === 'bold' ? 700 : 400),
          tag: tag(el),
          text: norm(el.textContent).slice(0, 80),
        });
      };
      const key = (e) => {
        if (e.key === 'Escape') {
          block(e);
          finish(null);
        }
      };
      const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup'];
      function finish(value) {
        removeEventListener('mousemove', move, true);
        removeEventListener('click', click, true);
        removeEventListener('keydown', key, true);
        types.forEach((t) => removeEventListener(t, block, true));
        box.remove();
        shield?.remove();
        document.body.classList.remove('vc-bm-picking');
        picking = null;
        dropLayerIfEmpty();
        resolve(value);
      }
      picking = { finish };
      addEventListener('mousemove', move, true);
      addEventListener('click', click, true);
      addEventListener('keydown', key, true);
      types.forEach((t) => addEventListener(t, block, true));
    });
  }

  /*
   * Pipette en temps réel : le panneau fournit une capture de l'onglet (data URL,
   * annotations masquées). La couleur sous le curseur est lue dans cette capture et
   * affichée dans une loupe qui suit le curseur (zoom, pastille, code hexa). Chaque
   * couleur survolée est aussi envoyée au panneau (runtime.sendMessage) pour mettre à
   * jour le champ et le contraste en direct. Défilement : le panneau recapture
   * (message « rescan ») puis appelle pipetteImage(). Clic : couleur retenue ; Échap : annulé.
   */
  let pipetteState = null;
  const send = (msg) => {
    try {
      chrome.runtime.sendMessage(msg).catch(() => {});
    } catch {
      /* panneau fermé */
    }
  };
  function loadShot(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        resolve({ canvas: c, g, scale: img.naturalWidth / innerWidth });
      };
      img.onerror = () => reject(new Error('Capture illisible'));
      img.src = url;
    });
  }
  async function pipetteImage(url) {
    if (!pipetteState) return false;
    pipetteState.shot = await loadShot(url);
    pipetteState.stale = false;
    pipetteState.refresh();
    return true;
  }
  /*
   * opts.hover = false (défaut) : un écran transparent recouvre la page pendant la
   * pipette, pour que les survols (:hover, menus) ne se déclenchent pas.
   * opts.hover = true (« Vérifier les survols ») : la page réagit au survol ; une
   * nouvelle capture est demandée dès que le curseur s'immobilise.
   */
  async function startPipette(url, opts = {}) {
    if (picking) picking.finish(null);
    if (pipetteState) pipetteState.finish(null);
    const shot = await loadShot(url);
    ensureLayer();
    document.body.classList.add('vc-bm-picking');
    const shield = opts.hover ? null : addShield();
    const ZOOM = 11; // pixels capturés autour du curseur
    const loupe = document.createElement('div');
    loupe.className = 'vc-bm-loupe';
    loupe.hidden = true;
    const zoom = document.createElement('canvas');
    zoom.width = zoom.height = ZOOM * 9;
    const zg = zoom.getContext('2d');
    const info = document.createElement('div');
    info.className = 'vc-bm-loupe-info';
    const swatch = document.createElement('span');
    swatch.className = 'vc-bm-loupe-swatch';
    const hexEl = document.createElement('span');
    hexEl.className = 'vc-bm-loupe-hex';
    info.append(swatch, hexEl);
    const zwrap = document.createElement('div');
    zwrap.className = 'vc-bm-loupe-zoom';
    zwrap.appendChild(zoom);
    loupe.append(zwrap, info);
    L.cards.appendChild(loupe);

    return new Promise((resolve) => {
      let x = -1;
      let y = -1;
      let hex = null;
      let lastSent = 0;
      let scrollTimer = 0;
      let hoverTimer = 0;
      const st = { shot, stale: false };
      const read = () => {
        const { g, scale, canvas } = st.shot;
        const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(x * scale)));
        const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(y * scale)));
        const [r, gr, b] = g.getImageData(px, py, 1, 1).data;
        zg.imageSmoothingEnabled = false;
        zg.fillStyle = '#000';
        zg.fillRect(0, 0, zoom.width, zoom.height);
        const half = Math.floor(ZOOM / 2);
        zg.drawImage(canvas, px - half, py - half, ZOOM, ZOOM, 0, 0, zoom.width, zoom.height);
        return '#' + [r, gr, b].map((v) => v.toString(16).padStart(2, '0')).join('');
      };
      const refresh = () => {
        if (x < 0) return;
        if (st.stale) {
          hexEl.textContent = 'Mise à jour…';
          return;
        }
        hex = read();
        swatch.style.background = hex;
        hexEl.textContent = hex;
        // Loupe en bas à droite du curseur, retournée près des bords
        loupe.hidden = false;
        const w = loupe.offsetWidth;
        const h = loupe.offsetHeight;
        const left = x + 18 + w > innerWidth ? x - 18 - w : x + 18;
        const top = y + 18 + h > innerHeight ? y - 18 - h : y + 18;
        loupe.style.left = `${Math.max(2, left)}px`;
        loupe.style.top = `${Math.max(2, top)}px`;
        const now = Date.now();
        if (now - lastSent > 60) {
          lastSent = now;
          send({ type: 'vcbm-pipette-hover', hex });
        }
      };
      st.refresh = refresh;
      const block = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      };
      const move = (e) => {
        x = e.clientX;
        y = e.clientY;
        refresh();
        if (opts.hover) {
          // Survols vérifiés : nouvelle capture quand le curseur s'immobilise
          clearTimeout(hoverTimer);
          hoverTimer = setTimeout(() => send({ type: 'vcbm-pipette-rescan' }), 450);
        }
      };
      const click = (e) => {
        block(e);
        x = e.clientX;
        y = e.clientY;
        finish(st.stale ? null : read());
      };
      const key = (e) => {
        if (e.key === 'Escape') {
          block(e);
          finish(null);
        }
      };
      const scroll = () => {
        st.stale = true;
        refresh();
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => send({ type: 'vcbm-pipette-rescan' }), 200);
      };
      const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup'];
      function finish(value) {
        removeEventListener('mousemove', move, true);
        removeEventListener('click', click, true);
        removeEventListener('keydown', key, true);
        removeEventListener('scroll', scroll, true);
        types.forEach((t) => removeEventListener(t, block, true));
        clearTimeout(scrollTimer);
        clearTimeout(hoverTimer);
        loupe.remove();
        shield?.remove();
        document.body.classList.remove('vc-bm-picking');
        pipetteState = null;
        dropLayerIfEmpty();
        resolve(value);
      }
      st.finish = finish;
      pipetteState = st;
      addEventListener('mousemove', move, true);
      addEventListener('click', click, true);
      addEventListener('keydown', key, true);
      addEventListener('scroll', scroll, { capture: true, passive: true });
      types.forEach((t) => addEventListener(t, block, true));
    });
  }

  /** Masque le calque le temps d'une capture d'écran (pipette) */
  function captureMode(on) {
    document.body.classList.toggle('vc-bm-capture', !!on);
    if (!document.body.classList.length) document.body.removeAttribute('class');
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))));
  }

  /** Fait défiler jusqu'à un élément et le signale par un cadre clignotant */
  function flash(el) {
    ensureLayer();
    clearFlash();
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    const box = document.createElement('div');
    box.className = 'vc-bm-box vc-bm-flash';
    L.boxes.appendChild(box);
    L.flash = {
      el,
      box,
      t: setTimeout(() => {
        box.remove();
        L.flash = null;
        dropLayerIfEmpty();
      }, 2600),
    };
    schedule();
  }

  /** Retire la mise en avant des éléments montrés depuis le panneau (« Montrer ») */
  function clearShown() {
    clearFlash();
    for (const ctx of Object.values(active)) {
      if (!ctx.solo) continue;
      ctx.solo.forEach((el) => ctx.marks.get(el)?.delete('vc-bm-contrast-shown'));
      ctx.solo = null;
    }
    schedule();
  }

  function clearFlash() {
    if (!L.flash) return;
    clearTimeout(L.flash.t);
    L.flash.box.remove();
    L.flash = null;
  }

  /* ------------------------------------------------------------------ */
  /* Contexte d'exécution d'un bookmarklet                                */
  /* ------------------------------------------------------------------ */

  function createCtx(id) {
    const ctx = {
      id,
      bodyClass: `vc-bm-script-${id}`,
      msgClass: `vc-bm-class-${id}`,
      prefix: `vc-bm-script-${id}-class-`,
      bodyClasses: [],
      marks: new Map(), // élément de la page -> Set de marqueurs (jamais posés sur l'élément)
      boxes: new Map(), // élément de la page -> cadre dans le calque
      cards: new Map(), // élément de la page -> étiquette dans le calque
      nodes: [],
      cleanups: [],
      items: [], // éléments ciblables depuis le panneau (VCBM.reveal)
      report: null, // résultats affichés dans le panneau latéral (VCBM.report)
      ul: null,
    };

    ctx.addBody = (...cls) => {
      document.body.classList.add(...cls);
      ctx.bodyClasses.push(...cls);
    };
    /** Ajoute les classes body standard (noms accessibles, propriétés, messages) */
    ctx.properties = () => ctx.addBody(...PROPERTY_CLASSES);

    /** Marque un élément : le marqueur décide du style de son cadre dans le calque */
    ctx.mark = (el, ...cls) => {
      if (!el || el.nodeType !== 1) return;
      let set = ctx.marks.get(el);
      if (!set) ctx.marks.set(el, (set = new Set()));
      cls.forEach((c) => set.add(c));
      set.add(`vc-bm-tag-${tag(el)}`);
      if (!ctx.boxes.has(el) && cls.some((c) => BOXED.test(c))) {
        ensureLayer();
        const box = document.createElement('div');
        box.className = 'vc-bm-box';
        const role = el.getAttribute('role');
        if (role) box.dataset.role = role;
        L.boxes.appendChild(box);
        ctx.boxes.set(el, box);
      }
      schedule();
    };
    ctx.unmark = (el) => {
      ctx.marks.delete(el);
      ctx.boxes.get(el)?.remove();
      ctx.boxes.delete(el);
      dropLayerIfEmpty();
    };
    ctx.outline = (el) => ctx.mark(el, 'vc-bm-class-outline-elt', ctx.prefix + 'outline-elt');
    ctx.soft = (el) => ctx.mark(el, 'vc-bm-class-outline-soft', ctx.prefix + 'outline-soft');
    /** Marqueurs d'un élément (remplace el.classList.contains pour nos classes) */
    ctx.has = (el, c) => !!ctx.marks.get(el)?.has(c);

    /** Conteneur de message */
    ctx.msg = () => {
      const s = document.createElement('span');
      s.className = `vc-bm-class-message-group ${ctx.msgClass}`;
      s.id = `${ctx.bodyClass}-element-${uid()}`;
      ctx.nodes.push(s);
      return s;
    };
    /**
     * Affiche un message à côté d'un élément, dans le calque (jamais dans la page).
     * opts.badge : 'above' | 'inside' – petite pastille (numéro) sans barre d'outils,
     * au-dessus de l'élément ou dans son coin supérieur gauche.
     */
    ctx.place = (anchor, m, opts = {}) => {
      ensureLayer();
      let card = ctx.cards.get(anchor);
      if (!card) {
        card = document.createElement('div');
        card.className = `vc-bm-card ${ctx.msgClass} vc-bm-tag-${tag(anchor)}`;
        if (opts.badge) {
          card.classList.add('vc-bm-card-badge');
          card.vcbmBadge = opts.badge;
        } else card.appendChild(cardTools(card));
        L.cards.appendChild(card);
        ctx.cards.set(anchor, card);
      }
      card.appendChild(m);
      schedule();
      return card;
    };

    /*
     * Éléments d'une même liste (ul, ol, menu…) : un encart commun, accroché à la
     * liste, avec la liste numérotée des messages ; au-dessus de chaque élément, une
     * pastille porte son numéro. L'encart commun peut être réduit (bouton −).
     * Les éléments hors liste (ou seuls dans leur liste) gardent leur propre encart.
     * entries : [{ el, m }] dans l'ordre du document ; noun : { one, many }.
     */
    ctx.placeList = (entries, noun = { one: 'élément', many: 'éléments' }) => {
      const groups = new Map();
      for (const e of entries) {
        const list = e.el.parentElement?.closest(LIST_SEL) || null;
        if (!groups.has(list)) groups.set(list, []);
        groups.get(list).push(e);
      }
      for (const [list, items] of groups) {
        const msgs = new Map();
        items.forEach((e) => {
          if (!msgs.has(e.el)) msgs.set(e.el, []);
          msgs.get(e.el).push(e.m);
        });
        if (!list || msgs.size < 2) {
          items.forEach((e) => ctx.place(e.el, e.m));
          continue;
        }
        const head = ctx.msg();
        head.classList.add('vc-bm-list-head');
        head.textContent = `${msgs.size} ${noun.many} dans cette liste <${tag(list)}>`;
        const ol = document.createElement('ol');
        ol.className = 'vc-bm-list-items';
        let i = 0;
        for (const [el, ms] of msgs) {
          i++;
          const li = document.createElement('li');
          li.append(...ms);
          ol.appendChild(li);
          // Pastille numérotée au-dessus de l'élément, de la couleur de son message
          const b = ctx.msg();
          b.classList.add('vc-bm-badge-num');
          if (ms.some((m) => m.classList.contains('vc-bm-alert'))) b.classList.add('vc-bm-alert');
          else if (ms.some((m) => m.classList.contains('vc-bm-name-mismatch'))) b.classList.add('vc-bm-name-mismatch');
          if (ms.every((m) => m.classList.contains('vc-bm-element-is-hidden'))) b.classList.add('vc-bm-element-is-hidden');
          b.textContent = String(i);
          ctx.place(el, b, { badge: 'above' });
        }
        const card = ctx.place(list, head);
        card.classList.add('vc-bm-card-list');
        card.appendChild(ol);
        if (card.vcbmFold) {
          card.vcbmFold.title = 'Réduire la liste';
          card.vcbmFold.setAttribute('aria-label', 'Réduire la liste');
        }
      }
    };
    /** Bloc de code dans un message */
    ctx.code = (html = '') => {
      const s = document.createElement('span');
      s.className = 'vc-bm-class-code';
      setHTML(s, html);
      return s;
    };
    ctx.accName = (name) => {
      const s = document.createElement('span');
      s.className = 'vc-bm-class-accessible-name';
      setHTML(s, ` <b>Nom :</b> ${esc(name)}`);
      return s;
    };
    ctx.accDesc = (desc) => {
      const s = document.createElement('span');
      s.className = 'vc-bm-accessible-description';
      setHTML(s, ` <b>Description :</b> ${esc(desc)}`);
      return s;
    };
    /** Affichage d'un attribut : ` <b>attr</b>="valeur"` (propriété de nommage masquable) */
    ctx.attr = (el, a, prefixSymbol = '') => {
      const v = esc(el.getAttribute(a));
      const html = ` ${prefixSymbol}<b>${a}</b>="${v}"`;
      return NAMING_ATTRS.includes(a) ? ` <span class="vc-bm-class-name-property">${html.trim()}</span>` : html;
    };

    /*
     * Compteur : affiché dans le bandeau bas du panneau latéral (VCBM.counts),
     * plus rien n'est ajouté dans la page. Le HTML est converti en texte brut ici
     * (gabarit inerte) pour que le panneau n'insère jamais de HTML venant de la page.
     */
    ctx.counts = [];
    ctx.counter = () => ctx.counts;
    ctx.count = (html) => {
      const text = norm(fragment(html).textContent);
      if (text) ctx.counts.push(text);
    };

    /** Nœud libre à supprimer à l'arrêt */
    ctx.track = (node) => {
      ctx.nodes.push(node);
      return node;
    };
    ctx.onStop = (fn) => ctx.cleanups.push(fn);
    return ctx;
  }

  function stop(id) {
    const ctx = active[id];
    if (!ctx) return;
    delete active[id];
    for (const fn of ctx.cleanups) {
      try {
        fn();
      } catch (e) {
        console.warn('[VCBM]', e);
      }
    }
    ctx.nodes.forEach((n) => n.remove());
    ctx.boxes.forEach((b) => b.remove());
    ctx.cards.forEach((c) => c.remove());
    document.querySelectorAll(`.${ctx.msgClass}`).forEach((n) => n.remove());
    // Ne retire une classe body que si plus aucun bookmarklet actif ne l'utilise
    const stillUsed = new Set(Object.values(active).flatMap((c) => c.bodyClasses));
    [ctx.bodyClass, ...ctx.bodyClasses].forEach((c) => {
      if (!stillUsed.has(c)) document.body.classList.remove(c);
    });
    if (!document.body.classList.length) document.body.removeAttribute('class');
    dropLayerIfEmpty();
  }

  function start(id, opts) {
    const def = registry[id];
    if (!def) throw new Error(`Bookmarklet inconnu : ${id}`);
    const ctx = createCtx(id);
    ctx.opts = opts || {};
    active[id] = ctx;
    document.body.classList.add(ctx.bodyClass);
    try {
      def.run(ctx);
    } catch (e) {
      console.error(`[VCBM] ${id}`, e);
      stop(id);
      throw e;
    }
    if (def.oneShot) stop(id);
    else schedule();
  }

  /** Équivalent du bouton « Réinitialisation des bookmarklets » : retire toute trace des bookmarklets */
  function reset() {
    clearShown();
    Object.keys(active)
      .filter((id) => !registry[id]?.persistent)
      .forEach(stop);
    document
      .querySelectorAll('#vc-bm-toast')
      .forEach((n) => n.remove());
    [...document.body.classList].forEach((c) => {
      if (c.startsWith('vc-bm') && !Object.values(active).some((x) => x.bodyClass === c || x.bodyClasses.includes(c)))
        document.body.classList.remove(c);
    });
    if (!document.body.classList.length) document.body.removeAttribute('class');
    dropLayerIfEmpty();
    window.vc_bm_logTable = [];
  }

  /* ------------------------------------------------------------------ */
  /* Raccourcis clavier globaux (installés une seule fois)                */
  /* ------------------------------------------------------------------ */
  document.addEventListener('keydown', (e) => {
    if (!(e.altKey && (e.ctrlKey || e.metaKey))) return;
    if (e.key === 'Backspace') {
      reset();
    } else if (e.code === 'KeyN') {
      document.body.classList.toggle('vc-bm-property-message-group');
    } else if (e.code === 'KeyH') {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      e.preventDefault();
      document.body.classList.toggle('vc-bm-hide-hidden-elements');
      toast(
        document.body.classList.contains('vc-bm-hide-hidden-elements')
          ? 'Éléments cachés masqués ✅'
          : 'Éléments cachés affichés 👀'
      );
    }
    schedule();
  });

  /* ------------------------------------------------------------------ */
  /* API publique                                                         */
  /* ------------------------------------------------------------------ */
  window.VCBM = {
    /**
     * Enregistre un bookmarklet.
     * def.run(ctx)        : active le bookmarklet
     * def.exclusive=false : ne réinitialise pas les autres bookmarklets avant activation
     * def.persistent      : n’est pas arrêté par la réinitialisation
     * def.oneShot         : action ponctuelle, sans état actif
     */
    define(id, def) {
      registry[id] = def;
    },
    /** opts : options du bookmarklet choisies dans le panneau (ex. { imageLinks: true }) */
    toggle(id, opts) {
      if (active[id]) {
        stop(id);
        return false;
      }
      if (registry[id]?.exclusive !== false && !registry[id]?.oneShot) reset();
      clearShown(); // un autre bookmarklet : retire les éléments choisis avec « Montrer »
      start(id, opts);
      return !!active[id];
    },
    /** Relance un bookmarklet actif avec de nouvelles options */
    restart(id, opts) {
      if (!active[id]) return false;
      stop(id);
      start(id, opts);
      return !!active[id];
    },
    reset,
    stop,
    pick: (opts) => startPicking(true, opts),
    pickPoint: (opts) => startPicking(false, opts),
    pipette: startPipette,
    pipetteImage,
    captureMode,
    /** Compteurs des bookmarklets actifs : [{ id, items: [texte] }] */
    counts() {
      return Object.values(active)
        .filter((ctx) => ctx.counts.length)
        .map((ctx) => ({ id: ctx.id, items: ctx.counts }));
    },
    /** Résultats d'un bookmarklet actif, affichés par le panneau latéral */
    report(id) {
      return active[id]?.report ?? null;
    },
    /**
     * Fait défiler jusqu'au n-ième élément listé par un bookmarklet et le signale.
     * index peut être une liste (groupe d'éléments) pour les bookmarklets en mode solo.
     */
    reveal(id, index) {
      const ctx = active[id];
      if (!ctx) return false;
      const els = [].concat(index).map((i) => ctx.items[i]).filter((el) => el?.isConnected);
      if (!els.length) return false;
      if (ctx.soloReveal) {
        // Seuls les éléments montrés sont mis en avant (remplace la sélection précédente)
        ctx.solo?.forEach((el) => ctx.marks.get(el)?.delete('vc-bm-contrast-shown'));
        els.forEach((el) => ctx.mark(el, 'vc-bm-contrast-shown'));
        ctx.solo = new Set(els);
        els[0].scrollIntoView({ block: 'center', inline: 'nearest' });
        if (els.length === 1) flash(els[0]);
        else {
          clearFlash();
          schedule();
        }
      } else flash(els[0]);
      const r = els.map((el) => el.getBoundingClientRect());
      return r.some((x) => x.width || x.height) ? true : 'hidden';
    },
    state() {
      return { active: Object.keys(active) };
    },
    util: {
      esc,
      appendHTML,
      setHTML,
      norm,
      nonEmpty,
      qsa,
      tag,
      isHidden,
      isVisible,
      textOf,
      idrefTexts,
      contentName,
      visibleText,
      labelText,
      toast,
      isOffscreen,
      visibleAncestor,
    },
  };
})();

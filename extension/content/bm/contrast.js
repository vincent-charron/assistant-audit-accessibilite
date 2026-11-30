/*
 * 03.2 – Contrastes des textes (critère 3.2)
 * Liste les éléments contenant du texte visible avec leur couleur et leur couleur
 * de fond, et calcule le rapport de contraste (WCAG 2.x) :
 *  - 4.5:1 pour les textes, 3:1 pour les grands textes (≥ 24px, ou ≥ 18.66px en gras) ;
 *  - le fond est calculé à partir des seules couleurs de fond (transparences
 *    composées, blanc par défaut) ; une image ou un dégradé de fond est signalé
 *    (contraste à vérifier manuellement).
 * Les résultats sont affichés dans le panneau latéral (VCBM.report) ; dans la page,
 * seuls les textes sous le seuil (et ceux sur image de fond) sont entourés.
 */
VCBM.define('contrast', {
  run(ctx) {
    // « Montrer » (panneau) : seul l'élément montré reste mis en avant
    ctx.soloReveal = true;
    const { norm, tag } = VCBM.util;
    const MAX = 2000;

    const parse = (s) => {
      const m = String(s).match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const over = (top, bottom) => {
      const a = top.a + bottom.a * (1 - top.a);
      if (!a) return { r: 255, g: 255, b: 255, a: 0 };
      const mix = (k) => (top[k] * top.a + bottom[k] * bottom.a * (1 - top.a)) / a;
      return { r: mix('r'), g: mix('g'), b: mix('b'), a };
    };
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
      const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    };
    const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

    /** Couleur de fond effective (couleurs seulement) et présence d'une image de fond */
    function background(el) {
      const layers = [];
      let image = false;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage && cs.backgroundImage !== 'none') image = true;
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 1) break;
        }
      }
      let bg = { r: 255, g: 255, b: 255, a: 1 }; // fond du canevas par défaut
      for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
      return { bg, image };
    }

    // Éléments portant directement du texte visible
    const seen = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const els = [];
    for (let n = walker.nextNode(); n && els.length < MAX; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      if (el.closest('script, style, noscript, template, #vc-bm-layer')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
      els.push(el);
    }

    const items = [];
    for (const el of els) {
      const cs = getComputedStyle(el);
      const { bg, image } = background(el);
      const fg0 = parse(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
      const fg = fg0.a < 1 ? over(fg0, bg) : fg0;
      const size = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === 'bold' ? 700 : 400);
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const value = ratio(fg, bg);
      const threshold = large ? 3 : 4.5;
      const ok = value >= threshold;
      const index = items.length;
      ctx.items.push(el);
      if (!ok) ctx.mark(el, 'vc-bm-contrast-ko');
      else if (image) ctx.mark(el, 'vc-bm-contrast-check');
      items.push({
        index,
        tag: tag(el),
        text: norm(el.textContent).slice(0, 70),
        fg: hex(fg),
        bg: hex(bg),
        ratio: Math.floor(value * 100) / 100,
        size: Math.round(size * 10) / 10,
        weight,
        large,
        threshold,
        ok,
        image,
      });
    }

    const fails = items.filter((i) => !i.ok).length;
    const images = items.filter((i) => i.image).length;
    ctx.report = { kind: 'contrast', total: items.length, fails, images, truncated: els.length >= MAX, items };
    ctx.count(`${items.length} éléments texte`);
    if (fails) ctx.count(`⛔${fails} sous le seuil`);
    if (images) ctx.count(`⚠️${images} sur image de fond`);
  },
});

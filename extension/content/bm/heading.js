/* 09.1 – Titres */
VCBM.define('heading', {
  run(ctx) {
    const { qsa, esc, tag, textOf, norm, isVisible } = VCBM.util;
    const items = []; // structure des titres, affichée dans le panneau (type HeadingsMap)
    ctx.properties();
    ctx.counter();
    const HN = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
    let nbHn = 0;
    let nbRole = 0;
    qsa(`${HN.join(',')},[role="heading"],[aria-level]`).forEach((el) => {
      const t = tag(el);
      const role = el.getAttribute('role');
      const level = el.getAttribute('aria-level');
      ctx.outline(el);
      if (HN.includes(t)) nbHn++;
      else if (role === 'heading') nbRole++;
      const m = ctx.msg();
      const code = ctx.code(`&lt;${t}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      if (role && role !== 'heading') add(` ⛔<b>role</b>="${esc(role)}"`);
      else if (role) add(` <b>role</b>="${esc(role)}"`);
      if (el.getAttribute('aria-hidden') === 'true') add(' ⛔<b>aria-hidden</b>="true"');
      if (level) add(` <b>aria-level</b>="${esc(level)}"`);
      if (level && !role && !HN.includes(t)) add(' ⛔pas de role heading ?');
      add('&gt;');
      m.appendChild(code);
      ctx.place(el, m);
      // Niveau restitué : aria-level s'il est valide, sinon celui de la balise hn (2 par défaut pour role=heading)
      const lv = parseInt(level, 10);
      const lvl = lv >= 1 ? lv : HN.includes(t) ? +t[1] : 2;
      // Structure du panneau : titres cachés (display: none, visibility: hidden) exclus
      if (isVisible(el)) items.push({
        index: ctx.items.push(el) - 1,
        level: lvl,
        tag: t,
        text: norm(textOf(el, { skipAriaHidden: true })).slice(0, 140),
        error: /⛔/.test(code.textContent),
      });
    });
    ctx.report = { kind: 'headings', total: items.length, items };
    if (nbHn) ctx.count(`${nbHn} &lt;hn&gt;`);
    if (nbRole) ctx.count(`${nbRole} role="heading"`);
    if (!nbHn && !nbRole) ctx.count('aucun titre');
  },
});

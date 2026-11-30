/*
 * 02 – Cadres (critères 2.1, 2.2)
 * Chaque cadre est entouré et annoté dans la page (calque superposé).
 * La liste détaillée est renvoyée au panneau latéral (VCBM.report('iframe')),
 * qui l'affiche dans le bloc « Cadres » ; « Montrer » appelle VCBM.reveal().
 */
VCBM.define('iframe', {
  run(ctx) {
    const { qsa, esc } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const frames = qsa('iframe, frame');

    const items = frames.map((f, i) => {
      const cs = getComputedStyle(f);
      const title = f.getAttribute('title');
      const src = f.getAttribute('src') ? f.src : '';
      const item = {
        index: i,
        tag: f.tagName.toLowerCase(),
        title,
        ok: title !== null && title.trim() !== '',
        ariaHidden: f.getAttribute('aria-hidden') === 'true',
        hiddenCss: cs.display === 'none' || cs.visibility === 'hidden',
        src: src.length > 300 ? src.slice(0, 300) + '…' : src,
      };

      // Annotation dans la page
      ctx.outline(f);
      const m = ctx.msg();
      if (!item.ok) m.classList.add('vc-bm-alert');
      let code = `&lt;${item.tag} `;
      if (title === null) code += '⛔<b>title</b> absent';
      else if (!title.trim()) code += '⛔<b>title</b>=""';
      else code += `<b>title</b>="${esc(title)}"`;
      if (item.ariaHidden) code += ' <b>aria-hidden</b>="true"';
      m.appendChild(ctx.code(`${code}&gt;`));
      ctx.place(f, m);
      ctx.items.push(f);
      return item;
    });

    const missing = items.filter((it) => !it.ok).length;
    ctx.report = { kind: 'frames', total: items.length, missing, items };
    ctx.count(items.length ? `${items.length} cadre(s)` : 'aucun cadre');
    if (missing) ctx.count(`⛔${missing} cadre(s) sans titre`);
  },
});

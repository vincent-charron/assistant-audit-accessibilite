/* 01.9 – Images légendées (figure / figcaption) */
VCBM.define('legend', {
  run(ctx) {
    const { qsa, esc } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const figures = qsa('figure');

    figures.forEach((fig) => {
      ctx.outline(fig);
      const m = ctx.msg();
      const code = ctx.code('&lt;figure');
      const add = (h) => VCBM.util.appendHTML(code, h);
      const role = fig.getAttribute('role');

      if (role && role !== 'group' && role !== 'figure') add(` ⛔<b>role</b>="${esc(role)}"`);
      else if (role) add(` <b>role</b>="${esc(role)}"`);
      else add(' ⛔absence de <b>role</b>="group"');
      if (fig.getAttribute('aria-hidden') === 'true') add(' ⛔<b>aria-hidden</b>="true"');
      if (fig.hasAttribute('aria-label')) add(` <b>aria-label</b>="${esc(fig.getAttribute('aria-label'))}"`);
      else add(" ⛔absence d'<b>aria-label</b>");

      const cap = fig.querySelector('figcaption');
      if (!cap) add(' ⛔absence de figcaption');
      add('&gt;');
      m.appendChild(code);
      ctx.place(fig, m);

      if (cap) {
        ctx.soft(cap);
        const mc = ctx.msg();
        const cc = ctx.code('&lt;figcaption');
        if (cap.getAttribute('role')) VCBM.util.appendHTML(cc, ` ⛔<b>role</b>="${esc(cap.getAttribute('role'))}"`);
        if (cap.getAttribute('aria-hidden') === 'true') VCBM.util.appendHTML(cc, ' ⛔<b>aria-hidden</b>="true"');
        VCBM.util.appendHTML(cc, '&gt;');
        mc.appendChild(cc);
        ctx.place(cap, mc);
      }
    });

    ctx.count(figures.length ? `${figures.length} &lt;figure&gt;` : 'aucun élément figure');
  },
});

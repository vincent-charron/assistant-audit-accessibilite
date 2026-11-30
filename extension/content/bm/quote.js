/* 09.4 – Citations */
VCBM.define('quote', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();
    let q = 0, bq = 0, cite = 0;

    const annotate = (el) => {
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      if (el.getAttribute('role')) VCBM.util.appendHTML(code, ` ⛔<b>role</b>="${esc(el.getAttribute('role'))}"`);
      if (el.getAttribute('aria-hidden') === 'true') VCBM.util.appendHTML(code, ' ⛔<b>aria-hidden</b>="true"');
      VCBM.util.appendHTML(code, '&gt;');
      m.appendChild(code);
      ctx.place(el, m);
    };

    qsa('q, blockquote').forEach((el) => {
      ctx.outline(el);
      if (!el.getAttribute('role')) el.tagName === 'Q' ? q++ : bq++;
      annotate(el);
    });
    qsa('cite').forEach((el) => {
      ctx.soft(el);
      cite++;
      annotate(el);
    });

    if (q) ctx.count(`${q} &lt;q&gt;`);
    if (bq) ctx.count(`${bq} &lt;blockquote&gt;`);
    if (cite) ctx.count(`${cite} &lt;cite&gt;`);
    if (!q && !bq) ctx.count("pas d'éléments de citation");
  },
});

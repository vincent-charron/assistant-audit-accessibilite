/* 10.2 – Contenus insérés via CSS (::before / ::after) */
VCBM.define('contentcss', {
  run(ctx) {
    const { qsa, esc } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const empty = (c) => !c || c === 'none' || c === 'normal' || c === '-moz-alt-content';
    let before = 0;
    let after = 0;

    qsa('*', document.body).forEach((el) => {
      const b = getComputedStyle(el, '::before').content;
      const a = getComputedStyle(el, '::after').content;
      if (empty(b) && empty(a)) return;
      const m = ctx.msg();
      const code = ctx.code();
      if (!empty(b)) {
        VCBM.util.appendHTML(code, `⛔:before ${esc(b)} `);
        before++;
      }
      if (!empty(a)) {
        VCBM.util.appendHTML(code, `⛔:after ${esc(a)}`);
        after++;
      }
      ctx.mark(el, 'vc-bm-class-outline-elt-before');
      m.appendChild(code);
      ctx.place(el, m);
    });

    if (before) ctx.count(`${before} ::before`);
    if (after) ctx.count(`${after} ::after`);
    if (!before && !after) ctx.count("pas d'éléments insérés en CSS");
  },
});

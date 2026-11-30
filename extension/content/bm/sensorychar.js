/* 03.1 / 10.9 – Informations données par la couleur ou la forme */
VCBM.define('sensorychar', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const groups = [
      ['[class*="active"]', qsa('[class*="active"]'), 'class*="active"'],
      ['[class*="selected"]', qsa('[class*="selected"]'), 'class*="selected"'],
      ['aria-current', qsa('[aria-current]'), 'aria-current'],
    ];
    for (const [label, els] of groups) {
      els.forEach((el) => {
        ctx.outline(el);
        const m = ctx.msg();
        let html = `&lt;${tag(el)} ${label}`;
        if (label === 'aria-current') html += `="${esc(el.getAttribute('aria-current'))}"`;
        m.appendChild(ctx.code(html + '&gt;'));
        ctx.place(el, m);
      });
    }
    let total = 0;
    for (const [, els, txt] of groups) {
      if (els.length) ctx.count(`${els.length} ${txt}`);
      total += els.length;
    }
    if (!total) ctx.count('aucun indice');
  },
});

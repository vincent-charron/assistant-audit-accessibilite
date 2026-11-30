/* 07.5 – Messages de statut */
VCBM.define('status', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();

    const LIVE = ['aria-live', 'aria-atomic', 'aria-relevant'];
    const ROLES = ['alert', 'status', 'log', 'progressbar'];
    const VALUES = ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'];
    const NAMING = ['title', 'aria-label', 'aria-labelledby', 'aria-describedby'];

    const list = qsa(`${LIVE.map((a) => `[${a}]`).join(',')},${ROLES.map((r) => `[role="${r}"]`).join(',')}`);
    list.forEach((el) => {
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      for (const a of LIVE) if (el.hasAttribute(a)) add(` <b>${a}</b>="${esc(el.getAttribute(a))}"`);
      const role = el.getAttribute('role');
      if (ROLES.includes(role)) {
        add(` <b>role</b>="${esc(role)}"`);
        if (role === 'progressbar') {
          for (const a of [...VALUES, ...NAMING]) if (el.hasAttribute(a)) add(` <b>${a}</b>="${esc(el.getAttribute(a))}"`);
        }
      }
      add('&gt;');
      m.appendChild(code);
      ctx.place(el, m);
    });
    ctx.count(list.length ? `${list.length} message(s) de statut` : 'pas de messages de statut');
  },
});

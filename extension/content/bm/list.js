/* 09.3 – Listes */
VCBM.define('list', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();
    let ul = 0, ol = 0, dl = 0, roleList = 0;

    qsa('ol, ul, dl, [role="list"]').forEach((el) => {
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const role = el.getAttribute('role');
      if (role) VCBM.util.appendHTML(code, role !== 'list' ? ` ⛔<b>role</b>="${esc(role)}"` : ` <b>role</b>="${esc(role)}"`);
      if (el.getAttribute('aria-hidden') === 'true') VCBM.util.appendHTML(code, ' ⛔<b>aria-hidden</b>="true"');
      if (el.tagName === 'UL' && (!role || role === 'list')) ul++;
      if (el.tagName === 'OL' && !role) ol++;
      if (el.tagName === 'DL' && !role) dl++;
      if (role === 'list' && el.tagName !== 'UL' && el.tagName !== 'OL') roleList++;
      VCBM.util.appendHTML(code, '&gt;');
      m.appendChild(code);
      ctx.place(el, m);
    });

    const EXPECTED = { LI: 'listitem', DT: 'term', DD: 'definition' };
    qsa('li, dt, dd, [role="listitem"], [role="term"], [role="definition"]').forEach((el) => {
      ctx.soft(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const role = el.getAttribute('role');
      if (EXPECTED[el.tagName]) {
        if (role && role !== EXPECTED[el.tagName]) VCBM.util.appendHTML(code, ` ⛔<b>role</b>="${esc(role)}"`);
      } else {
        VCBM.util.appendHTML(code, ` <b>role</b>="${esc(role)}"`);
      }
      if (el.getAttribute('aria-hidden') === 'true') VCBM.util.appendHTML(code, ' ⛔<b>aria-hidden</b>="true"');
      VCBM.util.appendHTML(code, '&gt;');
      m.appendChild(code);
      ctx.place(el, m);
    });

    // Repérage discret des liens (listes de liens non structurées)
    qsa('a').forEach((a) => {
      ctx.outline(a);
      const m = ctx.msg();
      m.appendChild(ctx.code('&lt;a&gt;'));
      ctx.place(a, m);
    });

    if (ul) ctx.count(`${ul} &lt;ul&gt;`);
    if (ol) ctx.count(`${ol} &lt;ol&gt;`);
    if (dl) ctx.count(`${dl} &lt;dl&gt;`);
    if (roleList) ctx.count(`${roleList} role="list"`);
    if (!ul && !ol && !dl && !roleList) ctx.count("pas d'éléments de liste");
  },
});

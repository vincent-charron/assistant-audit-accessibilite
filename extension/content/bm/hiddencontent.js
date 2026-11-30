/* 10.8 – Contenus cachés (aria-hidden, hidden, font-size: 0) */
VCBM.define('hiddencontent', {
  run(ctx) {
    const { qsa, esc, tag, norm } = VCBM.util;
    ctx.properties();
    ctx.counter();
    ctx.showHidden = true; // contenus cachés : encart accroché au premier ancêtre affiché
    const MEDIA = ['IMG', 'svg', 'CANVAS', 'EMBED', 'OBJECT'];
    let n = 0;

    qsa('*', document.body).forEach((el) => {
      if (MEDIA.includes(el.tagName) || el.getAttribute('role') === 'img') return;
      const cs = getComputedStyle(el);
      const zero = cs.fontSize === '0px';
      const ariaHidden = el.getAttribute('aria-hidden');
      if (!(ariaHidden || el.hidden || zero)) return;
      n++;
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const render = () => {
        const ah = el.getAttribute('aria-hidden');
        let h = `&lt;${tag(el)}`;
        if (zero) h += ' ⛔font-size:0';
        if (ah === 'true') h += ' ⛔aria-hidden="true"';
        else if (ah === 'false') h += ' aria-hidden="false"';
        if (el.hidden) h += ' ⛔hidden';
        h += '&gt;';
        if (zero && cs.display !== 'none' && cs.visibility !== 'hidden') h += ` "${esc(norm(el.textContent))}"`;
        VCBM.util.setHTML(code, h);
      };
      render();
      m.appendChild(code);
      ctx.place(el, m);

      // Mise à jour du message si aria-hidden change (composants dynamiques)
      const obs = new MutationObserver(render);
      obs.observe(el, { attributes: true, attributeFilter: ['aria-hidden', 'hidden'] });
      ctx.onStop(() => obs.disconnect());
    });
    ctx.count(n ? `${n} contenus cachés` : 'aucun contenu caché');
  },
});

/* 08.9 – Sémantique : balises utilisées à des fins de présentation */
VCBM.define('misuse', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const ROLES = ['button', 'group', 'heading', 'list', 'table'];
    const TAGS = [
      'a', 'address', 'blockquote', 'button', 'details', 'fieldset', 'iframe', 'label', 'legend', 'li', 'summary',
      'dd', 'dl', 'dt', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ol', 'p', 'q', 'table', 'ul',
    ];
    const list = qsa(TAGS.join(',') + ',' + ROLES.map((r) => `[role="${r}"]`).join(','));
    let flagged = 0;
    list.forEach((el) => {
      if (['LI', 'DD', 'DT'].includes(el.tagName)) ctx.soft(el);
      else ctx.outline(el);
      const m = ctx.msg();
      // blockquote, q et address : souvent détournés de leur usage
      if (['BLOCKQUOTE', 'Q', 'ADDRESS'].includes(el.tagName)) m.classList.add('vc-bm-alert');
      const code = ctx.code(`&lt;${tag(el)}`);
      const role = el.getAttribute('role');
      if (role === 'presentation' || role === 'none') {
        m.classList.add('vc-bm-alert');
        VCBM.util.appendHTML(code, ` ⛔role="${esc(role)}"`);
        flagged++;
      } else if (role) VCBM.util.appendHTML(code, ` role="${esc(role)}"`);
      VCBM.util.appendHTML(code, '&gt;');
      m.appendChild(code);
      ctx.place(el, m);
    });
    ctx.count(`${list.length} éléments sémantiques`);
    if (flagged) ctx.count(`⛔${flagged} avec role="presentation|none"`);
  },
});

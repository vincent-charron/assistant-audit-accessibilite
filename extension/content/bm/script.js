/* 07.1 – Scripts : composants ARIA, boutons, dialogues (critères 7.1 à 7.3) */
VCBM.define('script', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, contentName } = VCBM.util;
    ctx.properties();
    ctx.counter();

    const NAMING = ['title', 'aria-label', 'aria-labelledby', 'aria-describedby'];
    const STATES = [
      'aria-activedescendant', 'aria-autocomplete', 'aria-busy', 'aria-checked', 'aria-controls', 'aria-current',
      'aria-disabled', 'aria-dropeffect', 'aria-errormessage', 'aria-expanded', 'aria-flowto', 'aria-grabbed',
      'aria-haspopup', 'aria-modal', 'aria-multiline', 'aria-multiselectable', 'aria-orientation', 'aria-owns',
      'aria-posinset', 'aria-pressed', 'aria-readonly', 'aria-roledescription', 'aria-selected', 'aria-setsize',
      'aria-sort', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext',
    ];
    // Rôles traités par d'autres bookmarklets
    const EXCLUDED = [
      'alert', 'aside', 'banner', 'columnheader', 'contentinfo', 'definition', 'figure', 'heading', 'img', 'link',
      'list', 'listitem', 'main', 'navigation', 'rowheader', 'search', 'term', 'table',
    ];
    const NO_CONTENT_NAME = ['document', 'dialog', 'alertdialog', 'application', 'tablist', 'window'];

    const sel = '[role], button, dialog, ' + STATES.map((a) => `[${a}]`).join(',');
    qsa(sel).forEach((el) => {
      const role = el.getAttribute('role');
      if (EXCLUDED.includes(role)) return;
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      const alert = () => m.classList.add('vc-bm-alert');

      if (role === 'application' || role === 'window') {
        alert();
        add(` ⚠️role="${esc(role)}"`);
      } else if (role) add(` role="${esc(role)}"`);
      for (const a of STATES) if (el.hasAttribute(a)) add(` <b>${a}</b>="${esc(el.getAttribute(a))}"`);
      for (const a of NAMING) if (el.hasAttribute(a)) add(` <b>${a}</b>="${esc(el.getAttribute(a))}"`);
      if (el.getAttribute('href')) add(` href="${esc(el.getAttribute('href'))}"`);

      const tabindex = el.getAttribute('tabindex');
      const focusable =
        el.getAttribute('href') ||
        el.tagName === 'BUTTON' ||
        el.tagName === 'DIALOG' ||
        ['dialog', 'application', 'document', 'window'].includes(role) ||
        (tabindex && tabindex !== '-1');
      // Séparateur nommé (splitter) devant être focusable
      if (!focusable && role === 'separator' && (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'))) {
        add(' ⛔focus?');
      }
      if (tabindex !== null && tabindex !== '0') add(` ⛔tabindex="${esc(tabindex)}"`);
      add('&gt;');
      m.appendChild(code);

      const lb = idrefTexts(el, 'aria-labelledby');
      const db = idrefTexts(el, 'aria-describedby');
      const ariaLabel = el.getAttribute('aria-label');
      const title = el.getAttribute('title');
      const content = contentName(el);

      let name = '';
      if (lb.length) name = lb.join(' ');
      else if (nonEmpty(ariaLabel)) name = ariaLabel.trim();
      else if (content && !NO_CONTENT_NAME.includes(role) && el.tagName !== 'DIALOG') name = content;
      else if (nonEmpty(title)) name = title.trim();
      else if (role !== 'separator') {
        name = '⛔';
        alert();
      }
      let desc = '';
      if (db.length) desc = db.join(' ');
      else if (nonEmpty(title) && name !== title.trim()) desc = title.trim();

      const presentation = role === 'presentation' || role === 'none';
      const unnamedSeparator = role === 'separator' && !ariaLabel && !el.getAttribute('aria-labelledby');
      if (!presentation && !unnamedSeparator) {
        m.appendChild(ctx.accName(name));
        if (desc) m.appendChild(ctx.accDesc(desc));
      }
      ctx.place(el, m);
    });

    const n = qsa('[role]').length;
    ctx.count(n ? `${n} role` : 'aucun role');
  },
});

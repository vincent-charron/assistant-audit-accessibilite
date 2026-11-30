/* 09.2 / 12.6 – Structure du document et zones de regroupement */
VCBM.define('structure', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts } = VCBM.util;
    ctx.properties();
    ctx.counter();

    // Correspondance balise native <-> rôle implicite
    const NATIVE = { NAV: 'navigation', MAIN: 'main', FOOTER: 'contentinfo', HEADER: 'banner' };
    const ROLES = ['banner', 'contentinfo', 'main', 'navigation', 'search'];
    const items = []; // liste des éléments de structure, affichée dans le panneau
    const c = { nav: 0, header: 0, main: 0, footer: 0, search: 0, navRole: 0, mainRole: 0, footerRole: 0, headerRole: 0 };

    qsa('footer, header, main, nav,' + ROLES.map((r) => `[role="${r}"]`).join(',')).forEach((el) => {
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      const role = el.getAttribute('role');
      const T = el.tagName;

      if (role) {
        if (NATIVE[T]) {
          add(role !== NATIVE[T] ? ` ⛔<b>role</b>="${esc(role)}"` : ` <b>role</b>="${esc(role)}"`);
        } else if (role === 'search') {
          add(` <b>role</b>="${esc(role)}"`);
        } else {
          // rôle de landmark posé sur un élément non natif
          add(` ⛔<b>role</b>="${esc(role)}"`);
        }
      } else {
        add(' ⛔?role?');
      }
      if (el.getAttribute('aria-label')) add(` <b>aria-label</b>="${esc(el.getAttribute('aria-label'))}"`);
      if (el.getAttribute('aria-labelledby')) add(` <b>aria-labelledby</b>="${esc(el.getAttribute('aria-labelledby'))}"`);
      if (el.getAttribute('aria-hidden') === 'true') add(' ⛔<b>aria-hidden</b>="true"');

      if (T === 'NAV' && (!role || role === 'navigation')) c.nav++;
      else if (role === 'navigation') c.navRole++;
      if (T === 'HEADER' && (!role || role === 'banner')) c.header++;
      else if (role === 'banner') c.headerRole++;
      if (T === 'MAIN' && (!role || role === 'main')) c.main++;
      else if (role === 'main') c.mainRole++;
      if (T === 'FOOTER' && (!role || role === 'contentinfo')) c.footer++;
      else if (role === 'contentinfo') c.footerRole++;
      if (role === 'search') c.search++;
      add('&gt;');

      const lb = idrefTexts(el, 'aria-labelledby');
      const ariaLabel = el.getAttribute('aria-label');
      const name = lb.length ? lb.join(' ') : nonEmpty(ariaLabel) ? ariaLabel.trim() : '';
      if (name) m.appendChild(ctx.accName(name));
      items.push({
        index: ctx.items.push(el) - 1,
        tag: tag(el),
        role: role || NATIVE[T] || '',
        name,
        // « ?role? » (rôle explicite absent sur une balise native) n'est pas une erreur
        error: /⛔/.test(code.textContent.replace('⛔?role?', '')),
      });
      m.appendChild(code);
      if (role === 'search' && T === 'INPUT') ctx.place(el, m);
      else ctx.place(el, m);
    });

    ctx.report = { kind: 'landmarks', total: items.length, items };
    if (!c.nav && !c.header && !c.main && !c.footer) ctx.count("⛔pas d'éléments de structure");
    ctx.count(c.nav ? `${c.nav} &lt;nav&gt;` : '⛔ pas de &lt;nav&gt;');
    ctx.count(c.header ? `${c.header} &lt;header&gt;` : '⛔ pas de &lt;header&gt;');
    ctx.count(c.main ? `${c.main} &lt;main&gt;` : '⛔ pas de &lt;main&gt;');
    ctx.count(c.footer ? `${c.footer} &lt;footer&gt;` : '⛔ pas de &lt;footer&gt;');
    ctx.count(c.search ? `${c.search} search` : '⛔ pas de search');
    if (c.navRole) ctx.count(`${c.navRole} role navigation seul`);
    if (c.mainRole) ctx.count(`${c.mainRole} role main seul`);
    if (c.footerRole) ctx.count(`${c.footerRole} role contentinfo seul`);
    if (c.headerRole) ctx.count(`${c.headerRole} role banner seul`);
  },
});

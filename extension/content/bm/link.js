/* 06 – Liens (critères 6.1, 6.2) */
VCBM.define('link', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, contentName, visibleText, isVisible } = VCBM.util;
    ctx.properties();
    ctx.counter();

    const NAMING = ['title', 'aria-label', 'aria-labelledby', 'aria-describedby'];
    const CHECKS = [
      { attribute: 'aria-hidden', value: 'true', text: ' ⛔<b>aria-hidden</b>="true"' },
      { attribute: 'tabindex', value: '0', text: ' <b>tabindex</b>="0"' },
      { attribute: 'tabindex', value: '-1', text: ' ⛔<b>tabindex</b>="-1"' },
    ];
    const links = qsa('a[href]');
    const roleLinks = qsa('[role="link"]');
    const log = [];
    const entries = []; // { el, m } : encarts placés à la fin (liens d'une même liste regroupés)
    // Option du panneau : seuls les liens avec erreur ou avertissement ont un encart
    const onlyIssues = ctx.opts.onlyIssues === true;
    const isIssue = (m) =>
      m.classList.contains('vc-bm-alert') || m.classList.contains('vc-bm-name-mismatch') || /[⛔⚠]/.test(m.textContent);
    let skipped = 0;

    qsa('a[href], [role="link"], a[tabindex="0"]:not([href])').forEach((el) => {
      const visible = isVisible(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      const alert = () => m.classList.add('vc-bm-alert');
      const href = el.getAttribute('href');
      const role = el.getAttribute('role');
      const tabindex = el.getAttribute('tabindex');

      if (href) add(' [href]');
      for (const a of NAMING) {
        if (!el.hasAttribute(a)) continue;
        let v = el.getAttribute(a);
        if (a === 'title' && v.length > 100) v = v.slice(0, 100) + '… ⚠️ (tronqué, trop long)';
        add(` <span class="vc-bm-class-name-property"><b>${a}</b>="${esc(v)}"</span>`);
      }
      for (const chk of CHECKS) if (el.getAttribute(chk.attribute) === chk.value) add(chk.text);
      if (tabindex === '-1' || el.getAttribute('aria-hidden') === 'true') alert();

      if (role) {
        if (el.tagName === 'A' && role !== 'link') {
          add(` ⛔<b>role</b>="${esc(role)}"`);
          alert();
        } else add(` <b>role</b>="${esc(role)}"`);
      } else if (!href) {
        add(' ⚠️pas de role?');
        alert();
      }
      if (!tabindex) {
        if (!href && el.tagName === 'A') {
          add(' ⛔ni href ni tabindex');
          alert();
        } else if (role === 'link' && el.tagName !== 'A' && el.tagName !== 'BUTTON') {
          add(' ⛔pas de tabindex');
          alert();
        }
      }

      const lb = idrefTexts(el, 'aria-labelledby');
      const db = idrefTexts(el, 'aria-describedby');
      const content = contentName(el);
      const visText = visibleText(el);
      const ariaLabel = el.getAttribute('aria-label');
      const title = el.getAttribute('title');

      let name = '⛔';
      if (lb.length) name = lb.join(' ');
      else if (nonEmpty(ariaLabel)) name = ariaLabel.trim();
      else if (content) name = content;
      else if (nonEmpty(title)) name = title.trim();
      let desc = '';
      if (db.length) desc = db.join(' ');
      else if (nonEmpty(title) && !name.includes(title.trim())) desc = title.trim();

      if (content === '') {
        alert();
        add(' ⚠️ pas de contenu');
      }
      add('&gt;');

      const nameSpan = ctx.accName(name);
      if (name !== '⛔' && !name.toLowerCase().includes(visText.toLowerCase())) {
        VCBM.util.appendHTML(nameSpan, ' ⛔nom visible ≠ nom accessible');
        m.classList.add('vc-bm-name-mismatch'); // encart de couleur accent
      }
      m.appendChild(code);
      m.appendChild(nameSpan);
      if (desc) m.appendChild(ctx.accDesc(desc));
      if (onlyIssues && !isIssue(m)) skipped++;
      else {
        ctx.outline(el);
        entries.push({ el, m });
        if (!visible) {
          m.classList.add('vc-bm-element-is-hidden');
          ctx.mark(el, 'vc-bm-outline-is-hidden');
        }
      }
      log.push({
        'Nom accessible': name,
        'Description accessible': desc || '(aucune)',
        'Élément DOM': el,
        URL: href || '(aucune)',
        Visibilité: visible ? '✅ Visible' : '❌ Caché',
      });
    });

    // Tableau récapitulatif dans la console, trié, avec détection des doublons
    const counts = {};
    log.forEach((r) => (counts[r['Nom accessible']] = (counts[r['Nom accessible']] || 0) + 1));
    log.forEach((r) => (r['Nom en doublon ?'] = counts[r['Nom accessible']] > 1 ? '❌ Oui' : '✅ Non'));
    log.sort((a, b) => a['Nom accessible'].localeCompare(b['Nom accessible']));
    window.vc_bm_logTable = log;
    if (log.length) console.table(log);

    // Ancres sans href ni tabindex="0"
    qsa('a:not([href]):not([tabindex="0"])').forEach((a) => {
      if (a.getAttribute('role') === 'link') return;
      const m = ctx.msg();
      const code = ctx.code('&lt;a');
      const add = (h) => VCBM.util.appendHTML(code, h);
      for (const at of NAMING) if (a.hasAttribute(at)) add(ctx.attr(a, at));
      for (const chk of CHECKS) if (a.getAttribute(chk.attribute) === chk.value) add(chk.text);
      const tabindex = a.getAttribute('tabindex');
      const role = a.getAttribute('role');
      if (tabindex && !role) add(' ⚠️pas de role?');
      else if (tabindex && role !== 'link') add(` ⚠️<b>role</b>="${esc(role)}"`);
      add('&gt;');
      const ok = tabindex && a.getAttribute('aria-label') && a.getAttribute('aria-labelledby');
      if (onlyIssues && ok && !/[⛔⚠]/.test(code.textContent)) {
        skipped++;
        return;
      }
      if (ok) ctx.outline(a);
      else {
        ctx.mark(a, 'vc-bm-class-outline-elt-nc');
        add('⚠️');
      }
      m.appendChild(code);
      entries.push({ el: a, m });
    });

    ctx.placeList(entries, { one: 'lien', many: 'liens' });

    if (links.length) ctx.count(`${links.length} &lt;a href&gt;`);
    if (roleLinks.length) ctx.count(`${roleLinks.length} role="link"`);
    if (!links.length && !roleLinks.length) ctx.count('aucun lien');
    if (skipped) ctx.count(`${skipped} lien(s) sans erreur masqué(s)`);
    ctx.count('Ctrl+Alt+H : masquer/afficher les liens cachés');
  },
});

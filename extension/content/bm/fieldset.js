/* 11.5 – Regroupements de champs (fieldset / legend, role="group|radiogroup") (11.5, 11.6, 11.7) */
VCBM.define('fieldset', {
  run(ctx) {
    const { qsa, esc, nonEmpty, idrefTexts, isHidden, textOf, norm } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const NAMING = ['aria-label', 'aria-labelledby', 'aria-describedby', 'title'];
    let nbFieldset = 0;
    let nbGroup = 0;

    const computeName = (el, legendText) => {
      const lb = idrefTexts(el, 'aria-labelledby');
      const db = idrefTexts(el, 'aria-describedby');
      const ariaLabel = el.getAttribute('aria-label');
      const title = el.getAttribute('title');
      let name = '⛔';
      if (lb.length) name = lb.join(' ');
      else if (nonEmpty(ariaLabel)) name = ariaLabel.trim();
      else if (legendText) name = legendText;
      else if (nonEmpty(title)) name = title.trim();
      let desc = '';
      if (db.length) desc = db.join(' ');
      else if (nonEmpty(title) && name !== title.trim()) desc = title.trim();
      return { name, desc };
    };

    qsa('fieldset').forEach((fs) => {
      ctx.outline(fs);
      const m = ctx.msg();
      const code = ctx.code('&lt;fieldset');
      const add = (h) => VCBM.util.appendHTML(code, h);
      const alert = () => m.classList.add('vc-bm-alert');
      const role = fs.getAttribute('role');
      const legend = fs.querySelector('legend');

      for (const a of NAMING) if (fs.hasAttribute(a)) add(ctx.attr(fs, a));
      if (!legend && !fs.getAttribute('title') && !fs.getAttribute('aria-label') && !fs.getAttribute('aria-labelledby') && fs.getAttribute('aria-hidden') !== 'true') {
        add(' ⛔pas de titre');
      }
      if (fs.getAttribute('aria-hidden') === 'true') add(' ⛔<b>aria-hidden</b>="true"');
      if (role === 'radiogroup') add(` <b>role</b>="${esc(role)}"`);
      else if (role && role !== 'group') add(` ⛔<b>role</b>="${esc(role)}"`);
      if (!role || role === 'group' || role === 'radiogroup') nbFieldset++;
      add('&gt;');
      m.appendChild(code);

      // La légende ne nomme le fieldset que si elle est le premier enfant et visible
      let legendText = '';
      if (legend) {
        const lc = document.createElement('span');
        lc.className = 'vc-bm-class-code';
        let h = '<br>&lt;legend';
        const first = fs.firstElementChild === legend;
        const cs = getComputedStyle(legend);
        const text = norm(textOf(legend, { skipHidden: true, skipAriaHidden: true }));
        if (legend.getAttribute('aria-hidden') === 'true') {
          h += ' ⛔<b>aria-hidden</b>="true"';
          alert();
        }
        if (cs.display === 'none' || cs.visibility === 'hidden') {
          h += ' ⛔légende masquée en CSS';
          alert();
        }
        if (!norm(legend.textContent)) {
          h += ' ⛔légende vide';
          alert();
        } else if (legend.getAttribute('role')) {
          h += ` ⛔<b>role</b>="${esc(legend.getAttribute('role'))}"`;
          alert();
        }
        if (!first) {
          h += " ⛔ n'est pas premier enfant de fieldset";
          if (!fs.getAttribute('aria-labelledby') && !fs.getAttribute('aria-label') && !fs.getAttribute('title')) alert();
        }
        h += `&gt;${esc(norm(legend.textContent))}&lt;/legend&gt;`;
        VCBM.util.setHTML(lc, h);
        m.appendChild(lc);
        if (first && !isHidden(legend)) legendText = text;
      }

      const { name, desc } = computeName(fs, legendText);
      if (name === '⛔') alert();
      if (role !== 'presentation' && role !== 'none') {
        m.appendChild(ctx.accName(name));
        if (desc) m.appendChild(ctx.accDesc(desc));
      }
      ctx.place(fs, m);
    });

    qsa('[role="group"], [role="radiogroup"]').forEach((el) => {
      if (el.tagName === 'FIELDSET') return;
      nbGroup++;
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${el.tagName.toLowerCase()} role="${esc(el.getAttribute('role'))}"`);
      for (const a of NAMING) if (el.hasAttribute(a)) VCBM.util.appendHTML(code, ctx.attr(el, a));
      if (el.getAttribute('aria-hidden') === 'true') VCBM.util.appendHTML(code, ' ⛔<b>aria-hidden</b>="true"');
      else if (!el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) VCBM.util.appendHTML(code, ' ⛔aucune propriété de nommage');
      VCBM.util.appendHTML(code, '&gt;');
      m.appendChild(code);
      const { name, desc } = computeName(el, '');
      m.appendChild(ctx.accName(name));
      if (desc) m.appendChild(ctx.accDesc(desc));
      ctx.place(el, m);
    });

    if (nbFieldset) ctx.count(`${nbFieldset} &lt;fieldset&gt;`);
    if (nbGroup) ctx.count(`${nbGroup} role="group"`);
    if (!nbFieldset && !nbGroup) ctx.count('pas de groupes');
  },
});

/* 05 – Tableaux (critères 5.1 à 5.8) */
VCBM.define('table', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, isHidden, textOf, norm } = VCBM.util;
    ctx.properties();
    ctx.counter();

    const tables = qsa('table, [role="table"]');
    let nbTable = 0;
    let nbRole = 0;

    // Titres de tableaux : calculés avant l'insertion des messages
    tables.forEach((t) => {
      if (t.tagName === 'TABLE') nbTable++;
      else nbRole++;
      const role = t.getAttribute('role');
      const ariaLabel = t.getAttribute('aria-label');
      const title = t.getAttribute('title');
      const caption = t.tagName === 'TABLE' ? [...t.querySelectorAll('caption')].find((c) => !isHidden(c)) : null;
      const lb = idrefTexts(t, 'aria-labelledby');
      const db = idrefTexts(t, 'aria-describedby');
      const captionText = caption ? norm(textOf(caption, { skipHidden: true, skipAriaHidden: true })) : '';

      let name = '⛔';
      if (lb.length) name = lb.join(' ');
      else if (nonEmpty(ariaLabel)) name = ariaLabel.trim();
      else if (captionText) name = captionText;
      else if (nonEmpty(title)) name = title.trim();
      let desc = '';
      if (db.length) desc = db.join(' ');
      else if (nonEmpty(title) && !name.includes(title.trim())) desc = title.trim();

      ctx.outline(t);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(t)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      const alert = () => m.classList.add('vc-bm-alert');

      if (role && role !== 'table' && role !== 'presentation') add(` ⛔<b>role</b>="${esc(role)}"`);
      else if (role === 'presentation') add(` ⚠️<b>role</b>="${esc(role)}"`);
      else if (role) add(` <b>role</b>="${esc(role)}"`);
      if (t.getAttribute('aria-hidden') === 'true') {
        add(' ⛔<b>aria-hidden</b>="true"');
        alert();
      }
      ['aria-labelledby', 'aria-label', 'title'].forEach((a) => t.hasAttribute(a) && add(ctx.attr(t, a)));
      const presentation = role === 'presentation' || role === 'none';
      if (!t.querySelector('caption') && !ariaLabel && !t.getAttribute('aria-labelledby') && !presentation && !title) {
        add(' ⛔pas de titre');
        alert();
      }
      if (t.querySelector('thead')) add(' [thead]');
      if (t.querySelector('tfoot')) add(' [tfoot]');
      if (t.querySelector('colgroup')) add(' [colgroup]');
      if (t.querySelector('[axis]')) add(' [axis]');
      if (t.getAttribute('summary')) add(` ⚠️<b>summary</b>="${esc(t.getAttribute('summary'))}"`);
      if (role === 'table' && t.getAttribute('aria-describedby')) add(ctx.attr(t, 'aria-describedby'));
      add('&gt;');
      m.appendChild(code);
      m.appendChild(ctx.accName(name));
      if (desc) m.appendChild(ctx.accDesc(desc));
      ctx.place(t, m);
    });

    // Cellules
    qsa('td, [role="cell"], th, [role="columnheader"], [role="rowheader"]').forEach((cell) => {
      ctx.soft(cell);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(cell)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      const role = cell.getAttribute('role');
      if (cell.tagName === 'TH') {
        if (cell.getAttribute('scope')) add(` <b>scope</b>="${esc(cell.getAttribute('scope'))}"`);
        else add(' ⛔<b>scope</b>');
        if (cell.id) add(` <b>id</b>="${esc(cell.id)}"`);
      }
      if (role && !['columnheader', 'rowheader', 'gridcell', 'cell'].includes(role)) {
        add(` ⛔<b>role=</b>"${esc(role)}"`);
        m.classList.add('vc-bm-alert');
      }
      if (cell.tagName === 'TD' && role === 'gridcell') add(` <b>role=</b>"${esc(role)}"`);
      if (cell.getAttribute('aria-hidden') === 'true') {
        add(' ⛔<b>aria-hidden</b>="true"');
        m.classList.add('vc-bm-alert');
      }
      const headers = cell.getAttribute('headers');
      if (headers) {
        add(` <b>headers</b>="${esc(headers)}"`);
        norm(headers)
          .split(' ')
          .forEach((id) => {
            if (!document.getElementById(id)) {
              ctx.mark(cell, 'vc-bm-cell-headers-error');
              add(` ⛔<b class="vc-bm-alert">id ${esc(id)} ?</b>`);
            }
          });
      }
      add('&gt;');
      m.appendChild(code);
      ctx.place(cell, m);
    });

    // Légendes de tableaux
    qsa('caption').forEach((cap) => {
      const m = ctx.msg();
      const cs = getComputedStyle(cap);
      if (cs.display !== 'none' && cs.visibility !== 'hidden') {
        ctx.soft(cap);
        const code = ctx.code('&lt;caption');
        if (cap.getAttribute('role')) {
          VCBM.util.appendHTML(code, ` ⛔<b>role</b>="${esc(cap.getAttribute('role'))}"`);
          m.classList.add('vc-bm-alert');
        }
        if (cap.getAttribute('aria-hidden') === 'true') {
          VCBM.util.appendHTML(code, ' ⛔<b>aria-hidden</b>="true"');
          m.classList.add('vc-bm-alert');
        }
        VCBM.util.appendHTML(code, '&gt;');
        m.appendChild(code);
        ctx.place(cap, m);
      } else {
        m.classList.add('vc-bm-alert');
        m.appendChild(ctx.code(` ⛔caption caché en CSS : « ${esc(norm(cap.textContent))} »`));
        ctx.place(cap, m);
      }
    });

    if (nbTable) ctx.count(`${nbTable} &lt;table&gt;`);
    if (nbRole) ctx.count(`${nbRole} role="table"`);
    if (!nbTable && !nbRole) ctx.count('aucun tableau');
  },
});

/* 11.1 – Champs de formulaire : étiquettes et intitulés de boutons (11.1, 11.2, 11.9) */
VCBM.define('form', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, labelText, contentName, isVisible } = VCBM.util;
    ctx.properties();
    ctx.counter();

    const FIELD_SEL = [
      'button', 'input:not([type="hidden"])', 'textarea', 'select', 'datalist', 'output', 'progress', 'meter',
      '[role="button"]', '[role="textbox"]', '[role="listbox"]', '[role="searchbox"]', '[role="combobox"]',
      '[role="checkbox"]', '[role="radio"]', '[role="switch"]',
    ];
    const NATIVE = ['BUTTON', 'INPUT', 'TEXTAREA', 'SELECT', 'DATALIST', 'OUTPUT', 'PROGRESS', 'METER'];
    const SHOWN = [
      'alt', 'aria-describedby', 'aria-label', 'aria-labelledby', 'aria-invalid', 'aria-required', 'id', 'required',
      'role', 'tabindex', 'title', 'value', 'type',
    ];
    const ROLES = ['button', 'textbox', 'listbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'switch'];
    const NAMING = ['aria-labelledby', 'aria-label', 'aria-describedby', 'value', 'title', 'alt'];

    // Étiquettes
    qsa('label').forEach((l) => ctx.soft(l));

    // Doublons de for= et d'id
    const dupFor = new Set();
    const seenFor = {};
    qsa('label[for]').forEach((l) => {
      const f = l.getAttribute('for');
      if (seenFor[f]) dupFor.add(f);
      seenFor[f] = true;
    });
    const dupId = new Set();
    const seenId = {};
    qsa('input[id], textarea[id], select[id], button[id]').forEach((el) => {
      if (seenId[el.id]) dupId.add(el.id);
      seenId[el.id] = true;
    });

    const fields = qsa(FIELD_SEL.join(','));
    fields.forEach((el) => {
      const T = el.tagName;
      const visible = isVisible(el);
      const role = el.getAttribute('role');
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const add = (h) => (code.innerHTML += h);
      const alert = () => m.classList.add('vc-bm-alert');

      for (const a of SHOWN) {
        if (!el.hasAttribute(a)) continue;
        const v = esc(el.getAttribute(a));
        if (a === 'role') {
          if (ROLES.includes(v)) {
            add(` <b>role</b>="${v}"`);
            if (!NATIVE.includes(T) && el.getAttribute('tabindex') === null) {
              add(' ⛔pas de tabindex');
              alert();
            }
          } else add(` ⛔<b>role</b>="${v}"`);
        } else if (NAMING.includes(a)) {
          add(` <span class="vc-bm-class-name-property"><b>${a}</b>="${v}"</span>`);
        } else add(` <b>${a}</b>="${v}"`);
      }
      if (el.getAttribute('aria-hidden') === 'true') add(' ⛔<b>aria-hidden</b>="true"');
      add('&gt;');
      if (el.id && dupFor.has(el.id)) add(` ⚠️multiples <code>for="${esc(el.id)}"</code>`);
      if (el.id && dupId.has(el.id)) add(' ⛔id en doublon');

      const lb = idrefTexts(el, 'aria-labelledby');
      const db = idrefTexts(el, 'aria-describedby');
      const ariaLabel = el.getAttribute('aria-label');
      const lab = labelText(el);
      const alt = el.getAttribute('alt');
      const value = el.getAttribute('value');
      const title = el.getAttribute('title');
      const placeholder = el.getAttribute('placeholder');
      const type = el.getAttribute('type');
      const isInputButton = T === 'INPUT' && ['button', 'reset', 'submit'].includes(type);
      const content = contentName(el);

      let name = '⛔';
      if (lb.length) name = lb.join(' ');
      else if (nonEmpty(ariaLabel)) name = ariaLabel.trim();
      else if (lab && NATIVE.includes(T) && T !== 'BUTTON') name = lab;
      else if (nonEmpty(alt) && T === 'INPUT' && type === 'image') name = alt.trim();
      else if (nonEmpty(value) && isInputButton) name = value.trim();
      else if (content && (T === 'BUTTON' || (!NATIVE.includes(T) && ROLES.includes(role)))) name = content;
      else if (nonEmpty(title) && NATIVE.includes(T)) name = title.trim();

      let desc = '';
      if (db.length) desc = db.join(' ');
      else if (nonEmpty(title) && name !== title.trim() && NATIVE.includes(T)) desc = title.trim();

      m.appendChild(code);
      if (placeholder && title && placeholder.trim() !== title.trim()) {
        m.insertAdjacentHTML('beforeend', ' ⛔<code>placeholder</code> ≠ <code>title</code>');
      }
      if (role !== 'presentation' && role !== 'none') {
        m.appendChild(ctx.accName(name));
        if (desc) m.appendChild(ctx.accDesc(desc));
      }
      ctx.place(el, m);

      if (!visible) {
        m.classList.add('vc-bm-element-is-hidden');
        ctx.mark(el, 'vc-bm-outline-is-hidden');
      }
    });

    const selects = qsa('select, [role="listbox"]').length;
    if (selects) ctx.count(`${selects} select`);
    ctx.count(fields.length ? `${fields.length} éléments de formulaires` : 'aucun formulaire');
    ctx.count('Ctrl+Alt+H : masquer/afficher les champs cachés');
  },
});

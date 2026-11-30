/* 11.13 – Finalité des champs (autocomplete) */
VCBM.define('autocomplete', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();

    qsa(
      'input, textarea, select, datalist, [role="textbox"], [role="listbox"], [role="checkbox"], [role="radio"], [role="switch"]'
    ).forEach((el) => {
      ctx.outline(el);
      const v = el.getAttribute('autocomplete');
      if (v && v !== 'on' && v !== 'off') {
        const m = ctx.msg();
        m.appendChild(ctx.code(`&lt;${tag(el)} <b>autocomplete</b>="${esc(v)}"/&gt;`));
        ctx.place(el, m);
      }
    });

    // La liste des valeurs possibles est affichée dans le panneau latéral, sous le switch.
    const n = qsa('[autocomplete]').length;
    ctx.count(n ? `${n} autocomplete` : 'aucun autocomplete');
  },
});

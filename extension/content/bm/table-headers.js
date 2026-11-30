/*
 * 05.6 – En-têtes de ligne et de colonne (critère 5.6).
 * th, role="columnheader" / "rowheader" : l'encart affiche seulement la balise utilisée.
 * Type d'en-tête indiqué par scope ou le rôle, sinon déduit de la position (thead,
 * première ligne, première cellule de la ligne) : colonne en vert, ligne en bleu.
 */
VCBM.define('table-headers', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();
    let cols = 0;
    let rows = 0;
    let others = 0;
    qsa('th, [role="columnheader"], [role="rowheader"]').forEach((h) => {
      const role = h.getAttribute('role');
      const scope = (h.getAttribute('scope') || '').toLowerCase();
      let type = null;
      if (role === 'columnheader') type = 'col';
      else if (role === 'rowheader') type = 'row';
      else if (scope === 'col' || scope === 'colgroup') type = 'col';
      else if (scope === 'row' || scope === 'rowgroup') type = 'row';
      else if (h.tagName === 'TH') {
        const tr = h.parentElement;
        if (h.closest('thead')) type = 'col';
        else if (tr?.tagName === 'TR' && h.cellIndex === 0 && [...tr.cells].some((c) => c.tagName === 'TD')) type = 'row';
        else if (tr?.tagName === 'TR' && tr.rowIndex === 0) type = 'col';
      }
      ctx.outline(h);
      const m = ctx.msg();
      let code = `&lt;${tag(h)}`;
      if (role) code += ` <b>role</b>="${esc(role)}"`;
      if (scope) code += ` <b>scope</b>="${esc(scope)}"`;
      if (h.id) code += ` <b>id</b>="${esc(h.id)}"`;
      code += '&gt;';
      if (type === 'col') cols++;
      else if (type === 'row') {
        rows++;
        m.classList.add('vc-bm-info');
      } else others++;
      m.appendChild(ctx.code(code));
      ctx.place(h, m);
    });
    if (!cols && !rows && !others) ctx.count('aucun en-tête de tableau');
    if (cols) ctx.count(`${cols} en-tête(s) de colonne (vert)`);
    if (rows) ctx.count(`${rows} en-tête(s) de ligne (bleu)`);
    if (others) ctx.count(`${others} autre(s) en-tête(s)`);
  },
});

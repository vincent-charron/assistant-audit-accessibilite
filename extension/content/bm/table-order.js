/*
 * 05.3 – Ordre d'accès aux cellules (critère 5.3, linéarisation).
 * Numérote les cellules de chaque tableau dans l'ordre où elles sont restituées
 * (ordre du code, ligne par ligne), en commençant par 1.
 */
VCBM.define('table-order', {
  run(ctx) {
    const { qsa } = VCBM.util;
    const TABLES = 'table, [role="table"], [role="grid"], [role="treegrid"]';
    ctx.properties();
    ctx.counter();
    let nTables = 0;
    let nCells = 0;
    qsa(TABLES).forEach((t) => {
      nTables++;
      ctx.soft(t);
      const rows =
        t.tagName === 'TABLE' ? [...t.rows] : [...t.querySelectorAll('[role="row"]')].filter((r) => r.closest(TABLES) === t);
      let n = 0;
      for (const row of rows) {
        const cells =
          row.tagName === 'TR'
            ? [...row.cells]
            : [...row.querySelectorAll('[role="cell"], [role="gridcell"], [role="columnheader"], [role="rowheader"]')];
        for (const cell of cells) {
          n++;
          const b = ctx.msg();
          b.classList.add('vc-bm-badge-num');
          b.textContent = String(n);
          ctx.place(cell, b, { badge: 'inside' });
        }
      }
      nCells += n;
    });
    ctx.count(nTables ? `${nTables} tableau(x), ${nCells} cellules numérotées` : 'aucun tableau');
  },
});

/*
 * 05.1 – Résumés des tableaux (critère 5.1).
 * Résumé fourni par : <caption>, attribut summary de <table> (HTML antérieur à HTML 5),
 * ou passage de texte lié par aria-describedby. Tableau sans résumé : message
 * d'information (bleu).
 */
VCBM.define('table-summary', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, textOf, norm } = VCBM.util;
    ctx.properties();
    ctx.counter();
    let withSummary = 0;
    let without = 0;
    qsa('table, [role="table"], [role="grid"], [role="treegrid"]').forEach((t) => {
      const sources = [];
      const caption = t.tagName === 'TABLE' ? t.querySelector(':scope > caption') : null;
      if (caption) sources.push(['&lt;caption&gt;', norm(textOf(caption, { skipAriaHidden: true }))]);
      if (t.tagName === 'TABLE' && nonEmpty(t.getAttribute('summary'))) sources.push(['summary', t.getAttribute('summary').trim()]);
      if (t.hasAttribute('aria-describedby')) {
        const db = idrefTexts(t, 'aria-describedby');
        sources.push(['aria-describedby', db.length ? db.join(' ') : '⛔ passage de texte introuvable']);
      }
      ctx.outline(t);
      const m = ctx.msg();
      if (sources.length) {
        withSummary++;
        m.appendChild(
          ctx.code(
            `&lt;${tag(t)}&gt; Résumé :` +
              sources.map(([s, v]) => `<br>• <b>${s}</b> : « ${esc(v || '(vide)')} »`).join('')
          )
        );
        if (sources.some(([, v]) => !v || v.startsWith('⛔'))) m.classList.add('vc-bm-alert');
      } else {
        without++;
        m.classList.add('vc-bm-info');
        m.appendChild(
          ctx.code(
            `&lt;${tag(t)}&gt; Aucun résumé détecté`
          )
        );
      }
      ctx.place(t, m);
    });
    if (!withSummary && !without) ctx.count('aucun tableau');
    if (withSummary) ctx.count(`${withSummary} tableau(x) avec résumé`);
    if (without) ctx.count(`${without} tableau(x) sans résumé`);
  },
});

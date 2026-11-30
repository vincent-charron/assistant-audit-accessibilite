/*
 * 05.4 – Titres des tableaux (critère 5.4).
 * Titre fourni par : <caption>, attribut title, aria-label, ou aria-labelledby
 * référençant un passage de texte. Tableau sans titre : message d'information (bleu).
 */
VCBM.define('table-title', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, textOf, norm } = VCBM.util;
    ctx.properties();
    ctx.counter();
    let withTitle = 0;
    let without = 0;
    qsa('table, [role="table"], [role="grid"], [role="treegrid"]').forEach((t) => {
      const sources = [];
      const caption = t.tagName === 'TABLE' ? t.querySelector(':scope > caption') : null;
      if (caption) sources.push(['&lt;caption&gt;', norm(textOf(caption, { skipAriaHidden: true }))]);
      if (nonEmpty(t.getAttribute('title'))) sources.push(['title', t.getAttribute('title').trim()]);
      if (nonEmpty(t.getAttribute('aria-label'))) sources.push(['aria-label', t.getAttribute('aria-label').trim()]);
      if (t.hasAttribute('aria-labelledby')) {
        const lb = idrefTexts(t, 'aria-labelledby');
        sources.push(['aria-labelledby', lb.length ? lb.join(' ') : '⛔ passage de texte introuvable']);
      }
      ctx.outline(t);
      const m = ctx.msg();
      if (sources.length) {
        withTitle++;
        m.appendChild(
          ctx.code(
            `&lt;${tag(t)}&gt; Titre du tableau :` +
              sources.map(([s, v]) => `<br>• <b>${s}</b> : « ${esc(v || '(vide)')} »`).join('')
          )
        );
        if (sources.some(([, v]) => !v || v.startsWith('⛔'))) m.classList.add('vc-bm-alert');
      } else {
        without++;
        m.classList.add('vc-bm-info');
        m.appendChild(ctx.code(`&lt;${tag(t)}&gt; Aucun titre détecté`));
      }
      ctx.place(t, m);
    });
    if (!withTitle && !without) ctx.count('aucun tableau');
    if (withTitle) ctx.count(`${withTitle} tableau(x) avec titre`);
    if (without) ctx.count(`${without} tableau(x) sans titre`);
  },
});

/* 10.1 – Attributs et balises de présentation */
VCBM.define('presentation', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const TAGS = ['basefont', 'blink', 'center', 'font', 'marquee', 's', 'strike', 'tt', 'big'];
    const ATTRS = [
      'align', 'alink', 'background', 'bgcolor', 'border', 'cellpadding', 'cellspacing', 'char', 'charoff', 'clear',
      'compact', 'color', 'frameborder', 'height', 'hspace', 'link', 'marginheight', 'marginwidth', 'size', 'text',
      'valign', 'vlink', 'vspace', 'width',
    ];
    const MEDIA = ['img', 'svg', 'object', 'canvas', 'embed'];
    const tagLog = [];
    const attrLog = [];

    qsa(TAGS.join(',') + ',' + ATTRS.map((a) => `[${a}]`).join(','), document.body).forEach((el) => {
      const t = tag(el);
      if (el.getAttribute('role') === 'img') return;
      const isMedia = MEDIA.includes(t);
      // width/height sont légitimes sur les médias
      const attrs = ATTRS.filter((a) => el.hasAttribute(a) && !(isMedia && (a === 'width' || a === 'height')));
      const isTag = TAGS.includes(t);
      if (!attrs.length && !isTag) return;

      ctx.outline(el);
      if (isTag) tagLog.push({ Tag: t, Element: el.outerHTML.slice(0, 300) });
      attrs.forEach((a) => attrLog.push({ Attribute: a, Value: el.getAttribute(a), Element: el.outerHTML.slice(0, 300) }));

      const m = ctx.msg();
      m.appendChild(ctx.code(`&lt;${t}${attrs.map((a) => ` <b>${a}</b>="${esc(el.getAttribute(a))}"`).join('')}&gt;`));
      ctx.place(el, m);
    });

    if (tagLog.length) console.table(tagLog);
    if (attrLog.length) console.table(attrLog);
    ctx.count(tagLog.length ? `${tagLog.length} balises` : 'aucune balise');
    ctx.count(attrLog.length ? `${attrLog.length} attributs` : 'aucun attribut');
  },
});

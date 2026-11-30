/* 08 – Langue et sens de lecture (critères 8.3, 8.4, 8.7, 8.8, 8.10) */
VCBM.define('lang-dir', {
  run(ctx) {
    const { qsa, esc, tag } = VCBM.util;
    ctx.properties();
    ctx.counter();

    let lang = 0, dir = 0, xml = 0, htmlLang = 0, htmlDir = 0, htmlXml = 0;
    const list = [document.documentElement, ...qsa('[lang], [xml\\:lang], [dir]', document.body)].filter(
      (el, i) => i > 0 || el.hasAttribute('lang') || el.hasAttribute('xml:lang') || el.hasAttribute('dir')
    );

    list.forEach((el) => {
      const isHtml = el.tagName === 'HTML';
      ctx.outline(el);
      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const add = (h) => VCBM.util.appendHTML(code, h);
      const l = el.getAttribute('lang');
      const x = el.getAttribute('xml:lang');
      const d = el.getAttribute('dir');
      if (l) {
        add(` <b>lang</b>="${esc(l)}"`);
        isHtml ? htmlLang++ : lang++;
      }
      if (l && x && l !== x) add(' ⛔≠');
      if (x) {
        add(` <b>xml:lang</b>="${esc(x)}"`);
        isHtml ? htmlXml++ : xml++;
      }
      if (d) {
        add(` <b>dir</b>="${esc(d)}"`);
        isHtml ? htmlDir++ : dir++;
        if (d !== 'ltr') add('⚠️');
      }
      add('&gt;');
      m.appendChild(code);
      if (isHtml) ctx.place(document.documentElement, m);
      else ctx.place(el, m);
    });

    if (lang) ctx.count(`${lang} lang`);
    if (dir) ctx.count(`${dir} dir`);
    if (xml) ctx.count(`${xml} xml:lang`);
    if (!lang && !xml && !dir) ctx.count('aucun changement de langue ou de direction');
    ctx.count(htmlLang ? 'lang sur &lt;html&gt;' : '⛔ pas de lang sur &lt;html&gt;');
    if (htmlDir) ctx.count('dir sur &lt;html&gt;');
    if (htmlXml) ctx.count('xml:lang sur &lt;html&gt;');
  },
});

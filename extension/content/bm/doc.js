/* 13.3 – Documents bureautiques en téléchargement */
VCBM.define('doc', {
  run(ctx) {
    const { qsa, esc } = VCBM.util;
    ctx.properties();
    ctx.counter();
    const EXT = ['doc', 'docx', 'epub', 'odf', 'odp', 'odt', 'ods', 'pdf', 'ppt', 'pptx', 'rtf', 'tar', 'tar.gz', 'txt', 'xls', 'xlsx', 'zip'];
    const HOSTS = ['dropbox', 'sharepoint', 'nextcloud', 'docs.google.com'];
    let n = 0;
    qsa('a[href]').forEach((a) => {
      const href = a.href.toLowerCase().split(/[?#]/)[0];
      const full = a.href.toLowerCase();
      if (EXT.some((e) => href.endsWith('.' + e)) || HOSTS.some((h) => full.includes(h))) {
        n++;
        ctx.outline(a);
        const m = ctx.msg();
        m.appendChild(ctx.code(esc(a.getAttribute('href'))));
        ctx.place(a, m);
      }
    });
    ctx.count(n ? `${n} documents` : 'aucun document');
  },
});

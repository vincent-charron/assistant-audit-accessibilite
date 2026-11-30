/* 10.6 – Liens en environnement de texte */
VCBM.define('linkcolor', {
  run(ctx) {
    ctx.properties();
    VCBM.util.qsa('a[href], [role="link"]').forEach(ctx.outline);
  },
});

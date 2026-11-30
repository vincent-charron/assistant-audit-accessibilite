/* 0 – Forcer le focus (critère 10.7) : cadre superposé sur l'élément qui a le focus */
VCBM.define('focus', {
  exclusive: false,
  run(ctx) {
    ctx.addBody('vc-bm-focus');
    let current = null;
    const follow = (target) => {
      if (current) ctx.unmark(current);
      current = target && target.nodeType === 1 && target !== document.body && target !== document.documentElement ? target : null;
      if (current) ctx.mark(current, 'vc-bm-focus-elt');
    };
    const onIn = (e) => follow(e.composedPath ? e.composedPath()[0] : e.target);
    const onOut = (e) => {
      if (!e.relatedTarget) follow(null);
    };
    document.addEventListener('focusin', onIn, true);
    document.addEventListener('focusout', onOut, true);
    ctx.onStop(() => {
      document.removeEventListener('focusin', onIn, true);
      document.removeEventListener('focusout', onOut, true);
    });
    follow(document.activeElement);
  },
});

/* 04.8 – Médias non temporels (canvas) */
VCBM.define('ntemp-media', {
  run(ctx) {
    ctx.properties();
    ctx.counter();
    const list = VCBM.util.qsa('canvas');
    list.forEach((el) => {
      ctx.outline(el);
      const m = ctx.msg();
      m.appendChild(ctx.code('&lt;canvas&gt;'));
      ctx.place(el, m);
    });
    ctx.count(list.length ? `${list.length} &lt;canvas&gt;` : 'aucun canvas');
  },
});

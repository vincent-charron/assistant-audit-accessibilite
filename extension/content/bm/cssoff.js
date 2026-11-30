/* 0 – Désactiver CSS (critères 10.2, 10.3) */
VCBM.define('cssoff', {
  exclusive: false,
  persistent: true,
  run(ctx) {
    const KEY = 'data-css-storage';
    document.body.setAttribute('data-css-disabled', '');
    document.querySelectorAll('[style], link, style').forEach((el) => {
      if (el.tagName === 'STYLE') {
        el.setAttribute(KEY, el.textContent);
        el.textContent = '';
      } else if (el.tagName === 'LINK') {
        el.setAttribute(KEY, '');
        el.disabled = true;
      } else {
        el.setAttribute(KEY, el.style.cssText);
        el.style.cssText = '';
      }
    });
    // Réduit la taille des images pour garder une page lisible
    const reduce = document.createElement('style');
    reduce.id = 'reduce-image-style';
    reduce.textContent =
      '[role="img"], img, svg, area, object[type="image"], canvas, embed[type="image"] { max-width: 300px; height: auto; }';
    document.head.appendChild(reduce);

    ctx.onStop(() => {
      document.body.removeAttribute('data-css-disabled');
      document.querySelectorAll(`[${KEY}]`).forEach((el) => {
        const v = el.getAttribute(KEY);
        el.removeAttribute(KEY);
        if (el.tagName === 'STYLE') el.textContent = v;
        else if (el.tagName === 'LINK') el.disabled = false;
        else el.style.cssText = v;
      });
      reduce.remove();
    });
  },
});

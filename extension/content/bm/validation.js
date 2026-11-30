/*
 * 08.2 – Validation : renvoie le code source généré (doctype + DOM courant),
 * nettoyé des annotations de l'extension. L'envoi au validateur W3C est fait
 * par le panneau latéral (le clic utilisateur y autorise l'ouverture d'onglet).
 */
VCBM.define('validation', {
  oneShot: true,
  run() {
    const dt = document.doctype;
    const doctype = dt
      ? '<!DOCTYPE ' +
        dt.name +
        (dt.publicId ? ` PUBLIC "${dt.publicId}"` : '') +
        (!dt.publicId && dt.systemId ? ' SYSTEM' : '') +
        (dt.systemId ? ` "${dt.systemId}"` : '') +
        '>'
      : '';
    const clone = document.documentElement.cloneNode(true);
    clone
      .querySelectorAll('#vc-bm-layer, .vc-bm-class-message-group, #vc-bm-toast')
      .forEach((n) => n.remove());
    clone.querySelectorAll('[class*="vc-bm"]').forEach((el) => {
      [...el.classList].filter((c) => c.startsWith('vc-bm')).forEach((c) => el.classList.remove(c));
      if (!el.classList.length) el.removeAttribute('class');
    });
    window.__vcBmSource = doctype + clone.outerHTML;
  },
});

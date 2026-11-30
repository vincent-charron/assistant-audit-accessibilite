/*
 * 12.10 – Raccourcis clavier : simule l'appui sur chaque touche caractère.
 * Le test dure quelques secondes ; window.__vcBmKeyboardDone est une promesse
 * résolue à la fin, attendue par le panneau (spinner pendant le test).
 */
VCBM.define('keyboard', {
  oneShot: true,
  run() {
    let code = 32;
    const fire = (type, c) =>
      document.body.dispatchEvent(
        new KeyboardEvent(type, {
          key: String.fromCharCode(c),
          keyCode: c,
          which: c,
          charCode: c,
          bubbles: true,
          cancelable: true,
        })
      );
    window.__vcBmKeyboardDone = new Promise((resolve) => {
      (function next() {
        if (code > 8365) return resolve(true);
        fire('keydown', code);
        fire('keypress', code);
        fire('keyup', code);
        code++;
        if (code === 127) code = 161;
        if (code === 192) code = 8364;
        setTimeout(next, 20);
      })();
    });
  },
});

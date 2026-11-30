/*
 * 01 – Images (critères 1.1 à 1.8)
 * Options (cases du panneau, cochées par défaut) :
 *  - excludeImageLinks : ignore les images contenues dans un lien (liens-images) ;
 *    décochée, elles sont analysées et le lien est entouré.
 *  - excludeOffscreen  : pas d'encart pour les images non visibles. La visibilité est
 *    réévaluée en continu (ctx.strict) : une image qui apparaît (carrousel…) reçoit son
 *    encart, une image qui disparaît le perd. Images ajoutées au DOM : relance.
 *    Décochée, les images consécutives hors écran sont regroupées dans un message numéroté.
 */
VCBM.define('image', {
  run(ctx) {
    const { qsa, esc, tag, nonEmpty, idrefTexts, labelText, norm, isOffscreen, visibleAncestor } = VCBM.util;
    ctx.properties();
    const excludeLinks = ctx.opts.excludeImageLinks !== false;
    const excludeOff = ctx.opts.excludeOffscreen !== false;
    ctx.strict = excludeOff;
    let excludedLinks = 0;
    const entries = []; // { el, m } dans l'ordre du document
    ctx.counter();

    const SHOWN = ['alt', 'aria-label', 'aria-labelledby', 'aria-describedby', 'label', 'title', 'usemap', 'ismap', 'value'];
    const c = {}; // compteurs
    const inc = (k) => (c[k] = (c[k] || 0) + 1);

    // Conteneurs aria-hidden="true" contenant des images
    qsa('[aria-hidden="true"]').forEach((el) => {
      if (el.querySelector('img,svg,canvas,embed,object,[role="img"],input[type="image"],area,map')) {
        ctx.outline(el);
        const m = ctx.msg();
        m.appendChild(ctx.code(`&lt;${tag(el)} aria-hidden="true" &gt;`));
        ctx.place(el, m);
      }
    });

    const SEL = [
      'img',
      'input[type="image"]',
      ':not(img,svg,canvas,object,embed)[role="img"]',
      'map',
      '[usemap]',
      '[ismap]',
      'svg',
      'canvas',
      'object[type*="image/"]',
      'object[role="img"]',
      'embed[type*="image/"]',
      'embed[role="img"]',
    ].join(',');

    for (const el of qsa(SEL)) {
      const T = el.tagName;
      const isInputImg = T === 'INPUT' && el.getAttribute('type') === 'image';
      const link = el.closest('a[href], [role="link"]');
      if (link && excludeLinks) {
        excludedLinks++;
        continue;
      }
      if (link) ctx.mark(link, 'vc-bm-image-outline-link-with-image');
      ctx.outline(el);

      const m = ctx.msg();
      const code = ctx.code(`&lt;${tag(el)}`);
      const alert = () => m.classList.add('vc-bm-alert');
      const add = (html) => VCBM.util.appendHTML(code, html);

      const lbIds = el.getAttribute('aria-labelledby');
      const lb = idrefTexts(el, 'aria-labelledby');
      const db = idrefTexts(el, 'aria-describedby');
      const lab = isInputImg ? labelText(el) : '';
      const ariaLabel = el.getAttribute('aria-label');
      const alt = el.getAttribute('alt');
      const title = el.getAttribute('title');
      const value = el.getAttribute('value');
      const role = el.getAttribute('role');
      const hidden = el.getAttribute('aria-hidden') === 'true';
      const longdesc = el.getAttribute('longdesc');
      const usemap = el.hasAttribute('usemap');
      const ismap = el.hasAttribute('ismap');
      const presentation = role === 'presentation' || role === 'none';
      const named = !!(ariaLabel || lbIds);
      const roleHtml = (sym = '') => ` ${sym}<b>role</b>="${esc(role)}"`;

      for (const a of SHOWN) if (el.hasAttribute(a)) add(ctx.attr(el, a));

      // Nom accessible
      let name = '⛔';
      if (lb.length) name = lb.join(' ');
      else if (nonEmpty(ariaLabel)) name = ariaLabel.trim();
      else if (lab && isInputImg) name = lab;
      else if (nonEmpty(alt) && (T === 'IMG' || isInputImg)) name = alt.trim();
      else if (nonEmpty(title) && (T === 'IMG' || isInputImg || T === 'OBJECT' || T === 'EMBED')) name = title.trim();
      // Description accessible
      let desc = '';
      if (db.length) desc = db.join(' ');
      else if (nonEmpty(title) && !name.includes(title.trim()) && (T === 'IMG' || isInputImg)) desc = title.trim();

      const addLongdesc = () => {
        if (longdesc) add(` ⛔<a href="${esc(longdesc)}"><b>longdesc</b>="${esc(longdesc)}"</a>`);
      };
      const finish = (showName) => {
        add('&gt;');
        m.appendChild(code);
        if (showName) {
          m.appendChild(ctx.accName(name));
          if (desc) m.appendChild(ctx.accDesc(desc));
        }
        entries.push({ el, m });
      };

      if (T === 'IMG') {
        const anyName = alt !== null || title || ariaLabel || lbIds;
        if (!(anyName || presentation || hidden)) {
          inc('imgNoName');
          add(' ⛔aucune propriété de nommage ou masquage');
          alert();
        }
        if (ismap) inc('ismap');
        if (usemap) inc('usemap');
        const hasNaming = alt || title || ariaLabel || lbIds || ismap || usemap;
        if (role) {
          if (hidden) add(roleHtml());
          else if (presentation) {
            if (hasNaming) {
              alert();
              add(roleHtml('⛔'));
            } else add(roleHtml());
          } else if (role !== 'img') {
            alert();
            add(roleHtml('⛔'));
          }
        }
        if (hidden) {
          if (hasNaming) {
            alert();
            add(' ⛔<b>aria-hidden</b>="true"');
          } else add(' <b>aria-hidden</b>="true"');
        }
        addLongdesc();
        finish((alt || title || ariaLabel || lbIds) && !presentation && !hidden);
        inc('img');
      } else if (isInputImg) {
        inc('input');
        const anyName = alt || value || title || ariaLabel || lbIds || lab;
        if (!(anyName || presentation || hidden)) inc('inputNoName');
        if (!anyName) {
          add(' ⛔aucune propriété de nommage');
          alert();
        }
        if (role && role !== 'button') {
          alert();
          add(roleHtml('⛔'));
        }
        if (hidden) {
          alert();
          add(' ⛔<b>aria-hidden</b>="true"');
        }
        addLongdesc();
        finish(anyName && !presentation && !hidden);
      } else if (T === 'OBJECT' || T === 'EMBED') {
        const anyName = ariaLabel || lbIds || title;
        if (role === 'img') {
          add(roleHtml());
          if (anyName || hidden) {
            if (!anyName && hidden) add(' aria-hidden="true"');
            else if (anyName && hidden) {
              alert();
              add(' ⛔aria-hidden="true"');
            }
          } else {
            add(' ⛔pas de nommage');
            alert();
          }
        } else if (presentation) {
          if (anyName) {
            alert();
            add(roleHtml('⛔'));
            if (hidden) add(' ⛔aria-hidden="true"');
          } else {
            add(roleHtml());
            if (hidden) add(' aria-hidden="true"');
          }
        } else if (role) {
          if (hidden && !anyName) add(' aria-hidden="true"' + roleHtml());
          else {
            alert();
            add(roleHtml('⛔'));
          }
        } else if (anyName || hidden) {
          if (anyName && !hidden) {
            alert();
            add(' ⛔ pas de role="img"');
          } else if (anyName && hidden) {
            alert();
            add(' ⛔aria-hidden="true"');
          } else add(' aria-hidden="true"');
        } else {
          alert();
          add(' ⛔ pas de nommage ni masquage');
        }
        addLongdesc();
        finish(named && !hidden);
        inc(T === 'OBJECT' ? 'object' : 'embed');
        if (!(anyName || role || hidden)) inc(T === 'OBJECT' ? 'objectNoName' : 'embedNoName');
      } else if (T === 'CANVAS') {
        if (role || named || title || hidden) {
          if (!role && !named && hidden) add(' aria-hidden="true"');
          else if (role && role !== 'img' && !named && hidden) add(roleHtml('⛔') + ' aria-hidden="true"');
          else if (role && role !== 'img' && named && !hidden) {
            add(roleHtml('⛔'));
            alert();
          } else if (!role && named && !hidden) {
            add(' ⛔ pas de role img');
            alert();
          } else if (role === 'img' && !named && !hidden) {
            add(roleHtml() + ' ⛔ pas de nommage');
            alert();
          } else if (role === 'img' && named && !hidden) add(roleHtml());
          else if (role === 'img' && !named && hidden) add(roleHtml() + ' aria-hidden="true"');
          else if (named && role !== 'img' && hidden) {
            alert();
            add(roleHtml('⛔') + ' ⛔aria-hidden="true"');
          }
        } else {
          add(' ⛔aucune propriété de nommage ou masquage');
          alert();
        }
        addLongdesc();
        finish(named && !hidden);
        inc('canvas');
        if (!(named || presentation || hidden)) inc('canvasNoName');
      } else if (T === 'svg') {
        if (named && role !== 'img' && !hidden) {
          add(role ? roleHtml('⛔') : ' ⛔pas de role img');
          alert();
        } else if (!named && role !== 'img' && !hidden) {
          add(' ⛔aucune propriété de nommage ou masquage');
          alert();
        } else if (!named && role === 'img' && !hidden) {
          add(roleHtml() + ' ⛔pas de nommage');
          alert();
        } else if (named && role === 'img' && !hidden) {
          add(roleHtml());
        } else if (named && role !== 'img' && hidden) {
          add(roleHtml('⛔') + ' ⛔aria-hidden="true"');
        } else if (hidden) {
          if (role) add(roleHtml());
          add(' aria-hidden="true"');
        }
        const t = el.querySelector('title');
        if (t) add(`\n  <b>&lt;title&gt;</b>${esc(norm(t.textContent))}<b>&lt;/title&gt;</b>`);
        const d = el.querySelector('desc');
        if (d) add(`\n  <b>&lt;desc&gt;</b>${esc(norm(d.textContent))}<b>&lt;/desc&gt;</b>`);
        finish(named && role !== 'none' && !hidden);
        inc('svg');
        if (!(named || role || hidden)) inc('svgNoName');
      } else if (role === 'img') {
        // Élément générique avec role="img"
        add(roleHtml());
        if (named || hidden) {
          if (!named && hidden) add(' aria-hidden="true"');
          else if (named && hidden) {
            alert();
            add(' ⛔aria-hidden="true"');
          }
        } else {
          add(' ⛔pas de nommage');
          alert();
        }
        finish(named && !hidden);
      } else {
        // <map>, [usemap], [ismap] hors <img>
        finish(false);
      }
    }

    // Placement des messages : images visibles à côté de l'image, images hors écran
    // consécutives (même point d'accroche) regroupées dans un message numéroté.
    let run = null;
    let offscreen = 0;
    const direct = []; // encarts individuels (images d'une même liste regroupées)
    const flush = () => {
      if (!run) return;
      const n = run.items.length;
      const g = ctx.msg();
      g.classList.add('vc-bm-offscreen-group');
      const head = document.createElement('span');
      head.className = 'vc-bm-offscreen-title';
      head.textContent = `${n} image${n > 1 ? 's' : ''} détectée${n > 1 ? 's' : ''} hors écran :`;
      const ol = document.createElement('ol');
      ol.className = 'vc-bm-offscreen-list';
      for (const { m } of run.items) {
        const li = document.createElement('li');
        if (m.classList.contains('vc-bm-alert')) li.className = 'vc-bm-alert-item';
        li.append(...m.childNodes);
        ol.appendChild(li);
      }
      g.append(head, ol);
      ctx.place(run.anchor, g);
      run = null;
    };
    for (const e of entries) {
      if (excludeOff) {
        // Encart affiché seulement quand l'image est visible (évalué en continu)
        if (isOffscreen(e.el)) offscreen++;
        direct.push(e);
        continue;
      }
      if (!isOffscreen(e.el)) {
        flush();
        direct.push(e);
        continue;
      }
      offscreen++;
      const anchor = visibleAncestor(e.el);
      if (run && run.anchor !== anchor) flush();
      if (!run) run = { anchor, items: [] };
      run.items.push(e);
    }
    flush();
    ctx.placeList(direct, { one: 'image', many: 'images' });

    const lines = [
      ['img', '&lt;img /&gt;'],
      ['svg', '&lt;svg&gt;'],
      ['input', '&lt;input type="image"/&gt;'],
      ['object', '&lt;object type="image"&gt;'],
      ['embed', '&lt;embed type="image"&gt;'],
      ['canvas', '&lt;canvas/&gt;'],
      ['usemap', 'usemap'],
      ['ismap', 'ismap'],
      ['imgNoName', '&lt;img /&gt; sans nommage', '⛔'],
      ['svgNoName', '&lt;svg&gt; sans nommage', '⛔'],
      ['inputNoName', '&lt;input type="image"/&gt; sans nommage', '⛔'],
      ['objectNoName', '&lt;object type="image"&gt; sans nommage', '⛔'],
      ['embedNoName', '&lt;embed type="image"&gt; sans nommage', '⛔'],
      ['canvasNoName', '&lt;canvas&gt; sans nommage', '⛔'],
    ];
    let any = false;
    for (const [k, label, sym = ''] of lines) {
      if (c[k]) {
        ctx.count(`${sym}${c[k]} ${label}`);
        any = true;
      }
    }
    if (!any) ctx.count('aucune image');
    if (offscreen) ctx.count(excludeOff ? `${offscreen} non visible(s) à l'activation` : `${offscreen} hors écran`);
    if (excludedLinks) ctx.count(`${excludedLinks} lien(s)-image(s) non inclus`);

    // Images ajoutées par script après l'activation : nouvelle analyse
    const IMG = 'img, svg, canvas, picture, input[type="image"], [role="img"], object, embed';
    let timer = 0;
    const obs = new MutationObserver((records) => {
      const added = records.some((r) =>
        [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches(IMG) || n.querySelector(IMG)))
      );
      if (!added) return;
      clearTimeout(timer);
      timer = setTimeout(() => VCBM.restart('image', ctx.opts), 800);
    });
    obs.observe(document.body, { childList: true, subtree: true });
    ctx.onStop(() => {
      obs.disconnect();
      clearTimeout(timer);
    });
  },
});

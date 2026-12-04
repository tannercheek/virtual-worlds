/* Virtual Worlds world kit (optional)
 * ---------------------------------------------------------------
 * Put one line in a world's <head>, before its other scripts:
 *
 *   folder world (worlds/<name>/index.html):  <script src="../../shared/world-kit.js"></script>
 *   single file  (worlds/<name>.html):        <script src="../shared/world-kit.js"></script>
 *
 * What it does:
 * 1. Makes Save / Export buttons download files when the world is opened from
 *    this site. Worlds built as Claude artifacts save files through
 *    window.claude.use('downloads'), which only exists inside Claude. Off Claude,
 *    this provides the same call and turns it into a normal browser download.
 *    Inside Claude it does nothing.
 * 2. Adds a small "Worlds" link in the top-left corner that goes back to the map.
 *    It fades out when the mouse is still and hides when the world hides its
 *    panels (the H key). To leave it out, add data-back="off" to the script tag.
 * --------------------------------------------------------------- */
(function () {
  'use strict';
  var me = document.currentScript;

  /* 1. downloads */
  var w = window;
  if (!(w.claude && typeof w.claude.use === 'function')) {
    w.claude = w.claude || {};
    w.claude.use = function (name) {
      if (name === 'downloads') {
        return Promise.resolve({
          save: function (opts) {
            opts = opts || {};
            var data = opts.data;
            var blob = data instanceof Blob ? data : new Blob([data], { type: opts.mimeType || 'application/octet-stream' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = opts.filename || 'download';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
            return Promise.resolve();
          }
        });
      }
      var err = new Error(name + ' is only available inside Claude');
      err.code = 'unavailable';
      return Promise.reject(err);
    };
  }

  /* 2. back to the map */
  if (!me || me.getAttribute('data-back') === 'off') return;
  var siteRoot = new URL('../', me.src);                       // shared/ sits in the site root
  var home = new URL(location.protocol === 'file:' ? 'index.html' : './', siteRoot);
  var rel = decodeURIComponent(location.pathname).slice(decodeURIComponent(siteRoot.pathname).length);
  var id = (rel.split('/')[1] || '').replace(/\.html?$/i, '');  // worlds/<id>/... or worlds/<id>.html
  if (id) home.hash = encodeURIComponent(id);

  function addLink() {
    var css = document.createElement('style');
    css.textContent =
      '.vw-back{position:fixed;left:10px;top:10px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;' +
      'font:500 13px/1 system-ui,sans-serif;color:#d8d3c8;background:rgba(0,0,0,.6);border:1px solid rgba(216,211,200,.18);' +
      'border-radius:4px;padding:7px 10px;text-decoration:none;transition:opacity .3s}' +
      '.vw-back:hover{background:rgba(0,0,0,.8)}' +
      '.vw-back:focus-visible{outline:2px solid #d8d3c8;outline-offset:2px;opacity:1!important}' +
      '.vw-back.idle{opacity:0;pointer-events:none}' +
      '.hide-ui .vw-back{display:none}' +
      '@media (prefers-reduced-motion:reduce){.vw-back{transition:none}}';
    document.head.appendChild(css);
    var a = document.createElement('a');
    a.className = 'vw-back';
    a.href = home.href;
    a.innerHTML = '<svg viewBox="0 0 12 11" width="12" height="11" aria-hidden="true" shape-rendering="crispEdges"><path d="M12 4H6V0H5V1H4V2H3V3H2V4H1V5H0V6H1V7H2V8H3V9H4V10H5V11H6V7H12Z" fill="currentColor"/></svg>Worlds';
    a.setAttribute('aria-label', 'Back to the world map');
    document.body.appendChild(a);
    var timer;
    function wake() { a.classList.remove('idle'); clearTimeout(timer); timer = setTimeout(function () { a.classList.add('idle'); }, 2500); }
    addEventListener('pointermove', wake, { passive: true });
    addEventListener('keydown', function (e) { if (e.key === 'Tab') wake(); });
    wake();
  }
  if (document.body) addLink(); else document.addEventListener('DOMContentLoaded', addLink);
})();

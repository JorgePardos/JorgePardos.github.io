(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- animar solo lo que se ve ---------- */
  var curve = document.getElementById('curve'), ball = document.getElementById('ball'), rolled = false, len = curve.getTotalLength();
  function atX(x) { var lo = 0, hi = len, m; for (var i = 0; i < 30; i++) { m = (lo + hi) / 2; if (curve.getPointAtLength(m).x < x) lo = m; else hi = m; } return m; }
  function place(el, l) { var p = curve.getPointAtLength(l); el.style.left = p.x / 10 + '%'; el.style.top = p.y / 4.2 + '%'; }
  document.querySelectorAll('.pt').forEach(function (p) { place(p, atX(+p.dataset.x)); });
  var from = atX(70), to = atX(830); place(ball, reduce ? to : from);
  function roll() {
    if (rolled || reduce) return; rolled = true; var start = null;
    requestAnimationFrame(function step(now) {
      if (start === null) start = now; var k = Math.min(1, (now - start) / 3200);
      place(ball, from + (to - from) * (k * k * (3 - 2 * k))); if (k < 1) requestAnimationFrame(step);
    });
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('in', e.isIntersecting); if (e.isIntersecting && e.target.id === 'profile') roll(); });
  }, { threshold: .2 });
  document.querySelectorAll('[data-anim]').forEach(function (el) { io.observe(el); });

  /* ---------- tabla periódica ---------- */
  var table = document.querySelector('.ptable'), legs = [].slice.call(document.querySelectorAll('.legend:not(.wfilter) .leg'));
  legs.forEach(function (b) {
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-pressed') !== 'true';
      legs.forEach(function (o) { o.setAttribute('aria-pressed', on && o === b); });
      table.classList.toggle('filter', on);
      table.querySelectorAll('.el').forEach(function (e) { e.classList.toggle('on', on && e.dataset.c === b.dataset.c); });
    });
  });


  /* ---------- filtros de Work ---------- */
  var bento = document.querySelector('.bento'), wfs = [].slice.call(document.querySelectorAll('.wfilter .leg'));
  wfs.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.dataset.f;
      wfs.forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
      if (f === 'all') { bento.classList.remove('filter'); return; }
      bento.classList.add('filter');
      bento.querySelectorAll('.card').forEach(function (c) {
        c.classList.toggle('on', (c.dataset.tags || '').split(' ').indexOf(f) > -1);
      });
      bento.querySelectorAll('.group-h').forEach(function (h) {
        var nxt = h.nextElementSibling, any = false;
        while (nxt && !nxt.classList.contains('group-h')) { if (nxt.classList.contains('on')) any = true; nxt = nxt.nextElementSibling; }
        h.classList.toggle('on', any);
      });
    });
  });

  /* ---------- casilla ampliada ---------- */
  var big = document.getElementById('big-el'), nm = document.getElementById('pt-name'), lv = document.getElementById('pt-lv');
  function show(e) {
    big.className = e.className.replace(' on', '') + ' big-el'; big.children[0].textContent = e.children[0].textContent; big.children[1].textContent = e.children[1].textContent;
    nm.textContent = e.children[2].textContent.replace('- ', ''); lv.textContent = e.dataset.l;
  }
  table.querySelectorAll('.el').forEach(function (e) { e.addEventListener('pointerenter', function () { show(e); }); e.addEventListener('click', function () { show(e); }); });
  show(table.querySelector('.el'));

  /* ---------- enlaces directos: #topic-ml filtra, #whichsite abre la ficha ---------- */
  function fromHash() {
    var k = location.hash.slice(1); if (!k) return;
    if (k.indexOf('topic-') === 0) { var b = wfs.filter(function (o) { return 'topic-' + o.dataset.f === k; })[0]; if (b) { b.click(); document.getElementById('work').scrollIntoView(); } return; }
    var d = document.getElementById('dlg-' + k); if (d && d.showModal && !d.open) d.showModal();
  }
  window.addEventListener('hashchange', fromHash); fromHash();

  /* ---------- diálogos ---------- */
  document.querySelectorAll('[data-dlg]').forEach(function (b) {
    b.addEventListener('click', function () { var d = document.getElementById(b.dataset.dlg); if (d && d.showModal) d.showModal(); });
  });
  document.querySelectorAll('dialog.dlg').forEach(function (d) {
    d.querySelector('.dlg-close').addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
  });
})();

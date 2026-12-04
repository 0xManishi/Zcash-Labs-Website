// v3: reveal on scroll + copy email (copy only, no mail app)
(function () {
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  document.querySelectorAll('.rv').forEach(function (el) { io ? io.observe(el) : el.classList.add('is-in'); });

  var toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast);
  var t;
  function show(msg) { toast.textContent = msg; toast.classList.add('is-on'); clearTimeout(t); t = setTimeout(function () { toast.classList.remove('is-on'); }, 1600); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-copy]'); if (!a) return;
    e.preventDefault();
    var v = a.getAttribute('data-copy');
    var done = function () { show('Copied ' + v); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, function () { fallback(v); done(); });
    else { fallback(v); done(); }
  });
  function fallback(v) { var i = document.createElement('textarea'); i.value = v; i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (_) {} i.remove(); }
})();

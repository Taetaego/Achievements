/* 어느 언어로 보여 줄지 고른다. 고른 적이 있으면 그 언어, 없으면 폰이나 브라우저의 언어 설정, 여섯 언어에 없으면 영어.
   위치는 묻지도 보내지도 않는다. 머리글에서 가장 먼저 돌아야 다른 언어가 번쩍 보이지 않는다. */
(function () {
  'use strict';
  var H = document.documentElement, here = H.getAttribute('data-lang'), up = H.getAttribute('data-up'), KEY = 'life-achievements-lang', CAN = ['ko', 'en', 'es', 'pt', 'pl', 'ja'], want = '', keep = true;
  try { want = localStorage.getItem(KEY) || ''; } catch (e) { keep = false; }
  if (CAN.indexOf(want) < 0) {
    var mine = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map(function (l) { return String(l).toLowerCase().split('-')[0]; }).filter(function (l) { return CAN.indexOf(l) >= 0; });
    want = mine[0] || 'en';
  }
  /* 옮기는 때는 둘뿐이다: 언어를 정하지 않은 첫 주소로 왔을 때, 친구의 결과 링크로 왔을 때. 언어가 적힌 주소를 그냥 열면 그 언어로 둔다 */
  if (want !== here && (H.hasAttribute('data-auto') || /^#r=/.test(location.hash))) {
    H.style.visibility = 'hidden'; setTimeout(function () { H.style.visibility = ''; }, 3000);
    location.replace((up || './') + (want === 'ko' ? '' : want + '/') + location.search + location.hash); return;
  }
  document.addEventListener('click', function (e) {
    var box = document.getElementById('lang'), a = e.target.closest ? e.target.closest('#lang a') : null; if (!box) return;
    if (!a) { if (box.open && !box.contains(e.target)) box.open = false; return; }
    box.open = false;   // 뒤로 돌아왔을 때 목록이 열린 채 보이지 않게
    try { localStorage.setItem(KEY, a.getAttribute('data-to')); } catch (x) { keep = false; }
    /* 보던 친구 결과를 들고 간다. 고른 언어를 적어 둘 수 없는 브라우저에서는 들고 가면 위에서 되돌려 보내니 뗀다 */
    if (keep && /^#r=/.test(location.hash)) a.hash = location.hash;
  });
  document.addEventListener('keydown', function (e) { var box = document.getElementById('lang'); if (e.key === 'Escape' && box && box.open) { box.open = false; box.querySelector('summary').focus(); } });
})();

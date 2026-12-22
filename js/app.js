/* 인생 업적 도감: 지구본, 세기, 도감, 14일. 답은 이 기기(localStorage)에만 남는다. */
(function () {
  'use strict';
  var D = window.DATA, INL = window.INLINE || {}, SAVE = 'life-achievements-1';
  var $ = function (id) { return document.getElementById(id); }, all = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  var pic = function (n) { return INL[n] || 'img/' + n; }, media = function (q) { return window.matchMedia(q).matches; };
  var calm = media('(prefers-reduced-motion: reduce)'), small = media('(max-width: 760px)');
  var byId = {}; D.items.forEach(function (i) { byId[i.id] = i; });
  var TIER = { 4: '전설', 3: '영웅', 2: '희귀', 1: '일반' };
  var RANK = [
    [0, '이제 막 신발 끈을 묶은 사람'],
    [4, '주말이면 사라지는 사람'],
    [8, '짐 싸는 데 10분이면 되는 사람'],
    [13, '지도에 없는 길을 아는 사람'],
    [17, '태태고와 길에서 마주칠 사람']
  ];
  var num = function (n) { return n.toLocaleString('ko-KR'); };

  /* ---------- 배지 ---------- */
  function drawBadge(svg, it) {
    var t = it.r, z = t === 3 ? 44 : 46, x = t === 3 ? 26 : 25, y = t === 3 ? 24 : 25;
    svg.setAttribute('class', svg.getAttribute('class').replace(/ ?\bb[1-4]\b/g, '') + ' b' + t);
    svg.innerHTML = '<use class="rim" href="#s' + t + '"/><use class="enamel" href="#s' + t + 'i"/><use class="mark" href="#i-' + it.i + '" x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '"/>';
  }
  function setTier(el, it) { el.textContent = TIER[it.r]; el.className = el.className.replace(/ ?\btier-\d\b/g, '') + ' tier-' + it.r; }
  function where(it) { return [it.p, it.c].filter(Boolean).join(', '); }

  /* ---------- 저장 ---------- */
  var S = { have: {}, no: {} }, undo = null;
  try { var raw = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (raw) ['have', 'no'].forEach(function (k) { Object.keys(raw[k] || {}).forEach(function (id) { if (byId[id]) S[k][id] = 1; }); }); } catch (e) { /* 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다 */ }
  /* '다시 세기'를 누른 뒤 새로 답하기 전까지는 옛 답(undo.S)을 저장해 둔다. 잘못 눌러도 새로고침하면 돌아온다 */
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(undo ? undo.S : S)); } catch (e) { /* 위와 같다 */ } }
  function put(s, id, v) { delete s.have[id]; delete s.no[id]; if (v === 1) s.have[id] = 1; else if (v === 0) s.no[id] = 1; }
  /* 다시 세는 중에 배지를 켰다 끄면 옛 답(undo.S)은 누르기 전 값(undo.was)으로 되돌린다 */
  function answer(id, v) { put(S, id, v); if (undo) put(undo.S, id, v === 1 ? 1 : undo.was[id]); save(); marks(); }
  function known(id) { return S.have[id] || S.no[id]; }

  /* ---------- 문항 ---------- */
  var sortQ = function (a, b) { return a.r - b.r || (a.id < b.id ? -1 : 1); };
  var quick = D.items.filter(function (i) { return i.k; }).sort(sortQ), full = quick.concat(D.items.filter(function (i) { return !i.k; }).sort(sortQ));
  var list = quick, at = 0, friend = null;
  function bits(from) { var b = 0; full.slice(from, from + 20).forEach(function (q, k) { if (S.have[q.id]) b += Math.pow(2, k); }); return b.toString(36); }
  function allDone() { return full.every(function (q) { return known(q.id); }); }
  function code() { if (list === quick || !allDone()) return '1-' + bits(0); return '2-' + [0, 20, 40, 60, 80].map(function (k) { return ('000' + bits(k)).slice(-4); }).join(''); }
  function meet(hash) {
    var m = /^#r=(?:1-([0-9a-z]{1,4})|2-([0-9a-z]{20}))$/.exec(hash || ''); if (!m) return false;
    var part = m[1] ? [m[1]] : m[2].match(/.{4}/g), f = { set: {}, n: 0, q: 0, all: part.length > 1 }, ok = true;
    part.forEach(function (t, j) { var b = parseInt(t, 36); if (!(b < Math.pow(2, 20))) { ok = false; return; } full.slice(j * 20, j * 20 + 20).forEach(function (q, k) { if (Math.floor(b / Math.pow(2, k)) % 2) { f.set[q.id] = 1; f.n++; if (!j) f.q++; } }); });
    if (!ok) return false; friend = f; try { sessionStorage.setItem(SAVE, hash); } catch (e) { /* 못 적으면 새로고침할 때만 사라진다 */ }
    var line = '친구는 ' + (f.all ? 100 : 20) + '개 중 ' + f.n + '개를 해 봤습니다.';
    $('heroSub').textContent = line + ' 당신은 몇 개인가요? 여행 유튜버 태태고가 직접 해 본 일로 세어 봅니다.'; $('friend').hidden = false; $('friend').textContent = line; return true;
  }
  if (!meet(location.hash)) { try { meet(sessionStorage.getItem(SAVE)); } catch (e) { /* 위와 같다 */ } }
  window.addEventListener('hashchange', function () { if (meet(location.hash) && !$('done').hidden) finish(false); });
  function cells() {
    var box = $('cells'); box.className = 'cells' + (list.length > 20 ? ' many' : '');
    if (box.childElementCount !== list.length) { box.textContent = ''; list.forEach(function () { box.appendChild(document.createElement('i')); }); }
    list.forEach(function (q, k) { box.children[k].className = k === at ? 'at' : S.have[q.id] ? 'c' + q.r : S.no[q.id] ? 'c0' : ''; });
  }
  function ask(moved) {
    var q = list[at]; $('ask').hidden = false; $('done').hidden = true;
    $('askNow').textContent = at + 1; $('askAll').textContent = '/ ' + list.length; $('askBack').disabled = at === 0 && !undo; $('askBackText').textContent = undo ? '다시 세기 취소' : '하나 뒤로'; $('peek').classList.toggle('off', list === quick);
    drawBadge($('askBadge'), q); $('askText').textContent = q.q; cells();
    if (moved) { var m = $('askMid'); m.classList.remove('fresh'); void m.offsetWidth; m.classList.add('fresh'); }
  }
  function tell(head, text) { var p = $('askLast'); p.textContent = ''; if (head) { var b = document.createElement('b'); b.textContent = head; p.appendChild(b); } var s = document.createElement('span'); s.textContent = text; p.appendChild(s); }
  /* 질문과 결과가 바뀌는 순간 같은 자리를 두 번 누르면 엉뚱한 단추가 눌린다. 바뀐 뒤 0.45초 동안은 누름을 받지 않는다 */
  var swapAt = -1e4; function swap() { swapAt = performance.now(); }
  $('quiz').addEventListener('click', function (e) { if (performance.now() - swapAt < 450) { e.preventDefault(); e.stopPropagation(); } }, true);
  function reply(v) {
    var q = list[at]; if (!q) return; undo = null; answer(q.id, v); at++;
    if (at < list.length) { tell('방금 답한 것: 태태고의 ‘' + q.t + '’', q.f + '.'); ask(true); return; }
    swap(); finish(true); $('doneTip').textContent = '태태고의 ‘' + q.t + '’. ' + q.f + '.';
  }
  $('yes').addEventListener('click', function () { reply(1); }); $('no').addEventListener('click', function () { reply(0); });
  $('askBack').addEventListener('click', function () {
    if (undo) { S = undo.S; list = undo.list; undo = null; save(); marks(); swap(); finish(true); return; }
    if (!at) return; at--; answer(list[at].id, null); tell('', '다시 골라 주세요.'); ask(true);
  });
  $('peek').addEventListener('click', function () { swap(); finish(true); });

  /* ---------- 결과 ---------- */
  function score() { return list.filter(function (q) { return S.have[q.id]; }).length; }
  function asked() { return list === quick ? list.length : list.filter(function (q) { return known(q.id); }).length; }   // 100개를 세다 멈추면 물어본 만큼만 친다
  /* 뒤 80개가 더 어려우니, 더 센 사람의 칭호가 처음 20개 때보다 내려가지 않게 한다 */
  function rankOf(n) { var s = Math.max(quick.filter(function (q) { return S.have[q.id]; }).length, Math.round(n / Math.max(20, asked()) * 20)), r = RANK[0]; RANK.forEach(function (x) { if (s >= x[0]) r = x; }); return r[1]; }
  function lines() {
    if (friend) {
      var whole = friend.all && allDone(), both = 0, me = 0; (whole ? full : quick).forEach(function (q) { if (S.have[q.id]) { if (friend.set[q.id]) both++; else me++; } });
      return [(whole || (!friend.all && list === quick) ? '' : '처음 20개에서는 ') + '둘 다 해 본 것 ' + both + '개, 친구만 해 본 것 ' + ((whole ? friend.n : friend.q) - both) + '개, 나만 해 본 것 ' + me + '개입니다.'];
    }
    var mine = list.filter(function (q) { return S.have[q.id]; }).sort(function (a, b) { return b.r - a.r; }), next = list.filter(function (q) { return !S.have[q.id] && !q.n && q.g !== '위기' && /봤다$/.test(q.q); })[0], out = [];
    if (mine.length) out.push('해 본 것 중 가장 드문 것: ' + mine[0].q);
    if (next) out.push('다음에 해 볼 만한 것: ' + next.q.replace(/봤다$/, '보기'));
    return out;
  }
  function finish(focus) {
    if (allDone()) list = full; at = list.length; $('ask').hidden = true; $('done').hidden = false; var n = score();
    $('doneAll').textContent = asked() + '개 중'; $('doneHave').textContent = n; $('doneRank').textContent = rankOf(n);
    var box = $('doneLine'); box.textContent = ''; lines().forEach(function (t) { var s = document.createElement('span'); s.textContent = t; box.appendChild(s); });
    $('more').hidden = allDone(); $('more').textContent = full.slice(20).some(function (q) { return known(q.id); }) ? '이어서 세기' : '나머지 80개도 세기'; $('doneTip').textContent = ''; card(); if (focus) $('doneRank').focus({ preventScroll: true });
  }
  $('more').addEventListener('click', function () { list = full; at = 0; while (at < list.length && known(list[at].id)) at++; tell('', '언제든 위의 결과 보기를 누르면 거기까지 센 결과가 나옵니다.'); swap(); if (at >= list.length) finish(true); else { ask(true); $('yes').focus({ preventScroll: true }); } });
  $('again').addEventListener('click', function () { undo = { S: S, list: list, was: {} }; full.forEach(function (q) { undo.was[q.id] = S.have[q.id] ? 1 : S.no[q.id] ? 0 : null; }); S = { have: {}, no: {} }; save(); marks(); list = quick; at = 0; tell('', '누르면 태태고가 어디서 해 봤는지 나옵니다.'); swap(); ask(true); $('yes').focus({ preventScroll: true }); });

  /* ---------- 결과 그림 ---------- */
  var blob = null, blobUrl = '', turn = 0, cloud = null;
  function path(id) { var p = document.querySelector('#' + id + ' path'); return new Path2D(p.getAttribute('d')); }
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function card() {
    blob = null; var my = ++turn, c = document.createElement('canvas'), x = c.getContext('2d'), n = score(), sum = asked(), seen = list === quick ? list : list.filter(function (q) { return known(q.id); }); c.width = 1080; c.height = 1350;
    var ready = [cloud ? null : new Promise(function (ok) { var im = new Image(); im.onload = function () { cloud = im; ok(); }; im.onerror = ok; im.src = pic('cloud.webp'); })];
    if (document.fonts) ready.push(document.fonts.load('400 60px "Ohsquare Site"', '업적'), document.fonts.load('700 30px "Pretendard Site"', '업적'));
    Promise.all(ready).catch(function () {}).then(function () {
      if (my !== turn) return; var L = 80, face = '"Ohsquare Site", "Pretendard Site", sans-serif';
      x.fillStyle = css('--night'); x.fillRect(0, 0, 1080, 1350); x.textBaseline = 'alphabetic';
      var put = function (t, size, color, left, base) { x.fillStyle = css(color); x.font = '400 ' + size + 'px ' + face; x.fillText(t, left, base); return left + x.measureText(t).width; };
      put('인생 업적 도감', 46, '--snow-2', L, 112);
      var e = put(sum + '개 중', 46, '--snow', L, 290); e = put(String(n), 190, '--sun', e + 18, 272); put('개 해 봤다', 46, '--snow', e + 18, 290);
      put(rankOf(n), 54, '--snow', L, 388);
      /* 물어본 배지만, 자리(920×700)에 들어가는 가장 큰 크기로 놓는다 */
      var cols = 5, rows = 1, size = 0, top = 438; for (var tryCols = 5; tryCols <= 12; tryCols++) { var tryRows = Math.ceil(seen.length / tryCols), z0 = Math.floor(Math.min(920 / tryCols * .87, 700 / tryRows - 2)); if (z0 > size) { size = z0; cols = tryCols; rows = tryRows; } }
      var gx = (920 - cols * size) / (cols - 1), gy = Math.min(14, (700 - rows * size) / Math.max(1, rows - 1));
      seen.forEach(function (q, k) {
        var s = size / 96, t = q.r, z = (t === 3 ? 44 : 46) / 96, ox = t === 3 ? 26 : 25, oy = t === 3 ? 24 : 25; x.save();
        x.translate(L + (k % cols) * (size + gx), top + Math.floor(k / cols) * (size + gy)); x.scale(s, s); x.globalAlpha = S.have[q.id] ? 1 : .15;
        x.fillStyle = css('--t' + t + '-rim'); x.fill(path('s' + t)); x.fillStyle = css('--t' + t + '-in'); x.fill(path('s' + t + 'i'));
        x.translate(ox, oy); x.scale(z, z); x.fillStyle = css('--t' + t + '-mark'); x.fill(path('i-' + q.i)); x.restore();
      });
      if (cloud) x.drawImage(cloud, 300, 0, 1100, 460, 0, 1116, 1080, 234);
      x.fillStyle = css('--ink'); x.font = '700 34px "Pretendard Site", sans-serif'; x.textAlign = 'center'; x.fillText(D.url.replace(/^https:\/\/|\/$/g, ''), 540, 1316);
      c.toBlob(function (b) { if (!b || my !== turn) return; blob = b; if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = URL.createObjectURL(b); all('.card-pic').forEach(function (im) { im.src = blobUrl; im.alt = sum + '개 중 ' + n + '개를 해 본 결과 그림. ' + rankOf(n); }); }, 'image/png');
    });
  }
  var inApp = /KAKAOTALK|Instagram|Barcelona|FBAN|FBAV|Line\/|NAVER|DaumApps|\bBAND\/|Twitter|; wv\)/i.test(navigator.userAgent);
  function canSend() { try { return !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(['a'])], 'a.png', { type: 'image/png' })] }); } catch (e) { return false; } }
  var sends = canSend() && media('(pointer: coarse)') && !inApp; if (sends) $('share').textContent = '결과 그림 보내기';
  var sending = false;
  $('share').addEventListener('click', function () {
    if (!blob) { $('doneTip').textContent = '그림을 그리는 중입니다. 잠시 뒤 다시 눌러 주세요.'; return; }
    if (sends) { if (sending) return; sending = true; navigator.share({ files: [new File([blob], '인생 업적 도감.png', { type: 'image/png' })] }).catch(function (e) { if (e.name !== 'AbortError') showCard(); }).then(function () { sending = false; }); return; }
    if (inApp) { showCard(); return; }
    var a = document.createElement('a'); a.href = blobUrl; a.download = '인생 업적 도감.png'; document.body.appendChild(a); a.click(); a.remove(); $('doneTip').textContent = '그림을 내려받았습니다.';
  });
  function showCard() { var f = document.createElement('div'), im = document.createElement('img'), p = document.createElement('p'); f.className = 'card-sheet'; im.className = 'card-pic'; im.src = blobUrl; im.alt = '결과 그림'; p.textContent = '그림을 길게 누르면 저장할 수 있습니다.'; f.appendChild(im); f.appendChild(p); openSheet(f, null, '결과 그림'); }
  $('copy').addEventListener('click', function () {
    var url = D.url + '#r=' + code(), ok = function () { $('doneTip').textContent = '링크를 복사했습니다. ' + (list === quick || allDone() ? '받은 사람은 당신의 개수를 보고 시작합니다.' : '아직 다 세지 않아 처음 20개의 결과만 담았습니다.'); };
    var old = function () { var t = document.createElement('textarea'); t.value = url; t.className = 'away'; document.body.appendChild(t); t.select(); var did = false; try { did = document.execCommand('copy'); } catch (e) { did = false; } t.remove(); if (did) ok(); else $('doneTip').textContent = url; $('copy').focus({ preventScroll: true }); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(ok, old); else old();
  });

  /* ---------- 도감 ---------- */
  var tier = 0, onlyMine = false, now = null, sheet = $('sheet'), sheetBack = null;
  function marks() {
    var c = {}; D.items.forEach(function (i) { if (S.have[i.id]) c[i.g] = (c[i.g] || 0) + 1; var p = $('pin-' + i.id); p.classList.toggle('have', !!S.have[i.id]); p.classList.toggle('faint', !!(tier && i.r !== tier) || (onlyMine && !S.have[i.id])); p.setAttribute('aria-label', i.t + ', ' + TIER[i.r] + (S.have[i.id] ? ', 나도 ' + i.q : '')); });
    all('[data-have]').forEach(function (b) { b.textContent = c[b.dataset.have] || 0; }); if (now) $('scDone').setAttribute('aria-pressed', String(!!S.have[now.id]));
  }
  function stopVideo() { var f = $('screen').querySelector('iframe'); if (f) f.remove(); $('roll').hidden = false; }
  function pick(id) {
    var it = byId[id]; if (!it) return; stopVideo(); if (now) { $('pin-' + now.id).classList.remove('on'); $('pin-' + now.id).removeAttribute('aria-current'); } now = it; $('pin-' + id).classList.add('on'); $('pin-' + id).setAttribute('aria-current', 'true');
    drawBadge($('scBadge'), it); setTier($('scTier'), it); $('scName').textContent = it.t; $('scFact').textContent = it.f + '.'; $('scPlace').textContent = where(it); $('scPlace').parentNode.classList.toggle('blank', !where(it)); $('scAsk').textContent = it.q; $('scDone').setAttribute('aria-pressed', String(!!S.have[id]));
    $('scLink').href = 'https://youtu.be/' + it.v + (it.s ? '?t=' + it.s : ''); shot();
  }
  var shotOk = false;
  function shot() { if (!shotOk || !now) return; var im = $('shot'), src = 'https://i.ytimg.com/vi/' + now.v + '/hqdefault.jpg'; if (im.getAttribute('src') === src) return; im.hidden = true; im.onload = function () { im.hidden = false; }; im.src = src; }
  $('roll').addEventListener('click', function () {
    var f = document.createElement('iframe'); f.title = now.t + ' 영상'; f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = 'https://www.youtube-nocookie.com/embed/' + now.v + '?start=' + now.s + '&autoplay=1&rel=0&playsinline=1'; $('screen').appendChild(f); $('roll').hidden = true; f.focus();
  });
  $('scDone').addEventListener('click', function () { answer(now.id, S.have[now.id] ? 0 : 1); if (!$('done').hidden) finish(false); else cells(); });
  function openSheet(node, back, name) {
    if (sheet.open) return; sheetBack = back; $('sheetBody').textContent = ''; $('sheetBody').appendChild(node); sheet.setAttribute('aria-label', name); sheet.showModal(); document.documentElement.classList.add('locked'); spin();
    try { history.pushState({ sheet: 1 }, ''); } catch (e) { /* 파일로 열면 막히는 브라우저가 있다 */ }
  }
  function openScene(id) { shotOk = true; pick(id); openSheet($('scene'), $('sceneSide'), byId[id].t); }
  sheet.addEventListener('close', function () { stopVideo(); document.documentElement.classList.remove('locked'); spin(); if (sheetBack) sheetBack.appendChild($('scene')); sheetBack = null; if (history.state && history.state.sheet) history.back(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); }); $('sheetClose').addEventListener('click', function () { sheet.close(); });
  /* 창도 크게 보기도 없는데 그 기록만 남아 있으면(새로고침, 앞으로 가기) 치운다. 두면 뒤로 가기가 한 번 헛돈다 */
  function tidy() { var s = history.state; if (s && ((s.sheet && !sheet.open) || (s.big && !big))) history.back(); }
  window.addEventListener('popstate', function () { var s = history.state || {}; if (sheet.open && !s.sheet) sheet.close(); if (big && !s.big) leave(); tidy(); });
  $('board').addEventListener('click', function (e) { var b = e.target.closest('.pin'); if (!b) return; if (media('(max-width: 960px)')) openScene(b.dataset.id); else { shotOk = true; pick(b.dataset.id); if (e.detail === 0) $('scName').focus({ preventScroll: true }); /* 키보드로 고르면 옆 칸으로 */ } });
  $('sceneSide').addEventListener('keydown', function (e) { if (e.key === 'Escape' && now) $('pin-' + now.id).focus(); });
  var narrow = window.matchMedia('(max-width: 960px)'), leaveScene = function () { if (!sheet.open) stopVideo(); }; if (narrow.addEventListener) narrow.addEventListener('change', leaveScene);
  $('chips').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; tier = +b.dataset.tier; all('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); }); marks(); });
  $('mine').addEventListener('click', function () { onlyMine = !onlyMine; this.setAttribute('aria-checked', String(onlyMine)); marks(); });
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { shotOk = true; shot(); io.disconnect(); } }, { rootMargin: '400px' }); io.observe($('sceneSide')); } else shotOk = true;

  /* ---------- 14일 ---------- */
  function day(k) {
    var d = D.days[k]; all('.day-hi').forEach(function (g, i) { g.classList.toggle('on', i === k); }); all('.day').forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === k)); });
    $('dWhat').textContent = d[3] ? '날' : '쉰 날'; $('dName').textContent = k + 1 + '일째'; $('dKm').textContent = d[0].toFixed(1) + 'km'; $('dUp').textContent = num(d[1]) + 'm'; $('dDown').textContent = num(d[2]) + 'm'; $('dStep').textContent = num(d[3]) + '보'; $('dTime').textContent = Math.floor(d[4] / 60) + '시간 ' + d[4] % 60 + '분';
  }
  all('.day').forEach(function (b, k) { var d = D.days[k]; b.setAttribute('aria-label', !d[3] ? k + 1 + '일째, 쉰 날' : k + 1 + '일째, ' + d[0] + 'km, 오른 높이 ' + num(d[1]) + 'm, 내린 높이 ' + num(d[2]) + 'm'); b.addEventListener('click', function () { day(k); }); b.addEventListener('focus', function () { day(k); }); b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') day(k); }); });
  day(5);

  /* ---------- 지구본 ---------- */
  var hero = $('top'), big = false, held = false, seen = true, replay = 0, leave = function () {}, globe, legends = D.items.filter(function (i) { return i.r === 4; });
  function place(w, h) {
    if (big) return { x: w / 2, y: h / 2, r: Math.min(w, h) * .43 };
    var more = parseFloat(getComputedStyle(hero.querySelector('.space')).bottom) || 0, v = h + more;   // bottom은 음수: 구름 뒤로 더 내려간 만큼
    if (media('(max-height: 500px) and (min-width: 600px)')) return { x: w * .76, y: v * .4, r: Math.min(v * .33, w * .2) };   // 눕힌 휴대폰
    if (w <= 760) return { x: w / 2, y: v * .42, r: Math.min(w * .44, v * .25) };
    if (w <= 1180) return { x: w * .70, y: v * .43, r: Math.min(w * .30, v * .36) };
    return { x: w * .69, y: v * .435, r: Math.min(w * .285, v * .385) };
  }
  function here(a, b, c) { $('herePlace').textContent = a; $('hereTrip').textContent = b; $('hereWhen').textContent = c ? ', ' + c : ''; }
  function nowTrip(i) { all('.trip').forEach(function (b) { b.classList.toggle('now', b.dataset.trip !== '' && +b.dataset.trip === i); }); if (i >= 0 && $('trips').scrollWidth > $('trips').clientWidth) { var li = $('trips').children[i + 1]; $('trips').scrollTo({ left: li.offsetLeft - 16, behavior: calm ? 'auto' : 'smooth' }); } }
  function pressTrip(i) { all('.trip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.trip === (i == null ? '' : String(i)))); }); }
  /* held는 사람이 멈춘 것. 여행이 끝나 천천히 도는 동안에도 멈출 수 있다 */
  function knobs() { [['play', '재생'], ['bigPlay', '다시 움직이기']].forEach(function (k) { $(k[0]).classList.toggle('stopped', held); $(k[0]).setAttribute('aria-label', held ? k[1] : '멈춤'); }); }
  function spin() { if (globe && !globe.dead) globe.show(seen && !sheet.open); }   // 안 보이거나 창에 가린 동안은 쉰다
  function rest() { nowTrip(-1); here('전설 업적 ' + legends.length + '개', '별을 누르면 열립니다'); }
  globe = new window.Globe({
    gl: $('earth'), over: $('route'), trips: D.trips, small: small, still: calm, earth: INL['earth-2048.webp'] || pic(small ? 'earth-2048.webp' : 'earth-4096.webp'), land: pic('land.webp'), place: place,
    pins: legends.map(function (i) { return { id: i.id, lat: i.la, lon: i.lo, name: i.t }; }),
    onPlace: function (n, t) { here(n, t.name, t.when); }, onTrip: function (i) { nowTrip(i); },
    onState: function (on) { if (on) { held = false; globe.freeze(false); knobs(); } },
    onDone: function () { rest(); if (big) replay = setTimeout(function () { if (big && !held) { pressTrip(); globe.play(); } }, 9000); },
    onPin: function (id) { if (!big) openScene(id); },
    onFail: function () { $('still').hidden = false; $('earth').hidden = $('route').hidden = $('deck').hidden = true; }
  });
  if (!globe.dead) {
    if (calm) { globe.showAll(); rest(); $('play').hidden = true; } else globe.play();
    if ('ResizeObserver' in window) new ResizeObserver(function () { globe.resize(); }).observe($('route')); else window.addEventListener('resize', globe.resize);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; spin(); }).observe(hero);
    $('play').addEventListener('click', function () { held = !held; globe.freeze(held); knobs(); if (!held && globe.ended()) globe.toggle(); }); $('zoomIn').addEventListener('click', function () { globe.zoomBy(1.35); }); $('zoomOut').addEventListener('click', function () { globe.zoomBy(1 / 1.35); });
    $('trips').addEventListener('click', function (e) {
      var b = e.target.closest('.trip'); if (!b) return; var i = b.dataset.trip === '' ? undefined : +b.dataset.trip; pressTrip(i);
      if (!calm) { globe.play(i); return; }
      globe.showAll(i); if (i == null) rest(); else { var t = D.trips[i], s = t.stops[Math.floor(t.stops.length / 2)]; globe.look(s[1], s[2]); here(t.name, t.when); }
    });

    /* 크게 보기: 보조 모니터에 띄워 두는 화면 */
    var deckList = [], showT = 0, idleT = 0, lock = null;
    var showNext = function () {
      if (!deckList.length) deckList = D.items.filter(function (i) { return i.r >= 3; }).map(function (i) { return [Math.random(), i]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
      var it = deckList.pop(), c = $('showCard'); c.classList.add('swap'); setTimeout(function () { drawBadge($('showBadge'), it); setTier($('showTier'), it); $('showPlace').textContent = where(it); $('showName').textContent = it.t; $('showFact').textContent = it.f + '.'; c.classList.remove('swap'); }, calm ? 0 : 700);
    };
    var stir = function () { hero.classList.remove('quietly'); clearTimeout(idleT); idleT = setTimeout(function () { if (big) hero.classList.add('quietly'); }, 3000); };
    var others = function (off) { all('main > *').forEach(function (n) { if (n !== hero && n !== sheet) n.inert = off; }); all('.hero-copy, .deck', hero).forEach(function (n) { n.inert = off; }); };
    /* 멈춤 단추: 지구와 카드를 함께 멈춘다. 움직임 줄이기를 켠 사람에게는 처음부터 멈춰 있다 */
    var hold = function (on) {
      held = on; clearInterval(showT); clearTimeout(replay); if (!on) showT = setInterval(showNext, 8000); if (!calm) globe.freeze(on); if (!on && !calm) { if (globe.ended()) { pressTrip(); globe.play(); } }
      knobs();
    };
    var awake = function () { if (navigator.wakeLock && big && !lock && !document.hidden) navigator.wakeLock.request('screen').then(function (l) { if (!big) { l.release(); return; } lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () { /* 화면 꺼짐 막기는 되면 좋은 것 */ }); };
    document.addEventListener('visibilitychange', awake);
    var backY = 0, late = false;
    var enter = function () {
      backY = window.scrollY; try { history.pushState({ big: 1 }, ''); } catch (e) { /* 파일로 열면 막히는 브라우저가 있다 */ }
      big = true; hero.classList.add('is-big'); document.documentElement.classList.add('locked'); others(true); $('bigBar').hidden = $('showCard').hidden = false; globe.zoom(1); globe.resize(); showNext(); hold(calm || held); stir(); $('leave').focus({ preventScroll: true });
      if (hero.requestFullscreen) hero.requestFullscreen().catch(function () { /* 전체 화면이 안 되면 창 안에서 크게 보인다 */ });
      awake();
    };
    leave = function () {
      if (!big) return; big = false; clearInterval(showT); clearTimeout(idleT); clearTimeout(replay); hero.classList.remove('is-big', 'quietly'); document.documentElement.classList.remove('locked'); others(false); $('bigBar').hidden = $('showCard').hidden = true; globe.resize(); if (lock) { lock.release(); lock = null; }
      late = !!document.fullscreenElement; if (late) document.exitFullscreen().catch(function () {}); $('big').focus({ preventScroll: true }); window.scrollTo(0, backY); if (history.state && history.state.big) history.back();
    };
    $('big').addEventListener('click', enter); $('leave').addEventListener('click', leave); $('bigPlay').addEventListener('click', function () { hold(!held); });
    document.addEventListener('fullscreenchange', function () { if (document.fullscreenElement) return; leave(); if (late) { late = false; window.scrollTo(0, backY); } }); document.addEventListener('keydown', function (e) { if (big) { stir(); if (e.key === 'Escape') leave(); } }); hero.addEventListener('pointermove', function () { if (big) stir(); }); hero.addEventListener('pointerdown', function () { if (big) stir(); });
  }

  /* ---------- 처음 ---------- */
  $('cardImg').classList.add('card-pic'); pick(legends[0].id); marks(); tidy();
  if (allDone()) list = full;
  while (at < list.length && known(list[at].id)) at++;
  if (at >= list.length) finish(false); else { if (at) $('askLast').textContent = '지난번에 하던 곳부터 이어서 물어봅니다.'; ask(false); }
  window.addEventListener('pageshow', function (e) { if (e.persisted && document.activeElement) document.activeElement.blur(); });
})();

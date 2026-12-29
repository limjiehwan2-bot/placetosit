(function () {
  'use strict';

  var C = window.SEAT_CONFIG;
  var ROWS = C.rowLabels.length;
  var TOTAL = C.sections.reduce(function (a, b) { return a + b; }, 0);
  // 내부에서는 열을 순번(1=A열)으로 다루고, 화면에는 알파벳(A~U)으로 보여줍니다.
  function rowNum(v) {
    if (typeof v === 'number') return v;
    return C.rowLabels.indexOf(String(v).toUpperCase()) + 1;
  }
  function rowLabel(n) { return C.rowLabels.charAt(n - 1); }
  var DATA = (window.ATTENDEES || []).map(function (a) {
    // desc(소속)는 동명이인 구분용으로 데이터에 들어 있는 사람에게만 존재합니다.
    return { name: a.name, row: rowNum(a.row), seat: +a.seat, desc: a.desc || '' };
  });
  var RESERVED = C.reserved.map(function (r) { return { row: rowNum(r.row), from: r.from, to: r.to }; });
  var CLOSED = (C.closed || []).map(function (r) { return { row: rowNum(r.row), from: r.from, to: r.to }; });
  var PILLARS = C.pillars.map(rowNum);
  var STORE_KEY = 'seatfinder.last';

  var $ = function (id) { return document.getElementById(id); };
  var home = $('home'), result = $('result');

  /* ---------- 유틸 ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function find(row, seat) {
    for (var i = 0; i < DATA.length; i++) if (DATA[i].row === row && DATA[i].seat === seat) return DATA[i];
    return null;
  }
  function isReserved(row, seat) {
    return RESERVED.some(function (r) { return r.row === row && seat >= r.from && seat <= r.to; });
  }
  function isClosed(row, seat) {
    return CLOSED.some(function (r) { return r.row === row && seat >= r.from && seat <= r.to; });
  }
  function blockOf(row) {
    for (var i = 0; i < C.blocks.length; i++) if (row >= C.blocks[i].from && row <= C.blocks[i].to) return C.blocks[i];
    return C.blocks[0];
  }
  function sectionOf(seat) {
    var acc = 0;
    for (var i = 0; i < C.sections.length; i++) {
      var start = acc + 1;
      acc += C.sections[i];
      if (seat <= acc) return { idx: i, from: start, to: acc, name: C.sectionNames[i] };
    }
    return { idx: 0, from: 1, to: C.sections[0], name: C.sectionNames[0] };
  }
  function info(row, seat) {
    var b = blockOf(row);
    return {
      row: row, label: rowLabel(row), seat: seat, block: b,
      left: seat, right: TOTAL - seat + 1,
      fromBack: ROWS - row + 1,
      section: sectionOf(seat)
    };
  }
  function summary(a) { var i = info(a.row, a.seat); return i.label + '열 · 왼쪽 ' + i.left + '번째'; }

  /* ---------- 검색 (초성 지원) ---------- */
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function cho(ch) {
    var c = ch.charCodeAt(0);
    return (c >= 0xAC00 && c <= 0xD7A3) ? CHO.charAt(Math.floor((c - 0xAC00) / 588)) : ch;
  }
  function isJamo(ch) { var c = ch.charCodeAt(0); return c >= 0x3131 && c <= 0x314E; }
  function matches(name, q) {
    for (var i = 0; i + q.length <= name.length; i++) {
      var ok = true;
      for (var j = 0; j < q.length; j++) {
        var qc = q.charAt(j), nc = name.charAt(i + j);
        if (isJamo(qc) ? cho(nc) !== qc : qc !== nc) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  }
  function search(raw) {
    var q = raw.replace(/\s+/g, '');
    if (q.length < 2) return null;
    return DATA.filter(function (a) { return matches(a.name.replace(/\s+/g, ''), q); })
      .sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  }

  /* ---------- 홈 ---------- */
  var q = $('q'), clearBtn = $('clear'), results = $('results'), emptyBox = $('empty'), hint = $('hint');
  var recent = $('recent'), recentList = $('recentList');

  function itemHTML(a) {
    return '<li><button class="item" type="button" data-row="' + a.row + '" data-seat="' + a.seat + '">' +
      '<span class="avatar">' + esc(a.name.charAt(0)) + '</span>' +
      '<span class="txt"><div class="name">' + esc(a.name) + '</div>' +
        (a.desc ? '<div class="desc">' + esc(a.desc) + '</div>' : '') +
        '<div class="sub">' + esc(summary(a)) + '</div></span>' +
      '<span class="chev">›</span></button></li>';
  }

  function renderHome() {
    var list = search(q.value);
    clearBtn.hidden = !q.value;
    if (list === null) {
      results.innerHTML = '';
      emptyBox.hidden = true;
      hint.hidden = false;
      renderRecent(true);
      return;
    }
    hint.hidden = true;
    renderRecent(false);
    emptyBox.hidden = list.length > 0;
    results.innerHTML = list.slice(0, 30).map(itemHTML).join('');
    if (list.length > 30) results.insertAdjacentHTML('beforeend', '<li class="hint">결과가 많아요. 이름을 더 입력해 주세요.</li>');
  }

  function loadLast() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveLast(row, seat) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ row: row, seat: seat })); } catch (e) { /* 사생활 보호 모드 등 */ }
  }
  function renderRecent(show) {
    var last = loadLast();
    var a = last && find(last.row, last.seat);
    if (show && a) {
      recent.hidden = false;
      recentList.innerHTML = itemHTML(a);
    } else {
      recent.hidden = true;
      recentList.innerHTML = '';
    }
  }

  q.addEventListener('input', renderHome);
  q.addEventListener('keydown', function (e) { if (e.key === 'Enter') q.blur(); });
  clearBtn.addEventListener('click', function () { q.value = ''; renderHome(); q.focus(); });
  function onPick(e) {
    var b = e.target.closest('.item');
    if (!b) return;
    go(+b.dataset.row, +b.dataset.seat);
  }
  results.addEventListener('click', onPick);
  recentList.addEventListener('click', onPick);

  /* ---------- 배치도 (무대가 위, 왼쪽이 화면 왼쪽) ---------- */
  var P = 20, S = 15, GX = 14, GY = 14, ML = 40, MR = 38, MT = 38, MB = 50;
  function sx(seat) {
    var off = 0, acc = 0;
    for (var i = 0; i < C.sections.length; i++) { acc += C.sections[i]; if (seat > acc) off += GX; }
    return ML + (seat - 1) * P + off;
  }
  function ry(row) {
    var off = 0;
    for (var i = 1; i < C.blocks.length; i++) if (row >= C.blocks[i].from) off += GY;
    return MT + (row - 1) * P + off;
  }
  var MAP_W = ML + TOTAL * P + (C.sections.length - 1) * GX + MR;
  var MAP_H = MT + ROWS * P + (C.blocks.length - 1) * GY + MB;
  var X_END = sx(TOTAL) + S;

  function mapSVG(row, seat) {
    var o = [];
    o.push('<svg viewBox="0 0 ' + MAP_W + ' ' + MAP_H + '" role="img" aria-label="좌석 배치도, 내 자리는 ' + rowLabel(row) + '열 ' + seat + '번">');
    // 무대
    o.push('<rect x="' + ML + '" y="6" width="' + (X_END - ML) + '" height="22" rx="7" fill="#4e5968"/>');
    o.push('<text x="' + (ML + (X_END - ML) / 2) + '" y="21.5" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">무 대</text>');
    // 내 열 강조 띠
    o.push('<rect x="' + (ML - 4) + '" y="' + (ry(row) - 2) + '" width="' + (X_END - ML + 8) + '" height="' + (S + 4) + '" rx="6" fill="#dcebff"/>');
    // 구역 이름(세로 글씨) + 열 알파벳
    C.blocks.forEach(function (b) {
      var mid = (ry(b.from) + ry(b.to) + S) / 2;
      o.push('<text transform="translate(9 ' + mid + ') rotate(-90)" text-anchor="middle" font-size="8.5" font-weight="700" fill="#6b7684">' + b.short + '</text>');
    });
    for (var r = 1; r <= ROWS; r++) {
      var on = r === row;
      o.push('<text x="' + (ML - 8) + '" y="' + (ry(r) + S - 3) + '" text-anchor="end" font-size="' + (on ? 11 : 9.5) + '" font-weight="' + (on ? 800 : 600) + '" fill="' + (on ? '#3182f6' : '#8b95a1') + '">' + rowLabel(r) + '</text>');
      for (var s = 1; s <= TOTAL; s++) {
        if (r === row && s === seat) continue;
        o.push('<rect x="' + sx(s) + '" y="' + ry(r) + '" width="' + S + '" height="' + S + '" rx="3" fill="' + (isReserved(r, s) ? '#b0b8c1' : isClosed(r, s) ? '#f8f9fa" stroke="#c5cbd2" stroke-width="1" stroke-dasharray="2 1.5' : '#e1e5ea') + '"/>');
      }
    }
    // 기둥 (참고)
    PILLARS.forEach(function (r) {
      o.push('<rect x="' + (X_END + 5) + '" y="' + (ry(r) + 1) + '" width="10" height="' + (S - 2) + '" rx="2" fill="#6b7684"/>');
    });
    // 내 열 오른쪽에도 알파벳 표시
    o.push('<text x="' + (X_END + 21) + '" y="' + (ry(row) + S - 3) + '" font-size="11" font-weight="800" fill="#3182f6">' + rowLabel(row) + '</text>');
    // 출입문 등
    var by = MAP_H - 22;
    o.push('<text x="' + ML + '" y="' + by + '" font-size="8.5" font-weight="600" fill="#6b7684">▼ 메인 출입문 · 비상구</text>');
    o.push('<text x="' + (ML + (X_END - ML) / 2 + 4) + '" y="' + by + '" font-size="8.5" font-weight="600" fill="#8b95a1" text-anchor="middle">조정실</text>');
    o.push('<text x="' + X_END + '" y="' + by + '" font-size="8.5" font-weight="600" fill="#6b7684" text-anchor="end">비상구 ▼</text>');
    // 내 자리
    var cx = sx(seat) + S / 2, cy = ry(row) + S / 2;
    o.push('<circle class="ring" cx="' + cx + '" cy="' + cy + '" r="' + (S * 0.9) + '" fill="#3182f6"/>');
    o.push('<rect x="' + (sx(seat) - 2) + '" y="' + (ry(row) - 2) + '" width="' + (S + 4) + '" height="' + (S + 4) + '" rx="4.5" fill="#3182f6" stroke="#fff" stroke-width="1.5"/>');
    o.push('</svg>');
    return o.join('');
  }

  /* ---------- 한 줄 보기 ---------- */
  function stripHTML(row, seat) {
    var out = ['<div class="strip">'];
    var cls = ['l', 'm', 'r'];
    var start = 1;
    C.sections.forEach(function (n, i) {
      var end = start + n - 1;
      out.push('<div><div class="grp-t"><span>' + C.sectionNames[i] + '</span><span>' + start + '~' + end + '번</span></div>');
      out.push('<div class="grp ' + cls[i] + '">');
      for (var s = start; s <= end; s++) {
        var c = s === seat ? ' me' : isReserved(row, s) ? ' rsv' : isClosed(row, s) ? ' cls' : '';
        out.push('<span class="st' + c + '">' + s + '</span>');
      }
      out.push('</div></div>');
      start = end + 1;
    });
    out.push('</div>');
    return out.join('');
  }

  /* ---------- 결과 화면 ---------- */
  function resultHTML(a) {
    var i = info(a.row, a.seat);
    var nearLeft = i.left <= i.right;
    var heroSide = nearLeft ? '왼쪽에서 ' + i.left + '번째' : '오른쪽에서 ' + i.right + '번째';
    var altSide = nearLeft ? '오른쪽에서는 <b>' + i.right + '번째</b>예요' : '왼쪽에서는 <b>' + i.left + '번째</b>예요';
    var range = i.block.from === i.block.to
      ? rowLabel(i.block.from) + '열'
      : rowLabel(i.block.from) + '~' + rowLabel(i.block.to) + '열';

    return '' +
      '<div class="nav"><button class="back" type="button" id="back" aria-label="뒤로"><svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M15 5l-7 7 7 7" stroke="#191f28" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '<span class="nav-t">' + esc(a.name) + '님의 자리</span></div>' +

      // 1) 좌석 배치도 (맨 위)
      '<section class="card top">' +
        '<div class="map-head">' +
          '<div><p class="mh-k">' + (a.desc ? esc(a.desc) : '내 자리는') + '</p><h2 class="mh-v">' + i.label + '열<em>' + heroSide + '</em></h2></div>' +
          '<button class="pill" type="button" id="zoomBtn">크게 보기</button>' +
        '</div>' +
        '<div class="map-wrap" id="mapWrap">' + mapSVG(i.row, i.seat) + '</div>' +
        '<div class="legend"><span><i style="background:#3182f6"></i>내 자리</span><span><i style="background:#e1e5ea"></i>일반석</span><span><i style="background:#b0b8c1"></i>장애인석</span><span><i style="background:#f8f9fa;border:1px dashed #b0b8c1"></i>공석</span><span><i style="background:#6b7684"></i>기둥</span></div>' +
        '<p class="note">화면 위쪽이 무대예요. 왼쪽·오른쪽은 무대를 바라보고 앉았을 때 기준이에요.</p>' +
      '</section>' +

      // 2) 좌석 정보
      '<section class="card">' +
        '<div class="c-head"><h3>내 좌석 정보</h3></div>' +
        (a.desc ? '<div class="kv"><span>소속</span><b>' + esc(a.desc) + '</b></div>' : '') +
        '<div class="kv"><span>구역</span><b>' + i.block.name + ' <i>(' + range + ')</i></b></div>' +
        '<div class="kv"><span>열</span><b>' + i.label + '열 <i>(무대에서 ' + i.row + '번째 줄 · 뒤에서 ' + i.fromBack + '번째)</i></b></div>' +
        '<div class="kv"><span>왼쪽에서</span><b>' + i.left + '번째</b></div>' +
        '<div class="kv"><span>오른쪽에서</span><b>' + i.right + '번째</b></div>' +
        '<div class="kv"><span>구간</span><b>' + i.section.name + ' <i>(' + i.section.from + '~' + i.section.to + '번)</i></b></div>' +
      '</section>' +

      // 3) 열 한눈에 보기
      '<section class="card">' +
        '<div class="c-head"><h3>' + i.label + '열 한눈에 보기</h3></div>' +
        stripHTML(i.row, i.seat) +
        '<p class="note">' + altSide.replace(/<[^>]+>/g, '') + '. 좌석 번호는 왼쪽 끝이 1번, 오른쪽 끝이 ' + TOTAL + '번이고 통로는 세지 않아요.</p>' +
      '</section>' +

      // 4) 찾아가는 방법
      '<section class="card">' +
        '<div class="c-head"><h3>찾아가는 방법</h3></div>' +
        '<div class="step"><span class="num">1</span><p><strong>' + i.block.name + '</strong> 구역을 찾아가세요.<br>무대 쪽에서 ' + range + '이 있는 곳이에요.</p></div>' +
        '<div class="step"><span class="num">2</span><p>무대에서 <strong>' + i.row + '번째 줄(' + i.label + '열)</strong>로 이동해요.<br>통로 끝의 열 표시를 확인해 주세요.</p></div>' +
        '<div class="step"><span class="num">3</span><p>무대를 바라보고 <strong>' + heroSide + '</strong> 의자예요.<br>통로는 빼고 의자만 세어 주세요.</p></div>' +
      '</section>' +

      '<div class="result-pad"></div>' +
      '<div class="bar"><button class="primary" type="button" id="again">다른 사람 찾기</button></div>';
  }

  function showResult(row, seat) {
    var a = find(row, seat);
    if (!a) { showHome(); return; }
    saveLast(row, seat);
    result.innerHTML = resultHTML(a);
    home.hidden = true;
    result.hidden = false;
    document.body.classList.add('gray');
    setTheme('#f2f4f6');
    window.scrollTo(0, 0);
    $('back').addEventListener('click', back);
    $('again').addEventListener('click', back);
    var wrap = $('mapWrap'), zb = $('zoomBtn');
    zb.addEventListener('click', function () {
      var on = wrap.classList.toggle('zoom');
      zb.textContent = on ? '작게 보기' : '크게 보기';
      if (on) {
        // 확대 후 크기(가로 190%)를 직접 계산해 내 자리가 가운데 오도록 스크롤
        var w = wrap.clientWidth * 1.9, h = w * MAP_H / MAP_W;
        var cx = (sx(seat) + S / 2) / MAP_W * w;
        var cy = (ry(row) + S / 2) / MAP_H * h;
        wrap.scrollLeft = Math.max(0, cx - wrap.clientWidth / 2);
        wrap.scrollTop = Math.max(0, cy - wrap.clientHeight / 2);
      }
    });
  }

  function showHome() {
    result.hidden = true;
    result.innerHTML = '';
    home.hidden = false;
    document.body.classList.remove('gray');
    setTheme('#ffffff');
    renderHome();
    window.scrollTo(0, 0);
  }

  function setTheme(c) {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', c);
  }

  /* ---------- 라우팅 (뒤로가기 지원) ---------- */
  var navigated = false;
  function go(row, seat) { navigated = true; location.hash = '#/s/' + rowLabel(row) + '-' + seat; }
  function back() {
    if (navigated) history.back(); else location.replace('#/');
  }
  function route() {
    var m = location.hash.match(/^#\/s\/([A-Za-z])-(\d+)$/);
    if (m) showResult(rowNum(m[1]), +m[2]); else showHome();
  }
  window.addEventListener('hashchange', route);

  /* ---------- 초기화 ---------- */
  $('eventMeta').textContent = C.event.date + ' · ' + C.event.place;
  $('eventName').innerHTML = (C.event.titleLines || [C.event.title]).map(esc).join('<br>');
  document.title = '좌석 안내 · ' + C.event.title;
  document.querySelector('.help-name').textContent = C.event.help;
  if (window.DATA_MODE === 'test') $('testBadge').hidden = false;

  // 홈 화면에 추가 (PWA 설치)
  var deferred = null;
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var installBtn = $('installBtn'), sheet = $('sheet');
  if (!standalone) installBtn.hidden = false;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', function () { installBtn.hidden = true; });
  installBtn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; });
    } else {
      sheet.hidden = false;
    }
  });
  sheet.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) sheet.hidden = true; });

  // 데이터 점검 (개발자 콘솔)
  var seen = {};
  DATA.forEach(function (a) {
    var k = a.row + '-' + a.seat;
    if (seen[k]) console.warn('중복 좌석:', a.name, k, '/', seen[k]);
    seen[k] = a.name;
    if (a.row < 1 || a.row > ROWS || a.seat < 1 || a.seat > TOTAL) console.warn('범위 밖 좌석:', a);
    if (isReserved(a.row, a.seat)) console.warn('배정 제외 좌석:', a);
  });

  route();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 오프라인 캐시 없이도 동작 */ });
    });
  }
})();

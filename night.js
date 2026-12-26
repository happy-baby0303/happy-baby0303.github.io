/* ============================================================
   배냇함 — 밤 화면 (night.js)

   새벽 세 시에 맘마를 남기려고 폰을 켜면 크림색 화면이 방을 밝혔다.
   다크모드 코드(theme.js 의 다크 칠 · style.css · index.html 의 body.dark-mode 규칙)는
   예전부터 있었는데, 켜는 길이 없었다 (toggleDarkMode 를 부르는 곳이 없었다).
   켜 보면 반쯤 만들어져 있었다 — 남색(#202632) 칸, 어두운 창 안의 흰 카드, 안 보이는 글씨.

   이제 설정 '화면' 에서 고른다.
     밝게    — 지금 그대로 (처음 값)
     어둡게  — 늘 밤 화면
     밤에만  — 저녁 9시부터 아침 7시까지만 밤 화면 (1분마다 · 앱으로 돌아올 때 다시 본다)
   저장: 이 폰 localStorage 'tosil_night' = off | on | auto (짝꿍 폰과 나누지 않는다 — 폰마다 다른 게 맞다)

   ⚠️ 그리기 전에 칠한다. index.html <head> 에서 theme.js 바로 다음에 부른다.
      <body> 가 생기는 순간(MutationObserver — 화면을 그리기 전에 돈다) body 에 dark-mode 를 단다.
      그 전에는 html.night 가 바탕만 어둡게 잡는다 (크림색이 한 번 번쩍이지 않게).
   ⚠️ 밤 화면의 색 손질은 이 파일 맨 아래 CSS 한 곳에 모은다. 예전 다크 규칙들보다 뒤에 붙여서 이긴다
      (문서 맨 끝 · DOMContentLoaded 에 붙인다). 예전 규칙은 지우지 않는다 — 다른 화면이 기대고 있을 수 있다.
   ============================================================ */
(function () {
    'use strict';
    if (window.__night) return;
    window.__night = true;

    var KEY = 'tosil_night';
    var FROM = 21, TO = 7;           // 밤에만 — 저녁 9시 ~ 아침 7시

    function mode() {
        try { var m = localStorage.getItem(KEY); return m === 'on' || m === 'auto' ? m : 'off'; } catch (e) { return 'off'; }
    }
    function nightHour() { var h = new Date().getHours(); return h >= FROM || h < TO; }
    function want() { var m = mode(); return m === 'on' || (m === 'auto' && nightHour()); }

    /* 플레이 앱 — 맨 위 시계 줄 · 맨 아래 막대도 같이 (앱 1.1.6 의 BaenaetBars).
       그 줄의 색은 앱 껍데기가 칠해서 사이트 색으로는 안 바뀌었다. 예전 앱엔 이 기능이 없다 → 그냥 지나간다.
       앱이 아직 준비 안 됐으면(문서 맨 위) 다음 apply 에서 다시 말한다.
       고른 방식(mode)과 시간대도 같이 보낸다 — 안드로이드 14 이하는 앱을 켤 때 막대 색이 정해지는데,
       '밤에만' 이면 켜는 그 시각으로 앱이 직접 정해야 아침에 먹색 막대로 뜨지 않는다 (빌드 238) */
    var told = null;
    function tellApp(on) {
        var m = mode(), key = (on ? 'night:' : 'day:') + m;
        if (told === key) return;
        try {
            var C = window.Capacitor, P = C && C.Plugins ? C.Plugins.BaenaetBars : null;
            if (!P || typeof P.setNight !== 'function') return;
            told = key;
            var r = P.setNight({ night: on, mode: m, from: FROM, to: TO });
            if (r && typeof r.catch === 'function') r.catch(function () { told = null; });
        } catch (e) { told = null; }
    }

    var meta = null;
    function apply() {
        var on = want();
        var root = document.documentElement;
        if (root.classList.contains('night') !== on) root.classList.toggle('night', on);
        if (document.body && document.body.classList.contains('dark-mode') !== on) document.body.classList.toggle('dark-mode', on);
        if (!meta) meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', on ? '#16130F' : '#FAF7F2');
        tellApp(on);
        return on;
    }

    // 그리기 전 바탕 — body 가 생기기 전의 한 장면
    // + 아래 탭 막대: 손질 CSS 는 DOMContentLoaded 에 붙는데, 그 전엔 index.html 의 예전 다크 규칙(#4A413C)이 이겨서
    //   느린 인터넷에선 먹색 화면 맨 아래에 갈색 띠가 떴다 (앱 1.1.6 에뮬레이터 · 다시 켠 지 12초). 선택자를 더 세게 해서 처음부터 이긴다
    (function bootCss() {
        var s = document.createElement('style');
        s.id = 'night-boot-css';
        s.textContent = 'html.night, html.night body { background: #16130F !important; color-scheme: dark; }' +
            ' html.night body.dark-mode .bottom-nav { background: rgba(22,19,15,0.96) !important; border-top: 1px solid #2B2621 !important; }';
        (document.head || document.documentElement).appendChild(s);
    })();

    apply();
    if (!document.body && window.MutationObserver) {
        var mo = new MutationObserver(function () {
            if (!document.body) return;
            mo.disconnect();
            apply();
        });
        mo.observe(document.documentElement, { childList: true });
    }


    /* ---------- 밤 화면 색 ----------
       바탕 #16130F · 카드 #221E1A · 안쪽 칸 #2B2621 · 테두리 #3A332D (theme.js 의 다크 변수와 같은 따뜻한 먹색)
       글씨 #EDE7E1 · #C4B8AE · #9A8E84 · 보라 글씨 #A9A2EA · 고른 칸 rgba(155,147,232,.16) · 주 단추 #806956 (흰 글씨 5.2 : 1)
       ⚠️ 예전 다크 규칙에는 토스 시절 남색(#202632 · #333842 · #1E2024)과 탁한 갈색 카드(#4A413C)가 섞여 있었다.
          같은 선택자로 뒤에서 다시 칠한다 (뒤에 붙은 규칙이 이긴다) */
    var CSS = [
        'html.night, body.dark-mode { background: #16130F !important; background-color: #16130F !important; color: #EDE7E1 !important; }',
        'body.dark-mode { --bg-main:#16130F !important; --bg-card:#221E1A !important; --bg-sub:#2B2621 !important; --border:#3A332D !important;' +
        ' --text-m:#EDE7E1 !important; --text-s:#C4B8AE !important; --text-sub:#9A8E84 !important; --text-title:#EDE7E1 !important; --text-body:#C4B8AE !important;' +
        ' --primary:#9B93E8 !important; --brand-primary:#9B93E8 !important; --brand-light:rgba(155,147,232,0.16) !important; --btn-main:#806956 !important; }',
        'body.dark-mode .wrapper { background-color: #16130F !important; }',
        'body.dark-mode .global-header { background-color: #16130F !important; border-bottom: 1px solid #2B2621 !important; }',
        'body.dark-mode .bottom-nav { background: rgba(22,19,15,0.96) !important; border-top: 1px solid #2B2621 !important; }',
        'body.dark-mode #pull-to-refresh { background: #16130F !important; color: #9A8E84 !important; }',

        /* 카드 */
        'body.dark-mode .box-main, body.dark-mode .panel-block > div, body.dark-mode .modal-content, body.dark-mode .sos-content-box,' +
        ' body.dark-mode .ai-matrix-container, body.dark-mode #tab-hotplace > div > div[style*="background"], body.dark-mode #now-status-card, body.dark-mode .bottom-sheet-content,' +
        ' body.dark-mode #info-month-home, body.dark-mode #db-growth-card, body.dark-mode #db-ledger-card, body.dark-mode #tracker-sheet-content, body.dark-mode #stats-sheet-content' +
        ' { background-color: #221E1A !important; border-color: #3A332D !important; }',
        'body.dark-mode .pill-btn, body.dark-mode .sym-btn, body.dark-mode .checklist-main-btn, body.dark-mode .filter-btn:not(.active), body.dark-mode .tool-chip,' +
        ' body.dark-mode [style*="background: #FFFFFF"]:not(.quick-btn), body.dark-mode [style*="background:#FFFFFF"]:not(.quick-btn), body.dark-mode [style*="background: white"]:not(.quick-btn),' +
        ' body.dark-mode [style*="background:#fff;"], body.dark-mode [style*="background: #fff;"], body.dark-mode [style*="background:#FFF;"], body.dark-mode [style*="background: #FFF;"]' +
        ' { background-color: #221E1A !important; border-color: #3A332D !important; color: #EDE7E1 !important; }',
        'body.dark-mode [style*="background: linear-gradient(145deg, #FFFFFF"], body.dark-mode [style*="background: linear-gradient(145deg, #ffffff"] { background: #221E1A !important; border: 1px solid #3A332D !important; }',
        /* 안쪽 칸 */
        'body.dark-mode [style*="background: #FBF8F3"], body.dark-mode [style*="background:#FBF8F3"], body.dark-mode [style*="background: #FAF7F2"], body.dark-mode [style*="background:#FAF7F2"],' +
        ' body.dark-mode [style*="background: #F7F3ED"], body.dark-mode [style*="background:#F7F3ED"], body.dark-mode .stat-badge, body.dark-mode .box-sub[style*="border-radius:8px"],' +
        ' body.dark-mode .category-chip:not(.active), body.dark-mode #family-sync-modal .box-sub' +
        ' { background-color: #2B2621 !important; border-color: #3A332D !important; }',
        'body.dark-mode .category-chip.active, body.dark-mode .filter-btn.active { background-color: #EDE7E1 !important; color: #221E1A !important; border-color: #EDE7E1 !important; }',
        'body.dark-mode .segment-control { background: #2B2621 !important; border-color: #3A332D !important; }',
        'body.dark-mode .segment-btn.active { background: #3A332D !important; color: #EDE7E1 !important; }',

        /* 주 단추 (예전 다크: 남색 #333842 · 크림 반전) → 밤 브라운 */
        'body.dark-mode .btn-main[style*="background:var(--text-m)"], body.dark-mode .btn-main[style*="background: var(--text-m)"],' +
        ' body.dark-mode #tracker-settings-modal .btn-main, body.dark-mode #family-sync-modal .btn-main, body.dark-mode #home-qa-card .qa-btn.solid' +
        ' { background: #806956 !important; background-color: #806956 !important; color: #FFFFFF !important; border-color: #806956 !important; }',

        /* 단추 테두리 — 밝은 화면 규칙(.btn-main · 기록 칸 단추)의 #F0EBE6 테두리가 밤에는 흰 줄로 떴다. 고른 칸 규칙보다 앞에 둔다 */
        'body.dark-mode .btn-main, body.dark-mode button[onclick*="selectTrackerBtn"] { border-color: #3A332D !important; }',

        /* 고른 칸 (연보라) — 예전 다크는 진한 보라 + 흰 글씨였다 */
        'body.dark-mode button.quick-btn.active, body.dark-mode button.quick-btn, body.dark-mode [style*="background: #F2F0FC"], body.dark-mode [style*="background:#F2F0FC"]' +
        ' { background-color: rgba(155,147,232,0.16) !important; color: #C9C3F5 !important; border: 1px solid rgba(155,147,232,0.35) !important; }',
        'body.dark-mode .tool-chip.active { background-color: rgba(155,147,232,0.16) !important; border-color: rgba(155,147,232,0.4) !important; }',
        'body.dark-mode .tool-chip.active .t-label { color: #C9C3F5 !important; }',
        'body.dark-mode .tool-chip .t-sub { color: #9A8E84 !important; }',
        'body.dark-mode .tool-chip.active .t-sub { color: #A9A2EA !important; }',
        'body.dark-mode #sync-badge-btn { background: rgba(155,147,232,0.16) !important; color: #C9C3F5 !important; }',

        /* 홈 맨 위 — 사진이 없을 때의 종이색 칸이 밤에 제일 밝은 덩어리였다 */
        'body.dark-mode #baby-dashboard.hero-empty { background: linear-gradient(160deg, #2B2621 0%, #221E1A 100%) !important; }',
        'body.dark-mode #baby-dashboard.hero-empty #res-baby-dday { color: #EDE7E1 !important; }',
        'body.dark-mode #baby-dashboard.hero-empty #res-baby-name { color: #C4B8AE !important; }',
        'body.dark-mode #wonderweek-badge, body.dark-mode #baby-dashboard.hero-empty #wonderweek-badge { background: rgba(22,19,15,0.6) !important; color: #EDE7E1 !important; }',
        'body.dark-mode #hero-empty-hint span { background: rgba(22,19,15,0.7) !important; color: #EDE7E1 !important; text-shadow: none !important; }',
        'body.dark-mode #duty-seg-wrap .on { background: #3A332D !important; color: #EDE7E1 !important; }',

        /* 갈래 단추 (빌드 298) — 흰 눌린 칸을 계산대로 어둡게 하면 바탕보다 어두워져 꺼져 보인다.
           .segment-control 과 같은 두 톤: 바탕 #2B2621 · 눌린 칸 #3A332D */
        'body.dark-mode #panel-hotdeal .hd-seg, body.dark-mode #panel-formula .fm-seg { background: #2B2621 !important; }',
        'body.dark-mode #panel-hotdeal .hd-seg button.on, body.dark-mode #panel-formula .fm-seg button.on { background: #3A332D !important; color: #EDE7E1 !important; box-shadow: none !important; }',
        'body.dark-mode #panel-hotdeal .hd-stages button.on { background: #806956 !important; border-color: #806956 !important; color: #FFFFFF !important; }',

        /* 육아 정보 — 큐레이터 아이콘 칸이 밤에 흰 네모로 떴다 (빌드 298) */
        'body.dark-mode .cur-ico-blue, body.dark-mode .cur-ico-red, body.dark-mode .cur-ico-yellow, body.dark-mode .cur-ico-green, body.dark-mode .cur-ico-purple { background: #2B2621 !important; border-color: #3A332D !important; }',
        'body.dark-mode .cur-ico { color: #D8CBBE !important; }',

        /* 배냇함 함 (빌드 298) — theme.js 계산만으로는 올리브색 판 · 밝은 테두리 빛 · 밝은 회색 '아직 안 온 날' 칸 · 밝은 선반이 됐다.
           밤의 나무 상자: 판은 바탕보다 한 톤 밝은 갈색, 칸이 박힌 홈은 더 어둡게, 안 온 날은 흐리게 */
        'body.dark-mode .bf-tray { background: linear-gradient(180deg, #2C2621 0%, #25201B 100%) !important; box-shadow: inset 0 1px 0 rgba(255,255,255,0.05), 0 8px 22px rgba(0,0,0,0.3) !important; }',
        'body.dark-mode .bf-grid { background: #1A1612 !important; box-shadow: inset 0 2px 5px rgba(0,0,0,0.45), inset 0 -1px 0 rgba(255,255,255,0.04) !important; }',
        'body.dark-mode .bf-c.bf-future { background: rgba(43,38,33,0.45) !important; }',
        'body.dark-mode .bf-none::after { background: rgba(237,231,225,0.16) !important; }',
        'body.dark-mode .bf-plank { background: linear-gradient(180deg, #5A4A36, #4A3D2C) !important; border-top-color: #66553E !important; border-bottom-color: #3A3024 !important; }',
        'body.dark-mode .bf-mini:first-child .bf-plank { border-left-color: #3A3024 !important; }',
        'body.dark-mode .bf-shelf-end .bf-plank { border-right-color: #3A3024 !important; }',

        /* 맘마 기록 '분유/유축 · 모유 직수' — 고르기 전 칸이 밤에도 크림색(index.html 감성 패치 .btn-main)에 흰 글씨(style.css)라
           글자가 안 보였다 (빌드 298 밤 화면 전수 점검). 고른 칸은 script.js 가 인라인 !important 로 칠해서 그쪽이 이긴다 */
        'body.dark-mode .btn-main[onclick*="selectTrackerBtn"], body.dark-mode #tracker-sheet-body .btn-main[onclick*="selectTrackerBtn"] { background: #2B2621 !important; color: #C4B8AE !important; }',

        /* 영수증 — 종이 영수증 그대로 (빌드 298 · theme.js 도 이 창은 건너뛴다).
           style.css 예전 밤 규칙이 인라인 #111 · #555 글씨를 밝게 뒤집어서, 종이 위 글씨가 다 사라졌다 */
        'body.dark-mode #receipt-content [style*="color: #111"], body.dark-mode #receipt-content [style*="color:#111"] { color: #111 !important; }',
        'body.dark-mode #receipt-content [style*="color: #555"], body.dark-mode #receipt-content [style*="color:#555"] { color: #555 !important; }',

        /* 모유 타이머 — 지금 재는 쪽 */
        'body.dark-mode #nt-side-L[aria-pressed="true"], body.dark-mode #nt-side-R[aria-pressed="true"] { background: rgba(155,147,232,0.16) !important; border-color: #9B93E8 !important; }',
        'body.dark-mode #nt-side-L[aria-pressed="true"] .nt-word, body.dark-mode #nt-side-R[aria-pressed="true"] .nt-word { color: #C9C3F5 !important; }',

        /* ⚠️ index.html '감성 마스터 패치' 가 style="background: var(--bg-card)" 인 칸을 모두 흰색으로 박는다 (!important).
              밤에도 그래서 카드 · 기록 목록 날짜 줄 · 잠 바퀴 · 배냇함 칸이 흰 판에 흰 글씨였다. 같은 선택자 + body.dark-mode 로 이긴다 */
        'body.dark-mode div[style*="background: var(--bg-card)"], body.dark-mode div[style*="background:#FFFFFF"], body.dark-mode .box-main,' +
        ' body.dark-mode #tab-settings div[style*="background: var(--bg-card)"]' +
        ' { background: #221E1A !important; border-color: #3A332D !important; box-shadow: none !important; }',
        /* 홈 '오늘 하루' 카드 — 예전 다크 규칙(style.css '마지막 퇴근 패치')이 #tracker-stats-container 안의 칸을 모두 --bg-sub 로 칠해서
              카드와 그 안의 기록 칩(.tl-chip)이 같은 색이었다 (칩이 그냥 글씨처럼 보였다). 카드만 카드색으로 */
        'body.dark-mode #tracker-stats-container div[style*="background:var(--bg-card)"], body.dark-mode #tracker-stats-container div[style*="background: var(--bg-card)"] { background-color: #221E1A !important; }',
        'body.dark-mode .box-sub { background: #2B2621 !important; border-color: #3A332D !important; box-shadow: none !important; }',
        /* 배냇함 '이달의 함' — 종이 상자 그림이라 색은 두고, 밤에는 한 톤 낮춘다 */
        'body.dark-mode #bf { filter: brightness(0.8); }',

        /* 닫기 ✕ — 흰 동그라미 위 흰 글씨였다 */
        'body.dark-mode .sos-close-btn { background: #2B2621 !important; color: #EDE7E1 !important; }',

        /* 홈 '○○의 한 주' 카드와 '한 장' 창 (weekly.js) — 밤에도 크림색 종이 그대로라 새벽에 제일 밝은 덩어리였다 */
        'body.dark-mode #home-week-card { background: #221E1A !important; border-color: #3A332D !important; color: #EDE7E1 !important; }',
        'body.dark-mode #home-week-card .wk-range, body.dark-mode #home-week-card .wk-meta, body.dark-mode #home-week-card .wk-x { color: #9A8E84 !important; }',
        'body.dark-mode #home-week-card .wk-thumbs div, body.dark-mode #week-sheet .wk-photos div { background-color: #2B2621 !important; }',
        'body.dark-mode #home-week-card .wk-go, body.dark-mode #week-sheet .wk-btn.dark { background: #806956 !important; color: #FFFFFF !important; }',
        'body.dark-mode #week-sheet { background: rgba(0,0,0,0.55) !important; }',
        'body.dark-mode #week-sheet .wk-box { background: #221E1A !important; color: #EDE7E1 !important; }',
        'body.dark-mode #week-sheet .wk-grab { background: #3A332D !important; }',
        'body.dark-mode #week-sheet .wk-sec-h, body.dark-mode #week-sheet .wk-first span, body.dark-mode #week-sheet .wk-num b,' +
        ' body.dark-mode #week-sheet .wk-num i, body.dark-mode #week-sheet .wk-quote span { color: #9A8E84 !important; }',
        'body.dark-mode #week-sheet .wk-num em { color: #7D7268 !important; }',
        'body.dark-mode #week-sheet .wk-first { border-color: #3A332D !important; }',
        'body.dark-mode #week-sheet .wk-num, body.dark-mode #week-sheet .wk-quote, body.dark-mode #week-sheet .wk-btn.light' +
        ' { background: #2B2621 !important; border-color: #3A332D !important; color: #EDE7E1 !important; }',
        'body.dark-mode #week-sheet .wk-btn.done { background: #2B2621 !important; color: #9A8E84 !important; }',

        /* 홈에서 올라오는 문답 창 (diary.js #qa-sheet · 몸통은 qacore.js) — 밤에도 종이색 그대로였다. 홈 문답 카드의 남은 칸도 같이 */
        'body.dark-mode #qa-sheet { background: rgba(0,0,0,0.55) !important; }',
        'body.dark-mode #qa-sheet .qa-sheet-in { background: #221E1A !important; }',
        'body.dark-mode #qa-sheet .qa-grip { background: #3A332D !important; }',
        'body.dark-mode #qa-sheet .qa-h, body.dark-mode #qa-sheet .qa-q, body.dark-mode #qa-sheet .qa-text, body.dark-mode #qa-sheet .qa-say,' +
        ' body.dark-mode #home-qa-card .qa-text, body.dark-mode #home-qa-card .qa-say, body.dark-mode #home-qa-card .qa-flash-q { color: #EDE7E1 !important; }',
        'body.dark-mode #qa-sheet .qa-meta, body.dark-mode #qa-sheet .qa-note, body.dark-mode #qa-sheet .qa-who, body.dark-mode #qa-sheet .qa-link, body.dark-mode #qa-sheet .qa-say-e,' +
        ' body.dark-mode #home-qa-card .qa-meta, body.dark-mode #home-qa-card .qa-note, body.dark-mode #home-qa-card .qa-who, body.dark-mode #home-qa-card .qa-link { color: #9A8E84 !important; }',
        'body.dark-mode #qa-sheet .qa-pill { border-color: #3A332D !important; color: #7D7268 !important; }',
        'body.dark-mode #qa-sheet .qa-pill.on { background: #2B2621 !important; border-color: #2B2621 !important; color: #EDE7E1 !important; }',
        'body.dark-mode #qa-sheet .qa-tag, body.dark-mode #qa-sheet .qa-chip.done, body.dark-mode #qa-sheet .qa-sayb { background: #2B2621 !important; color: #C4B8AE !important; }',
        'body.dark-mode #qa-sheet .qa-area, body.dark-mode #qa-sheet .qa-sayi { background: #2B2621 !important; border-color: #3A332D !important; color: #EDE7E1 !important; }',
        'body.dark-mode #qa-sheet .qa-area:focus, body.dark-mode #qa-sheet .qa-sayi:focus { border-color: #5A4F46 !important; }',
        'body.dark-mode #qa-sheet .qa-area::placeholder, body.dark-mode #qa-sheet .qa-sayi::placeholder { color: #7D7268 !important; }',
        'body.dark-mode #qa-sheet .qa-box, body.dark-mode #home-qa-card .qa-box, body.dark-mode #home-qa-card .qa-flash { background: #2B2621 !important; border-color: #3A332D !important; }',
        'body.dark-mode #qa-sheet .qa-box.wait, body.dark-mode #home-qa-card .qa-box.wait { background: transparent !important; }',
        'body.dark-mode #qa-sheet .qa-box.wait .qa-text, body.dark-mode #home-qa-card .qa-box.wait .qa-text { color: #7D7268 !important; }',
        'body.dark-mode #qa-sheet .qa-echo, body.dark-mode #qa-sheet .qa-say { border-color: #3A332D !important; }',
        'body.dark-mode #qa-sheet .qa-btn.solid, body.dark-mode #qa-sheet .qa-chip:not(.done) { background: #806956 !important; color: #FFFFFF !important; }',
        'body.dark-mode #qa-sheet .qa-btn.line { background: transparent !important; border-color: #3A332D !important; color: #EDE7E1 !important; }',

        /* 나들이 '가까운 수유실 바로 찾기' 띠 (nursing.js) — 밤에도 연분홍 그대로였다.
           style.cssText 로 칠해서 색이 rgb(…) 로 들어가고, theme.js 는 '#' 이 없는 칸을 안 본다 */
        /* ⚠️ 위 카드 규칙(#tab-hotplace > div > div)이 더 세서 그냥 먹색 카드가 됐다 — #tab-hotplace 를 붙여 이긴다 */
        'body.dark-mode #nursing-entry, body.dark-mode #tab-hotplace #nursing-entry { background: rgba(225,29,72,0.12) !important; border-color: rgba(225,29,72,0.30) !important; box-shadow: none !important; }',
        'body.dark-mode #nursing-entry > div:first-child > div:first-child { color: #F08AA0 !important; }',
        'body.dark-mode #nursing-entry > div:first-child > div:nth-child(2) { color: #F7C9D2 !important; }',
        'body.dark-mode #nursing-entry > div:last-child { background: rgba(225,29,72,0.20) !important; color: #F7C9D2 !important; box-shadow: none !important; }',

        /* 교정 나이 창 (preterm.js #pt-sheet) — 밤에도 종이색이었다 */
        'body.dark-mode #pt-sheet { background: rgba(0,0,0,0.55) !important; }',
        'body.dark-mode #pt-sheet .pt-box { background: #221E1A !important; color: #EDE7E1 !important; }',
        'body.dark-mode #pt-sheet .pt-grab { background: #3A332D !important; }',
        'body.dark-mode #pt-sheet .pt-title, body.dark-mode #pt-sheet .pt-what b { color: #EDE7E1 !important; }',
        'body.dark-mode #pt-sheet .pt-sub, body.dark-mode #pt-sheet .pt-label, body.dark-mode #pt-sheet .pt-what div, body.dark-mode #pt-sheet .pt-consent, body.dark-mode #pt-sheet .pt-off { color: #9A8E84 !important; }',
        'body.dark-mode #pt-sheet .pt-foot { color: #7D7268 !important; }',
        'body.dark-mode #pt-sheet .pt-what, body.dark-mode #pt-sheet .pt-what div { border-color: #3A332D !important; }',
        'body.dark-mode #pt-sheet input[type=date] { background: #2B2621 !important; border-color: #3A332D !important; color: #EDE7E1 !important; color-scheme: dark; }',
        'body.dark-mode #pt-sheet .pt-consent { background: #2B2621 !important; border-color: #3A332D !important; }',
        'body.dark-mode #pt-sheet .pt-go { background: #806956 !important; color: #FFFFFF !important; }',

        /* 할머니 · 시터 폰 홈 (grandhome.js) — 카드는 흰색으로 박혀 있고 제목은 밤 변수(밝은 글씨)라 '꿈이 사진' 이 안 보였다 */
        'body.dark-mode .gh-card { background: #221E1A !important; box-shadow: none !important; border: 1px solid #3A332D; }',
        'body.dark-mode .gh-ph { background: #2B2621 !important; }',
        'body.dark-mode .gh-empty, body.dark-mode .gh-sub { color: #9A8E84 !important; }',
        'body.dark-mode .gh-more, body.dark-mode .gh-toggle { background: #2B2621 !important; border-color: #3A332D !important; color: #EDE7E1 !important; }',

        /* 기저귀 '어떤 색깔인가요?' 칸 — 고르기 전 상태 (고르면 script.js 가 칸마다 제 색을 !important 로 칠한다) */
        /* ⚠️ style.css 의 예전 다크 규칙(body.dark-mode #tracker-sheet-body button { color: #fff })이 더 세서 글씨가 흰색이었다 — 같은 #id 를 붙여 이긴다 */
        'body.dark-mode button[onclick*="selectTrackerBtn"]:not(.btn-main), body.dark-mode #tracker-sheet-body button[onclick*="selectTrackerBtn"]:not(.btn-main)' +
        ' { background: #2B2621 !important; color: #C4B8AE !important; }',

        /* 홈 '09:25쯤 다시 졸려할 거예요' (sleepwindow.js) — 바탕을 자바스크립트가 칠해서(rgb) theme.js 밤 색이 못 따라갔다.
           밤 화면에서 이 칸만 하얗게 떴다 (12/16 캡처). 고른 칸과 같은 보라 물빛 · 오래 깨어 있으면 금빛 */
        'body.dark-mode #now-sleepy { background: rgba(155,147,232,0.12) !important; box-shadow: inset 0 0 0 1px rgba(155,147,232,0.22) !important; }',
        'body.dark-mode #now-sleepy .sw-t, body.dark-mode #now-sleepy .sw-b { color: #C9C3F5 !important; }',
        'body.dark-mode #now-sleepy[data-state="late"] { background: rgba(214,170,90,0.12) !important; box-shadow: inset 0 0 0 1px rgba(214,170,90,0.24) !important; }',
        'body.dark-mode #now-sleepy[data-state="late"] .sw-t, body.dark-mode #now-sleepy[data-state="late"] .sw-b { color: #E3BE78 !important; }',

        /* 수면 기록 창 '총 10시간 50분 잤어요' — style.css 예전 다크 규칙(#tracker-sheet-body div[style*="color"])이 글씨만 하얗게 바꾸고
           바탕은 연보라 그대로라 글씨가 안 보였다 (12/16 캡처). #id 둘로 그 규칙을 이긴다 */
        'body.dark-mode #tracker-sheet-body #v-sleep-total-text { background: rgba(155,147,232,0.16) !important; color: #C9C3F5 !important; }',
        'body.dark-mode #tracker-sheet-body #v-sleep-total-text[data-state="err"] { background: rgba(229,115,115,0.14) !important; }',
        'body.dark-mode #tracker-sheet-body #v-sleep-total-text[data-state="err"] span { color: #FF9E9E !important; }',
        /* 같은 창의 재우기 소리 줄 — theme.js 가 연보라를 남색 덩어리로 바꿨다. 위 칸과 같은 물빛으로 */
        'body.dark-mode #tracker-sheet-body #sleep-sound-row { background: rgba(155,147,232,0.12) !important; }',
        'body.dark-mode #tracker-sheet-body #sleep-sound-row span { color: #C9C3F5 !important; }'
    ].join('\n');

    /* ---------- 사진으로 굽는 건 늘 낮 색 ----------
       ⚠️ 밤 화면에서 '사진으로 저장' 을 누르면 저장한 사진까지 어두운 판으로 구워졌다
          (굽는 판이 body 에 붙는 순간 theme.js 가 밤 색으로 칠하고, 위 밤 규칙도 걸렸다).
          가족에게 보내고 간직하는 사진은 낮 색으로 만든 것이다.
       html2canvas 가 문서를 복사해서 그리는 순간(onclone) 그 복사본에서만 밤을 걷어 낸다 — 지금 화면은 그대로.
       html2canvas 는 <head> 의 async 스크립트라 이 파일보다 늦게 올 수 있다 — 오는 순간 감싼다 */
    function dayClone(doc) {
        if (!document.body || !document.body.classList.contains('dark-mode')) return;   // 낮이면 할 일 없다
        try {
            doc.documentElement.classList.remove('night');
            if (doc.body) doc.body.classList.remove('dark-mode');
            var s = doc.getElementById('night-css');
            if (s && s.parentNode) s.parentNode.removeChild(s);
            if (typeof window.themePaintDay === 'function') window.themePaintDay(doc.body || doc.documentElement);
            /* ⚠️ html2canvas 는 복사본의 style 을 한 번 다시 써 둔다 ('background: rgb(255, 255, 255);' 꼴 — 낮 사진).
                  themePaintDay 가 원래 글자('background:#FFFFFF')를 그대로 되돌려 놓으면 index.html 의 카드 규칙
                  (div[style*="background:#FFFFFF"] → 그림자 · 테두리)이 다시 걸려, 밤에 구운 사진에만 흰 칸 안쪽에
                  회색 테가 생겼다 (이번 주 한 장 · 백일 한 장 · 이달의 자람 … 빌드 301). 낮 사진처럼 한 번 다시 써 둔다 */
            var painted = (doc.body || doc.documentElement).querySelectorAll('[data-theme-src]');
            for (var i = 0; i < painted.length; i++) painted[i].style.cssText = painted[i].style.cssText;
        } catch (e) {}
    }
    function wrapShot(f) {
        if (typeof f !== 'function' || f.__day) return f;
        var w = function (el, opt) {
            var o = {}, k;
            opt = opt || {};
            for (k in opt) if (Object.prototype.hasOwnProperty.call(opt, k)) o[k] = opt[k];
            var mine = opt.onclone;
            o.onclone = function (doc) {
                dayClone(doc);
                if (typeof mine === 'function') return mine.apply(this, arguments);
            };
            return f.call(this, el, o);
        };
        w.__day = true;
        return w;
    }
    (function () {
        var cur = wrapShot(window.html2canvas);
        try {
            Object.defineProperty(window, 'html2canvas', {
                configurable: true, enumerable: true,
                get: function () { return cur; },
                set: function (f) { cur = wrapShot(f); }
            });
        } catch (e) {}
    })();

    /* ---------- 밤 화면 손질 (예전 다크 규칙들 뒤에 붙인다) ---------- */
    function css() {
        if (document.getElementById('night-css')) return;
        var s = document.createElement('style');
        s.id = 'night-css';
        s.textContent = CSS;
        document.body.appendChild(s);
    }

    function boot() {
        apply();
        css();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    window.addEventListener('load', function () { apply(); });

    // 밤에만 — 시간이 바뀌면 따라간다
    setInterval(function () { if (mode() === 'auto') apply(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) apply(); });

    /* ---------- 설정 '화면' ---------- */
    window.nightMode = mode;
    window.setNightMode = function (m) {
        if (m !== 'on' && m !== 'auto') m = 'off';
        try { localStorage.setItem(KEY, m); } catch (e) {}
        var on = apply();
        if (typeof window.renderSettingsTab === 'function') { try { window.renderSettingsTab(); } catch (e) {} }
        if (typeof window.showToast === 'function') {
            window.showToast(m === 'on' ? '밤 화면으로 바꿨어요' : m === 'auto' ? (on ? '밤에만 어둡게 — 지금은 밤 화면이에요' : '밤에만 어둡게 — 저녁 9시부터 바뀌어요') : '밝은 화면으로 바꿨어요');
        }
    };
})();

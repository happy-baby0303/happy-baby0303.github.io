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
        ' body.dark-mode .ai-matrix-container, body.dark-mode #tab-hotplace > div > div, body.dark-mode #now-status-card, body.dark-mode .bottom-sheet-content,' +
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
        'body.dark-mode .sos-close-btn { background: #2B2621 !important; color: #EDE7E1 !important; }'
    ].join('\n');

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

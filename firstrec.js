/* ============================================================
   배냇함 — 첫 기록 (firstrec.js · 빌드 354)

   처음 온 집 16곳 중 7곳이 맘마 · 기저귀 · 잠 기록을 하나도 안 남겼다 (숫자 보기).
   첫날 길을 따라가 보니 기록 단추를 한 번도 안 지나갔다.
     가입 → 이름 · 생일 · 먹는 것 → 누구 폰인가요 → 첫 담기 (사진 · 소리 · 스무 살 편지) → 끝나면 배냇함 탭.
     '그냥 둘러볼게요' 로 홈에 와도 '지금 꿈이' 는 기록 없음 · 기록 없음 · 기록 없음,
     그 아래 '오늘 하루' 띠는 없음 · 없음 · 없음. 적으면 무엇이 생기는지 말해 주는 곳이 없었다.
   그리고 처음 남기는 맘마는 대개 '아까 먹인 것' 인데, 맘마 창은 지금 시각으로 열린다 (바퀴를 돌려야 한다).

   이제
     '지금 꿈이' — 기록이 하나도 없으면 세 칸 대신
         마지막 맘마는 언제였어요?
         [방금] [30분 전] [1시간 전] [2시간 전]      → 맘마 창이 그 시각으로 열린다
         하루이틀 적으면 다음 맘마 때가 여기에 떠요   (alarminfo.js usualGap — 낮 간격 다섯 번 · 빌드 353 '다음 21:00쯤')
     '오늘 하루' 띠 — 기록이 하나도 없으면 접어 둔다 (첫 기록을 남기면 다시 보인다)
     첫 기록을 남기면 짝꿍 카드를 바로 다시 본다 — '아빠 폰엔 이렇게 떠요' 에 방금 적은 맘마가 뜬다
       (partnercard.js 는 3.5 · 8 · 15 · 30초 뒤와 화면이 다시 켜질 때만 봐서, 첫 기록을 남겨도 다음에 열 때까지 안 떴다)
     첫 담기 첫 화면 '그냥 둘러볼게요' → '맘마 기록부터 할게요' (태어난 아기 · 기록이 없을 때 · firstfill.js)
       누르면 홈 '지금 꿈이' 로 데려가서 이 칸을 한 번 짚어 준다

   ⚠️ 예정일을 넣은 집 (배 속 아기) · 할머니 · 시터 선생님 폰에는 안 띄운다.
   ⚠️ 초대받아 막 들어온 폰은 가족방 기록이 서버에서 오기 전에 잠깐 '기록 없음' 이다 — 3분 동안은 서버 사본을 받은 뒤에만 본다.
   ⚠️ 저장 코드는 안 고친다. 창을 연 뒤 시간 바퀴와 숨은 칸(v-tracker-year · custom-date · time)만 그 시각으로 맞춘다.
   index.html 에서 partnercard.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__firstRecOn) return;
    window.__firstRecOn = true;

    var MIN = 60000;
    var CHIPS = [[0, '방금'], [30, '30분 전'], [60, '1시간 전'], [120, '2시간 전']];

    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function pad(n) { return String(n).padStart(2, '0'); }
    function todayKey() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function recCount() {
        try { var a = JSON.parse(get('tosil_tracker_records') || '[]'); return Array.isArray(a) ? a.length : 0; } catch (e) { return 0; }
    }
    /* 태어난 아기 — 예정일(오늘보다 뒤)을 넣은 집은 아니다 (firstfill.js unborn 과 같은 셈) */
    function born() { var s = get('tosil_startDate'); return !!s && s <= todayKey(); }
    function helper() { return get('tosil_role_locked') === 'viewer' || get('user_role') === 'senior'; }
    function justJoined() {
        var j = Number(get('tosil_joined_at') || 0);
        return j > 0 && Date.now() - j < 3 * MIN && window._trkServerArr === undefined;
    }
    function fresh() {
        return !!get('tosil_babyName') && born() && !helper() && !justJoined() && recCount() === 0;
    }
    window.firstRecFresh = function () { try { return fresh(); } catch (e) { return false; } };

    /* ---------- 칸 ---------- */
    function css() {
        if (document.getElementById('fr-css')) return;
        var s = document.createElement('style');
        s.id = 'fr-css';
        s.textContent =
            'body.fr-fresh #tracker-stats-container{display:none !important;}' +
            '#now-status-card.fr-on .fr-cols{display:none !important;}' +
            '.fr-q{font-size:15px;font-weight:800;color:var(--text-m,#4A413C);letter-spacing:-0.3px;}' +
            '.fr-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:12px 0 10px;}' +
            '.fr-chip{padding:11px 0;border-radius:12px;border:1px solid var(--border);background:var(--bg-card);font-family:inherit;' +
                'font-size:13.5px;font-weight:800;color:var(--text-m,#4A413C);cursor:pointer;text-align:center;white-space:nowrap;letter-spacing:-0.3px;}' +
            '.fr-chip:active{background:var(--bg-sub);}' +
            '.fr-why{font-size:12px;font-weight:700;color:var(--text-sub,#8A7F76);line-height:1.55;word-break:keep-all;}' +
            '@keyframes frPulse{0%{box-shadow:0 0 0 0 rgba(127,119,221,0.38);}100%{box-shadow:0 0 0 14px rgba(127,119,221,0);}}' +
            '#now-status-card.fr-pulse{animation:frPulse 1.1s ease-out 2;}';
        document.head.appendChild(s);
    }
    /* '지금 꿈이' 세 칸 줄 (맘마 · 기저귀 · 수면) — 이름표가 없어서 맘마 칸에서 거슬러 찾는다 */
    function colsRow() {
        var f = document.getElementById('now-feed');
        var row = f && f.parentElement && f.parentElement.parentElement;
        return (row && row.parentElement && row.parentElement.id === 'now-status-card') ? row : null;
    }
    function guideHTML() {
        return '<div class="fr-q">마지막 맘마는 언제였어요?</div>' +
            '<div class="fr-chips">' + CHIPS.map(function (c) {
                return '<button type="button" class="fr-chip" onclick="window.firstRecAt(' + c[0] + ')">' + c[1] + '</button>';
            }).join('') + '</div>' +
            '<div class="fr-why">하루이틀 적으면 다음 맘마 때가 여기에 떠요</div>';
    }

    var was = null;   // 지난번에 '기록 없음' 이었나 — 첫 기록을 남긴 순간을 안다
    function paint() {
        var card = document.getElementById('now-status-card');
        if (!card || !document.body) return;
        css();
        var row = colsRow();
        if (row) row.classList.add('fr-cols');
        var on = fresh();
        document.body.classList.toggle('fr-fresh', on);
        card.classList.toggle('fr-on', on && !!row);
        var g = document.getElementById('fr-guide');
        if (on && row) {
            if (!g) {
                g = document.createElement('div');
                g.id = 'fr-guide';
                g.innerHTML = guideHTML();
                card.insertBefore(g, row);
            }
        } else if (g) g.remove();
        if (was === true && !on) firstDone();
        was = on;
    }
    window.paintFirstRec = paint;

    /* 첫 기록을 남겼다 — 짝꿍 카드 ('아빠 폰엔 이렇게 떠요' 에 방금 적은 맘마) */
    function firstDone() {
        setTimeout(function () {
            try { if (typeof window.refreshPartnerCard === 'function') window.refreshPartnerCard(true); } catch (e) {}
        }, 700);
    }

    /* ---------- 그 시각으로 맘마 창 ---------- */
    window.firstRecAt = function (minsAgo) {
        if (typeof window.openTrackerSheet !== 'function') return;
        var ago = Math.max(0, Number(minsAgo) || 0), at = Date.now() - ago * MIN;
        window.openTrackerSheet('feed');
        if (ago > 0) presetTime(at, 0);
    };
    /* 바퀴는 창이 뜨고 80ms 뒤에 생긴다 (script.js buildDrum · timewheel.js). 생기면 그 시각으로 돌리고 숨은 칸도 같이 —
       w.set 은 onChange 를 안 불러서 숨은 칸이 저절로 안 바뀐다. 저장은 숨은 칸을 읽는다 */
    function presetTime(at, tries) {
        var ids = ['picker-month', 'picker-day', 'picker-hour', 'picker-minute'];
        var els = ids.map(function (id) { return document.getElementById(id); });
        var ready = els.every(function (e) { return e && e.__wheel; });
        if (!ready) {
            if (tries < 25) setTimeout(function () { presetTime(at, tries + 1); }, 60);
            return;
        }
        var d = new Date(at), y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
        try {
            els[0].__wheel.set(m);
            els[1].__wheel.setRange(1, new Date(y, m, 0).getDate(), day);
            els[2].__wheel.set(d.getHours());
            els[3].__wheel.set(d.getMinutes());
        } catch (e) { console.warn('[첫 기록] 시간 바퀴 맞추기 실패', e); }
        var yI = document.getElementById('v-tracker-year'), dI = document.getElementById('v-tracker-custom-date'), tI = document.getElementById('v-tracker-time');
        if (yI) yI.value = String(y);
        if (dI) dI.value = y + '-' + pad(m) + '-' + pad(day);
        if (tI) tI.value = pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    /* ---------- 첫 담기에서 '맘마 기록부터 할게요' ---------- */
    window.firstRecFocus = function () {
        try {
            var nav = document.getElementById('nav-home');
            if (nav && !nav.classList.contains('active') && typeof window.switchTab === 'function') window.switchTab('home', nav);
        } catch (e) {}
        paint();
        setTimeout(function () {
            var card = document.getElementById('now-status-card');
            if (!card) return;
            try { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
            card.classList.remove('fr-pulse');
            void card.offsetWidth;
            card.classList.add('fr-pulse');
            setTimeout(function () { card.classList.remove('fr-pulse'); }, 2600);
        }, 150);
    };

    /* ---------- 언제 다시 보나 ----------
       '지금 꿈이' 를 다시 그릴 때마다 (기록 저장 · 짝꿍 기록 받기 · 시계) — script.js updateNowStatusCard 를 감싼다 */
    function hook() {
        var o = window.updateNowStatusCard;
        if (typeof o !== 'function') return false;
        if (o.__fr) return true;
        var w = function () {
            var out = o.apply(this, arguments);
            try { paint(); } catch (e) { console.warn('[첫 기록]', e); }
            return out;
        };
        Object.keys(o).forEach(function (k) { try { w[k] = o[k]; } catch (e) {} });
        w.__fr = true;
        window.updateNowStatusCard = w;
        return true;
    }
    function boot() {
        var n = 0;
        (function tryHook() { if (!hook() && ++n < 40) setTimeout(tryHook, 250); })();
        [0, 1200, 4000].forEach(function (t) { setTimeout(function () { try { paint(); } catch (e) {} }, t); });
        document.addEventListener('visibilitychange', function () { if (!document.hidden) { try { paint(); } catch (e) {} } });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

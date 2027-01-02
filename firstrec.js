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
   빌드 357 — 첫 주 (가입 2~7일째). 첫 기록을 남긴 뒤에도 무엇이 생기는지 · 얼마나 남았는지 몰랐다.
     '지금 꿈이' 세 칸 바로 밑 한 줄 (첫 기록부터 7일 동안 · 생길 게 남아 있을 때만)
         맘마를 3번 더 적으면 다음 맘마 때가 여기에 떠요      (alarminfo.js feedGapAt — 낮 간격 다섯 · 밤 간격 셋)
         잠을 이틀 더 적으면 다시 졸려할 때도 알려 드려요       (sleepwindow.js — 비슷한 시각에 깬 날 사흘)
     생기는 순간 한 번 알린다 — '다음 맘마 때가 생겼어요 · 21:05쯤' (그 줄을 한 번 짚는다) · '이제 다시 졸려할 때도 알려 드려요'
     ⚠️ 졸려할 때 칸(now-sleepy)이 떠 있으면 이 줄은 안 띄운다 — '지금 꿈이' 가 첫 화면 안에 끝나야 한다 (빌드 345)
     ⚠️ 이 줄을 한 번도 안 본 집 (예전부터 짐작이 뜨던 집) 에는 '생겼어요' 를 안 띄운다
   index.html 에서 partnercard.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__firstRecOn) return;
    window.__firstRecOn = true;

    var MIN = 60000;
    var CHIPS = [[0, '방금'], [30, '30분 전'], [60, '1시간 전'], [120, '2시간 전']];

    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function toast(m) { if (typeof window.showToast === 'function') window.showToast(m); }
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
            '.fr-week{font-size:12px;font-weight:700;color:var(--text-sub,#8A7F76);margin:12px 0 0;line-height:1.5;word-break:keep-all;text-align:center;}' +
            '.fr-week b{color:#6A61CE;font-weight:900;}' +
            '@keyframes frGlow{0%{background:rgba(127,119,221,0.28);}100%{background:rgba(127,119,221,0);}}' +
            '.fr-glow{animation:frGlow 1.6s ease-out 2;border-radius:6px;}' +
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
    window.paintFirstRec = function () { paint(); paintWeek(); };

    /* ---------- 빌드 357: 첫 주 ---------- */
    var WEEK = 7 * 24 * 60 * MIN, DAYW = ['', '하루', '이틀', '사흘'];
    function recList() { try { var a = JSON.parse(get('tosil_tracker_records') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function firstAt(list) { var m = 0; list.forEach(function (r) { var t = Number(r && r.timestamp); if (t && (!m || t < m)) m = t; }); return m; }
    function nightNow() { var h = new Date().getHours(); return h >= 21 || h < 6; }
    function hhmm(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    /* 맘마를 몇 번 더 — 다음 맘마 짐작(feedGapAt)은 낮 간격 다섯 · 밤 간격 셋이 있어야 한다 (가까운 시각 넷이면 더 일찍) */
    function feedLeft() {
        if (typeof window.feedNextGuess === 'function' && window.feedNextGuess()) return 0;
        if (typeof window.feedGapCounts !== 'function') return 0;
        var c = window.feedGapCounts() || {}, left = nightNow() ? 3 - (c.night || 0) : 5 - (c.day || 0);
        return left > 0 ? left : 0;
    }
    /* 잠을 며칠 더 — 졸려할 때(sleepyGuess)는 비슷한 시각에 깬 날이 사흘 있어야 한다. 잠이 끝난(깬) 날을 센다 */
    function sleepLeft(list) {
        if (typeof window.sleepyGuess === 'function' && window.sleepyGuess()) return 0;
        var days = {}, now = Date.now();
        list.forEach(function (r) {
            if (!r || r.type !== 'sleep') return;
            var e = Number(r.endTs) || (Number(r.amount) > 0 ? Number(r.timestamp) + Number(r.amount) * MIN : 0);
            if (e && e > now - WEEK && e <= now) { var d = new Date(e); days[d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate()] = 1; }
        });
        var left = 3 - Object.keys(days).length;
        return left > 0 ? left : 0;
    }
    function weekHTML(list) {
        var f = feedLeft();
        if (f) return (nightNow() ? '밤 맘마를 ' : '맘마를 ') + '<b>' + f + '번</b> 더 적으면 다음 맘마 때가 여기에 떠요';
        var s = sleepLeft(list);
        if (s) return '잠을 <b>' + DAYW[s] + '</b> 더 적으면 다시 졸려할 때도 알려 드려요';
        return '';
    }
    function paintWeek() {
        var card = document.getElementById('now-status-card'), row = colsRow();
        var wk = document.getElementById('fr-week');
        var list = recList(), html = '';
        if (card && row && !fresh() && list.length && born() && !helper() && Date.now() - firstAt(list) < WEEK && !document.getElementById('now-sleepy'))
            html = weekHTML(list);
        if (html) {
            css();
            set('tosil_fw_seen', '1');
            if (!wk) { wk = document.createElement('div'); wk.id = 'fr-week'; wk.className = 'fr-week hide-on-senior'; }
            if (wk.getAttribute('data-k') !== html) { wk.innerHTML = html; wk.setAttribute('data-k', html); }
            if (wk.parentNode !== row.parentNode || wk.previousElementSibling !== row) row.parentNode.insertBefore(wk, row.nextSibling);
        } else if (wk) wk.remove();
        unlocks();
    }
    /* 생기는 순간 한 번 — 이 줄을 본 적 있는 집만 */
    function unlocks() {
        if (get('tosil_fw_seen') !== '1') return;
        var fn = (typeof window.feedNextGuess === 'function') ? window.feedNextGuess() : null;
        if (fn && !fn.late && get('tosil_fw_feed') !== '1') {
            set('tosil_fw_feed', '1');
            toast('다음 맘마 때가 생겼어요 · ' + hhmm(fn.at) + '쯤');
            var nx = document.querySelector('#now-feed .ns-next');
            if (nx) { nx.classList.remove('fr-glow'); void nx.offsetWidth; nx.classList.add('fr-glow'); }
            return;
        }
        var sg = (typeof window.sleepyGuess === 'function') ? window.sleepyGuess() : null;
        if (sg && sg.at && get('tosil_fw_sleep') !== '1') {
            set('tosil_fw_sleep', '1');
            toast('이제 다시 졸려할 때도 알려 드려요');
        }
    }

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
            /* 357: 첫 주 줄은 졸려할 때 칸(sleepwindow.js · updateTrackerDashboard 뒤에 그린다)이 정해진 다음에 */
            setTimeout(function () { try { paintWeek(); } catch (e) { console.warn('[첫 주]', e); } }, 0);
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
        [0, 1200, 4000].forEach(function (t) { setTimeout(function () { try { paint(); paintWeek(); } catch (e) {} }, t); });
        document.addEventListener('visibilitychange', function () { if (!document.hidden) { try { paint(); paintWeek(); } catch (e) {} } });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

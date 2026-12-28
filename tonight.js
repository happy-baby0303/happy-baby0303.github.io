/* ============================================================
   배냇함 — 육퇴 후 둘이 5분 (tonight.js · 빌드 315)

   엄마 아빠 둘 다에게 매일 가는 알림은 육퇴 알림 하나다 (functions bedtimeReminder · remind.js).
   그런데 그 알림은 '사진 한 장' 만 말했다. 배냇함이 남들과 다른 것 — 둘 다 답해야 열리는 문답 — 은
   낮에 홈 아래쪽에서 혼자 기다렸다. 아기가 잠든 밤이 둘이 같이 쓸 수 있는 거의 유일한 때인데.

   그 집 육퇴 시각(bedtime.js가 배운 시각 · 직접 정한 시각 · 없으면 저녁 8시)부터 새벽 2시까지,
   홈 기록 단추 바로 아래에 한 장이 뜬다.
       육퇴했으면, 둘이 5분만
       ○ 오늘을 배냇함에    사진 한 장 · 목소리 · 한 줄 중 하나           [담기]
       ○ 오늘 질문          「…」 · 아빠는 벌써 답했어요               [답하기]
   둘 다 끝나면 '오늘도 둘이 남겼어요' 로 바뀐다 (✓ 두 개 · 단추 없음).

   ⚠️ 육퇴 알림을 눌러 들어오면(배냇함 탭으로 간다) 사진을 담고 홈에 오면 이 카드가 '다음은 질문' 을 보여 준다.
   ⚠️ 자정을 넘기면 그 밤은 '어제' 다 — 어제 날짜 칸과 어제 저녁부터 쓴 답으로 센다.
   ⚠️ 견주지 않는다 — 누가 먼저 · 누가 더 같은 말이 없다. 짝꿍이 먼저 답했으면 그 사실만 (문답 홈 카드와 같은 말).
   ⚠️ 닫으면 그 밤만 안 뜬다. 할머니 · 시터 선생님 폰, 태어나기 전에는 없다.
   index.html 에서 qamonth.js 다음에 로드하세요. 자리는 homelayout.js ORDER — 기록 단추 바로 아래.
   ============================================================ */
(function () {
    'use strict';
    if (window.__tonightOn) return;
    window.__tonightOn = true;

    var ID = 'home-tonight', KEY = 'tosil_tonight_hide';
    var INK = '#4A413C', GOLD = '#B98A2E';
    var SERIF = "'Gowun Batang', 'Noto Serif KR', 'Noto Serif CJK KR', serif";
    var LATE = 120;          // 새벽 2시까지
    var FALLBACK = 20 * 60;

    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function role() { var r = get('user_role'); return (r === 'mom' || r === 'dad') ? r : ''; }
    function helper() { return get('tosil_role_locked') === 'viewer' || get('user_role') === 'senior'; }
    function you() { return role() === 'dad' ? '엄마' : '아빠'; }
    function QA() { return window.QA || null; }

    /* 그 집 육퇴 시각 (분) */
    function bedMin() {
        try {
            if (typeof window.getManualBedtime === 'function') { var m = window.getManualBedtime(); if (m !== null && m >= 0) return m; }
            if (typeof window.getBedtimeMinutes === 'function') { var b = Number(window.getBedtimeMinutes()); if (isFinite(b) && b >= 0 && b < 1440) return b; }
        } catch (e) {}
        return FALLBACK;
    }
    /* 지금이 그 밤이면 { key: 그 밤의 날짜, from: 그 날 0시 } — 아니면 null */
    function night(now) {
        var d = new Date(now), m = d.getHours() * 60 + d.getMinutes(), bed = bedMin();
        // 육퇴 시각이 너무 이르거나(오후 6시 전) 늦어도 저녁 6시 ~ 새벽 2시 안에서만
        var start = Math.max(18 * 60, Math.min(bed, 23 * 60 + 30));
        if (m >= start) return { key: keyOf(d), from: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() };
        if (m < LATE) {
            var y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
            return { key: keyOf(y), from: y.getTime() };
        }
        return null;
    }

    /* ---------- 두 칸 ---------- */
    function boxDone(key) {
        try {
            if (typeof window.getDayPhotos === 'function' && (window.getDayPhotos(key) || []).length) return true;
            if (typeof window.voiceDays === 'function' && (window.voiceDays() || []).indexOf(key) > -1) return true;
            if (typeof window.noteDays === 'function' && (window.noteDays() || []).indexOf(key) > -1) return true;
        } catch (e) {}
        return false;
    }
    /* 문답 — 그 밤 기준으로 내가 답한 쪽 (그날 0시 뒤에 처음 답한 것) · 없으면 지금 쓸 질문 */
    function qaState(from) {
        var A = QA(); if (!A || !A.myKey()) return null;
        var mk = A.myKey(), yk = A.otherKey(mk), atK = A.atOf(mk), st = A.scan(), mine = 0;
        st.done.concat(st.alone).forEach(function (day) {
            var d = A.read(day), t = Date.parse(d[atK] || '');
            if (d[mk] && !isNaN(t) && t >= from && (!mine || day > mine)) mine = day;
        });
        if (mine) {
            var dm = A.read(mine);
            return { done: true, day: mine, open: !!dm[yk] };
        }
        var day = st.firstMine, d = A.read(day);
        return { done: false, day: day, q: String(A.question(day) || ''), yours: !!d[yk] };
    }
    function stateNow() {
        if (helper() || !role() || !get('tosil_babyName')) return null;
        if (typeof window.babyStage === 'function' && window.babyStage() !== 'born') return null;
        if (!get('tosil_startDate')) return null;
        var n = night(Date.now());
        if (!n || get(KEY) === n.key) return null;
        var qa = qaState(n.from);
        if (!qa) return null;
        return { key: n.key, box: boxDone(n.key), qa: qa };
    }

    /* ---------- 그리기 ---------- */
    function css() {
        if (document.getElementById('tonight-css')) return;
        var s = document.createElement('style');
        s.id = 'tonight-css';
        s.textContent =
            '#' + ID + '{background:var(--bg-card);border:1px solid var(--border);border-radius:20px;padding:17px 18px 8px;margin-bottom:16px;}' +
            '#' + ID + ' .tn-top{display:flex;align-items:center;}' +
            '#' + ID + ' .tn-h{font-family:' + SERIF + ';font-size:17px;font-weight:700;color:var(--text-m);letter-spacing:-0.3px;}' +
            '#' + ID + ' .tn-x{margin-left:auto;font-size:12.5px;font-weight:700;color:var(--text-sub);cursor:pointer;padding:4px 0 4px 10px;}' +
            '#' + ID + ' .tn-row{display:flex;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--border);}' +
            '#' + ID + ' .tn-row:first-of-type{margin-top:12px;}' +
            '#' + ID + ' .tn-tick{width:22px;height:22px;border-radius:50%;flex-shrink:0;border:1.5px solid #CBBBA6;display:flex;align-items:center;justify-content:center;font-size:12px;color:#FFF;box-sizing:border-box;}' +
            '#' + ID + ' .tn-tick.on{background:' + INK + ';border-color:' + INK + ';}' +
            '#' + ID + ' .tn-txt{flex:1;min-width:0;}' +
            '#' + ID + ' .tn-t{font-size:14.5px;font-weight:800;color:var(--text-m);}' +
            '#' + ID + ' .tn-row.on .tn-t{color:var(--text-sub);}' +
            '#' + ID + ' .tn-s{font-size:12.5px;font-weight:600;color:var(--text-sub);margin-top:2px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
            '#' + ID + ' .tn-s b{color:' + GOLD + ';font-weight:800;}' +
            '#' + ID + ' .tn-go{flex-shrink:0;padding:9px 14px;border-radius:12px;background:' + INK + ';color:#FFFDF9;font-size:13px;font-weight:800;cursor:pointer;}' +
            '#' + ID + ' .tn-go.line{background:transparent;border:1px solid var(--border);color:var(--text-m);}' +
            'body.dark-mode #' + ID + ' .tn-go:not(.line){background:#FBF8F3;color:#1E2024;}' +
            'body.dark-mode #' + ID + ' .tn-tick.on{background:#FBF8F3;border-color:#FBF8F3;color:#1E2024;}';
        document.head.appendChild(s);
    }
    function row(on, t, sub, btn) {
        return '<div class="tn-row' + (on ? ' on' : '') + '"><span class="tn-tick' + (on ? ' on' : '') + '">' + (on ? '✓' : '') + '</span>' +
            '<div class="tn-txt"><div class="tn-t">' + t + '</div><div class="tn-s">' + sub + '</div></div>' + (btn || '') + '</div>';
    }
    function cardHTML(s) {
        var Y = you(), all = s.box && s.qa.done;
        var r1 = s.box ? row(true, '오늘을 배냇함에', '담았어요')
                       : row(false, '오늘을 배냇함에', '사진 한 장 · 목소리 · 한 줄 중 하나', '<span class="tn-go" onclick="window.__tonightBox()">담기</span>');
        var r2;
        if (s.qa.done) {
            r2 = s.qa.open ? row(true, '오늘 질문', '<b>서로의 답이 열렸어요</b>', '<span class="tn-go line" onclick="window.__tonightQa(' + s.qa.day + ')">보기</span>')
                           : row(true, '오늘 질문', '답했어요 · ' + Y + '의 답을 기다려요');
        } else {
            r2 = row(false, '오늘 질문', (s.qa.yours ? '<b>' + Y + '는 벌써 답했어요</b> · ' : '') + '「' + esc(s.qa.q) + '」',
                     '<span class="tn-go" onclick="window.__tonightQa(' + s.qa.day + ')">답하기</span>');
        }
        return '<div class="tn-top"><span class="tn-h">' + (all ? '오늘도 둘이 남겼어요' : '육퇴했으면, 둘이 5분만') + '</span>' +
                '<span class="tn-x" onclick="window.__tonightHide(\'' + s.key + '\')">' + (all ? '닫기' : '오늘은 그만') + '</span></div>' +
            r1 + r2;
    }
    function paint() {
        try {
            var host = document.getElementById('tab-home'), el = document.getElementById(ID);
            var s = host ? stateNow() : null;
            if (!s) { if (el) el.remove(); return; }
            css();
            if (!el) {
                el = document.createElement('div');
                el.id = ID;
                el.className = 'hide-on-senior';
                var now = document.getElementById('now-status-card');
                while (now && now.parentNode && now.parentNode !== host) now = now.parentNode;
                if (now && now.parentNode === host) host.insertBefore(el, now.nextSibling); else host.appendChild(el);
                if (typeof window.relayoutHome === 'function') setTimeout(window.relayoutHome, 30);
            }
            var html = cardHTML(s);
            if (el.innerHTML !== html) el.innerHTML = html;
        } catch (e) { console.warn('[육퇴 후 5분]', e); }
    }
    window.refreshTonight = paint;

    window.__tonightBox = function () {
        var n = night(Date.now());
        if (typeof window.addDayPhoto === 'function') window.addDayPhoto(n ? n.key : undefined);   // 사진 고르기 (목소리 · 한 줄은 배냇함 탭에서)
        else if (typeof window.goToMemoryBox === 'function') window.goToMemoryBox();
    };
    window.__tonightQa = function (day) {
        if (typeof window.openQaSheet === 'function') window.openQaSheet(Number(day) || 1);
        else location.href = 'diary.html';
    };
    window.__tonightHide = function (key) { set(KEY, key); var el = document.getElementById(ID); if (el) el.remove(); };

    function boot() {
        if (!document.getElementById('tab-home')) return;
        setTimeout(paint, 2400);
        setInterval(function () { if (!document.hidden) paint(); }, 5 * 60000);     // 육퇴 시각이 되면 · 새벽 2시가 지나면
        document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(paint, 300); });
        window.addEventListener('diary:saved', function () { setTimeout(paint, 300); });
        window.addEventListener('focus', function () { setTimeout(paint, 300); setTimeout(paint, 2500); });   // 사진을 고르고 돌아오면 (저장이 끝난 뒤 한 번 더)
        // 배냇함 탭에서 담고 홈으로 돌아오면 바로 ✓ — 탭 바꾸기를 감싼다
        var orig = window.switchTab;
        if (typeof orig === 'function' && !orig.__tonight) {
            var wrap = function (t) { var r = orig.apply(this, arguments); if (t === 'home') setTimeout(paint, 200); return r; };
            wrap.__tonight = true;
            window.switchTab = wrap;
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.__tonightTest = { night: night, stateNow: stateNow, cardHTML: cardHTML, qaState: qaState, bedMin: bedMin };
})();

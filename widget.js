/* ============================================================
   배냇함 — 홈 화면 위젯 자료 (widget.js)

   왜 필요한가
     폰 바탕화면 위젯(앱 1.1.4 부터)은 앱 밖에서 그려진다. 기록은 사이트 안에 있다.
     그래서 기록이 바뀔 때마다 위젯이 볼 시각 몇 개만 앱 껍데기(BaenaetWidget)에 넘긴다.
       마지막 맘마 (홈 '지금 꿈이' 와 같은 규칙 — 아주 조금 먹은 건 빼고, 이유식은 넣는다)
       마지막 기저귀, 깬 때 또는 재우기 시작한 때, 아기 이름 · 태어난 날

   언제 넘기나
     · 홈 기록판이 다시 그려질 때 (기록 · 고치기 · 지우기 · 가족 기록이 들어올 때 · 재우기 시작 · 끝)
     · 앱을 내릴 때 (위젯의 '○:○○ 기준' 을 새로)
     같은 값이면 다시 안 넘긴다.

   설정 → 알림 묶음의 '바탕화면 위젯' 칸
     위젯을 아직 안 놓았고 폰이 '바탕화면에 놓기' 를 받아 줄 때만 보인다. 누르면 놓기 창이 뜬다.

   웹 · 아이폰 · 앱 1.1.3 에서는 이 폰 위젯 일은 안 한다.

   0. 가족 폰 위젯에 신호 (웹 · 아이폰 · 앱 모두, 앱 1.1.5 위젯이 받는다)
     ⚠️ 짝꿍 폰에서 남긴 기록은 이 폰에서 앱을 열어야 위젯에 들어왔다. 그 사이 위젯은 '맘마 먹은 지 5시간' 처럼 틀린 채였다.
     이 폰의 기록 요약이 바뀌면 서버 widgetPing 을 부른다 → 위젯이 놓인 가족 폰(users.widget_tokens)에 화면에 안 뜨는 데이터 푸시
     → 앱이 꺼져 있어도 위젯만 바로 바뀐다 (WidgetMessagingService · WidgetPing.merge — 더 나중 기록만 받는다)
     같은 요약은 다시 안 보낸다 (tosil_widget_ping) · 4초 모아서 한 번

   index.html 맨 아래쪽, review.js 다음에 한 줄:
     <script src="./widget.js?v=1"></script>
   ============================================================ */
(function () {
    'use strict';

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function plugin() {
        var C = window.Capacitor;
        return C && C.Plugins ? C.Plugins.BaenaetWidget : null;
    }

    /* ---------- 1. 위젯이 볼 시각들 ---------- */
    function summary() {
        var recs = [];
        try { recs = JSON.parse(lsGet('tosil_tracker_records')) || []; } catch (e) {}
        var birth = 0, m = /^(\d{4})-(\d{2})-(\d{2})/.exec(lsGet('tosil_startDate') || '');
        if (m) birth = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
        var days = birth ? Math.floor((Date.now() - birth) / 86400000) : 9999;
        // script.js latestMeal 과 같은 기준: 모유 몇 분 · 분유 몇 ml 아래는 '맘마' 로 안 센다
        var minFormula = days <= 30 ? 10 : (days <= 100 ? 20 : 40);
        var minBreast = days <= 30 ? 2 : (days <= 100 ? 3 : 5);
        var feed = 0, diaper = 0, limit = Date.now() + 5 * 60000;
        recs.forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (!t || t > limit) return;
            if (r.type === 'feed') {
                var ok = r.subType === '이유식' ||
                    (parseInt(r.amount, 10) || 0) >= (r.subType === '모유' ? minBreast : minFormula);
                if (ok && t > feed) feed = t;
            } else if (r.type === 'diaper' && t > diaper) diaper = t;
        });
        // 깬 때 · 자는 중은 홈 기록판이 셈해 둔 것을 그대로 쓴다 (script.js updateTrackerDashboard)
        var sleep = Number(window._activeSleepStart) || 0;
        var wake = sleep ? 0 : (Number(window._lastWakeTime) || 0);
        return { baby: String(window.currentBabySuffix || ''), name: lsGet('tosil_babyName') || '',
                 birth: birth, feed: feed, diaper: diaper, wake: wake, sleep: sleep };
    }

    /* ---------- 0. 가족 폰 위젯에 신호 (웹 · 아이폰 · 앱 모두) ---------- */
    var PING = 'tosil_widget_ping', pingTimer = null;
    function ping() {
        var code = lsGet('family_sync_code');
        if (!code || typeof window.httpsCallable !== 'function' || !window.functions || !(window.auth && window.auth.currentUser)) return;
        var s;
        try { s = summary(); } catch (e) { return; }
        if (!s.feed && !s.diaper && !s.sleep && !s.wake) return;
        var key = JSON.stringify([code, s.baby, s.feed, s.diaper, s.sleep, s.wake]);
        if (key === lsGet(PING)) return;
        try { localStorage.setItem(PING, key); } catch (e) {}
        try {
            window.httpsCallable(window.functions, 'widgetPing')({ syncCode: code, w: s, excludeToken: lsGet('fcm_token') || '' })
                .catch(function () { try { localStorage.removeItem(PING); } catch (e) {} });   // 못 보냈으면 다음에 다시
        } catch (e) {}
    }
    function pingSoon() { clearTimeout(pingTimer); pingTimer = setTimeout(ping, 4000); }
    function hookPing() {
        var f = window.updateTrackerDashboard;
        if (typeof f !== 'function' || f.__ping) return false;
        window.updateTrackerDashboard = function () {
            var r = f.apply(this, arguments);
            pingSoon();
            return r;
        };
        for (var k in f) { try { window.updateTrackerDashboard[k] = f[k]; } catch (e) {} }   // __widget 표시도 넘긴다
        window.updateTrackerDashboard.__ping = true;
        return true;
    }
    if (!hookPing()) {
        var pt = 0, piv = setInterval(function () { if (hookPing() || ++pt > 40) clearInterval(piv); }, 500);
    }

    if (!/BaenatApp/i.test(navigator.userAgent || '')) return;          // 앱 껍데기가 아니면 여기까지
    if (!plugin()) return;                                               // 1.1.3 이하

    /* 위젯이 놓인 폰만 가족 기록 신호를 받게 알림 주소를 적어 둔다 (native.js) */
    function syncToken() {
        var p = plugin();
        if (!p || typeof p.status !== 'function' || typeof p.ping !== 'function') return;   // 신호 받는 곳은 1.1.5 부터
        if (typeof window.baenaetWidgetToken !== 'function') return;
        p.status().then(function (st) { window.baenaetWidgetToken(!!(st && st.widgets > 0)); }).catch(function () {});
    }
    setTimeout(syncToken, 6000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(syncToken, 2000); });

    var last = '', timer = null;
    function push(force) {
        var s;
        try { s = summary(); } catch (e) { return; }
        var key = JSON.stringify(s);
        if (!force && key === last) return;
        last = key;
        try { plugin().update(s).catch(function () {}); } catch (e) {}
    }
    function soon() { clearTimeout(timer); timer = setTimeout(push, 600); }

    function hookDashboard() {
        var f = window.updateTrackerDashboard;
        if (typeof f !== 'function' || f.__widget) return false;
        window.updateTrackerDashboard = function () {
            var r = f.apply(this, arguments);
            soon();
            return r;
        };
        window.updateTrackerDashboard.__widget = true;
        return true;
    }
    if (!hookDashboard()) {
        var tries = 0, iv = setInterval(function () { if (hookDashboard() || ++tries > 40) clearInterval(iv); }, 500);
    }
    setTimeout(push, 2500);   // 처음 열 때 한 번
    document.addEventListener('visibilitychange', function () { if (document.hidden) push(true); });

    /* ---------- 2. 설정 → 알림 묶음의 '바탕화면 위젯' 칸 ---------- */
    var CARD_ID = 'widget-card';
    var CARD = 'display:flex; align-items:center; gap:14px; background:var(--bg-card); padding:18px 20px; border-radius:16px; ' +
               'border:1px solid var(--border); margin-bottom:12px; box-sizing:border-box; width:100%; cursor:pointer;';

    function toast(msg) { if (typeof window.showToast === 'function') window.showToast(msg); }

    function paintCard() {
        var P = plugin();
        if (!P || typeof P.status !== 'function') return;
        P.status().then(function (st) {
            var old = document.getElementById(CARD_ID);
            var want = st && st.canPin && !st.widgets;
            if (!want) { if (old) old.remove(); return; }
            var host = document.getElementById('tab-settings');
            if (old || !host) return;
            var c = document.createElement('div');
            c.id = CARD_ID;
            c.className = 'bnh-settings-card';
            c.style.cssText = CARD;
            c.innerHTML =
                '<svg class="bn-ico" width="26" height="26" aria-hidden="true"><use href="#bn-phone"/></svg>' +   // ⚠️ 예전엔 📱 이모지
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:15px; font-weight:900; color:var(--text-m);">바탕화면 위젯</div>' +
                    '<div style="font-size:12px; font-weight:600; color:var(--text-sub); margin-top:2px; word-break:keep-all;">' +
                        '맘마 · 기저귀 · 잠 시간을 바탕화면에서 봐요</div>' +
                '</div>' +
                '<div style="font-size:13px; font-weight:800; color:#7F77DD; flex-shrink:0;">놓기 ›</div>';
            c.onclick = function () {
                P.pin().then(function (r) {
                    if (!r || !r.ok) { toast('바탕화면을 길게 누른 뒤 \'위젯\'에서 배냇함을 골라 주세요'); return; }
                    push(true);
                    setTimeout(paintCard, 4000);   // 놓았으면 이 칸은 사라진다
                }).catch(function () {});
            };
            host.appendChild(c);   // settingscards.js 가 알림 묶음으로 옮긴다
        }).catch(function () {});
    }

    var _render = window.renderSettingsTab;
    window.renderSettingsTab = function () {
        var out = typeof _render === 'function' ? _render.apply(this, arguments) : undefined;
        paintCard();
        return out;
    };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) paintCard(); });
})();

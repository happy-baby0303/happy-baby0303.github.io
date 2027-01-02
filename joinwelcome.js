/* ============================================================
   배냇함 — 초대받아 들어온 폰의 첫 화면 (joinwelcome.js · 빌드 360)

   왜
     초대장은 "꿈이 지금 어떤지, 아빠 폰에서도 봐요 · 마지막 맘마 · 다음 맘마 때 · 졸려할 때가 바로 떠요" 였다.
     그런데 들어와서 엄마 · 아빠를 고르자마자 뜨는 건 첫 담기("3분이면 첫 세 가지를 담을 수 있어요")였다.
     약속한 걸 보여 주기 전에 숙제부터 줬다. 닫으면 홈엔 알림 카드 · '지금 같이 있어요?' 카드가 쌓였고,
     안드로이드 브라우저엔 '앱으로 받아 두세요' 창이 또 떴다.
     짝꿍 폰에 알림이 안 켜지면 '다음 맘마 때 · 부탁 · 교대' 가 그 폰으로 안 간다. 그러면 들어와 놓고 다시 안 연다
     (숫자 보기: 기록하는 아홉 집 중 짝꿍이 들어온 집은 한 집이었다 — 빌드 322 때).

   하는 일 — 엄마 · 아빠를 고른 직후 한 장
     1. 지금 꿈이 — 맘마 · 잠 · 기저귀. 엄마 폰과 같은 기록이 벌써 와 있다는 걸 바로 본다
     2. 이 폰으로 하는 것 — 같이 적기 · 교대 · 알림
     3. 알림 한 걸음 — 이 폰에서 되는 길 하나만
          아이폰 사파리 → 홈 화면에 두기 (iosguide.js — 홈 화면 배냇함에서 카카오로 시작하면 이 가족방으로 바로 온다)
          그 밖 → 알림 켜기 (누른 그 자리에서 묻는다 · pushcheck.js askPush)
     첫 담기는 다음 날(firstfill.js), '앱으로 받아 두세요'(keepapp.js)는 다음에 열 때.

   ⚠️ 초대장에 실려 온 질문이 있으면 그 질문이 먼저다 (partnercard.js partnerJoinQaPending) — 닫힌 뒤에 뜬다
   ⚠️ 할머니 · 시터 선생님 폰엔 없다 (도우미 화면은 따로 맞이한다)
   ⚠️ 들어온 지 사흘이 지났으면 안 띄운다 (예전 판에서 들어온 폰에 뒤늦게 '들어왔어요' 는 어색하다)
   index.html 에서 partnercard.js · iosguide.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__joinWelcomeOn) return;
    window.__joinWelcomeOn = true;

    var ID = 'join-welcome';
    var DONE = 'tosil_join_welcome';   // 본 때 (숫자) — keepapp.js · firstfill.js 가 '막 들어온 날' 을 가린다
    var MIN = 60000, HOUR = 3600000, DAY = 86400000;
    var INK = '#4A413C', PURPLE = '#7F77DD';

    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function toast(m) { try { if (typeof window.showToast === 'function') window.showToast(m); } catch (e) {} }
    function helper() { return get('tosil_role_locked') === 'viewer' || get('user_role') === 'senior'; }
    function role() { var r = get('user_role'); return (r === 'mom' || r === 'dad') ? r : ''; }
    function you() { return role() === 'mom' ? '아빠' : (role() === 'dad' ? '엄마' : '짝꿍'); }
    function call(j) {
        try { if (typeof window.babyCall === 'function') return window.babyCall(j || ''); } catch (e) {}
        return (get('tosil_babyName') || '우리 아기') + (j || '');
    }
    function home() {
        try { if (typeof window.babyHome === 'function') { var h = window.babyHome(get('tosil_babyName')); if (h) return h; } } catch (e) {}
        return '우리 아기네';
    }
    function hm(t) { var d = new Date(t); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
    function ago(t) {
        var m = Math.max(0, Math.floor((Date.now() - t) / MIN));
        if (m < 1) return '방금';
        if (m < 60) return m + '분 전';
        var h = Math.floor(m / 60), r = m % 60;
        return h >= 24 ? Math.floor(h / 24) + '일 전' : h + '시간' + (r ? ' ' + r + '분' : '') + ' 전';
    }
    function dur(ms) {
        var m = Math.max(0, Math.floor(ms / MIN)), h = Math.floor(m / 60), r = m % 60;
        return h ? h + '시간' + (r ? ' ' + r + '분' : '') : m + '분';
    }
    function where() {
        try { if (typeof window.pushWhere === 'function') return window.pushWhere(); } catch (e) {}
        return 'none';
    }

    /* ---------- 지금 꿈이 (홈 '지금 꿈이' 카드와 같은 셈 · handnote.js feedNextGuess · sleepwindow.js sleepyGuess) ---------- */
    function records() { try { return JSON.parse(get('tosil_tracker_records')) || []; } catch (e) { return []; } }
    function statusRows() {
        var now = Date.now(), feed = 0, diaper = 0, woke = 0, latest = 0;
        records().forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (!t || t > now + 5 * MIN) return;
            if (t > latest) latest = t;
            if (r.type === 'feed' && t > feed) feed = t;
            if (r.type === 'diaper' && t > diaper) diaper = t;
            var e = Number(r.endTs || 0);
            if (r.type === 'sleep' && e && e <= now + 5 * MIN && e > woke) woke = e;
        });
        var out = [];
        if (feed && now - feed < 24 * HOUR) {
            var fn = (typeof window.feedNextGuess === 'function') ? window.feedNextGuess() : null;
            out.push(['bn-bottle', '맘마', ago(feed) + (fn ? (fn.late ? ' · 먹을 때가 지났어요' : ' · 다음 ' + hm(fn.at) + '쯤') : '')]);
        }
        var st = Number(get('tosil_sleep_start') || 0);
        if (st && st <= now) out.push(['bn-moon', '잠', '자는 중 · ' + dur(now - st) + '째']);
        else if (woke && now - woke < 24 * HOUR) {
            var g = (typeof window.sleepyGuess === 'function') ? window.sleepyGuess() : null, when = '';
            if (g && g.at) when = (g.state === 'late' || g.at <= now) ? ' · 지금쯤 ' + (g.night ? '밤잠 들 때' : '졸려할 때')
                                                                     : ' · ' + hm(g.at) + '쯤 ' + (g.night ? '밤잠 들 때' : '졸려할 때');
            out.push(['bn-moon', '잠', '깬 지 ' + dur(now - woke) + when]);
        }
        if (diaper && now - diaper < 24 * HOUR) out.push(['bn-diaper', '기저귀', ago(diaper)]);
        return { rows: out, latest: latest };
    }

    /* ---------- 그리기 ---------- */
    function ico(id) { return '<svg class="bn-ico" width="20" height="20" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
    function cta(w) {
        if (w === 'ios-tab') return { t: '홈 화면에 두고 알림 받기', note: '아이폰은 홈 화면에 둔 배냇함에만 알림이 와요', act: 'guide' };
        if (w === 'ask') return { t: '알림 켜기', note: '', act: 'push' };   // 무엇이 오는지는 바로 위 '알림' 줄에 있다 (같은 말 두 번 안 쓴다)
        return { t: '시작하기', note: '', act: 'close' };
    }
    function pushBadge(w) {
        if (w === 'ok') return '<b class="jw-on">켜져 있어요</b>';
        if (w === 'ios-tab') return '<b class="jw-off">사파리에선 안 와요</b>';
        if (w === 'denied') return '<b class="jw-off" role="button" onclick="window.__joinWelcomeFix()">막혀 있어요 · 켜는 법 ›</b>';
        if (w === 'none') return '<b class="jw-off">이 브라우저에선 안 와요</b>';
        return '<b class="jw-off">아직 꺼져 있어요</b>';
    }
    function html() {
        var s = statusRows(), w = where(), c = cta(w), Y = you();
        var stat = s.rows.length
            ? s.rows.map(function (r) {
                return '<div class="jw-r"><span class="jw-k">' + ico(r[0]) + r[1] + '</span><span class="jw-v">' + esc(r[2]) + '</span></div>';
              }).join('')
            : '<div class="jw-empty">아직 남긴 기록이 없어요. 둘 중 누가 적어도 두 폰에 같이 떠요</div>';
        var feats = [
            ['bn-bottle', '같이 적기', '맘마 · 잠을 적으면 ' + Y + ' 폰에도 바로 떠요', ''],
            ['bn-baton', '교대', "나갈 땐 '밖에 있어요', 들어갈 땐 '교대할게요'", ''],
            ['bn-bell', '알림', '다음 맘마 때 · ' + Y + ' 부탁이 이 폰으로 와요', pushBadge(w)]
        ];
        return '<div class="jw-card">' +
            '<div class="jw-top">' +
                '<img src="./box.webp" alt="" width="84" height="66" class="jw-box">' +
                '<div class="jw-title serif-display">' + esc(home()) + ' 가족방에<br>들어왔어요</div>' +
                '<div class="jw-lead">' + esc(Y) + ' 폰과 같은 기록이 이 폰에도 바로 보여요</div>' +
            '</div>' +
            '<div class="jw-now">' +
                '<div class="jw-now-h"><span>지금 ' + esc(call('')) + '</span>' + (s.latest ? '<em>마지막 기록 ' + hm(s.latest) + '</em>' : '') + '</div>' +
                stat +
            '</div>' +
            '<div class="jw-lab">이 폰으로 하는 것</div>' +
            '<div class="jw-feats">' + feats.map(function (f) {
                return '<div class="jw-f"><span class="jw-fi">' + ico(f[0]) + '</span><div class="jw-ft"><div class="jw-fk">' + f[1] + (f[3] ? ' ' + f[3] : '') + '</div>' +
                       '<div class="jw-fv">' + esc(f[2]) + '</div></div></div>';
            }).join('') + '</div>' +
            '<div class="jw-foot">' +
                '<div class="jw-go" id="jw-go" role="button">' + c.t + '</div>' +
                (c.note ? '<div class="jw-note" id="jw-note">' + esc(c.note) + '</div>' : '') +
                (c.act !== 'close' ? '<div class="jw-later" id="jw-later" role="button">둘러볼게요</div>' : '') +
            '</div>' +
        '</div>';
    }
    function css() {
        if (document.getElementById('join-welcome-css')) return;
        var s = document.createElement('style');
        s.id = 'join-welcome-css';
        s.textContent =
            '#' + ID + '{position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:100005;background:var(--bg-main,#FAF7F2);display:flex;justify-content:center;overflow-y:auto;-webkit-overflow-scrolling:touch;opacity:0;transition:opacity .25s ease;}' +
            '#' + ID + '.on{opacity:1;}' +
            '#' + ID + ' .jw-card{width:100%;max-width:480px;min-height:100%;box-sizing:border-box;display:flex;flex-direction:column;padding:calc(34px + env(safe-area-inset-top,0px)) 22px calc(18px + env(safe-area-inset-bottom,0px));}' +
            '#' + ID + ' .jw-top{text-align:center;}' +
            '#' + ID + ' .jw-box{display:block;width:84px;height:auto;margin:0 auto 14px;}' +
            '#' + ID + ' .jw-title{font-size:24px;font-weight:700;color:var(--text-title,#3B322C);letter-spacing:-0.6px;line-height:1.42;word-break:keep-all;}' +
            '#' + ID + ' .jw-lead{font-size:14px;font-weight:600;color:var(--text-sub,#8A7F76);margin-top:10px;line-height:1.6;word-break:keep-all;}' +
            '#' + ID + ' .jw-now{margin-top:22px;background:var(--bg-card,#FFF);border:1px solid var(--border,#EDE6DE);border-radius:18px;padding:14px 16px 8px;}' +
            '#' + ID + ' .jw-now-h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;}' +
            '#' + ID + ' .jw-now-h span{font-size:15px;font-weight:900;color:var(--text-m,' + INK + ');}' +
            '#' + ID + ' .jw-now-h em{font-style:normal;font-size:12px;font-weight:700;color:var(--text-sub,#A3958A);}' +
            '#' + ID + ' .jw-r{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;border-top:1px solid var(--border,#F1ECE6);}' +
            '#' + ID + ' .jw-r:first-of-type{border-top:none;}' +
            '#' + ID + ' .jw-k{display:flex;align-items:center;gap:7px;flex-shrink:0;font-size:13.5px;font-weight:700;color:var(--text-sub,#8A7F76);}' +
            '#' + ID + ' .jw-v{font-size:13.5px;font-weight:800;color:var(--text-m,' + INK + ');text-align:right;word-break:keep-all;}' +
            '#' + ID + ' .jw-empty{font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.6;padding:6px 0 8px;word-break:keep-all;}' +
            '#' + ID + ' .jw-lab{font-size:12.5px;font-weight:800;color:var(--text-sub,#A3958A);margin:20px 2px 8px;}' +
            '#' + ID + ' .jw-feats{display:flex;flex-direction:column;gap:12px;}' +
            '#' + ID + ' .jw-f{display:flex;gap:12px;align-items:flex-start;}' +
            '#' + ID + ' .jw-fi{width:36px;height:36px;border-radius:11px;flex-shrink:0;background:rgba(127,119,221,0.10);display:flex;align-items:center;justify-content:center;}' +
            '#' + ID + ' .jw-ft{flex:1;min-width:0;padding-top:1px;}' +
            '#' + ID + ' .jw-fk{font-size:14px;font-weight:900;color:var(--text-m,' + INK + ');}' +
            '#' + ID + ' .jw-fv{font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);margin-top:2px;line-height:1.5;word-break:keep-all;}' +
            '#' + ID + ' .jw-on,#' + ID + ' .jw-off{font-size:11.5px;font-weight:800;padding:2px 7px;border-radius:7px;margin-left:4px;vertical-align:1px;white-space:nowrap;}' +
            '#' + ID + ' .jw-on{color:#4E8A5F;background:rgba(91,154,110,0.12);}' +
            '#' + ID + ' .jw-off{color:#B07A22;background:rgba(176,122,34,0.10);}' +
            '#' + ID + ' .jw-off[role=button]{cursor:pointer;}' +
            '#' + ID + ' .jw-foot{margin-top:auto;padding-top:24px;}' +
            '#' + ID + ' .jw-go{text-align:center;padding:16px;border-radius:16px;background:' + INK + ';color:#FFFDF9;font-size:15.5px;font-weight:900;cursor:pointer;-webkit-tap-highlight-color:transparent;}' +
            '#' + ID + ' .jw-note{text-align:center;font-size:12.5px;font-weight:700;color:var(--text-sub,#8A7F76);margin-top:9px;line-height:1.5;word-break:keep-all;}' +
            '#' + ID + ' .jw-later{text-align:center;padding:13px;margin-top:2px;font-size:13.5px;font-weight:800;color:#A3958A;cursor:pointer;}' +
            'html.night #' + ID + ' .jw-go,body.dark-mode #' + ID + ' .jw-go{background:#EDE7E1;color:#2B2621;}';
        (document.head || document.documentElement).appendChild(s);
    }

    /* ---------- 닫기 · 누르기 ---------- */
    function close(keepCard) {
        var w = document.getElementById(ID);
        set(DONE, Date.now());
        /* 알림을 안 켰으면 홈 '알림이 꺼져 있어요' 카드는 사흘 쉰다 — 방금 이 화면에서 말했다 (pushcheck.js 와 같은 도장) */
        if (!keepCard && where() !== 'ok') {
            try { var a = JSON.parse(get('tosil_pushask') || '{}') || {}; a.at = Date.now(); localStorage.setItem('tosil_pushask', JSON.stringify(a)); } catch (e) {}
        }
        if (w) { w.classList.remove('on'); setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 260); }
        try { if (typeof window.refreshPartnerCard === 'function') window.refreshPartnerCard(); } catch (e) {}
        try { if (typeof window.redrawCareAlarmCard === 'function') window.redrawCareAlarmCard(); } catch (e) {}
    }
    window.closeJoinWelcome = function () { close(false); };
    window.__joinWelcomeFix = function () {
        close(false);
        if (typeof window.openPushCheck === 'function') window.openPushCheck();
    };
    function wire() {
        var go = document.getElementById('jw-go'), later = document.getElementById('jw-later');
        if (later) later.onclick = function () { close(false); };
        if (!go) return;
        var c = cta(where());
        go.onclick = function () {
            if (go.getAttribute('data-done')) return close(false);
            if (c.act === 'guide') {
                close(true);   // 홈 카드는 그대로 남는다 — 홈 화면에 두기 전까지 다시 알려 준다
                if (typeof window.openIosGuide === 'function') window.openIosGuide({ from: 'join' });
                return;
            }
            if (c.act === 'push' && typeof window.askPush === 'function') {
                go.textContent = '여는 중…';
                /* ⚠️ 누른 그 자리에서 물어야 폰이 허용 창을 띄운다 — askPush 는 첫 줄에서 바로 묻는다 */
                window.askPush().then(function (ok) {
                    var note = document.getElementById('jw-note'), badge = document.querySelector('#' + ID + ' .jw-f:last-child .jw-off');
                    go.setAttribute('data-done', '1');
                    go.textContent = '시작하기';
                    if (later) later.style.display = 'none';
                    if (ok) {
                        if (badge) { badge.className = 'jw-on'; badge.textContent = '켜졌어요'; badge.removeAttribute('role'); badge.onclick = null; }
                        if (note) note.textContent = '이제 다음 맘마 때 · ' + you() + ' 부탁이 이 폰으로 와요';
                    } else {
                        var say = where() === 'denied' ? '알림이 막혔어요. 설정에서 언제든 켤 수 있어요' : '알림은 설정에서 언제든 켤 수 있어요';
                        if (note) note.textContent = say; else toast(say);
                    }
                }, function () { go.setAttribute('data-done', '1'); go.textContent = '시작하기'; });
                return;
            }
            close(false);
        };
    }
    function open() {
        if (document.getElementById(ID)) return;
        css();
        var w = document.createElement('div');
        w.id = ID;
        w.setAttribute('role', 'dialog');
        w.setAttribute('aria-modal', 'true');
        w.setAttribute('aria-label', '가족방에 들어왔어요');
        w.innerHTML = html();
        document.body.appendChild(w);
        wire();
        setTimeout(function () { w.classList.add('on'); }, 10);
    }

    /* ---------- 언제 ---------- */
    function due() {
        if (get(DONE) || helper() || !role() || !get('tosil_babyName') || !get('family_sync_code')) return false;
        var at = Number(get('tosil_joined_at') || 0);
        return at > 0 && Date.now() - at < 3 * DAY;
    }
    function shown(id) {
        var e = document.getElementById(id);
        if (!e || !e.getClientRects().length) return false;
        var cs = window.getComputedStyle(e);
        return cs.display !== 'none' && cs.visibility !== 'hidden';
    }
    var bootAt = Date.now();
    function busy() {
        /* 초대장에 실려 온 질문 — 열릴 차례면 그게 먼저. 짝꿍 답이 서버에서 안 와서 못 열고 있으면 20초만 기다린다
           (그 질문은 이 화면을 닫은 뒤에 partnercard.js 가 연다) */
        try { if (Date.now() - bootAt < 20000 && typeof window.partnerJoinQaPending === 'function' && window.partnerJoinQaPending()) return true; } catch (e) {}
        try { if (typeof window.__anyLayerOpen === 'function' && window.__anyLayerOpen()) return true; } catch (e) {}
        return ['onboarding-overlay', 'role-onboarding-overlay', 'qa-sheet', 'firstfill', 'custom-confirm-modal', 'iosguide-sheet', 'pushask-sheet'].some(shown);
    }
    window.joinWelcomeDue = due;   // keepapp.js · 시험대
    window.openJoinWelcome = open;
    var tries = 0;
    function check() {
        var at = Number(get('tosil_joined_at') || 0);
        if (!at || get(DONE) || Date.now() - at >= 3 * DAY) return;              // 초대받아 들어온 폰이 아니다 · 이미 봤다
        if (!due() || busy()) { if (++tries < 240) setTimeout(check, 1000); return; }   // 역할을 고를 때까지 · 다른 창이 닫힐 때까지 (4분)
        open();
    }
    function boot() { setTimeout(check, 1800); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

/* ============================================================
   배냇함 — 안드로이드 브라우저로 쓰는 폰, 앱으로 받아 두기 (keepapp.js · 빌드 322)

   짝꿍은 카톡 초대장의 '들어가기' 를 누르면 크롬 · 삼성 인터넷 같은 브라우저에서 배냇함을 연다
   (index.html 맨 위 스크립트가 카톡 안 브라우저에서 바깥 브라우저로 넘긴다 · 넘김이 안 되는 폰은 카톡 안에 남는다).
   거기서 가족방에 들어오면 끝인 줄 알았는데, 브라우저 탭은 닫으면 다시 찾을 길이 초대장 링크 · 방문 기록뿐이고,
   알림도 브라우저에서 허용해 둔 폰에만 온다 (카톡 안에서는 아예 안 온다).
   그래서 '짝꿍이 들어왔다' 에서 끝나고 같이 쓰는 데까지 이어지지 않았다 (숫자 보기: 기록 9집 → 짝꿍 1집).

   안드로이드 브라우저로 쓰는 엄마 · 아빠 폰에 플레이스토어 앱을 한 번 권한다.
     앱에서 카카오로 시작하면 지금 가족방으로 바로 들어온다 (familyhome.js 가 내 문서에 적어 둔 방을 찾는다).
   언제: 초대받아 들어온 폰은 들어온 뒤 바로 (들어오는 화면 · 누구 폰인가요 · 실려 온 질문이 끝난 뒤)
         그 밖의 폰은 기록을 세 번 남겼거나 문답에 한 번 답한 뒤 (처음 연 날 바로 권하면 재촉이 된다)
   '나중에' 를 누르면 이틀 뒤 한 번 더. 두 번까지만.
   ⚠️ 아이폰은 iospush.js 가 맡는다 (홈 화면에 추가 → 그 아이콘으로 열어야 알림이 온다).
   ⚠️ 플레이 앱 · 홈 화면에 설치한 배냇함 · 컴퓨터 · 인스타 같은 다른 앱 안(inapp.js 가 맡는다) · 도우미 폰에서는 아무것도 안 한다.
   ⚠️ 다른 창이 떠 있을 땐 기다린다.
   index.html 에서 inapp.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__keepAppOn) return;
    window.__keepAppOn = true;

    var ua = navigator.userAgent || '';
    var KAKAO = /KAKAOTALK/i.test(ua);
    function installed() {
        try {
            return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
                   String(document.referrer || '').indexOf('android-app://') === 0;
        } catch (e) { return false; }
    }
    if (window.__NATIVE_APP__ === true || !/Android/i.test(ua) || installed() || window.inAppWhere) return;

    var KEY = 'tosil_keepapp';          // { n: 권한 횟수, at: 마지막으로 권한 때 }
    var ID = 'keepapp-sheet';
    var PLAY = 'https://play.google.com/store/apps/details?id=com.baenaet.app';
    var DAY = 86400000;

    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function seen() { try { var s = JSON.parse(get(KEY) || '{}'); return (s && typeof s === 'object') ? s : {}; } catch (e) { return {}; } }
    function mark() {
        var s = seen();
        s.n = (s.n || 0) + 1; s.at = Date.now();
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    }
    /* 로그인 · 가족방 · 엄마인지 아빠인지가 다 정해졌다 — 그래야 앱에서 같은 가족방으로 돌아온다 */
    function ready() {
        return !!(get('firebase_uid') && get('family_sync_code') && get('tosil_babyName') && /^(mom|dad)$/.test(get('user_role')));
    }
    function engaged() {
        if (get('tosil_joined_at')) return true;                 // 초대받아 들어온 폰
        var n = 0;
        try { n = (JSON.parse(get('tosil_tracker_records')) || []).length; } catch (e) {}
        if (n >= 3) return true;
        try {
            var A = window.QA, mk = A && A.myKey();
            if (mk) {
                var st = A.scan();
                if (st.done.length || st.alone.some(function (d) { return !!A.read(d)[mk]; })) return true;
            }
        } catch (e) {}
        return false;
    }
    function due() {
        /* 360: 초대받아 막 들어온 폰 — 들어온 날은 '들어온 폰의 첫 화면'(joinwelcome.js)이 알림 한 걸음을 맡았다. 앱 받기는 다음에 열 때 */
        var jw = Number(get('tosil_join_welcome') || 0);
        if (jw && Date.now() - jw < 20 * 3600000) return false;
        if (typeof window.joinWelcomeDue === 'function' && window.joinWelcomeDue()) return false;
        var s = seen(), n = s.n || 0;
        if (n >= 2) return false;
        return n === 0 || Date.now() - (s.at || 0) >= 2 * DAY;
    }
    /* 떠 있는 창 — 시작 · 역할 · 첫 담기 · 둘러보기 · 기록 · 알림 묻기 · 문답 · 초대 · 확인 창 */
    var BUSY = ['onboarding-overlay', 'role-onboarding-overlay', 'firstfill', 'ob-tour', 'tracker-sheet-overlay', 'seal-sheet',
                'pushask-sheet', 'ask-sheet', 'qa-sheet', 'custom-confirm-modal', 'who-sheet', 'bn-save-ask',
                'invite-bottom-sheet', 'sync-ticket-modal'];
    /* 투명도는 보지 않는다 — 막 열리는 창은 아직 투명하다 (문답 창은 opacity 0 에서 시작한다) */
    function shown(id) {
        var e = document.getElementById(id);
        if (!e || !e.getClientRects().length) return false;
        var cs = window.getComputedStyle(e);
        return cs.display !== 'none' && cs.visibility !== 'hidden';
    }
    function busy() {
        try { if (typeof window.partnerJoinQaPending === 'function' && window.partnerJoinQaPending()) return true; } catch (e) {}
        if (document.getElementById(ID)) return true;
        try { if (typeof window.__anyLayerOpen === 'function' && window.__anyLayerOpen()) return true; } catch (e) {}   // 뒤로가기가 아는 덮는 화면 전부
        return BUSY.some(shown);
    }

    function close() {
        var w = document.getElementById(ID);
        if (!w) return;
        w.classList.remove('on');
        setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 240);
    }

    function sheet() {
        var you = get('user_role') === 'dad' ? '엄마' : '아빠';
        var push = false;
        try { push = !KAKAO && window.Notification && Notification.permission === 'granted'; } catch (e) {}
        /* 알림이 이미 오는 폰에 '알림이 와요' 는 이유가 못 된다 — 그 폰엔 홈 화면 이야기만 */
        var why = (KAKAO ? '지금은 카톡 안에서 열었어요. 여기서는 알림이 오지 않고, 닫으면 다시 찾기 번거로워요.'
                         : '브라우저에서 쓰면 탭을 닫은 뒤 다시 찾기 번거로워요.') +
                  (push ? ' 앱으로 받아 두면 홈 화면에서 바로 열려요.'
                        : ' 앱으로 받아 두면 홈 화면에서 바로 열리고, ' + you + '가 부탁을 보내거나 문답에 답하면 알림으로 알려 드려요.');
        var w = document.createElement('div');
        w.id = ID;
        w.setAttribute('role', 'dialog');
        w.setAttribute('aria-modal', 'true');
        w.setAttribute('aria-label', '배냇함을 앱으로 받아 두세요');
        w.innerHTML =
            '<style>' +
                '#' + ID + '{position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:100006;background:rgba(43,36,30,0.5);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .24s;}' +
                '#' + ID + '.on{opacity:1;}' +
                '#' + ID + ' .ka-c{width:100%;max-width:480px;box-sizing:border-box;background:var(--bg-card,#FFFDF9);border-radius:24px 24px 0 0;' +
                    'padding:26px 22px calc(18px + env(safe-area-inset-bottom,0px));transform:translateY(24px);transition:transform .3s cubic-bezier(.2,.8,.2,1);}' +
                '#' + ID + '.on .ka-c{transform:none;}' +
                '#' + ID + ' .ka-t{font-size:19px;font-weight:900;color:var(--text-m,#4A413C);letter-spacing:-0.4px;line-height:1.45;word-break:keep-all;}' +
                '#' + ID + ' .ka-s{font-size:14px;font-weight:600;color:var(--text-sub,#7A6F68);line-height:1.7;margin-top:10px;word-break:keep-all;}' +
                '#' + ID + ' .ka-go{display:block;width:100%;margin-top:20px;padding:16px;border:none;border-radius:14px;background:#4A413C;color:#FFFFFF;' +
                    'font-family:inherit;font-size:15.5px;font-weight:900;cursor:pointer;}' +
                '#' + ID + ' .ka-note{font-size:12.5px;font-weight:700;color:var(--text-sub,#8A7F76);line-height:1.6;margin-top:10px;text-align:center;word-break:keep-all;}' +
                '#' + ID + ' .ka-later{display:block;width:100%;margin-top:6px;padding:13px;border:none;background:none;font-family:inherit;' +
                    'font-size:13.5px;font-weight:800;color:#A3958A;cursor:pointer;}' +
                'html.night #' + ID + ' .ka-go{background:#EDE7E1;color:#2B2621;}' +
            '</style>' +
            '<div class="ka-c">' +
                '<div class="ka-t">배냇함을 앱으로 받아 두세요</div>' +
                '<div class="ka-s">' + why + '</div>' +
                '<button type="button" class="ka-go">플레이스토어에서 받기</button>' +
                '<div class="ka-note">앱을 열고 카카오로 시작하기를 누르면<br>지금 가족방으로 바로 들어와요.</div>' +
                '<button type="button" class="ka-later">나중에</button>' +
            '</div>';
        document.body.appendChild(w);
        w.addEventListener('click', function (e) { if (e.target === w) close(); });
        w.querySelector('.ka-later').onclick = close;
        w.querySelector('.ka-go').onclick = function () {
            close();
            try { window.location.href = PLAY; } catch (e) {}
        };
        setTimeout(function () { w.classList.add('on'); }, 10);
        mark();
    }

    /* 앱이 자리 잡을 때까지 기다렸다가, 다른 창이 없을 때 한 번 (2분 동안 10초마다 본다) */
    var tries = 0;
    function check() {
        if (!due()) return;
        if (!ready() || !engaged() || busy()) { if (++tries < 12) setTimeout(check, 10000); return; }
        sheet();
    }
    function boot() { setTimeout(check, 8000); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.KeepApp = { check: check, show: sheet, ready: ready, due: due, busy: busy, engaged: engaged };
})();

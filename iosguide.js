/* ============================================================
   배냇함 — 아이폰: 홈 화면에 배냇함 두기 (iosguide.js · 빌드 359)

   왜
     아이폰은 사파리 탭(인스타 · 카톡 안 브라우저 포함)에는 알림을 아예 주지 않는다.
     홈 화면에 추가한 배냇함으로 열어야 알림이 온다.
     그런데 홈 화면 배냇함은 사파리와 저장 공간이 따로라, 처음 열면 시작 화면이 다시 뜬다.
     예전 순서: 사파리에서 카카오 로그인 → 이름 · 첫 담기 → 그제야 "홈 화면 아이콘으로 열어 주세요"(iospush.js)
       → 홈 화면에 추가 → 로그인 한 번 더. 로그인을 두 번 하는 길이라 대부분 사파리 탭에 남았고,
       맘마 알림 · 밤 교대 알림은 아이폰에 한 번도 오지 않았다. 그렇다는 말도 없었다.

   하는 일
     1. 시작 화면 (사파리 탭 · 로그인 전) — "아이폰은 홈 화면에 먼저 두면 로그인이 한 번이에요 · 방법 ›"
        ⚠️ 초대장으로 온 폰에는 안 띄운다. 홈 화면 배냇함은 초대장 주소(?code=)를 못 받아서
           거기서 시작하면 초대받은 가족방이 아니라 새 방이 생긴다. 초대받은 폰은 사파리에서 먼저 들어온다.
     2. 홈 화면 배냇함으로 처음 연 시작 화면 — "사파리에서 쓰던 기록은 카카오로 시작하면 그대로 이어져요"
        (familyhome.js 가 내 가족방을 찾아 준다 · 예전엔 말이 없어서 기록이 날아간 줄 알았다)
     3. window.openIosGuide({ from }) — 두는 법 쪽지. pushcheck.js 가 알림 자리(기록 직후 · 홈 카드 · 설정)에서 부른다
     4. window.iosGuideSteps() — 단계만 (기록 직후 쪽지 안에 끼운다)

   두는 법은 사파리 판마다 다르다
     · iOS 26 사파리(기본 배치)는 공유 버튼이 주소창 옆 ⋯ 안에 있다
       ⚠️ iOS 26 사파리는 UA 의 'OS 18_6' 같은 OS 숫자가 멈춰 있다. 판은 'Version/26' 으로 본다
     · 그 전 사파리는 아래 가운데 공유 버튼
     · 크롬 · 네이버 같은 다른 브라우저는 주소창 쪽 공유 버튼
     · 인스타 같은 앱 안이면 먼저 사파리로 열어야 한다 (inapp.js 가 window.inAppWhere 를 적어 둔다)

   빌드 360
     · from 'join' — 초대받아 막 들어온 폰(joinwelcome.js): '홈 화면 배냇함에서 카카오로 시작하면 이 가족방으로 바로 들어와요'
     · from 'nudge' — 짝꿍이 카톡으로 보낸 '켜는 법' 링크(?guide=home · partnercard.js): '엄마가 보냈어요'
       링크는 카톡 → 사파리로 열린다 (index.html 맨 위). 사파리 탭으로 쓰는 폰이면 열자마자 두는 법이 뜬다

   ⚠️ 아이폰이 아니면 · 앱 껍데기(플레이 · 나중 앱스토어)면 아무것도 안 한다
   index.html 에서 inapp.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__iosGuideOn) return;
    window.__iosGuideOn = true;

    var ua = navigator.userAgent || '';
    var IOS = /iPad|iPhone|iPod/.test(ua) || (ua.indexOf('Mac') > -1 && 'ontouchend' in document);
    /* ⚠️ 아이폰 UA 에도 'like Mac OS X' 가 있다 — 아이패드(데스크톱 모드)는 'Macintosh' 로 본다 */
    var IPAD = /iPad/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);
    var NATIVE = window.__NATIVE_APP__ === true || !!window.Capacitor || /BaenatApp/i.test(ua);
    var OTHER = /CriOS|FxiOS|EdgiOS|OPiOS|Whale|YaBrowser|DuckDuckGo/i.test(ua);   // 사파리가 아닌 아이폰 브라우저
    var KAKAO = /KAKAOTALK/i.test(ua);   // 카톡 안 브라우저 (index.html 이 바깥으로 넘기는데, 못 넘긴 폰)
    var sv = (ua.match(/Version\/(\d+)/) || [])[1];
    var SAFARI = (!OTHER && /Safari\//.test(ua) && sv) ? Number(sv) : 0;   // 사파리 판 (앱 안 브라우저는 0)

    var INK = '#4A413C', PURPLE = '#7F77DD';

    function standalone() {
        try {
            return window.navigator.standalone === true ||
                   !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
        } catch (e) { return false; }
    }
    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    /* ---------- 그림 (iOS 메뉴에 보이는 모양 그대로 · 선 그림) ---------- */
    var IC = {
        dots: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="' + INK + '" stroke-width="1.7"/>' +
              '<circle cx="7.9" cy="12" r="1.3" fill="' + INK + '"/><circle cx="12" cy="12" r="1.3" fill="' + INK + '"/><circle cx="16.1" cy="12" r="1.3" fill="' + INK + '"/></svg>',
        share: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
               '<path d="M8.5 9.5H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5"/><path d="M12 3.2v11"/><path d="M8.6 6.4 12 3l3.4 3.4"/></svg>',
        add: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round">' +
             '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.3v7.4M8.3 12h7.4"/></svg>',
        safari: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round">' +
                '<circle cx="12" cy="12" r="9.2"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/></svg>',
        app: '<img src="./apple-touch-icon.png" alt="" width="26" height="26" style="display:block; width:26px; height:26px; border-radius:7px;">'
    };

    /* 단계 — [그림, 말] */
    function steps() {
        var out = [];
        if (window.inAppWhere || KAKAO) out.push(['safari', '<b>⋯</b> 메뉴에서 <b>Safari로 열기</b>']);
        if (OTHER || IPAD) out.push(['share', '주소창 쪽 <b>공유</b> 버튼']);
        else if (SAFARI >= 26) out.push(['dots', '주소창 옆 <b>⋯</b> → <b>공유</b>']);
        else if (SAFARI) out.push(['share', '아래 가운데 <b>공유</b> 버튼']);
        else out.push(['share', '<b>공유</b> 버튼 <small>안 보이면 주소창 옆 ⋯ → 공유</small>']);
        out.push(['add', '아래로 내려 <b>홈 화면에 추가</b> → <b>추가</b>' +
                         (SAFARI >= 26 ? '<small>웹 앱으로 열기는 켜 둔 채로</small>' : '')]);
        out.push(['app', '홈 화면 <b>배냇함</b>으로 열고 <b>카카오로 시작하기</b>']);
        return out;
    }
    function stepsHTML() {
        return '<ol class="iosg-steps">' + steps().map(function (s) {
            return '<li><span class="iosg-ic">' + IC[s[0]] + '</span><span class="iosg-t">' + s[1] + '</span></li>';
        }).join('') + '</ol>';
    }
    window.iosGuideSteps = stepsHTML;

    /* ---------- 쪽지 ---------- */
    var css = document.createElement('style');
    css.textContent =
        '.iosg-steps{list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:8px;}' +
        '.iosg-steps li{display:flex; align-items:center; gap:12px; padding:11px 14px; border-radius:14px; background:var(--bg-sub, #F4EFE8); text-align:left;}' +
        '.iosg-ic{width:34px; height:34px; border-radius:10px; background:var(--bg-card, #FFF); display:flex; align-items:center; justify-content:center; flex-shrink:0;}' +
        '.iosg-t{font-size:14px; font-weight:700; color:var(--text-m, ' + INK + '); line-height:1.45; word-break:keep-all;}' +
        '.iosg-t b{font-weight:900; color:var(--text-title, #3B322C);}' +
        '.iosg-t small{display:block; font-size:12px; font-weight:600; color:var(--text-sub, #A3958A); margin-top:1px;}' +
        '#iosguide-sheet{position:fixed; top:0; right:0; bottom:0; left:0; inset:0; z-index:10000050; background:rgba(43,36,30,0.45); display:flex; align-items:flex-end; justify-content:center;}' +
        '#iosguide-sheet .iosg-card{width:100%; max-width:480px; background:var(--bg-card, #FFF); border-radius:24px 24px 0 0; padding:24px 20px calc(20px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box; max-height:92vh; max-height:92dvh; overflow-y:auto;}' +
        '#iosguide-sheet h3{margin:0; font-size:18px; font-weight:900; color:var(--text-title, #3B322C); line-height:1.45; word-break:keep-all;}' +
        '#iosguide-sheet .iosg-lead{font-size:13.5px; font-weight:600; color:var(--text-s, #7A6F68); margin:6px 0 16px; line-height:1.6; word-break:keep-all;}' +
        '#iosguide-sheet .iosg-note{font-size:12.5px; font-weight:600; color:var(--text-sub, #A3958A); margin:14px 2px 0; line-height:1.6; word-break:keep-all;}' +
        '#iosguide-sheet .iosg-ok{margin-top:16px; text-align:center; padding:15px; border-radius:14px; background:' + INK + '; color:#FFF; font-size:15px; font-weight:900; cursor:pointer;}' +
        '#ios-start-line{display:flex; align-items:center; justify-content:space-between; gap:10px; margin:0 0 12px; padding:11px 14px; border-radius:14px;' +
            ' background:rgba(127,119,221,0.08); cursor:pointer; text-align:left;}' +
        '#ios-start-line span{font-size:13px; font-weight:700; color:var(--text-m, ' + INK + '); line-height:1.5; word-break:keep-all;}' +
        '#ios-start-line b{font-size:13px; font-weight:900; color:' + PURPLE + '; white-space:nowrap; flex-shrink:0;}' +
        '#ios-home-line{margin:10px 4px 0; font-size:12.5px; font-weight:700; color:var(--text-s, #7A6F68); line-height:1.6; text-align:center; word-break:keep-all;}';
    (document.head || document.documentElement).appendChild(css);

    /* ⚠️ 시작 화면(onboarding-overlay)이 z-index 9999999 라 그보다 위에 띄운다 (처음엔 시작 화면 뒤에 깔렸다) */
    window.openIosGuide = function (opt) {
        opt = opt || {};
        if (document.getElementById('iosguide-sheet')) return;
        var start = opt.from === 'start', who = opt.who === '엄마' || opt.who === '아빠' ? opt.who : '';
        var title = start ? '홈 화면에 먼저 두면 편해요' : '홈 화면에 배냇함 두기';
        var lead = start ? '홈 화면 배냇함에서 시작하면<br>로그인은 한 번이고 맘마 알림도 와요'
                 : (opt.from === 'nudge' && who) ? who + '가 보냈어요<br>아이폰은 홈 화면에 둔 배냇함에만 알림이 와요'
                 : '아이폰은 홈 화면에 둔 배냇함에만 알림이 와요<br>사파리에선 안 와요';
        var note = start ? '사파리에서 그냥 시작해도 돼요. 나중에 옮겨도 기록은 그대로예요'
                 : (opt.from === 'join' || opt.from === 'nudge') ? '홈 화면 배냇함에서 카카오로 시작하면 이 가족방으로 바로 들어와요'
                 : '홈 화면 배냇함에서 카카오로 시작하면 지금 기록이 그대로 이어져요';
        var w = document.createElement('div');
        w.id = 'iosguide-sheet';
        w.setAttribute('role', 'dialog');
        w.setAttribute('aria-modal', 'true');
        w.setAttribute('aria-label', title);
        w.innerHTML = '<div class="iosg-card"><h3>' + title + '</h3><div class="iosg-lead">' + lead + '</div>' +
            stepsHTML() + '<div class="iosg-note">' + note + '</div><div class="iosg-ok" id="iosg-ok">알겠어요</div></div>';
        function close() { if (w.parentNode) w.parentNode.removeChild(w); }
        w.addEventListener('click', function (e) { if (e.target === w) close(); });
        document.body.appendChild(w);
        document.getElementById('iosg-ok').onclick = close;
    };

    /* ---------- 시작 화면 ---------- */
    function invited() {
        if (get('pending_invite_code')) return true;
        try { return !!new URLSearchParams(location.search).get('code'); } catch (e) { return false; }
    }
    function paintStart() {
        var step = document.getElementById('onboarding-step-0');
        var foot = step && step.querySelector('.ob-foot');
        if (!foot) return;
        var tab = !standalone() && !window.inAppWhere && !KAKAO && !invited();
        var a = document.getElementById('ios-start-line');
        if (tab && !a) {
            a = document.createElement('div');
            a.id = 'ios-start-line';
            a.setAttribute('role', 'button');
            a.innerHTML = '<span>아이폰은 홈 화면에 먼저 두면 로그인이 한 번이에요</span><b>방법 ›</b>';
            a.onclick = function () { window.openIosGuide({ from: 'start' }); };
            foot.insertBefore(a, foot.firstChild);
        } else if (!tab && a && a.parentNode) a.parentNode.removeChild(a);
        /* 홈 화면 배냇함으로 처음 열었다 — 사파리에서 쓰던 게 사라진 게 아니라고 */
        if (standalone() && !document.getElementById('ios-home-line')) {
            var kakao = foot.querySelector('button[onclick*="loginWithKakao"]');
            if (kakao) {
                var h = document.createElement('div');
                h.id = 'ios-home-line';
                h.innerHTML = '사파리에서 쓰던 기록이 있어도 괜찮아요<br>카카오로 시작하면 그대로 이어져요';
                kakao.parentNode.insertBefore(h, kakao.nextSibling);
            }
        }
    }

    /* 360: 짝꿍이 보낸 '켜는 법' 링크 (?guide=home&w=m|d) — 주소에서 지우고, 사파리 탭이면 두는 법을 연다
       (홈 화면 배냇함 · 다른 폰에서 열었으면 지우기만 한다) */
    var linkGuide = '', linkWho = '';
    try {
        var sp = new URLSearchParams(location.search);
        if (sp.get('guide') === 'home') {
            linkGuide = 'home'; linkWho = sp.get('w') === 'd' ? '아빠' : sp.get('w') === 'm' ? '엄마' : '';
            sp.delete('guide'); sp.delete('w');
            var qs = sp.toString();
            history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
        }
    } catch (e) {}
    function fromLink() {
        if (linkGuide !== 'home' || standalone()) return;
        var tries = 0;
        (function wait() {
            var busy = false;
            try { busy = typeof window.__anyLayerOpen === 'function' && window.__anyLayerOpen(); } catch (e) {}
            if (!busy && document.getElementById('role-onboarding-overlay')) busy = true;
            if (busy && ++tries < 180) return setTimeout(wait, 1000);   // 첫 담기 같은 창이 닫힐 때까지 (3분)
            window.openIosGuide({ from: 'nudge', who: linkWho });
        })();
    }

    if (!IOS || NATIVE) return;   // 그림 · 쪽지 함수는 남겨 둔다 (다른 곳에서 불러도 깨지지 않게)
    /* 초대장 주소는 index.html 의 모듈 스크립트가 읽는다 — 그 뒤(DOMContentLoaded)에 본다 */
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(paintStart, 0); });
    else setTimeout(paintStart, 0);
    window.addEventListener('load', function () { setTimeout(paintStart, 300); setTimeout(fromLink, 1500); });   // inapp.js 가 늦게 정해도 한 번 더
})();

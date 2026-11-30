/* ============================================================
   배냇함 — 심사용 로그인 창 (reviewlogin.js)

   왜 있나
     구글 플레이 심사원은 해외의 새 폰에서 심사용 카카오계정으로 들어온다.
     카카오는 그런 로그인을 수상하게 보고 계정 주인 폰 · 메일로 추가 확인을 건다
     (계정의 2단계 인증을 꺼 둬도). 심사원은 그 확인을 못 받아 시작 화면에서 막혔고,
     플레이 콘솔이 '기기 인증으로 제한된 로그인 사용자 인증 정보' 로 반려했다.
     그래서 카카오를 거치지 않는 심사용 로그인을 하나 둔다.
     아이디 · 비밀번호는 서버(functions/index.js 의 reviewCustomAuth)가 확인한다.
     비밀번호는 코드에 없다 (비밀 저장소 REVIEW_PASS).

   여는 법
     시작 화면의 상자 그림을 4초 안에 다섯 번.
     플레이 앱 안에서는 늘, 사이트에서는 기기 언어가 한국어가 아닐 때 노란 단추 아래 'Reviewer sign-in' 글씨도 보인다.
     사이트를 한국어 폰으로 여는 사용자에게는 보이는 단추가 없다.
     플레이 콘솔 '앱 액세스' 에 이 방법과 아이디 · 비밀번호를 영어로 적어 둔다.
     심사원이 읽으니 창의 글은 영어가 먼저, 한국어를 옆에.

   index.html: opened.js 다음 한 줄
     <script src="./reviewlogin.js?v=3"></script>
   ============================================================ */
(function () {
    'use strict';

    var taps = [], open = false;

    function el(tag, css, text) {
        var e = document.createElement(tag);
        if (css) e.style.cssText = css;
        if (text != null) e.textContent = text;
        return e;
    }

    function sheet() {
        if (open) return;
        open = true;
        var wrap = el('div', 'position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:10000001; background:rgba(40,32,28,0.45); display:flex; align-items:center; justify-content:center; padding:20px; box-sizing:border-box;');
        wrap.id = 'review-login';
        var card = el('div', 'width:100%; max-width:340px; background:#FFFFFF; border-radius:22px; padding:24px 22px 20px; box-sizing:border-box; box-shadow:0 12px 36px rgba(0,0,0,0.18); text-align:left;');
        var title = el('div', 'font-size:18px; font-weight:900; color:#3B322C;', 'Reviewer sign-in');
        var sub = el('div', 'margin-top:4px; font-size:12.5px; font-weight:700; color:#A3958A; line-height:1.5;', 'For Google Play review only · 심사용 로그인');
        var field = 'display:block; width:100%; box-sizing:border-box; margin-top:10px; padding:14px; border-radius:12px; border:1px solid #EDE6DE; background:#FBF8F3; font-size:16px; font-weight:700; color:#3B322C; font-family:inherit; outline:none;';
        var idIn = el('input', field);
        idIn.id = 'review-id'; idIn.type = 'text'; idIn.placeholder = 'ID'; idIn.autocomplete = 'off';
        idIn.setAttribute('autocapitalize', 'none'); idIn.spellcheck = false;
        idIn.style.marginTop = '18px';
        var pwIn = el('input', field);
        pwIn.id = 'review-pass'; pwIn.type = 'password'; pwIn.placeholder = 'Password'; pwIn.autocomplete = 'off';
        var msg = el('div', 'min-height:18px; margin-top:10px; font-size:12.5px; font-weight:700; color:#D32F2F; line-height:1.5;');
        var row = el('div', 'display:flex; gap:8px; margin-top:6px;');
        var close = el('button', 'flex:1; padding:14px; border-radius:14px; border:none; background:#F7F3ED; color:#7A6F68; font-size:14.5px; font-weight:800; cursor:pointer; font-family:inherit;', 'Close');
        var go = el('button', 'flex:1.4; padding:14px; border-radius:14px; border:none; background:#4A413C; color:#FFFFFF; font-size:14.5px; font-weight:800; cursor:pointer; font-family:inherit;', 'Sign in');
        close.type = 'button'; go.type = 'button';
        row.appendChild(close); row.appendChild(go);
        [title, sub, idIn, pwIn, msg, row].forEach(function (x) { card.appendChild(x); });
        wrap.appendChild(card);
        document.body.appendChild(wrap);
        setTimeout(function () { try { idIn.focus(); } catch (e) {} }, 60);

        function shut() {
            open = false;
            if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }
        function submit() {
            var id = String(idIn.value || '').trim(), pw = String(pwIn.value || '');
            if (!id || !pw) { msg.textContent = 'Enter the ID and password. · 아이디와 비밀번호를 적어 주세요'; return; }
            if (typeof window.loginForReview !== 'function') { msg.textContent = 'Still loading. Try again in a moment. · 잠시 뒤 다시 눌러 주세요'; return; }
            go.disabled = true; go.textContent = 'Signing in…'; msg.textContent = '';
            window.loginForReview(id, pw).then(function () { shut(); }, function (err) {
                go.disabled = false; go.textContent = 'Sign in';
                var code = String((err && err.code) || '');
                msg.textContent = /permission-denied/.test(code)
                    ? 'ID or password is incorrect. · 아이디나 비밀번호가 달라요'
                    : 'Could not connect. Check the network and try again. · 연결이 안 됐어요';
            });
        }
        close.onclick = shut;
        go.onclick = submit;
        wrap.addEventListener('click', function (e) { if (e.target === wrap) shut(); });
        pwIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    }

    /* 노란 단추 아래 작은 글씨 'Reviewer sign-in'.
       ⚠️ 상자 그림 다섯 번만으로는 심사원이 못 찾을까 걱정이었다.
         - 플레이 앱(앱 껍데기) 안: 언어와 상관없이 보인다. 심사원 폰이 한국어일 수도 있어서.
           지금 플레이 앱을 쓰는 사람은 비공개 테스터뿐이다. 승인 뒤 숨길지는 그때 정한다.
         - 사이트(크롬 · 사파리): 기기 언어가 한국어가 아닐 때만 */
    function link(step) {
        var lang = String(navigator.language || (navigator.languages && navigator.languages[0]) || 'ko');
        var inApp = !!window.__NATIVE_APP__ || /BaenatApp/i.test(navigator.userAgent || '');
        if ((!inApp && /^ko/i.test(lang)) || document.getElementById('review-login-link')) return;
        var foot = step.querySelector('.ob-foot') || step;
        var a = el('button', 'display:block; margin:10px auto 0; padding:6px 10px; background:none; border:none; font-size:12.5px; font-weight:700; color:#A3958A; text-decoration:underline; text-underline-offset:3px; cursor:pointer; font-family:inherit;', 'Reviewer sign-in');
        a.id = 'review-login-link'; a.type = 'button';
        a.onclick = sheet;
        foot.appendChild(a);
    }

    /* 시작 화면 상자 그림 — 4초 안에 다섯 번 */
    function hook() {
        var step = document.getElementById('onboarding-step-0');
        var img = step && step.querySelector('img');
        if (!img) return false;
        link(step);
        if (img.__review) return true;
        img.__review = true;
        img.addEventListener('click', function () {
            var now = Date.now();
            taps = taps.filter(function (t) { return now - t < 4000; });
            taps.push(now);
            if (taps.length >= 5) { taps = []; sheet(); }
        });
        return true;
    }
    if (!hook()) document.addEventListener('DOMContentLoaded', hook);
})();

/* ============================================================
   배냇함 — 아이폰 알림 안내 (iospush.js)

   왜 이 파일이 필요한가.

   애플은 웹앱(PWA)에 알림을 줄 때 조건을 겁니다.
   "사파리 탭에서 열어놓은 것"에는 절대 알림을 주지 않습니다.
   반드시 공유 → 홈 화면에 추가 → 그 아이콘으로 연 상태여야
   Push API 자체가 브라우저에 존재합니다.

   조건이 하나 더 있습니다.
   알림 권한 창은 반드시 "사용자가 버튼을 누른 직후"에만 뜹니다.
   화면 뜨자마자 requestPermission() 을 부르면 iOS는 조용히 무시합니다.
   그래서 이 파일은 안내문이 아니라 '버튼'을 띄웁니다.

   ⚠️ 홈 화면에 추가한 것과, 그 앱 안에서 알림을 켠 것은 다른 일입니다.
      예전부터 홈 화면에 두고 쓰던 사람도 알림은 따로 켜야 합니다.

   index.html 에서 script.js 뒤에 한 줄 넣으세요.
     <script src="iospush.js?v=1"></script>
   ============================================================ */

(function () {
    "use strict";

    /* ----------------------------------------------------------
       1. 아이폰인가
       ---------------------------------------------------------- */

    var ua = navigator.userAgent || "";

    // 아이패드는 iPadOS 13부터 자기를 맥이라고 소개한다. 터치 여부로 걸러낸다.
    var isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (ua.indexOf("Mac") > -1 && "ontouchend" in document);

    if (!isIOS) return;   // 안드로이드·PC는 이 파일이 아무 일도 안 한다

    /* ----------------------------------------------------------
       1-2. 나중에 앱스토어용 껍데기 안에서 돌 때는 입을 다문다

       앱으로 감싸면 화면은 그대로인데 standalone 판정이 false 로 나온다.
       그대로 두면 앱 안에서 "홈 화면에 추가하세요" 가 뜬다.
       이미 앱인데 앱을 설치하라는 소리라 리뷰 반려감이다.

       껍데기 만들 때 둘 중 하나만 해두세요.
         ① 웹뷰 UA 뒤에 BaenatApp 을 붙이거나
         ② 페이지 뜨자마자 window.__NATIVE_APP__ = true 를 넣거나
       ---------------------------------------------------------- */

    var isNativeShell =
        window.__NATIVE_APP__ === true ||
        !!window.Capacitor ||
        !!window.ReactNativeWebView ||
        !!(window.webkit && window.webkit.messageHandlers &&
           window.webkit.messageHandlers.baenat) ||
        /BaenatApp/i.test(ua);

    if (isNativeShell) return;   // 알림은 껍데기가 네이티브(APNs)로 처리한다

    /* ----------------------------------------------------------
       2. 홈 화면 아이콘으로 연 상태인가

       ⚠️ '홈 화면에 추가해둔 적이 있다' 와 '지금 그 아이콘으로 열었다' 는 다르다.
          아이콘을 만들어두고 사파리 탭으로 들어오면 여전히 false 다.
          알림은 아이콘으로 연 창에만 온다.
       ---------------------------------------------------------- */

    var isStandalone =
        window.navigator.standalone === true ||
        (window.matchMedia &&
         window.matchMedia("(display-mode: standalone)").matches);

    /* ----------------------------------------------------------
       3. iOS 버전 (16.4 미만은 웹푸시 자체가 없다)
       ---------------------------------------------------------- */

    function iosVersion() {
        var m = ua.match(/OS (\d+)[_.](\d+)/);
        if (!m) return null;
        return Number(m[1]) + Number(m[2]) / 10;
    }
    var ver = iosVersion();
    var tooOld = ver !== null && ver < 16.4;

    /* ----------------------------------------------------------
       4. 지금 어떤 상태인가 — 다섯 중 하나
       ---------------------------------------------------------- */

    var perm = (typeof Notification !== "undefined")
        ? Notification.permission
        : "unsupported";

    var state;
    if (tooOld)                  state = "old";      // iOS 업데이트 필요
    else if (!isStandalone)      state = "install";  // 아이콘으로 들어와야 함
    else if (perm === "granted") state = "done";     // 끝. 아무것도 안 띄운다
    else if (perm === "denied")  state = "blocked";  // 설정에서 되살려야 함
    else                         state = "ask";      // 버튼만 누르면 됨

    /* ----------------------------------------------------------
       5. 부탁할 이유가 있는 사람에게만 묻는다

          짝꿍이 없으면 알림이 올 일이 없다. 그런 사람에게
          "홈 화면에 추가하세요" 를 띄우면 그냥 귀찮은 팝업이다.
       ---------------------------------------------------------- */

    function hasPartner() {
        try {
            if (typeof window.getSyncCode === "function" && window.getSyncCode()) {
                return true;
            }
            return !!localStorage.getItem("family_sync_code");
        } catch (e) {
            return false;
        }
    }

    /* ----------------------------------------------------------
       6. 너무 자주 띄우지 않는다 — 닫으면 3일
          단, '버튼만 누르면 되는' 상태는 매번 띄운다. 한 번이면 끝나니까.
       ---------------------------------------------------------- */

    var KEY = "baenat_iospush_hide";

    /* ⚠️ '버튼만 누르면 되는' 상태는 나중에를 눌러도 앱을 열 때마다 다시 떴다.
          재촉하지 않는다. 그 상태는 하루, 나머지는 사흘 쉰다. */
    function snoozed() {
        var until = Number(localStorage.getItem(KEY) || 0);
        return !!(until && Date.now() < until);
    }

    function snooze() {
        var days = (state === "ask") ? 1 : 3;
        localStorage.setItem(KEY, String(Date.now() + days * 24 * 60 * 60 * 1000));
    }

    /* ----------------------------------------------------------
       7. 문구
       ---------------------------------------------------------- */

    var COPY = {
        /* ⚠️ 이 쪽지만 이모지(🍎 💌 🔔 🔕)로 남아 있었다. 앱 그림(bn 그림)으로 · 말투도 '-요' 로 */
        old: {
            icon: '<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><use href="#bn-renew"/></svg>',
            title: "아이폰을 업데이트해 주세요",
            body:
                "iOS 16.4부터 아이폰도 알림을 받을 수 있어요.<br>" +
                "설정 → 일반 → 소프트웨어 업데이트에서 올려 주세요.",
            steps: null,
            cta: null
        },
        install: {
            icon: '<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><use href="#bn-phone"/></svg>',
            title: "홈 화면 아이콘으로 열어 주세요",
            body:
                "아이폰은 홈 화면에 추가한 앱에만 알림이 와요.<br>" +
                "사파리에서 열면 알림이 울리지 않아요.",
            /* ⚠️ 빌드 322 — iOS 26 사파리(기본 배치)는 공유 버튼이 주소창 옆 ⋯ 안에 숨어 있다.
                  홈 화면 아이콘으로 처음 열면 사파리와 저장 공간이 따로라 시작 화면이 뜬다 — 말이 없어서
                  기록이 다 날아간 줄 알았다. 카카오로 다시 시작하면 familyhome.js 가 원래 가족방으로 데려온다. */
            steps: [
                "홈 화면에 배냇함이 있으면 <b>그 아이콘</b>으로 열어 주세요",
                "없으면 아래 <b>공유 버튼</b>(안 보이면 <b>⋯</b> → <b>공유</b>) → <b>홈&nbsp;화면에&nbsp;추가</b>",
                "아이콘으로 처음 열면 <b>카카오로 시작하기</b>를 한 번 더 눌러 주세요. 지금 가족방으로 바로 들어와요",
                "그다음 뜨는 <b>알림 켜기</b>를 눌러 주세요"
            ],
            cta: null
        },
        ask: {
            icon: '<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><use href="#bn-bell"/></svg>',
            title: "알림을 켤까요",
            /* ⚠️ '이것 말고는 울리지 않습니다' 라고 약속했는데, 이제 문답 답장 · 육퇴 알림도 간다. */
            body:
                "짝꿍이 바통을 넘기거나 문답에 답하면 바로 알려 드릴게요.<br>" +
                "꼭 필요한 것만 보내요.",
            steps: null,
            cta: "알림 켜기"
        },
        blocked: {
            icon: '<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><use href="#bn-bell"/></svg>',
            title: "알림이 꺼져 있어요",
            body:
                "아이폰 <b>설정 → 알림 → 배냇함</b>에서<br>" +
                "알림 허용을 켜 주시면 바통터치 · 문답 알림이 울려요.",
            steps: null,
            cta: null
        }
    };

    /* ----------------------------------------------------------
       8. 화면 — 아래에서 올라오는 쪽지
       ---------------------------------------------------------- */

    function build() {
        var c = COPY[state];
        if (!c) return;

        var wrap = document.createElement("div");
        wrap.id = "iospush-sheet";
        wrap.setAttribute("role", "dialog");
        wrap.setAttribute("aria-modal", "true");
        wrap.setAttribute("aria-label", c.title);

        var stepsHTML = "";
        if (c.steps) {
            stepsHTML = '<ol class="iospush-steps">';
            for (var i = 0; i < c.steps.length; i++) {
                stepsHTML += "<li>" + c.steps[i] + "</li>";
            }
            stepsHTML += "</ol>";
        }

        var ctaHTML = c.cta
            ? '<button type="button" class="iospush-go">' + c.cta + "</button>"
            : "";

        wrap.innerHTML =
            '<div class="iospush-dim"></div>' +
            '<div class="iospush-card">' +
                '<div class="iospush-icon">' + c.icon + "</div>" +
                '<h3 class="iospush-title">' + c.title + "</h3>" +
                '<p class="iospush-body">' + c.body + "</p>" +
                stepsHTML +
                ctaHTML +
                '<button type="button" class="iospush-later">나중에 할게요</button>' +
            "</div>";

        document.body.appendChild(wrap);

        function close() {
            snooze();
            wrap.classList.remove("on");
            setTimeout(function () {
                if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
            }, 260);
        }
        wrap.querySelector(".iospush-later").addEventListener("click", close);
        wrap.querySelector(".iospush-dim").addEventListener("click", close);

        // 알림 켜기 — 반드시 이 클릭 '안'에서 불러야 iOS가 창을 띄운다
        var go = wrap.querySelector(".iospush-go");
        if (go) {
            go.addEventListener("click", function () {
                go.disabled = true;
                go.textContent = "여는 중…";

                Notification.requestPermission().then(function (res) {
                    if (res === "granted") {
                        go.textContent = "켜졌어요";
                        localStorage.removeItem(KEY);

                        /* 토큰 등록은 페이지가 뜰 때 도는 기존 코드에 맡긴다.
                           함수 이름을 여기서 추측하면 나중에 이름이 바뀔 때 조용히 깨진다.
                           새로고침 한 번이 가장 안전하다. */
                        setTimeout(function () { location.reload(); }, 700);
                    } else {
                        go.textContent = "알림 켜기";
                        go.disabled = false;
                        close();
                    }
                })["catch"](function () {
                    go.textContent = "알림 켜기";
                    go.disabled = false;
                });
            });
        }

        requestAnimationFrame(function () { wrap.classList.add("on"); });
    }

    /* ----------------------------------------------------------
       9. 모양 — 앱의 크림·연보라를 그대로 쓴다
          색이 안 맞으면 아래 두 값만 바꾸세요.
       ---------------------------------------------------------- */

    var CREAM  = "#FBF8F3";
    var PURPLE = "#7F77DD";   // 앱 보라 (예전 #8E7CF0 은 앱 어디에도 없는 보라였다)
    var MAIN   = "#4A413C";   // 큰 단추는 다른 주 단추와 같은 브라운 (빌드 233)

    var css = document.createElement("style");
    css.textContent =
    "#iospush-sheet{position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:99999;opacity:0;" +
      "transition:opacity .26s ease;pointer-events:none}" +
    "#iospush-sheet.on{opacity:1;pointer-events:auto}" +

    "#iospush-sheet .iospush-dim{position:absolute;top:0;right:0;bottom:0;left:0;inset:0;" +
      "background:rgba(60,50,40,.34)}" +

    "#iospush-sheet .iospush-card{position:absolute;left:0;right:0;bottom:0;" +
      "background:" + CREAM + ";border-radius:26px 26px 0 0;" +
      "padding:30px 24px calc(24px + env(safe-area-inset-bottom));" +
      "text-align:center;transform:translateY(18px);" +
      "transition:transform .3s cubic-bezier(.22,1,.36,1);" +
      "box-shadow:0 -10px 40px rgba(90,70,50,.16)}" +
    "#iospush-sheet.on .iospush-card{transform:translateY(0)}" +

    "#iospush-sheet .iospush-icon{display:flex;justify-content:center;margin-bottom:12px;color:#5B4636}" +
    "#iospush-sheet .iospush-icon svg{display:block;width:46px;height:46px}" +
    "#iospush-sheet .iospush-title{margin:0 0 10px;font-size:19px;font-weight:800;" +
      "color:#3E3730;letter-spacing:-.4px}" +
    "#iospush-sheet .iospush-body{margin:0;font-size:14px;line-height:1.72;" +
      "color:#7C7268}" +

    "#iospush-sheet .iospush-steps{margin:18px 0 0;padding:16px 18px 16px 40px;" +
      "background:#fff;border-radius:16px;text-align:left;" +
      "font-size:14px;line-height:1.9;color:#4A423A;word-break:keep-all}" +
    "#iospush-sheet .iospush-steps li{padding-left:2px}" +
    "#iospush-sheet .iospush-steps b{color:" + PURPLE + ";font-weight:700}" +

    "#iospush-sheet .iospush-go{display:block;width:100%;margin-top:20px;" +
      "padding:16px;border:0;border-radius:16px;background:" + MAIN + ";" +
      "color:#fff;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer}" +
    "#iospush-sheet .iospush-go:disabled{opacity:.6}" +

    "#iospush-sheet .iospush-later{display:block;width:100%;margin-top:10px;" +
      "padding:13px;border:0;background:none;color:#A79C90;" +
      "font-size:14px;font-family:inherit;cursor:pointer}" +

    "@media (prefers-reduced-motion:reduce){" +
      "#iospush-sheet,#iospush-sheet .iospush-card{transition:none}}";

    document.head.appendChild(css);

    /* ----------------------------------------------------------
       10. 화면이 다 그려진 뒤에 띄운다 — 로딩 중에 덮으면 놀란다
       ---------------------------------------------------------- */

    /* ⚠️ 새로 시작한 날, 첫 담기 '배냇함을 열었어요' 위에 이 쪽지가 겹쳐 떠서 '첫 담기 시작하기' 단추를 가렸다.
          짝꿍 초대로 들어온 폰도 '배냇함에 들어왔어요' 위에 겹쳤다.
          시작 · 역할 · 첫 담기 · 둘러보기 · 기록 창 같은 화면이 떠 있으면 닫힐 때까지 기다린다 (3분까지) */
    var BUSY = ["onboarding-overlay", "role-onboarding-overlay", "firstfill", "ob-tour",
                "tracker-sheet-overlay", "seal-sheet", "pushask-sheet", "ask-sheet"];
    /* ⚠️ 빌드 322 — 초대장으로 막 들어온 짝꿍 폰에서, 초대장에 실려 온 질문(문답 창) 뒤에 이 쪽지가 겹쳐 떴다
          (어둡게 두 겹 · 문답을 닫으면 밑에 깔려 있던 쪽지가 나온다).
          뒤로가기(backbutton.js)가 아는 덮는 화면을 다 본다. 문답 창은 막 열릴 때 투명해서 있는지만 본다. */
    function busy() {
        if (document.getElementById("qa-sheet")) return true;
        try { if (typeof window.__anyLayerOpen === "function" && window.__anyLayerOpen()) return true; } catch (e) {}
        for (var i = 0; i < BUSY.length; i++) {
            var el = document.getElementById(BUSY[i]);
            if (!el || !el.getClientRects().length) continue;
            var cs = getComputedStyle(el);
            if (cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05) return true;
        }
        return false;
    }
    /* 곧 뜰 차례 — 아직 시작 전(이름 없음) · 역할을 안 골랐음 · 첫 담기가 뜰 차례 (firstfill.js 의 firstFillPending) */
    function pending() {
        try {
            if (!localStorage.getItem("tosil_babyName")) return true;
            if (!(localStorage.getItem("user_role") || localStorage.getItem("tosil_role_locked"))) return true;
            if (typeof window.firstFillPending === "function" && window.firstFillPending()) return true;
            if (typeof window.partnerJoinQaPending === "function" && window.partnerJoinQaPending()) return true;   // 초대장에 실려 온 질문이 곧 뜬다
        } catch (e) {}
        return false;
    }

    function start() {
        /* 359: 홈 화면에 두는 법 · 알림 켜기 · 막아 둔 알림은 pushcheck.js 가 알림이 필요한 순간에 맡는다
                (첫 맘마 기록 직후 · 홈 카드 · 알림 설정 맨 위 · 두는 법은 iosguide.js).
                예전엔 로그인 · 첫 담기를 막 끝낸 화면에 이 쪽지가 떠서, 써 보기도 전에 '홈 화면에 추가하고 로그인 한 번 더' 였다.
                여기는 iOS 16.4 전 폰(웹 알림이 아예 없다)에 업데이트를 권하는 것만 남긴다 */
        if (state !== "old") return;
        var tries = 0;
        (function wait() {
            if (state === "done") return;
            if (snoozed()) return;
            if (!hasPartner()) return;
            if (document.getElementById("iospush-sheet")) return;
            if (busy() || pending()) { if (++tries < 120) setTimeout(wait, 1500); return; }
            build();
        })();
    }
    window.__iosPushBusy = function () { return busy() || pending(); };   // 시험대가 쓴다

    var kick = function () { setTimeout(start, 1200); };   // 화면이 다 그려진 뒤에
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick);

    /* ----------------------------------------------------------
       점검용 — 콘솔에 iosPushDebug() 를 치면 지금 상태를 알려준다
       ---------------------------------------------------------- */

    window.iosPushDebug = function () {
        var say = {
            old:     "iOS 를 16.4 이상으로 올려야 합니다",
            install: "사파리로 열고 있습니다. 홈 화면 아이콘으로 들어와야 합니다",
            ask:     "홈 화면은 맞습니다. 알림 켜기 버튼만 누르면 끝납니다",
            blocked: "알림을 거부해뒀습니다. 설정 → 알림 → 배냇함 에서 켜야 합니다",
            done:    "알림은 다 켜져 있습니다. 그래도 안 오면 토큰 저장 쪽 문제입니다"
        };
        console.log("\uD83C\uDF4E 아이폰 알림 점검");
        console.log("  iOS 버전          :", ver === null ? "모름" : ver);
        console.log("  홈 화면으로 열었나  :", isStandalone ? "예" : "아니오 (사파리)");
        console.log("  알림 권한          :", perm);
        console.log("  짝꿍 연결          :", hasPartner() ? "됨" : "안 됨");
        console.log("  저장된 토큰        :", localStorage.getItem("fcm_token") ? "있음" : "없음");
        console.log("  → 판단             :", say[state]);
        return state;
    };

})();
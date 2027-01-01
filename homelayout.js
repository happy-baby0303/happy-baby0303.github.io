/* ============================================================
   배냇함 — 홈 정리 (homelayout.js)

   홈에 앱이 두 개 겹쳐 있었다.
     하나는 오늘 하루짜리 게임 — 레벨, EXP, 아내 상태, 미션
     하나는 20년짜리 아카이브 — D+171, 배냇함, 도감, 편지

   둘 다 좋은데 한 화면에 있으면 서로를 깎아먹는다.
   특히 뒤쪽이 다친다. 스무 살에 열릴 편지 바로 위에
   "Lv.1 신입 육아 요원 50 EXP" 가 있으면 편지의 무게가 안 실린다.

   그래서 순서를 바꾼다. 지우는 게 아니라 옮기는 것.

   하는 일 셋
     1. TODAY'S BRIEFING 을 홈에서 내린다 — 아내 상태가 아빠 퀘스트와 중복이다
     2. 아빠 퀘스트 블록을 맨 아래로 — 퇴근 완료 버튼이 그 안에 있어 지우면 안 된다
     3. 기록 버튼과 배냇함을 위로 — 하루 열 번 쓰는 것이 위에 있어야 한다

   index.html 은 한 줄도 안 고친다.
   맨 마지막, fit.js 앞에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    /* ---------- 설정 ----------
       마음이 바뀌면 여기만 고치면 된다. -------- */

    var HIDE_BRIEFING   = true;   // TODAY'S BRIEFING 을 홈에서 내린다
    var HIDE_DAD_QUEST  = true;   // 아빠 작전 상황판을 홈에서 내린다
    var DAD_TO_BOTTOM   = false;  // (더 이상 안 씀 — 아예 내리므로)
    var COLLAPSE_DAD    = false;

    /* 홈에 놓일 순서.
       id 가 없는 덩어리는 그 안에 있는 id 로 찾는다. */
    /* ⚠️ 짚은 문제 — '하루 패턴·통계가 사진 카드를 사이에 두고 떨어져 있다'.
          지금 상태(기록 버튼) 바로 밑에 하루의 띠·오늘 통계가 와야 하는데
          그 사이에 배냇함 사진 카드 · 그날의 오늘 · 첫 단어가 끼어 있었다.
          기록 → 오늘 숫자 → 추억 순서로 다시 세운다.

       ⚠️ 목록에 없는 덩어리는 '목록에 있는 것들 뒤로' 밀려난다 (relayout 이 그렇게 꽂는다).
          그래서 돌봄 도우미 화면 · 오늘 챙길 것 · 밤중 수유 · 오늘의 우리 같은
          나중에 붙는 것들도 전부 자리를 적어 둔다. 안 적으면 맨 아래로 떨어진다. */
    /* ⚠️ 빌드 345 — '홈이 긴 느낌'. 재 보니 저녁 홈이 15칸, 폰 화면 4.7장이었다.
          하루 열 번 누르는 '지금 꿈이'(기록 단추)가 첫 화면 아래(770px)에 있었다 — 그 위에 사진 칸 · 기한 지남 · 꿈이의 한 주가 끼어 있었다.
          짝꿍이 보낸 소식은 맨 아래 영수증과 챙겨두기 사이에 있었다.
          다시 세운다: 받은 부탁(있을 때만) → 사진 → 아기랑/밖에 → 지금 꿈이 → 오늘 하루 → 챙길 것 → 편지 → 한 주 · 이달 → 챙겨두기.
          '지금 꿈이' 위에는 그날만 뜨는 안전 카드(열 · 119)만 둔다. 기한 지남 · 한 주 · 알림 켜기 · 기념일 카드는 그 아래로. */
    var ORDER = [
        { find: "home-main-banner-wrapper", note: "공지 배너" },
        { find: "home-baton-top",           note: "받은 부탁 · 짝꿍 소식 (있을 때만 · 345: 맨 아래에서 맨 위로)" },
        /* ⚠️ 다둥이 아기 전환 칩(#baby-profile-switcher)이 목록에 없어서 맨 아래로 밀려 있었다. 원래 자리(사진 위)를 적어 둔다 */
        { find: "baby-profile-switcher",    note: "아기 전환 (다둥이일 때만)" },
        { find: "baby-dashboard",           note: "아기 사진 (D+)" },
        { find: "duty-seg-wrap",            note: "아기랑 있어요 / 밖에 있어요 (duty.js)" },
        { find: "duty-away-card",           note: "내가 나간 뒤로 (밖에 있을 때만)" },
        { find: "senior-status-board",      note: "돌봄 도우미 화면 (그 모드에서만 보임)" },
        { find: "home-e119",                note: "열 — 119에 읽어줄 카드 (열날 때만 · 웹)" },
        { find: "now-status-card",          note: "지금 상태 + 기록 버튼 (345: 첫 화면에)" },
        /* 빌드 315: 육퇴 시각 ~ 새벽 2시 — 오늘 칸 · 오늘 질문. 이 카드가 있을 땐 '우리의 문답' 카드를 쉬게 한다 (dedupe) */
        { find: "home-tonight",             note: "육퇴 후 둘이 5분 (tonight.js)" },
        { find: "home-push-ask",            note: "알림 켜기 (폰 알림이 꺼져 있을 때만 · 345: 기록 단추 아래로)" },
        { find: "home-seal-open",           note: "봉인 편지가 열린 날 (그날만)" },
        { find: "home-recap-card",          note: "50일 · 백일 · 돌 한 장 (그날부터 일주일 · recap.js)" },
        { find: "home-partner-card",        note: "짝꿍과 같이 — 초대하기 (짝꿍이 없는 집 · partnercard.js)" },
        /* 밤사이는 기록 버튼 '아래'. 위에 두면 아침마다 기록 버튼이 화면 밖으로 밀린다 */
        { find: "home-night-card",          note: "밤사이 — 어젯밤 잠 · 깬 때 (아침 5시 ~ 낮 12시 · nightcard.js)" },
        { find: "tracker-stats-container",  note: "오늘 하루 + 오늘 통계" },
        { find: "info-month-home",          note: "밤중 수유 (한 줄 · 누르면 일곱 밤)" },
        { find: "em-count",                 note: "오늘의 우리 (한 줄)" },
        { find: "home-expiry-alert",        note: "기한 지남 (그때만 · 345: 첫 화면에서 챙길 것 위로)" },
        { find: "home-vaccine-card",        note: "예방접종 D-7 (일주일 안쪽일 때만)" },
        { find: "home-apply-cal",           note: "태어난 뒤 신청할 것 (출생 후 120일까지)" },
        { find: "home-todo",                note: "오늘 챙길 것 (급한 건 아니에요)" },
        { find: "routine-checklist-container", note: "매일 챙기기 (345: 챙길 것 바로 밑 — 둘 다 '챙기는' 칸)" },
        { find: "home-qa-card",             note: "우리의 문답 (낮 · 밤엔 육퇴 카드가 같은 질문을 띄운다)" },
        { find: "home-qa-month",            note: "한 달의 문답 — 새 달 1~7일 (qamonth.js)" },
        { find: "em-letter",                note: "오늘의 편지 (저녁)" },
        { find: "home-receipt-slot",        note: "영수증 (345: 편지 바로 밑 한 줄 · 예전엔 맨 아래 큰 칸)" },
        { find: "home-week-card",           note: "이번 주 한 장 (일요일 저녁 ~ 화요일 · 345: 첫 화면에서 여기로)" },
        { find: "home-month-gift",          note: "이달의 배냇함" },
        { find: "home-memorybox-card",      note: "배냇함" },
        { find: "home-memory-card",         note: "그날의 오늘" },
        { find: "home-words-card",          note: "첫 단어 사전" },
        { find: "outing-return-card",       note: "나들이 돌아옴" },
        { find: "em-moment",                note: "지나간 순간" },
        { find: "em-resume",                note: "다시 시작된 순간" },
        { find: "home-plus",                note: "PLUS 안내 (무료 회원만)" },
        { find: "db-ledger-card",           note: "챙겨두기 (성장 기록 · 목표 저금통 — 보호 구역 덩어리)" },
        { find: "dad-quest-container",      note: "아빠 작전 상황판" }
    ];

    /* ---------- 도구 ---------- */

    function home() { return document.getElementById("tab-home"); }

    // 그 요소를 품고 있는 '홈의 직계 덩어리' 를 찾는다
    function blockOf(id) {
        var h = home();
        if (!h) return null;
        var el = document.getElementById(id);
        if (!el) return null;

        var n = el;
        while (n && n.parentNode && n.parentNode !== h) {
            n = n.parentNode;
            if (n === document.body || !n.parentNode) return null;
        }
        return (n && n.parentNode === h) ? n : null;
    }

    /* ---------- 1. 중복된 브리핑 내리기 ----------
       "아내 상태" 가 아빠 퀘스트 안의 "오늘 이것만 해도 충분해요" 와 같은 얘기다.
       같은 말이 두 번 나오면 화면이 지저분해진다. 지우진 않는다. 숨긴다. -------- */

       function hideBriefing() {
        if (HIDE_BRIEFING) {
            var el = document.getElementById("dad-briefing-wrapper");
            if (el && el.style.display !== "none") el.style.display = "none";
        }
        if (HIDE_DAD_QUEST) {
            var q = document.getElementById("dad-quest-container");
            if (q && q.style.display !== "none") q.style.display = "none";
        }
    }

    /* ---------- 2. 아빠 퀘스트는 접어둔다 ----------
       Lv.1 에 50 EXP 는 보여줄 게 없다. 헤더 한 줄이면 충분하다.
       한 번만 정해준다. 사용자가 펼치면 그 뜻을 존중한다. -------- */

    (function collapseOnce() {
        if (!COLLAPSE_DAD) return;
        try {
            if (localStorage.getItem("tosil_dad_dashboard_collapsed") === null) {
                localStorage.setItem("tosil_dad_dashboard_collapsed", "true");
            }
        } catch (e) {}
    })();

    /* ---------- 3. 순서 다시 잡기 ---------- */

    var lastSig = "";

       function relayout() {
        var h = home();
        if (!h) return;

        hideBriefing();
        slots();          // 345: 받은 부탁 · 영수증을 제자리(맨 위 · 편지 밑)로 꺼낸다
        dedupe();         // 345: 같은 질문 · 빈 칸은 하나만
        setTimeout(trimCards, 60);      // 카드가 다 붙은 뒤에 솎아낸다

        var blocks = [];
        var seen = [];

        for (var i = 0; i < ORDER.length; i++) {
            var item = ORDER[i];
            if (!DAD_TO_BOTTOM && item.find === "dad-quest-container") continue;

            var b = blockOf(item.find);
            if (!b) continue;
            if (seen.indexOf(b) > -1) continue;   // 같은 덩어리를 두 번 옮기지 않는다
            seen.push(b);
            blocks.push(b);
        }

        if (!blocks.length) return;

        // 지금 순서가 이미 맞으면 손대지 않는다 (건드릴수록 화면이 튄다)
        var sig = blocks.map(function (b) {
            return Array.prototype.indexOf.call(h.children, b);
        }).join(",");
        if (sig === lastSig) return;

        var ordered = blocks.slice();
        var current = ordered.map(function (b) {
            return Array.prototype.indexOf.call(h.children, b);
        });
        var already = current.every(function (v, i) {
            return i === 0 || v > current[i - 1];
        });
        if (already) { lastSig = sig; return; }

        // 목록에 없는 것들은 건드리지 않고, 목록에 있는 것만 순서대로 다시 꽂는다
        var anchor = blocks[0];
        for (var j = 1; j < blocks.length; j++) {
            var b2 = blocks[j];
            if (anchor.nextSibling !== b2) h.insertBefore(b2, anchor.nextSibling);
            anchor = b2;
        }

        lastSig = blocks.map(function (b) {
            return Array.prototype.indexOf.call(h.children, b);
        }).join(",");
    }

      window.relayoutHome = relayout;

    /* ---------- 345: 제자리로 꺼내기 · 겹치는 것 하나만 ----------
       받은 부탁(바통)과 영수증은 index.html 맨 아래 '보호 구역'(hide-on-senior) 한 덩어리 안에 챙겨두기와 같이 있어서
       덩어리째로만 움직였다 — 그래서 짝꿍 소식이 늘 맨 아래였다. 각자 칸을 만들어 꺼낸다 (도우미 폰에선 여전히 안 보인다). */
    function ensureSlot(id, h) {
        var s = document.getElementById(id);
        if (!s) {
            s = document.createElement("div");
            s.id = id;
            s.className = "hide-on-senior";
            h.appendChild(s);
        }
        return s;
    }
    function shown(el) { return !!(el && el.isConnected && getComputedStyle(el).display !== "none"); }
    function slots() {
        var h = home();
        if (!h) return;
        var list = document.getElementById("home-dad-baton-list");
        var block = list && list.closest ? list.closest(".show-on-dad-block") : null;
        if (block) {
            var top = ensureSlot("home-baton-top", h);
            if (block.parentNode !== top) top.appendChild(block);
            top.style.display = shown(block) ? "" : "none";      // 부탁이 없으면 칸째로 (빈 칸 여백도 없게)
            watch(block, { attributes: true, attributeFilter: ["style", "class"] });
            watch(list, { childList: true });
        }
        var rb = document.getElementById("receipt-banner-btn");
        if (rb) {
            var rs = ensureSlot("home-receipt-slot", h);
            if (rb.parentNode !== rs) rs.appendChild(rb);
            rs.style.display = rb.classList.contains("letter-in") ? "" : "none";   // bedtime.js 가 letter-in 으로 띄운다
            watch(rb, { attributes: true, attributeFilter: ["class"] });
        }
    }
    /* 부탁이 막 도착하거나(renderHomeBatonList) 육퇴 때 영수증이 뜨면(bedtime.js) 그 순간 칸도 열고 닫는다.
       ⚠️ 예전처럼 1분마다 도는 정리만 기다리면 짝꿍 소식이 1분 늦게 보였다 */
    function watch(el, opt) {
        if (!el || el.__hlWatch || !window.MutationObserver) return;
        el.__hlWatch = true;
        new MutationObserver(function () { clearTimeout(watch.t); watch.t = setTimeout(function () { try { slots(); relayout(); } catch (e) {} }, 30); }).observe(el, opt);
    }
    /* 밤(육퇴 ~ 새벽 2시)엔 육퇴 카드가 '오늘 질문' 을 띄운다. 그 밑에 '우리의 문답' 카드가 같은 질문을 또 띄웠다.
       육퇴 카드가 있을 땐 문답 카드를 쉬게 한다 (낮엔 문답 카드 그대로 · 지난 문답은 배냇함 · 문답 창에서). */
    function dedupe() {
        joinCare();
        var qa = blockOf("home-qa-card");
        if (!qa) return;
        var tn = document.getElementById("home-tonight");
        if (shown(tn)) {
            if (qa.style.display !== "none") { qa.style.display = "none"; qa.setAttribute("data-rest", "tonight"); }
        } else if (qa.getAttribute("data-rest") === "tonight") {
            qa.style.display = ""; qa.removeAttribute("data-rest");
        }
    }

    /* '오늘 챙길 것' 바로 밑에 '매일 챙기기' 가 오면 한 장으로 붙인다 (둘 다 챙기는 칸 · 사이 여백 · 테두리 두 겹을 없앤다) */
    function joinCare() {
        var t = document.getElementById("home-todo"), r = document.getElementById("routine-checklist-container");
        var nx = t && t.nextElementSibling;
        while (nx && !shown(nx)) nx = nx.nextElementSibling;
        var on = !!(t && r && shown(t) && shown(r) && t.parentNode === home() && nx === r);
        if (t) t.classList.toggle("hl-join", on);
        if (r) r.classList.toggle("hl-join", on);
    }

    /* 줄인 모양 — 각 파일이 그린 칸을 홈에서만 작게. 한곳에 모아 둔다 */
    (function css() {
        if (document.getElementById("homelayout-345-css")) return;
        var s = document.createElement("style");
        s.id = "homelayout-345-css";
        s.textContent =
            /* 받은 부탁 — 맨 위라 작게. 제목 '바통터치 · 받은 부탁' 은 카드 머리말(아빠가 19:02에 보낸 소식)과 겹친다 */
            "#home-baton-top .show-on-dad-block{margin-bottom:0 !important;}" +
            "#home-baton-top .show-on-dad-block>div:first-child{display:none !important;}" +
            "#home-baton-top #home-dad-baton-list{gap:8px !important;}" +
            "#home-baton-top #home-dad-baton-list>div{padding:14px 16px 12px !important;margin-bottom:0 !important;border-color:rgba(127,119,221,0.35) !important;}" +
            "#home-baton-top #home-dad-baton-list>div>div:nth-child(2){font-size:15.5px !important;}" +
            "#home-baton-top #home-dad-baton-list>div>div:last-child{margin-top:12px !important;}" +
            "#home-baton-top #home-dad-baton-list button{padding:11px 14px !important;}" +
            /* 영수증 — 편지 바로 밑 한 줄 (가운데 큰 칸 → 왼쪽 그림 · 글 · 오른쪽 ›) */
            "#tab-home #home-receipt-slot #receipt-banner-btn.letter-in{flex-direction:row !important;flex-wrap:wrap !important;justify-content:flex-start !important;" +
                "align-items:center !important;column-gap:10px !important;row-gap:0 !important;padding:13px 16px !important;margin:0 !important;border-radius:16px !important;text-align:left !important;}" +
            "#tab-home #home-receipt-slot #receipt-banner-btn.letter-in::before{width:20px !important;height:20px !important;}" +
            "#tab-home #home-receipt-slot #receipt-banner-btn.letter-in>span:first-of-type{font-size:14.5px !important;flex:1 1 auto;min-width:0;}" +
            "#tab-home #home-receipt-slot #receipt-banner-btn.letter-in>span:last-of-type{font-size:11.5px !important;flex-basis:100%;padding-left:30px;}" +
            /* 오늘 챙길 것 + 매일 챙기기 — 한 장 */
            "#tab-home>#home-todo.hl-join{margin-bottom:0 !important;border-bottom-left-radius:0 !important;border-bottom-right-radius:0 !important;box-shadow:none !important;border-bottom:0 !important;padding-bottom:10px !important;}" +
            "#tab-home>#routine-checklist-container.hl-join>div{border-top-left-radius:0 !important;border-top-right-radius:0 !important;border-top:1px dashed var(--border) !important;box-shadow:none !important;padding-top:14px !important;}" +
            /* 지금 꿈이 — 맘마 · 기저귀 · 잠 위 그림 칸(36px)을 작게. 같은 그림이 바로 아래 기록 단추에 또 있다 */
            "#now-status-card div[style*='width: 36px; height: 36px']{width:26px !important;height:26px !important;border-radius:9px !important;margin-bottom:5px !important;}" +
            "#now-status-card div[style*='width: 36px; height: 36px'] svg{width:18px !important;height:18px !important;}" +
            /* 칸 사이 */
            "#tab-home>#home-baton-top,#tab-home>#home-receipt-slot{margin-bottom:16px !important;}";
        document.head.appendChild(s);
    })();

    /* ---------- 카드 두 개까지만 ----------
       조건부 카드가 넷이다. 운 나쁜 날엔 한꺼번에 뜬다.
       넷이 쌓이면 넷 다 안 읽는다.

       급한 순서대로 위에서 둘만 남긴다.
       안 보이는 건 원래 오늘 안 급한 것들이다. -------- */

    /* ⚠️ 목록에 넷만 있었다. 그런데 홈에 뜰 수 있는 카드는 여섯이다.
          monthgift.js 와 outingreturn.js 가 나중에 만들어졌는데
          여기에 안 들어와서 통제 밖이었다.

          그래서 운 나쁜 날엔
            기한 지남 + 이달의 배냇함 + 나들이 돌아옴 + 배냇함
          이 한꺼번에 떴다. 둘까지만 두겠다고 정해놓고 넷이 뜬 것이다.

          급한 순서로 다시 세운다. 시의성이 짧은 것이 위로 간다. */
    var CARD_ORDER = [
        "home-expiry-alert",     // 기한 지남 — 오늘 안 보면 아기가 탈 난다
        "outing-return-card",    // 방금 돌아옴 — 오늘 지나면 의미 없다
        "home-month-gift",       // 이달의 배냇함 — 한 달에 한 번뿐
        "home-memorybox-card",   // 배냇함 — 이 앱의 이유
        "home-memory-card",      // 그날의 오늘 — 있으면 좋다
        "home-words-card"        // 첫 단어 — 언제 봐도 된다
    ];
    /* 345: 둘 → 하나. 이달의 배냇함 + 배냇함 카드가 같이 뜨면 200px 이 넘었다 ('홈이 길다'). 가장 급한 하나만 — 나머지는 배냇함 탭에 늘 있다 */
    var MAX_CARDS = 1;

    function trimCards() {
        var shown = 0;
        for (var i = 0; i < CARD_ORDER.length; i++) {
            var el = document.getElementById(CARD_ORDER[i]);
            if (!el) continue;

            if (shown < MAX_CARDS) {
                if (el.style.display === "none") el.style.display = "";
                shown++;
            } else {
                if (el.style.display !== "none") el.style.display = "none";
            }
        }
    }

    window.trimHomeCards = trimCards;

    /* ---------- 시작 ----------
       home.js · memories.js · firstwords.js 가 카드를 늦게 꽂으므로
       몇 번 더 확인한다. 그 뒤엔 탭으로 돌아올 때만. -------- */

    function boot() {
        relayout();
        setTimeout(relayout, 900);
        setTimeout(relayout, 2000);
        setTimeout(relayout, 4000);

        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) setTimeout(relayout, 300);
        });

        // 탭을 옮겨다니면 script.js 가 다시 그린다
              // 탭을 옮겨다니면 script.js 가 다시 그린다
        setInterval(relayout, 60000);

        // 카드는 늦게 붙는 것도 있어서 따로 더 자주 확인한다
        setInterval(trimCards, 3000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.layoutDebug = function () {
        var h = home();
        if (!h) return console.log("홈 탭 없음");
        console.log("=== 지금 홈 순서 ===");
        for (var i = 0; i < h.children.length; i++) {
            var c = h.children[i];
            if (c.style && c.style.display === "none") continue;
            var ids = [];
            var found = c.querySelectorAll ? c.querySelectorAll("[id]") : [];
            for (var j = 0; j < Math.min(3, found.length); j++) ids.push(found[j].id);
            console.log(
                (i + 1) + ". " + (c.id || "(id없음)") +
                (ids.length ? "  ← " + ids.join(", ") : "")
            );
        }
        console.log("브리핑 숨김:", HIDE_BRIEFING);
        console.log("아빠 퀘스트 접힘:", localStorage.getItem("tosil_dad_dashboard_collapsed"));
    };
})();
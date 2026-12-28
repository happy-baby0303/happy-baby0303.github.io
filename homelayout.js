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
    var ORDER = [
        { find: "home-main-banner-wrapper", note: "공지 배너" },
        /* ⚠️ 다둥이 아기 전환 칩(#baby-profile-switcher)이 목록에 없어서 맨 아래로 밀려 있었다.
              renderBabyInfo 는 사진 카드 바로 위에 꽂는데, 여기서 다시 끌어내린 것이다.
              원래 자리(사진 위)를 목록에 적어 둔다. */
        { find: "baby-profile-switcher",    note: "아기 전환 (다둥이일 때만)" },
        { find: "baby-dashboard",note: "아기 사진 (D+)" },
        { find: "duty-seg-wrap",            note: "아기랑 있어요 / 밖에 있어요 (duty.js)" },
        { find: "duty-away-card",           note: "내가 나간 뒤로 (밖에 있을 때만)" },
        { find: "home-push-ask",            note: "알림 켜기 (폰 알림이 꺼져 있을 때만 · pushcheck.js)" },
        { find: "senior-status-board",      note: "돌봄 도우미 화면 (그 모드에서만 보임)" },
        { find: "home-e119",                note: "열 — 119에 읽어줄 카드 (열날 때만)" },
        { find: "home-expiry-alert",        note: "기한 지남 (그때만)" },
        /* ⚠️ 아래 둘도 목록에 없어서 홈 맨 아래로 밀려 있었다 (아기 전환 칩과 같은 일).
              "봉인이 풀렸어요" 는 그날 맨 위에서 봐야 하는 카드다. */
        { find: "home-seal-open",           note: "봉인 편지가 열린 날 (그날만)" },
        { find: "home-recap-card",          note: "50일 · 백일 · 돌 한 장 (그날부터 일주일 · recap.js)" },
        { find: "home-vaccine-card",        note: "예방접종 D-7 (일주일 안쪽일 때만)" },
        { find: "home-apply-cal",           note: "태어난 뒤 신청할 것 (임신 단계에서 넘어온 집, 출생 후 120일까지)" },
        { find: "home-week-card",           note: "이번 주 한 장 (일요일 저녁 ~ 화요일 · weekly.js)" },
        /* ⚠️ 여기 '오늘 챙길 것' · '오늘의 편지' 가 있어서 사진 카드(321) + 알림 켜기(125) + 챙길 것(161) + 편지(256) 아래,
              화면 맨 아래(860px)에서야 기록 버튼이 나왔다 — 하루 열 번 누르는 단추를 매번 내려서 찾았다 (외부 평가 '홈이 너무 길다').
              기록 → 오늘 숫자 → 문답 → 배냇함 다음으로 내린다 (빌드 232) */
        { find: "now-status-card",          note: "지금 상태 + 기록 버튼" },
        /* 빌드 315: 육퇴 시각 ~ 새벽 2시 — 오늘 칸 · 오늘 질문 (밤에만 · 둘이 같이 쓰는 몇 안 되는 때) */
        { find: "home-tonight",             note: "육퇴 후 둘이 5분 — 오늘을 배냇함에 · 오늘 질문 (tonight.js)" },
        /* 빌드 311: 짝꿍이 없는 집의 첫 할 일. 기록 단추를 밀어내지 않게 '아래', 첫 화면에 보이게 바로 아래 */
        { find: "home-partner-card",        note: "짝꿍과 같이 — 초대하기 · 보냈어요 · 들어왔어요 · 먼저 답한 질문 (partnercard.js)" },
        /* 밤사이는 기록 버튼 '아래' 에 둔다. 위에 두면 아침마다 기록 버튼이 화면 밖으로 밀려서 늘 누르던 자리가 바뀐다 */
        { find: "home-night-card",          note: "밤사이 — 어젯밤 잠 · 깬 때 · 맘마 · 기저귀 (아침 5시 ~ 낮 12시 · nightcard.js)" },
        { find: "tracker-stats-container",  note: "오늘 하루 + 오늘 통계" },
        { find: "info-month-home",          note: "이번 달 밤중 수유 (통계에 붙어서)" },
        { find: "em-count",                 note: "오늘의 우리" },
        { find: "home-qa-card",             note: "우리의 문답 — 지금 질문 · 누가 답했는지 (diary.js)" },
        { find: "home-qa-month",            note: "한 달의 문답 — 새 달 1~7일, 지난달에 같이 쓴 쪽 (qamonth.js · 빌드 314)" },
        { find: "home-memorybox-card",      note: "배냇함" },
        { find: "em-letter",                note: "오늘의 편지 한 줄 (빌드 232 — 기록 버튼 위에서 여기로)" },
        { find: "home-todo",                note: "오늘 챙길 것 (빌드 232 — 기록 버튼 위에서 여기로 · 급한 건 아니에요)" },
        { find: "home-memory-card",         note: "그날의 오늘" },
        { find: "home-words-card",          note: "첫 단어 사전" },
        { find: "home-month-gift",          note: "이달의 배냇함" },
        { find: "outing-return-card",       note: "나들이 돌아옴" },
        { find: "em-moment",                note: "지나간 순간" },
        { find: "em-resume",                note: "다시 시작된 순간" },
        { find: "routine-checklist-container", note: "루틴" },
        { find: "home-plus",                note: "PLUS 안내 (무료 회원만)" },
        { find: "receipt-banner-btn",       note: "영수증·바통·도감·엽서·가계부" },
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
    var MAX_CARDS = 2;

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
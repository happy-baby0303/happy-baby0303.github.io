/* ============================================================
   배냇함 — 젖병 상담 (bottleguide.js)

   필터가 일곱 개 있다. 데이터도 좋다.
   그런데 초보 부모는 그 일곱 개 중 다섯 개를 모른다.

     "젖꼭지 거부 성향"  → 아직 안 먹여봤는데요
     "PPSU / PA / PP"   → 그게 뭔데요
     "젖꼭지 호환"       → 호환이 뭐예요

   아는 사람만 쓸 수 있는 도구인데, 아는 사람은 이미 살 걸 정했다.
   그래서 이 화면은 정작 필요한 사람에게 안 쓰인다.

   ─────────────────────────────────────────
   스펙을 묻지 말고 상황을 물어야 한다.

     "젖병을 안 물어요"  → 거부 심함 + 모유실감 호환으로 자동 설정
     "먹고 나서 자주 울어요" → 배앓이 특화로 자동 설정

   부모는 자기 상황은 안다. 스펙은 우리가 알면 된다.
   ─────────────────────────────────────────

   그리고 초보가 제일 많이 검색하는 두 가지가 여기 없었다.

     1. 젖병 몇 개 사야 해요?
     2. 젖꼭지 언제 다음 단계로 올려요?

   둘 다 제품 정보가 아니라 계산과 판단이라 아무도 안 알려준다.
   배냇함은 수유 기록을 갖고 있어서 답할 수 있다.

   ⚠️ 젖꼭지 단계는 개월수로 정하지 않는다.
      브랜드마다 이름이 다르고(SS·S·M / 1구멍·2구멍),
      같은 개월수라도 아기마다 빠는 힘이 다르다.
      먹는 모습으로 판단하게 만든다. 그게 사실이다.

   index.html 에서 app.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    /* 다크모드에서 연한 배경은 어두워지는데 글씨는 그대로라 안 보였다.
       style.css 가 인라인 배경만 반전시키고 글씨는 못 따라간다.
       그래서 글씨 색을 변수로 빼고, 다크일 때만 밝은 값으로 바꾼다. */
    (function darkVars() {
        if (document.getElementById("gd-vars")) return;
        var st = document.createElement("style");
        st.id = "gd-vars";
        st.textContent =
            ":root{--gd-blue:#6A61CE;--gd-gold:#8A6D00;--gd-red:#E32636;}" +
            "body.dark-mode{--gd-blue:#7EB6FF;--gd-gold:#E8C766;--gd-red:#FF8A8A;}";
        (document.head || document.documentElement).appendChild(st);
    })();

    var BLUE = "#7F77DD";
    var GRAY = "#A3958A";
    var DARK = "#4A413C";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function monthsOld() {
        /* 이른둥이는 교정 나이로 — 예정일부터 센다 (shared/babyage.js) */
        var s = window.BabyAge ? window.BabyAge.key() : localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var p = String(s).split("-").map(Number);
        if (p.length !== 3) return null;
        var b = new Date(p[0], p[1] - 1, p[2]), t = new Date();
        var m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
        if (t.getDate() < b.getDate()) m--;
        return m < 0 ? 0 : m;
    }

    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }

    function setSel(id, v) {
        var el = document.getElementById(id);
        if (el) el.value = v;
    }

    function run() {
        if (typeof window.runBottleEngine === "function") window.runBottleEngine();
    }

    /* ==========================================================
       1. 상황으로 묻기
       ---------------------------------------------------------- */

    var CASES = [
        { id: "ready", icon: "🤰", label: "출산 준비 중이에요",
          set: { "filter-age": "newborn" },
          tip: "지금은 <b>두세 개만</b> 사세요. 어떤 젖꼭지를 물지는 아기가 태어나 봐야 알 수 있어요. " +
               "세트로 여섯 개 사두면 안 무는 순간 전부 서랍행이에요." },

        { id: "reject", icon: "✋", label: "젖병을 안 물어요",   // ⚠️ 😤 · 😣 두 칸이 같은 우는 얼굴이었다 — 거절은 손, 배앓이는 칭얼대는 얼굴 (빌드 232)
          set: { "filter-rejection": "super", "filter-compatible": "yes" },
          /* ⚠️ '성공률도 비슷합니다' 는 근거를 댈 수 없는 말이라 뺐다 */
          tip: "젖병 전체를 바꾸기 전에 <b>젖꼭지만</b> 먼저 바꿔보세요. 훨씬 싸요. " +
               "너무 배고플 때보다 <b>기분 좋고 덜 배고플 때</b> 대 보세요. " +
               "<span onclick=\"window.switchBottleTab && window.switchBottleTab('tools')\" " +
               "style=\"text-decoration:underline; cursor:pointer;\">하루에 하나씩 해볼 방법 보기</span>" },

        { id: "colic", icon: "😣", label: "먹고 나서 자주 울어요",
          set: {},   // 284: 배앓이용 젖병만 골라 주지 않는다 — 배앓이를 줄인다는 근거가 없다 (아일랜드 보건청)
          tip: "배앓이에 좋다는 젖병도 <b>효과가 있다는 근거는 없어요.</b> 먹일 때 아기를 세워 안고, 먹고 나서 트림을 시켜 주세요. " +
               "배앓이는 대개 생후 3~4개월이면 좋아져요. 열이나 구토, 피 섞인 변이 같이 오면 젖병 문제가 아니라 진료가 먼저예요." },

        { id: "mixed", icon: "🍼", label: "모유랑 같이 쓰려고요",
          set: { "filter-compatible": "yes", "filter-rejection": "super" },
          tip: "젖과 같이 쓸 땐 <b>느리게 나오는 젖꼭지</b>가 젖이 나오는 속도와 비슷해요. " +
               "모유 수유가 자리잡은 뒤(보통 3~4주) 시작하고, 복직 전이라면 2주쯤 여유를 두고 연습하세요." },

        { id: "wash", icon: "🧼", label: "설거지가 힘들어요",
          set: { "filter-sterilization": "easy" },
          tip: "고를 때 볼 건 두 가지예요. <b>입구가 넓은가</b>, <b>부품이 몇 개인가</b>. " +
               "배앓이 방지 젖병일수록 부품이 많아서 손이 더 가요. 새벽 수유 때는 이 차이가 커요." },

        /* 🌡️(온도계)는 UV 와 상관이 없다 */
        { id: "uv", icon: "🔆", label: "UV 소독기를 써요",
          set: { "filter-sterilization": "uv" },
          tip: "PPSU는 UV를 오래 쬐면 <b>누렇게 변할 수</b> 있고, 실리콘은 <b>끈적해질 수</b> 있어요. " +
               "UV에 제일 자유로운 건 유리예요. 무겁다는 게 값이고요." }
    ];

    var picked = null;

    window.pickBottleCase = function (id) {
        var c = null;
        for (var i = 0; i < CASES.length; i++) if (CASES[i].id === id) c = CASES[i];
        if (!c) return;

        if (picked === id) {                       // 한 번 더 누르면 해제
            picked = null;
            if (typeof window.resetBottleFilters === "function") window.resetBottleFilters();
            paintGuide();
            return;
        }

        if (typeof window.resetBottleFilters === "function") window.resetBottleFilters();

        // 개월수는 배냇함이 아는 값으로 먼저 맞춘다
        if (typeof window.applyGlobalBabyProfile === "function") {
            try { window.applyGlobalBabyProfile(); } catch (e) {}
        }
        Object.keys(c.set).forEach(function (k) { setSel(k, c.set[k]); });

        picked = id;
        paintGuide();
        run();

        var r = document.getElementById("bottle-result-area");
        if (r) setTimeout(function () {
            try { r.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
        }, 150);
    };

    /* 아기가 이미 태어났으면 '출산 준비 중' 은 내 얘기가 아니다.
       (생일이 미래로 적혀 있으면 아직 준비 중이라 그대로 보여준다) */
    function isBorn() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return false;
        var p = String(s).split("-").map(Number);
        if (p.length !== 3 || !p[0]) return false;
        return new Date(p[0], p[1] - 1, p[2]).getTime() <= Date.now();
    }

    function casesHTML() {
        var list = CASES.filter(function (c) { return !(c.id === "ready" && isBorn()); });
        var chips = list.map(function (c, i) {
            var on = (picked === c.id);
            /* ⚠️ 세 칸으로 나누면 한 칸 글자 자리가 80px 남짓이라
                  '소독기 / (UV)를 / 써요' 처럼 세 줄로 쪼개졌다. 두 칸으로 간다.
                  개수가 홀수면 마지막 칸이 한 줄을 다 쓴다. */
            var wide = (list.length % 2 === 1 && i === list.length - 1);
            return '<div onclick="window.pickBottleCase(\'' + c.id + '\')" ' +
                'style="padding:14px 12px; border-radius:14px; cursor:pointer; text-align:center; ' +
                'font-size:13px; font-weight:800; line-height:1.4; word-break:keep-all; text-wrap:balance; transition:0.15s; ' +
                (wide ? 'grid-column:1 / -1; ' : '') +
                (on ? 'background:' + BLUE + '; color:#FFFFFF; border:1px solid ' + BLUE + ';'
                    : 'background:#FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                '<div style="font-size:20px; margin-bottom:5px;">' + c.icon + '</div>' + esc(c.label) + '</div>';
        }).join("");

        var tip = "";
        for (var i = 0; i < CASES.length; i++) {
            if (CASES[i].id === picked) {
                tip = '<div style="margin-top:14px; background:#F0EEFB; border:1px solid #DDD9F5; ' +
                      'border-radius:14px; padding:15px 16px; font-size:13.5px; font-weight:600; ' +
                      'color:var(--gd-blue,#6A61CE); line-height:1.7; word-break:keep-all;">' +
                      CASES[i].icon + ' ' + CASES[i].tip + '</div>';
            }
        }

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">어떤 상황이신가요?</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 18px; line-height:1.6; word-break:keep-all;">' +
                '스펙은 배냇함이 볼게요. 지금 겪고 계신 것만 눌러 주세요</div>' +
            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:9px;">' + chips + '</div>' +
            tip +
        '</div>';
    }

    /* ==========================================================
       2. 몇 개 사야 하나
       ----------------------------------------------------------
       초보가 제일 많이 검색하는데 아무도 안 알려준다.
       제품 정보가 아니라 계산이라서 그렇다.
       배냇함은 수유 기록이 있어서 답할 수 있다.
       ---------------------------------------------------------- */

    function feedRecs() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) {}
        return recs.filter(function (r) { return r && r.type === "feed" && Number(r.timestamp); });
    }
    function isFood(r) { return String(r.subType || "").indexOf("이유식") > -1; }

    /* ⚠️ 이유식까지 '수유' 로 셌고, 반쯤 지난 오늘과 일주일 전 그날까지 평균에 넣어서 하루 횟수가 적게 나왔다.
          젖병으로 먹는 것(분유 · 유축 · 모유)만, 다 지난 날(어제까지 7일)로 센다. */
    function feedsPerDay() {
        var d0 = new Date(); d0.setHours(0, 0, 0, 0);
        var to = d0.getTime(), from = to - 7 * 86400000, byDay = {};
        feedRecs().forEach(function (r) {
            var t = Number(r.timestamp);
            if (isFood(r) || t < from || t >= to) return;
            var d = new Date(t);
            var k = d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
            byDay[k] = (byDay[k] || 0) + 1;
        });
        var days = Object.keys(byDay);
        if (days.length < 3) return null;                 // 사흘치는 있어야 평균이라 부를 수 있다
        var sum = 0;
        days.forEach(function (k) { sum += byDay[k]; });
        return { avg: Math.round(sum / days.length), days: days.length };
    }

    // 기록이 없을 때 쓰는 일반적인 횟수
    function typicalFeeds(m) {
        if (m === null) return 8;
        if (m <= 1) return 10;
        if (m <= 3) return 8;
        if (m <= 6) return 6;
        return 5;
    }

    /* ⚠️ 분유만 먹는 집에도 늘 '모유 + 젖병' 이 골라져 있었다. 지난 2주 기록으로 먼저 골라 둔다.
          모유 직수가 대부분이면 '모유 위주', 분유가 대부분이면 '분유 위주', 그 밖엔 '모유 + 젖병'.
          유축이 대부분이면 젖병은 많이 쓰지만 분유는 아니라서 '모유 + 젖병' 으로 둔다. 기록이 적으면 고르지 않는다. */
    function guessHow() {
        var since = Date.now() - 14 * 86400000, breast = 0, formula = 0, pumped = 0;
        feedRecs().forEach(function (r) {
            if (isFood(r) || Number(r.timestamp) < since) return;
            var sub = String(r.subType || "");
            if (sub.indexOf("모유") > -1) breast++;
            else if (sub.indexOf("유축") > -1) pumped++;
            else formula++;
        });
        var n = breast + formula + pumped;
        if (n < 6) return "mixed";
        if (breast / n >= 0.8) return "breast";
        if (formula / n >= 0.8) return "formula";
        return "mixed";
    }
    var howMode = null;
    window.setBottleHow = function (v) { howMode = v; paintGuide(); };

    /* ⚠️ 돌 지난 아이에게도 '몇 개 사면 될까요? 5~7개' 를 띄웠다.
          '쓰면서 챙길 것' 의 다음에 준비할 것에는 '12개월 · 손잡이 컵 · 젖병 졸업' 이라고 적어 두고서.
          돌부터는 사는 개수 대신 줄여 가는 쪽을 보여 준다. 끊는 날짜는 정해 주지 않는다 (아이마다 다르다). */
    function graduateHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">젖병은 이제 줄여 가는 때예요</div>' +
            '<div style="font-size:13.5px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all; margin-top:-6px;">' +
                '미국소아과학회는 돌부터 젖병을 천천히 줄여 <b>18개월 전에</b> 컵으로 넘어가라고 해요. 한 번에 끊지 말고 <b>낮 젖병부터 하나씩</b> 줄여 가요.</div>' +
            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:14px; padding:14px 16px; margin-top:14px; ' +
                'font-size:13px; font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">' +
                '새로 살 건 젖병보다 <b>손잡이 컵 · 빨대컵</b>이에요. 쓰던 젖병이 망가졌다면 그 개수만 채우세요.</div>' +
            '<div onclick="window.goBottleRoad()" style="margin-top:14px; text-align:center; padding:13px 0; border-radius:12px; ' +
                'background:#F6F2EC; color:' + DARK + '; font-size:13px; font-weight:800; cursor:pointer;">' +
                '컵 · 생우유는 언제 바꾸나요 ›</div>' +
        '</div>';
    }
    /* '쓰면서 챙길 것' 의 '다음에 준비할 것' 카드로 (bottlegear.js 가 그린다) */
    window.goBottleRoad = function () {
        if (typeof window.switchBottleTab === "function") window.switchBottleTab("tools");
        setTimeout(function () {
            var hs = document.querySelectorAll("#view-bottle-tools .matrix-header");
            for (var i = 0; i < hs.length; i++) {
                if (hs[i].textContent.indexOf("다음에 준비할 것") > -1) {
                    var card = hs[i].closest(".matrix-panel") || hs[i];
                    try { card.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
                    return;
                }
            }
        }, 120);
    };

    function howManyHTML() {
        if (!howMode) howMode = guessHow();
        var m = monthsOld();
        if (m !== null && m >= 12) return graduateHTML();
        var real = feedsPerDay();
        var feeds = real ? real.avg : typicalFeeds(m);

        var n, line;
        if (howMode === "breast") {
            n = "1~2개";
            line = "가끔 쓰는 용도라 두 개면 넉넉해요. 안 물 수도 있으니 <b>한 번에 많이 사지 마세요</b>.";
        } else if (howMode === "formula") {
            var once = Math.max(4, feeds);                     // 하루 한 번 몰아서 소독
            var twice = Math.max(3, Math.ceil(feeds / 2) + 1);  // 두 번 나눠서 소독
            n = twice + "~" + once + "개";
            line = "소독을 <b>하루 한 번</b> 몰아서 하면 수유 횟수만큼(" + once + "개), " +
                   "<b>두&nbsp;번 나눠서</b> 하면 " + twice + "개면 돌아가요.";
        } else {
            n = "3~4개";
            line = "젖과 젖병을 같이 쓰면 하루 두세 번쯤 젖병을 써요. 여유분 하나를 더 두는 정도예요.";
        }

        var basis = real
            ? "최근 " + real.days + "일 기록 기준 하루 <b>" + real.avg + "번</b> 수유"
            : (m === null ? "일반적인 기준" : (window.BabyAge ? window.BabyAge.pre("생후 ") : "생후 ") + m + "개월이면 하루 " + feeds + "번쯤으로 잡았어요");

        var chip = function (v, t) {
            var on = (howMode === v);
            return '<div onclick="window.setBottleHow(\'' + v + '\')" ' +
                'style="flex:1; text-align:center; padding:11px 6px; border-radius:11px; cursor:pointer; ' +
                'font-size:12.5px; font-weight:800; ' +
                (on ? 'background:' + DARK + '; color:#FFFFFF;'
                    : 'background:#F6F2EC; color:#7A6F68;') + '">' + t + '</div>';
        };

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">몇 개 사면 될까요?</div>' +

            '<div style="display:flex; gap:7px; margin:-10px 0 16px;">' +
                chip("breast",  "모유 위주") + chip("mixed", "모유 + 젖병") + chip("formula", "분유 위주") +
            '</div>' +

            '<div style="text-align:center; padding:18px 0 14px;">' +
                '<div style="font-size:32px; font-weight:900; color:' + BLUE + '; letter-spacing:-1px;">' + n + '</div>' +
                '<div style="font-size:12px; font-weight:700; color:' + GRAY + '; margin-top:6px;">' + basis + '</div>' +
            '</div>' +

            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:14px; ' +
                'padding:15px 16px; font-size:13.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.7; word-break:keep-all;">' + line + '</div>' +

            '<div style="font-size:12.5px; font-weight:600; color:' + GRAY + '; ' +
                'margin-top:12px; line-height:1.7; word-break:keep-all;">' +
                '처음부터 세트로 다 사지 마세요. <b>한 종류를 두 개 사서 물려보고</b> 잘 먹으면 그때 늘리는 게 안전해요. ' +
                '아기가 안 물면 그대로 짐이 되고, 한 번 쓴 젖병은 되팔기도 어려워요.</div>' +
        '</div>';
    }

    /* ==========================================================
       3. 젖꼭지 단계
       ----------------------------------------------------------
       "3개월이면 M" 같은 표는 브랜드마다 이름이 달라 쓸모가 없다.
       (더블하트 SS·S·M·L / 아벤트 1·2·3구멍)
       같은 개월수라도 아기마다 빠는 힘이 다르다.
       그래서 개월수가 아니라 먹는 모습으로 판단하게 만든다.
       ---------------------------------------------------------- */

    var NIPPLE_KEY = "tosil_nipple_changed";

    /* ⚠️ 이 큐레이터는 저장할 때마다 브라우저 기본 창(alert)을 띄웠다.
          '확인' 을 눌러야 넘어가고, 앱이 싸 보인다. 화면 아래 짧은 안내로 바꾼다.
          (bottleguide.js 가 app.js 바로 다음에 읽혀서, 이 큐레이터 전체에 적용된다) */
    window.bottleToast = function (msg) {
        var old = document.getElementById("bottle-toast");
        if (old) old.remove();
        var t = document.createElement("div");
        t.id = "bottle-toast";
        t.setAttribute("style",
            "position:fixed; left:50%; bottom:calc(96px + env(safe-area-inset-bottom, 0px)); " +
            "transform:translateX(-50%); z-index:100080; width:max-content; max-width:86%; " +
            "background:rgba(74, 65, 60,0.93); color:#FFFFFF; padding:13px 17px; border-radius:14px; " +
            "font-size:13px; font-weight:700; line-height:1.55; text-align:center; word-break:keep-all; " +
            "white-space:pre-line; box-shadow:0 8px 22px rgba(0,0,0,0.18); transition:opacity .25s;");
        t.textContent = String(msg == null ? "" : msg);
        document.body.appendChild(t);
        var ms = Math.min(5200, 2200 + String(msg || "").length * 35);
        setTimeout(function () { t.style.opacity = "0"; }, ms);
        setTimeout(function () { if (t.parentNode) t.remove(); }, ms + 300);
    };
    window.alert = function (msg) { window.bottleToast(msg); };

    window.logNippleChange = function () {
        var today = new Date();
        var key = today.getFullYear() + "-" +
                  String(today.getMonth() + 1).padStart(2, "0") + "-" +
                  String(today.getDate()).padStart(2, "0");
        try { localStorage.setItem(NIPPLE_KEY, key); } catch (e) {}

        // 배냇함 '언제깠지' 에도 같이 적어둔다 — 거기가 기한을 세는 곳이다
        try {
            var list = JSON.parse(localStorage.getItem("tosil_open_records")) || [];
            // '젖꼭지' 가 든 이름을 다 지웠다 (예: '젖꼭지 세정제' 까지). 같은 이름만 바꾼다.
            list = list.filter(function (r) { return r && String(r.name) !== "젖꼭지"; });
            /* 언제깠지가 읽는 모양 그대로 — bottlegear.js 의 '갈 때가 된 것' 과 같은 줄이다.
               (분류 "수유" 를 넣었더니 언제깠지 칩에 undefined 가 찍혔다) */
            list.push({
                id: "nip_" + Date.now(), name: "젖꼭지",
                emoji: "\uD83C\uDF7C", type: "bottle_part", from: "bottle",
                openDate: key, limitDays: 60
            });
            localStorage.setItem("tosil_open_records", JSON.stringify(list));
        } catch (e) {}

        paint();
        alert("젖꼭지 교체일을 적어뒀어요.\n배냇함 툴박스 '언제깠지'에서 다음 교체일을 알려드려요.");
    };

    /* ⚠️ 네 가지를 ' · ' 로 한 줄에 이어 붙였더니 항목이 줄 중간에서 끊겨 읽기 어려웠다. 한 줄에 하나씩. */
    var NIP_UP = ["한 번 먹는 데 <b>30분 넘게</b> 걸려요", "빨다가 지쳐서 잠들어요",
                  "젖꼭지가 쭈그러들었다 펴져요", "먹는 중에 화를 내요"];
    var NIP_DOWN = ["<b>사레</b>가 자주 들려요", "입가로 줄줄 흘러요",
                    "<b>허겁지겁</b> 금방 끝나요", "먹고 나서 자주 게워요"];

    function lines(arr) {
        return arr.map(function (t) {
            return '<div style="display:flex; gap:7px;"><span style="flex-shrink:0;">\u00b7</span><span>' + t + '</span></div>';
        }).join("");
    }

    function nippleHTML() {
        var last = localStorage.getItem(NIPPLE_KEY);
        var since = "";
        if (last) {
            var p = String(last).split("-").map(Number);
            var d = Math.floor((Date.now() - new Date(p[0], p[1] - 1, p[2]).getTime()) / 86400000);
            since = '<div style="background:' + (d >= 60 ? "#FFF2F2" : "#FBF8F3") + '; ' +
                'border:1px solid ' + (d >= 60 ? "#FCA5A5" : "#EDE6DE") + '; border-radius:12px; ' +
                'padding:13px 15px; margin-bottom:14px; font-size:13px; font-weight:800; ' +
                'color:' + (d >= 60 ? "var(--gd-red,#E32636)" : "#7A6F68") + ';">' +
                '마지막 교체 후 <b>' + d + '일</b>' +
                (d >= 60 ? " \u00b7 볼 때가 됐어요" : " 지났어요") + '</div>';     /* 338: '갈 때' — 갈 때가 된 것 카드는 '볼 때' 다 */
        }

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">젖꼭지, 지금 단계 맞나요?</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 18px; line-height:1.6; word-break:keep-all;">' +
                '개월수로 정하는 게 아니에요. 브랜드마다 이름이 다르고(SS·S·M / 1구멍·2구멍) ' +
                '같은 개월수라도 아기마다 빠는 힘이 달라요. <b>먹는 모습</b>으로 보세요.</div>' +

            since +

            '<div style="background:#FFF9E6; border:1px solid #F5E1A4; border-radius:14px; ' +
                'padding:15px 16px; margin-bottom:10px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:var(--gd-gold,#8A6D00); margin-bottom:7px;">' +
                    '⬆️ 한 단계 올릴 때 <span style="font-size:12px; font-weight:700;">\u00b7 더 빨리 나오는 젖꼭지로</span></div>' +
                '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
                    lines(NIP_UP) + '</div>' +
            '</div>' +

            '<div style="background:#F2F0FC; border:1px solid #DDD9F5; border-radius:14px; ' +
                'padding:15px 16px; margin-bottom:10px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:var(--gd-blue,#6A61CE); margin-bottom:7px;">' +
                    '⬇️ 한 단계 내릴 때 <span style="font-size:12px; font-weight:700;">\u00b7 더 천천히 나오는 젖꼭지로</span></div>' +
                '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
                    lines(NIP_DOWN) + '</div>' +
            '</div>' +

            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:14px; ' +
                'padding:15px 16px; font-size:13px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' +
                '🔁 <b>젖병은 그대로 두고 젖꼭지만</b> 바꾸면 돼요. 훨씬 싸요.<br>' +
                '젖꼭지는 제조사마다 <b>2~3달마다</b> 갈라고 해요(치코 2달 · 필립스 아벤트 3달). 쓰기 전에 잡아당겨 보고, 찢어지거나 끈적이면 바로 바꾸세요. ' +
                '떨어져 나간 조각을 아기가 삼킬 수 있어요.</div>' +

            /* ⚠️ 여기 있던 '오늘 젖꼭지 갈았어요' 단추는 흰 바탕에 흰 글씨라 빈 칸으로 보였다.
                  같은 탭 '갈 때가 된 것' 에 날짜까지 고를 수 있는 단추가 이미 있어서 거기로 모은다.
                  두 군데서 누르게 두면 한쪽 화면이 옛 날짜로 남는다. */
            '<div style="margin-top:12px; font-size:12px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '갈아 끼운 날은 <b>갈 때가 된 것</b>에 적어두시면 여기에도 같이 떠요.</div>' +
        '</div>';
    }

    /* ---------- 자리 잡기 ----------
       index.html 은 한 줄도 안 고친다.
       기존 필터 패널 바로 앞에 두 칸(상황 · 몇 개)을 끼워 넣는다. 젖꼭지 단계는 쓰면서 칸으로. -------- */

    var HOST = "bottle-guide";
    var NIP_HOST = "bottle-nipple";

    /* 상황 묻기 · 몇 개 는 '젖병 고르기' 칸, 젖꼭지 단계는 '쓰면서 챙길 것' 칸.
       한 그릇에 셋을 담았더니 bottletabs 가 그릇째 '쓰면서' 칸으로 옮겨 접어버렸다. 그릇을 둘로 나눈다. */
    function paintGuide() {
        var host = document.getElementById(HOST);
        if (!host) return;
        /* 돌이 지나면 '젖병은 이제 줄여 가는 때예요' 를 먼저. 20개월 아이에게도 맨 위가
           '어떤 상황이신가요 (젖병을 안 물어요 · 모유랑 같이 쓰려고요…)' 였다 (빌드 270) */
        var m = monthsOld();
        host.innerHTML = (m !== null && m >= 12) ? howManyHTML() + casesHTML() : casesHTML() + howManyHTML();
    }
    function paintNipple() {
        var box = document.getElementById(NIP_HOST);
        if (box) box.innerHTML = nippleHTML();
    }
    function paint() { paintGuide(); paintNipple(); }
    window.refreshBottleNipple = paintNipple;

    function mountNipple() {
        var ex = document.getElementById(NIP_HOST);
        if (ex) { if (!ex.firstChild) paintNipple(); return; }      // index.html 이 '쓰면서' 칸에 박아 둔 자리
        /* 처음부터 '쓰면서' 칸에 넣는다. 고르기 칸에 붙였다가 옮기면 그 사이 한 번 번쩍 보인다. */
        var tools = document.getElementById("view-bottle-tools");
        var guide = document.getElementById(HOST);
        var box = document.createElement("div");
        box.id = NIP_HOST;
        if (tools) {
            var gear = document.getElementById("bottle-gear");
            if (gear && gear.parentNode === tools) tools.insertBefore(box, gear.nextSibling);
            else tools.appendChild(box);
        } else if (guide && guide.parentNode) {
            guide.parentNode.insertBefore(box, guide.nextSibling);
        } else return;
        paintNipple();
    }

    function mount() {
        /* index.html 에 박아 둔 자리(#bottle-guide)가 있으면 그 자리에 그린다.
           ⚠️ 예전엔 0.2초 뒤에 조건 카드 앞에 새로 끼워 넣어서, 느린 폰에서 그 아래가 통째로 밀려 내려갔다 */
        var ex = document.getElementById(HOST);
        if (ex && ex.getAttribute("data-on")) { mountNipple(); return; }

        /* '고르기' 칸의 직접 조건 패널을 짚는다. 다른 모듈 카드가 먼저 생겨도 헷갈리지 않게. */
        var panel = document.getElementById("bottle-cond") || document.querySelector("#view-bottle-pick > .matrix-panel") || document.querySelector(".matrix-panel");
        if (!panel || !panel.parentNode) return;

        var box = ex;
        if (!box) {
            box = document.createElement("div");
            box.id = HOST;
            panel.parentNode.insertBefore(box, panel);
        }
        box.setAttribute("data-on", "1");

        var head = panel.querySelector(".matrix-header");
        /* index.html 이 처음부터 접어 둔 판(#bottle-cond.bg-folded) — 펴고 접기만 단다 */
        if (panel.id === "bottle-cond") {
            if (head && typeof head.onclick !== "function") head.onclick = function () {
                var folded = !panel.classList.contains("bg-folded");
                panel.classList.toggle("bg-folded", folded);
                var mk = document.getElementById("fold-mark");
                if (mk) mk.textContent = folded ? "펼치기 ▾" : "접기 ▴";
            };
        }
        // (옛 화면) 기존 필터 패널은 '직접 고르실 분' 용으로 접어둔다
        else if (head && !head.getAttribute("data-folded")) {
            head.setAttribute("data-folded", "1");
            head.style.cursor = "pointer";
            head.innerHTML = '직접 조건 고르기 <span id="fold-mark" style="margin-left:auto; ' +
                             'font-size:13px; font-weight:800; color:' + GRAY + ';">펼치기 ▾</span>';
                      var grid = panel.querySelector(".matrix-grid");
            if (grid) {
                /* ⚠️ 격자만 숨기면 패널 여백 28px + 제목 여백 24px 이 그대로 남아
                      빈 상자가 커진다. 접을 때는 여백도 같이 줄인다. */
                var fold = function (on) {
                    grid.style.display = on ? "none" : "grid";
                    panel.style.padding = on ? "18px 24px" : "28px 24px";
                    panel.style.marginBottom = on ? "20px" : "32px";
                    head.style.marginBottom = on ? "0" : "24px";
                    var mk = document.getElementById("fold-mark");
                    if (mk) mk.textContent = on ? "펼치기 ▾" : "접기 ▴";
                };
                fold(true);
                head.onclick = function () { fold(grid.style.display !== "none"); };
            }
        }

        paintGuide();
        mountNipple();
    }

    /* ---------- 시작 ---------- */

    function boot() {
        mount();                    // 타이머 없이 — 탭 정리(bottletabs)가 첫 정리를 하기 전에 그려져 있어야 한다 (예전 0.2초)
        setTimeout(mount, 900);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.bottleGuideDebug = function () {
        var m = monthsOld(), r = feedsPerDay();
        console.log("개월수:", m === null ? "생년월일 없음" : m + "개월");
        console.log("수유 기록:", r ? (r.days + "일치 · 하루 평균 " + r.avg + "번") : "사흘치 미만 (일반 기준 사용)");
        console.log("일반 기준 횟수:", typicalFeeds(m) + "번");
        console.log("고른 상황:", picked || "없음");
        console.log("수유 방식:", howMode);
        console.log("젖꼭지 마지막 교체:", localStorage.getItem(NIPPLE_KEY) || "기록 없음");
        console.log("붙었나:", !!document.getElementById(HOST));
    };
})();
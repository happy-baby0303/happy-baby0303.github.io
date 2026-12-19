/* ============================================================
   배냇함 — 이유식 (foodguide.js) v2

   v1 은 실패했다. 이유가 둘이다.

     1. 계산기를 하나 더 만들었다.
        기존 계량 계산기가 바로 밑에 그대로 있는데 위에 또 얹었으니
        쉬워진 게 아니라 고를 게 하나 더 늘었다.

     2. 단위만 바꾸고 일을 줄이지 못했다.
        "물 밥숟가락 11술" 은 6g 재는 것만큼 귀찮다.
        11번 뜨느니 저울을 쓴다.

   그래서 다시 짰다. 외울 게 하나여야 한다.

        쌀가루 1술  :  물 종이컵 1컵

   이게 거의 정확히 10배죽이다. 두 배 하려면 둘 다 두 배.
   그게 전부다. 계산기가 필요 없어진다.

   그리고 나머지는 다 접어둔다.
   만들기 전에 읽을 게 네 칸이면 그건 도와주는 게 아니다.

   index.html 에서 app.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var BLUE = "#7F77DD";
    var GRAY = "#A3958A";
    var DARK = "#4A413C";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    (function darkVars() {
        if (document.getElementById("fg-vars")) return;
        var st = document.createElement("style");
        st.id = "fg-vars";
        st.textContent =
            ":root{--fg-blue:#6A61CE;--fg-gold:#8A6D00;--fg-red:#C62828;--fg-green:#1F6F52;}" +
            "body.dark-mode{--fg-blue:#7EB6FF;--fg-gold:#E8C766;--fg-red:#FF8A8A;--fg-green:#7FD8B0;}";
        (document.head || document.documentElement).appendChild(st);
    })();

    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }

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

    function stageNow() {
        var el = document.getElementById("food-age");
        if (el && el.value && el.value !== "all") return el.value;
        var m = monthsOld();
        if (m === null) return "early";
        /* ⚠️ 9개월을 후기로 쳤다. 이 큐레이터의 단계표(app.js · 고르는 칸)는 중기 7~9개월 · 후기 10~11개월이다.
              같은 날 위 뱃지는 '중기', 여기 한 끼 양은 '후기' 로 나왔다. */
        if (m < 7) return "early";
        if (m < 10) return "mid";
        if (m < 12) return "late";
        return "done";
    }

    /* 한 끼 양은 아기마다 크게 다르다.
       "초기인데 20g씩 먹는다" 같은 집이 흔한데 단계로만 정하면 안 맞는다.
       기본값은 단계에서 가져오되, 눌러서 고칠 수 있게 한다. */
    var MEAL_KEY = "tosil_meal_size";

    function defaultMeal() {
        var s = stageNow();
        return s === "mid" ? 100 : s === "late" ? 150 : s === "done" ? 200 : 60;
    }
    function mealSize() {
        var v = parseInt(localStorage.getItem(MEAL_KEY), 10);
        return (isFinite(v) && v >= 10 && v <= 400) ? v : defaultMeal();
    }
    /* 브라우저 입력창(prompt) 대신 아래에서 올라오는 창 (shared/curatorui.js) */
    window.setMealSize = function () {
        window.askNumber({
            title: "한 번에 몇 g 정도 먹나요?",
            sub: "모르면 비워 두세요. 지금 단계에 맞춰 잡아 드려요",
            value: mealSize(), unit: "g", min: 10, max: 400,
            onDone: function (v) {
                if (v === null) { try { localStorage.removeItem(MEAL_KEY); } catch (e) {} }
                else { try { localStorage.setItem(MEAL_KEY, String(v)); } catch (e) {} }
                paint();
            }
        });
    };

    /* ==========================================================
       1. 외울 것은 하나뿐
       ----------------------------------------------------------
       쌀가루 한 큰술은 대략 8g, 종이컵 한 컵은 180ml.
       10배죽은 쌀가루 무게의 스무 배쯤 되는 물이니 8 × 20 = 160ml.
       종이컵 한 컵과 거의 같다. 그래서 1술 : 1컵 이 성립한다.

       숫자를 맞추라고 하지 않는다. 마지막 판단은 농도다.
       ---------------------------------------------------------- */

    /* 🔑 이 화면의 핵심
       ────────────────────────────────────────────
       숟가락 크기는 집집마다 다르다.
         계량 큰술 15ml → 쌀가루 약 9g
         집 밥숟가락 12ml → 쌀가루 약 7g
       그래서 "1술 : 종이컵 1컵" 같은 공식은 흔들린다.

       흔들리지 않는 건 부피비 하나다.
         쌀가루 1 : 물 12   (같은 도구로 재면)
       쌀가루 밀도가 물의 약 0.6배라, 무게 1:20 이 부피로는 1:12 가 된다.
       숟가락이 크든 작든 같은 숟가락을 쓰면 비율은 그대로다.

       다만 물을 12번 뜨는 건 일이라, 물은 눈금으로 재게 한다.
       그리고 도구는 고르게 한다 — 종이컵을 안 쓰는 집이 더 많다.
       ──────────────────────────────────────────── */

    var VOL_RATIO = 12;            // 같은 도구 기준 쌀가루 1 : 물 12
    var SPOON_ML  = 13;            // 밥숟가락 평균 (계량 15 · 집숟가락 12 사이)
    var FLOUR_D   = 0.6;           // 쌀가루 밀도 (물 대비)

    var TOOLS = [
        { id: "bottle", icon: "", name: "젖병",     unit: "ml",
          tip: "눈금이 있고 이미 소독돼 있어서 제일 편해요" },
        { id: "cup",    icon: "", name: "계량컵",   unit: "ml",
          tip: "눈금대로 부으면 돼요" },
        { id: "spoon",  icon: "", name: "같은 숟가락", unit: "술",
          tip: "가루 뜬 그 숟가락으로 물도 재세요" },
        { id: "scale",  icon: "", name: "저울",     unit: "g",
          tip: "물 1ml = 1g이라 눈금 그대로예요" }
    ];

    var TOOL_KEY = "tosil_food_tool";
    function toolNow() {
        var v = localStorage.getItem(TOOL_KEY);
        for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].id === v) return TOOLS[i];
        return TOOLS[0];
    }
    window.setFoodTool = function (id) {
        try { localStorage.setItem(TOOL_KEY, id); } catch (e) {}
        paint();
    };

    function batch(n) {
        // ⚠️ 13 × 12 = 156ml 는 젖병 눈금(20ml 칸)으로 맞출 수가 없다.
        //    10 단위로 반올림한다. ±3% 는 농도로 흡수된다.
        var ml = Math.round(n * SPOON_ML * VOL_RATIO / 10) * 10;
        var g = Math.round(n * SPOON_ML * FLOUR_D);     // 쌀가루 무게
        var y = Math.round((g + ml) * 0.8);             // 끓이면서 줄어드는 몫
        /* ⚠️ 반올림이었다. 3술이면 60g 여섯 끼 반인데 7끼로 나와서 마지막 한 끼가 반 공기였다. 다 채운 끼만 센다. */
        return { g: g, ml: ml, y: y, meals: Math.max(1, Math.floor(y / mealSize())) };
    }

    // 도구에 맞춰 물의 양을 말로 바꾼다
    function waterText(n) {
        var t = toolNow(), ml = batch(n).ml;
        if (t.id === "spoon") return (n * VOL_RATIO) + "술";
        if (t.id === "scale") return ml + "g";
        return ml + "ml";
    }

    function formulaCard() {
        var t = toolNow();

        var tools = TOOLS.map(function (x) {
            var on = (x.id === t.id);
            return '<div onclick="window.setFoodTool(\'' + x.id + '\')" ' +
                'style="flex:1; text-align:center; padding:12px 4px; border-radius:12px; cursor:pointer; ' +
                'font-size:12px; font-weight:800; line-height:1.35; ' +
                (on ? 'background:' + DARK + '; color:#FFFFFF;' : 'background:#F6F2EC; color:#7A6F68;') + '">' +
                '<div style="font-size:18px; margin-bottom:4px;">' + x.icon + '</div>' + esc(x.name) + '</div>';
        }).join("");

        var rows = [1, 2, 3].map(function (n) {
            var b = batch(n);
            return '<div style="flex:1; text-align:center; padding:13px 6px; border-radius:12px; ' +
                'background:#FBF8F3; border:1px solid #EDE6DE;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + DARK + ';">' +
                    n + '술 : ' + esc(waterText(n)) + '</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; margin-top:4px;">' +
                    '약 ' + b.y + 'g · ' + b.meals + '끼</div>' +
            '</div>';
        }).join("");

        return '<div class="matrix-panel" style="margin-bottom:16px;">' +

            '<div style="text-align:center; padding:6px 0 16px;">' +
                '<div style="font-size:12px; font-weight:800; color:' + GRAY + '; letter-spacing:0.5px; margin-bottom:10px;">' +
                    '초기 미음, 이것만 외우세요</div>' +
                '<div style="font-size:21px; font-weight:900; color:' + BLUE + '; letter-spacing:-0.8px;">' +
                    '쌀가루 1술 : 물 ' + esc(waterText(1)) + '</div>' +
                '<div style="font-size:12px; font-weight:700; color:' + GRAY + '; margin-top:7px;">' +
                    '가루는 밥숟가락으로, 물은 눈금으로 재는 게 편해요</div>' +
            '</div>' +

            '<div style="font-size:12.5px; font-weight:800; color:#7A6F68; margin-bottom:7px;">물은 뭘로 재세요?</div>' +
            '<div style="display:flex; gap:6px; margin-bottom:8px;">' + tools + '</div>' +
            '<div style="font-size:11.5px; font-weight:700; color:var(--fg-blue); margin-bottom:16px;">' +
                t.icon + ' ' + esc(t.tip) + '</div>' +

            '<div style="display:flex; gap:7px; margin-bottom:14px;">' + rows + '</div>' +

            '<div style="background:#F0EEFB; border:1px solid #DDD9F5; border-radius:13px; ' +
                'padding:14px 15px; font-size:13px; font-weight:700; color:var(--fg-blue); ' +
                'line-height:1.75; word-break:keep-all;">' +
                '⚖️ <b>정확히 안 맞아도 돼요.</b> 다 끓이고 숟가락으로 떠서 ' +
                '<b>주르륵 흐르면</b> 초기 미음이 맞아요. 되직하면 물을 조금 더, ' +
                '너무 묽으면 1~2분 더 끓이면 돼요.</div>' +

            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:13px; ' +
                'padding:14px 15px; margin-top:10px; font-size:12.5px; font-weight:700; ' +
                'color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
                '💡 <b>숟가락이 크든 작든 상관없어요.</b> 집집마다 숟가락이 다르니까 ' +
                '<b>같은 숟가락으로 가루 1 : 물 12</b>. 이 비율만 지키면 돼요. ' +
                '물을 열두 번 뜨기 번거로우면 위에서 젖병이나 계량컵을 고르세요.</div>' +

            '<div style="font-size:12px; font-weight:700; color:' + GRAY + '; ' +
                'margin-top:11px; line-height:1.7; word-break:keep-all;">' +
                '중기부터는 물을 조금씩 줄이세요. <b>8배죽은 이 물의 8할, 6배죽은 6할</b>쯤이에요. ' +
                '그때쯤이면 눈대중이 이미 생기셨을 거예요.</div>' +
        '</div>';
    }

    /* ==========================================================
       2. 지금 상태만 짧게 — 기록이 있을 때만 뜬다
       ---------------------------------------------------------- */

    function tests() {
        var db = {};
        try { db = JSON.parse(localStorage.getItem("tosil_food_calendar")) || {}; } catch (e) {}
        var out = [];
        Object.keys(db).forEach(function (day) {
            (db[day] || []).forEach(function (r) {
                if (r && r.type === "test" && r.ingredient && !r.past) {
                    out.push({ day: day, name: String(r.ingredient).trim(), status: r.status || "pass" });
                }
            });
        });
        out.sort(function (a, b) { return a.day < b.day ? 1 : -1; });
        return out;
    }

    function daysSince(dayStr) {
        var p = String(dayStr).split("-").map(Number);
        if (p.length !== 3) return null;
        var d = new Date(p[0], p[1] - 1, p[2]); d.setHours(0, 0, 0, 0);
        var t = new Date(); t.setHours(0, 0, 0, 0);
        return Math.floor((t - d) / 86400000);
    }

    function statusLine() {
        var list = tests();
        if (!list.length) return "";
        var last = list[0];
        var d = daysSince(last.day);
        if (d === null) return "";

        var bg, bd, col, txt;
        if (last.status === "fail") {
            bg = "#FFF2F2"; bd = "#FCA5A5"; col = "var(--fg-red)";
            txt = "⚠️ <b>" + esc(last.name) + "</b>에서 이상이 있었어요 · 다음 진료 때 꼭 말씀하세요";
        } else if (d < 3) {
            bg = "#FFF9E6"; bd = "#FDE68A"; col = "var(--fg-gold)";
            var free = new Date(); free.setDate(free.getDate() + (3 - d));
            txt = "⏳ <b>" + esc(last.name) + "</b> 지켜보는 " + (d + 1) + "일째 · 새 재료는 <b>" + (free.getMonth() + 1) + "월 " + free.getDate() + "일</b>부터 주세요";
        } else {
            bg = "#EAF7F1"; bd = "#A7DFC8"; col = "var(--fg-green)";
            txt = "✅ <b>" + esc(last.name) + "</b> 통과 · 새 재료를 시작하셔도 돼요";
        }

        return '<div style="background:' + bg + '; border:1px solid ' + bd + '; border-radius:13px; ' +
            'padding:14px 15px; margin-bottom:16px; font-size:13px; font-weight:700; ' +
            'color:' + col + '; line-height:1.7; word-break:keep-all;">' + txt + '</div>';
    }

    /* ==========================================================
       3. 나머지는 접어둔다
       ----------------------------------------------------------
       만들기 전에 읽을 게 네 칸이면 그건 도와주는 게 아니다.
       필요할 때만 펼쳐지게 한다.
       ---------------------------------------------------------- */

    var BASICS = [
        ["1", "재료 손질", "소고기는 <b>찬물에 20분</b>쯤 담가 핏물을 빼요. 채소는 질긴 줄기·씨·껍질을 도려내고 이파리나 과육만 쓰세요."],
        ["2", "익혀서 곱게 갈기", "고기는 푹 삶고 <b>삶은 물은 버리지 마세요.</b> 그게 육수예요. 채소는 1분 데치거나 쪄요."],
        ["3", "⭐ 찬물에 가루를 먼저", "여기가 제일 많이 실패해요. <b>뜨거운 물에 쌀가루를 넣으면 수제비처럼 떡져요.</b> 다 식은 물에 넣고 덩어리 없이 풀어주세요."],
        ["4", "센 불 → 끓으면 약불 5~7분", "파르르 끓어오르면 <b>곧바로 제일 약한 불</b>로. 주걱으로 바닥을 긁듯이 계속 저어주세요."],
        ["5", "고운 체에 거르기", "초기에는 <b>필수</b>예요. 곱게 갈아도 목에 걸리는 조각이 남아요."],
        ["6", "식혀서 소분", "한 김 식으면 나눠 담아 <b>2시간 안에</b> 냉장·냉동하세요. 냉장은 고기가 들었으면 <b>하루</b>, 곡류·채소만이면 <b>이틀</b>. 냉동은 <b>한 달</b>을 넘기지 마세요."]   /* 282: '냉장 2일' — 고기가 든 건 하루 (일리노이대 확장교육 · 미국 농무부 기준) */
    ];

    function basicsBody() {
        return BASICS.map(function (s) {
            return '<div style="display:flex; gap:11px; padding:13px 0; border-bottom:1px solid #F6F2EC;">' +
                '<div style="width:24px; height:24px; flex-shrink:0; border-radius:50%; ' +
                    'background:' + (s[0] === "3" ? "var(--fg-gold)" : BLUE) + '; color:#FFFFFF; ' +
                    'display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:900;">' +
                    s[0] + '</div>' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:13.5px; font-weight:900; color:' + DARK + '; margin-bottom:4px;">' + s[1] + '</div>' +
                    '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">' + s[2] + '</div>' +
                '</div>' +
            '</div>';
        }).join("");
    }

    function signBody() {
        return '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:12px; padding:14px; margin-bottom:9px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:var(--fg-red); margin-bottom:6px;">두 가지가 같이 오면 바로 119</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
            '전신 두드러기 · 쌕쌕거림 · 입술이나 눈두덩 붓기 · 반복 구토 · 축 처짐<br>' +
            '먹던 것을 <b>즉시 멈추고</b> 눕히세요. 숨이 차 보이면 앉히고, 토할 것 같으면 옆으로. ' +
            '<b>좋아 보여도 병원에 가야 해요.</b> 몇 시간 뒤 다시 심해지기도 해요.</div></div>' +

        '<div style="background:#FFF9E6; border:1px solid #FDE68A; border-radius:12px; padding:14px; margin-bottom:9px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:var(--fg-gold); margin-bottom:6px;">그 재료를 빼고 진료</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
            '두드러기 · 평소와 다른 설사 · 피 섞인 변 · 먹고 나서 심하게 보챔</div></div>' +

        '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:12px; padding:14px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:#7A6F68; margin-bottom:6px;">이건 알레르기가 아닐 수 있어요</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
            '다른 증상 없이 <b>입 주변만</b> 살짝 빨개지는 건 알레르기가 아닐 수 있어요(토마토·딸기·귤처럼 산이 강한 것). 먹인 뒤 닦아 주세요.<br>' +
            '변에 <b>재료가 그대로</b> 보이는 것도 흔해요. 아직 소화가 덜 되는 것뿐이에요.<br>' +
            '애매하면 <b>119에 전화해서 물어보셔도 돼요.</b> 무료고 24시간 해요.</div></div>' +

        '<div style="font-size:11.5px; font-weight:600; color:' + GRAY + '; margin-top:10px; line-height:1.7;">' +
            '진단은 의사가 해요. <b>심한 아토피가 있거나 음식 알레르기가 있었던 아기</b>는 땅콩·달걀을 시작하기 전에 소아과와 먼저 상의하세요. ' +
            '가족 중에 알레르기가 있다는 것만으로 늦출 필요는 없어요.</div>';   /* 282: 호주 ASCIA — 고위험 아기도 첫해 안에. NIAID 2017 — 심한 아토피 · 달걀 알레르기는 먼저 평가 */
    }

    var open = { basics: false, sign: false };

    window.toggleFoodFold = function (k) { open[k] = !open[k]; paint(); };

    function fold(k, icon, title, sub, body) {
        return '<div class="matrix-panel" style="margin-bottom:12px; padding:18px 20px;">' +
            '<div onclick="window.toggleFoodFold(\'' + k + '\')" ' +
                'style="display:flex; align-items:center; gap:11px; cursor:pointer;">' +
                '<div style="font-size:19px;">' + icon + '</div>' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:14.5px; font-weight:900; color:' + DARK + ';">' + esc(title) + '</div>' +
                    '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; margin-top:2px;">' + esc(sub) + '</div>' +
                '</div>' +
                '<div style="font-size:13px; font-weight:800; color:' + GRAY + ';">' +
                    (open[k] ? "접기 ▴" : "펼치기 ▾") + '</div>' +
            '</div>' +
            (open[k] ? '<div style="margin-top:14px;">' + body + '</div>' : '') +
        '</div>';
    }

    /* ---------- 자리 잡기 ----------
       ⚠️ v1 의 잘못: 계산기를 하나 더 만들어놓고 기존 것을 그대로 뒀다.
          같은 일을 하는 게 둘이면 쉬워진 게 아니라 고를 게 늘어난 것이다.
          기존 계량 계산기는 접어서 '저울 쓰실 분' 용으로 내린다. -------- */

    var HOST = "food-guide";

    /* ==========================================================
       자리를 둘로 나눈다
       ----------------------------------------------------------
       지금까지는 네 칸(공식·미음기본·사흘규칙·이상신호)이
       한 덩어리 안에 있었다. 그러니 화면을 탭으로 나눌 때
       '알레르기 이상 신호' 라는 글자 때문에 통째로 알레르기 탭에 갔다.

       🍚 레시피 탭  →  미음 만들기 (공식 + 순서 + 저울)  = fg-cook
       🚦 알레르기 탭 →  사흘 규칙 + 이상 신호            = fg-aller
       ========================================================== */

    function paint() {
        var a = document.getElementById("fg-cook");
        if (a) a.innerHTML = notYetCard() + mixCard();

        var b = document.getElementById("fg-aller");
        if (b) b.innerHTML = statusLine() +
            fold("rule",  "🚦", "새 재료는 사흘씩", "하나씩, 아침에, 사흘 이상", ruleBody()) +
            (liteNow() ? "" : fold("sign",  "🚨", "알레르기 이상 신호", "언제 병원에 가야 하는지", signBody()));
    }

    /* ---------- 아직 이유식 전 ----------
       배 속 아기 · 3개월 전 아기에게도 레시피 탭 맨 위가 '미음 · 우리 아기 4끼' 였고 그 밑이 추천 식단이라,
       지금 시작하라는 말처럼 읽혔다. 언제쯤인지 먼저 말하고, 미음 카드는 접어 둔다 (빌드 270).
       말은 홈 '오늘 챙길 것' · 바꿀 때 알림과 같게 — 5개월에 '보통 6개월 무렵 쌀미음부터 시작해요' (homefix.js · nextstep.js) */
    function unborn() {
        try { return typeof window.curatorAgeText === "function" && window.curatorAgeText() === "출산 준비"; } catch (e) { return false; }
    }
    function beforeSolids() {
        var m = monthsOld();
        return unborn() || (m !== null && m < 4);
    }
    /* (교정) 생일에서 6개월 뒤 그달. 해가 바뀌면 해도 적는다 */
    function startMonthText() {
        var s = window.BabyAge ? window.BabyAge.key() : localStorage.getItem("tosil_startDate");
        var p = String(s || "").split("-").map(Number);
        if (p.length !== 3 || !p[0]) return "";
        var d = new Date(p[0], p[1] - 1 + 6, 1);
        return (d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + "년 " : "") + (d.getMonth() + 1) + "월";
    }
    function notYetCard() {
        if (!beforeSolids()) return "";
        var when = startMonthText();
        var who = esc(typeof window.babyNm === "function" ? window.babyNm("는") : babyName() + "는");
        return '<div class="matrix-panel" style="margin-bottom:16px;">' +
            '<div class="matrix-header">이유식은 아직이에요</div>' +
            '<div style="font-size:13.5px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all; margin-top:-6px;">' +
                '보통 <b>6개월 무렵</b> 쌀미음부터 시작해요.' +
                (when ? ' ' + who + ' <b>' + when + '</b>쯤이에요.' : '') + '</div>' +
            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:14px; padding:14px 16px; margin-top:14px; ' +
                'font-size:13px; font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">' +
                '목을 잘 가누고, 잡아 주면 앉아 있고, 어른이 먹는 걸 보며 입을 오물거리면 시작할 때가 가까워요.</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:' + GRAY + '; margin-top:12px; line-height:1.7; word-break:keep-all;">' +
                '5개월이 되면 홈에서 먼저 알려 드려요.</div>' +
        '</div>';
    }
    /* 접었을 때 한 줄 — 시작 전엔 '초기에 쓰던' 이 아니다 */
    function mixSubText() {
        var m = monthsOld();
        if (beforeSolids()) return "처음 시작할 때 쓰는 쌀가루 : 물 비율";
        return (m !== null && m < 7) ? "초기 쌀가루 : 물 비율" : "초기에 쓰던 쌀가루 : 물 비율";
    }

    /* ---------- 미음 만들기 — 셋을 하나로 ---------- */

    /* 7개월이 지나면(중기부터) '초기 미음' 카드가 레시피 탭 맨 위를 다 차지했다.
       그때는 한 줄로 접어 두고 누르면 편다. 늦게 시작해서 '초기 이유식' 으로 적어 둔 집은 8개월까지 펴 둔다. */
    var mixOpen = null;
    function mixStartsOpen() {
        var m = monthsOld();
        if (beforeSolids()) return false;      // 시작 전엔 위에 '이유식은 아직이에요' 가 있고, 미음 카드는 접어 둔다 (빌드 270)
        if (m === null || m < 7) return true;
        var st = localStorage.getItem("tosil_feedingStage") || "";
        return st.indexOf("초기") > -1 && m <= 8;
    }
    window.toggleMixCard = function () { mixOpen = !(mixOpen === null ? mixStartsOpen() : mixOpen); paint(); };

    function mixCard() {
        if (!(mixOpen === null ? mixStartsOpen() : mixOpen)) {
            return '<div class="matrix-panel" onclick="window.toggleMixCard()" style="margin-bottom:16px; padding:18px 20px; cursor:pointer;">' +
                '<div style="display:flex; align-items:center; gap:11px;">' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="font-size:14.5px; font-weight:900; color:' + DARK + ';">미음 만들기</div>' +
                        '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; margin-top:2px;">' + mixSubText() + '</div>' +
                    '</div>' +
                    '<div style="font-size:13px; font-weight:800; color:' + GRAY + ';">펼치기 ▾</div>' +
                '</div>' +
            '</div>';
        }
        var c = batch(spoons), t = toolNow();
        var name = esc(babyName());

        var toolBtns = TOOLS.map(function (x) {
            var on = (x.id === t.id);
            return '<div onclick="window.setFoodTool(\'' + x.id + '\')" ' +
                'style="flex:1; text-align:center; padding:9px 3px; border-radius:10px; cursor:pointer; ' +
                'font-size:12px; font-weight:800; ' +
                (on ? 'background:' + DARK + '; color:#FFFFFF;' : 'background:#F6F2EC; color:#7A6F68;') +
                '">' + x.icon + ' ' + x.name + '</div>';
        }).join("");

        var amtBtns = [1, 2, 3, 4, 5].map(function (n) {
            var on = (n === spoons), b = batch(n);
            return '<div onclick="window.setMixSpoons(' + n + ')" ' +
                'style="flex:1; text-align:center; padding:11px 2px; border-radius:11px; cursor:pointer; ' +
                (on ? 'background:' + BLUE + '; color:#FFFFFF;' : 'background:#FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                '<div style="font-size:13.5px; font-weight:900;">' + n + '술</div>' +
                '<div style="font-size:10px; font-weight:700; opacity:0.75; margin-top:2px;">' +
                    b.meals + '끼</div>' +
            '</div>';
        }).join("");

        return '<div class="matrix-panel" style="margin-bottom:16px;">' +

            (mixStartsOpen()
                ? '<div class="matrix-header">미음 만들기</div>'
                : '<div class="matrix-header" onclick="window.toggleMixCard()" style="display:flex; justify-content:space-between; align-items:center; cursor:pointer;">' +
                    '<span>미음 만들기</span><span style="font-size:13px; font-weight:800; color:' + GRAY + ';">접기 ▴</span></div>') +

            '<div style="text-align:center; padding:2px 0 16px;">' +
                '<div style="font-size:21px; font-weight:900; color:' + BLUE + '; letter-spacing:-0.8px;">' +
                    '쌀가루 ' + spoons + '술 : 물 ' + waterText(spoons) + '</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; margin-top:6px;">' +
                    '완성 약 ' + c.y + 'g · ' + name + ' ' + c.meals + '끼' +
                    '<span onclick="window.setMealSize()" style="margin-left:6px; color:' + BLUE + '; ' +
                        'font-weight:800; cursor:pointer;">한 끼 ' + mealSize() + 'g ✎</span></div>' +
            '</div>' +

            '<div style="font-size:11.5px; font-weight:800; color:#7A6F68; margin-bottom:6px;">얼마나 만들까요</div>' +
            '<div style="display:flex; gap:5px; margin-bottom:14px;">' + amtBtns + '</div>' +

            '<div style="font-size:11.5px; font-weight:800; color:#7A6F68; margin-bottom:6px;">물은 뭘로 재세요</div>' +
            '<div style="display:flex; gap:5px; margin-bottom:8px;">' + toolBtns + '</div>' +
            '<div style="font-size:11px; font-weight:700; color:' + GRAY + '; margin-bottom:14px;">' +
                t.icon + ' ' + esc(t.tip) + '</div>' +

            '<div style="background:#FFF9E6; border:1px solid #FDE68A; border-radius:13px; ' +
                'padding:14px 15px; font-size:12.5px; font-weight:700; color:var(--fg-gold); ' +
                'line-height:1.7; word-break:keep-all; margin-top:4px;">' +
                '⚖️ <b>정확히 안 맞아도 괜찮아요.</b> 다 끓이고 숟가락으로 떠서 ' +
                '<b>주르륵 흐르면</b> 초기 미음이 맞아요. 되직하면 물을 조금 더, 묽으면 1~2분 더 끓이면 돼요.<br>' +
                /* ⚠️ '숟가락 크기 상관없어요' 는 물도 같은 숟가락으로 잴 때만 맞다. ml 로 재면 310ml 는 밥숟가락 기준이라
      티스푼으로 가루를 뜨면 세 배 가까이 묽어진다. 도구에 따라 말을 바꾼다. */
                (t.id === 'spoon'
                    ? '숟가락이 크든 작든 상관없어요. <b>같은 숟가락으로 가루 1 : 물 12</b>만 지키면 돼요.'
                    : '쌀가루는 <b>밥숟가락으로 깎아서</b> 뜨세요. 숟가락이 더 크거나 작으면 물 양도 달라져요.') + '</div>' +

        '</div>';
    }

    var spoons = 2;
    window.setMixSpoons = function (n) { spoons = n; paint(); };

    /* ---------- 사흘 규칙 본문 (기존 카드에서 떼어냄) ---------- */

    /* 플레이 앱에서는 응급 처치 안내를 숨긴다 (shared/curatorlite.js) */
    function liteNow() { try { return typeof window.isPlayLite === 'function' && window.isPlayLite(); } catch (e) { return false; } }

    function ruleBody() {
        return '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
            'line-height:1.75; word-break:keep-all;">' +
            '새 재료는 <b>하나씩, 아침에, 사흘 이상</b> 지켜보고 다음으로 넘어가세요. ' +
            '아침에 주는 건 <b>낮 동안 병원에 갈 수 있어서</b>예요.<br><br>' +
            '탈 없이 넘어간 <b>달걀·땅콩</b>은 그 뒤에도 꾸준히 주세요. 한 번 먹여 보고 끝내지 않는 게 좋아요.<br><br>' +
            (liteNow() ? '먹고 나서 평소와 다른 모습이 보이면 <b>바로 소아과에 물어보세요.</b> ' : '') +
            '이상이 있었던 재료는 다시 먹이지 말고, <b>다음 진료 때 꼭 말씀하세요.</b></div>';
    }

    function mount() {
        var c = document.querySelector("main.container") || document.querySelector(".container");
        if (!c) return;

        /* 탭으로 나뉜 뒤로는 '컨테이너 직계' 가 아니라 '탭 칸의 직계' 를 찾아야 한다.
           안 그러면 카드가 탭 밖에 붙어서 어느 탭에서나 보인다. */
        function stop(node) {
            if (!node) return false;
            if (node === c) return true;
            var id = node.id || "";
            return id === "tab-recipe" || id === "tab-plan" || id === "tab-allergy";
        }
        function topOf(el) {
            var p = el, g = 0;
            while (p && p.parentNode && !stop(p.parentNode) && g++ < 20) p = p.parentNode;
            return (p && stop(p.parentNode)) ? p : null;
        }

        // 🍚 레시피 탭 자리 — 기존 계량 계산기 카드 바로 앞
        if (!document.getElementById("fg-cook")) {
            var anchor = topOf(document.getElementById("food-calc-body"));
            if (anchor) {
                var a = document.createElement("div");
                a.id = "fg-cook";
                anchor.parentNode.insertBefore(a, anchor);
            }
        }

        // 🚦 알레르기 탭 자리 — 식재료 신호등 카드 바로 앞
        if (!document.getElementById("fg-aller")) {
            var t = topOf(document.getElementById("traffic-light-result"));
            if (t) {
                var b = document.createElement("div");
                b.id = "fg-aller";
                t.parentNode.insertBefore(b, t);
            }
        }

        // 기존 '이유식 계량 계산기' 카드는 접어둔다 — 위 카드가 그 일을 한다
        var body = document.getElementById("food-calc-body");
        if (body && !body.getAttribute("data-fg")) {
            body.setAttribute("data-fg", "1");
            body.style.display = "none";
        }

        paint();
    }

    function boot() {
        mount();                    // 타이머 없이 — index.html 에 박아 둔 자리에 보여 주기 전에 (예전 0.2초)
        setTimeout(mount, 900);

        ["saveTestRecord", "saveMealRecord", "deleteFoodRecord"].forEach(function (n) {
            var orig = window[n];
            if (typeof orig !== "function" || orig.__fg) return;
            var w = function () { var o = orig.apply(this, arguments); setTimeout(paint, 80); return o; };
            w.__fg = true;
            window[n] = w;
        });

        var sel = document.getElementById("food-age");
        if (sel) sel.addEventListener("change", function () { setTimeout(paint, 40); });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.foodGuideDebug = function () {
        console.log("개월수:", monthsOld() === null ? "생년월일 없음" : monthsOld() + "개월", "· 단계:", stageNow());
        console.log("한 끼 기준:", mealSize() + "g");
        [1,2,3].forEach(function (n) {
            var b = batch(n);
            console.log("   " + n + "술 : " + n + "컵  →  약 " + b.y + "g · " + b.meals + "끼");
        });
        var t = tests();
        console.log("재료 테스트 기록:", t.length + "건");
        if (t[0]) console.log("   최근:", t[0].name, t[0].day, (daysSince(t[0].day) + 1) + "일째",
                              t[0].status === "fail" ? "⚠️ 이상" : "✅ 통과");
        console.log("기존 계산기 접힘:", !!(document.getElementById("food-calc-body") &&
            document.getElementById("food-calc-body").getAttribute("data-fg")));
        console.log("붙었나:", !!document.getElementById(HOST));
    };
})();
/* ============================================================
   배냇함 — 다음엔 뭘 먹여볼까 (nextfood.js)

   알레르기 탭에는 검색·달력·도감이 다 있다.
   그런데 부모가 매번 검색하는 건 이거다.

       "이제 뭘 줘야 하지?"

   앱은 이미 답을 낼 재료를 갖고 있다.
       · 아기가 몇 개월인지
       · 지금까지 뭘 통과했는지
       · 어떤 재료에서 탈이 났는지
       · 마지막 테스트가 며칠째인지

   그래서 다음 재료 하나를 골라주고, 왜 그건지 말해준다.
   그리고 사흘 규칙을 여기서 지켜준다 —
   아직 사흘이 안 지났으면 다음 걸 권하지 않는다.

   ⚠️ 무료다. 알레르기는 안전이라 잠그지 않는다.
      PLUS 는 '일주일치를 대신 짜주는 수고' 뿐이다.

   index.html 에서 app.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var BLUE = "#7F77DD", GRAY = "#A3958A", DARK = "#4A413C", GREEN = "#1F9D6B";
    var CAL = "tosil_food_calendar";
    var ID = "next-food";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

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

    /* 배 속 아기 — 생일 칸에 예정일을 넣은 집 (맨 위 뱃지 '출산 준비' 와 같은 기준) */
    function unborn() {
        try { return typeof window.curatorAgeText === "function" && window.curatorAgeText() === "출산 준비"; } catch (e) { return false; }
    }

    /* ---------- 순서 ----------
       흔히 권하는 차례를 따른다.
       쌀 → 채소 → 소고기(철분) → 닭 → 달걀 → 과일 · 땅콩 → 흰살생선 → 두부
       282: 달걀 · 땅콩은 늦추지 않는다. 대한소아청소년과학회 — 4~6개월 넘게 늦춰야 알레르기가 예방된다는 증거는 없다.
            호주 ASCIA — 이유식을 시작하고 곧 익힌 달걀 · 알맞은 형태의 땅콩. 심한 아토피 · 음식 알레르기가 있었다면
            소아과 상의가 먼저 (NIAID 2017) — 그 말은 땅콩 칸에 적어 둔다.
            '흰자보다 노른자가 먼저예요' · '과일은 채소를 몇 가지 통과한 뒤가 좋아요' 는 지침에 없는 순서였다
            (대한소아청소년과학회: 과일을 먼저 줘도 채소를 싫어하게 된다는 근거는 없다).
       -------- */

    var ORDER = [
        { n: "쌀",       m: 4,  why: "알레르기 반응이 드물어 첫 이유식으로 많이 써요" },
        { n: "애호박",    m: 4,  why: "부드럽고 맛이 순해 첫 채소로 많이 써요" },
        { n: "감자",     m: 4,  why: "단맛이 순해서 잘 받아들여요" },
        { n: "브로콜리",  m: 5,  why: "꽃송이만 데쳐 곱게 갈면 초기에도 돼요", mid: "꽃송이만 데쳐 잘게 다져 주세요" },
        { n: "청경채",    m: 5,  why: "질긴 줄기를 빼고 잎만 쓰면 부드러워요" },
        { n: "소고기",    m: 5,  why: "생후 6개월쯤부터 철분이 부족해져요. 늦지 않게 시작하세요" },
        { n: "고구마",    m: 5,  why: "달아서 잘 먹는 편이라 초기에 많이 써요" },
        { n: "양배추",    m: 5,  why: "심을 빼고 잎만 쓰세요" },
        { n: "단호박",    m: 5,  why: "달아서 잘 먹는 편이에요" },
        { n: "당근",     m: 6,  why: "푹 익혀 곱게 갈아 주세요. 데쳤다면 그 물은 버려요", mid: "푹 익혀 잘게 다져 주세요. 데쳤다면 그 물은 버려요" },
        { n: "닭안심",    m: 6,  why: "소고기를 통과했다면 다음 단백질로 좋아요" },
        { n: "달걀",     m: 6,  why: "완전히 익혀서 조금씩. 늦게 시작한다고 알레르기를 막아 주지는 않아요" },
        { n: "시금치",    m: 6,  why: "잎만 데쳐 쓰고, 데친 물은 버려요" },
        { n: "사과",     m: 6,  why: "강판에 갈거나 쪄서 퓨레로 줘요", mid: "쪄서 잘게 다지거나 강판에 갈아 줘요" },
        { n: "땅콩버터",  m: 6,  why: "무가당 땅콩버터를 이유식에 묽게 풀어 아주 조금. 심한 아토피나 달걀 알레르기가 있었다면 먼저 소아과와 상의하세요" },
        { n: "배",       m: 6,  why: "물이 많고 달아서 잘 먹는 편이에요" },
        { n: "오트밀",    m: 6,  why: "'밀 함유' 표시가 있는 제품도 있어요. 처음엔 조금만" },
        { n: "대구살",    m: 7,  why: "흰살생선부터 시작해요. 가시를 꼼꼼히 발라 주세요" },
        { n: "두부",     m: 7,  why: "대두라 반응이 나올 수 있으니 아침에 소량으로" },
        { n: "완두콩",    m: 7,  why: "삶아서 얇은 껍질을 벗기고 으깨면 중기부터 쓸 수 있어요" },
        { n: "바나나",    m: 7,  why: "잘 익은 걸 으깨 줘요. 덜 익은 건 변을 단단하게 할 수 있어요" },
        { n: "가자미",    m: 8,  why: "흰살생선 두 번째로 무난해요" },
        { n: "콩나물",    m: 9,  why: "대두라 두부를 통과한 뒤가 좋아요" },
        { n: "토마토",    m: 9,  why: "다른 증상 없이 입 주변만 빨개지는 건 알레르기가 아닐 수 있어요. 먹인 뒤 닦아 주세요" }
    ];

    var KEEP = /^(쌀|소고기)$/;
    var CAREFUL = /^(대구살|가자미|두부|달걀|땅콩버터|콩나물|오트밀|토마토)$/;
    function inFridge(n) {
        try { return !!(window.Fridge && typeof window.Fridge.has === "function" && window.Fridge.has(n)); } catch (e) { return false; }
    }

    function records() {
        var db = {};
        try { db = JSON.parse(localStorage.getItem(CAL)) || {}; } catch (e) {}
        var out = [];
        Object.keys(db).forEach(function (day) {
            (db[day] || []).forEach(function (r) {
                if (r && r.type === "test" && r.ingredient)
                    out.push({ day: day, name: String(r.ingredient).trim(), status: r.status || "pass", past: !!r.past });
            });
        });
        out.sort(function (a, b) { return a.day < b.day ? 1 : -1; });
        return out;
    }

    function daysSince(day) {
        var p = String(day).split("-").map(Number);
        if (p.length !== 3) return null;
        var d = new Date(p[0], p[1] - 1, p[2]); d.setHours(0, 0, 0, 0);
        var t = new Date(); t.setHours(0, 0, 0, 0);
        return Math.floor((t - d) / 86400000);
    }

    function pick() {
        var m = monthsOld();
        var recs = records();
        var pass = {}, fail = {};
        recs.forEach(function (r) {
            if (r.status === "fail") fail[r.name] = 1; else pass[r.name] = 1;
        });

        /* ⚠️ 글자가 조금만 겹쳐도 '해본 재료' 로 쳤다. '배추' 를 해봤으면 '배' 를,
              '찹쌀' 을 해봤으면 '쌀' 을 영영 안 권했다. 이름을 다듬어 같은 것만 같다고 본다.
              ('소고기 안심' → 소고기 · '노른자' → 달걀 노른자 는 해본 것으로 친다) */
        /* 283: '계란' 으로 적은 것도 '달걀' 로 본다 (이 목록은 '달걀') */
        var nz = function (s) { return String(s || "").replace(/\([^)]*\)/g, "").replace(/\s+/g, "").replace(/계란/g, "달걀"); };
        var keys = Object.keys(pass).concat(Object.keys(fail)).map(nz);
        /* 332: 같은 재료일 때만 해본 것 — 노른자만 먹여 봤으면 달걀(흰자까지)은 아직이다 (shared/foodfamily.js tried) */
        var FFt = window.FoodFamily && window.FoodFamily.tried ? window.FoodFamily : null;
        var tried = Object.keys(pass).concat(Object.keys(fail));
        var known = FFt ? function (n) { return FFt.tried(n, tried); } : function (n) {
            var t = nz(n);
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (!k) continue;
                if (k === t) return true;
                if (t.length >= 2 && k.indexOf(t) === 0) return true;
                if (k.length >= 2 && (t.indexOf(k) === 0 || t.slice(-k.length) === k)) return true;
            }
            return false;
        };

        /* 283: 반응이 있었던 재료와 같은 무리는 권하지 않는다 — 흰자에 반응이 있었는데 '달걀' 을,
                대구살에 반응이 있었는데 '가자미' 를 권했다 (shared/foodfamily.js) */
        var failNames = Object.keys(fail), FF = window.FoodFamily;
        var pool = ORDER.filter(function (x) {
            if (known(x.n)) return false;
            if (FF && failNames.length && FF.hit(x.n, failNames, function () { return false; })) return false;
            if (m !== null && m + 1 < x.m) return false;      // 아직 이른 것
            return true;
        });

        /* 🧊 우리 집 냉장고(fridge.js)에 있는 재료부터 — 순서를 크게 흐트러뜨리지 않게, 바로 다음 셋 안에서만.
           ⚠️ 냉장고에 감자가 있어도 순서대로 애호박을 권해서 장을 또 봐야 했다.
           ⚠️ 쌀(첫 이유식) · 소고기(6개월부터 철분)는 건너뛰지 않는다.
              반응을 지켜봐야 하는 재료(생선 · 두부 · 달걀 · 땅콩버터 · 콩나물 · 오트밀 · 토마토)는 냉장고에 있다고 앞당기지 않고,
              그 차례면 건너뛰지도 않는다 — 늦추지 않는 게 낫다. */
        var next = pool[0] || null, skipped = null;
        if (next && !KEEP.test(next.n) && !CAREFUL.test(next.n) && !inFridge(next.n)) {
            for (var j = 1; j < Math.min(3, pool.length); j++) {
                if (!CAREFUL.test(pool[j].n) && inFridge(pool[j].n)) { skipped = next; next = pool[j]; break; }
            }
        }

        /* '사흘 지켜보기' 는 진짜 테스트만 센다. 예전에 먹여본 재료를 오늘 날짜로 적었다고
           "3일 더 지켜보세요" 가 뜨면 안 된다. */
        var real = recs.filter(function (r) { return !r.past; });
        var yolk = !!(FFt && FFt.tried('달걀노른자', Object.keys(pass)));
        return { next: next, skipped: skipped, fridge: !!(next && inFridge(next.n)), left: pool.length, pass: Object.keys(pass), last: real[0] || null, count: recs.length, yolk: yolk };
    }

    /* ---------- 화면 ---------- */

    window.startNextFood = function (name) {
        /* '오늘 먹여봤어요' 인데, 달력에서 다른 날을 눌러 둔 채면 그날로 적혔다. 오늘로 맞춘다. */
        var d0 = new Date();
        var tk = d0.getFullYear() + "-" + String(d0.getMonth() + 1).padStart(2, "0") + "-" + String(d0.getDate()).padStart(2, "0");
        if (typeof window.selectDate === "function") { try { window.selectDate(tk); } catch (e) {} }
        if (typeof window.openTestSheet === "function") {
            window.openTestSheet();
            setTimeout(function () {
                var inp = document.getElementById("test-ing-input");
                if (inp) { inp.value = name; inp.focus(); }
            }, 120);
        } else {
            window.showToast("아래 달력에서 '재료 기록'을 눌러 적어 주세요.");
        }
    };

    function html() {
        var r = pick();
        var m = monthsOld();
        var name = esc(babyName());

        /* 아직 이유식 전(배 속 · 3개월 전) — 권할 재료가 하나도 없어서 '✅ 여기 담아 둔 재료는 다 먹여 보셨어요' 가 떴다 (빌드 270) */
        if (unborn() || (m !== null && m < 3)) {
            return '<div id="' + ID + '" style="background:#FBF8F3; border:1px solid #EDE6DE; ' +
                'border-radius:16px; padding:16px; margin-bottom:14px; font-size:13px; ' +
                'font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">' +
                '이유식을 시작하면 여기서 <b>다음에 먹여 볼 재료</b>를 하나씩 골라 드려요. 보통 6개월 무렵 쌀미음부터예요.</div>';
        }

        /* 7개월이 넘었는데 적어 둔 재료가 하나도 없으면, 24개월 아이에게도 '쌀 · 첫 이유식은 쌀미음으로' 를 권했다.
           바로 위 '지금까지 먹여본 재료 등록하기' 를 먼저 하게 한다 (빌드 270) */
        if (m !== null && m >= 7 && !r.count) {
            return '<div id="' + ID + '" style="background:#FFFFFF; border:1px solid #EDE6DE; ' +
                'border-radius:16px; padding:18px 16px; margin-bottom:14px;">' +
                '<div style="font-size:11.5px; font-weight:900; color:' + GRAY + '; ' +
                    'letter-spacing:1px; margin-bottom:8px;">다음엔 뭘 먹여볼까요</div>' +
                '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">' +
                    m + '개월이면 먹어 본 재료가 이미 여럿일 거예요. <b>위 칸에 먹여 본 재료를 먼저 등록해 주세요.</b> ' +
                    '그걸 빼고 다음 재료를 골라 드려요.</div>' +
            '</div>';
        }

        // 사흘이 안 지났으면 다음을 권하지 않는다
        if (r.last && r.last.status !== "fail") {
            var d = daysSince(r.last.day);
            /* ⚠️ 여기에 '애호박 시작한 지 1일째 · 3일 더 지켜보세요' 카드가 있었다.
                  알레르기 탭 맨 위 한 줄(foodguide.js)이 같은 말을 해서 한 화면에 두 번 떴다.
                  그 한 줄만 남기고, 여기는 자리만 둔다 (다시 그릴 때 찾을 수 있게). */
            if (d !== null && d < 3) {
                return '<div id="' + ID + '" style="display:none;"></div>';
            }
        }

        if (!r.next) {
            return '<div id="' + ID + '" style="background:#EAF7F1; border:1px solid #A7DFC8; ' +
                'border-radius:16px; padding:16px; margin-bottom:14px; font-size:13px; ' +
                'font-weight:700; color:#1F6F52; line-height:1.7;">' +
                '✅ 여기 담아 둔 재료는 다 먹여 보셨어요. 이제 아래 달력의 <b>재료 기록</b>으로 직접 적어 주세요.</div>';
        }

        var x = r.next;
        return '<div id="' + ID + '" style="background:#FFFFFF; border:1px solid #EDE6DE; ' +
            'border-radius:16px; padding:18px 16px; margin-bottom:14px;">' +

            '<div style="font-size:11.5px; font-weight:900; color:' + GRAY + '; ' +
                'letter-spacing:1px; margin-bottom:8px;">다음엔 뭘 먹여볼까요</div>' +

            '<div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">' +
                '<div style="font-size:19px; font-weight:900; color:' + DARK + '; letter-spacing:-0.5px;">' +
                    esc(x.n) + '</div>' +
                (m !== null ? '<span style="font-size:11px; font-weight:800; color:' + GREEN + '; ' +
                    'background:#EAF7F1; border-radius:7px; padding:4px 8px;">' +
                    /* 한 달 앞서 미리 보여 주는 재료에 '3개월이면 괜찮아요' 라고 적었다 (쌀은 4개월부터) */
                    (m < x.m ? x.m + '개월부터 괜찮아요' : m + '개월이면 괜찮아요') + '</span>' : '') +
            '</div>' +

            '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.7; ' +
                'word-break:keep-all; margin-bottom:12px;">' +
                /* 332: 7개월부터는 '곱게 갈아' 대신 '잘게 다져' · 노른자를 통과했으면 이번엔 흰자까지 */
                ((x.n === '달걀' && r.yolk) ? '노른자는 통과했어요. 이번엔 흰자까지 — 완전히 익힌 달걀을 조금씩. 알레르기를 일으키는 단백질은 흰자에 더 많아요'
                 : (m !== null && m >= 7 && x.mid) ? x.mid : x.why) + '<br>' +
                /* 한 줄에 들어가게 짧게 (두 줄이면 '그다음이에요.' 만 다음 줄로 떨어졌다) */
                (r.skipped ? '<span style="color:#1F7A52; font-weight:800;">냉장고에 있어서 ' + esc(r.skipped.n) + '보다 먼저 골랐어요.</span><br>'
                 : r.fridge ? '<span style="color:#1F7A52; font-weight:800;">냉장고에 있어요.</span><br>' : '') +
                '<span style="color:' + GRAY + '; font-size:12px;">아침에 소량으로 시작해서 <b>사흘</b> 지켜보세요.</span></div>' +

            '<div onclick="window.startNextFood(\'' + esc(x.n).replace(/'/g, "") + '\')" ' +
                'style="text-align:center; padding:14px; background:' + DARK + '; color:#FFFFFF; ' +
                'border-radius:13px; font-size:14px; font-weight:900; cursor:pointer;">' +
                '오늘 ' + esc(x.n) + ' 먹였어요</div>' +

            '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; ' +
                'margin-top:10px; text-align:center;">' +
                '통과 ' + r.pass.length + '가지 · 남은 순서 ' + r.left + '가지</div>' +
        '</div>';
    }

    function paint() {
        var old = document.getElementById(ID);
        var box = document.createElement("div");
        box.innerHTML = html();
        if (old) { old.parentNode.replaceChild(box.firstChild, old); return; }

        var host = document.getElementById("tab-allergy");
        if (!host) return;
        var anchor = document.getElementById("ingredient-search");
        while (anchor && anchor.parentNode !== host) anchor = anchor.parentNode;
        if (anchor) host.insertBefore(box.firstChild, anchor);
        else host.insertBefore(box.firstChild, host.firstChild);
    }

    // passedfoods.js 가 먹여본 재료를 바꾸면 이걸 부른다 (없어서 카드가 옛 재료를 권했다)
    window.nextFoodRepaint = paint;
    // 냉장고에 담거나 빼면 다시 고른다 (fridge.js 가 알린다)
    window.addEventListener("fridgechange", function () { setTimeout(paint, 60); });

    function boot() {
        paint();                    // 타이머 없이 — 박아 둔 자리에 (예전 0.5초)
        setTimeout(paint, 1600);
        ["saveTestRecord", "deleteFoodRecord", "renderSelectedDateRecords"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__next) return;
            var w = function () { var o = f.apply(this, arguments); setTimeout(paint, 80); return o; };
            w.__next = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.nextFoodDebug = function () {
        var r = pick();
        console.log("개월수:", monthsOld());
        console.log("통과한 재료:", r.pass.join(", ") || "없음");
        console.log("마지막 기록:", r.last ? (r.last.name + " " + r.last.day + " " + r.last.status) : "없음");
        console.log("다음 권하는 재료:", r.next ? r.next.n : "없음", r.skipped ? "(냉장고에 있어서 " + r.skipped.n + " 대신)" : (r.fridge ? "(냉장고에 있음)" : ""));
        console.log("남은 순서:", r.left + "가지");
    };
})();
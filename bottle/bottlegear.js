/* ============================================================
   배냇함 PLUS — 우리 집 수유 장비 (bottlegear.js)

   젖병 탭에서 부모가 진짜 반복해서 겪는 건 두 가지다.

       "내 소독기에 이 젖병 써도 되나"
       "이거 언제 갈아야 하지"

   둘 다 검색이 안 된다. 내가 가진 A와 내가 가진 B의 조합 문제라서,
   부모는 자기가 뭘 검색해야 하는지를 모른다.
   앱은 안다. 둘 다 등록돼 있으니까.

   ⚠️ 위험한 건 안 만든다.
      조유기 깔때기 설정은 넣지 않는다. 농도가 틀어지면 아기가 다치고,
      제조사 표는 수시로 바뀐다. 우리가 숫자를 만들면 틀릴 숫자가 생긴다.

   ⚠️ '환경호르몬' 같은 말은 안 쓴다. 겁주는 말이고 근거가 없다.
      우리가 말할 수 있는 건 '제조사가 뭐라고 적어놨나' 까지다.

   ⚠️ 소모품은 '갈아야 합니다' 가 아니라 '볼 때가 됐어요' 다.
      앱이 챙겨준다고 하면 부모가 스스로 보는 걸 그만둔다.
      그러다 알림이 한 번 안 뜨면 예전보다 위험해진다.

   index.html 에서 pacifier.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    /* ⚠️ data.js 의 소독 정보를 언제 조사했는지. 화면에 같이 띄운다.
          제품이 리뉴얼되면 이 글이 낡는다. 그때는 '그때는 맞았다' 가 되어야 한다.
          데이터를 다시 훑으실 때 이 날짜도 같이 고치세요. */
    var SPEC_ASOF = "2026년 3월 기준";

    var GEAR_KEY = "tosil_bottle_gear";
    var PART_KEY = "tosil_bottle_parts";
    var CUP_KEY  = "tosil_bottle_cup";      // '빨대컵도 써요' 를 눌렀는지. 소모품 날짜 칸과 섞지 않는다
    var NIP_KEY  = "tosil_nipple_changed";   // ⚠️ bottleguide.js 와 같은 키. 따로 관리하면 안 된다

    var HOST = "bottle-gear", SHEET = "gear-sheet";
    var BLUE = "#7F77DD", GRAY = "#A3958A", DARK = "#4A413C";
    var GREEN = "#1F9D6B", RED = "#E32636", GOLD = "#8A6D00";   // ⚠️ GOLD 가 없어서 10~11개월 아기 화면에서 이 파일 카드가 통째로 안 떴다

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }
    function nm(j) {
        try { if (typeof window.babyNm === "function") return window.babyNm(j); } catch (e) {}
        var n = babyName(), c = n.charCodeAt(n.length - 1);
        var jong = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28 !== 0);
        return n + (jong ? "이" : "") + (j || "");
    }
    function isPlus() {
        try { if (typeof window.isPremiumUser === "function") return !!window.isPremiumUser(); } catch (e) {}
        if (!localStorage.getItem("firebase_uid")) return false;
        return localStorage.getItem("tosil_is_founder") === "true"
            || localStorage.getItem("tosil_plan_cache") === "premium"
            || localStorage.getItem("tosil_is_master") === "true";
    }
    function bottles() {
        try { if (typeof bottleData !== "undefined" && bottleData) return bottleData; } catch (e) {}
        return window.bottleData || [];
    }
    function byId(id) {
        var a = bottles();
        for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
        return null;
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
    function today() {
        var t = new Date();
        return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") +
               "-" + String(t.getDate()).padStart(2, "0");
    }
    function daysSince(k) {
        if (!k) return null;
        var p = String(k).split("-").map(Number);
        if (p.length !== 3) return null;
        var d = new Date(p[0], p[1] - 1, p[2]); d.setHours(0, 0, 0, 0);
        var t = new Date(); t.setHours(0, 0, 0, 0);
        return Math.floor((t - d) / 86400000);
    }

    function gear() {
        try { return JSON.parse(localStorage.getItem(GEAR_KEY)) || {}; } catch (e) { return {}; }
    }
    function saveGear(g) { try { localStorage.setItem(GEAR_KEY, JSON.stringify(g)); } catch (e) {} }
    /* 272: 목록에서 뺀 젖병(data.js BOTTLE_GONE)은 세지 않는다 — '젖병 3개' 라고 해 놓고 두 개만 보이면 안 된다 */
    function myBottles() {
        var g = gear(), a = Array.isArray(g.bottles) ? g.bottles : [], gone = window.BOTTLE_GONE || {};
        return a.filter(function (id) { return !gone[id]; });
    }
    function eun(name) {
        var n = String(name || "").trim();
        if (!n) return "";
        var ch = n.charAt(n.length - 1), code = n.charCodeAt(n.length - 1);
        if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) ? "은" : "는";
        return "013678LMNRlmnr".indexOf(ch) > -1 ? "은" : "는";
    }
    function goneHTML() {
        var g = gear(), gone = window.BOTTLE_GONE || {};
        var ids = (Array.isArray(g.bottles) ? g.bottles : []).filter(function (id) { return gone[id]; });
        if (!ids.length) return "";
        return '<div style="background:#FFF9E6; border:1px solid #F5E1A4; border-radius:12px; padding:12px 14px; ' +
            'margin-bottom:14px; font-size:12px; font-weight:700; color:#8A6D00; line-height:1.7; word-break:keep-all;">' +
            '등록하셨던 ' + ids.map(function (id) { return '\'' + esc(gone[id]) + '\''; }).join(', ') +
            eun(gone[ids[ids.length - 1]]) + ' 제조사 자료를 찾을 수 없어서 목록에서 뺐어요. 쓰시는 젖병을 다시 골라 주세요.' +
            '<div style="margin-top:8px; display:flex; gap:16px;">' +
                '<span onclick="window.openGearSheet()" style="color:' + BLUE + '; font-weight:900; cursor:pointer;">다시 고르기</span>' +
                '<span onclick="window.dropGoneBottles()" style="color:' + GRAY + '; font-weight:800; cursor:pointer;">알겠어요</span>' +
            '</div></div>';
    }
    window.dropGoneBottles = function () {
        var g = gear(), gone = window.BOTTLE_GONE || {};
        g.bottles = (Array.isArray(g.bottles) ? g.bottles : []).filter(function (id) { return !gone[id]; });
        saveGear(g); paint();
    };

    /* ==========================================================
       1. 소독 방식 × 젖병 — data.js 의 sterilization 을 읽는다
       ---------------------------------------------------------- */

    var METHODS = [
        { id: "boil",  label: "열탕 소독",   alias: ["열탕", "끓는물", "끓는 물"] },
        { id: "uv",    label: "UV 소독기",   alias: ["UV", "uv", "자외선"] },
        { id: "steam", label: "스팀 소독기", alias: ["스팀"] },
        { id: "dish",  label: "식기세척기",  alias: ["식세기", "식기세척기"] },
        { id: "micro", label: "전자레인지",  alias: ["전자레인지"] }
    ];
    function method(id) {
        for (var i = 0; i < METHODS.length; i++) if (METHODS[i].id === id) return METHODS[i];
        return null;
    }

    /* 괄호 안 문구를 읽는다.
       ⚠️ 순서가 중요하다. "공식금지, 현실은 변색 감수하고 씀" 은 금지가 먼저고,
          "특화-변색 거의 없음" 은 변색이 들어 있어도 괜찮은 쪽이다. */
    function judge(inner) {
        /* 338: '비권장' 을 '제조사가 안 된다고 해요' 로 읽었다 — 권하지 않는 것과 안 되는 것은 다르다 */
        if (/비권장|권장\s?안|권장하지/.test(inner)) return "notrec";
        if (/금지|불가|안\s?됨|안돼|X/.test(inner)) return "no";
        if (/무제한|특화|거의\s?없|권장|^O$/.test(inner)) return "ok";
        if (/주의|변색|끈적|감수|올\s?수\s?있/.test(inner)) return "care";
        return "ok";
    }

    function verdict(t, mid) {
        var m = method(mid);
        if (!m || !t) return "unknown";
        for (var i = 0; i < m.alias.length; i++) {
            var a = m.alias[i];
            var re = new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\(([^)]*)\\)");
            var hit = String(t).match(re);
            if (hit) return judge(hit[1]);
            /* 괄호 없이 이름만 있는 것도 있다 — "전자레인지 3분 소독 특화" */
            if (String(t).indexOf(a) > -1) return "ok";
        }
        return "unknown";
    }

    var V = {
        no:      { icon: "\uD83D\uDD34", c: RED,   t: "제조사가 안 된다고 해요" },
        notrec:  { icon: "\uD83D\uDD34", c: RED,   t: "제조사가 권하지 않아요" },
        care:    { icon: "\uD83D\uDFE1", c: "#8A6D00", t: "되지만 변색·끈적임이 올 수 있어요" },
        ok:      { icon: "\uD83D\uDFE2", c: GREEN, t: "괜찮아요" },
        unknown: { icon: "\u26AA", c: GRAY, t: "이 방식은 적혀 있지 않아요. 제조사에 확인하세요" }
    };

    function matchList() {
        var g = gear();
        if (!g.sterilize) return null;
        return myBottles().map(function (id) {
            var b = byId(id);
            if (!b) return null;
            return { b: b, v: verdict(b.sterilization, g.sterilize) };
        }).filter(Boolean);
    }

    /* ==========================================================
       2. 소모품 — '갈아야 합니다' 가 아니라 '볼 때가 됐어요'
       ---------------------------------------------------------- */

    var PARTS = [
        { id: "nipple", label: "젖꼭지",      days: 60, key: NIP_KEY,
          why: "쓰기 전에 잡아당겨 보고 갈라지면 바로 바꾸세요. 제조사는 2~3달마다 갈라고 해요" },
        { id: "paci",   label: "쪽쪽이",      days: 28,
          why: "잡아당겨 늘어나거나 끈적이면 바로 바꾸세요. 필립스 아벤트는 4주마다 갈라고 해요" },
        { id: "brush",  label: "젖병솔",      days: 30,
          why: "쓸 때마다 헹궈 말리고 며칠에 한 번은 솔도 씻어요. 털이 벌어지면 바꾸세요" },
        { id: "straw",  label: "빨대컵 빨대", days: 60,
          why: "안쪽은 잘 안 보여서 오래 쓰기 쉬워요" },
        { id: "gasket", label: "빨대컵 패킹", days: 90,
          why: "컵이 새면 이 고무부터 보세요. 따로 파는 제품도 있어요" }
    ];

    // 언제깠지(본 앱)에 들어갈 아이콘 — 비워두면 그쪽에 빈 칸이 떴다
    var PART_EMOJI = { nipple: "\uD83C\uDF7C", paci: "\uD83D\uDC76", brush: "\uD83E\uDDFD", straw: "\uD83E\uDD64", gasket: "\uD83D\uDD18" };

    // 2026-08-01 → 8월 1일 (올해가 아니면 연도까지)
    function md(k) {
        var q = String(k || "").split("-");
        if (q.length !== 3) return "";
        return (Number(q[0]) !== new Date().getFullYear() ? Number(q[0]) + "년 " : "") +
               Number(q[1]) + "월 " + Number(q[2]) + "일";
    }

    function parts() {
        try { return JSON.parse(localStorage.getItem(PART_KEY)) || {}; } catch (e) { return {}; }
    }
    /* 언제깠지(본 앱)에서 '새로 뜯음' 을 누르면 거기 날짜만 새로워졌다.
       이 카드는 옛 날짜로 '볼 때가 됐어요' 를 계속 띄웠다. 더 새로운 쪽을 쓰고, 여기에도 적어둔다. */
    function openDateOf(label) {
        var best = "";
        try {
            (JSON.parse(localStorage.getItem("tosil_open_records")) || []).forEach(function (r) {
                if (!r || String(r.name) !== label) return;
                var d = String(r.openDate || "");
                if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d > best) best = d;
            });
        } catch (e) {}
        return best;
    }
    function partDate(p) {
        var mine = (p.key ? localStorage.getItem(p.key) : (parts()[p.id] || "")) || "";
        var theirs = openDateOf(p.label);
        if (theirs && theirs > mine && daysSince(theirs) >= 0) {
            if (p.key) { try { localStorage.setItem(p.key, theirs); } catch (e) {} }
            else {
                var o = parts(); o[p.id] = theirs;
                try { localStorage.setItem(PART_KEY, JSON.stringify(o)); } catch (e) {}
            }
            return theirs;
        }
        return mine;
    }

    /* \u26a0\ufe0f '오늘 갈았어요' 만 있으면 오늘 간 사람만 쓸 수 있다.
          3주 전에 갈았으면 적을 방법이 없어서 '아직 안 적으셨어요' 가 영영 안 없어진다.
          날짜를 직접 고를 수 있어야 한다. */
    window.logBottlePart = function (id, when) {
        var p = null;
        for (var i = 0; i < PARTS.length; i++) if (PARTS[i].id === id) p = PARTS[i];
        if (!p) return;
        var v = String(when || "").trim();
        if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;      // 이상한 값은 무시
        if (v && daysSince(v) < 0) return;                      // 미래는 안 받는다
        var k = v || today();

        if (p.key) { try { localStorage.setItem(p.key, k); } catch (e) {} }
        else {
            var o = parts(); o[id] = k;
            try { localStorage.setItem(PART_KEY, JSON.stringify(o)); } catch (e) {}
        }

        /* 배냇함 '언제깠지' 에도 적어둔다 — 기한을 세는 곳은 거기다.

           ⚠️ 예전엔 분류 자리에 "수유" 를 넣었다. 언제깠지는 그걸 모르는 분류로 읽어서
              위쪽 칩에 'undefined' 가 찍혔고, 아이콘은 비워서 빈 네모가 떴다 (문의 들어온 것).
              언제깠지가 읽는 모양 그대로 넣는다 — 이름 · 아이콘 · 종류 · 날짜 · 기한.
              종류는 bottle_part (언제깠지에서 '🧺 육아용품' 칩으로 묶이고, 날짜 옆에 '교체' 로 뜬다) */
        try {
            var list = JSON.parse(localStorage.getItem("tosil_open_records")) || [];
            list = list.filter(function (r) { return r && String(r.name) !== p.label; });
            list.push({
                id: "gear_" + id + "_" + Date.now(), name: p.label,
                emoji: PART_EMOJI[id] || "\uD83C\uDF7C", type: "bottle_part", from: "bottle",
                openDate: k, limitDays: p.days
            });
            localStorage.setItem("tosil_open_records", JSON.stringify(list));
        } catch (e) {}

        paint();
        /* 젖꼭지 단계 카드의 '마지막 교체 후 N일' 도 같은 날짜를 본다. 같이 새로 그린다 */
        if (id === "nipple" && typeof window.refreshBottleNipple === "function") {
            try { window.refreshBottleNipple(); } catch (e) {}
        }
    };

    /* ==========================================================
       3. 다음에 준비할 것 — 개월수별 전환
       ⚠️ 효능을 말하지 않는다. '이 무렵에 많이들 시작한다' 까지다.
       ---------------------------------------------------------- */

    var ROAD = [
        /* '지금 · 젖병·젖꼭지 · 지금 쓰고 계신 것' 줄은 뺐다. 다음에 준비할 게 아니고, 6개월이 넘으면 '지금'이 두 번 떴다 */
        { at: 6,  label: "컵 처음 내밀기",   note: "이유식을 시작할 때 컵도 같이 써 봐요 (미국소아과학회)" },
        { at: 9,  label: "젖병 한 번을 컵으로", note: "조금 먹는 때 한 번만 컵으로 바꿔 봐요. 흘리는 게 당연한 시기예요" },
        { at: 12, label: "젖병 졸업 시작",   note: "낮 젖병부터 하나씩 줄여 18개월 전에 끝내요 (미국소아과학회)" }
    ];

    /* ==========================================================
       4. 생우유 — 말리는 기능이라 방향이 안전하다
       ⚠️ 양이나 속도를 숫자로 정해주지 않는다. 그건 소아과 몫이다.
       ---------------------------------------------------------- */

    function milkHTML() {
        var m = monthsOld();
        if (m === null) return "";

        if (m < 12) {
            var left = 12 - m;
            /* ⚠️ 웹앱이라 푸시가 없다. 앱을 열어야만 보인다.
                  그래서 '알려드릴게요' 라고 하지 않고, 돌이 가까워지면 눈에 띄게 만든다. */
            var near = (left <= 2);
            return '<div style="background:' + (near ? "#FFF9E6" : " #FBF8F3") + '; ' +
                'border:1px solid ' + (near ? "#F5E1A4" : "#EDE6DE") + '; border-radius:14px; ' +
                'padding:16px; margin-top:10px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + (near ? GOLD : DARK) + ';">' +
                    '\uD83E\uDD5B 생우유는 돌 지나서 \u00b7 약 ' + left + '개월 뒤</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.75; word-break:keep-all;">' +
                    '생우유는 철분이 적어요. ' +
                    '돌 전에 모유나 분유 대신 주면 철분이 모자라기 쉬워서, 미국소아과학회도 생우유는 돌부터 권해요.' +
                    (left <= 1 ? ' <b>이제 곧이에요. 돌 지나면 여기가 바뀌어요.</b>' : '') +
                    '</div>' +
            '</div>';
        }

        return '<div style="background:#EAF7F1; border:1px solid #A7DFC8; border-radius:14px; ' +
            'padding:16px; margin-top:10px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:#1F6F52;">' +
                /* 15개월이 넘으면 '이제 시작해도 되는 때' 가 아니다 — 24개월 아이에게도 그렇게 적었다 (빌드 270) */
                '\uD83E\uDD5B ' + (m >= 15 ? '생우유는 돌부터 괜찮아요' : '이제 생우유를 시작하셔도 되는 때예요') + '</div>' +
            '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' +
                '맛을 낯설어하면 <b>타 놓은 분유나 모유에 반씩 섞어</b> 주다가 우유를 늘려 가요. 분유 가루를 우유에 타지는 마세요. ' +
                '미국소아과학회는 돌이 지나면 우유를 <b>하루 480~720ml</b>(2~3컵)까지만 주라고 해요. ' +
                '더 많이 마시면 밥을 덜 먹고 철분이 모자랄 수 있어요. ' +
                '얼마나 줄일지 고민되면 소아과와 상의하세요.</div>' +
        '</div>';
    }

    /* ==========================================================
       화면
       ---------------------------------------------------------- */

    window.setSterilize = function (id) {
        var g = gear();
        g.sterilize = (g.sterilize === id) ? "" : id;
        saveGear(g);
        paintSheet(); paint();
    };
    window.toggleMyBottle = function (id) {
        var g = gear(), list = myBottles(), i = list.indexOf(id);
        if (i > -1) list.splice(i, 1); else list.push(id);
        g.bottles = list;
        saveGear(g);
        paintSheet(); paint();
    };
    window.openGearSheet = function () {
        var old = document.getElementById(SHEET);
        if (old) old.remove();
        var w = document.createElement("div");
        w.id = SHEET;
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100030; background: #FFFFFF; " +
            "overflow-y:auto; -webkit-overflow-scrolling:touch;");
        document.body.appendChild(w);
        paintSheet();
    };
    window.closeGearSheet = function () {
        var el = document.getElementById(SHEET);
        if (el) el.remove();
        paint();
    };

    function paintSheet() {
        var w = document.getElementById(SHEET);
        if (!w) return;
        var g = gear(), have = myBottles();

        var brands = {};
        bottles().forEach(function (b) {
            (brands[b.brand] = brands[b.brand] || []).push(b);
        });

        w.innerHTML =
        '<div style="max-width:480px; margin:0 auto; padding:20px 20px 120px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center;">' +
                '<div style="font-size:18px; font-weight:900; color:' + DARK + ';">우리 집 수유 장비</div>' +
                '<span onclick="window.closeGearSheet()" style="font-size:24px; font-weight:300; ' +
                    'color:' + GRAY + '; cursor:pointer; line-height:1; padding:0 4px;">\u00d7</span>' +
            '</div>' +
            '<div style="margin-top:6px; font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '한 번만 알려주시면 돼요. 안 맞는 조합이 있으면 찾아드릴게요.</div>' +

            '<div style="margin-top:22px; font-size:13px; font-weight:900; color:' + DARK + '; ' +
                'margin-bottom:9px;">소독은 어떻게 하세요</div>' +
            '<div style="display:flex; flex-wrap:wrap; gap:7px;">' +
                METHODS.map(function (m) {
                    var on = (g.sterilize === m.id);
                    return '<div onclick="window.setSterilize(\'' + m.id + '\')" ' +
                        'style="padding:11px 15px; border-radius:12px; cursor:pointer; ' +
                        'font-size:13px; font-weight:800; ' +
                        (on ? 'background:' + DARK + '; color:#FFFFFF; border:1px solid ' + DARK + ';'
                            : 'background: #FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                        (on ? "\u2713 " : "") + m.label + '</div>';
                }).join("") +
            '</div>' +

            '<div style="margin-top:26px; font-size:13px; font-weight:900; color:' + DARK + '; ' +
                'margin-bottom:9px;">쓰고 계신 젖병을 눌러주세요</div>' +
            Object.keys(brands).map(function (br) {
                return '<div style="margin-bottom:16px;">' +
                    '<div style="font-size:11.5px; font-weight:900; color:' + GRAY + '; ' +
                        'letter-spacing:0.5px; margin-bottom:7px;">' + esc(br) + '</div>' +
                    '<div style="display:flex; flex-wrap:wrap; gap:6px;">' +
                    brands[br].map(function (b) {
                        var on = have.indexOf(b.id) > -1;
                        return '<div onclick="window.toggleMyBottle(\'' + b.id + '\')" ' +
                            'style="padding:9px 12px; border-radius:11px; cursor:pointer; ' +
                            'font-size:12.5px; font-weight:800; ' +
                            (on ? 'background:' + GREEN + '; color:#FFFFFF; border:1px solid ' + GREEN + ';'
                                : 'background: #FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                            (on ? "\u2713 " : "") + esc(b.name) + '</div>';
                    }).join("") + '</div></div>';
            }).join("") +
        '</div>' +

        '<div style="position:fixed; left:0; right:0; bottom:0; background: #FFFFFF; ' +
            'border-top:1px solid #EDE6DE; padding:14px 20px calc(14px + env(safe-area-inset-bottom,0px));">' +
            '<div style="max-width:480px; margin:0 auto;">' +
                '<div onclick="window.closeGearSheet()" style="text-align:center; padding:17px; ' +
                    'background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                    'font-size:15.5px; font-weight:900; cursor:pointer;">다 됐어요</div>' +
            '</div>' +
        '</div>';
    }

    /* ---------- 등록 요약 + 조합 (무료) ---------- */

    function gearHTML() {
        var g = gear(), have = myBottles();
        var mt = g.sterilize ? method(g.sterilize) : null;

        if (!mt || !have.length) {
            return '<div class="matrix-panel" style="margin-bottom:20px;">' +
                '<div class="matrix-header">우리 집 수유 장비</div>' +
                '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                    'margin:-16px 0 16px; line-height:1.7; word-break:keep-all;">' +
                    '소독 방식과 쓰시는 젖병만 알려주시면, <b>안 맞는 조합</b>을 찾아드리고 ' +
                    '<b>갈 때</b>도 알려드려요. 한 번만 하시면 돼요.</div>' +
                goneHTML() +
                '<div onclick="window.openGearSheet()" style="text-align:center; padding:16px; ' +
                    'background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                    'font-size:14.5px; font-weight:900; cursor:pointer;">장비 알려주기</div>' +
            '</div>';
        }

        var list = matchList() || [];
        var bad  = list.filter(function (x) { return x.v === "no" || x.v === "notrec"; });
        var care = list.filter(function (x) { return x.v === "care"; });
        var unk  = list.filter(function (x) { return x.v === "unknown"; });

        var kinds = function (n) { return n > 1 ? " " + n + "종류" : ""; };
        var obj = function (w) {
            var c = w.charCodeAt(w.length - 1);
            return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? "을" : "를");
        };
        var onlyNotrec = bad.length && bad.every(function (x) { return x.v === "notrec"; });
        var head = bad.length
            ? { bg: "#FFF2F2", bd: "#FCA5A5", c: RED,
                t: onlyNotrec ? obj(mt.label) + " 제조사가 권하지 않는 젖병이" + kinds(bad.length) + " 있어요"
                              : mt.label + "에 안 맞는 젖병이" + kinds(bad.length) + " 있어요" }
            : care.length
                ? { bg: "#FFF9E6", bd: "#F5E1A4", c: "#8A6D00",
                    t: mt.label + "에 조심할 젖병이" + kinds(care.length) + " 있어요" }
                : { bg: "#EAF7F1", bd: "#A7DFC8", c: "#1F6F52",
                    t: "지금 조합은 괜찮아요" };

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 집 수유 장비</div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center; ' +
                'margin:-16px 0 16px; gap:10px;">' +
                '<div style="font-size:13px; font-weight:700; color:#7A6F68; min-width:0; ' +
                    'word-break:keep-all;">' + esc(mt.label) + ' \u00b7 젖병 ' + have.length + '종류</div>' +   /* 338: 고른 건 종류다 (같은 걸 넷 써도 하나) */
                '<div onclick="window.openGearSheet()" style="flex-shrink:0; font-size:12.5px; ' +
                    'font-weight:800; color:' + BLUE + '; cursor:pointer;">고치기</div>' +
            '</div>' +

            goneHTML() +
            '<div style="background:' + head.bg + '; border:1px solid ' + head.bd + '; ' +
                'border-radius:14px; padding:15px 16px; margin-bottom:12px; ' +
                'font-size:13.5px; font-weight:900; color:' + head.c + ';">' + esc(head.t) + '</div>' +

            list.map(function (x) {
                var v = V[x.v];
                return '<div style="display:flex; gap:9px; padding:11px 0; ' +
                    'border-bottom:1px solid #F6F2EC;">' +
                    '<div style="flex-shrink:0; font-size:12px; line-height:1.6;">' + v.icon + '</div>' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="font-size:13px; font-weight:800; color:' + DARK + '; ' +
                            'word-break:keep-all;">' + esc(x.b.brand) + ' ' + esc(x.b.name) + '</div>' +
                        '<div style="margin-top:3px; font-size:12px; font-weight:700; color:' + v.c + '; ' +
                            'line-height:1.6; word-break:keep-all;">' + v.t + '</div>' +
                    '</div>' +
                '</div>';
            }).join("") +

            '<div style="margin-top:13px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '제조사가 밝힌 내용을 ' + esc(SPEC_ASOF) + '으로 정리한 거예요. ' +
                '제품이 바뀌었을 수 있으니 <b>사기 전에 설명서를 한 번 더 보세요.</b>' +
                (unk.length ? ' 흰 점으로 표시된 ' + unk.length + '개는 이 방식이 적혀 있지 않은 거예요.' : '') +
            '</div>' +
        '</div>';
    }

    /* ---------- 갈 때가 된 것 (PLUS) ---------- */

    /* 날짜 칸.
       ⚠️ 안드로이드 크롬은 비어 있는 날짜 칸에 글자를 하나도 안 보여준다.
          그래서 '오늘 갈았어요' 옆에 빈 네모만 떠 있었다.
          글자를 깔아두고, 그 위를 투명한 날짜 칸으로 덮는다. 누르면 달력이 뜬다. */
    function datePick(onchange, val, label) {
        return '<label style="flex:1; position:relative; display:flex; align-items:center; ' +
                'justify-content:center; padding:11px 8px; border-radius:11px; cursor:pointer; ' +
                'font-size:12.5px; font-weight:800; background:#FFFFFF; color:#7A6F68; ' +
                'border:1px solid #DCD3C8; overflow:hidden;">' + esc(label) +
            '<input type="date" aria-label="' + esc(label) + '" value="' + esc(val || "") + '" ' +
                'max="' + today() + '" onchange="' + onchange + '" ' +
                'onclick="try{ this.showPicker && this.showPicker(); }catch(e){}" ' +
                'style="position:absolute; top:0; left:0; width:100%; height:100%; margin:0; ' +
                'padding:0; border:0; opacity:0; cursor:pointer; font-size:16px;">' +
        '</label>';
    }

    /* 빨대컵은 9개월 무렵부터다. 6개월 아기 화면에 '빨대컵 패킹' 이 떠 있으면 남의 얘기로 읽힌다.
       9개월이 넘었거나, 이미 적어둔 게 있거나, '빨대컵도 써요' 를 눌렀을 때만 보여준다. */
    function cupOn(rows) {
        var m = monthsOld();
        if (m === null || m >= 9) return true;
        if (localStorage.getItem(CUP_KEY) === "1") return true;
        return rows.some(function (r) { return (r.p.id === "straw" || r.p.id === "gasket") && r.n !== null; });
    }
    window.showBottleCupParts = function () {
        try { localStorage.setItem(CUP_KEY, "1"); } catch (e) {}
        paint();
    };

    function partsHTML() {
        var plus = isPlus();
        var rows = PARTS.map(function (p) {
            var d = partDate(p), n = daysSince(d);
            return { p: p, d: d, n: n, over: (n === null ? false : n >= p.days) };
        });
        var cup = cupOn(rows);
        var list = cup ? rows : rows.filter(function (r) { return r.p.id !== "straw" && r.p.id !== "gasket"; });
        var over = list.filter(function (r) { return r.over; }).length;

        var show = plus ? list : list.slice(0, 2);
        var rest = list.slice(show.length).map(function (r) { return r.p.label; });

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">갈 때가 된 것</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 16px; line-height:1.7; word-break:keep-all;">' +
                (over ? '<b>' + over + '개</b>는 한 번 볼 때가 됐어요. '
                      : '갈아 끼운 날만 눌러두시면 다음에 볼 때가 됐을 때 알려드려요. ') +
                '날짜가 됐다고 꼭 버리라는 건 아니고, <b>눈으로 한 번 보시라는 뜻</b>이에요.<br>' +
                '<span style="font-size:11.5px;">예전에 갈았으면 <b>다른 날 갈았어요</b>를 눌러 날짜를 고르세요.</span></div>' +

            show.map(function (r) {
                var c = r.over ? RED : (r.n === null ? GRAY : "#7A6F68");
                /* ⚠️ 이름·날짜를 한 줄에 두고 오른쪽에 단추와 날짜 칸을 같이 넣었더니
                      글자 자리가 100px 밖에 안 남아 세 줄로 접혔다 (문의 들어온 것).
                      위에 글, 아래에 단추 둘을 나란히. 이러면 접히지 않는다. */
                return '<div style="padding:13px 0; border-bottom:1px solid #F6F2EC;">' +
                    '<div style="font-size:13.5px; font-weight:900; color:' + DARK + ';">' +
                        esc(r.p.label) +
                        '<span style="font-weight:700; color:' + GRAY + '; font-size:11.5px;"> \u00b7 ' +
                        r.p.days + '일쯤</span></div>' +
                    '<div style="margin-top:3px; font-size:12px; font-weight:700; color:' + c + ';">' +
                        (r.n === null ? "아직 안 적으셨어요"
                                      : md(r.d) + " \u00b7 " + (r.n === 0 ? "오늘 갈았어요" : r.n + "일째") +
                                        (r.over ? " \u00b7 볼 때가 됐어요" : "")) + '</div>' +
                    '<div style="margin-top:4px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                        'line-height:1.65; word-break:keep-all;">' + r.p.why + '</div>' +
                    '<div style="display:flex; gap:7px; margin-top:10px;">' +
                        '<div onclick="window.logBottlePart(\'' + r.p.id + '\')" ' +
                            'style="flex:1; text-align:center; padding:11px 8px; border-radius:11px; ' +
                            'cursor:pointer; font-size:12.5px; font-weight:800; background:#FFFFFF; ' +
                            'color:#7A6F68; border:1px solid #DCD3C8;">오늘 갈았어요</div>' +
                        datePick("window.logBottlePart('" + r.p.id + "', this.value)", r.d, "다른 날 갈았어요") +
                    '</div>' +
                '</div>';
            }).join("") +

            ((plus && !cup)
                ? '<div onclick="window.showBottleCupParts()" style="margin-top:12px; text-align:center; ' +
                  'padding:11px; border-radius:11px; border:1px dashed #DCD3C8; font-size:12.5px; ' +
                  'font-weight:800; color:#7A6F68; cursor:pointer;">빨대컵도 쓰고 있어요 +</div>'
                : '') +

            (plus
                ? '<div style="margin-top:13px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                  'line-height:1.7; word-break:keep-all;">' +
                  '눌러두시면 배냇함 <b>언제깠지</b>에도 같이 적혀요. ' +
                  '젖병 본체는 날짜로 세지 않아요. <b>뿌옇게 되거나 흠집이 나면</b> 그때 바꾸세요.</div>'

                : '<div style="margin-top:14px; background:#FFF9E6; border:1px solid #F5E1A4; ' +
                  'border-radius:14px; padding:16px;">' +
                  '<div style="font-size:13.5px; font-weight:900; color:' + GOLD + ';">' +
                      '나머지 ' + rest.length + '개도 PLUS에서 챙겨드려요</div>' +
                  '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:' + GOLD + '; ' +
                      'line-height:1.75; word-break:keep-all;">' +
                      esc(rest.join(" \u00b7 ")) + '까지요.' +
                      (rest.indexOf("빨대컵 패킹") > -1 ? ' 컵이 새면 패킹부터 보세요. 따로 파는 제품도 있어요.' : '') +
                  '</div></div>') +
        '</div>';
    }

    /* ---------- 다음에 준비할 것 (무료) ----------
       ⚠️ PLUS 였다. 무료 사용자는 설명 한 줄과 '언제 뭘 준비하면 되는지 PLUS에서 짚어드려요' 만 봤다.
          컵 → 빨대컵 → 젖병 졸업 · 생우유 시기는 누구나 아는 순서라, 숨겨서 팔면 정보를 잠그는 앱이 된다.
          그때가 되면 알려 주는 '바꿀 때 알림'(nextstep.js)도 무료라서 PLUS 로 남길 게 없다 — 통째로 푼다. */

    function roadHTML() {
        var m = monthsOld();
        if (m === null) return "";

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">다음에 준비할 것</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 16px; line-height:1.7; word-break:keep-all;">' +
                '정해진 날짜가 아니라 <b>소아과 자료에서 권하는 무렵</b>이에요. ' +
                esc(nm("의")) + ' 속도에 맞추시면 돼요.</div>' +

            (ROAD.map(function (r, i) {
                    var now = (m >= r.at) && (i === ROAD.length - 1 || m < ROAD[i + 1].at);
                    var past = m >= r.at && !now;
                    var left = r.at - m;
                    return '<div style="display:flex; gap:11px; padding:12px 0; ' +
                        'border-bottom:1px solid #F6F2EC; opacity:' + (past ? "0.45" : "1") + ';">' +
                        '<div style="flex-shrink:0; width:52px; font-size:11.5px; font-weight:900; ' +
                            'color:' + (now ? BLUE : GRAY) + ';">' +
                            (r.at === 0 ? "지금" : r.at + "개월") + '</div>' +
                        '<div style="flex:1; min-width:0;">' +
                            '<div style="font-size:13.5px; font-weight:900; color:' + DARK + ';">' +
                                esc(r.label) +
                                (now && r.at > 0 ? ' <span style="font-size:11px; color:' + BLUE + ';">지금</span>' : '') +
                                (left > 0 ? ' <span style="font-size:11px; font-weight:700; color:' + GRAY +
                                            ';">약 ' + left + '개월 뒤</span>' : '') + '</div>' +
                            '<div style="margin-top:3px; font-size:12px; font-weight:600; color:' + GRAY + '; ' +
                                'line-height:1.6; word-break:keep-all;">' + esc(r.note) + '</div>' +
                        '</div>' +
                    '</div>';
                  }).join("") + milkHTML()) +
        '</div>';
    }

    /* ---------- 자리 잡기 ---------- */

    function paint() {
        var host = document.getElementById(HOST);
        if (!host) return;
        /* ⚠️ 카드를 통째로 다시 그리면 높이가 잠깐 0이 되면서 화면이 위로 튄다.
              '오늘 봤어요' 를 누를 때마다 스크롤이 날아가서 다시 내려와야 했다. */
        var _y = window.scrollY || window.pageYOffset || 0;
        host.innerHTML = gearHTML() + partsHTML() + roadHTML();
        /* ⚠️ 세 번만 되돌렸더니 첫 클릭에서 화면이 튀었다.
              카드를 꺼내고(flatten) 정렬하고 배지를 붙이는 게 0.5초에 걸쳐 일어나서,
              마지막 움직임이 되돌리기보다 늦게 왔다.
              0.8초 동안 지켜보되, 사용자가 직접 스크롤하면 바로 손을 뗀다. */
        (function () {
            var n = 0, stop = false;
            var off = function () { stop = true; };
            try {
                window.addEventListener("touchstart", off, { passive: true, once: true });
                window.addEventListener("wheel", off, { passive: true, once: true });
            } catch (e) {}
            var tick = function () {
                if (stop || n++ > 13 || Date.now() < (window.__curLandUntil || 0)) return;   // 링크로 연 카드로 데려가는 중
                if (Math.abs((window.scrollY || 0) - _y) > 8) window.scrollTo(0, _y);
                setTimeout(tick, 60);
            };
            tick();
        })();

    }
    window.refreshBottleGear = paint;

    function mount() {
        var ex = document.getElementById(HOST);
        if (ex) { if (!ex.firstChild) paint(); return; }          // index.html 이 '쓰면서 챙길 것' 안에 박아 둔 자리
        var anchor = document.getElementById("bottle-guide") || document.querySelector(".matrix-panel");
        if (!anchor || !anchor.parentNode) return;
        var box = document.createElement("div");
        box.id = HOST;
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
        paint();
    }

    function boot() {
        /* \u26a0\ufe0f 늦게 붙으면 그 칸이 한동안 비어 보인다.
              바로 시도하고, 앵커가 아직 없으면 촘촘히 다시 본다. */
        mount();
        var t = 0;
        var again = setInterval(function () {
            mount();
            if (document.getElementById(HOST) || ++t > 24) clearInterval(again);
        }, 120);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.bottleGearDebug = function () {
        var g = gear(), mt = g.sterilize ? method(g.sterilize) : null;
        console.log("PLUS:", isPlus(), "· 개월수:", monthsOld());
        console.log("소독:", mt ? mt.label : "안 고름", "· 등록 젖병:", myBottles().length + "개");
        console.log("소독 정보 조사 시점:", SPEC_ASOF);
        if (mt) {
            console.log("--- 조합 판정 ---");
            (matchList() || []).forEach(function (x) {
                console.log("   " + V[x.v].icon + " " + x.b.brand + " " + x.b.name +
                            "   [" + x.b.sterilization + "]");
            });
            var all = bottles().map(function (b) { return verdict(b.sterilization, g.sterilize); });
            var c = {}; all.forEach(function (v) { c[v] = (c[v] || 0) + 1; });
            console.log("40종 전체로 보면:", c);
        }
        console.log("--- 소모품 ---");
        PARTS.forEach(function (p) {
            var d = partDate(p), n = daysSince(d);
            console.log("   " + p.label + " " + p.days + "일 · " +
                        (n === null ? "기록 없음" : n + "일 지남" + (n >= p.days ? " ⚠️" : "")));
        });
        console.log("붙었나:", !!document.getElementById(HOST));
    };
})();
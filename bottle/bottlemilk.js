/* ============================================================
   배냇함 PLUS — 유축 모유 재고 (bottlemilk.js)

   복직 준비는 두 개가 한 세트다.

       ① 젖병 연습 시키기   → bottlerefuse.js
       ② 모유 비축하기      → 이 파일

   그런데 ②에는 아무도 안 알려주는 게 있다.
   "이거 언제까지 먹여도 되나."

   냉동실에 팩이 스무 개 있고 날짜는 매직으로 적혀 있는데,
   엄마는 새벽에 하나 꺼내 들고 며칠 지났는지를 센다.
   그리고 오래된 걸 뒤에 두고 새 걸 먼저 쓴다. 거의 매번.

   날짜 세는 건 수고고, 이건 안전이다.

   ⚠️ 기준은 보수적인 쪽으로 잡는다.
      출처마다 냉장 3일과 4일, 냉동 3개월과 6개월로 갈린다.
      짧게 잡아 손해 보는 건 모유 몇 팩이고,
      길게 잡아 손해 보는 건 아기다.

   ⚠️ 기준표는 무료다. 안전은 잠그지 않는다.
      PLUS 는 '몇 팩이 며칠 남았는지 세어주는 것' 뿐이다.

   ⚠️ 우리가 "먹여도 됩니다" 라고 판정하지 않는다.
      날짜만 세고, 판단은 냄새와 눈으로 하시라고 말한다.

   index.html 에서 bottlerefuse.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY = "tosil_milk_stock";
    var HOST = "bottle-milk";

    var BLUE = "#7F77DD", GRAY = "#A3958A", DARK = "#4A413C";
    var RED = "#E32636", GOLD = "#8A6D00";

    /* 보관 기준 — 보수적인 쪽. 늘리지 마세요. */
    var LIMIT = {
        fridge: { days: 3,  label: "냉장" },
        freeze: { days: 90, label: "냉동" },
        thaw:   { days: 1,  label: "해동" }
    };

    function isPlus() {
        try { if (typeof window.isPremiumUser === "function") return !!window.isPremiumUser(); } catch (e) {}
        if (!localStorage.getItem("firebase_uid")) return false;
        return localStorage.getItem("tosil_is_founder") === "true"
            || localStorage.getItem("tosil_plan_cache") === "premium"
            || localStorage.getItem("tosil_is_master") === "true";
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
    function pretty(k) {
        var p = String(k).split("-");
        return p.length === 3 ? (Number(p[1]) + "월 " + Number(p[2]) + "일") : k;
    }

    /* 줄머리 점 밑으로 둘째 줄이 들어가게.
       ('· 문장<br>' 로 이으면 둘째 줄이 맨 앞에서 시작해서 항목 경계가 안 보였다) */
    function dontList(items) {
        return items.map(function (t) {
            return '<div style="display:flex; gap:6px;"><span style="flex-shrink:0;">\u00b7</span><span>' + t + '</span></div>';
        }).join("");
    }

    function stock() {
        try {
            var a = JSON.parse(localStorage.getItem(KEY));
            return Array.isArray(a) ? a : [];
        } catch (e) { return []; }
    }
    function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }

    /* 남은 날. 음수면 지난 것 (냉장 · 냉동 — 짠 날부터 날짜로) */
    function leftOf(r) {
        if (r.place === "thaw") { var h = hoursLeft(r); return h === null ? null : (h > 0 ? 0 : -1); }
        var n = daysSince(r.at);
        if (n === null) return null;
        return (LIMIT[r.place] || LIMIT.fridge).days - n;
    }
    /* 338: 해동은 24시간이다 (CDC — 다 녹은 때부터 24시간 · 질병관리청 — 녹인 건 24시간 안에).
            예전엔 날짜로 세서 어제 녹인 걸 오늘 밤까지 '오늘까지예요' 라고 했다 (길게는 47시간).
            해동 단추를 누른 때부터 시간으로 센다 — 꺼낸 때부터라 실제보다 조금 짧다. 짧은 쪽이 안전하다.
            예전 기록(시간이 없는 것)은 해동한 날 0시부터 */
    function thawTs(r) {
        if (Number(r.thawTs) > 0) return Number(r.thawTs);
        var p = String(r.thawAt || r.at || "").split("-").map(Number);
        return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]).getTime() : null;
    }
    function hoursLeft(r) {
        var t = thawTs(r);
        return t === null ? null : 24 - (Date.now() - t) / 3600000;
    }
    function okDay(v) {
        return /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && daysSince(v) !== null && daysSince(v) >= 0;
    }

    /* ---------- 조작 ---------- */

    /* 338: 짠 날을 고를 수 있게 — 예전엔 늘 오늘이라, 어제 짠 걸 오늘 적으면 기한이 하루 밀렸다.
            같은 날 · 같은 곳이면 줄을 새로 만들지 않고 팩 수만 늘린다 (두 번 누르면 줄이 둘 생겼다) */
    window.addMilk = function (place, when) {
        if (place !== "freeze" && place !== "fridge") return;
        var at = when ? String(when) : today();
        if (!okDay(at)) return;                                   // 이상한 날 · 미래는 안 받는다
        var a = stock(), hit = null;
        for (var i = 0; i < a.length; i++) if (a[i].place === place && a[i].at === at) { hit = a[i]; break; }
        if (hit) hit.n = (hit.n || 1) + 1;
        else a.push({ id: "m" + Date.now(), at: at, place: place, n: 1 });
        save(a); paintStock();
        if (when && at !== today() && typeof window.bottleToast === "function")
            window.bottleToast(pretty(at) + "에 짠 걸로 적었어요. 기한도 그날부터 세요.");
    };
    /* 338: 냉장에 둔 걸 얼렸을 때 — 예전엔 '−' 하고 냉동에 새로 넣어야 해서 짠 날이 오늘로 바뀌었다. 짠 날 그대로 옮긴다 */
    window.freezeMilk = function (id) {
        var a = stock(), src = null;
        for (var i = 0; i < a.length; i++) if (a[i].id === id && a[i].place === "fridge") src = a[i];
        if (!src) return;
        src.n = Math.max(0, (src.n || 1) - 1);
        var hit = null;
        for (var j = 0; j < a.length; j++) if (a[j].place === "freeze" && a[j].at === src.at) { hit = a[j]; break; }
        if (hit) hit.n = (hit.n || 1) + 1;
        else a.push({ id: "m" + Date.now(), at: src.at, place: "freeze", n: 1 });
        a = a.filter(function (r) { return (r.n || 0) > 0; });
        save(a); paintStock();
    };
    window.bumpMilk = function (id, d) {
        var a = stock();
        for (var i = 0; i < a.length; i++) {
            if (a[i].id !== id) continue;
            a[i].n = Math.max(0, (a[i].n || 1) + d);
            if (!a[i].n) a.splice(i, 1);
            break;
        }
        save(a); paintStock();
    };
    /* 냉동 한 팩을 해동으로 옮긴다. 기한은 해동한 날부터 24시간. */
    window.thawMilk = function (id) {
        var a = stock(), src = null;
        for (var i = 0; i < a.length; i++) if (a[i].id === id) src = a[i];
        if (!src) return;
        src.n = Math.max(0, (src.n || 1) - 1);
        a.push({ id: "m" + Date.now(), at: src.at, place: "thaw", thawAt: today(), thawTs: Date.now(), n: 1 });
        a = a.filter(function (r) { return r.n > 0; });
        save(a); paintStock();
    };
    window.clearMilk = function () {
        try { localStorage.removeItem(KEY); } catch (e) {}
        paintStock();
    };

    /* ==========================================================
       무료 — 보관 기준. 안전이라 잠그지 않는다.
       ---------------------------------------------------------- */

    function guideHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">유축 모유, 언제까지 먹여도 되나요?</div>' +

            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 16px; line-height:1.7; word-break:keep-all;">' +
                '질병관리청과 미국 CDC 기준이 조금씩 달라요. 여기서는 <b>둘 중 짧은 쪽</b>으로 적었어요.</div>' +

            '<div style="border:1px solid #EDE6DE; border-radius:14px; overflow:hidden;">' +
            [["실온", "4시간", "짜두고 바로 안 먹일 거면 냉장으로"],
             ["냉장", "3일", "문쪽 말고 안쪽 깊은 곳에"],
             ["냉동", "3개월", "날짜를 꼭 적고, 오래된 것부터"],
             ["해동한 뒤", "24시간", "냉장에 두고, 다시 얼리지 마세요"],
             ["데운 뒤", "2시간", "남으면 버리세요"],
             ["아기가 먹다 남긴 것", "버리기", "다음 수유에 다시 쓰지 마세요"]
            ].map(function (r, i) {
                return '<div style="padding:12px 14px; ' + (i ? 'border-top:1px solid #F6F2EC;' : '') + '">' +
                    /* ⚠️ 세 칸 표였더니 설명 칸이 좁아 세 줄로 접혔다(첫 칸은 텅 비고).
                          윗줄에 '어디 · 얼마나', 아랫줄에 설명. */
                    '<div style="display:flex; justify-content:space-between; align-items:baseline; gap:10px;">' +
                        '<span style="font-size:12.5px; font-weight:800; color:#7A6F68;">' + r[0] + '</span>' +
                        '<span style="flex-shrink:0; font-size:13.5px; font-weight:900; color:' + DARK + ';">' + r[1] + '</span>' +
                    '</div>' +
                    '<div style="margin-top:3px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                        'line-height:1.55; word-break:keep-all;">' + r[2] + '</div>' +
                '</div>';
            }).join("") +
            '</div>' +

            '<div style="margin-top:12px; background:#FFF2F2; border:1px solid #FCA5A5; ' +
                'border-radius:14px; padding:15px 16px;">' +
                '<div style="font-size:13px; font-weight:900; color:' + RED + '; margin-bottom:7px;">' +
                    '\u274C 이것만은 하지 마세요</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.85; ' +
                    'word-break:keep-all;">' +
                    dontList([
                        '<b>전자레인지에 데우지 마세요.</b> 고르게 안 데워져서 아기 입을 델 수 있어요',
                        '<b>한 번 녹인 건 다시 얼리지 마세요.</b>',
                        '<b>해동한 걸 상온에 두지 마세요.</b> 냉장에 넣어두세요',
                        '<b>뜨거운 물에 녹이지 마세요.</b> 55℃가 안 되는 따뜻한 물에 젖병째 담가 녹이세요'
                    ]) +
                '</div>' +
            '</div>' +

            '<div style="margin-top:10px; background: #FBF8F3; border:1px solid #EDE6DE; ' +
                'border-radius:14px; padding:15px 16px; font-size:12.5px; font-weight:600; ' +
                'color:#7A6F68; line-height:1.85; word-break:keep-all;">' +
                '\uD83D\uDCA1 <b>새로 짠 따뜻한 모유를 냉장·냉동 모유에 바로 붓지 마세요.</b> ' +
                '먼저 식혀 온도를 맞춘 뒤 합치시고, 합친 것의 기한은 ' +
                '<b>나중이 아니라 처음 짠 날</b>이 기준이에요.<br>' +
                '\uD83D\uDCA1 <b>비누 냄새가 나도 상한 게 아닐 수 있어요.</b> ' +
                '모유 속 효소(리파아제)가 지방을 분해하면서 나는 냄새라 해롭지 않아요. ' +
                '다만 <b>시큼하거나 이상하면 날짜 안이라도 버리시고</b>, <b>날짜가 지났으면 냄새가 괜찮아도 버리세요.</b>' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       PLUS — 몇 팩이 며칠 남았나
       ---------------------------------------------------------- */

    function row(r) {
        var L = leftOf(r), lim = LIMIT[r.place] || LIMIT.fridge;
        var over = (L !== null && L < 0);
        var soon = (L !== null && L >= 0 && L <= (r.place === "freeze" ? 14 : 1));
        var c = over ? RED : soon ? GOLD : "#7A6F68";
        var h = r.place === "thaw" ? hoursLeft(r) : null;
        var when = L === null ? "날짜 확인이 필요해요"
            : r.place === "thaw"
                ? (h <= 0 ? "24시간이 지났어요"
                          : h < 1 ? "1시간이 안 남았어요" : "앞으로 " + Math.floor(h) + "시간")
            : over ? "기한이 " + (-L) + "일 지났어요"
            : L === 0 ? "오늘까지예요"
            : "앞으로 " + L + "일";
        /* 338: 냉동 · 냉장 · 해동을 왼쪽 칸(40px)에서 이 줄 앞으로 — 단추(해동 · 얼렸어요)가 들어간 줄은
                '12월 27일 / 유축 · 2팩' 으로 접혔다. 두 자리 날짜면 거의 늘 */
        when = '<span style="color:' + GRAY + '; font-weight:900;">' + lim.label + '</span> \u00b7 ' + when;
        var btn = function (on, label) {
            return '<div onclick="' + on + '" style="padding:9px 10px; border-radius:10px; cursor:pointer; font-size:11.5px; ' +
                'font-weight:800; background: #FFFFFF; color:#7A6F68; border:1px solid #DCD3C8;">' + label + '</div>';
        };

        return '<div style="padding:13px 0; border-bottom:1px solid #F6F2EC;">' +
            '<div style="display:flex; align-items:center; gap:10px;">' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:13.5px; font-weight:900; color:' + DARK + ';">' +
                        pretty(r.at) + ' 유축' +
                        '<span style="font-weight:700; color:' + GRAY + '; font-size:11.5px; white-space:nowrap;"> \u00b7 ' +
                        (r.n || 1) + '팩</span></div>' +
                    '<div style="margin-top:3px; font-size:12px; font-weight:800; color:' + c + ';">' + when + '</div>' +
                '</div>' +
                '<div style="flex-shrink:0; display:flex; gap:6px;">' +
                    (r.place === "freeze" ? btn("window.thawMilk(\'" + r.id + "\')", "해동")
                     : r.place === "fridge" ? btn("window.freezeMilk(\'" + r.id + "\')", "얼렸어요")
                     : '') +
                    '<div onclick="window.bumpMilk(\'' + r.id + '\',1)" ' +
                        'style="width:34px; text-align:center; padding:9px 0; border-radius:10px; ' +
                        'cursor:pointer; font-size:13px; font-weight:900; background: #FFFFFF; ' +
                        'color:#7A6F68; border:1px solid #DCD3C8;">+</div>' +
                    '<div onclick="window.bumpMilk(\'' + r.id + '\',-1)" ' +
                        'style="width:34px; text-align:center; padding:9px 0; border-radius:10px; ' +
                        'cursor:pointer; font-size:13px; font-weight:900; background: #FFFFFF; ' +
                        'color:#7A6F68; border:1px solid #DCD3C8;">\u2212</div>' +
                '</div>' +
            '</div>' +
        '</div>';
    }

    function stockHTML() {
        var a = stock();

        /* 오래된 것부터 = 먼저 써야 하는 것부터 */
        var key = function (r) {                  // 남은 날 (해동은 남은 시간을 날로)
            if (r.place === "thaw") { var h = hoursLeft(r); return h === null ? null : (h <= 0 ? -1 : h / 24); }
            return leftOf(r);
        };
        a.sort(function (x, y) {
            var lx = key(x), ly = key(y);
            if (lx === null) return 1;
            if (ly === null) return -1;
            return lx - ly;
        });

        var urgent = a.filter(function (r) {
            if (r.place === "thaw") { var h = hoursLeft(r); return h !== null && h <= 0; }
            var L = leftOf(r); return L !== null && L <= 0;
        });
        var byPlace = { fridge: 0, freeze: 0, thaw: 0 };
        a.forEach(function (r) { byPlace[r.place] = (byPlace[r.place] || 0) + (r.n || 1); });

        var out = '<div id="milk-stock-card" class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 집 모유 재고</div>';

        if (!a.length) {
            out += '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 16px; line-height:1.7; word-break:keep-all;">' +
                '유축하실 때마다 눌러두시면 <b>며칠 남았는지 알려드려요.</b> ' +
                '오래된 것부터 위로 올려드릴게요. 냉동실 뒤에 밀려서 상하는 팩이 없게요.</div>';
        } else {
            out += '<div style="display:flex; gap:8px; margin:-16px 0 14px;">' +
                [["냉동", byPlace.freeze, "#F2F0FC", BLUE],
                 ["냉장", byPlace.fridge, "#EAF7F1", "#1F6F52"],
                 ["해동", byPlace.thaw, "#FFF9E6", GOLD]
                ].map(function (x) {
                    return '<div style="flex:1; text-align:center; background:' + x[2] + '; ' +
                        'border-radius:13px; padding:13px 6px;">' +
                        '<div style="font-size:20px; font-weight:900; color:' + x[3] + ';">' + (x[1] || 0) + '</div>' +
                        '<div style="font-size:10.5px; font-weight:800; color:' + GRAY + '; ' +
                            'margin-top:2px;">' + x[0] + '</div></div>';
                }).join("") + '</div>';

            /* 338: 해동한 지 24시간이 지난 건 냄새로 고를 게 아니다 — 24시간 안에 먹이고 다시 얼리지 않는다 (질병관리청 · CDC).
                    줄 수(N건) 대신 팩 수로 */
            var packs = function (l) { return l.reduce(function (s, r) { return s + (r.n || 1); }, 0); };
            var uThaw = urgent.filter(function (r) { return r.place === "thaw"; });
            var uDate = urgent.filter(function (r) { return r.place !== "thaw"; });
            if (urgent.length) {
                out += '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; ' +
                    'padding:15px 16px; margin-bottom:12px; font-size:13px; font-weight:800; ' +
                    'color:' + RED + '; line-height:1.7; word-break:keep-all;">' +
                    (uThaw.length
                        ? '\u26A0\uFE0F 해동한 지 24시간이 지난 모유가 ' + packs(uThaw) + '팩 있어요.<br>' +
                          '<span style="font-weight:600; color:#7A6F68;">' +
                          '해동한 모유는 <b>24시간 안에 먹이고, 다시 얼리지 않아요.</b> (질병관리청 \u00b7 CDC)</span>'
                        : '') +
                    (uThaw.length && uDate.length ? '<div style="height:10px;"></div>' : '') +
                    (uDate.length
                        ? '\u26A0\uFE0F 오늘까지거나 기한이 지난 모유가 ' + packs(uDate) + '팩 있어요.<br>' +
                          '<span style="font-weight:600; color:#7A6F68;">' +
                          '날짜만 세는 것이니 <b>열어서 냄새를 꼭 맡아보세요.</b> ' +
                          '조금이라도 이상하면 아까워도 버리시고요.</span>'
                        : '') +
                    '</div>';
            }

            out += a.map(row).join("");
        }

        /* ⚠️ 한쪽만 검게 칠해져 있어서 '이미 눌러둔 것' 처럼 보였다 (문의 들어온 것).
              둘 다 누르는 단추다. 같은 모양으로 두고 글자로 구분한다. (색이 달라 한쪽이 눌린 것처럼 보였다)
              누르는 느낌(살짝 눌리는 효과)도 같이 준다. */
        /* 338: 오늘 짠 것 · 다른 날 짠 것 (예전엔 늘 오늘이었다) */
        var addRow = function (place, label) {
            return '<div style="display:flex; gap:8px; margin-top:8px;">' +
                '<div class="milk-btn" onclick="window.addMilk(\'' + place + '\')" style="flex:1.4; text-align:center; padding:14px 8px; ' +
                    'background:#FFFFFF; color:#4A413C; border:1px solid #DCD3C8; border-radius:12px; ' +
                    'font-size:13px; font-weight:800; cursor:pointer;">' + label + '</div>' +
                '<label class="milk-btn" style="flex:1; position:relative; display:flex; align-items:center; justify-content:center; ' +
                    'padding:14px 6px; border-radius:12px; background:#FBF8F3; color:#7A6F68; border:1px solid #EDE6DE; ' +
                    'font-size:12px; font-weight:800; cursor:pointer; overflow:hidden; text-align:center;">다른 날 짰어요' +
                    '<input type="date" aria-label="' + label + ' · 짠 날 고르기" max="' + today() + '" ' +
                        'onchange="window.addMilk(\'' + place + '\', this.value)" ' +
                        'onclick="try{ this.showPicker && this.showPicker(); }catch(e){}" ' +
                        'style="position:absolute; top:0; left:0; width:100%; height:100%; margin:0; padding:0; border:0; opacity:0; cursor:pointer; font-size:16px;">' +
                '</label>' +
            '</div>';
        };
        out += '<div style="margin-top:14px;">' + addRow("freeze", "냉동실에 넣었어요") + addRow("fridge", "냉장실에 넣었어요") + '</div>';

        if (a.length) {
            out += '<div style="margin-top:11px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '같은 날 짠 건 한 줄에 모여요. 팩 수는 그 줄의 <b>+</b> \u00b7 <b>\u2212</b> 로 고치세요. ' +
                (byPlace.thaw ? '해동한 건 <b>해동</b>을 누른 때부터 24시간을 세요. 다 녹은 때부터 세는 기준(CDC)보다 조금 짧게 잡혀요. ' : '') +
                '<span onclick="window.clearMilk()" style="color:' + BLUE + '; cursor:pointer;">전부 지우기</span></div>';
        }

        return out + '</div>';
    }

    function teaseHTML() {
        return '<div id="milk-stock-card" class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 집 모유 재고</div>' +
            '<div style="background:#FFF9E6; border:1px solid #F5E1A4; border-radius:14px; ' +
                'padding:17px 16px; margin-top:-16px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + GOLD + ';">' +
                    '몇 팩이 며칠 남았는지 알려드려요</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:' + GOLD + '; ' +
                    'line-height:1.8; word-break:keep-all;">' +
                    '유축할 때마다 한 번씩 눌러두시면 <b>오래된 것부터 위로</b> 올려드려요. ' +
                    '냉동실 뒤에 밀려서 상하는 팩이 없어져요. ' +
                    '해동한 건 따로 24시간을 세드리고요.</div>' +
            '</div>' +
        '</div>';
    }

    /* 누르는 느낌 — 색이 아니라 크기로 (덧칠과 안 부딪힌다) */
    (function pressStyle() {
        if (document.getElementById("milk-press")) return;
        var st = document.createElement("style");
        st.id = "milk-press";
        st.textContent = ".milk-btn{transition:transform .08s ease;} .milk-btn:active{transform:scale(0.97);}";
        (document.head || document.documentElement).appendChild(st);
    })();

    /* ---------- 자리 ---------- */

    function paint() {
        var host = document.getElementById(HOST);
        if (!host) return;
        host.innerHTML = (isPlus() ? stockHTML() : teaseHTML()) + guideHTML();
        try { if (typeof window.refreshPlusMark === "function") window.refreshPlusMark(); } catch (e) {}
    }
    /* ⚠️ 팩을 하나 더할 때마다 안내문까지 통째로 다시 만들고, 그때마다 공용 파일들이
          화면 전체를 다시 훑었다. 그래서 누르고 한참 뒤에 숫자가 바뀌는 것처럼 느껴졌다.
          바뀌는 건 재고 칸 하나뿐이다. 그 카드만 갈아끼운다. */
    function paintStock() {
        var el = document.getElementById("milk-stock-card");
        if (!el || !el.parentNode) return paint();
        var box = document.createElement("div");
        box.innerHTML = (isPlus() ? stockHTML() : teaseHTML());
        var fresh = box.firstChild;
        if (!fresh) return;
        /* ⚠️ 카드를 통째로 바꾸면 PLUS 배지(plusmark 가 나중에 붙이는 것)가 0.4초쯤 사라졌다가 다시 생겼다.
              누를 때마다 배지가 깜빡인 게 이것이다. 옛 카드의 배지를 새 카드 제목으로 옮겨 단다.
              탭 정리용 번호표(data-from · data-slot)도 이어받는다. 이게 없으면 나중에 전체를 다시 그릴 때
              bottletabs 가 이 카드를 못 찾아서 재고 카드가 두 장이 된다. */
        ["data-from", "data-slot"].forEach(function (a) {
            var v = el.getAttribute(a);
            if (v !== null) fresh.setAttribute(a, v);
        });
        var badge = el.querySelector(".plus-badge");
        var head = fresh.querySelector(".matrix-header");
        if (badge && head && badge.parentNode && badge.parentNode.classList &&
            badge.parentNode.classList.contains("matrix-header") && !head.querySelector(".plus-badge")) {
            head.appendChild(badge);
        }
        el.parentNode.replaceChild(fresh, el);
        try { if (typeof window.refreshPlusMark === "function") window.refreshPlusMark(); } catch (e) {}
    }

    window.refreshMilk = paint;
    /* 338: 해동 시간을 세니 열어 둔 채로 두면 숫자가 낡는다 — 다시 볼 때 · 10분마다 (해동한 게 있을 때만) */
    document.addEventListener("visibilitychange", function () { if (!document.hidden) paintStock(); });
    setInterval(function () {
        if (document.hidden) return;
        if (stock().some(function (r) { return r.place === "thaw"; })) paintStock();
    }, 600000);

    function mount() {
        var ex = document.getElementById(HOST);
        if (ex) { if (!ex.firstChild) paint(); return; }          // index.html 이 '쓰면서 챙길 것' 안에 박아 둔 자리
        var anchor = document.getElementById("bottle-refuse") ||
                     document.getElementById("bottle-gear") ||
                     document.getElementById("bottle-guide");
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

    window.milkDebug = function () {
        var a = stock();
        console.log("PLUS:", isPlus(), "· 기록:", a.length + "건 ·",
                    a.reduce(function (s, r) { return s + (r.n || 1); }, 0) + "팩");
        a.forEach(function (r) {
            var L = leftOf(r);
            if (r.place === "thaw") console.log("      해동 남은 시간: " + (hoursLeft(r) === null ? "?" : hoursLeft(r).toFixed(1) + "h"));
            console.log("   " + (LIMIT[r.place] || {}).label + "  " + r.at +
                (r.thawAt ? " (해동 " + r.thawAt + ")" : "") +
                "  " + (r.n || 1) + "팩  \u2192 " +
                (L === null ? "날짜 이상" : L < 0 ? "🔴 " + (-L) + "일 지남" :
                 L === 0 ? "🟡 오늘까지" : L + "일 남음"));
        });
        console.log("기준: 냉장 " + LIMIT.fridge.days + "일 · 냉동 " + LIMIT.freeze.days +
                    "일 · 해동 " + LIMIT.thaw.days + "일");
        console.log("붙었나:", !!document.getElementById(HOST));
    };
})();
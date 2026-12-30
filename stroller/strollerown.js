/* ============================================================
   배냇함 PLUS — 우리 유모차 (strollerown.js)

   다른 넷은 아기 얘기다. 유모차만 다르다.
   유모차는 미는 사람의 몸이 망가진다.

   엘리베이터 없는 빌라 3층에 사는 사람은
   13.4kg 짜리를 하루에 네 번 들고 계단을 오른다.
   아기 8kg 을 따로 안고서.

   그런데 아무도 그걸 세어주지 않는다.
   필터에 '손목이나 허리가 아파요' 라는 항목까지 있으면서.

   \u26a0\ufe0f 무게는 지어내지 않는다. 50종에 전부 적혀 있다.
   \u26a0\ufe0f "바꾸세요" 라고 하지 않는다. 숫자만 보여주고 판단은 부모가 한다.
   \u26a0\ufe0f 안 사도 되면 안 사도 된다고 말한다.
      두 번째 유모차를 안 사도 되는 사람에게 파는 건 이 앱이 할 일이 아니다.

   index.html 에서 strollerguide.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY  = "tosil_stroller_own";
    var HOST = "stroller-own";

    var BLUE = "#7F77DD", GRAY = "#A3958A", DARK = "#4A413C";
    var RED  = "#E32636", GOLD = "#8A6D00", GREEN = "#1F9D6B", PURPLE = "#7F77DD";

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
    function all() {
        try { if (typeof strollerData !== "undefined" && strollerData) return strollerData; } catch (e) {}
        return window.strollerData || [];
    }
    function byName(n) {
        var a = all();
        for (var i = 0; i < a.length; i++) if (a[i].name === n) return a[i];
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

    // 2026-08-01 → 8월 1일 (올해가 아니면 연도까지)
    function md(k) {
        var p = String(k || "").split("-");
        if (p.length !== 3) return "";
        return (Number(p[0]) !== new Date().getFullYear() ? Number(p[0]) + "년 " : "") +
               Number(p[1]) + "월 " + Number(p[2]) + "일";
    }

    /* 272: 목록에서 뺀 유모차(data.js STROLLER_GONE — 제조사 자료를 찾을 수 없었다)를 고르셨던 분.
       첫 칸은 '목록에 없나요' 칸으로 이름만 옮긴다. 무게는 넘기지 않는다 — 우리가 적었던 무게부터 근거가 없었다.
       두 번째 칸은 직접 적는 칸이 없어서 비운다. 왜 비었는지는 goneHTML 이 알려 준다 */
    function migrateGone(o) {
        var gone = window.STROLLER_GONE || [], hit = false;
        if (o.name && gone.indexOf(o.name) > -1) {
            if (!o.custom) { o.custom = o.name; o.customW = ""; }
            o.goneNote = o.name; o.goneSlot = 1; o.name = ""; hit = true;
        }
        if (o.name2 && gone.indexOf(o.name2) > -1) {
            if (!o.goneNote) { o.goneNote = o.name2; o.goneSlot = 2; }
            o.name2 = ""; hit = true;
        }
        return hit;
    }
    function own() {
        var o;
        try { o = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { o = {}; }
        if (migrateGone(o)) save(o);
        return o;
    }
    function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

    function weightOf(s) {
        return (s && s.specs && Number(s.specs.weight)) || 0;
    }

    /* 이름 뒤 '로 · 으로' — 받침(ㄹ 빼고)이 있으면 '으로'. 숫자 · 영문은 읽는 소리로 (0 영 · 3 삼 · 6 육 · M 엠 · N 엔).
       '(단종)' 같은 괄호는 떼고 붙인다.
       ⚠️ '잉글레시나 일렉타 로 나가실 때' 처럼 띄어 써서 붙였다 */
    function ro(name) {
        var n = String(name || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
        if (!n) return "";
        var ch = n.charAt(n.length - 1), code = n.charCodeAt(n.length - 1);
        if (code >= 0xAC00 && code <= 0xD7A3) {
            var j = (code - 0xAC00) % 28;
            return n + ((j === 0 || j === 8) ? "로" : "으로");
        }
        return n + ("036MNmn".indexOf(ch) > -1 ? "으로" : "로");
    }

    /* 이름 뒤 '은 · 는' — 받침이 있으면 '은'. 숫자 · 영문은 읽는 소리로 (ro 와 같은 방식) */
    function eun(name) {
        var n = String(name || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
        if (!n) return "";
        var ch = n.charAt(n.length - 1), code = n.charCodeAt(n.length - 1);
        if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) ? "은" : "는";
        return "013678LMNRlmnr".indexOf(ch) > -1 ? "은" : "는";
    }

    /* 같은 목록에서 디럭스 무게 가운데값 (kg, 소수 한 자리) — '휴대용만큼 가볍다' 같은 말 대신 견줄 기준 */
    function deluxeMid() {
        var ws = all().filter(function (x) { return x.type === "디럭스" && weightOf(x) > 0; })
                      .map(weightOf).sort(function (a, b) { return a - b; });
        if (!ws.length) return 0;
        var m = ws.length >> 1;
        return ws.length % 2 ? ws[m] : Math.round((ws[m - 1] + ws[m]) * 5) / 10;
    }

    /* ---------- 조작 ---------- */

    /* \u26a0\ufe0f 두 대를 쓰는 집이 제일 흔하다. 디럭스 + 휴대용.
          한 대만 받으면 '오늘 뭘 갖고 나갈까' 를 답할 수 없다. */
    window.pickMyStroller = function (n) {
        var o = own();
        var slot = o.slot === 2 ? "name2" : "name";
        o[slot] = (o[slot] === n) ? "" : n;
        save(o); paintSheet(); paint();
    };
    window.setStrollerSlot = function (i) {
        var o = own();
        o.slot = (i === 2) ? 2 : 1;
        save(o); paintSheet();
    };
    window.setStrollerField = function (f, v) {
        var o = own();
        if (f === "floor" || f === "trips") {
            var n = parseInt(v, 10);
            o[f] = (n > 0 && n < 30) ? n : "";
        } else if (f === "lift") {
            o.lift = !o.lift;
        } else o[f] = String(v || "").trim();
        save(o); paint();
    };
    /* \u26a0\ufe0f '오늘 봤어요' 만 있으면 오늘 갈아끼운 사람만 쓸 수 있다.
          3주 전에 갈았으면 적을 방법이 없어서 '아직 안 적으셨어요' 가 영영 안 없어진다.
          날짜를 직접 고를 수 있어야 한다. */
    window.markStrollerCare = function (id, when) {
        var o = own();
        o.care = o.care || {};
        var v = String(when || "").trim();
        if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;      // 이상한 값은 무시
        if (v && daysSince(v) < 0) return;                      // 미래는 안 받는다
        o.care[id] = v || today();
        save(o); paint();
    };
    window.openStrollerSheet = function () {
        var old = document.getElementById("stroller-sheet");
        if (old) old.remove();
        var w = document.createElement("div");
        w.id = "stroller-sheet";
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100030; background: #FFFFFF; " +
            "overflow-y:auto; -webkit-overflow-scrolling:touch;");
        document.body.appendChild(w);
        paintSheet();
    };
    window.closeStrollerSheet = function () {
        var el = document.getElementById("stroller-sheet");
        if (el) el.remove();
        paint();
    };

    function paintSheet() {
        var w = document.getElementById("stroller-sheet");
        if (!w) return;
        var o = own();

        var groups = {};
        all().forEach(function (s) { (groups[s.type] = groups[s.type] || []).push(s); });

        w.innerHTML =
        '<div style="max-width:480px; margin:0 auto; padding:20px 20px 40px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center;">' +
                '<div style="font-size:18px; font-weight:900; color:' + DARK + ';">쓰고 계신 유모차</div>' +
                '<span onclick="window.closeStrollerSheet()" style="font-size:24px; font-weight:300; ' +
                    'color:' + GRAY + '; cursor:pointer; line-height:1; padding:0 4px;">\u00d7</span>' +
            '</div>' +
            '<div style="margin-top:6px; font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '무게를 알아야 <b>손목에 얼마나 실리는지</b> 알려드릴 수 있어요. ' +
                '두 대 쓰시면 <b>둘 다</b> 알려주세요. 상황마다 뭘 갖고 나갈지 골라드려요.</div>' +

            '<div style="display:flex; gap:6px; margin-top:16px;">' +
                [1, 2].map(function (i) {
                    var on = ((o.slot || 1) === i);
                    var cur = i === 1 ? (o.name || o.custom) : (o.name2 || "");
                    return '<div onclick="window.setStrollerSlot(' + i + ')" ' +
                        'style="flex:1; text-align:center; padding:13px 8px; border-radius:12px; ' +
                        'cursor:pointer; font-size:12.5px; font-weight:800; ' +
                        (on ? 'background:' + DARK + '; color:#FFFFFF; border:1px solid ' + DARK + ';'
                            : 'background: #FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                        (i === 1 ? '첫 번째' : '두 번째 (있으면)') +
                        '<div style="margin-top:3px; font-size:10.5px; font-weight:700; opacity:0.75; ' +
                            'white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
                            (cur ? esc(cur) : '없음') + '</div></div>';
                }).join("") +
            '</div>' +

            Object.keys(groups).map(function (t) {
                return '<div style="margin-top:20px;">' +
                    '<div style="font-size:12px; font-weight:900; color:' + GRAY + '; ' +
                        'letter-spacing:1px; margin-bottom:8px;">' + esc(t) + '</div>' +
                    groups[t].map(function (s) {
                        var on = (((o.slot || 1) === 2 ? o.name2 : o.name) === s.name);
                        return '<div onclick="window.pickMyStroller(\'' + esc(s.name).replace(/'/g, "") + '\')" ' +
                            'style="display:flex; justify-content:space-between; align-items:center; gap:10px; ' +
                            'padding:12px 14px; margin-bottom:6px; border-radius:12px; cursor:pointer; ' +
                            (on ? 'background:' + DARK + '; color:#FFFFFF; border:1px solid ' + DARK + ';'
                                : 'background: #FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                            '<span style="flex:1; min-width:0; font-size:13px; font-weight:800; ' +
                                'word-break:keep-all;">' + (on ? "\u2713 " : "") + esc(s.name) + '</span>' +
                            '<span style="flex-shrink:0; font-size:12px; font-weight:800; opacity:0.8;">' +
                                weightOf(s) + 'kg</span>' +
                        '</div>';
                    }).join("") +
                '</div>';
            }).join("") +

            '<div style="margin-top:22px; font-size:12.5px; font-weight:900; color:' + DARK + '; ' +
                'margin-bottom:7px;">목록에 없나요</div>' +
            '<div style="display:flex; gap:8px;">' +
                '<input value="' + esc(o.custom || "") + '" placeholder="유모차 이름" ' +
                    'onchange="window.setStrollerField(\'custom\', this.value)" ' +
                    'style="flex:1; padding:13px; border-radius:12px; border:1px solid #DCD3C8; ' +
                    'background: #FFFFFF; font-size:13.5px; font-weight:700; box-sizing:border-box;">' +
                '<input type="number" value="' + (o.customW || "") + '" placeholder="kg" ' +
                    'onchange="window.setStrollerField(\'customW\', this.value)" ' +
                    'style="width:76px; padding:13px; border-radius:12px; border:1px solid #DCD3C8; ' +
                    'background: #FFFFFF; font-size:13.5px; font-weight:800; text-align:center; ' +
                    'box-sizing:border-box;">' +
            '</div>' +

            '<div onclick="window.closeStrollerSheet()" style="margin-top:22px; text-align:center; ' +
                'padding:15px; background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                'font-size:14.5px; font-weight:900; cursor:pointer;">다 됐어요</div>' +
        '</div>';
    }

    /* ==========================================================
       1. 미는 사람 — 하루에 몇 kg 을 드나
       ---------------------------------------------------------- */

    function myWeight(o) {
        var s = byName(o.name);
        if (s) return weightOf(s);
        return Number(o.customW) || 0;
    }
    function myTitle(o) {
        return o.name || o.custom || "";
    }

    /* 50종 중 무게 순위. 무거운 순으로 몇 번째인가. */
    function weightRank(kg) {
        var ws = all().map(weightOf).filter(function (x) { return x > 0; })
                      .sort(function (a, b) { return b - a; });
        if (!ws.length || !kg) return null;
        var r = 1;
        for (var i = 0; i < ws.length; i++) if (ws[i] > kg) r++;
        return { rank: r, total: ws.length };
    }

    /* 같은 종류에서 제일 가벼운 것 */
    function lightestSame(o) {
        var s = byName(o.name);
        if (!s) return null;
        var same = all().filter(function (x) {
            return x.type === s.type && weightOf(x) > 0 && x.name !== s.name;
        }).sort(function (a, b) { return weightOf(a) - weightOf(b); });
        return same[0] || null;
    }

    function liftHTML(o) {
        var kg = myWeight(o);
        if (!kg) return "";

        var floor = Number(o.floor) || 0;
        var trips = Number(o.trips) || 2;          // 하루 외출 횟수 (왕복 아님)
        var lifts = trips * 2;                     // 나갈 때 접고, 들어올 때 펴고
        var totalKg = Math.round(kg * lifts * 10) / 10;
        var rk = weightRank(kg);
        var light = lightestSame(o);
        var bw = babyW();
        var s2 = byName(o.name2), kg2 = (s2 && o.name2 !== o.name) ? weightOf(s2) : 0;

        var out = '<div style="margin-top:16px; background: #FBF8F3; border:1px solid #EDE6DE; ' +
            'border-radius:14px; padding:16px;">' +
            '<div style="font-size:13px; font-weight:900; color:' + DARK + '; margin-bottom:10px;">' +
                '\uD83E\uDDB4 하루에 들어 올리는 무게</div>' +

            /* '하루 외출 [2] 번' · '엘베 없이 [0] 층' 을 한 묶음씩 — ⚠️ 폭이 좁은 폰(390px)에서 '층' 만 혼자 다음 줄로 떨어졌다 */
            '<div style="display:flex; gap:8px 16px; align-items:center; flex-wrap:wrap; margin-bottom:12px;">' +
              '<span style="display:inline-flex; align-items:center; gap:8px; white-space:nowrap;">' +
                '<span style="font-size:12.5px; font-weight:800; color:#7A6F68;">하루 외출</span>' +
                '<input type="number" value="' + trips + '" ' +
                    'onchange="window.setStrollerField(\'trips\', this.value)" ' +
                    'style="width:60px; padding:10px; border-radius:10px; border:1px solid #DCD3C8; ' +
                    'background: #FFFFFF; font-size:13px; font-weight:800; text-align:center; box-sizing:border-box;">' +
                '<span style="font-size:12.5px; font-weight:800; color:#7A6F68;">번</span>' +
              '</span>' +
              '<span style="display:inline-flex; align-items:center; gap:8px; white-space:nowrap;">' +
                '<span style="font-size:12.5px; font-weight:800; color:#7A6F68;">엘베 없이</span>' +
                '<input type="number" value="' + (floor || "") + '" placeholder="0" ' +
                    'onchange="window.setStrollerField(\'floor\', this.value)" ' +
                    'style="width:60px; padding:10px; border-radius:10px; border:1px solid #DCD3C8; ' +
                    'background: #FFFFFF; font-size:13px; font-weight:800; text-align:center; box-sizing:border-box;">' +
                '<span style="font-size:12.5px; font-weight:800; color:#7A6F68;">층</span>' +
              '</span>' +
            '</div>' +

            '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.85; ' +
                'word-break:keep-all;">' +
                /* 335: '접고 펴는 것만요. 트렁크에 넣고 빼는 건 따로고요.' — 몇 번을 센 건지 알 수 없었다.
                        60kg 이 넘으면 빨간 글씨였는데 그 선은 근거가 없었다.
                        엘베 없이 3층을 적어도 '훨씬 무거워요' 뿐이었다 — 성장 기록의 아기 몸무게를 더한다 */
                '<b style="font-size:15px; color:' + DARK + ';">' +
                    kg + 'kg \u00d7 ' + lifts + '번 = ' + totalKg + 'kg</b><br>' +
                '외출 한 번에 나갈 때 · 들어올 때 한 번씩 드는 걸로 셌어요. 차에 싣고 내리면 더 늘어요.' +
                (floor
                    ? '<br><br>' + (bw
                        ? '계단에서는 유모차 ' + kg + 'kg에 ' + esc(nm()) + ' ' + bw + 'kg까지, <b>' + r1(kg + bw) + 'kg</b>을 들고 <b>' + floor + '층</b>을 오르내려요. '
                        : '여기에 <b>' + floor + '층 계단</b>이 더해져요. ') +
                      '<b>아기를 태운 채로 계단을 오르내리지는 마세요</b>(한국소비자원).'
                    : '') +
            '</div>';

        if (kg2 && kg2 < kg) {
            /* 335: 두 대면 '같은 디럭스 중 제일 가벼운 걸로 바꾸면' 대신 가진 두 번째로 */
            out += '<div style="margin-top:12px; padding-top:12px; border-top:1px solid #EDE6DE; ' +
                'font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
                '계단이나 차에 실을 일이 많은 날 <b>' + esc(o.name2) + ' ' + kg2 + 'kg</b>을 쓰시면 ' +
                '하루 <b>' + r1((kg - kg2) * lifts) + 'kg</b> 덜 들어요. ' +
                '어디 갈 때 어느 쪽이 나은지는 맨 위 <b>오늘 어디 가세요</b>에서 짚어 드려요.</div>';
        } else if (rk) {
            var heavy = rk.rank <= Math.ceil(rk.total * 0.3);
            out += '<div style="margin-top:12px; padding-top:12px; border-top:1px solid #EDE6DE; ' +
                'font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
                rk.total + '종 중 <b>무거운 쪽에서 ' + rk.rank + '번째</b>예요.' +   // '50종 중' 으로 박혀 있었다 — 목록이 늘거나 줄면 틀린다
                (heavy && light
                    ? ' 같은 ' + esc(byName(o.name).type) + ' 중에 제일 가벼운 건 ' +
                      '<b>' + esc(light.name) + ' ' + weightOf(light) + 'kg</b>이에요. ' +
                      '바꾸시면 하루 <b>' +
                      Math.round((kg - weightOf(light)) * lifts * 10) / 10 + 'kg</b>이 줄어요.'
                    : '') +
                '<br><span style="color:' + GRAY + ';">무거운 게 나쁜 건 아니에요. ' +
                '무엇이 다른지는 카드의 <b>자세한 사양</b>(바퀴 \u00b7 시트)에서 견줘 보세요.</span></div>';
        }

        /* 275: '접고 들 때 · 관절이 뻑뻑해요' 같은 말(joint)은 출처가 없어 데이터에서 뺐다 */

        /* \u26a0\ufe0f 늘 보이면 카드가 무거워진다. 아플 때만 펴보면 되는 내용이다. */
        out += '<details style="margin-top:13px; background: #FFFFFF; border:1px solid #EDE6DE; ' +
            'border-radius:12px; padding:13px 15px;">' +
            '<summary style="font-size:12.5px; font-weight:800; color:#7A6F68; cursor:pointer; ' +
                'list-style:none;">\uD83E\uDDB4 손목\u00b7허리가 아프시면</summary>' +
            '<div style="margin-top:10px; font-size:12.5px; font-weight:600; ' +
            'color:#7A6F68; line-height:1.9; word-break:keep-all;">' +
            '\u00b7 접기 전에 <b>아래 바구니 짐부터 빼세요.</b> 그 무게가 그대로 손목에 실려요<br>' +
            '\u00b7 트렁크에 넣을 땐 <b>무릎을 굽히고 몸에 붙여서.</b> 팔만 뻗으면 허리가 가요<br>' +
            '\u00b7 <b>한 손으로 들지 마세요.</b> 무게가 손목 하나에 몰려요<br>' +
            '\u00b7 계단에선 바퀴로 <b>쿵쿵 굴리지 말고</b> 들어 올리세요. 바퀴와 프레임에 충격이 그대로 가요' +
        '</div></details>';

        return out + '</div>';
    }

    /* ==========================================================
       2. 오늘은 뭘 갖고 나갈까 — 335: 맨 위 '오늘 어디 가세요'(strollergo.js)로 합쳤다
       ----------------------------------------------------------
       같은 화면에 목적지 칩이 두 벌(동네 산책 · 마트 · 쇼핑 … / 백화점 · 마트 · 공원 · 산책 …) 있었다.
       두 대 중 고르기 · 한 대일 때 힘들어지는 상황(계단 · 기내 · 트렁크 · 낮잠)은 이제 그 칸이 한다.
       ---------------------------------------------------------- */

    /* 335: 아기 몸무게 — 성장 기록의 가장 최근 값 (계단에서는 유모차와 아기를 같이 든다) */
    function babyW() {
        try {
            var g = JSON.parse(localStorage.getItem("tosil_growth_records")) || [], best = null;
            (Array.isArray(g) ? g : []).forEach(function (r) {
                var w = parseFloat(r && r.weight);
                if (isFinite(w) && w > 0 && w < 40 && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) && (!best || r.date > best.date))
                    best = { kg: w, date: r.date };
            });
            if (best) return best.kg;
        } catch (e) {}
        var v = parseFloat(localStorage.getItem("tosil_latest_weight"));
        return (isFinite(v) && v > 0 && v < 40) ? v : 0;
    }
    function r1(x) { return Math.round(x * 10) / 10; }

    /* ==========================================================
       3. 두 번째 유모차 — 안 사도 되면 안 사도 된다고 한다
       ---------------------------------------------------------- */

    function secondHTML(o) {
        var s = byName(o.name);
        var m = monthsOld();
        if (!s || m === null) return "";
        /* 335: 두 번째 유모차를 적어 두셨는데도 10개월 · 디럭스면 '두 번째 유모차를 생각할 때예요' 와 살 만한 셋이 떴다 */
        if (o.name2 && o.name2 !== o.name && byName(o.name2)) return "";

        var kg = weightOf(s);
        var t = s.type;

        /* 절충형은 대개 하나로 끝난다. 그걸 안 말해주면 앱이 안 사도 될 걸 판다.
           ⚠️ '휴대용만큼 가벼워요' 라고 했는데 목록의 휴대용은 5.2 ~ 7.6kg 라 9kg 가까운 절충형은 그만큼 가볍지 않다.
              견줄 것은 디럭스다 — 두 대를 쓰는 집은 대개 디럭스가 무거워서 휴대용을 더 들인다 */
        var dm = deluxeMid();
        if (t === "절충형" && kg <= 9 && dm - kg >= 2) {
            return '<div style="margin-top:16px; background:#EAF7F1; border:1px solid #A7DFC8; ' +
                'border-radius:14px; padding:15px 16px;">' +
                '<div style="font-size:13px; font-weight:900; color:#1F6F52;">' +
                    '\u2705 두 번째 유모차는 안 사셔도 돼요</div>' +
                '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.8; word-break:keep-all;">' +
                    '쓰고 계신 게 ' + kg + 'kg 절충형이라 <b>디럭스(보통 ' + dm + 'kg)보다 ' + Math.floor(dm - kg) + 'kg 넘게 가벼워요.</b> ' +
                    '가벼운 휴대용을 하나 더 들일 까닭이 적어요.</div>' +   // 276: '두 대 쓰시는 분들은 대부분 …' 은 근거가 없었다
            '</div>';
        }

        /* 디럭스 + 걷기 시작 = 두 번째가 실제로 필요해지는 지점 */
        var need = (t === "디럭스" && kg >= 10 && m >= 10);
        if (!need) {
            /* 276: '휴대용은 등받이가 충분히 눕지 않는 것이 많아요' 대신 이 유모차의 제조사 안내로 —
                      '6개월부터' 면 그때까지는 신생아용 구성이 따로 있어야 하고, '신생아부터' 면 말할 것이 없다 */
            var seatTxt = String((s.fact && s.fact.seat) || "");
            var fromM = seatTxt.match(/^(\d+)개월부터/);
            if (t === "휴대용" && m < 4 && fromM && Number(fromM[1]) > m) {
                return '<div style="margin-top:16px; background:#FFF2F2; border:1px solid #FCA5A5; ' +
                    'border-radius:14px; padding:15px 16px;">' +
                    '<div style="font-size:13px; font-weight:900; color:' + RED + ';">' +
                        '\u26A0\uFE0F ' + esc(nm("는")) + ' 아직 ' + (window.BabyAge ? window.BabyAge.pre() : '') + m + '개월이에요</div>' +
                    '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                        'line-height:1.8; word-break:keep-all;">' +
                        esc(s.name) + '의 시트는 제조사 안내로 <b>' + fromM[1] + '개월부터</b>예요. ' +
                        '그 전에는 <b>신생아용 구성</b>(뉴본팩 · 캐리콧)을 쓰세요. 설명서에 적힌 구성을 확인해 보세요.</div>' +
                '</div>';
            }
            if (t === "휴대용" && m < 4 && !/신생아부터/.test(seatTxt)) {
                return '<div style="margin-top:16px; background:#FFF2F2; border:1px solid #FCA5A5; ' +
                    'border-radius:14px; padding:15px 16px;">' +
                    '<div style="font-size:13px; font-weight:900; color:' + RED + ';">' +
                        '\u26A0\uFE0F ' + esc(nm("는")) + ' 아직 ' + (window.BabyAge ? window.BabyAge.pre() : '') + m + '개월이에요</div>' +
                    '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                        'line-height:1.8; word-break:keep-all;">' +
                        '목을 못 가누는 시기에는 등받이가 서면 고개가 앞으로 꺾여요. ' +
                        '<b>몇 개월부터 태우는지, 등받이가 얼마나 눕는지 설명서에서 확인</b>해 보세요.</div>' +
                '</div>';
            }
            return "";
        }

        var picks = all().filter(function (x) {
            return (x.type === "휴대용" || x.type === "절충형") && weightOf(x) > 0 &&
                   weightOf(x) <= kg - 4 && x.name !== s.name;
        }).sort(function (a, b) { return weightOf(a) - weightOf(b); }).slice(0, 3);

        return '<div style="margin-top:16px; background: #FBF8F3; border:1px solid #EDE6DE; ' +
            'border-radius:14px; padding:15px 16px;">' +
            '<div style="font-size:13px; font-weight:900; color:' + DARK + ';">' +
                '\uD83D\uDED2 두 번째 유모차를 생각할 때예요</div>' +
            '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.8; word-break:keep-all;">' +
                esc(nm("가")) + ' ' + (window.BabyAge ? window.BabyAge.pre() : '') + m + '개월이라 <b>걷다 안기다를 반복</b>해요. ' +
                '그때마다 ' + kg + 'kg을 접었다 폈다 하게 되고요.<br>' +
                '<b>서두르실 필요는 없어요.</b> 지금 것으로 버티다가 진짜 힘들 때 사셔도 돼요.</div>' +
            (picks.length
                ? '<div style="margin-top:11px;">' +
                  picks.map(function (x) {
                      return '<div style="display:flex; justify-content:space-between; align-items:center; ' +
                          'gap:10px; padding:9px 0; border-bottom:1px solid #F6F2EC;">' +
                          '<div style="flex:1; min-width:0; font-size:12.5px; font-weight:800; ' +
                              'color:' + DARK + '; word-break:keep-all;">' + esc(x.name) + '</div>' +
                          '<div style="flex-shrink:0; font-size:11.5px; font-weight:800; color:' + BLUE + ';">' +
                              weightOf(x) + 'kg \u00b7 \u2212' +
                              (Math.round((kg - weightOf(x)) * 10) / 10) + 'kg</div>' +
                      '</div>';
                  }).join("") + '</div>'
                : '') +
        '</div>';
    }

    /* ==========================================================
       3. 유모차 관리 — 반복되는 것
       ---------------------------------------------------------- */

    var CARE = [
        { id: "brake", label: "브레이크", days: 30,
          why: "양쪽이 다 잠기는지. 한쪽만 걸리면 굴러가요" },
        { id: "wheel", label: "바퀴", days: 30,
          why: "머리카락이 감기면 한쪽으로 쏠려 손목에 힘이 더 들어가요" },
        { id: "seat",  label: "시트 세탁", days: 90,
          why: "분리 방법은 설명서를 보세요" },
        { id: "belt",  label: "안전벨트", days: 60,
          why: "딸깍 하고 끝까지 잠기는지, 끈이 닳지 않았는지" }
    ];

    /* 335: 시트 세탁 — '분리 방법은 설명서를 보세요' 뿐이었다. data.js fact.care 에 제조사 세탁 안내가 20종 있다 */
    function careWhy(o, x) {
        if (x.id !== "seat") return x.why;
        var two = !!(o.name2 && o.name2 !== o.name), out = [];
        [o.name, two ? o.name2 : ""].forEach(function (n) {
            var s = byName(n), t = s && s.fact && s.fact.care;
            if (t) out.push((two ? esc(n) + " · " : "") + esc(t));
        });
        return out.length ? out.join("<br>") + " (제조사 안내)" : x.why;
    }

    /* \u26a0\ufe0f '우리 유모차' 한 카드에 다섯 덩어리를 다 넣으니 1,300자가 됐다.
          관리는 성격이 달라서 따로 뺀다. 카드 하나가 짧아야 읽힌다. */
    function careHTML(o) {
        var c = o.care || {};
        var over = CARE.filter(function (x) {
            var d = daysSince(c[x.id]);
            return d === null || d >= x.days;
        }).length;

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">' +
                '유모차 볼 때가 된 것' +
                (over ? ' <span style="color:' + GOLD + ';">' + over + '개</span>' : '') + '</div>' +
            '<div style="margin:-16px 0 12px; font-size:12.5px; font-weight:600; ' +
                'color:' + GRAY + '; line-height:1.7; word-break:keep-all;">' +
                '본 날만 눌러두시면 다음에 볼 때가 됐을 때 알려드려요.<br>' +   // 276: '고장은 대부분 브레이크와 바퀴에서' 는 근거가 없었다
                '<span style="font-size:11.5px;">예전에 봤으면 <b>다른 날 봤어요</b>를 눌러 날짜를 고르세요.</span></div>' +

            CARE.map(function (x) {
                var d = daysSince(c[x.id]);
                var bad = (d === null || d >= x.days);
                /* ⚠️ 이름·날짜를 한 줄에 두고 오른쪽에 단추와 날짜 칸을 같이 넣었더니
                      글자 자리가 100px 밖에 안 남아 세 줄로 접혔다 (문의 들어온 것).
                      위에 글, 아래에 단추 둘을 나란히. 이러면 접히지 않는다. */
                return '<div style="padding:13px 0; border-bottom:1px solid #F6F2EC;">' +
                    '<div style="font-size:13px; font-weight:900; color:' + DARK + ';">' +
                        esc(x.label) +
                        '<span style="font-weight:700; color:' + GRAY + '; font-size:11px;"> \u00b7 ' +
                        (x.days >= 30 ? (x.days / 30) + '달' : x.days + '일') + '마다</span></div>' +
                    '<div style="margin-top:3px; font-size:11.5px; font-weight:800; color:' +
                        (bad ? GOLD : "#7A6F68") + ';">' +
                        (d === null ? "아직 안 적으셨어요"
                                    : md(c[x.id]) + " \u00b7 " + (d === 0 ? "오늘 봤어요" : d + "일째") +
                                      (bad ? " \u00b7 볼 때가 됐어요" : "")) + '</div>' +
                    '<div style="margin-top:4px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                        'line-height:1.65; word-break:keep-all;">' + careWhy(o, x) + '</div>' +
                    '<div style="display:flex; gap:7px; margin-top:10px;">' +
                        '<div onclick="window.markStrollerCare(\'' + x.id + '\')" ' +
                            'style="flex:1; text-align:center; padding:11px 8px; border-radius:11px; ' +
                            'cursor:pointer; font-size:12.5px; font-weight:800; background:#FFFFFF; ' +
                            'color:#7A6F68; border:1px solid #DCD3C8;">오늘 봤어요</div>' +
                        /* ⚠️ 날짜 칸이 '2026. 09. 27.' 처럼 그대로 보여서 단추인지 몰랐다. 젖병 탭처럼 '다른 날 봤어요' 단추 안에 숨긴다 */
                        '<label style="flex:1; position:relative; display:flex; align-items:center; justify-content:center; ' +
                        'padding:11px 8px; border-radius:11px; cursor:pointer; font-size:12.5px; font-weight:800; ' +
                        'background:#FFFFFF; color:#7A6F68; border:1px solid #DCD3C8; overflow:hidden;">다른 날 봤어요' +
                        '<input type="date" aria-label="다른 날 봤어요" value="' + esc(c[x.id] || "") + '" max="' + today() + '" ' +
                        'onchange="window.markStrollerCare(\'' + x.id + '\', this.value)" ' +
                        'onclick="try{ this.showPicker && this.showPicker(); }catch(e){}" ' +
                        'style="position:absolute; top:0; left:0; width:100%; height:100%; margin:0; padding:0; ' +
                        'border:0; opacity:0; cursor:pointer; font-size:16px;">' +
                        '</label>' +
                    '</div>' +
                '</div>';
            }).join("") +
        '</div>';
    }

    /* ==========================================================
       PLUS 패널
       ---------------------------------------------------------- */

    function ownHTML() {
        var o = own();
        var title = myTitle(o);
        var s = byName(o.name);

        if (!title) {
            return '<div class="matrix-panel" style="margin-bottom:20px;">' +
                '<div class="matrix-header">우리 유모차</div>' +
                '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                    'margin:-16px 0 16px; line-height:1.8; word-break:keep-all;">' +
                    '유모차는 아기보다 <b>미는 사람의 몸</b>이 먼저 상해요. ' +
                    '쓰고 계신 걸 알려 주시면 <b>하루에 몇 kg을 들어 올리시는지</b> 알려 드릴게요.</div>' +
                '<div onclick="window.openStrollerSheet()" style="text-align:center; padding:16px; ' +
                    'background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                    'font-size:14.5px; font-weight:900; cursor:pointer;">유모차 알려주기</div>' +
            '</div>';
        }

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 유모차</div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center; ' +
                'gap:10px; margin:-16px 0 4px;">' +
                '<div style="font-size:14px; font-weight:900; color:' + DARK + '; min-width:0; ' +
                    'word-break:keep-all;">' + esc(title) + '</div>' +
                '<div onclick="window.openStrollerSheet()" style="flex-shrink:0; font-size:12.5px; ' +
                    'font-weight:800; color:' + BLUE + '; cursor:pointer;">고치기</div>' +
            '</div>' +
            (s ? '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + ';">' +
                 esc(s.type) + ' \u00b7 ' + weightOf(s) + 'kg' +
                 (s.foldedDims ? ' \u00b7 접으면 ' + s.foldedDims.join('\u00d7') + 'cm' : '') + '</div>'
               /* ⚠️ 무게를 안 적은 '목록에 없는 유모차' 에 '0kg' 이 찍혔다 */
               : (Number(o.customW) > 0
                   ? '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + ';">' + Number(o.customW) + 'kg</div>'
                   : (o.goneNote && o.goneSlot !== 2) ? ''      // 아래 안내(goneHTML)가 같은 말을 한다
                   : '<div onclick="window.openStrollerSheet()" style="font-size:12px; font-weight:700; color:' + GRAY + '; ' +
                         'cursor:pointer; line-height:1.7; word-break:keep-all;">무게를 적어 주시면 하루에 들어 올리는 무게를 알려 드려요</div>')) +

            goneHTML(o) +
            liftHTML(o) + secondHTML(o) +

            '<div style="margin-top:12px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '여기 날짜는 배냇함이 대신 챙겨둔 거예요. ' +
                '마지막은 늘 <b>내 유모차 설명서</b>를 따라주세요.</div>' +
        '</div>';
    }

    function goneHTML(o) {
        if (!o.goneNote) return "";
        var first = o.goneSlot !== 2;
        return '<div style="margin-top:12px; background:#FFF9E6; border:1px solid #F5E1A4; border-radius:12px; ' +
            'padding:12px 14px; font-size:12px; font-weight:700; color:' + GOLD + '; line-height:1.7; word-break:keep-all;">' +
            '\'' + esc(o.goneNote) + '\'' + eun(o.goneNote) + ((window.STROLLER_GONE_WHY || {})[o.goneNote] === '단종' ? ' 단종돼서' : ' 제조사 자료를 찾을 수 없어서') + ' 유모차 목록에서 뺐어요. ' +
            (first ? '설명서에 적힌 무게를 적어 주시면 계속 계산해 드려요.' : '두 번째 유모차를 다시 골라 주세요.') +
            '<div style="margin-top:8px; display:flex; gap:16px;">' +
                '<span onclick="window.openStrollerSheet()" style="color:' + BLUE + '; font-weight:900; cursor:pointer;">' +
                    (first ? '무게 적기' : '다시 고르기') + '</span>' +
                '<span onclick="window.dismissStrollerGone()" style="color:' + GRAY + '; font-weight:800; cursor:pointer;">알겠어요</span>' +
            '</div></div>';
    }
    window.dismissStrollerGone = function () {
        var o = own();
        delete o.goneNote; delete o.goneSlot;
        save(o); paint();
    };

    function teaseHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 유모차</div>' +
            '<div style="background:#FFF9E6; border:1px solid #F5E1A4; border-radius:14px; ' +
                'padding:17px 16px; margin-top:-16px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + GOLD + ';">' +
                    '하루에 몇 kg을 들어 올리시는지 알려 드려요</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:' + GOLD + '; ' +
                    'line-height:1.8; word-break:keep-all;">' +
                    '유모차는 아기보다 <b>미는 사람의 몸</b>이 먼저 상해요. ' +
                    '쓰시는 유모차만 알려주시면 하루 부담을 숫자로 보여드리고, ' +
                    '<b>가벼운 걸로 바꾸면 얼마나 줄어드는지</b>도 계산해드려요.<br>' +
                    '브레이크\u00b7바퀴\u00b7시트는 <b>볼 때가 되면</b> 먼저 말씀드려요.</div>' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       무료 — 안전은 잠그지 않는다
       ---------------------------------------------------------- */

    function rainHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">비 오는 날 레인커버</div>' +
            '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; ' +
                'padding:15px 16px; margin:-16px 0 12px; font-size:12.5px; font-weight:600; ' +
                'color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
                '<b style="color:' + RED + ';">\u26A0\uFE0F 레인커버를 씌운 채로 실내에 들어가지 마세요.</b> ' +
                '비닐 안쪽은 <b>공기가 잘 안 통하고 온도가 빠르게 올라가요.</b> ' +
                '건물에 들어가거나 비가 그치면 바로 걷어주세요.</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.9; ' +
                'word-break:keep-all;">' +
                '\u00b7 <b>통풍구가 있는 것</b>으로 고르세요. 없는 건 아기 얼굴 쪽이 금방 답답해져요<br>' +
                '\u00b7 씌운 동안 <b>자주 들여다보세요.</b> 비닐 너머로는 표정이 잘 안 보여요<br>' +
                '\u00b7 차 안이나 지하철에서는 <b>반드시 걷어주세요</b><br>' +
                '\u00b7 젖은 채로 접어두면 곰팡이가 피어요. <b>펴서 말린 뒤</b> 접으세요' +
            '</div>' +
        '</div>';
    }

    function sleepHTML() {
        var m = monthsOld();
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">유모차에서 잠들었을 때</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.85; ' +
                'margin:-16px 0 12px; word-break:keep-all;">' +
                '유모차는 <b>잠자리가 아니라 이동 수단</b>이에요. 등받이가 서 있으면 고개가 앞으로 꺾여요. ' +
                '집에 오면 되도록 빨리 <b>평평한 곳에 눕혀 주세요</b>(미국소아과학회).' +
                (m !== null && m < 4
                    ? '<br><br><b style="color:' + RED + ';">' + esc(nm("는")) + ' 아직 ' + m +
                      '개월이에요.</b> 목을 못 가누는 시기라 <b>등받이를 최대한 눕히고</b> 자주 확인해주세요.'
                    : '') +
            '</div>' +
            '<div style="background: #FBF8F3; border:1px solid #EDE6DE; border-radius:13px; ' +
                'padding:14px 15px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.9; word-break:keep-all;">' +
                '<b>옮기면 깨서 고민이시라면</b><br>' +
                /* 335: '같은 천을 그대로 들고 옮기면 냄새가 이어져요' — 돌 전에는 잠자리에 담요를 두지 않는다(미국소아과학회).
                        '5분 전에 · 자세가 이미 바뀌어 있으면 덜 깨요' 는 근거가 없었다 */
                '\u00b7 도착하기 전에 <b>등받이를 천천히</b> 눕혀 두면 옮길 때 자세가 덜 바뀌어요<br>' +
                '\u00b7 안아 올릴 때 <b>발부터가 아니라 등과 머리를 먼저</b> 받치세요<br>' +
                '\u00b7 덮어 주던 <b>담요는 걷어 내고</b> 눕히세요. 돌 전에는 잠자리에 담요를 두지 않아요(미국소아과학회)<br>' +
                '\u00b7 그래도 깨면 그날은 어쩔 수 없어요. <b>매번 되는 방법은 없어요</b>' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       유모차를 안 타려고 해요 \u2014 매일 겪는 것
       ----------------------------------------------------------
       카시트와 겉모습은 같지만 원인이 다르다.
       카시트는 묶여 있어서 답답한 것이고,
       유모차는 묶여 있지도 않은데 안 탄다.

       특히 돌 무렵 '내가 걸을래' 가 시작되면 유모차가 통째로 무용지물이 된다.
       그때 부모는 13kg 짜리를 빈 채로 밀고 다닌다.
       그게 이 탭의 진짜 고통이다.

       \u26a0\ufe0f 효과를 약속하지 않는다. '해보는 방법' 이다.
       \u26a0\ufe0f 각도\u00b7벨트 조절법은 제품마다 달라 설명서로 보낸다.
       ---------------------------------------------------------- */

    var WHY = [
        { id: "walk", icon: "\uD83D\uDC63", label: "걷겠다고 내려달래요",
          note: "돌 무렵부터 시작돼요. <b>유모차가 싫은 게 아니라 걷고 싶은 것</b>이라, " +
                "태우려고 애쓰기보다 <b>걷는 시간을 먼저 주는 쪽</b>이 빨라요.",
          ways: [
            { t: "가는 길은 걷고, 오는 길은 태우기",
              d: "나갈 때 실컷 걷게 하고 <b>돌아올 때</b> 태우세요. " +
                 "다리가 지쳐 있으면 순순히 앉아요. 대신 <b>갈 때는 시간이 두 배</b>로 걸리니 그걸 감안해서 나가세요." },
            { t: "유모차를 '쉬는 자리' 로 만들기",
              d: "걷다가 힘들어할 때 <b>먼저 태우지 말고</b> ‘쉴래?’ 하고 물어보세요. " +
                 "자기가 선택해서 앉으면 저항이 확 줄어들어요." },
            { t: "유모차에 짐을 싣게 하기",
              d: "본인 물병이나 인형을 <b>유모차에 태우게</b> 하세요. " +
                 "‘네가 미는 거야’ 하고 손잡이를 잡게 하면 유모차가 자기 편이 돼요." },
            { t: "안전벨트는 그래도 채우기",
              d: "\u26a0\ufe0f 앉기 싫어한다고 벨트를 안 채우면 안 돼요. " +
                 "접수된 유모차 사고의 <b>3분의 2가 아이가 떨어진 사고</b>예요(한국소비자원). " +
                 "앉는 건 아이 뜻을 들어줘도 <b>벨트는 꼭 채워요.</b>" }
          ] },

        { id: "view", icon: "\uD83D\uDC40", label: "타면 바로 몸을 젖혀요",
          note: "<b>보이는 게 없어서</b>일 수 있어요. 앞을 보는 자리인지, " +
                "차양이 시야를 다 가리고 있진 않은지 보세요.",
          ways: [
            { t: "차양을 반만 내리기",
              d: "햇빛 막으려고 끝까지 내리면 <b>아기 눈앞이 캄캄해요.</b> " +
                 "반만 내리고, 눈부시면 각도를 트세요." },
            { t: "등받이를 세워보기",
              d: "누운 자세로는 하늘밖에 안 보여요. 목을 가누는 시기라면 " +
                 "<b>등받이를 조금 세워서</b> 앞이 보이게 해주세요. " +
                 "각도 범위는 <b>설명서</b>를 보세요." },
            { t: "마주 보는 자리로 바꾸기",
              d: "양대면이 되는 제품이면 <b>미는 사람이 보이는 쪽</b>으로 돌려보세요. " +
                 "낯가림이 심한 시기엔 이것만으로 조용해지기도 해요." },
            { t: "손에 쥘 걸 하나",
              d: "<b>유모차에서만 주는 물건</b>을 하나 정해두세요. " +
                 "매번 같은 걸 주면 ‘이거 타면 저게 나온다’ 가 돼요." }
          ] },

        { id: "hold", icon: "\uD83E\uDD31", label: "안아달라고만 해요",
          note: "지쳤거나 불안할 때 그래요. <b>유모차 문제가 아닐 수</b> 있어요.",
          ways: [
            { t: "먼저 안아주고 나서 태우기",
              d: "<b>5분만 안아주세요.</b> 채워지고 나면 순순히 앉기도 해요. " +
                 "태우려고 실랑이하는 시간이 더 길어요." },
            { t: "출발 시각을 옮기기",
              d: "<b>배고프거나 졸린 때</b>는 뭘 해도 안 돼요. " +
                 "먹이고 나서, 또는 낮잠 자고 일어난 뒤에 나가보세요." },
            { t: "아기띠를 같이 챙기기",
              d: "<b>둘 다 갖고 나가는 게</b> 마음이 편해요. " +
                 "유모차엔 짐을 싣고 아기는 안고 가다가, 잠들면 유모차에 눕히세요." },
            { t: "그날은 접기",
              d: "<b>매번 되는 방법은 없어요.</b> 오늘 안 되면 오늘은 안 되는 날이에요. " +
                 "실랑이하다 둘 다 지치는 것보다 나아요." }
          ] },

        { id: "belt", icon: "\uD83D\uDD13", label: "벨트를 풀고 일어서요",
          note: "<b>제일 위험한 상황</b>이에요. 유모차는 카시트와 달리 " +
                "<b>앞으로 고꾸라지면 바로 바닥</b>이에요.",
          ways: [
            { t: "가랑이 끈부터 확인하기",
              d: "어깨끈만 채우고 <b>다리 사이 끈을 빼먹으면</b> 그대로 미끄러져 내려와요. " +
                 "5점식이면 <b>다섯 군데가 다</b> 채워졌는지 보세요." },
            { t: "헐거운지 보기",
              d: "가슴에서 <b>손가락에 집히면 헐거운 거예요.</b> " +
                 "겉옷을 벗기고 채운 뒤 다시 조여보세요." },
            { t: "일어서면 멈추기",
              d: "일어설 때마다 <b>유모차를 세우고</b> 다시 앉힌 뒤 출발하세요. " +
                 "몇 번 반복하면 ‘일어서면 안 간다’ 가 돼요. 며칠 걸려요." },
            { t: "잠금 장치는 사지 마세요",
              d: "\uD83D\uDED1 버클을 못 풀게 막는 부품이 팔려요. <b>권하지 않아요.</b> " +
                 "넘어졌을 때 빨리 꺼내야 하는데 그게 막고, " +
                 "제조사가 시험하지 않은 부품이라 <b>안전을 장담할 수 없어요.</b>" }
          ] }
    ];

    function whyOf(id) {
        for (var i = 0; i < WHY.length; i++) if (WHY[i].id === id) return WHY[i];
        return null;
    }

    window.pickStrollerWhy = function (id) {
        var o = own();
        o.why = (o.why === id) ? "" : id;
        o.wstep = 0;
        save(o); paint();
    };
    window.markStrollerWay = function (ok) {
        var o = own();
        var w = whyOf(o.why);
        if (!w) return;
        o.wlog = o.wlog || {};
        o.wlog[o.why + ":" + (o.wstep || 0)] = { at: today(), ok: !!ok };
        if (!ok && (o.wstep || 0) < w.ways.length - 1) o.wstep = (o.wstep || 0) + 1;
        o.wlast = today();
        save(o); paint();
    };
    window.resetStrollerWhy = function () {
        var o = own();
        o.why = ""; o.wstep = 0; o.wlog = {}; o.wlast = "";
        save(o); paint();
    };

    function refuseHTML() {
        var o = own();
        var w = whyOf(o.why);
        var plus = isPlus();
        var m = monthsOld();

        var out = '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">유모차를 안 타려고 해요</div>';

        out += '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; ' +
            'padding:15px 16px; margin:-16px 0 14px; font-size:12.5px; font-weight:600; ' +
            'color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
            '<b style="color:' + RED + ';">\u26A0\uFE0F 앉기 싫어해도 벨트는 꼭 채우세요.</b> ' +
            /* '앉는 건 협상해도 벨트는 협상 대상이 아니에요' 는 번역한 말 같았고, 첫 줄과 같은 말이었다 (빌드 270) */
            '유모차는 카시트와 달리 <b>앞으로 고꾸라지면 바로 바닥</b>이에요.</div>';

        if (!w) {
            out += '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.75; margin-bottom:14px; word-break:keep-all;">' +
                (m !== null && m >= 11
                    ? '<b>돌 무렵부터는 ‘내가 걸을래’ 가 시작돼요.</b> 유모차가 싫은 게 아니에요.<br>'
                    : '') +
                '어떤 모습인지에 따라 해볼 게 달라요. 골라주시면 <b>하나씩</b> 드릴게요.</div>' +
                '<div style="display:grid; grid-template-columns:1fr 1fr; gap:9px;">' +
                WHY.map(function (x) {
                    return '<div onclick="window.pickStrollerWhy(\'' + x.id + '\')" ' +
                        'style="padding:15px 10px; border-radius:14px; cursor:pointer; text-align:center; ' +
                        'background: #FBF8F3; color:#7A6F68; border:1px solid #EDE6DE; ' +
                        'font-size:12.5px; font-weight:800; line-height:1.45; word-break:keep-all;">' +
                        '<div style="font-size:20px; margin-bottom:6px;">' + x.icon + '</div>' +
                        esc(x.label) + '</div>';
                }).join("") + '</div>';
            return out + '</div>';
        }

        var list = w.ways;
        var step = Math.min(o.wstep || 0, list.length - 1);
        var cur = list[step];
        var done = (o.wlast === today());
        var log = o.wlog || {};
        var win = null;
        for (var i = 0; i < list.length; i++) {
            if (log[w.id + ":" + i] && log[w.id + ":" + i].ok) win = list[i];
        }

        out += '<div style="display:flex; justify-content:space-between; align-items:center; ' +
            'gap:10px; margin-bottom:10px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:' + DARK + ';">' +
                w.icon + ' ' + esc(w.label) + '</div>' +
            '<div onclick="window.resetStrollerWhy()" style="flex-shrink:0; font-size:12px; ' +
                'font-weight:800; color:' + BLUE + '; cursor:pointer;">다시 고르기</div>' +
        '</div>' +
        '<div style="background:#F0EEFB; border:1px solid #DDD9F5; border-radius:13px; ' +
            'padding:14px 15px; margin-bottom:14px; font-size:12.5px; font-weight:600; ' +
            'color:#6A61CE; line-height:1.75; word-break:keep-all;">' + w.note + '</div>';

        if (win) {
            out += '<div style="background:#EAF7F1; border:1px solid #A7DFC8; border-radius:14px; ' +
                'padding:16px;">' +
                '<div style="font-size:14px; font-weight:900; color:#1F6F52;">' +
                    '\u2705 통한 방법 \u00b7 ' + esc(win.t) + '</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.75; word-break:keep-all;">' +
                    '며칠은 같은 방법으로 이어가세요. 한 번 됐다고 바로 자리잡진 않아요.</div>' +
            '</div>';
        } else if (plus) {
            out += '<div style="font-size:11.5px; font-weight:900; color:' + BLUE + '; ' +
                'letter-spacing:0.4px; margin-bottom:7px;">오늘 해볼 것 하나</div>' +
                '<div style="background: #FFFFFF; border:1.5px solid #DDD9F5; border-radius:16px; ' +
                    'padding:17px; box-shadow:0 3px 14px rgba(127, 119, 221,0.06);">' +
                    '<div style="display:flex; align-items:center; gap:8px;">' +
                        '<span style="flex-shrink:0; width:21px; height:21px; border-radius:7px; ' +
                            'background:' + DARK + '; color:#FFFFFF; font-size:11px; font-weight:900; ' +
                            'display:inline-flex; align-items:center; justify-content:center;">' +
                            (step + 1) + '</span>' +
                        '<span style="font-size:15px; font-weight:900; color:#4A413C;">' +
                            esc(cur.t) + '</span>' +
                    '</div>' +
                    '<div style="margin-top:9px; font-size:13px; font-weight:600; color:#7A6F68; ' +
                        'line-height:1.8; word-break:keep-all;">' + cur.d + '</div>' +
                    (done
                        ? '<div style="margin-top:14px; text-align:center; padding:13px; ' +
                          'background: #FBF8F3; color:' + GRAY + '; border-radius:12px; ' +
                          'font-size:12.5px; font-weight:800;">오늘 몫은 하셨어요. 내일 또 뵐게요</div>'
                        : '<div style="display:flex; gap:8px; margin-top:15px;">' +
                          '<div onclick="window.markStrollerWay(true)" style="flex:1; text-align:center; ' +
                              'padding:13px; background:' + DARK + '; color:#FFFFFF; border-radius:12px; ' +
                              'font-size:13.5px; font-weight:800; cursor:pointer;">탔어요</div>' +
                          '<div onclick="window.markStrollerWay(false)" style="flex:1; text-align:center; ' +
                              'padding:13px; background: #FFFFFF; color:#7A6F68; border:1px solid #DCD3C8; ' +
                              'border-radius:12px; font-size:13.5px; font-weight:800; cursor:pointer;">' +
                              '그대로예요</div></div>') +
                '</div>';

            var tried = [];
            for (var k = 0; k < list.length; k++) if (log[w.id + ":" + k]) tried.push(list[k].t);
            if (tried.length > 1) {
                out += '<div style="margin-top:13px; font-size:11.5px; font-weight:700; color:' + GRAY + '; ' +
                    'line-height:1.7; word-break:keep-all;">해보신 것 \u00b7 ' + esc(tried.join(" \u00b7 ")) + '</div>';
            }
        } else {
            out += '<div style="background: #FFFFFF; border:1.5px solid #DDD9F5; border-radius:16px; ' +
                'padding:17px;">' +
                '<div style="font-size:15px; font-weight:900; color:#4A413C;">1. ' + esc(list[0].t) + '</div>' +
                '<div style="margin-top:9px; font-size:13px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.8; word-break:keep-all;">' + list[0].d + '</div>' +
            '</div>' +
            '<div style="margin-top:13px; background:#FFF9E6; border:1px solid #F5E1A4; ' +
                'border-radius:14px; padding:16px;">' +
                '<div style="font-size:13px; font-weight:900; color:' + GOLD + ';">' +
                    '나머지 ' + (list.length - 1) + '가지는 PLUS에서 하루에 하나씩</div>' +
                '<div style="margin-top:5px; font-size:12px; font-weight:600; color:' + GOLD + '; ' +
                    'line-height:1.75; word-break:keep-all;">' +
                    '뭐가 통했고 뭐가 아니었는지 적어두면 <b>안 된 건 다시 안 권해요.</b></div>' +
            '</div>';
        }

        return out + '</div>';
    }

    /* ---------- 자리 ---------- */

    function paint() {
        var host = document.getElementById(HOST);
        if (!host) return;
        /* ⚠️ 카드를 통째로 다시 그리면 높이가 잠깐 0이 되면서 화면이 위로 튄다.
              '오늘 봤어요' 를 누를 때마다 스크롤이 날아가서 다시 내려와야 했다. */
        var _y = window.scrollY || window.pageYOffset || 0;
        host.innerHTML = (isPlus() ? ownHTML() : teaseHTML()) +
                         (isPlus() && myTitle(own()) ? careHTML(own()) : "") +
                         refuseHTML() + rainHTML() + sleepHTML();
        try { if (typeof window.refreshPlusMark === "function") window.refreshPlusMark(); } catch (e) {}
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
    window.refreshStrollerOwn = paint;

    function mount() {
        /* index.html 이 '쓰면서 챙길 것' 안에 자리(#stroller-own)를 박아 둔다 — 거기 바로 그린다 */
        var ex = document.getElementById(HOST);
        if (ex) { if (!ex.firstChild) paint(); return; }
        var anchor = document.getElementById("stroller-guide") ||
                     document.querySelector(".filter-section");
        if (!anchor || !anchor.parentNode) return;
        var box = document.createElement("div");
        box.id = HOST;
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
        paint();
    }

    function boot() {
        /* \u26a0\ufe0f 늦게 붙으면 '쓰면서 챙길 것' 칸이 한동안 비어 보인다.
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

    window.strollerOwnDebug = function () {
        var o = own(), s = byName(o.name);
        var kg = myWeight(o);
        console.log("PLUS:", isPlus(), "\u00b7 개월수:", monthsOld());
        console.log("등록한 유모차:", myTitle(o) || "없음", kg ? "(" + kg + "kg)" : "");
        if (s) console.log("종류:", s.type, "\u00b7 접으면", (s.foldedDims || []).join("\u00d7") + "cm");
        var rk = weightRank(kg);
        if (rk) console.log("무게 순위: 무거운 쪽에서", rk.rank, "/", rk.total);
        var l = lightestSame(o);
        if (l) console.log("같은 종류 최경량:", l.name, weightOf(l) + "kg");
        var trips = Number(o.trips) || 2;
        console.log("하루 외출", trips, "번 \u2192 접고 펴기", trips * 2, "번 =",
                    Math.round(kg * trips * 2 * 10) / 10 + "kg");
        console.log("엘베 없이", (o.floor || 0) + "층");
        console.log("--- 관리 ---");
        CARE.forEach(function (x) {
            var d = daysSince((o.care || {})[x.id]);
            console.log("   " + x.label + " " + x.days + "일 \u00b7 " +
                        (d === null ? "기록 없음" : d + "일 지남" + (d >= x.days ? " \u26A0\uFE0F" : "")));
        });
        console.log("붙었나:", !!document.getElementById(HOST));
    };
})();
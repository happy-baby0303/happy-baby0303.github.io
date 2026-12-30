/* ============================================================
   배냇함 — 유모차 최대 사용 체중 (strollerlimit.js)

   49종을 다 뒤져봤다. weight(유모차 자체 무게)는 전부 있는데
   최대 사용 체중(아기 몸무게 한도)은 한 종도 없다.

   이게 왜 중요한가.

       유모차마다 한도가 다르다. 보통 15~22kg.
       한도를 넘으면 프레임이 휘고 브레이크가 제 힘을 못 낸다.
       그런데 겉으로는 아무 표시가 안 난다. 그냥 계속 쓴다.

       우량아는 생각보다 일찍 닿는다.
       두 돌에 15kg 넘는 아이가 드물지 않다.

   ⚠️ 49종 스펙을 우리가 지어내지 않는다.
      제조사가 정한 숫자고, 틀리면 그게 더 위험하다.
      carseatown.js 가 쓴 방식을 그대로 쓴다 —
      설명서에서 숫자 하나만 옮겨 적게 한다.

   ⚠️ 그런데 이 앱은 아기 몸무게를 안다.
      다른 앱은 한도를 알려줘도 "그래서 우리 앤 괜찮나" 를 못 답한다.
      배냇함은 답할 수 있다. 그게 이 카드가 있는 이유다.

   index.html 에서 strollerown.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY  = "tosil_stroller_limit";
    var ID   = "stroller-limit";
    var GRAY = "#A3958A", DARK = "#4A413C", GREEN = "#1F9D6B", GOLD = "#8A6D00", RED = "#C62828";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function nm(j) {
        try { if (typeof window.babyNm === "function") return window.babyNm(j); } catch (e) {}
        var n = localStorage.getItem("tosil_babyName") || "우리 아기";
        var c = n.charCodeAt(n.length - 1);
        var jong = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28 !== 0);
        return n + (jong ? "이" : "") + (j || "");
    }

    /* ---------- 아기 몸무게 ----------
       본 앱이 성장 기록에 적어둔 값을 그대로 읽는다. 여기서 또 물어보지 않는다.
       335: 날짜가 있는 성장 기록이 먼저 — 곡선을 따라가려면 언제 잰 몸무게인지 알아야 한다 */

    function babyW() {
        try {
            var g = JSON.parse(localStorage.getItem("tosil_growth_records")) || [], best = null;
            (Array.isArray(g) ? g : []).forEach(function (r) {
                var w = parseFloat(r && (r.weight || r.kg));
                if (isFinite(w) && w > 0 && w < 40 && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) && (!best || r.date > best.date))
                    best = { kg: w, date: r.date };
            });
            if (best) return best;
        } catch (e) {}
        var v = parseFloat(localStorage.getItem("tosil_latest_weight"));
        return (isFinite(v) && v > 0 && v < 40) ? { kg: v, date: "" } : null;
    }

    function limit() {
        var v = parseFloat(localStorage.getItem(KEY));
        return (isFinite(v) && v > 0 && v < 60) ? v : null;
    }

    /* ⚠️ 브라우저 기본 창(prompt)이었다 — 아이폰에서는 맨 위에 사이트 주소가 찍힌 회색 창이 떴다.
          아래에서 올라오는 숫자 창으로 (shared/curatorui.js). 17.5 같은 소수도 받는다. 비우고 저장하면 지운다. */
    window.setStrollerLimit = function () {
        var cur = limit();
        var fn = firstName();
        window.askNumber({
            title: (fn ? fn + " " : "") + "최대 사용 체중을 알려 주세요",
            sub: "설명서나 유모차 프레임에 적혀 있어요. 보통 15~22kg 사이예요.",
            value: cur === null ? "" : cur, unit: "kg", min: 1, max: 60, decimal: true,
            onDone: function (v) {
                try {
                    if (v === null) localStorage.removeItem(KEY);
                    else localStorage.setItem(KEY, String(v));
                } catch (e) {}
                paint();
            }
        });
    };


    /* ---------- 우리 유모차의 한도 ----------
       335: data.js fact.seat 에 제조사가 밝힌 최대 체중이 38종 중 33종에 있다 ('22kg(약 4세)까지' · '15kg(36개월)까지 (유럽 기준 22kg)').
            그런데 '설명서에 적힌 숫자 하나만 옮겨 적어주세요' 라고만 했다.
            첫 번째 유모차는 적어 주신 숫자가 먼저, 없으면 제조사 안내. 두 번째 유모차도 같이 본다.
            숫자가 둘이면 앞의 것(국내 표기)을 쓴다 */
    function ownObj() { try { return JSON.parse(localStorage.getItem("tosil_stroller_own")) || {}; } catch (e) { return {}; } }
    function sByName(n) {
        if (!n) return null;
        var a = [];
        try { a = (typeof strollerData !== "undefined" && strollerData) || window.strollerData || []; } catch (e) { a = window.strollerData || []; }
        for (var i = 0; i < a.length; i++) if (a[i].name === n) return a[i];
        return null;
    }
    function dataLimit(s) {
        var m = String((s && s.fact && s.fact.seat) || "").match(/(\d+(?:\.\d+)?)\s*kg/);
        return m ? Number(m[1]) : null;
    }
    function rows() {
        var o = ownObj(), typed = limit(), out = [], n1 = o.name || o.custom || "";
        if (n1 || typed !== null) out.push({ name: n1, kg: typed !== null ? typed : dataLimit(sByName(o.name)), typed: typed !== null });
        if (o.name2 && o.name2 !== o.name && sByName(o.name2)) out.push({ name: o.name2, kg: dataLimit(sByName(o.name2)), typed: false });
        return out.filter(function (r) { return r.kg !== null && r.kg > 0 && r.kg < 60; });
    }
    function firstName() { var o = ownObj(); return o.name || o.custom || ""; }

    /* ---------- 언제 닿나 ----------
       335: '언제쯤 한도에 닿는지 알려드릴게요' 라고 해 놓고 지금 몸무게와 한도만 견줬다.
            WHO 몸무게 곡선(growthref.js — 성장 화면과 같은 표)에서 지금 백분위를 그대로 따라가면 언제 한도에 닿는지.
            표가 다섯 살(60개월)까지라 그 뒤는 '다섯 살까지 안 닿아요' 로만 */
    function dayKey(k) { var p = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(k || "")); return p ? new Date(+p[1], +p[2] - 1, +p[3]) : null; }
    function dDiff(x, y) { return Math.round((y - x) / 86400000); }
    function sexOf() { var s = ""; try { s = localStorage.getItem("tosil_growth_gender") || ""; } catch (e) {} return (s === "boy" || s === "girl") ? s : ""; }
    function reach(lim, w) {
        var G = window.GrowthRef, sex = sexOf();
        if (!G || !w || !w.date || !sex) return null;
        var start = dayKey(window.BabyAge ? window.BabyAge.key() : localStorage.getItem("tosil_startDate"));
        var at = dayKey(w.date), now = new Date(); now.setHours(0, 0, 0, 0);
        if (!start || !at) return null;
        var dAt = dDiff(start, at), dNow = dDiff(start, now);
        if (dAt < 0 || dAt > G.MAX_DAYS || dNow > G.MAX_DAYS) return null;
        var z = G.z("w", sex, dAt, w.kg);
        if (z === null || !isFinite(z)) return null;
        for (var d = Math.max(dNow, dAt); d <= G.MAX_DAYS; d++) {          // 337: 하루씩 (일주일씩이면 한 달 늦게 셀 수 있었다)
            var x = G.at("w", sex, d, z);
            if (x !== null && x >= lim) return { days: Math.max(0, d - dNow) };
        }
        return { beyond: true };
    }
    /* '다섯 살까지 22kg에 안 닿아요' · '약 1년 9개월 뒤(2028년 9월쯤) 15kg에 닿아요' */
    function whenText(r, lim) {
        if (!r) return "";
        if (r.beyond) return "다섯 살까지 " + lim + "kg에 안 닿아요";
        var m = Math.round(r.days / 30.4375);
        if (m < 1) return "한 달 안에 " + lim + "kg에 닿아요";
        var d = new Date(); d.setDate(d.getDate() + r.days);
        var span = m >= 12 ? Math.floor(m / 12) + "년" + (m % 12 ? " " + (m % 12) + "개월" : "") : m + "개월";
        return "약 " + span + " 뒤(" + d.getFullYear() + "년 " + (d.getMonth() + 1) + "월쯤) " + lim + "kg에 닿아요";
    }
    function mdK(k) {
        var p = String(k || "").split("-");
        if (p.length !== 3) return "";
        return (Number(p[0]) !== new Date().getFullYear() ? Number(p[0]) + "년 " : "") + Number(p[1]) + "월 " + Number(p[2]) + "일";
    }
    function r1(x) { return Math.round(x * 10) / 10; }
    // 받침에 맞는 조사 — 제품 이름이 숫자 · 영문으로 끝나도
    function pp(w, pair) {
        var s = String(w || "").trim(), c = s.charCodeAt(s.length - 1), jong;
        if (c >= 0xAC00 && c <= 0xD7A3) jong = (c - 0xAC00) % 28 !== 0;
        else if (/[0-9]$/.test(s)) jong = /[013678]$/.test(s);
        else if (/[a-z]$/i.test(s)) jong = /[lmnr]$/i.test(s);
        else jong = false;
        var p = pair.split("/");
        return jong ? p[0] : p[1];
    }

    /* ---------- 화면 ---------- */

    function html() {
        var list = rows(), w = babyW();

        if (!list.length) {
            var fn = firstName();
            return '<div id="' + ID + '" class="matrix-panel" onclick="window.setStrollerLimit()" ' +
                'style="display:flex; align-items:center; gap:12px; background:#FFFFFF; ' +
                'border:1px solid #EDE6DE; border-radius:16px; padding:15px 16px; ' +
                'margin-bottom:14px; cursor:pointer;">' +
                '<div style="font-size:20px; flex-shrink:0;">⚖️</div>' +
                '<div style="flex:1; min-width:0;">' +
                    '<div class="matrix-header" style="font-size:14px; font-weight:900; color:' + DARK + ';">' +
                        '최대 몇 kg까지 쓸 수 있나요</div>' +
                    '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; ' +
                        'margin-top:3px; word-break:keep-all; line-height:1.6;">' +
                        (fn ? esc(fn) + '의 최대 사용 체중은 배냇함 자료에 없어요. ' : '') +
                        '설명서에 적힌 숫자 하나만 옮겨 적어주시면, ' +
                        esc(nm("가")) + ' 언제쯤 한도에 닿는지 알려드릴게요</div>' +
                '</div>' +
                '<div style="color:#7F77DD; flex-shrink:0; display:flex;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-left:4px; flex-shrink:0;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></div>' +
            '</div>';
        }

        /* 머리말은 먼저 닿는 쪽(한도가 낮은 쪽) */
        var low = list.slice().sort(function (x, y) { return x.kg - y.kg; })[0];
        var tone = GREEN, bg = "#EAF7F1", bd = "#A7DFC8", head, body, warn = "";

        if (!w) {
            tone = GRAY; bg = "#FBF8F3"; bd = "#EDE6DE";
            head = "최대 " + low.kg + "kg까지";
            body = "성장 기록에 몸무게를 적어 두시면 " + esc(nm("가")) + " 얼마나 남았는지, 언제쯤 닿는지 같이 보여 드릴게요.";
        } else {
            var left = r1(low.kg - w.kg);
            /* ⚠️ 머리말에 '최대' 를 안 쓴다 (곧 닿을 때 · 넘었을 때).
                  strollertabs.js 가 "최대" 가 든 카드를 접기 상자에 넣는데, 그때는 접히면 안 된다 */
            if (left <= 0) { tone = RED; bg = "#FFF2F2"; bd = "#FCA5A5"; head = "한도를 넘었어요"; }
            else if (left <= 2) { tone = GOLD; bg = "#FFF9E6"; bd = "#FDE68A"; head = "곧 한도예요 · " + left + "kg 남았어요"; }
            else head = "최대 " + low.kg + "kg까지 · " + left + "kg 남았어요";

            body = "<b>" + esc(nm("는")) + " " + (w.date ? mdK(w.date) + "에 " : "지금 ") + w.kg + "kg</b>" + (w.date ? "이었어요." : "이에요.");
            var noSex = !sexOf() && !!w.date;
            var same = list.every(function (r) { return r.kg === list[0].kg; });
            if (list.length === 1 || same) {
                /* 한 대이거나 두 대 한도가 같으면 한 문장 */
                var r0 = list[0], names = list.map(function (r) { return r.name; }).filter(Boolean);
                var who = names.length > 1 ? "<b>" + esc(names.join(" · ")) + "</b> 둘 다 " : (names.length ? "<b>" + esc(names[0]) + "</b>" + pp(names[0], "은/는") + " " : "이 유모차는 ");
                if (w.kg >= r0.kg) body += " " + who + "<b>" + r0.kg + "kg</b>까지예요.";
                else {
                    if (names.length > 1) body += " " + who + r0.kg + "kg까지예요.";
                    var t0 = whenText(reach(r0.kg, w), r0.kg);
                    if (t0) body += " 지금 몸무게 곡선대로면 <b>" + t0 + "</b>.";
                }
            } else {
                /* 두 대 한도가 다르면 한 줄씩 — '지금 몸무게 곡선대로면' 은 한 번만 */
                var any = false;
                var rowsTxt = list.map(function (r) {
                    var t;
                    if (w.kg >= r.kg) t = "<b>넘었어요</b>";
                    else {
                        var rc = reach(r.kg, w);
                        if (rc) { any = true; t = rc.beyond ? "다섯 살까지 안 닿아요" : whenText(rc, r.kg).replace(" " + r.kg + "kg에", ""); }
                        else t = r1(r.kg - w.kg) + "kg 남았어요";
                    }
                    return '<br>\u00b7 <b>' + esc(r.name) + '</b>(' + r.kg + 'kg까지) — ' + t;
                }).join("");
                body += (any ? " 지금 몸무게 곡선대로면" : "") + rowsTxt;
            }
            if (left <= 0)
                /* 335: '한도를 넘으면 프레임이 휘거나 브레이크가 제 힘을 못 내요 · 겉으로는 표가 안 나서' 는 근거가 없었다 */
                warn = "제조사가 정한 무게를 넘으면, 브레이크와 프레임이 그 무게를 견디는지 확인된 게 아니에요. 설명서를 한 번 더 확인해 주세요.";
            else if (left <= 2)
                /* 335: '급하게 고르면 비싸게 사요' 는 근거가 없었다 */
                warn = "다음 유모차를 미리 봐 두세요.";
            if (noSex) body += '<br><span style="color:' + GRAY + ';">성장 기록에서 성별을 정해 두시면 언제쯤 닿는지도 계산해 드려요.</span>';
        }

        var typed = list.some(function (r) { return r.typed; });
        var foot = typed && list.length === 1 ? "적어 주신 숫자예요." : "한도는 제조사 안내예요. 설명서 숫자가 다르면 고쳐 주세요.";

        /* ⚠️ .matrix-panel / .matrix-header 를 써야 한다.
              strollertabs.js 의 접기와 PLUS 배지가 그 두 클래스로 카드를 찾는다. */
        return '<div id="' + ID + '" class="matrix-panel" style="background:' + bg + '; ' +
            'border:1px solid ' + bd + '; border-radius:16px; padding:16px; margin-bottom:14px;">' +
            '<div class="matrix-header" style="font-size:14px; font-weight:900; color:' + tone + '; ' +
                'margin-bottom:6px;">' + esc(head) + '</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' + body +
                (warn ? '<br>' + warn : '') + '</div>' +
            '<div style="margin-top:10px; font-size:11.5px; font-weight:700; color:' + GRAY + '; line-height:1.6; word-break:keep-all;">' + foot +
                ' <span onclick="window.setStrollerLimit()" style="font-weight:800; color:#7F77DD; cursor:pointer; white-space:nowrap;">숫자 고치기</span></div>' +
        '</div>';
    }

    function paint() {
        var old = document.getElementById(ID);
        var box = document.createElement("div");
        box.innerHTML = html();
        if (old) { old.parentNode.replaceChild(box.firstChild, old); return; }

        var host = document.getElementById("view-stroller-use");
        if (!host) return;
        host.insertBefore(box.firstChild, host.firstChild);
    }

    window.refreshStrollerLimit = paint;

    function boot() {
        paint();                    // 타이머 없이 — index.html 에 박아 둔 자리에 바로 (예전 0.7초 뒤에 따로 붙어서 순서가 붙는 때에 따라 바뀌었다)
        setTimeout(paint, 1900);
        var f = window.switchStrollerTab;
        if (typeof f === "function" && !f.__limit) {
            var w = function () { var o = f.apply(this, arguments); setTimeout(paint, 80); return o; };
            w.__limit = true;
            window.switchStrollerTab = w;
        }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.strollerLimitDebug = function () {
        console.log("적어둔 한도:", limit() === null ? "없음" : limit() + "kg");
        var w = babyW();
        console.log("아기 몸무게:", w ? w.kg + "kg " + (w.date || "(날짜 없음)") : "기록 없음");
        rows().forEach(function (r) { console.log("  " + (r.name || "?") + " " + r.kg + "kg" + (r.typed ? " (적은 숫자)" : " (제조사)") + " → " + JSON.stringify(reach(r.kg, w))); });
        console.log("붙었나:", !!document.getElementById(ID));
    };
})();
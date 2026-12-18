/* ============================================================
   배냇함 PLUS — 우리 차에 들어가나 (strollertrunk.js)

   부모가 다시 묻는 순간은 산 뒤에 온다.

       차를 바꿨을 때        "지금 유모차가 새 차에 들어가나"
       렌터카 · 카셰어링     "빌린 차에 실리나"
       친정 차로 갈 때       "장인어른 차에 될까"

   278: 예전엔 차종 목록(carDB)으로 '미리 재 보기' 를 했다.
        그 트렁크 깊이 · 입구 높이는 제조사가 공개하지 않는 값이라 손으로 넣은 추정값이었고,
        고르기 탭과 서로 다르게 계산해서 360개 조합 중 154개가 엇갈렸다 (캐스퍼 + 요요5 — 고르기 '들어가요' · 여기 '어려워요').
        → 부모가 줄자로 잰 깊이 · 폭 · 입구 높이로만 계산한다. 계산은 data.js trunkFit 하나 — 고르기 탭과 같은 함수다.

   ⚠️ "들어갑니다" 라고 단정하지 않는다.
      잰 값이 맞아도 바퀴 자리 · 트렁크 문 모양에 따라 다르다. '들어갈 것 같아요 / 빠듯해요 / 어려워요' 까지만 말한다.

   ⚠️ 시트를 떼고 프레임만 접는 제품은 그걸 같이 말한다 (foldedNote — 그 크기는 프레임만 잰 값이다).

   index.html 에서 strollermatch.js 다음에 로드하세요. (data.js 의 myTrunk · trunkFit 을 쓴다)
   ============================================================ */
(function () {
    'use strict';

    var ID   = "stroller-trunk";
    var GRAY = "#A3958A", DARK = "#4A413C", GREEN = "#1F9D6B", GOLD = "#8A6D00", RED = "#C62828";
    var GA   = { d: "깊이가", w: "폭이", h: "입구 높이가" };

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    // 받침에 맞는 조사만 돌려준다 — 제품 이름이 숫자·영문으로 끝나도 (Z2 → 를 · 폭스5 → 를 · 3 → 을)
    function pp(w, pair) {
        var s = String(w || "").trim(), c = s.charCodeAt(s.length - 1), jong;
        if (c >= 0xAC00 && c <= 0xD7A3) jong = (c - 0xAC00) % 28 !== 0;
        else if (/[0-9]$/.test(s)) jong = /[013678]$/.test(s);      // 영·일·삼·육·칠·팔
        else if (/[a-z]$/i.test(s)) jong = /[lmnr]$/i.test(s);       // 엘·엠·엔·알
        else jong = false;
        var p = pair.split("/");
        return jong ? p[0] : p[1];
    }

    function isPlus() {
        try { if (typeof window.isPremiumUser === "function") return !!window.isPremiumUser(); } catch (e) {}
        if (!localStorage.getItem("firebase_uid")) return false;
        return localStorage.getItem("tosil_is_founder") === "true"
            || localStorage.getItem("tosil_plan_cache") === "premium"
            || localStorage.getItem("tosil_is_master") === "true";
    }

    function strollers() {
        try { if (typeof strollerData !== "undefined" && strollerData) return strollerData; } catch (e) {}
        return window.strollerData || [];
    }

    /* 우리 유모차 — 두 대까지 (strollerown 의 name · name2). 접은 크기를 아는 것만 */
    function owned() {
        var o = {};
        try { o = JSON.parse(localStorage.getItem("tosil_stroller_own")) || {}; } catch (e) {}
        return [o.name, o.name2].filter(function (n, i, a) { return n && a.indexOf(n) === i; })
            .map(function (n) { return strollers().filter(function (s) { return s.name === n; })[0]; })
            .filter(function (s) { return s && Array.isArray(s.foldedDims) && s.foldedDims.length === 3; });
    }

    function part() { return (typeof window.myTrunkPart === "function") ? window.myTrunkPart() : { d: null, w: null, h: null }; }
    function mine() { return (typeof window.myTrunk === "function") ? window.myTrunk() : null; }

    /* 줄자로 재는 곳 — 세 번 차례로 묻는다 (아래에서 올라오는 숫자 창, shared/curatorui.js) */
    var STEPS = [
        { k: "d", title: "트렁크 깊이를 재 주세요",
          sub: "트렁크 바닥에서, 뒷좌석 등받이부터 트렁크 입구 안쪽 끝까지 재 주세요." },
        { k: "w", title: "트렁크 폭을 재 주세요",
          sub: "왼쪽 오른쪽 사이에서 가장 좁은 곳을 재 주세요. 바퀴 자리가 튀어나와 있으면 그 사이예요." },
        { k: "h", title: "트렁크 입구 높이를 재 주세요",
          sub: "트렁크 바닥부터 입구 위쪽 끝까지, 가장 낮은 곳을 재 주세요. 선반 덮개를 쓰면 덮개까지 재 주세요." }
    ];
    window.setTrunkSize = function () {
        if (typeof window.askNumber !== "function") return;
        var cur = part(), i = 0;
        (function next() {
            if (i >= STEPS.length) { refreshAll(); return; }
            var s = STEPS[i];
            window.askNumber({
                title: s.title + " (" + (i + 1) + "/3)", sub: s.sub,
                value: cur[s.k] === null ? "" : cur[s.k], unit: "cm", min: 20, max: 250, decimal: true,
                yes: i < STEPS.length - 1 ? "다음" : "다 됐어요",
                onDone: function (v) {
                    try {
                        if (v === null) localStorage.removeItem(window.TRUNK_KEYS[s.k]);
                        else localStorage.setItem(window.TRUNK_KEYS[s.k], String(v));
                    } catch (e) {}
                    i++;
                    setTimeout(next, 260);      // 앞 창이 닫히고 나서
                }
            });
        })();
    };
    /* 예전 '깊이만 재기' 단추가 남아 있을 수 있어서 — 같은 곳으로 */
    window.setTrunkDepth = window.setTrunkSize;

    function refreshAll() {
        paint();
        try { if (typeof runMatrixEngine === "function") runMatrixEngine(false); } catch (e) {}   // 고르기 탭 카드도 잰 값으로
    }

    /* ---------- 화면 ---------- */

    var NW = '<span style="white-space:nowrap;">';
    function place(f) {
        return NW + "깊이 쪽 <b>" + f.at.d + "</b></span> · " + NW + "폭 쪽 <b>" + f.at.w + "</b></span> · " +
               NW + "높이 <b>" + f.at.h + "cm</b>로</span> 넣으면";
    }
    function sentence(st, f) {
        if (f.kind === "ok")
            return place(f) + " 세 방향 모두 <b>" + window.trunkCm(f.min) + "cm</b> 이상 남아요.";
        if (f.kind === "tight")
            return place(f) + " " + window.TRUNK_SIDE[f.near[0]] + " 여유가 <b>" + window.trunkCm(f.left[f.near[0]]) + "cm</b>밖에 안 돼요.";
        return "어느 방향으로 넣어도 " + GA[f.short[0]] + " <b>" + window.trunkCm(f.left[f.short[0]]) + "cm</b> 모자라요.";
    }
    /* 시트를 떼고 프레임만 접는 제품(익스플로리 X · 에그 3)은 foldedDims 가 프레임만 잰 크기다 — 시트 자리는 따로 */
    function frameOnly(s) { return /(프레임|섀시)만/.test(String(s.foldedNote || "")); }
    function line(s, f) {
        return sentence(s, f) + (frameOnly(s)
            ? ' <span style="color:' + GOLD + ';">시트를 뗀 프레임 크기로 계산했어요. 뗀 시트도 같이 실어야 해요.</span>' : "");
    }
    /* 깊이만 모자라면 — 뒷좌석을 접으면 깊이가 늘어난다. 입구 높이 · 폭이 모자라면 뒷좌석을 접어도 그대로라 말하지 않는다 */
    function depthOnly(f) { return f && f.kind === "no" && f.short.length === 1 && f.short[0] === "d"; }
    function head(kind) { return kind === "ok" ? "들어갈 것 같아요" : kind === "tight" ? "빠듯해요" : "이 차엔 어려워요"; }

    function btn(label) {
        return '<span onclick="window.setTrunkSize()" style="display:inline-block; margin-top:12px; ' +
            'padding:11px 15px; background:' + DARK + '; color:#FFFFFF; border-radius:11px; ' +
            'font-size:13px; font-weight:900; cursor:pointer;">' + label + '</span>';
    }

    function html() {
        var list = owned();
        if (!list.length) return "";
        var st = list[0];
        var dims = esc(st.foldedDims.join(" × "));

        if (!isPlus()) {
            return '<div id="' + ID + '" class="matrix-panel" style="margin-bottom:14px;">' +
                '<div class="matrix-header" data-plus-head style="font-size:14.5px; font-weight:900; ' +
                    'color:' + DARK + ';">우리 차에 들어가나</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:' + GRAY + '; ' +
                    'line-height:1.75; word-break:keep-all;">' +
                    '차를 바꿨거나, 렌터카를 빌렸거나, 친정 차로 갈 때.<br>' +
                    '<b>' + esc(st.name) + '</b>' + pp(st.name, "이/가") + ' 우리 차 트렁크에 들어가는지 계산해 드려요.' +
                '</div>' +
                '<div style="margin-top:13px; background:#FFF9E6; border:1px solid #F5E1A4; ' +
                    'border-radius:13px; padding:15px;">' +
                    '<div style="font-size:13px; font-weight:900; color:' + GOLD + ';">' +
                        '트렁크 재서 맞춰 보기는 PLUS에서</div>' +
                    '<div style="margin-top:5px; font-size:12px; font-weight:600; color:' + GOLD + '; ' +
                        'line-height:1.75; word-break:keep-all;">' +
                        '차마다 트렁크 모양이 달라서, 차종 이름으로 짐작하지 않고 줄자로 잰 값으로만 계산해요.</div>' +
                '</div>' +
            '</div>';
        }

        var t = mine();
        if (!t) {
            var p = part(), have = ["d", "w", "h"].filter(function (k) { return p[k]; });
            return '<div id="' + ID + '" class="matrix-panel" style="margin-bottom:14px;">' +
                '<div class="matrix-header" data-plus-head style="font-size:14.5px; font-weight:900; ' +
                    'color:' + DARK + ';">우리 차에 들어가나</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.8; word-break:keep-all;">' +
                    '<b>' + esc(st.name) + '</b>' + pp(st.name, "은/는") + ' 접으면 <b>' + dims + 'cm</b>예요.<br>' +
                    '트렁크 ' + NW + '<b>깊이 · 폭 · 입구 높이</b></span>를 줄자로 재 주시면, 어느 방향으로 넣어야 들어가는지 계산해 드려요.' +
                    (have.length
                        ? '<br><span style="color:' + GRAY + ';">재 두신 값 — ' +
                          have.map(function (k) { return window.TRUNK_SIDE[k] + " " + p[k] + "cm"; }).join(" · ") +
                          '. 나머지도 재 주세요.</span>'
                        : '') +
                '</div>' +
                btn(have.length ? "이어서 재기" : "트렁크 재서 넣기") +
            '</div>';
        }

        var f = window.trunkFit(st.foldedDims, t);
        var tone = f.kind === "ok" ? GREEN : f.kind === "tight" ? GOLD : RED;
        var bg = f.kind === "ok" ? "#EAF7F1" : f.kind === "tight" ? "#FFF9E6" : "#FFF2F2";
        var bd = f.kind === "ok" ? "#A7DFC8" : f.kind === "tight" ? "#FDE68A" : "#FCA5A5";
        var body = '<b>' + esc(st.name) + '</b> — ' + line(st, f);

        /* 두 대째 */
        var f2 = null;
        if (list[1]) {
            f2 = window.trunkFit(list[1].foldedDims, t);
            body += '<br><br><b>' + esc(list[1].name) + '</b>' + pp(list[1].name, "은/는") + ' ' + head(f2.kind) + ' — ' + line(list[1], f2);
        }
        if (depthOnly(f) || depthOnly(f2))
            body += '<br><br>뒷좌석을 접을 수 있는 차면, 접은 채로 <b>깊이</b>를 다시 재 보세요.';

        return '<div id="' + ID + '" class="matrix-panel" style="background:' + bg + '; ' +
            'border:1px solid ' + bd + '; margin-bottom:14px;">' +
            '<div class="matrix-header" data-plus-head style="font-size:14.5px; font-weight:900; ' +
                'color:' + tone + ';">' + head(f.kind) + '</div>' +
            '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.8; word-break:keep-all;">' + body + '</div>' +
            '<div style="margin-top:12px; padding-top:11px; border-top:1px dashed #E5DDD3; font-size:11.5px; ' +
                'font-weight:700; color:' + GRAY + '; line-height:1.7; word-break:keep-all;">' +
                '잰 트렁크 — 깊이 ' + t.d + ' · 폭 ' + t.w + ' · 입구 높이 ' + t.h + 'cm · ' +
                '<span onclick="window.setTrunkSize()" style="text-decoration:underline; cursor:pointer; white-space:nowrap;">다시 재기</span><br>' +
                '바퀴 자리 · 트렁크 문 모양에 따라 실제와 다를 수 있어요. 처음 한 번은 직접 넣어 보세요.' +
            '</div>' +
        '</div>';
    }


    /* ⚠️ 6초마다 카드를 통째로 다시 그렸다. 읽는 중에 카드가 깜빡이고,
          위 카드 높이가 바뀌면 화면이 들썩였다. 적어둔 값이 바뀌었을 때만 다시 그린다. */
    var lastSig = null;
    function sig() {
        return [localStorage.getItem("tosil_stroller_own"),
                localStorage.getItem(window.TRUNK_KEYS.d), localStorage.getItem(window.TRUNK_KEYS.w), localStorage.getItem(window.TRUNK_KEYS.h),
                localStorage.getItem("tosil_plan_cache"), localStorage.getItem("tosil_is_founder"),
                localStorage.getItem("tosil_is_master"), localStorage.getItem("firebase_uid")].join("|");
    }
    function paintIfChanged() {
        if (document.hidden) return;
        if (sig() === lastSig && (document.getElementById(ID) || !owned().length)) return;
        paint();
    }

    function paint() {
        lastSig = sig();
        var old = document.getElementById(ID);
        var h = html();
        if (!h) { if (old) old.remove(); return; }

        var box = document.createElement("div");
        box.innerHTML = h;
        if (old) { old.parentNode.replaceChild(box.firstChild, old); }
        else {
            var pane = document.getElementById("view-stroller-use");
            if (!pane) return;
            var after = document.getElementById("stroller-match") ||
                        document.getElementById("stroller-own");
            if (after && after.parentNode === pane) pane.insertBefore(box.firstChild, after.nextSibling);
            else pane.appendChild(box.firstChild);
        }
        try { if (typeof window.refreshPlusMark === "function") window.refreshPlusMark(); } catch (e) {}
    }

    window.refreshStrollerTrunk = paint;

    function boot() {
        paint();                    // 타이머 없이 — index.html 에 박아 둔 자리에 바로
        setTimeout(paint, 2600);
        setInterval(paintIfChanged, 6000);
        ["pickMyStroller", "closeStrollerSheet", "switchStrollerTab"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__trunk) return;
            var w = function () { var o = f.apply(this, arguments); setTimeout(paint, 100); return o; };
            w.__trunk = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.strollerTrunkDebug = function () {
        var list = owned(), t = mine();
        console.log("우리 유모차:", list.map(function (s) { return s.name + " " + s.foldedDims.join("×"); }).join(" · ") || "안 고름");
        console.log("잰 트렁크:", part());
        list.forEach(function (s) { console.log("판정:", s.name, t ? window.trunkFit(s.foldedDims, t) : "잰 값이 모자라요"); });
    };
})();

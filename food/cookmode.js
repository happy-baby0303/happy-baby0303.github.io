/* ============================================================
   배냇함 — 따라 만들기 (cookmode.js)
   한 단계씩 크게 보여주고, 요리하는 동안 화면이 안 꺼지게 한다.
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

    var steps = [], at = 0;

    /* 손에 물 묻힌 채 요리하는데 화면이 30초 만에 꺼졌다.
       요리 모드가 열려 있는 동안은 화면을 켜둔다 (지원하는 폰에서만. 안 되면 조용히 넘어간다). */
    var wake = null;
    function keepAwake(on) {
        try {
            if (on) {
                if (wake || !navigator.wakeLock || !navigator.wakeLock.request) return;
                navigator.wakeLock.request("screen").then(function (l) {
                    wake = l;
                    if (l && l.addEventListener) l.addEventListener("release", function () { wake = null; });
                }).catch(function () {});
            } else if (wake) {
                var w = wake; wake = null;
                w.release().catch(function () {});
            }
        } catch (e) {}
    }

    // ✨ 글씨를 삭제하지 않고, 앞의 숫자("1. ")만 깔끔하게 지우는 함수
    function cleanNum(t) {
        return String(t || "").replace(/^\s*\d+\s*[.)]\s*/, "").trim();
    }

    function minsOf(t) {
        var m = String(t || "").match(/(\d+)\s*분/);
        return m ? parseInt(m[1], 10) : null;
    }

    // '(안전)' 표시를 짧은 '주의' 딱지로 바꾼다 (레시피 카드와 같은 말). 🚨 는 응급 안내에만 쓴다.
    function formatPremiumBadges(text) {
        let formatted = text;
        
        // (안전) 태그 ➔ 빨간 경고 뱃지로 변환
        formatted = formatted.replace(/\(안전\)/g, 
            `<span style="display:inline-block; background:#FFF0F1; color:#D32F2F; border:1px solid #FECACA; padding:2px 6px; border-radius:6px; font-size:11.5px; font-weight:900; margin-right:4px; transform:translateY(-1px);">주의</span>`
        );
        
        // 💡[초보핵심] 표시 ➔ 노란 '알아 두면' 딱지 (지금 레시피에는 쓰는 곳이 없다)
        formatted = formatted.replace(/💡\[초보핵심\]/g, 
            `<span style="display:inline-block; background:#FFF9E6; color:#B45309; border:1px solid #FDE68A; padding:2px 6px; border-radius:6px; font-size:11.5px; font-weight:900; margin-right:4px; transform:translateY(-1px);">💡 알아 두면</span>`
        );

        return formatted;
    }

    window.cookGo = function (d) {
        var n = at + d;
        if (n < 0 || n >= steps.length) return;
        at = n;
        paint();
    };

    window.cookJump = function (i) { at = i; paint(); };

    function paint() {
        var box = document.getElementById("cook-steps-container");
        if (!box || !steps.length) return;

        var cur = steps[at];
        var bodyText = cleanNum(cur); // 앞의 숫자만 지움
        var bodyHtml = formatPremiumBadges(bodyText); // 예쁜 뱃지로 변환
        
        var mins = minsOf(cur);
        var last = (at === steps.length - 1);

        var dots = steps.map(function (s, i) {
            var on = (i === at), done = (i < at);
            return '<div onclick="window.cookJump(' + i + ')" ' +
                'style="flex:1; height:6px; border-radius:3px; cursor:pointer; transition:0.3s; ' +
                'background:' + (on ? BLUE : done ? "#DDD9F5" : "#EDE6DE") + ';"></div>';
        }).join("");

        box.innerHTML =
            '<div style="display:flex; gap:5px; margin-bottom:18px;">' + dots + '</div>' +

            '<div style="text-align:center; font-size:13px; font-weight:900; color:' + BLUE + '; ' +
                'letter-spacing:0.5px; margin-bottom:14px;">' +
                (at + 1) + ' / ' + steps.length + ' 단계</div>' +

            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:20px; ' +
                'padding:30px 24px; min-height:160px; display:flex; align-items:center; ' +
                'justify-content:center; margin-bottom:16px; box-shadow: 0 4px 12px rgba(0,0,0,0.02);">' +
                '<div style="font-size:17px; font-weight:700; color:' + DARK + '; ' +
                    'line-height:1.75; text-align:left; word-break:keep-all;">' + bodyHtml + '</div>' +
            '</div>' +

            (mins
                ? '<button onclick="setCookTimer(' + mins + ')" ' +
                  /* ⚠️ 빨강(경고색)이었다. 타이머는 위험이 아니다 — 시작 단추와 같은 보라 */
                  'style="width:100%; padding:18px; margin-bottom:12px; background:#F0EEFB; ' +
                  'color:#5B53B8; border:none; border-radius:14px; box-shadow: 0 4px 10px rgba(127,119,221,0.15); ' +
                  'font-size:16px; font-weight:900; cursor:pointer; transition:0.2s;">⏱️ ' + mins + '분 타이머 걸기</button>'
                : '') +

            '<div style="display:flex; gap:10px;">' +
                (at > 0
                    ? '<button onclick="window.cookGo(-1)" style="width:90px; padding:18px 0; ' +
                      'background:#F6F2EC; color:#7A6F68; border:none; border-radius:14px; ' +
                      'font-size:15px; font-weight:800; cursor:pointer;">이전</button>'
                    : '') +
                (last
                    ? '<button onclick="closeCookingMode()" style="flex:1; padding:18px 0; ' +
                      'background:#10B981; color:#FFFFFF; border:none; border-radius:14px; box-shadow: 0 4px 10px rgba(16,185,129,0.2); ' +
                      'font-size:16px; font-weight:900; cursor:pointer;">다 만들었어요</button>'
                    : '<button onclick="window.cookGo(1)" style="flex:1; padding:18px 0; ' +
                      'background:' + BLUE + '; color:#FFFFFF; border:none; border-radius:14px; box-shadow: 0 4px 10px rgba(127, 119, 221,0.2); ' +
                      'font-size:16px; font-weight:900; cursor:pointer;">다음 →</button>') +
            '</div>' +

            '<div style="text-align:center; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'margin-top:16px; line-height:1.6;">' +
                '손에 물 묻었으면 위의 진행 막대를 눌러 건너뛰셔도 돼요</div>';
    }

    function boot() {
        var orig = window.openCookingMode;
        if (typeof orig !== "function" || orig.__cook) return;

        var wrapped = function (recipeName) {
            var out = orig.apply(this, arguments);

            var r = null;
            try {
                if (typeof babyFoodData !== "undefined" && babyFoodData) {
                    r = babyFoodData.filter(function (x) { return x.name === recipeName; })[0];
                }
            } catch (e) {}

            /* 333: 카드와 같은 순서 — 쌀가루를 물에 푸는 단계 · 식혀서 얼리기를 채운 것 (app.js foodSteps) */
            steps = (r && r.recipe) ? (typeof window.foodSteps === "function" ? window.foodSteps(r) : r.recipe.slice()) : [];
            at = 0;
            if (steps.length) setTimeout(paint, 20);
            keepAwake(true);

            return out;
        };
        wrapped.__cook = true;
        window.openCookingMode = wrapped;

        var oc = window.closeCookingMode;
        if (typeof oc === "function" && !oc.__cook) {
            var wc = function () { keepAwake(false); return oc.apply(this, arguments); };
            wc.__cook = true;
            window.closeCookingMode = wc;
        }
        // 화면이 한 번 꺼졌다 켜지면 잠금이 풀린다 — 요리 중이면 다시 건다
        document.addEventListener("visibilitychange", function () {
            if (document.hidden) return;
            var m = document.getElementById("cooking-mode-modal");
            if (m && window.getComputedStyle(m).display !== "none") keepAwake(true);
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
})();
/* ============================================================
   배냇함 — 설정 카드 제자리 (settingscards.js) v4

   설정 탭은 묶음 일곱이다 (script.js 의 renderSettingsTab):
     우리 아기 · 가족 · 알림 · PLUS · 기록 보관 · 도움 · 계정

   다른 파일들이 붙이는 카드를 제 묶음(#st-…)으로 옮긴다.
     가족      settings-cloud-card · st-together-card (script.js) · family-members-card (rolelock.js)
               st-role-card (script.js) · gh-helper-row (grandhome.js) · parent-phone-card · parent-notice-card (homefix.js, 줄 밑에 접혀 있다)
     알림      remind-card (remind.js) · care-alarm-card · pushcheck-card (pushcheck.js) · push-permission-card (script.js)
               widget-card (widget.js, 앱 1.1.4 · 바탕화면에 위젯을 아직 안 놓았을 때만)
     PLUS      st-plus-banner (script.js) · plusfree-card (plusfree.js)
     기록 보관 export-card (export.js) · st-report-card (script.js, 플레이 앱에선 숨는다)
   묶음 안에 보이는 카드가 하나도 없으면 묶음째 숨긴다 (돌봄 화면 · 플레이 앱).

   붙는 그 순간에 옮긴다 — MutationObserver 는 화면을 그리기 전에 돈다. 그래서 카드가 엉뚱한 데 잠깐 보였다가
   옮겨지는 일이 없다.
   ⚠️ v3 까지는 '알림 · 가족 · 보관' 한 상자에 담았다 (이름부터 세 가지였다). 그리고 20 · 120 · 400ms 타이머로 다시 담았다.

   v5 — 묶음 하나 = 카드 한 장
   ⚠️ 설정이 복잡해 보였다. 묶음 안 카드가 저마다 테두리 · 그림자 · 12px 틈을 가져서
      '알림' 하나에 상자가 넷, '가족' 하나에 상자가 넷이었다 (도움 · 약관 · 계정은 이미 한 장).
      줄로 붙인다 — 줄 사이엔 선 하나, 맨 위 · 맨 아래만 둥글게. 카드를 옮기거나 다시 그리지 않고
      표시(class)만 단다 (st-row · st-first · st-last). 그래서 다른 파일이 카드를 새로 그려도 모양이 따라온다.
      초대 단추가 있는 '안심 클라우드' 와 PLUS 는 따로 둔다.

   index.html 에서 설정 탭을 감싸는 파일들(rolelock · plusfree · homefix · export · remind · pushcheck · feedback)
   다음, 맨 끝에 로드한다 — 그래야 이 파일의 '다 그린 뒤' 가 맨 마지막에 돈다.
   ============================================================ */
(function () {
    'use strict';

    var SLOTS = [
        /* v6 (빌드 254) — 가족은 카드 한 장 · '이 폰을 잠시 맡길 때' 는 '내 역할' 바로 밑
           v7 (빌드 255) — 초대 줄(settings-cloud-card · 안심시키는 두 줄 + 단추)은 가족 카드 맨 위. 254 에서 목록 밑으로 내렸더니 초대 단추가 덜 보였다
                          알림이 막혀 있으면 그 한 줄(st-alarm-blocked)이 알림 맨 위
           ⚠️ '돌봄 도우미' 줄(gh-helper-row)은 늘 접힌 칸(parent-phone-card) 바로 앞이어야 한다 — grandhome.js 가 그 자리로 옮긴다.
              둘 사이에 다른 줄을 끼우면 두 파일이 서로 옮기기를 끝없이 되풀이해서 설정 탭이 멈췄다 (시험대에서 잡음) */
        ["st-family", ["settings-cloud-card", "family-members-card", "st-together-card", "st-role-card", "st-handover-row", "gh-helper-row", "parent-phone-card", "parent-notice-card"]],
        ["st-alarm",  ["st-alarm-blocked", "remind-card", "care-alarm-card", "push-permission-card", "widget-card", "pushcheck-card"]],
        ["st-plus",   ["st-plus-banner", "plusfree-card"]],
        ["st-keep",   ["export-card", "st-report-card"]]
    ];

    /* 줄로 붙일 묶음 — 빼는 카드만 적는다 (나중에 다른 파일이 붙이는 카드도 그대로 줄이 된다) */
    var ROWS = {
        "st-family": ["st-together-card"],   // ⚠️ v5 까지는 '안심 클라우드' 도 따로 한 장이었다 — 이제 초대 단추 줄이라 같이 붙인다
        "st-alarm":  [],
        "st-keep":   []
    };

    function tab() { return document.getElementById("tab-settings"); }

    (function style() {
        if (document.getElementById("st-row-style")) return;
        var s = document.createElement("style");
        s.id = "st-row-style";
        s.textContent =
            "#tab-settings .st-row{border-radius:0 !important;margin:0 0 -1px 0 !important;box-shadow:none !important;}" +
            "#tab-settings .st-row.st-first{border-top-left-radius:16px !important;border-top-right-radius:16px !important;}" +
            "#tab-settings .st-row.st-last{border-bottom-left-radius:16px !important;border-bottom-right-radius:16px !important;margin-bottom:12px !important;}" +
            /* '알림이 안 오나요?' 는 점선 · 회색 상자였다 — 줄 안에서는 다른 줄과 같은 바탕으로 */
            "#tab-settings #pushcheck-card.st-row{border-style:solid !important;background:var(--bg-card) !important;}" +
            /* 알림이 막혀 있으면 맨 위 한 줄이 같은 '켜는 법' 을 연다 — '알림이 안 오나요?' 는 접는다 (빌드 254) */
            "#tab-settings #st-alarm-blocked ~ #pushcheck-card{display:none !important;}";
        (document.head || document.documentElement).appendChild(s);
    })();

    function rowify() {
        Object.keys(ROWS).forEach(function (id) {
            var slot = document.getElementById(id);
            if (!slot) return;
            var kids = Array.prototype.filter.call(slot.children, function (el) { return ROWS[id].indexOf(el.id) < 0; });
            var vis = kids.filter(visible);
            kids.forEach(function (el) {
                var f = el === vis[0], l = el === vis[vis.length - 1];
                if (!el.classList.contains("st-row")) el.classList.add("st-row");
                if (el.classList.contains("st-first") !== f) el.classList.toggle("st-first", f);
                if (el.classList.contains("st-last") !== l) el.classList.toggle("st-last", l);
            });
        });
    }

    function visible(el) {
        if (!el || el.nodeType !== 1) return false;
        try { return getComputedStyle(el).display !== "none"; } catch (e) { return true; }
    }

    var busy = false;
    function tidy() {
        var host = tab();
        if (!host || busy) return;
        busy = true;
        try {
            SLOTS.forEach(function (pair) {
                var slot = document.getElementById(pair[0]);
                if (!slot) return;
                var want = [];
                pair[1].forEach(function (id) {
                    var el = document.getElementById(id);
                    /* 설정 탭 안에 있는 것만 — 도우미 칸은 '돌봄 도우미' 창이 열려 있으면 그 창 안에 가 있다 */
                    if (el && el.closest && el.closest("#tab-settings") && !el.contains(slot)) want.push(el);
                });
                Array.prototype.forEach.call(slot.children, function (el) { if (want.indexOf(el) < 0) want.push(el); });
                var same = want.length === slot.children.length;
                for (var i = 0; same && i < want.length; i++) if (slot.children[i] !== want[i]) same = false;
                if (!same) want.forEach(function (el) { slot.appendChild(el); });
            });
            /* 묶음 안이 비면 묶음째 숨긴다 */
            var secs = host.querySelectorAll(".st-sec[data-sec]");
            for (var k = 0; k < secs.length; k++) {
                var sl = document.getElementById(secs[k].getAttribute("data-sec"));
                var any = false;
                if (sl) for (var m = 0; m < sl.children.length; m++) if (visible(sl.children[m])) { any = true; break; }
                var d = any ? "" : "none";
                if (secs[k].style.display !== d) secs[k].style.display = d;
            }
            rowify();
        } catch (e) {}
        busy = false;
    }
    window.tidySettingsCards = tidy;

    /* 붙는 그 순간에 — 다른 파일이 setTimeout 으로 늦게 붙여도 */
    var mo = null;
    function watch() {
        var host = tab();
        if (!host || mo) return;
        mo = new MutationObserver(function () { tidy(); });
        /* 카드가 숨거나 다시 보일 때(style)도 맨 위 · 맨 아래를 다시 본다 — 표시(class)는 지켜보지 않는다 (다시 돌지 않게) */
        mo.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    }

    /* 설정 탭을 다시 그릴 때마다 (innerHTML 을 통째로 갈아 끼운다) — 다른 파일들이 카드를 붙인 바로 뒤 */
    (function hook() {
        var _origin = window.renderSettingsTab;
        window.renderSettingsTab = function () {
            var out;
            if (typeof _origin === "function") out = _origin.apply(this, arguments);
            watch();
            tidy();
            return out;
        };
    })();

    function boot() {
        watch();
        tidy();
        /* 돌봄 화면으로 바뀌면 숨는 카드가 있다 (body.mode-senior) — 묶음째 숨길지 다시 본다 */
        try {
            new MutationObserver(function () { tidy(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
        } catch (e) {}
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.settingsDebug = function () {
        SLOTS.forEach(function (pair) {
            var slot = document.getElementById(pair[0]);
            console.log(pair[0] + ":", slot ? Array.prototype.map.call(slot.children, function (c) { return c.id || c.className || c.tagName; }).join(" · ") : "없음");
        });
    };
})();

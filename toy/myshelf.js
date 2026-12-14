/* ============================================================
   배냇함 — 우리 집 장난감 (myshelf.js)

   놀이 처방전이 매일 "이거 사세요" 를 하고 있었다.
   그러면 처방전이 아니라 주 7회 광고다.

   방향을 뒤집는다.

       지금    "이 놀이 하려면 이걸 사세요"
       바뀔 것 "이미 사두신 그거, 이번 주에 이렇게 쓰세요"

   부모는 산 장난감을 다 못 쓴다. 절반은 창고에 있다.
   그걸 다시 꺼내 쓰게 하는 건 파는 것보다 고마운 일이고,
   파는 앱은 절대 안 하는 일이다.

   그리고 이건 중복 구매도 막는다.
   장난감 목록에 '이미 갖고 계세요' 가 뜨면 두 번 안 산다.

   ⚠️ 등록은 무료다. PLUS 는 '일주일치를 짜주는 수고' 뿐이다.

   index.html 에서 app.js 다음, playweek.js 앞에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY = "tosil_my_toys";
    var BLUE = "#7F77DD", GRAY = "#A3958A", DARK = "#4A413C", GREEN = "#1F9D6B";
    var ID = "my-shelf", SHEET = "shelf-sheet";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function toys() {
        try { if (typeof toyData !== "undefined" && toyData) return toyData; } catch (e) {}
        return window.toyData || [];
    }

    function owned() {
        try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
    }
    function save(list) {
        try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
    }

    /* ⚠️ 이 큐레이터도 복사·저장 때마다 브라우저 기본 창(alert)을 띄웠다.
          화면 아래 짧은 안내로 바꾼다 (이유식 · 젖병과 같은 방식). myshelf.js 가 app.js 바로 다음이라 전체에 적용된다. */
    window.toyToast = function (msg) {
        var old = document.getElementById("toy-toast");
        if (old) old.remove();
        var t = document.createElement("div");
        t.id = "toy-toast";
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
    window.alert = function (msg) { window.toyToast(msg); };

    window.hasToy = function (id) { return owned().indexOf(Number(id)) > -1; };
    window.myToyIds = owned;

    /* ---------- 고르는 창 ---------- */

    var MS = { newborn: "신생아", tummy: "터미타임", flip: "뒤집기", crawl: "배밀이", stand: "잡고 서기", walk: "걷기", all: "전체" };
    var ORDER = ["newborn", "tummy", "flip", "crawl", "stand", "walk", "all"];

    window.toggleMyToy = function (id) {
        var list = owned(), i = list.indexOf(Number(id));
        if (i > -1) list.splice(i, 1); else list.push(Number(id));
        save(list);
        paintSheet();
    };

    window.openShelfSheet = function () {
        var old = document.getElementById(SHEET);
        if (old) old.remove();
        var wrap = document.createElement("div");
        wrap.id = SHEET;
        wrap.setAttribute("style",
            "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100020; background:#FFFFFF; " +
            "overflow-y:auto; -webkit-overflow-scrolling:touch;");
        document.body.appendChild(wrap);
        paintSheet();
    };

    window.closeShelfSheet = function () {
        var el = document.getElementById(SHEET);
        if (el) el.remove();
        paint();
        if (typeof window.refreshPlayWeek === "function") window.refreshPlayWeek();
        markToyCards();
    };

    function paintSheet() {
        var wrap = document.getElementById(SHEET);
        if (!wrap) return;
        var have = owned();
        var all = toys();

        var groups = ORDER.map(function (ms) {
            var g = all.filter(function (t) { return t.milestone === ms; });
            if (!g.length) return "";
            return '<div style="margin-bottom:18px;">' +
                '<div style="font-size:12px; font-weight:900; color:' + GRAY + '; ' +
                    'letter-spacing:1px; margin-bottom:9px;">' + MS[ms] + '</div>' +
                '<div style="display:flex; flex-wrap:wrap; gap:7px;">' +
                g.map(function (t) {
                    var on = have.indexOf(t.id) > -1;
                    return '<div onclick="window.toggleMyToy(' + t.id + ')" ' +
                        'style="padding:9px 12px; border-radius:11px; cursor:pointer; ' +
                        'font-size:12.5px; font-weight:800; ' +
                        (on ? 'background:' + GREEN + '; color:#FFFFFF; border:1px solid ' + GREEN + ';'
                            : 'background:#FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                        (on ? "✓ " : "") + esc(t.name) + '</div>';
                }).join("") +
                '</div></div>';
        }).join("");

        wrap.innerHTML =
        '<div style="max-width:480px; margin:0 auto; padding:20px 20px 120px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
                '<div style="font-size:18px; font-weight:900; color:' + DARK + ';">우리 집 육아템</div>' +
                '<span onclick="window.closeShelfSheet()" style="font-size:24px; font-weight:300; ' +
                    'color:' + GRAY + '; cursor:pointer; line-height:1; padding:0 4px;">×</span>' +
            '</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; margin-bottom:20px; word-break:keep-all;">' +
                '장난감뿐 아니라 <b>목욕·위생 용품</b>도 있어요. 갖고 계신 걸 눌러주세요.<br>' +
                '이미 있는 걸로 놀이를 짜드리고, 목록에도 표시해서 <b>두 번 사지 않게</b> 해드려요.</div>' +
            groups +
        '</div>' +

        '<div style="position:fixed; left:0; right:0; bottom:0; background:#FFFFFF; ' +
            'border-top:1px solid #EDE6DE; padding:14px 20px calc(14px + env(safe-area-inset-bottom, 0px));">' +
            '<div style="max-width:480px; margin:0 auto;">' +
                '<div onclick="window.closeShelfSheet()" style="text-align:center; padding:17px; ' +
                    'background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                    'font-size:15.5px; font-weight:900; cursor:pointer;">' +
                    have.length + '개 골랐어요 · 다 됐어요</div>' +
            '</div>' +
        '</div>';
    }

    /* ---------- 놀이 탭 위의 요약 줄 ---------- */

    /* ⚠️ 이 칸만 흰 상자(없을 때) · 초록 상자(있을 때)로 감싸져 있었다.
          바로 옆 '지금 몇 분 · 이번 주 놀이' 는 상자 없이 제목만 쓴다.
          전에 장난감 추천 탭(SOS 처방전 · 발달 상태)에서 정한 규칙과 같게 —
          칸은 상자 없이 18px 제목, 안의 항목만 흰 칸 하나. */
    function html() {
        var have = owned();
        var names = toys().filter(function (t) { return have.indexOf(t.id) > -1; })
                          .slice(0, 4).map(function (t) { return t.name; });

        return '<div id="' + ID + '" class="bnh-card">' +
            '<div style="font-size:18px; font-weight:900; color:' + DARK + '; letter-spacing:-0.4px; margin-bottom:6px;">' +
                '우리 집 장난감' + (have.length ? ' ' + have.length + '개' : '') + '</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:' + GRAY + '; line-height:1.7; ' +
                'margin-bottom:12px; word-break:keep-all;">' +
                (have.length
                    ? '이미 있는 걸로 놀이를 짜고, 목록에는 \'이미 갖고 계세요\' 로 표시해요.'
                    : '갖고 계신 걸 알려주시면 그걸로 놀이를 짜드리고, 두 번 사지 않게 표시해드려요.') + '</div>' +
            '<div onclick="window.openShelfSheet()" style="display:flex; align-items:center; gap:10px; ' +
                'background:#FBF8F3; border:1px solid #F2EDE6; border-radius:14px; padding:14px 16px; ' +
                'cursor:pointer;">' +
                '<div style="flex:1; min-width:0; font-size:13.5px; font-weight:800; ' +
                    'color:' + (have.length ? '#7A6F68' : DARK) + '; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
                    (have.length
                        ? esc(names.join(" \u00b7 ")) + (have.length > 4 ? " 외 " + (have.length - 4) + "개" : "")
                        : "갖고 계신 장난감 고르기") + '</div>' +
                '<div style="flex-shrink:0; font-size:12px; font-weight:800; color:' + (have.length ? GREEN : BLUE) + ';">' +
                    (have.length ? "고치기 " + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; margin-left:2px;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>' : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; margin-left:2px;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>') + '</div>' +
            '</div>' +
        '</div>';
    }

    function paint() {
        var el = document.getElementById(ID);
        if (!el) return;
        var box = document.createElement("div");
        box.innerHTML = html();
        el.parentNode.replaceChild(box.firstChild, el);
    }

    function mount() {
        var ex = document.getElementById(ID);
        if (ex) { if (!ex.firstChild) paint(); return; }          // index.html 에 박아 둔 자리
        var host = document.getElementById("view-toy-play");
        if (!host) return;
        var box = document.createElement("div");
        box.innerHTML = html();
        host.insertBefore(box.firstChild, host.firstChild);
    }

    /* ---------- 장난감 목록에 '이미 있어요' ----------
       중복 구매를 막는 게 이 기능의 절반이다.
       카드에 id="toy-card-N" 이 붙어 있어서 그걸로 찾는다. -------- */


    /* ⚠️ 카드 위에 안내 줄을 붙이는 모듈이 넷이다 (전지 · 곰팡이 · 이미 있어요 · 시기).
          각자 맨 앞에 끼워 넣어서 순서가 로딩 순서대로 바뀌고, 줄끼리 딱 붙어 보였다.
          한 칸(.card-notes)에 모아 같은 간격(8px)으로 쌓는다. 급한 것(안전)이 위로. */
    function putNote(card, el, p) {
        var zone = card.querySelector(".card-notes");
        if (!zone) {
            zone = document.createElement("div");
            zone.className = "card-notes";
            zone.style.cssText = "display:flex; flex-direction:column; gap:8px; margin-bottom:16px;";
            card.insertBefore(zone, card.firstChild);
        }
        el.setAttribute("data-p", p);
        var before = null;
        for (var i = 0; i < zone.children.length; i++) {
            if (Number(zone.children[i].getAttribute("data-p")) > p) { before = zone.children[i]; break; }
        }
        zone.insertBefore(el, before);
    }

    function cleanZone(card) {
        var zone = card.querySelector(".card-notes");
        if (zone && !zone.children.length) zone.parentNode.removeChild(zone);
    }

    function markToyCards() {
        var have = owned();
        toys().forEach(function (t) {
            var card = document.getElementById("toy-card-" + t.id);
            if (!card) return;
            var old = card.querySelector(".shelf-mark");
            if (old) old.parentNode.removeChild(old);
            if (have.indexOf(t.id) === -1) { cleanZone(card); return; }

            var tag = document.createElement("div");
            tag.className = "shelf-mark";
            tag.style.cssText =
                "padding:11px 13px; border-radius:12px; margin:0; font-size:12px; font-weight:700; line-height:1.65; " +
                "background:#EAF7F1; border:1px solid #A7DFC8; color:#1F6F52;";
            tag.innerHTML = "✓ <b>이미 갖고 계세요.</b> 또 사지 마세요.";
            putNote(card, tag, 3);
        });
    }
    window.refreshShelfMarks = markToyCards;

    /* ---------- 시작 ---------- */

    function boot() {
        mount(); markToyCards();    // 타이머 없이 — 보여 주기 전에 제자리에 (예전 0.3초)
        setTimeout(function () { mount(); markToyCards(); }, 1200);

        ["updateToyView", "renderFavorites", "switchToyMainTab"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__shelf) return;
            var w = function () { var o = f.apply(this, arguments); setTimeout(markToyCards, 80); return o; };
            w.__shelf = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.shelfDebug = function () {
        var have = owned();
        console.log("등록한 장난감:", have.length + "개");
        toys().filter(function (t) { return have.indexOf(t.id) > -1; })
              .forEach(function (t) { console.log("   ✓ " + t.name); });
        console.log("전체 장난감:", toys().length + "개");
        console.log("목록에 표시된 카드:", document.querySelectorAll(".shelf-mark").length + "개");
    };
})();
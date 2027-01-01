/* ============================================================
   배냇함 — 지금 챙길 것 (toolbrief.js)

   툴박스가 서랍이었다.
   여덟 개 아이콘이 나란히 있고, 사용자가 스스로
   "지금 내가 뭘 써야 하지" 를 판단해서 열어야 했다.

   새벽 2시에 열나는 아기 앞에서 툴박스를 뒤지는 부모는 없다.
   각 도구를 아무리 깎아도 이건 안 바뀐다.

   그래서 툴박스가 먼저 말을 걸게 한다.

     지금 챙길 것
       해열제  18:20부터 가능 (2시간 5분 남음)
       냉동실  소고기부터 쓰세요 (12일차)
       언제깠지 퓨레 기한이 지났어요

   ⚠️ 새로 계산하지 않는다.
      각 도구가 이미 계산해둔 걸 불러다 한 자리에 모을 뿐이다.
      계산을 두 벌 만들면 언젠가 서로 다른 답을 낸다.
      특히 해열제는 doseStatus() 하나만 쓴다.

   급한 게 없으면 아무것도 안 뜬다.

   index.html 에서 expiryalert.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var CARD_ID = "tool-brief";
    var RED     = "#D32F2F";
    var GOLD    = "#B98A2E";
    var PURPLE  = "#7F77DD";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    /* ==========================================================
       1. 해열제 — doseStatus() 를 그대로 쓴다
       ---------------------------------------------------------- */

    function feverItem() {
        if (typeof window.doseStatus !== "function") return null;

        var red  = window.doseStatus("red");
        var blue = window.doseStatus("blue");

        // 둘 다 지금 줄 수 있으면 굳이 말할 필요 없다
        if (!red.locked && !blue.locked) return null;

        // 하나라도 막혀 있다는 건 최근에 먹였다는 뜻이다. 그때만 알린다.
        var pick = red.locked ? red : blue;
        var name = red.locked ? "아세트아미노펜" : "이부프로펜 계열";

        if (pick.kind === "daily") {
            return { tool: "fever", ico: "bn-thermo", label: "해열제",
                     text: name + " 하루 한도를 채웠어요", color: RED, urgent: true };
        }

        var other = red.locked ? blue : red;
        if (!other.locked) {
            return { tool: "fever", ico: "bn-thermo", label: "해열제",
                     text: (red.locked ? "이부프로펜 계열" : "아세트아미노펜") + "은 지금 줄 수 있어요",
                     color: PURPLE, urgent: false };
        }

        /* 둘 다 막혀 있으면 먼저 풀리는 쪽을 말한다 (같은 약 간격 vs 교차 2시간).
           예전엔 늘 빨간약 기준 시간이라, 파란약이 먼저 되는데도 더 늦은 시간을 알렸다. */
        var soon = pick;
        if (other.kind !== "daily" && isFinite(other.minsLeft) && other.minsLeft < pick.minsLeft) soon = other;
        var mins = isFinite(soon.minsLeft) ? soon.minsLeft : 0;
        var h = Math.floor(mins / 60), m = mins % 60;
        var soonName = (soon === red) ? "아세트아미노펜" : "이부프로펜 계열";
        return { tool: "fever", ico: "bn-thermo", label: "해열제",
                 text: soonName + " " + (h ? h + "시간 " : "") + m + "분 뒤부터 가능해요",
                 color: GOLD, urgent: false };
    }




    /* ==========================================================
       1-2. 소아과 — 열이 이틀 넘게 가면 브리핑을 챙기게 한다
       ----------------------------------------------------------
       리포트는 이미 만들어져 있다. 아무도 있는 줄 모를 뿐이다.
       병원 가기 전날에 뜨는 게 이 기능의 자리다.
       ---------------------------------------------------------- */

    function reportItem() {
        if (typeof window.openPediatricianReport !== "function") return null;

        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_fever_records")) || []; }
        catch (e) { return null; }

        var now = Date.now();
        var hot = recs.filter(function (r) {
            return r && Number(r.temp) >= 38.0 &&
                   Number(r.timestamp) > now - 48 * 3600000;
        });

        // 한 번 오른 건 지나간다. 이틀 가거나 39도가 넘을 때만 말한다.
        var max = 0, oldest = now;
        hot.forEach(function (r) {
            if (Number(r.temp) > max) max = Number(r.temp);
            if (Number(r.timestamp) < oldest) oldest = Number(r.timestamp);
        });
        if (hot.length < 2 && max < 39.0) return null;

        var twoDays = (now - oldest) > 24 * 3600000;

        return { tool: "fever", ico: "bn-medkit", label: "소아과",
                 act: "window.openPediatricianReport()",
                 /* ⚠️ '오늘예요'(틀린 말) · '진료 브리핑'(어려운 말) */
                 text: (twoDays ? "이틀째 열이 나요. " : "") + max.toFixed(1) + "도까지 올랐어요. 병원에 갈 땐 진료용 요약을 보여 주세요",
                 color: RED, urgent: true };
    }

    /* ==========================================================
       2. 언제깠지 — 기한 지난 것만
       ---------------------------------------------------------- */

    function openItem() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_open_records")) || []; }
        catch (e) { return null; }

        var today = new Date(); today.setHours(0, 0, 0, 0);
        var gone = [];

        recs.forEach(function (r) {
            if (!r || !r.openDate || !r.limitDays) return;
            var open = new Date(r.openDate); open.setHours(0, 0, 0, 0);
            if (isNaN(open.getTime())) return;
            var left = r.limitDays - Math.floor((today - open) / 86400000);
            // 큐레이터(젖병·유모차)가 넣은 칸은 이름 자리가 다를 수 있다 — 'undefined 기한이 지났어요' 가 떴다
            if (left < 0) gone.push(r.name || r.title || r.item || "이름 없는 물건");
        });

        if (!gone.length) return null;

        return { tool: "cube", ico: "bn-cal", label: "언제깠지",
                 text: gone.length === 1
                     ? esc(gone[0]) + " 기한이 지났어요"
                     : esc(gone[0]) + " 외 " + (gone.length - 1) + "개 기한이 지났어요",
                 color: RED, urgent: true };
    }

    /* ==========================================================
       3. 냉동실 — 가장 오래 보관 중인 것
       ---------------------------------------------------------- */

    function cubeItem() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_cube_records")) || []; }
        catch (e) { return null; }

        var live = recs.filter(function (r) { return Number(r.qty) > 0; });
        if (live.length < 2) return null;      // 하나뿐이면 고를 게 없다

        var oldest = null, oldestDays = -1;
        live.forEach(function (r) {
            var made = new Date(r.date + "T00:00:00").getTime();
            if (isNaN(made)) return;
            var d = Math.floor((Date.now() - made) / 86400000);
            if (d > oldestDays) { oldestDays = d; oldest = r; }
        });

        if (!oldest) return null;

        return { tool: "cube", ico: "bn-cube", label: "냉동실",
                 text: esc(oldest.name) + "부터 쓰세요 (보관 " + oldestDays + "일차)",
                 color: PURPLE, urgent: false };
    }

    /* ==========================================================
       4. 바통터치 — 짝이 부탁한 것
       ---------------------------------------------------------- */

    function batonItem() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_baton_records")) || []; }
        catch (e) { return null; }

        var me = (window.auth && window.auth.currentUser && window.auth.currentUser.uid) ||
                 localStorage.getItem("firebase_uid") || "";

        /* 347: '퇴근 완료, 이제 내가 볼게요' 는 알림이다 — '부탁받았어요' 가 아니다 (홈 맨 위에 이미 뜬다)
                장보기는 '장 볼 거 N가지'. 받은 부탁이 없으면 내가 보낸 부탁에 온 답을 */
        var isTake = function (r) { return r.kind === "take" || /이제 내가 볼게요/.test(String(r.text || "")); };
        var short = function (r) {
            return (r.kind === "shop" && Array.isArray(r.items) && r.items.length)
                ? "장 볼 거 " + r.items.length + "가지" : esc(String(r.text || "").slice(0, 18));
        };
        var fresh = function (r) { return typeof window.batonStale !== "function" || !window.batonStale(r); };
        var waiting = recs.filter(function (r) {
            return r && r.status === "requested" && (!r.by || r.by !== me) && !isTake(r);
        });
        if (waiting.length) {
            return { tool: "baton", ico: "bn-baton", label: "바통터치",
                     text: waiting.length === 1 ? "받은 부탁 · " + short(waiting[0]) : "받은 부탁 " + waiting.length + "개",
                     color: PURPLE, urgent: false };
        }
        var mine = recs.filter(function (r) { return r && r.by && r.by === me && fresh(r); });
        var no = mine.filter(function (r) { return r.status === "declined"; })[0];
        if (no) {
            return { tool: "baton", ico: "bn-baton", label: "바통터치",
                     text: esc(String(no.doneRole || "짝꿍")) + "가 지금은 어렵대요 · " + short(no),
                     color: "rgb(214, 74, 90)", urgent: false };
        }
        var done = mine.filter(function (r) { return r.status === "done"; })[0];
        if (done) {
            return { tool: "baton", ico: "bn-baton", label: "바통터치",
                     text: esc(String(done.doneRole || "짝꿍")) + "가 다 했대요 · " + short(done),
                     color: PURPLE, urgent: false };
        }
        return null;
    }

    /* ==========================================================
       모으기
       ---------------------------------------------------------- */

    function gather() {
                var all = [reportItem(), openItem(), feverItem(), cubeItem(), batonItem()]
            .filter(Boolean);

        // 급한 것부터. 그리고 셋까지만.
        // 넷이 넘으면 넷 다 안 읽는다.
        all.sort(function (a, b) { return (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0); });
        return all.slice(0, 3);
    }

    /* ---------- 화면 ---------- */

       function rowHTML(it) {
        // 도구를 여는 게 아니라 바로 그 화면을 여는 항목도 있다
        var go = it.act ? it.act : "window.switchTool('" + it.tool + "')";
        return '<div onclick="' + go + '" ' +
            'style="display:flex; align-items:center; gap:10px; padding:9px 2px; cursor:pointer;">' +
            /* 347: 그림 글자(🌡️ 🏥 🥄 🧊 🔄) 대신 아래 도구 칸과 같은 bn 그림 */
            '<svg class="bn-ico" width="20" height="20" aria-hidden="true" style="flex-shrink:0; color:var(--text-m);"><use href="#' + (it.ico || 'bn-gear') + '"/></svg>' +
            '<span style="font-size:11.5px; font-weight:800; color:var(--text-sub); ' +
                'flex-shrink:0; width:52px;">' + esc(it.label) + '</span>' +
            '<span style="flex:1; min-width:0; font-size:13px; font-weight:800; ' +
                'color:' + it.color + '; line-height:1.45; word-break:keep-all;">' + it.text + '</span>' +
            '<span style="font-size:11px; color:var(--text-sub); flex-shrink:0;">›</span>' +
        '</div>';
    }

    function cardHTML(items) {
        var rows = items.map(rowHTML).join(
            '<div style="height:1px; background:var(--border); opacity:0.55;"></div>');

        /* ⚠️ '지금 챙길 것' 이라는 제목 줄이 통째로 한 줄을 먹어서 카드가 82px 이었다.
              줄 내용이 이미 '언제깠지 · 기한이 지났어요' 라 제목이 없어도 뜻이 통한다.
              한 건일 때는 제목을 빼고, 여러 건일 때만 붙인다. */
        return '<div id="' + CARD_ID + '" ' +
            'style="background:var(--bg-card); border:1px solid var(--border); ' +
            'border-radius:16px; padding:6px 14px; margin-bottom:12px;">' +
            (items.length > 1
                ? '<div style="font-size:11px; font-weight:900; color:var(--text-sub); ' +
                      'letter-spacing:0.3px; margin:6px 0 -2px;">지금 챙길 것 ' + items.length + '건</div>'
                : '') +
            rows +
        '</div>';
    }

    /* ---------- 자리 잡기 ---------- */

    function mount() {
        var box = document.getElementById("tab-toolbox");
        if (!box) return;

        var old = document.getElementById(CARD_ID);
        var items = gather();

        if (!items.length) { if (old) old.remove(); return; }

        var shell = box.firstElementChild || box;

        // 도구 버튼 줄을 찾아 그 앞에 놓는다
        var anchor = document.getElementById("btn-tool-money");
        while (anchor && anchor.parentNode && anchor.parentNode !== shell) anchor = anchor.parentNode;

        var wrap = document.createElement("div");
        wrap.innerHTML = cardHTML(items);
        var el = wrap.firstChild;

        if (old) { old.parentNode.replaceChild(el, old); return; }
        if (anchor && anchor.parentNode === shell) shell.insertBefore(el, anchor);
        else shell.insertBefore(el, shell.firstChild);
    }

    window.refreshToolBrief = mount;

    /* ---------- 시작 ---------- */

    function boot() {
        setTimeout(mount, 1800);
        setTimeout(mount, 4000);
        setInterval(mount, 60000);      // 남은 시간이 줄어드는 게 보이게

        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) setTimeout(mount, 400);
        });

        // 도구를 쓰면 바로 갱신
        ["addFeverRecord", "addOpenRecord", "deleteOpenRecord",
         "addCubeRecord", "useCube", "addQuickBaton", "acceptBaton"].forEach(function (n) {
            var orig = window[n];
            if (typeof orig !== "function" || orig.__brief) return;
            var wrapped = function () {
                var out = orig.apply(this, arguments);
                setTimeout(mount, 250);
                return out;
            };
            wrapped.__brief = true;
            window[n] = wrapped;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.briefDebug = function () {
              var all = { 소아과: reportItem(), 언제깠지: openItem(), 해열제: feverItem(), 냉동실: cubeItem(), 바통터치: batonItem() };
        Object.keys(all).forEach(function (k) {
            var v = all[k];
            console.log("  " + k + ":", v ? (v.urgent ? "🔴 " : "· ") + v.text : "알릴 것 없음");
        });
        console.log("화면에 뜰 개수:", gather().length + "개 (최대 3)");
        console.log("카드 떠 있음:", !!document.getElementById(CARD_ID));
    };
})();
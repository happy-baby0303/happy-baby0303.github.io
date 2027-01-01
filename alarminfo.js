/* ============================================================
   배냇함 — 알림 설정에 '우리 아기 기준' (alarminfo.js)   빌드 341

   알림 설정 창은 '1시간 반 · 2시간 · … · 4시간' 칩만 있었다.
     · 몇 시간으로 해야 하는지 — 우리 아기는 요즘 몇 시간마다 먹는지 — 는 앱에 있는데 안 보였다.
     · 정해 놓고 나면 다음 알림이 언제 오는지 몰랐다. 알림이 와야 '되는구나' 를 알았고,
       안 오면 왜 안 오는지 몰랐다 (기록이 없어서인지, 지난 건지, 꺼진 건지).
     · 졸릴 때 알림은 켜져 있어도 늘 '잠을 사흘 넘게 적으면 시작해요' 였다 — 이미 시작했는데도.
   그래서
     · 칩 아래에 '다음 알림 · 오후 9시 30분 (오후 6시 30분에 먹고 3시간 뒤)' — 칩을 바꾸면 바로 다시 센다
     · '요즘 낮에는 보통 2시간 30분 간격으로 먹었어요 (이유식 포함 · 지난 7일)' — 기록이 모자라면 말하지 않는다
     · 졸릴 때도 같은 칸에 지금 상태 — '다음 알림 · 오후 8시 20분 (오후 8시 30분쯤 밤잠)' · '자는 중이에요' · '사흘 넘게 적으면'
       (바꿀 때 알림의 '다음 알림' 줄도 같은 칸 모양 — index.html #set-next-preview · 날짜는 nextstep.js nextStepWhen)
     · 설정 '알림' 카드에도 한 줄 — '다음 알림 · 오후 9시 30분 맘마' (pushcheck.js careCardHTML 이 부른다)
   셈은 carealarm.js 의 careAlarmPlan 과 sleepwindow.js 의 sleepyGuess 를 그대로 쓴다 (알림을 보내는 쪽과 같은 셈).

   index.html 에서 pushcheck.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__alarmInfo) return;
    window.__alarmInfo = true;

    var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
    var INK = "#4A413C", PURPLE = "#6B63C9";

    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function recs() { try { var l = JSON.parse(get("tosil_tracker_records")) || []; return Array.isArray(l) ? l : []; } catch (e) { return []; } }

    // '14:30' 대신 '오후 2시 30분' (폰 알림 글과 같은 말)
    function clock(ts) {
        var d = new Date(ts), h = d.getHours(), m = d.getMinutes(), hh = h % 12 === 0 ? 12 : h % 12;
        return (h < 12 ? "오전 " : "오후 ") + hh + "시" + (m ? " " + m + "분" : "");
    }
    // 150 → '2시간 반', 160 → '2시간 40분' (10분 단위)
    function soft(m) {
        m = Math.max(0, Math.round(Number(m) / 10) * 10);
        var h = Math.floor(m / 60), r = m % 60;
        return h ? h + "시간" + (r ? (r === 30 ? " 반" : " " + r + "분") : "") : r + "분";
    }
    // 받침 — '3시간이' · '2시간 반이' · '40분이'
    function iGa(w) { var c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? "이" : "가"; }
    function median(a) {
        var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length;
        return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
    }

    /* 요즘 낮에 보통 몇 분 간격이었나 — 지난 7일, 낮(6~21시)에 시작한 간격만, 30분~6시간, 다섯 개가 넘어야.
       맘마는 이유식도 센다 (알림이 '마지막으로 먹은 때' 부터 세니까). 10분 안에 붙은 기록(분유 + 이유식 · 소변 + 대변)은 한 번으로 */
    function usualGap(type) {
        var now = Date.now();
        var ts = recs().filter(function (r) {
            var t = Number(r && r.timestamp);
            return r && r.type === type && t > now - 7 * DAY && t <= now;
        }).map(function (r) { return Number(r.timestamp); }).sort(function (a, b) { return a - b; });
        var ev = [];
        ts.forEach(function (t) { if (!ev.length || t - ev[ev.length - 1] > 10 * MIN) ev.push(t); });
        var gaps = [];
        for (var i = 1; i < ev.length; i++) {
            var h = new Date(ev[i - 1]).getHours(), g = ev[i] - ev[i - 1];
            if (h < 6 || h >= 21) continue;
            if (g >= 30 * MIN && g <= 6 * HOUR) gaps.push(g);
        }
        return gaps.length >= 5 ? median(gaps) / MIN : null;
    }
    window.usualCareGap = usualGap;   // 빌드 348: 넘겨줄 말 · '밖에 있어요' 카드의 다음 맘마 (handnote.js) — 알림과 같은 셈

    function planFor(kind, every) {
        if (typeof window.careAlarmPlan !== "function") return null;
        var over = {}; over[kind] = every;
        var p = window.careAlarmPlan(over);
        return p ? p[kind] : null;
    }

    /* 맘마 · 기저귀 — 다음 알림 줄 */
    function nextLine(kind, every) {
        var word = kind === "feed" ? "맘마" : "기저귀", did = kind === "feed" ? "먹고 " : "갈고 ";
        if (!every) return "끄면 이 폰에는 " + word + " 알림이 오지 않아요";
        var p = planFor(kind, every), now = Date.now();
        if (!p) return word + "를 적으면 그때부터 세요";
        if (now - p.at > 6 * HOUR) return "마지막 기록이 오래돼서 지금은 알리지 않아요 · 새로 적으면 다시 세요";
        if (p.at <= now) { var ago = soft((now - p.from) / MIN); return '<b style="color:' + PURPLE + ';">지금 알릴 때예요</b> · ' + clock(p.from) + "에 " + did + ago + iGa(ago) + " 지났어요"; }
        return '다음 알림 · <b style="color:' + PURPLE + ';">' + clock(p.at) + "</b> (" + clock(p.from) + "에 " + did + soft(every) + " 뒤)";
    }
    function usualLine(kind) {
        var g = usualGap(kind);
        if (!g) return "";
        return "요즘 낮에는 보통 " + soft(g) + " 간격으로 " + (kind === "feed" ? "먹었어요 (이유식 포함 · 지난 7일)" : "갈았어요 (지난 7일)");
    }

    /* 졸릴 때 — 지금 상태 (sleepwindow.js 의 짐작 · carealarm.js 는 그 10분 전에 보낸다) */
    function sleepyLine(on) {
        if (!on) return "끄면 이 폰에는 졸릴 때 알림이 오지 않아요";
        if (get("tosil_sleep_start")) return "지금 자는 중이에요 · 깨면 다시 세요";
        var g = typeof window.sleepyGuess === "function" ? window.sleepyGuess() : null;
        if (!g || !g.at) return "잠을 사흘 넘게 적으면 시작해요";
        var at = g.at - 10 * MIN, now = Date.now(), what = clock(g.at) + "쯤 " + (g.night ? "밤잠" : "낮잠");
        if (at > now) return '다음 알림 · <b style="color:' + PURPLE + ';">' + clock(at) + "</b> (" + what + ")";
        if (now - at <= 15 * MIN) return '<b style="color:' + PURPLE + ';">지금 알릴 때예요</b> (' + what + ")";
        return what + " 때가 지났어요 · 다음에 깨면 다시 세요";
    }

    /* ---------- 알림 설정 창 ---------- */

    function chipMin(id) {
        var v = parseFloat((document.getElementById(id) || {}).value);
        return isNaN(v) || v < 0 ? null : Math.round(v * 60);
    }
    function infoBox(id, after) {
        var el = document.getElementById(id);
        if (el) return el;
        var anchor = document.getElementById(after);
        if (!anchor || !anchor.parentNode) return null;
        el = document.createElement("div");
        el.id = id;
        el.setAttribute("style", "margin-top:10px; padding:10px 12px; border-radius:12px; background:var(--bg-sub); " +
            "font-size:12px; font-weight:700; color:var(--text-s); line-height:1.6; word-break:keep-all;");
        anchor.parentNode.insertBefore(el, anchor.nextSibling);
        return el;
    }
    function paint() {
        [["feed", "set-feed-info", "set-feed-chips", "set-feed-interval"],
         ["diaper", "set-diaper-info", "set-diaper-chips", "set-diaper-interval"]].forEach(function (x) {
            var box = infoBox(x[1], x[2]);
            if (!box) return;
            var u = usualLine(x[0]);
            box.innerHTML = nextLine(x[0], chipMin(x[3])) + (u ? '<div style="font-weight:600; color:var(--text-sub); margin-top:2px;">' + u + "</div>" : "");
        });
        var row = document.getElementById("set-sleepy-row"), sb = infoBox("set-sleepy-info", "set-sleepy-row");
        if (row && sb) sb.innerHTML = sleepyLine(row.getAttribute("data-on") === "1");
    }
    window.refreshAlarmInfo = paint;

    function hook() {
        var orig = window.openTrackerSettings;
        if (typeof orig === "function" && !orig.__ai) {
            var w = function () {
                var out = orig.apply(this, arguments);
                try { paint(); } catch (e) {}
                return out;
            };
            w.__ai = true;
            window.openTrackerSettings = w;
        }
        var tog = window.toggleSleepySetting;
        if (typeof tog === "function" && !tog.__ai) {
            var t = function () { var out = tog.apply(this, arguments); try { paint(); } catch (e) {} return out; };
            t.__ai = true;
            window.toggleSleepySetting = t;
        }
        // 칩을 누르면 (script.js 가 숨은 칸 값을 바꾼 뒤) 다시 센다
        ["set-feed-chips", "set-diaper-chips"].forEach(function (id) {
            var box = document.getElementById(id);
            if (box && !box.__ai) {
                box.__ai = true;
                box.addEventListener("click", function () { setTimeout(function () { try { paint(); } catch (e) {} }, 0); });
            }
        });
    }

    /* ---------- 설정 '알림' 카드 한 줄 (pushcheck.js careCardHTML 이 부른다) ---------- */
    window.careNextSummary = function () {
        var now = Date.now(), list = [];
        var P = typeof window.careAlarmPlan === "function" ? window.careAlarmPlan() : null;
        if (P && P.feed && P.feed.at > now) list.push([P.feed.at, "맘마"]);
        if (P && P.diaper && P.diaper.at > now) list.push([P.diaper.at, "기저귀"]);
        if (get("tosil_sleepy_push") !== "off" && !get("tosil_sleep_start") && typeof window.sleepyGuess === "function") {
            var g = window.sleepyGuess();
            if (g && g.at && g.at - 10 * MIN > now) list.push([g.at - 10 * MIN, g.night ? "밤잠" : "졸릴 때"]);
        }
        list = list.filter(function (x) { return x[0] - now < 12 * HOUR; }).sort(function (a, b) { return a[0] - b[0]; });
        return list.length ? "다음 알림 · " + clock(list[0][0]) + " " + list[0][1] : "";
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
    else hook();

    /* ---------- 점검용 ---------- */
    window.alarmInfoDebug = function () {
        console.log("맘마 보통 간격:", usualGap("feed"), "분 · 기저귀:", usualGap("diaper"), "분");
        console.log("다음:", window.careNextSummary());
    };
})();

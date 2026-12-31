/* ============================================================
   배냇함 — 소아과 진료 브리핑 (visitbrief.js)   빌드 344

   진료실에서 선생님이 묻는 것 — '언제부터 열났어요? 몇 도까지요? 해열제는 언제 뭘 먹였어요?
   잘 먹어요? 소변은 잘 봐요? 다른 증상은요?' — 을 한 장에 모은다.
   예전 브리핑은 열 · 해열제 기록 열 줄을 '⏱️ 14:30 · 38.2℃' 처럼 시각만(날짜 없이) 늘어놨고,
   '글로 복사' 는 마지막 체온 하나와 약 이름 하나뿐이었다. 먹은 양 · 기저귀는 앱에 있는데 안 들어갔다.
   이제
     · 이번 열 — 언제부터 · 가장 높을 때 · 마지막 체온 (열 기록이 24시간 넘게 끊기면 다른 열로 본다)
     · 해열제 — 최근 24시간 몇 번 · 마지막 시각 (약마다) · 그 밖에 먹인 약 (맘마 기록의 약)
     · 증상 — 이번 열 동안 적은 것
     · 최근 24시간 · 지난 7일 하루 평균 — 분유 · 모유 · 이유식 · 소변 기저귀 · 대변 · 잠
       (평소의 60%가 안 되면 '평소보다 적어요' — 판단이 아니라 숫자를 옮길 뿐이다. 앱에 적은 것만 센다)
     · 최근 예방접종 (7일 안) — 접종 뒤 열인지 선생님이 먼저 묻는다
     · 여쭤볼 것 — 진료실에 들어가면 잊는다. 적어 두면 복사 · A4 에 같이 들어간다
   A4 한 장(script.js downloadPediatricianPDF)도 같은 숫자를 쓴다 (window.visitBriefA4Html).

   플레이 스토어 앱(playlite.js)에서는 이 기능이 통째로 닫혀 있다 (의료 기능).
   index.html 에서 script.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
    var Q_KEY = "tosil_visit_q";
    var PURPLE = "#7F77DD", GOLD = "#B07A22", RED = "#D32F2F";

    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function list(k) { try { var v = JSON.parse(get(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function num(v) { return Number(v) || 0; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function pad(n) { return String(n).padStart(2, "0"); }
    function dkey(ts) { var d = new Date(ts); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
    function sod(ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
    function clock(ts) {
        var d = new Date(ts), h = d.getHours(), m = d.getMinutes(), hh = h % 12 === 0 ? 12 : h % 12;
        return (h < 12 ? "오전 " : "오후 ") + hh + "시" + (m ? " " + m + "분" : "");
    }
    // 화면 — '오늘 오후 6시 10분' · '어제 …' · '12월 27일 …'
    function rel(ts, now) {
        var n = Math.round((sod(now) - sod(ts)) / DAY), d = new Date(ts);
        return (n === 0 ? "오늘 " : n === 1 ? "어제 " : (d.getMonth() + 1) + "월 " + d.getDate() + "일 ") + clock(ts);
    }
    // 복사 · A4 — 나중에 읽어도 맞게 날짜로 '12/28 21:20'
    function abs(ts) { var d = new Date(ts); return (d.getMonth() + 1) + "/" + d.getDate() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
    function hm(m) { m = Math.round(m); var h = Math.floor(m / 60), r = m % 60; return h ? h + "시간" + (r ? " " + r + "분" : "") : r + "분"; }
    function temp(v) { var t = num(v); return t ? (Math.round(t * 10) / 10).toFixed(1) + "℃" : ""; }
    function pillName(t) { return t === "red" ? "아세트아미노펜" : (t === "blue" ? "이부프로펜" : ""); }
    function syms(r) {
        if (typeof window.feverSym === "function") return window.feverSym(r && r.symptoms);
        return (Array.isArray(r && r.symptoms) ? r.symptoms : []).join(", ");
    }

    /* ---------- 셈 ---------- */
    function feverPart(now) {
        var fev = list("tosil_fever_records").filter(function (r) { return r && num(r.timestamp) && num(r.timestamp) <= now; })
            .sort(function (a, b) { return num(b.timestamp) - num(a.timestamp); });
        // 이번 열 — 가장 최근 기록에서 거꾸로, 24시간 안쪽으로 이어진 기록 (일주일까지)
        var ep = [];
        if (fev.length && now - num(fev[0].timestamp) < 3 * DAY) {
            ep.push(fev[0]);
            for (var i = 1; i < fev.length; i++) {
                var gap = num(ep[ep.length - 1].timestamp) - num(fev[i].timestamp);
                if (gap < DAY && now - num(fev[i].timestamp) < 7 * DAY) ep.push(fev[i]); else break;
            }
        }
        var temps = ep.filter(function (r) { return num(r.temp) > 0; });
        var fever = null;
        if (temps.length) {
            var max = temps.reduce(function (a, b) { return num(b.temp) > num(a.temp) ? b : a; });
            var hot = temps.filter(function (r) { return num(r.temp) >= 38; });
            fever = {
                from: hot.length ? num(hot[hot.length - 1].timestamp) : 0,          // 38℃를 처음 넘은 기록
                max: { t: num(max.timestamp), v: num(max.temp) },
                last: { t: num(temps[0].timestamp), v: num(temps[0].temp) },
                n: temps.length
            };
        }
        // 해열제 — 최근 24시간 (약마다)
        var pills = [];
        ["red", "blue"].forEach(function (k) {
            var l = fev.filter(function (r) { return r.type === k && now - num(r.timestamp) < DAY; });
            if (l.length) pills.push({ name: pillName(k), n: l.length, last: num(l[0].timestamp) });
        });
        // 증상 — 이번 열 동안 적은 것 (처음 적은 순서)
        var seen = {}, sym = [];
        ep.slice().reverse().forEach(function (r) {
            String(syms(r) || "").split(/,\s*/).forEach(function (s) { s = s.trim(); if (s && !seen[s]) { seen[s] = 1; sym.push(s); } });
        });
        return { fever: fever, pills: pills, sym: sym, recent: fev.slice(0, 10) };
    }

    function medPart(now) {
        var by = {};
        list("tosil_tracker_records").forEach(function (r) {
            if (!r || r.type !== "med" || now - num(r.timestamp) >= DAY || num(r.timestamp) > now) return;
            var n = String(r.subType || "약").trim() || "약";
            if (!by[n]) by[n] = { name: n, n: 0, last: 0 };
            by[n].n++; by[n].last = Math.max(by[n].last, num(r.timestamp));
        });
        return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.last - a.last; });
    }

    var Z = function () { return { m: 0, mn: 0, b: 0, bn: 0, f: 0, fn: 0, d: 0, dp: 0, dc: 0, s: 0 }; };
    function last24(now) {
        var from = now - DAY, c = Z();
        list("tosil_tracker_records").forEach(function (r) {
            var t = num(r && r.timestamp);
            if (!t || t > now) return;
            if (r.type === "sleep") {
                var e = r.endTs ? num(r.endTs) : (num(r.amount) ? t + num(r.amount) * MIN : 0);
                if (!e || e <= t || e - t > 20 * HOUR) return;
                var a = Math.max(t, from), b = Math.min(e, now);
                if (b > a) c.s += (b - a) / MIN;
                return;
            }
            if (t <= from) return;
            var amt = num(r.amount), sub = String(r.subType || "");
            if (r.type === "feed") {
                if (sub.indexOf("모유") > -1) { c.b += amt; c.bn++; }
                else if (sub.indexOf("이유식") > -1 || sub.indexOf("유아식") > -1) { c.f += amt; c.fn++; }
                else { c.m += amt; c.mn++; }
            } else if (r.type === "diaper") {
                c.d++;
                if (sub.indexOf("소변") > -1 || sub === "둘 다") c.dp++;
                if (sub.indexOf("대변") > -1 || sub === "둘 다") c.dc++;
            }
        });
        var ss = num(get("tosil_sleep_start"));            // 지금 자는 중
        if (ss && ss < now) c.s += (now - Math.max(ss, from)) / MIN;
        c.s = Math.round(c.s);
        return c;
    }
    /* 지난 7일(어제까지) 하루 평균 — 종류마다 '적은 날' 로 나눈다 (A4 의 예전 셈과 같다) */
    function usual(now) {
        var days = {};
        try { days = window.DaySum ? (window.DaySum.update(), window.DaySum.all()) : {}; } catch (e) { days = {}; }
        if (!Object.keys(days).length && window.DaySum && window.DaySum.count) days = window.DaySum.count(list("tosil_tracker_records"));
        var keys = [], t0 = sod(now);
        for (var i = 1; i <= 7; i++) keys.push(dkey(t0 - i * DAY + 12 * HOUR));
        var sum = Z(), n = { milk: 0, breast: 0, food: 0, diaper: 0, sleep: 0 };
        keys.forEach(function (k) {
            var v = days[k];
            if (!v) return;
            if (num(v.mn)) { n.milk++; sum.m += num(v.m); sum.mn += num(v.mn); }
            if (num(v.bn)) { n.breast++; sum.b += num(v.b); sum.bn += num(v.bn); }
            if (num(v.fn)) { n.food++; sum.f += num(v.f); sum.fn += num(v.fn); }
            if (num(v.d)) { n.diaper++; sum.d += num(v.d); sum.dp += num(v.dp); sum.dc += num(v.dc); }
            if (num(v.s)) { n.sleep++; sum.s += num(v.s); }
        });
        var avg = function (x, k) { return n[k] ? x / n[k] : 0; };
        return {
            m: avg(sum.m, "milk"), mn: avg(sum.mn, "milk"), b: avg(sum.b, "breast"), bn: avg(sum.bn, "breast"),
            f: avg(sum.f, "food"), fn: avg(sum.fn, "food"), d: avg(sum.d, "diaper"), dp: avg(sum.dp, "diaper"),
            dc: avg(sum.dc, "diaper"), s: avg(sum.s, "sleep"), days: Math.max(n.milk, n.breast, n.food, n.diaper, n.sleep)
        };
    }
    function r10(v) { return Math.round(v / 10) * 10; }
    function times(v) { return Math.round(v) + "번"; }
    function dayRows(now) {
        var c = last24(now), u = usual(now), rows = [];
        /* low — 평소의 60%가 안 된다 (분유는 양, 모유 · 소변은 횟수) · high — 대변이 평소의 두 배 넘게 (세 번 이상) */
        function row(label, cur, us, curTxt, usTxt, low, high) {
            if (!cur && !us) return;
            rows.push({ label: label, now: cur ? curTxt : "없음", usual: us ? usTxt : "-", low: !!low, high: !!high });
        }
        row("분유 · 유축", c.mn, u.mn, c.m + "ml · " + c.mn + "번", r10(u.m) + "ml · " + times(u.mn), u.m && c.m < 0.6 * u.m);
        row("모유", c.bn, u.bn, c.bn + "번" + (c.b ? " · " + c.b + "분" : ""), times(u.bn) + (u.b ? " · " + Math.round(u.b) + "분" : ""), u.bn && c.bn < 0.6 * u.bn);
        row("이유식", c.fn, u.fn, c.fn + "번" + (c.f ? " · " + c.f + "g" : ""), times(u.fn) + (u.f ? " · " + r10(u.f) + "g" : ""));
        row("소변 기저귀", c.dp, u.dp, c.dp + "번", times(u.dp), u.dp && c.dp < 0.6 * u.dp);
        row("대변", c.dc, u.dc, c.dc + "번", times(u.dc), false, c.dc >= 3 && c.dc >= 2 * Math.max(1, u.dc));
        row("잠", c.s, u.s, hm(c.s), hm(u.s));
        return { rows: rows, days: u.days };
    }

    function vaccinePart(now) {
        if (typeof window.vaccineList !== "function") return [];
        var out = [];
        try {
            window.vaccineList().forEach(function (v) {
                if (!v || !v.done || !v.doneAt) return;
                var s = String(v.doneAt), t = /^\d{4}-\d{2}-\d{2}/.test(s) ? new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)).getTime() : num(v.doneAt);
                if (!t) return;
                var ago = Math.round((sod(now) - sod(t)) / DAY);
                if (ago >= 0 && ago <= 7) out.push({ name: v.name || v.id, dose: v.dose || "", t: t, ago: ago });
            });
        } catch (e) {}
        return out.sort(function (a, b) { return b.t - a.t; });
    }

    function basics() {
        var name = get("tosil_babyName") || "우리 아기", birth = get("tosil_startDate"), age = "", ageSub = "";
        if (birth && typeof window.parseLocalDate === "function") {
            var b = window.parseLocalDate(birth);
            if (b && !isNaN(b.getTime())) {
                var d = Math.floor((sod(Date.now()) - b.getTime()) / DAY);
                if (d >= 0) age = d < 62 ? "생후 " + d + "일" : "생후 " + Math.floor(d / 30.436875) + "개월 (" + d + "일)";
            }
        }
        try {
            if (window.BabyAge && window.BabyAge.on && window.BabyAge.on()) {
                var g = window.BabyAge.ga();
                ageSub = window.BabyAge.label() + " · " + g.w + "주" + (g.d ? " " + g.d + "일" : "") + " 출생";
            }
        } catch (e) {}
        var wIn = document.getElementById("report-weight-input"), hIn = document.getElementById("report-height-input");
        var w = (wIn && wIn.value) || get("tosil_latest_weight") || "", h = (hIn && hIn.value) || get("tosil_latest_height") || "";
        if (!w || !h) {
            list("tosil_growth_records").slice().sort(function (a, b) { return String(a.date) < String(b.date) ? 1 : -1; }).forEach(function (g) {
                if (!w && num(g.weight)) w = String(g.weight);
                if (!h && num(g.height)) h = String(g.height);
            });
        }
        return { name: name, age: age, ageSub: ageSub, weight: w, height: h };
    }

    window.visitBrief = function (now) {
        now = now || Date.now();
        var f = feverPart(now), d = dayRows(now);
        return {
            now: now, base: basics(), fever: f.fever, pills: f.pills, sym: f.sym, recent: f.recent,
            meds: medPart(now), day: d.rows, dayN: d.days, vac: vaccinePart(now), q: (get(Q_KEY) || "").trim()
        };
    };

    /* ---------- 화면 ---------- */
    function line(k, v, sub) {
        return '<div style="display:flex; gap:12px; padding:9px 0; border-top:1px dashed var(--border);">' +
            '<div style="width:62px; flex-shrink:0; font-size:12px; font-weight:800; color:var(--text-s);">' + esc(k) + '</div>' +
            '<div style="flex:1; min-width:0; font-size:13px; font-weight:700; color:var(--text-m); line-height:1.55; word-break:keep-all;">' + v +
                (sub ? '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:1px;">' + sub + '</div>' : '') + '</div></div>';
    }
    // 시각은 작은 회색으로 한 덩어리 — 줄이 모자라면 통째로 다음 줄로 (어느 시각이 무엇인지 헷갈리지 않게)
    function small(t) { return ' <span style="font-size:11.5px; font-weight:600; color:var(--text-sub); white-space:nowrap;">' + t + '</span>'; }
    function section(title, sub, inner) {
        return '<div class="box-main" style="border:1px solid var(--border); border-radius:16px; padding:16px 18px 8px; margin-bottom:14px;">' +
            '<div style="font-size:13px; font-weight:900; color:var(--text-m); margin-bottom:' + (sub ? '2px' : '8px') + ';">' + esc(title) + '</div>' +
            (sub ? '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-bottom:8px;">' + esc(sub) + '</div>' : '') + inner + '</div>';
    }
    function feverHtml(b) {
        var out = "";
        if (b.fever) {
            /* 한 줄에 '…부터 · 가장 높을 때 … · 마지막 …' 을 다 넣으니 어느 시각이 무엇인지 헷갈렸다 — 줄마다 하나 */
            var f = b.fever, big = function (v) { return '<b style="color:' + (v >= 38 ? RED : "var(--text-m)") + ';">' + temp(v) + '</b>'; }, ls = [];
            if (f.n === 1) ls.push(big(f.max.v) + small(esc(rel(f.max.t, b.now))));
            else {
                if (f.from) ls.push(esc(rel(f.from, b.now)) + "부터");
                ls.push("가장 높을 때 " + big(f.max.v) + small(esc(rel(f.max.t, b.now))));
                if (f.last.t !== f.max.t) ls.push("마지막 " + temp(f.last.v) + small(esc(rel(f.last.t, b.now))));
            }
            out += line("열", ls.join("<br>"));
        }
        if (b.pills.length) out += line("해열제", b.pills.map(function (p) { return esc(p.name) + " " + p.n + "번" + small("마지막 " + esc(rel(p.last, b.now))); }).join("<br>"), "최근 24시간");
        if (b.sym.length) out += line("증상", esc(b.sym.join(", ")));
        if (b.meds.length) out += line("그 밖의 약", b.meds.map(function (m) { return esc(m.name) + " " + m.n + "번"; }).join(" · "), "최근 24시간 · 맘마 기록에 적은 약");
        return out;
    }
    function dayHtml(b) {
        if (!b.day.length) return "";
        return b.day.map(function (r) {
            var tag = r.low ? ' <span style="font-size:11px; font-weight:800; color:' + GOLD + ';">평소보다 적어요</span>'
                    : (r.high ? ' <span style="font-size:11px; font-weight:800; color:' + GOLD + ';">평소보다 많아요</span>' : '');
            return line(r.label, esc(r.now) + tag, "평소 " + esc(r.usual));
        }).join("");
    }
    function recentHtml(b) {
        if (!b.recent.length) {
            return '<div style="background:#FAF4E6; border:1px dashed #B98A2E; border-radius:12px; padding:16px; text-align:center;">' +
                '<div style="font-size:13.5px; font-weight:800; color:#B98A2E; margin-bottom:4px;">최근에 적은 열 · 해열제 기록이 없어요</div>' +
                '<div style="font-size:12px; font-weight:600; color:#A07722;">영유아 검진 · 예방접종 때도 이 한 장을 보여 드리면 돼요</div></div>';
        }
        return b.recent.map(function (r) {
            var t = num(r.timestamp), p = pillName(r.type), s = syms(r);
            return '<div style="display:flex; justify-content:space-between; gap:10px; padding:9px 0; border-top:1px dashed var(--border);">' +
                '<div style="font-size:12.5px; font-weight:700; color:var(--text-s); white-space:nowrap;">' + esc(rel(t, b.now)) + '</div>' +
                '<div style="text-align:right; min-width:0;">' +
                    (num(r.temp) ? '<span style="font-size:14px; font-weight:900; color:' + (num(r.temp) >= 38 ? RED : "var(--text-m)") + ';">' + temp(r.temp) + '</span>' : '') +
                    (p ? '<div style="font-size:12px; font-weight:800; color:' + (r.type === "red" ? "#C0392B" : PURPLE) + ';">' + p + '</div>' : '') +
                    (s ? '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub);">' + esc(s) + '</div>' : '') +
                '</div></div>';
        }).join("");
    }

    window.openPediatricianReport = function () {
        var body = document.getElementById("modal-dynamic-body");
        if (!body) return;
        var b = window.visitBrief(), base = b.base;
        var sick = !!(b.fever || b.pills.length || b.sym.length);
        var inp = function (id, label, val, unit, w) {
            return '<div style="flex:1; display:flex; align-items:center; background:var(--bg-card); border:1px solid var(--border); border-radius:12px; padding:0 12px;">' +
                '<span style="font-size:12px; color:var(--text-s); font-weight:700; width:' + w + 'px;">' + label + '</span>' +
                '<input type="number" id="' + id + '" value="' + esc(val) + '" placeholder="0.0" step="0.1" inputmode="decimal" style="flex:1; width:100%; border:none; outline:none; background:transparent; padding:12px 0; font-size:15px; font-weight:800; color:var(--text-m); font-family:inherit;">' +
                '<span style="font-size:13px; font-weight:800; color:var(--text-m); margin-left:4px;">' + unit + '</span></div>';
        };
        body.innerHTML =
            '<div style="text-align:center; margin-bottom:20px;">' +
                '<h3 style="margin:0 0 6px; font-size:18px; font-weight:900; color:var(--text-m);">소아과 진료 브리핑</h3>' +
                '<p style="margin:0; font-size:13px; font-weight:600; color:var(--text-s); line-height:1.6; word-break:keep-all;">' +
                    '<b style="color:var(--text-m);">' + esc(base.name) + (base.age ? ' · ' + esc(base.age) : '') + '</b><br>선생님이 물으시는 것을 한 장에 모았어요</p>' +
            '</div>' +
            '<div style="background:var(--bg-sub); border-radius:16px; padding:14px; margin-bottom:14px; border:1px solid var(--border);">' +
                '<div style="font-size:12px; font-weight:800; color:var(--text-m); margin-bottom:10px;">오늘 병원에서 잰 키 · 몸무게 <span style="font-weight:600; color:var(--text-sub);">(안 적어도 돼요)</span></div>' +
                '<div style="display:flex; gap:10px;">' + inp("report-weight-input", "몸무게", base.weight, "kg", 40) + inp("report-height-input", "키", base.height, "cm", 30) + '</div>' +
            '</div>' +
            (sick ? section("이번에 아픈 것", "", feverHtml(b)) : '') +
            (b.day.length ? section("최근 24시간", "괄호 안은 지난 7일 하루 평균 · 앱에 적은 것만 세요", dayHtml(b)) : '') +
            (b.vac.length ? section("최근 예방접종", "", b.vac.map(function (v) {
                return line(v.ago === 0 ? "오늘" : v.ago + "일 전", esc(v.name));   // 이름에 차수가 들어 있다 ('DTaP 3차')
            }).join("")) : '') +
            section("열 · 해열제 기록", b.recent.length ? "최근 10개" : "", recentHtml(b)) +
            '<div style="margin-bottom:16px;">' +
                '<div style="font-size:13px; font-weight:900; color:var(--text-m); margin:4px 2px 8px;">선생님께 여쭤볼 것 <span style="font-size:11.5px; font-weight:600; color:var(--text-sub);">진료실에 들어가면 잊어요</span></div>' +
                '<textarea id="visit-q-input" rows="3" maxlength="300" placeholder="예) 해열제를 먹여도 열이 다시 올라요 · 언제 다시 와야 하나요" ' +
                    'oninput="try{localStorage.setItem(\'' + Q_KEY + '\', this.value)}catch(e){}" ' +
                    'style="width:100%; box-sizing:border-box; border:1px solid var(--border); border-radius:12px; padding:12px; font-family:inherit; font-size:13.5px; font-weight:600; color:var(--text-m); background:var(--bg-card); line-height:1.6; resize:vertical;">' + esc(b.q) + '</textarea>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:10px;">' +
                '<button onclick="window.downloadPediatricianPDF()" style="width:100%; padding:16px; border-radius:16px; background:linear-gradient(135deg, #7F77DD 0%, #6A61CE 100%); color:#FFF; font-weight:900; font-size:15px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">' +
                    'A4 한 장으로 받기' + (function () {
                        if (window.isPremiumUser && window.isPremiumUser()) return '';
                        var first = get('tosil_trial_report') !== 'used';
                        return '<span style="background:rgba(255,255,255,0.22); color:#FFF; padding:4px 8px; border-radius:8px; font-size:10px; font-weight:800; white-space:nowrap;">' + (first ? '처음 한 장 무료' : 'PLUS') + '</span>';
                    })() +
                '</button>' +
                '<button onclick="window.copySymptomMemo()" style="width:100%; padding:16px; border-radius:16px; background:var(--bg-sub); color:#7A6F68; font-weight:800; font-size:14.5px; border:1px solid var(--border); cursor:pointer;">글로 복사하기 (카톡 · 문진표에 붙이기)</button>' +
            '</div>' +
            '<div style="height:20px;"></div>';
        var wrap = document.getElementById("premium-modal");
        if (wrap) wrap.style.display = "flex";
    };

    /* ---------- 글로 (카톡 · 병원 문진표) ---------- */
    function keepInputs() {
        var w = document.getElementById("report-weight-input"), h = document.getElementById("report-height-input");
        try {
            if (w && w.value) localStorage.setItem("tosil_latest_weight", w.value);
            if (h && h.value) localStorage.setItem("tosil_latest_height", h.value);
            var q = document.getElementById("visit-q-input");
            if (q) localStorage.setItem(Q_KEY, q.value);
        } catch (e) {}
    }
    window.visitBriefText = function (b) {
        b = b || window.visitBrief();
        var base = b.base, L = [];
        L.push("[진료 메모] " + base.name + (base.age ? " · " + base.age : "") + (base.weight ? " · 몸무게 " + base.weight + "kg" : "") + (base.height ? " · 키 " + base.height + "cm" : ""));
        if (b.fever) {
            var f = b.fever;
            L.push("- 열: " + (f.from && f.n > 1 ? abs(f.from) + "부터 · " : "") + "최고 " + temp(f.max.v) + " (" + abs(f.max.t) + ")" +
                   (f.last.t !== f.max.t ? " · 마지막 " + temp(f.last.v) + " (" + abs(f.last.t) + ")" : ""));
        }
        if (b.pills.length) L.push("- 해열제 (최근 24시간): " + b.pills.map(function (p) { return p.name + " " + p.n + "번 (마지막 " + abs(p.last) + ")"; }).join(" · "));
        if (b.sym.length) L.push("- 증상: " + b.sym.join(", "));
        if (b.meds.length) L.push("- 그 밖의 약 (최근 24시간): " + b.meds.map(function (m) { return m.name + " " + m.n + "번"; }).join(" · "));
        if (b.day.length) {
            L.push("- 최근 24시간 (괄호는 지난 7일 하루 평균)");
            b.day.forEach(function (r) { L.push("  · " + r.label + ": " + r.now + " (" + r.usual + ")" + (r.low ? " — 평소보다 적음" : r.high ? " — 평소보다 많음" : "")); });
        }
        if (b.vac.length) L.push("- 최근 접종: " + b.vac.map(function (v) { var d = new Date(v.t); return (d.getMonth() + 1) + "/" + d.getDate() + " " + v.name; }).join(" · "));
        if (!b.fever && !b.pills.length && !b.sym.length) L.push("- 최근 열 · 해열제 기록 없음");
        if (b.q) L.push("- 여쭤볼 것: " + b.q.replace(/\s*\n\s*/g, " / "));
        return L.join("\n");
    };
    window.copySymptomMemo = function () {
        keepInputs();
        var text = window.visitBriefText();
        var done = function () { if (typeof window.showToast === "function") window.showToast("진료 메모를 복사했어요. 카톡이나 문진표에 붙여 넣으세요"); };
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
            else { fallback(text); done(); }
        } catch (e) { fallback(text); done(); }
    };
    function fallback(text) {
        try {
            var ta = document.createElement("textarea");
            ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
            document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
        } catch (e) {}
    }

    /* ---------- A4 한 장 (script.js downloadPediatricianPDF 가 부른다) ---------- */
    window.visitBriefKeep = keepInputs;
    window.visitBriefA4Html = function () {
        var b = window.visitBrief(), out = "";
        var th = function (h) { return '<th style="padding:10px 8px;text-align:left;font-weight:800;">' + h + '</th>'; };
        var td = function (v, s) { return '<td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;' + (s || '') + '">' + v + '</td>'; };
        var head = function (t, sub) { return '<div style="font-size:15px;font-weight:900;margin-bottom:11px;">' + esc(t) + (sub ? ' <span style="font-size:11.5px;font-weight:700;color:#A3958A;">' + esc(sub) + '</span>' : '') + '</div>'; };
        if (b.fever || b.pills.length || b.sym.length || b.meds.length) {
            var rows = [];
            if (b.fever) rows.push(["열", (b.fever.from && b.fever.n > 1 ? abs(b.fever.from) + "부터 · " : "") + "최고 <b>" + temp(b.fever.max.v) + "</b> (" + abs(b.fever.max.t) + ")" +
                (b.fever.last.t !== b.fever.max.t ? " · 마지막 " + temp(b.fever.last.v) + " (" + abs(b.fever.last.t) + ")" : "")]);
            if (b.pills.length) rows.push(["해열제 (최근 24시간)", b.pills.map(function (p) { return esc(p.name) + " " + p.n + "번 · 마지막 " + abs(p.last); }).join("<br>")]);
            if (b.sym.length) rows.push(["증상", esc(b.sym.join(", "))]);
            if (b.meds.length) rows.push(["그 밖의 약 (최근 24시간)", b.meds.map(function (m) { return esc(m.name) + " " + m.n + "번"; }).join(" · ")]);
            out += head("이번에 아픈 것") + '<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:26px;">' +
                rows.map(function (r) { return '<tr>' + td(r[0], 'width:150px;font-weight:800;color:#7A6F68;') + td(r[1]) + '</tr>'; }).join("") + '</table>';
        }
        if (b.day.length) {
            out += head("최근 24시간 · 지난 7일 하루 평균", "보호자가 앱에 적은 것만 셈") +
                '<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:26px;"><tr style="background:#F6F2EC;">' + th("항목") + th("최근 24시간") + th("지난 7일 하루 평균") + '</tr>' +
                b.day.map(function (r) {
                    return '<tr>' + td(esc(r.label), 'font-weight:800;') + td(esc(r.now) + (r.low ? ' <span style="color:' + GOLD + ';font-weight:800;">(평소보다 적음)</span>' : (r.high ? ' <span style="color:' + GOLD + ';font-weight:800;">(평소보다 많음)</span>' : '')), r.low || r.high ? 'font-weight:800;' : '') + td(esc(r.usual), 'color:#7A6F68;') + '</tr>';
                }).join("") + '</table>';
        }
        if (b.vac.length) {
            out += head("최근 예방접종") + '<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:26px;">' +
                b.vac.map(function (v) { var d = new Date(v.t); return '<tr>' + td((d.getMonth() + 1) + "/" + d.getDate(), 'width:150px;font-weight:800;color:#7A6F68;') + td(esc(v.name)) + '</tr>'; }).join("") + '</table>';
        }
        if (b.q) out += head("여쭤볼 것") + '<div style="background:#FBF8F3;border:1px solid #EDE6DE;border-radius:12px;padding:14px 16px;font-size:13px;font-weight:700;line-height:1.7;margin-bottom:26px;white-space:pre-wrap;">' + esc(b.q) + '</div>';
        return out;
    };
})();

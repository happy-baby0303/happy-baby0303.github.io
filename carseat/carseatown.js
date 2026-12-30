/* ============================================================
   배냇함 PLUS — 우리 카시트 (carseatown.js)

   carseatguide.js 는 '사기 전' 과 '태울 때' 를 다 덮는다.
   후향/전향, 3분 점검, ADAC, 중고까지.
   빠진 건 '산 다음 3년' 이다.

   카시트는 30~50만원짜리인데, 부모가 제일 크게 묻는
   "이거 언제까지 쓰나" 에 아무도 답을 안 해준다.
   그리고 카시트는 나이가 아니라 키가 기준인데 그걸 모른다.

   ⚠️ 매뉴얼을 우리가 갖지 않는다.
      제조사 설명서는 제조사 저작물이다. 모아서 올리면 안 된다.
      부모가 한 장씩 찍어 올리는 것도 아무도 안 한다.
      대신 설명서에서 '숫자 서너 개' 만 옮겨 적게 한다.
      어깨끈 어느 칸, 뒤보기 몇 cm 까지, 만료 언제 — 실제로 찾는 건 이것뿐이다.

   ⚠️ 우리가 숫자를 정하지 않는다.
      유효기간은 제조사마다 6~10년으로 다르고, 뒤보기 상한도 제품마다 다르다.
      우리가 정하면 틀릴 숫자가 생긴다. 부모가 적고, 우리는 센다.

   ⚠️ 안전 지침은 전부 무료다.
      어깨끈을 어떻게 맞추는지는 무료고,
      '4cm 자랐으니 지금 맞출 때' 라고 세어주는 것이 PLUS다.

   ⚠️ 테스터 문의: "카시트는 검색하면 끝이라 그 기능을 더 안 쓴다".
      산 다음 3년이 진짜인데, 고르기 화면에서 여기로 오는 길이 없었고
      키도 여기에 따로 적어야 해서 홈 성장 기록과 따로 놀았다.
        · 고르기 카드에 '이 카시트 쓰고 있어요' → 바로 여기로 (registerMySeat)
        · 키는 홈 '성장 기록' 에 더 새 값이 있으면 그걸 쓴다 (syncHeight)
        · 홈 '오늘 챙길 것' 이 어깨끈 · 키 한계 · 겨울 패딩을 먼저 말한다 (homefix.js)
          그래서 여기서 키 한계(limitCm)와 이름(title)을 같이 적어 둔다 — 홈은 카시트 목록이 없다
        · 홈에서 누르면 carseat/index.html?go=own 으로 와서 '쓰면서 챙길 것' 의 이 카드가 바로 보인다

   index.html 에서 carseatguide.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY  = "tosil_carseat_own";
    var HOST = "carseat-own";
    var HARNESS_DAYS = 60;          // 이만큼 지나면 어깨끈을 한 번 보시라고 한다
    var HEIGHT_DAYS  = 45;          // 키를 다시 재보시라고 하는 주기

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
    function seats() {
        try { if (typeof carseatData !== "undefined" && carseatData) return carseatData; } catch (e) {}
        return window.carseatData || [];
    }
    function seatById(id) {
        var a = seats();
        for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
        return null;
    }
    function today() {
        var t = new Date();
        return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") +
               "-" + String(t.getDate()).padStart(2, "0");
    }
    function daysSince(k) {
        if (!k) return null;
        var p = String(k).split("-").map(Number);
        if (p.length < 3) return null;
        var d = new Date(p[0], p[1] - 1, p[2]); d.setHours(0, 0, 0, 0);
        var t = new Date(); t.setHours(0, 0, 0, 0);
        return Math.floor((t - d) / 86400000);
    }
    function monthsOld() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var p = String(s).split("-").map(Number);
        if (p.length !== 3) return null;
        var b = new Date(p[0], p[1] - 1, p[2]), t = new Date();
        var m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
        if (t.getDate() < b.getDate()) m--;
        return m < 0 ? 0 : m;
    }

    function own() {
        try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    }
    function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

    /* bodySpec 에서 키 상한을 뽑는다. 14종 중 10종은 나오고 4종은 없다.
       없는 건 부모가 설명서를 보고 적는다. 우리가 지어내지 않는다. */
    function maxCmOf(seat) {
        if (!seat || !seat.bodySpec) return null;
        var all = String(seat.bodySpec).match(/(\d+)\s*cm/g);
        if (!all || !all.length) return null;
        return parseInt(all[all.length - 1], 10) || null;
    }

    /* 337: 제조사 기준(bodySpec)에서 최소 · 최대를 읽는다.
              '40~105cm / 최대 19kg' · '76~150cm / 15개월~12세' · '9개월~12세 / 9~36kg' · '신생아~105cm / 18kg' */
    function specOf(seat) {
        var b = String((seat && seat.bodySpec) || "");
        var cm = b.match(/(\d+)\s*~\s*(\d+)\s*cm/), cmTo = b.match(/~\s*(\d+)\s*cm/);
        var kg = b.match(/(\d+)\s*~\s*(\d+)\s*kg/), kgTo = b.match(/(?:최대|~)\s*(\d+)\s*kg/) || b.match(/(\d+)\s*kg/);
        var mo = b.match(/(\d+)\s*개월\s*~/);
        return { minCm: cm ? +cm[1] : null, maxCm: cm ? +cm[2] : (cmTo ? +cmTo[1] : null),
                 minKg: kg ? +kg[1] : null, maxKg: kg ? +kg[2] : (kgTo ? +kgTo[1] : null),
                 minMo: mo ? +mo[1] : null };
    }
    /* 뒤보기 상한 — 제조사 설명(desc)의 '뒤보기로 105cm까지'. 바구니 카시트는 처음부터 끝까지 뒤보기 */
    function rearMaxOf(seat) {
        if (!seat) return null;
        var m = String(seat.desc || "").match(/뒤보기로\s*(\d+)\s*cm까지/);
        if (m) return +m[1];
        if (seat.age && seat.age.length === 1 && seat.age[0] === "newborn") return specOf(seat).maxCm;
        return null;
    }
    function bothWays(seat) { return !seat || !seat.age || (seat.age.indexOf("newborn") > -1 && seat.age.indexOf("toddler") > -1); }

    /* 337: 언제 닿나 — WHO 성장 곡선(growthref.js — 성장 화면과 같은 표)에서 지금 백분위를 그대로 따라간다.
            ⚠️ 예전엔 이 카드에 적은 키 두 번의 차이로 곧게 늘려 셌다(cmPerMonth). 아기는 갈수록 천천히 자라서
               9개월 아기의 33cm 를 1년 반쯤으로 셌다 (곡선대로면 3년이 넘는다).
            카시트는 실제 나이로 센다 (법 · 안전 기준 — shared/babyage.js 머리말). 표가 다섯 살까지라 그 뒤는 '다섯 살까지는 안 닿아요' */
    function dayKey(k) { var p = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(k || "")); return p ? new Date(+p[1], +p[2] - 1, +p[3]) : null; }
    function dDiff(x, y) { return Math.round((y - x) / 86400000); }
    function sexOf() { var s = ""; try { s = localStorage.getItem("tosil_growth_gender") || ""; } catch (e) {} return (s === "boy" || s === "girl") ? s : ""; }
    function latestRec(kind) {
        var recs = [], best = null;
        try { recs = JSON.parse(localStorage.getItem("tosil_growth_records")) || []; } catch (e) {}
        (Array.isArray(recs) ? recs : []).forEach(function (r) {
            var v = Number(kind === "h" ? (r && r.height) : (r && r.weight)), at = String((r && r.date) || "");
            if (!(v > 0 && v < 200) || !/^\d{4}-\d{2}-\d{2}$/.test(at)) return;
            if (!best || at > best.date) best = { v: v, date: at };
        });
        return best;
    }
    function reach(kind, lim, v, date) {
        var G = window.GrowthRef, sex = sexOf();
        if (!G || !sex || !(v > 0) || !(lim > 0) || !date) return null;
        var b = dayKey(localStorage.getItem("tosil_startDate")), at = dayKey(date), now = new Date(); now.setHours(0, 0, 0, 0);
        if (!b || !at) return null;
        if (v >= lim) return { days: 0, over: true };
        var dAt = dDiff(b, at), dNow = dDiff(b, now);
        if (dAt < 0 || dAt > G.MAX_DAYS || dNow > G.MAX_DAYS) return null;
        var z = G.z(kind, sex, dAt, v);
        if (z === null || !isFinite(z)) return null;
        for (var d = Math.max(dNow, dAt); d <= G.MAX_DAYS; d++) {          // 하루씩 (일주일씩 건너뛰면 '3년' 이 '3년 1개월' 로 밀렸다)
            var x = G.at(kind, sex, d, z);
            if (x !== null && x >= lim) return { days: Math.max(0, d - dNow) };
        }
        return { beyond: true };
    }
    function whenTxt(r) {
        if (!r || r.over) return "";
        if (r.beyond) return "다섯 살까지는 안 닿아요";
        var m = Math.round(r.days / 30.4375);
        if (m < 1) return "한 달 안에 닿아요";
        var d = new Date(); d.setDate(d.getDate() + r.days);
        var span = m >= 12 ? Math.floor(m / 12) + "년" + (m % 12 ? " " + (m % 12) + "개월" : "") : m + "개월";
        return "약 " + span + " 뒤(" + d.getFullYear() + "년 " + (d.getMonth() + 1) + "월쯤) 닿아요";
    }

    /* 337: 앞보기 전용 · 주니어 카시트를 아직 기준이 안 되는 아기에게 —
            베르사픽스(76cm · 15개월부터)를 9개월 72cm 아기로 적어도 '72 / 150cm · 앞으로 78cm 남았어요' 였다 */
    function earlyHTML(o, seat, sp) {
        if (!seat || !seat.age || seat.age.indexOf("newborn") > -1) return "";
        var m = monthsOld(), h = Number(o.height) || 0, wr = latestRec("w"), w = wr ? wr.v : 0, short = false;
        if (sp.minMo && m !== null && m < sp.minMo) short = true;
        if (sp.minCm && h && h < sp.minCm) short = true;
        if (sp.minKg && w && w < sp.minKg) short = true;
        if (!short) return "";
        var need = [sp.minCm ? sp.minCm + "cm" : "", sp.minKg ? sp.minKg + "kg" : "", sp.minMo ? sp.minMo + "개월" : ""].filter(Boolean).join(" · ");
        var now = [m !== null ? m + "개월" : "", h ? h + "cm" : "", w ? w + "kg" : ""].filter(Boolean).join(" · ");
        var junior = seat.age.indexOf("toddler") < 0;
        return '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; padding:15px 16px; margin:4px 0 14px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:' + RED + ';">\u26A0\uFE0F 아직 이 카시트를 쓸 때가 아니에요</div>' +
            '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
                '이 카시트는 제조사 기준으로 <b>' + need + '부터</b>' + (junior ? '' : ' 앞보기로') + ' 써요. ' +
                esc(nm("는")) + ' 지금 <b>' + now + '</b>' + (/(kg|개월)$/.test(now) ? '이에요' : '예요') + '.<br>' +
                (junior ? '그때까지는 <b>하네스가 있는 카시트</b>를 쓰세요.' : '그때까지는 <b>뒤보기 카시트</b>를 쓰세요.') +
            '</div></div>';
    }

    /* ---------- 조작 ---------- */

    window.pickMySeat = function (id) {
        var o = own();
        o.id = (o.id === id) ? "" : id;
        save(o); paintSheet(); paint();
    };
    window.setSeatField = function (f, v) {
        var o = own();
        v = String(v || "").trim();
        if (f === "height" || f === "rearMax") {
            var n = parseInt(v, 10);
            o[f] = (n > 0 && n < 200) ? n : "";
            if (f === "height" && o[f]) {
                o.heightAt = today();
                o.heightFrom = "";
                /* \u26a0\ufe0f 잰 값을 남겨둔다.
                      이게 있어야 '몇 개월 뒤' 를 이 아이의 실제 속도로 셀 수 있다.
                      평균 성장 속도를 지어내면 틀린 달수가 나온다. */
                o.hist = Array.isArray(o.hist) ? o.hist : [];
                if (!o.hist.length || o.hist[o.hist.length - 1].cm !== o[f]) {
                    o.hist.push({ cm: o[f], at: today() });
                    if (o.hist.length > 8) o.hist = o.hist.slice(-8);
                }
            }
        } else o[f] = v;
        save(o); paint();
    };
    /* \u26a0\ufe0f '오늘 맞췄어요' 만 있으면 오늘 맞춘 사람만 쓸 수 있다.
          지난달에 맞췄으면 적을 방법이 없어서 '아직 안 적음' 이 영영 안 없어진다. */
    window.markHarness = function (when) {
        var o = own();
        var v = String(when || "").trim();
        if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
        if (v && daysSince(v) < 0) return;                 // 미래는 안 받는다
        o.harnessAt = v || today();
        o.harnessH = o.height || "";      // 그때 키를 같이 적어둔다
        save(o); paint();
    };
    /* ---------- 키는 홈 '성장 기록' 에서 ----------
       ⚠️ 홈에서 키를 재서 적어도 여기는 몰랐다. '45일 전 기록 · 다시 재보실래요?' 가 계속 떴고
          남은 기간도 옛 키로 셌다. 성장 기록에 더 새 키가 있으면 그걸 쓴다 (잰 날짜도 그대로). */
    function growthLatest() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_growth_records")) || []; } catch (e) {}
        var best = null;
        (Array.isArray(recs) ? recs : []).forEach(function (r) {
            var h = Number(r && r.height), at = String((r && r.date) || "");
            if (!(h > 30 && h < 160) || !/^\d{4}-\d{2}-\d{2}$/.test(at)) return;
            if (!best || at > best.at) best = { cm: h, at: at };
        });
        return best;
    }
    function syncHeight() {
        var g = growthLatest();
        if (!g) return;
        var o = own();
        if (o.heightAt && String(o.heightAt) >= g.at) return;       // 여기 적은 게 더 새것
        var cm = Math.round(g.cm);
        o.height = cm; o.heightAt = g.at; o.heightFrom = "growth";
        o.hist = Array.isArray(o.hist) ? o.hist : [];
        var last = o.hist[o.hist.length - 1];
        if (last && last.at === g.at) last.cm = cm;
        else {
            o.hist.push({ cm: cm, at: g.at });
            if (o.hist.length > 8) o.hist = o.hist.slice(-8);
        }
        save(o);
    }

    /* 홈 '오늘 챙길 것' 이 읽는 것 — 홈에는 카시트 목록(data.js)이 없어서 여기서 적어 둔다 */
    function remember() {
        var o = own();
        var t = seatTitle(o), lim = maxCmOf(seatById(o.id)) || "";
        if (o.title === t && o.limitCm === lim) return;
        o.title = t; o.limitCm = lim;
        save(o);
    }

    function toast(msg) {
        var old = document.getElementById("seat-toast");
        if (old) old.remove();
        var t = document.createElement("div");
        t.id = "seat-toast";
        t.setAttribute("style", "position:fixed; left:50%; bottom:calc(84px + env(safe-area-inset-bottom, 0px)); transform:translateX(-50%); " +
            "width:max-content; max-width:calc(100% - 40px); box-sizing:border-box; background:rgba(43,36,30,0.94); color:#FFFFFF; " +
            "padding:13px 18px; border-radius:14px; font-size:13.5px; font-weight:800; line-height:1.55; text-align:center; " +
            "word-break:keep-all; z-index:100040;");
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(function () { if (t.parentNode) t.remove(); }, 3200);
    }

    /* 날짜 칸 — 글자를 보여 주는 상자 위에 투명한 날짜 칸을 덮는다.
       ⚠️ 빈 <input type=month> 는 '-------' 로, 폭 44px 짜리 date 는 'mn' 처럼 잘려서 고장 난 칸처럼 보였다.
          보냄 시트(shared/handoff.js)의 monthField 와 같은 방식. */
    function ymText(v) {
        var p = String(v || "").split("-");
        return p.length >= 2 ? p[0] + "년 " + Number(p[1]) + "월" : String(v || "");
    }
    function pickField(type, val, label, max, onchange, aria, tall) {
        return '<div style="position:relative; flex-shrink:0; display:inline-flex; align-items:center; gap:6px; ' +
                'padding:' + (tall ? '13px 14px' : '10px 12px') + '; border-radius:' + (tall ? '13px' : '10px') + '; ' +
                'border:1px solid #DCD3C8; background: #FFFFFF; font-size:13px; font-weight:800; ' +
                'color:' + (val && !tall ? DARK : GRAY) + '; white-space:nowrap; cursor:pointer;">' +
                esc(label) + '<span aria-hidden="true" style="font-size:10px; color:' + GRAY + ';">\u25BE</span>' +
                '<input type="' + type + '" value="' + esc(val || "") + '"' + (max ? ' max="' + max + '"' : '') +
                    ' aria-label="' + esc(aria) + '" onchange="' + onchange + '" ' +
                    'style="position:absolute; top:0;right:0;bottom:0;left:0;inset:0; width:100%; height:100%; opacity:0; cursor:pointer; ' +
                    'border:0; margin:0; padding:0; font-size:16px;">' +
            '</div>';
    }

    /* '우리 카시트' 카드 — carseattabs.js 가 그릇(#carseat-own)에서 카드를 꺼내 '쓰면서 챙길 것' 에 바로 놓는다 */
    function ownPanel() {
        var list = document.querySelectorAll('[data-from="' + HOST + '"]');
        for (var i = 0; i < list.length; i++) {
            var hd = list[i].querySelector(".matrix-header");
            if (hd && /우리 카시트/.test(hd.textContent || "")) return list[i];
        }
        var host = document.getElementById(HOST);
        var p = host && host.querySelector(".matrix-panel");
        return (p && p.offsetHeight) ? p : null;
    }
    /* 위에 붙어 있는 머리(제목 · 탭) 아래로 카드 머리가 오게 */
    function scrollToOwn(smooth) {
        var el = ownPanel();
        if (!el || !el.offsetHeight) return false;
        var head = document.querySelector(".app-header");
        var y = el.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) -
                (head ? head.getBoundingClientRect().height : 0) - 12;
        noRestoreUntil = Date.now() + 1500;
        try { window.scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "auto" }); }
        catch (e) { window.scrollTo(0, Math.max(0, y)); }
        return true;
    }
    var noRestoreUntil = 0;      // 이 시각까지는 paint() 의 '스크롤 되돌리기' 를 하지 않는다 (카드로 데려가는 중)

    function showOwn() {
        try { localStorage.setItem("tosil_carseat_tab", "use"); } catch (e) {}
        noRestoreUntil = Date.now() + 1500;
        if (typeof window.switchCarseatTab === "function") { try { window.switchCarseatTab("use"); } catch (e) {} }
        setTimeout(function () { scrollToOwn(true); }, 650);    // 카드를 꺼내 놓는 게(carseattabs.js) 끝난 뒤
    }

    /* 고르기 카드의 '이 카시트 쓰고 있어요' — 고르고 끝이 아니라, 여기서부터 같이 챙긴다 */
    window.registerMySeat = function (id) {
        if (!seatById(id)) return;
        var o = own();
        var had = o.id === id;
        o.id = id;
        if (!o.since) o.since = today();
        save(o);
        paint();
        if (typeof window.refreshCarseatCards === "function") { try { window.refreshCarseatCards(); } catch (e) {} }
        showOwn();
        if (!had) toast("우리 카시트로 적어 뒀어요. 어깨끈 맞출 때 · 키 한계가 다가올 때 홈에서 먼저 알려 드릴게요");
    };
    window.isMySeat = function (id) { return !!id && own().id === id; };
    window.showMySeat = showOwn;

    window.openSeatSheet = function () {
        var old = document.getElementById("seat-sheet");
        if (old) old.remove();
        var w = document.createElement("div");
        w.id = "seat-sheet";
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100030; background: #FFFFFF; " +
            "overflow-y:auto; -webkit-overflow-scrolling:touch;");
        document.body.appendChild(w);
        paintSheet();
    };
    window.closeSeatSheet = function () {
        var el = document.getElementById("seat-sheet");
        if (el) el.remove();
        paint();
    };

    function paintSheet() {
        var w = document.getElementById("seat-sheet");
        if (!w) return;
        var o = own();

        w.innerHTML =
        '<div style="max-width:480px; margin:0 auto; padding:20px 20px 40px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center;">' +
                '<div style="font-size:18px; font-weight:900; color:' + DARK + ';">\uD83D\uDE98 쓰고 계신 카시트</div>' +
                '<span onclick="window.closeSeatSheet()" style="font-size:24px; font-weight:300; ' +
                    'color:' + GRAY + '; cursor:pointer; line-height:1; padding:0 4px;">\u00d7</span>' +
            '</div>' +
            '<div style="margin-top:6px; font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '목록에 없으면 아래 칸에 이름만 적어주셔도 돼요.</div>' +

            '<div style="margin-top:20px; display:flex; flex-direction:column; gap:7px;">' +
                seats().map(function (s) {
                    var on = (o.id === s.id);
                    var cm = maxCmOf(s);
                    return '<div onclick="window.pickMySeat(\'' + s.id + '\')" ' +
                        'style="padding:13px 15px; border-radius:13px; cursor:pointer; ' +
                        (on ? 'background:' + DARK + '; color:#FFFFFF; border:1px solid ' + DARK + ';'
                            : 'background: #FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                        '<div style="font-size:13.5px; font-weight:800;">' +
                            (on ? "\u2713 " : "") + esc(s.brand) + ' ' + esc(s.name) + '</div>' +
                        '<div style="margin-top:2px; font-size:11.5px; font-weight:700; opacity:0.75;">' +
                            esc(s.bodySpec || "") + (cm ? "" : "  \u00b7 키 기준 없음") + '</div>' +
                    '</div>';
                }).join("") +
            '</div>' +

            '<div style="margin-top:20px; font-size:12.5px; font-weight:900; color:' + DARK + '; ' +
                'margin-bottom:7px;">목록에 없나요</div>' +
            '<input value="' + esc(o.name || "") + '" placeholder="예) 조이 스핀 360" ' +
                'onchange="window.setSeatField(\'name\', this.value)" ' +
                'style="width:100%; padding:14px; border-radius:12px; border:1px solid #DCD3C8; ' +
                'background: #FFFFFF; font-size:14px; font-weight:700; color:#4A413C; box-sizing:border-box;">' +

            '<div onclick="window.closeSeatSheet()" style="margin-top:22px; text-align:center; ' +
                'padding:15px; background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                'font-size:14.5px; font-weight:900; cursor:pointer;">다 됐어요</div>' +
        '</div>';
    }

    /* 이 아이의 실제 성장 속도 (cm/월). 두 번 이상 재야 나온다.
       \u26a0\ufe0f 평균값을 쓰지 않는다. 아기마다 크게 다르고, 틀리면
          '몇 개월 뒤' 가 통째로 틀린다. 모르면 안 말하는 게 낫다. */
    function cmPerMonth(o) {
        var h = o.hist;
        if (!Array.isArray(h) || h.length < 2) return null;
        var a = h[0], b = h[h.length - 1];
        var days = daysSince(a.at) - daysSince(b.at);
        var dcm = Number(b.cm) - Number(a.cm);
        if (!(days >= 30) || !(dcm > 0)) return null;      // 한 달은 지나야 의미가 있다
        var v = dcm / (days / 30.4);
        return (v > 0.05 && v < 5) ? v : null;             // 말이 안 되는 값은 버린다
    }

    /* ==========================================================
       계절 — 여름 쿨시트
       겨울 패딩은 실제로 사고가 나는 항목이라 '태우기 전 3분 점검' 첫 줄이 늘 맨 위에서 맡는다 (carseatguide.js)
       ---------------------------------------------------------- */

    function seasonHTML() {
        var m = new Date().getMonth() + 1;

        /* ⚠️ 겨울 패딩은 바로 위 '태우기 전 3분 점검' 첫 줄과 같은 말이었다 (같은 탭 맨 위, 한 화면에 두 번).
              그 카드가 무료 · PLUS 모두에게 늘 맨 위에 있으니 여기서는 빼고, 봤다는 표시도 그 카드가 적는다 (carseatguide.js) */
        if (m >= 11 || m <= 2) return "";
        if (m >= 6 && m <= 8) {
            var o = own(), seat = seatById(o.id);
            var q = (seat ? seat.brand + " " : "") + "정품 쿨시트";
            return '<div style="background:#F2F0FC; border:1px solid #DDD9F5; border-radius:14px; ' +
                'padding:15px 16px; margin-bottom:14px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:#6A61CE; margin-bottom:5px;">' +
                    '\u2600\uFE0F 여름이에요 \u00b7 쿨시트는 순정부터</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.8; ' +
                    'word-break:keep-all;">' +
                    '카시트와 같이 오지 않은 두꺼운 패드는 겨울 외투처럼 <b>하네스를 헐겁게 만들 수 있어요.</b> ' +
                    '아래 <b>쿨시트 사기 전에</b> 카드를 먼저 보세요. ' +
                    '<a href="https://www.google.com/search?q=' + encodeURIComponent(q) + '" ' +
                    'target="_blank" rel="noopener" style="color:#6A61CE; font-weight:800;">' +
                    esc(q) + ' 찾아보기 \u203A</a></div>' +
            '</div>';
        }
        return "";
    }

    /* ==========================================================
       다음 카시트 — 카시트는 두 번 산다
       ---------------------------------------------------------- */

    function nextSeatHTML(o, autoMax, proj, sp) {
        var h = Number(o.height) || 0;
        if (!h || !autoMax) return "";
        var leftCm = autoMax - h;
        /* 337: 예전엔 키 상한까지 40cm 안쪽이면 띄웠다 — 아이스핀(105cm)이면 6개월 아기부터 '다음 카시트 · 주니어 셋' 이었다.
                키 · 몸무게 중 먼저 닿는 쪽이 곡선으로 반년 안일 때. 곡선을 못 쓰면 8cm 안쪽일 때만 */
        var soon = null, byKg = false;
        [["h", proj && proj.h], ["w", proj && proj.w]].forEach(function (x) {
            var r = x[1];
            if (!r || r.beyond) return;
            var d = r.over ? 0 : r.days;
            if (soon === null || d < soon) { soon = d; byKg = x[0] === "w"; }
        });
        var near = leftCm <= 0 || (soon !== null ? soon <= 183 : leftCm <= 8);
        if (!near) return "";

        var v = cmPerMonth(o);
        var when = "";
        if (leftCm <= 0 || soon === 0) when = "지금이 그때예요";
        else if (soon !== null) { var mo = Math.round(soon / 30.4375); when = mo <= 1 ? "한 달쯤 뒤" : "약 " + mo + "개월 뒤"; }
        else if (v) { var mo2 = Math.round(leftCm / v); when = mo2 <= 1 ? "한 달쯤 뒤" : "약 " + mo2 + "개월 뒤"; }

        var seat = seatById(o.id);
        var isJunior = seat && seat.age && seat.age.indexOf("junior") > -1;

        /* 지금 쓰는 게 이미 주니어까지 되면 새로 살 필요가 없다.
           그걸 안 알려주면 앱이 안 사도 될 걸 팔게 된다. */
        if (isJunior) {
            return '<div style="margin-top:16px; background:#EAF7F1; border:1px solid #A7DFC8; ' +
                'border-radius:14px; padding:15px 16px;">' +
                '<div style="font-size:13px; font-weight:900; color:#1F6F52;">' +
                    '\u2705 다음 카시트는 안 사셔도 돼요</div>' +
                '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.75; word-break:keep-all;">' +
                    '쓰고 계신 게 주니어까지 되는 제품이에요. ' +
                    '헤드레스트와 어깨끈 위치만 그때그때 맞춰주시면 돼요.</div>' +
            '</div>';
        }

        var picks = seats().filter(function (x) {
            return x.age && x.age.indexOf("junior") > -1 && x.id !== o.id;
        }).slice(0, 3);

        return '<div style="margin-top:16px; background: #FBF8F3; border:1px solid #EDE6DE; ' +
            'border-radius:14px; padding:15px 16px;">' +
            '<div style="font-size:13px; font-weight:900; color:' + DARK + ';">' +
                '\uD83D\uDD1C 다음 카시트' +
                (when ? ' <span style="font-weight:800; color:' + PURPLE + ';">\u00b7 ' + when + '</span>' : '') +
            '</div>' +
            '<div style="margin-top:5px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' +
                (byKg && sp && sp.maxKg ? '몸무게 상한(' + sp.maxKg + 'kg)에 먼저 닿을 것 같아요. '
                    : (leftCm > 0 ? '키 상한까지 <b>' + leftCm + 'cm</b> 남았어요. ' : '')) +
                '그다음은 <b>주니어 카시트</b>예요. 언제까지 쓰는지는 제품마다 <b>키 기준</b>으로 적혀 있어요.' +
                (when ? '' : '<br><span style="color:' + GRAY + ';">성장 기록에 키와 성별을 적어 두시면 ' +
                          '<b>몇 개월 뒤인지</b>까지 알려드릴게요.</span>') +
            '</div>' +
            '<div style="margin-top:11px;">' +
                picks.map(function (x) {
                    return '<div style="display:flex; justify-content:space-between; align-items:center; ' +
                        'gap:10px; padding:9px 0; border-bottom:1px solid #F6F2EC;">' +
                        '<div style="flex:1; min-width:0; font-size:12.5px; font-weight:800; ' +
                            'color:' + DARK + '; word-break:keep-all;">' +
                            esc(x.brand) + ' ' + esc(x.name) + '</div>' +
                        '<div style="flex-shrink:0; font-size:11px; font-weight:700; color:' + GRAY + ';">' +
                            esc(String(x.bodySpec || "").replace(/[^0-9~cm세]/g, " ").trim().slice(0, 14)) + '</div>' +
                    '</div>';
                }).join("") +
            '</div>' +
            '<div style="margin-top:9px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7;">서두르실 필요는 없어요. <b>키 상한에 닿을 때</b> 사시면 돼요.</div>' +
        '</div>';
    }

    /* ==========================================================
       차를 바꿨을 때 — 몇 년에 한 번이지만 그 순간이 제일 위험하다
       ---------------------------------------------------------- */

    var INSTALL_NOTE = {
        isofix_leg: {
            name: "ISOFIX + 바닥 기둥 (서포트 레그)",
            warn: "새 차 뒷좌석 <b>바닥에 수납함이 있으면 뚜껑 위에 기둥을 세우지 마세요.</b> " +
                  "큰 충돌 때 뚜껑이 부서질 수 있다고 차 \u00b7 카시트 설명서에 나와요."
        },
        isofix_tether: {
            name: "ISOFIX + 탑테더",
            warn: "새 차 뒷좌석 <b>등받이 뒤에 탑테더 고리가 있는지</b> 확인하세요. " +
                  "트렁크 쪽 천장이나 바닥에 있는 차도 있어요."
        },
        isofix_belt: {
            name: "차 안전벨트 (주니어)",
            warn: "아이를 붙잡는 건 <b>차 안전벨트</b>예요. 새 차에서는 어깨띠가 <b>목이 아니라 어깨 가운데</b>를 지나는지, " +
                  "허리띠가 <b>배가 아니라 골반</b>에 걸리는지 먼저 보세요."
        },
        belt: {
            name: "안전벨트 고정",
            warn: "새 차에 <b>ISOFIX 고리가 있는지</b> 보세요. " +
                  "등받이와 방석 사이를 손으로 더듬으면 쇠고리가 잡혀요. 있으면 ISOFIX로 다는 카시트도 고를 수 있어요."
        }
    };

    window.markCarChanged = function () {
        var o = own();
        o.carChangedAt = o.carChangedAt ? "" : today();
        save(o); paint();
    };

    function carChangeHTML(o) {
        var seat = seatById(o.id);
        var ins = (seat && seat.install && seat.install[0]) || "";
        var note = INSTALL_NOTE[ins];

        if (!o.carChangedAt) {
            return '<div onclick="window.markCarChanged()" style="margin-top:12px; ' +
                'display:flex; justify-content:space-between; align-items:center; gap:10px; ' +
                'padding:13px 15px; background: #FBF8F3; border:1px solid #EDE6DE; ' +
                'border-radius:13px; cursor:pointer;">' +
                '<div style="font-size:12.5px; font-weight:800; color:#7A6F68;">' +
                    '\uD83D\uDE97 차를 바꾸셨나요?</div>' +
                '<div style="flex-shrink:0; font-size:12px; font-weight:800; color:' + BLUE + ';">' +
                    '네 \u203A</div>' +
            '</div>';
        }

        return '<div style="margin-top:12px; background:#FFF9E6; border:1px solid #F5E1A4; ' +
            'border-radius:14px; padding:15px 16px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">' +
                '<div style="font-size:13px; font-weight:900; color:' + GOLD + ';">' +
                    '\uD83D\uDE97 차를 바꾸셨다면 이것부터</div>' +
                '<div onclick="window.markCarChanged()" style="flex-shrink:0; font-size:16px; ' +
                    'font-weight:300; color:' + GRAY + '; cursor:pointer; line-height:1;">\u00d7</div>' +
            '</div>' +
            '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.8; word-break:keep-all;">' +
                (note
                    ? '지금 카시트는 <b>' + note.name + '</b> 방식이에요.<br>' + note.warn
                    : '카시트 장착 방식이 새 차에 맞는지 확인하세요.') +
                '<br><br><b>차가 바뀌면 장착도 처음부터 다시예요.</b> ' +
                '아래 <b>태우기 전 3분 점검</b>을 한 번 훑어보세요.' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       PLUS — 우리 카시트
       ---------------------------------------------------------- */

    function seatTitle(o) {
        var s = seatById(o.id);
        if (s) return s.brand + " " + s.name;
        return o.name || "";
    }

    function manualLink(o) {
        var q = seatTitle(o);
        if (!q) return "";
        return "https://www.google.com/search?q=" + encodeURIComponent(q + " 카시트 설명서");
    }

    function bar(now, max) {
        var pct = Math.max(4, Math.min(100, Math.round(now / max * 100)));
        var near = pct >= 90;
        return '<div style="height:9px; background:#F6F2EC; border-radius:5px; overflow:hidden;">' +
            '<div style="width:' + pct + '%; height:100%; border-radius:5px; background:' +
            (near ? RED : PURPLE) + ';"></div></div>';
    }

    function row(label, value, sub, color) {
        return '<div style="padding:14px 0; border-bottom:1px solid #F6F2EC;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">' +
                '<div style="font-size:12.5px; font-weight:800; color:#7A6F68;">' + label + '</div>' +
                '<div style="flex-shrink:0; font-size:14px; font-weight:900; color:' +
                    (color || DARK) + ';">' + value + '</div>' +
            '</div>' +
            (sub ? '<div style="margin-top:5px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                   'line-height:1.65; word-break:keep-all;">' + sub + '</div>' : '') +
        '</div>';
    }

    function ownHTML() {
        var o = own();
        var title = seatTitle(o);

        if (!title) {
            return '<div class="matrix-panel" style="margin-bottom:20px;">' +
                '<div class="matrix-header">우리 카시트</div>' +
                '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                    'margin:-16px 0 16px; line-height:1.75; word-break:keep-all;">' +
                    '쓰고 계신 카시트를 알려주시면 <b>언제까지 쓸 수 있는지</b> 알려드려요. ' +
                    '카시트는 나이가 아니라 <b>키</b>가 기준이라, 개월수만으로는 알 수 없어요.</div>' +
                '<div onclick="window.openSeatSheet()" style="text-align:center; padding:16px; ' +
                    'background:' + DARK + '; color:#FFFFFF; border-radius:14px; ' +
                    'font-size:14.5px; font-weight:900; cursor:pointer;">카시트 알려주기</div>' +
            '</div>';
        }

        var seat = seatById(o.id);
        var autoMax = maxCmOf(seat);
        var sp = specOf(seat);
        var h = Number(o.height) || 0;
        var hAge = daysSince(o.heightAt);
        var rear = Number(o.rearMax) || 0;
        var m = monthsOld();

        var out = '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 카시트</div>' +

            /* 계절 경고는 제일 위. 겨울 패딩은 실제로 사고가 나는 항목이다. */
            '<div style="margin-top:-16px;"></div>' + seasonHTML() +

            '<div style="display:flex; justify-content:space-between; align-items:center; ' +
                'gap:10px; margin:0 0 6px;">' +
                '<div style="font-size:14px; font-weight:900; color:' + DARK + '; min-width:0; ' +
                    'word-break:keep-all;">' + esc(title) + '</div>' +
                '<div onclick="window.openSeatSheet()" style="flex-shrink:0; font-size:12.5px; ' +
                    'font-weight:800; color:' + BLUE + '; cursor:pointer;">고치기</div>' +
            '</div>' +
            (seat ? '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + '; ' +
                    'margin-bottom:14px;">' + esc(seat.bodySpec || "") + '</div>' : '<div style="height:8px;"></div>') +

            '<a href="' + manualLink(o) + '" target="_blank" rel="noopener" ' +
                'style="display:block; text-align:center; padding:12px; background: #FBF8F3; ' +
                'border:1px solid #EDE6DE; border-radius:12px; font-size:12.5px; font-weight:800; ' +
                'color:#7A6F68; text-decoration:none; margin-bottom:6px;">' +
                '\uD83D\uDCD6 설명서 찾기 \u203A</a>' +
            earlyHTML(o, seat, sp);

        /* ── 키 ── */
        out += '<div style="margin-top:14px; font-size:12.5px; font-weight:900; color:' + DARK + '; ' +
            'margin-bottom:8px;">' + esc(nm("의")) + ' 키</div>' +
            '<div style="display:flex; gap:8px; align-items:center; margin-bottom:10px;">' +
                '<input type="number" value="' + (h || "") + '" placeholder="78" ' +
                    'onchange="window.setSeatField(\'height\', this.value)" ' +
                    'style="width:92px; padding:12px; border-radius:11px; border:1px solid #DCD3C8; ' +
                    'background: #FFFFFF; font-size:15px; font-weight:900; color:#4A413C; ' +
                    'text-align:center; box-sizing:border-box;">' +
                '<span style="font-size:13px; font-weight:800; color:#7A6F68;">cm</span>' +
                '<span style="flex:1; text-align:right; font-size:11.5px; font-weight:700; color:' +
                    (hAge !== null && hAge >= HEIGHT_DAYS ? GOLD : GRAY) + ';">' +
                    (hAge === null ? "재보고 적어주세요"
                        : o.heightFrom === "growth"
                            ? "성장 기록 \u00b7 " + (hAge === 0 ? "오늘" : hAge + "일 전") + (hAge >= HEIGHT_DAYS ? " \u00b7 다시 재보실래요?" : "")
                        : hAge === 0 ? "오늘 적으셨어요"
                        : hAge + "일 전 기록" + (hAge >= HEIGHT_DAYS ? " \u00b7 다시 재보실래요?" : "")) +
                '</span>' +
            '</div>';

        var proj = { h: null, w: null };
        var wRec = latestRec("w");
        if (h && autoMax) {
            var leftCm = autoMax - h;
            proj.h = reach("h", autoMax, h, o.heightAt);
            var hLine = whenTxt(proj.h);
            var lin = (!proj.h && leftCm > 0 && leftCm <= 8) ? cmPerMonth(o) : null;   // 곡선을 못 쓸 때 · 가까울 때만 곧게
            out += bar(h, autoMax) +
                '<div style="margin-top:8px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.7; word-break:keep-all;">' +
                    '<b>' + h + " / " + autoMax + 'cm</b> \u00b7 ' +
                    (leftCm <= 0
                        ? '<b style="color:' + RED + ';">키 기준을 넘었어요. 바꾸실 때예요.</b>'
                        : '앞으로 <b>' + leftCm + 'cm</b> 남았어요.' +
                          (hLine ? ' 지금 키 곡선대로면 <b>' + hLine + '</b>.'
                           : lin ? ' <b>약 ' + Math.max(1, Math.round(leftCm / lin)) + '개월</b> 더 써요. ' +
                                   '<span style="color:' + GRAY + '; font-weight:600;">(한 달에 ' + lin.toFixed(1) + 'cm씩 자라고 계세요)</span>'
                           : '')) +
                '</div>';
        } else if (h && !autoMax) {
            out += '<div style="font-size:12px; font-weight:600; color:' + GRAY + '; line-height:1.7; ' +
                'word-break:keep-all;">이 제품은 키 기준이 안 적혀 있어요. ' +
                '<b>설명서에서 상한 키를 보고</b> 아래에 적어주시면 남은 기간을 계산해드려요.</div>';
        }
        /* 337: 몸무게 한도 — 아이스핀 19kg · 블리바 18kg · 바구니 13kg … 예전엔 키만 셌다 */
        if (sp.maxKg && wRec) {
            var leftKg = Math.round((sp.maxKg - wRec.v) * 10) / 10;
            proj.w = reach("w", sp.maxKg, wRec.v, wRec.date);
            var wLine = whenTxt(proj.w);
            out += '<div style="margin-top:9px; font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">' +
                '<b>몸무게 ' + wRec.v + " / " + sp.maxKg + 'kg</b> \u00b7 ' +
                (leftKg <= 0 ? '<b style="color:' + RED + ';">몸무게 기준을 넘었어요. 바꾸실 때예요.</b>'
                             : leftKg + 'kg 남았어요.' + (wLine ? ' 지금 몸무게 곡선대로면 <b>' + wLine + '</b>.' : '')) +
                '</div>';
        }
        if (autoMax || sp.maxKg) {
            var first = "";
            if (proj.h && proj.w && proj.h.days !== undefined && proj.w.days !== undefined && !proj.h.over && !proj.w.over)
                first = proj.h.days <= proj.w.days ? " 지금 곡선대로면 <b>키가 먼저</b> 차요." : " 지금 곡선대로면 <b>몸무게가 먼저</b> 차요.";
            out += '<div style="margin-top:8px; font-size:12px; font-weight:600; color:' + GRAY + '; line-height:1.7; word-break:keep-all;">' +
                '키와 몸무게 중 <b>먼저 닿는 쪽</b>이 이 카시트의 한계예요.' + first + ' ' +
                '머리 위치 기준이 따로 있는 제품도 있으니 <b>설명서</b>를 같이 보세요.' +
                ((h || wRec) && !sexOf() ? '<br>성장 기록에서 성별을 정해 두시면 언제쯤 닿는지도 계산해 드려요.' : '') +
            '</div>';
        }

        /* ── 설명서에서 옮겨 적는 칸 ── */
        out += '<div style="margin-top:18px; background: #FBF8F3; border:1px solid #EDE6DE; ' +
            'border-radius:14px; padding:15px 16px;">' +
            '<div style="font-size:12.5px; font-weight:900; color:' + DARK + ';">' +
                '\uD83D\uDCD6 설명서에서 옮겨 적기</div>' +
            '<div style="margin-top:5px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all; margin-bottom:12px;">' +
                '제품마다 달라서 <b>우리가 정할 수 없는 숫자</b>예요. ' +
                '한 번만 옮겨 적어두시면 다시 설명서를 찾을 일이 없어요.</div>' +

            /* 337: 뒤보기 상한은 양쪽으로 쓰는 카시트만 묻는다 (바구니는 처음부터 끝까지 뒤보기 · 앞보기 전용 · 주니어는 뒤보기가 없다).
                    데이터에 '뒤보기로 105cm까지' 가 있으면 그 숫자를 보여 준다 — 설명서와 다르면 적으신 숫자가 먼저 */
            (bothWays(seat)
                ? '<div style="display:flex; align-items:center; gap:8px; margin-bottom:9px;">' +
                    '<span style="flex:1; font-size:12px; font-weight:800; color:#7A6F68; line-height:1.45;">뒤보기 상한 키' +
                        (rearMaxOf(seat) ? '<br><span style="font-size:11px; font-weight:700; color:' + GRAY + ';">제조사 안내 ' + rearMaxOf(seat) + 'cm</span>' : '') + '</span>' +
                    '<input type="number" value="' + (rear || "") + '" placeholder="' + (rearMaxOf(seat) || 87) + '" ' +
                        'onchange="window.setSeatField(\'rearMax\', this.value)" ' +
                        'style="width:78px; padding:10px; border-radius:10px; border:1px solid #DCD3C8; ' +
                        'background: #FFFFFF; font-size:13.5px; font-weight:800; text-align:center; ' +
                        'box-sizing:border-box;">' +
                    '<span style="font-size:12px; font-weight:800; color:' + GRAY + ';">cm</span>' +
                  '</div>'
                : '') +

            '<div style="display:flex; align-items:center; gap:8px;">' +
                '<span style="flex:1; font-size:12px; font-weight:800; color:#7A6F68;">만료일 (옆면 스티커)</span>' +
                pickField("month", o.expireAt, o.expireAt ? ymText(o.expireAt) : "고르기", "", "window.setSeatField(\'expireAt\', this.value)", "만료일 고르기") +
            '</div>' +
        '</div>';

        /* ── 세어주는 것들 ── */
        out += '<div style="margin-top:16px;">';

        // 뒤보기 — 337: 데이터에 '뒤보기로 105cm까지' 가 있으면 미리 채운다 (적으신 숫자가 먼저). 양쪽으로 쓰는 카시트만
        var rearData = rearMaxOf(seat), rearEff = rear || (bothWays(seat) ? rearData : 0) || 0;
        if (rearEff && h && bothWays(seat)) {
            var rleft = rearEff - h, rr = rleft > 0 ? reach("h", rearEff, h, o.heightAt) : null, rl = whenTxt(rr);
            out += row("뒤보기로 더 쓸 수 있는 키",
                rleft > 0 ? rleft + "cm 남음" : "상한을 넘었어요",
                (rleft > 0
                    ? (rl ? "지금 키 곡선대로면 <b>" + rl + "</b>. " : "") + "<b>더 오래 뒤를 볼수록 안전해요.</b> 다리가 접히는 건 문제가 안 돼요."
                    : "<b>뒤보기 키 한계를 넘었어요.</b> 앞보기로 바꾸거나, 뒤보기 한계가 더 높은 카시트로 바꾸세요.") +
                (!rear && rearData ? " (뒤보기 " + rearData + "cm까지 · 제조사 안내)" : ""),
                rleft > 0 ? GREEN : GOLD);
        } else if (m !== null && m < 15 && bothWays(seat)) {
            /* 337: '앞보기 전환 · 6개월 남음' 이었다 — 15개월에 돌리라는 말처럼 읽혔다 */
            out += row("앞보기로 돌릴 수 있는 때",
                "빨라도 " + (15 - m) + "개월 뒤",
                "i-Size 카시트는 15개월 전에는 앞보기를 할 수 없어요. 그 뒤에도 <b>키 · 몸무게 한계까지 뒤보기</b>로 두라고 미국소아과학회가 권해요. " +
                "위에 뒤보기 상한 키를 적어주시면 얼마나 남았는지 세어드려요.",
                RED);
        }

        // 어깨끈
        var hd = daysSince(o.harnessAt);
        var grew = (o.harnessH && h) ? (h - Number(o.harnessH)) : null;
        /* \u26a0\ufe0f 두 달 만에 20cm 가 자랄 수는 없다.
              카시트를 바꿨거나 잘못 적은 것이다. 그럴 땐 말을 안 한다.
              틀린 숫자를 자신 있게 말하면 나머지 숫자까지 안 믿게 된다.
              (하루 0.15cm = 두 달에 9cm 쯤이 상한선) */
        if (grew !== null && hd !== null && grew > Math.max(4, hd * 0.15)) grew = null;
        out += row("어깨끈 높이 확인",
            hd === null ? "아직 안 적음" : hd + "일 전",
            (hd === null
                ? "아이가 크면 어깨끈을 다시 맞춰야 해요. 맞추신 날을 눌러두세요."
                : (grew !== null && grew > 0 ? "그동안 <b>" + grew + "cm</b> 자랐어요. " : "") +
                  (hd >= HARNESS_DAYS
                      ? "<b>한 번 보실 때가 됐어요.</b> 뒤보기는 어깨와 같거나 조금 아래, 앞보기는 어깨와 같거나 조금 위예요."
                      : "다음에 볼 때는 " + (HARNESS_DAYS - hd) + "일쯤 뒤예요.")),
            hd !== null && hd >= HARNESS_DAYS ? GOLD : "#7A6F68");

        // 유효기간
        if (o.expireAt) {
            var p = String(o.expireAt).split("-");
            var ed = new Date(Number(p[0]), Number(p[1]) - 1, 1);
            var dleft = Math.round((ed - new Date()) / 86400000);
            out += row("유효기간",
                dleft > 0 ? "D-" + dleft : "지났어요",
                dleft > 0
                    ? "<b>중고로 넘기실 때도 이 날짜를 알려주세요.</b>"
                    : "<b>만료된 카시트는 쓰지 마시고 중고로 팔지도 마세요.</b>",
                dleft > 180 ? "#7A6F68" : RED);
        }

        out += '</div>' + nextSeatHTML(o, autoMax, proj, sp) + carChangeHTML(o) +
            '<div style="display:flex; gap:8px; align-items:center; margin-top:14px;">' +
                '<div onclick="window.markHarness()" style="flex:1; text-align:center; ' +
                    'padding:13px; background:#FFFFFF; color:' + DARK + '; border:1.5px solid #DCD3C8; border-radius:13px; ' +
                    'font-size:13.5px; font-weight:900; cursor:pointer;">오늘 어깨끈 맞췄어요</div>' +
                pickField("date", o.harnessAt, "다른 날", today(), "window.markHarness(this.value)", "예전에 맞췄으면 그 날짜를 고르세요", true) +
            '</div>' +

            '<div style="margin-top:11px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '여기 날짜는 배냇함이 대신 챙겨둔 거예요. ' +
                '마지막은 늘 <b>내 카시트 설명서</b>와 <b>내 차 설명서</b>를 따라주세요.</div>' +
        '</div>';

        return out;
    }

    function teaseHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">우리 카시트</div>' +
            '<div style="background:#FFF9E6; border:1px solid #F5E1A4; border-radius:14px; ' +
                'padding:17px 16px; margin-top:-16px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + GOLD + ';">' +
                    '언제까지 쓸 수 있는지 알려드려요</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:' + GOLD + '; ' +
                    'line-height:1.8; word-break:keep-all;">' +
                    '카시트는 나이가 아니라 <b>키</b>가 기준이에요. ' +
                    esc(nm("의")) + ' 키를 넣으면 남은 기간을, ' +
                    '설명서에서 숫자 두 개만 옮겨 적으면 <b>뒤보기 여유와 만료일</b>도 챙겨드려요.<br>' +
                    '어깨끈은 얼마나 자랐는지, <b>다음 카시트는 몇 개월 뒤</b>인지, ' +
                    '겨울엔 패딩\u00b7여름엔 쿨시트까지 <b>때가 되면 먼저</b> 말씀드려요.</div>' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       무료 — 안전은 잠그지 않는다
       ---------------------------------------------------------- */

    function coolHTML() {
        var o = own(), seat = seatById(o.id);
        var brand = seat ? seat.brand : "";
        var q = brand ? (brand + " 정품 쿨시트") : "카시트 순정 쿨시트";

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">쿨시트 · 방한커버 사기 전에</div>' +

            '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; ' +
                'padding:15px 16px; margin:-16px 0 12px; font-size:13px; font-weight:600; ' +
                'color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
                '\u26A0\uFE0F <b>카시트와 같이 오지 않은 용품은 그 카시트와 함께 충돌 시험을 거치지 않았어요.</b> ' +
                '두꺼운 패드는 충돌 때 눌려서 하네스에 여유가 생길 수 있어요. ' +
                '두꺼운 외투를 벗기고 태우라는 것과 <b>같은 이유</b>예요.</div>' +

            '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.8; ' +
                'word-break:keep-all; margin-bottom:12px;">' +
                '\u2705 <b>' + (brand ? esc(brand) + ' 순정' : '먼저 순정') + '부터 찾아보세요.</b> ' +
                '그 카시트 제조사가 낸 용품은 그 카시트에 쓰라고 나온 거예요.</div>' +

            '<a href="https://www.google.com/search?q=' + encodeURIComponent(q) + '" ' +
                'target="_blank" rel="noopener" style="display:block; text-align:center; padding:13px; ' +
                'background: #FBF8F3; border:1px solid #EDE6DE; border-radius:12px; ' +
                'font-size:12.5px; font-weight:800; color:#7A6F68; text-decoration:none; ' +
                'margin-bottom:14px;">' + esc(q) + ' 찾아보기 \u203A</a>' +

            '<div style="font-size:12.5px; font-weight:900; color:' + DARK + '; margin-bottom:7px;">' +
                '순정이 없어서 다른 걸 사셨다면, 깔고 나서 이 셋을 보세요</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.9; ' +
                'word-break:keep-all;">' +
                '\u2460 버클이 <b>딸깍 소리 나게 끝까지</b> 채워지나<br>' +
                '\u2461 채운 뒤 쇄골에서 하네스가 <b>손가락에 집히나</b> (집히면 헐거운 거예요)<br>' +
                '\u2462 어깨끈 구멍 위치가 <b>원래 자리와 같나</b>' +
            '</div>' +
            '<div style="margin-top:11px; font-size:12px; font-weight:800; color:' + RED + '; ' +
                'line-height:1.7;">하나라도 아니면 쓰지 마세요.</div>' +
        '</div>';
    }

    function carRideHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">차에서 뭘 쥐여줄까</div>' +

            '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; ' +
                'padding:15px 16px; margin:-16px 0 12px;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + RED + '; margin-bottom:6px;">' +
                    '\uD83D\uDEA8 운전 중에는 먹이지 마세요</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.8; ' +
                    'word-break:keep-all;">' +
                    '운전하면서는 아이를 제대로 볼 수 없어서 <b>사레가 들려도 바로 돌볼 수 없어요.</b><br>' +
                    '배고파서 우는 거면 <b>차를 세우고</b> 먹이세요.</div>' +
            '</div>' +

            /* 여기 있던 '놀이 탭에 카시트에서 버티는 것들을 모아뒀어요 ›' 는 장난감 큐레이터로 갔다.
               거기 '식당·카시트' 테마에는 플라스틱 사운드북 · 운전 핸들이 있어서 바로 위 말과 반대였다. 그래서 뺐다. */
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.8; ' +
                'word-break:keep-all;">' +
                '\u26A0\uFE0F 급정거 \u00b7 충돌 때 <b>단단한 물건은 날아올 수 있어요.</b> ' +
                '플라스틱 사운드북, 태블릿 거치대는 빼세요. ' +
                '천 책, 헝겊 인형, 말랑한 치발기처럼 <b>천이나 말랑한 것</b>만 손에 쥐여 주세요.</div>' +
        '</div>';
    }

    function crashHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            /* ⚠️ carseatcrash.js 에도 '사고가 났다면' 카드가 있다 (바꿔야 하나를 다섯 가지로 묻는 것).
                  같은 탭에 같은 제목이 두 번 뜨고 있었다. 여긴 '그 다음에 할 일' 이라 이름을 나눈다. */
            '<div class="matrix-header">사고 뒤에 챙길 것</div>' +
            '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.8; ' +
                'margin:-16px 0 12px; word-break:keep-all;">' +
                '\u26A0\uFE0F <b>가벼운 접촉사고라도 카시트는 교체 대상일 수 있어요.</b> ' +
                '겉이 멀쩡해도 안쪽이 상했을 수 있어요.<br>' +
                '바꿔야 하는지는 <b>\uD83D\uDEA8 사고가 났다면</b> 카드에서 다섯 가지로 확인하세요.</div>' +

            '<div style="background: #FBF8F3; border:1px solid #EDE6DE; border-radius:14px; ' +
                'padding:15px 16px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:2; word-break:keep-all;">' +
                '\u25A1 카시트 사진을 찍어두세요 <b>(장착된 그대로)</b><br>' +
                '\u25A1 사고 접수 번호를 적어두세요<br>' +
                '\u25A1 보험사에 <b>카시트 교체 청구가 되는지</b> 물어보세요<br>' +
                '\u25A1 제조사 고객센터에 사고 사실을 알리세요<br>' +
                '\u25A1 바꾸기로 했다면 그 카시트는 <b>다시 쓰지도, 중고로 팔지도 마세요</b>' +
            '</div>' +

            '<div style="margin-top:11px; font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '보상 여부는 보험사와 약관이 정해요. ' +
                '여기에는 <b>물어볼 것만</b> 적어 두었어요.</div>' +
        '</div>';
    }

    function washHTML() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">토했을 때</div>' +
            '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.8; ' +
                'margin:-16px 0 12px; word-break:keep-all;">' +
                /* 280: '하네스에 세제를 쓰지 마세요' — 치코 · 그라코 · 브라이텍스는 순한 비누와 물로 겉을 닦으라고 한다.
                        안 되는 건 담그기 · 세탁기 · 표백제 같은 센 세제 (끈이 약해질 수 있다) */
                '<b>하네스는 담그거나 세탁기에 넣지 마세요.</b> 물에 담그거나 표백제 같은 센 세제를 쓰면 끈이 약해질 수 있다고 제조사들이 안내해요. ' +
                '충돌 때 아이를 붙잡아야 하는 그 끈이에요.</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; line-height:2; ' +
                'word-break:keep-all;">' +
                '\u2705 하네스는 젖은 천으로 <b>겉만 닦기</b> (순한 비누를 허락하는 제품도 있어요 \u00b7 설명서 확인)<br>' +
                '\u274C 하네스 담그기 \u00b7 세탁기 \u00b7 표백제 \u00b7 센 세제 \u00b7 건조기<br>' +
                '\u2705 커버는 분리해서 세탁 (방법은 설명서 확인)' +
            '</div>' +
        '</div>';
    }

    /* ---------- 자리 ---------- */

    function paint() {
        var host = document.getElementById(HOST);
        if (!host) return;
        /* ⚠️ 카드를 통째로 다시 그리면 높이가 잠깐 0이 되면서 화면이 위로 튄다.
              '오늘 봤어요' 를 누를 때마다 스크롤이 날아가서 다시 내려와야 했다. */
        var _y = window.scrollY || window.pageYOffset || 0;
        try { syncHeight(); remember(); } catch (e) {}
        host.innerHTML = (isPlus() ? ownHTML() : teaseHTML()) +
                         coolHTML() + carRideHTML() + crashHTML() + washHTML();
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
                if (stop || n++ > 13 || Date.now() < noRestoreUntil || Date.now() < (window.__curLandUntil || 0)) return;   // 링크로 연 카드로 데려가는 중
                if (Math.abs((window.scrollY || 0) - _y) > 8) window.scrollTo(0, _y);
                setTimeout(tick, 60);
            };
            tick();
        })();

    }
    window.refreshCarseatOwn = paint;

    function mount() {
        var ex = document.getElementById(HOST);
        if (ex) { if (!ex.firstChild) paint(); return; }          // index.html 이 '쓰면서 챙길 것' 안에 박아 둔 자리
        var anchor = document.getElementById("carseat-guide") ||
                     document.querySelector(".matrix-panel");
        if (!anchor || !anchor.parentNode) return;
        var box = document.createElement("div");
        box.id = HOST;
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
        paint();
    }

    var GO_OWN = /[?&]go=own(&|$)/.test(location.search || "");
    if (GO_OWN) { try { localStorage.setItem("tosil_carseat_tab", "use"); } catch (e) {} }   // carseattabs.js 가 읽기 전에

    function boot() {
        if (GO_OWN) {
            var tries = 0;
            var go = setInterval(function () {
                var el = ownPanel();
                if (el && el.getAttribute("data-from")) { clearInterval(go); setTimeout(function () { scrollToOwn(false); }, 400); }
                else if (++tries > 40) { clearInterval(go); scrollToOwn(false); }
            }, 150);
        }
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

    window.carseatOwnDebug = function () {
        var o = own(), seat = seatById(o.id);
        console.log("PLUS:", isPlus(), "· 개월수:", monthsOld());
        console.log("등록한 카시트:", seatTitle(o) || "없음");
        console.log("데이터의 키 상한:", seat ? (maxCmOf(seat) || "없음 (설명서에서 적어야 함)") : "-");
        console.log("아기 키:", o.height || "없음",
                    o.heightAt ? "(" + daysSince(o.heightAt) + "일 전 기록)" : "");
        console.log("뒤보기 상한(적어둔 것):", o.rearMax || "없음");
        console.log("만료일(적어둔 것):", o.expireAt || "없음");
        console.log("어깨끈 마지막 확인:", o.harnessAt || "없음",
                    o.harnessH ? "(그때 키 " + o.harnessH + "cm)" : "");
        console.log("성장 속도:", (function () { var v = cmPerMonth(o); return v ? v.toFixed(2) + "cm/월" : "잰 값이 두 번 이상 있어야 나옴"; })());
        console.log("키 기록:", (o.hist || []).map(function (x) { return x.at + " " + x.cm + "cm"; }).join(" \u2192 ") || "없음");
        console.log("이번 달 계절 안내:", (function () { var m = new Date().getMonth() + 1; return (m >= 11 || m <= 2) ? "겨울 패딩" : (m >= 6 && m <= 8) ? "여름 쿨시트" : "없음"; })());
        console.log("차 바꿈 표시:", own().carChangedAt || "꺼짐");
        console.log("키 상한이 데이터에 있는 제품:",
            seats().filter(function (s) { return maxCmOf(s); }).length + " / " + seats().length);
        console.log("붙었나:", !!document.getElementById(HOST));
    };
})();
/* ============================================================
   배냇함 — 예방접종 일정 (vaccine.js)

   다른 육아앱엔 다 있는데 이 앱에만 없었다.
   infopick.js 는 "다음 접종까지 며칠" 을 띄우려고 vacSoon 을 읽는데,
   그 값을 만들어주는 곳이 어디에도 없었다. 이 파일이 그걸 만든다.

   ⚠️ 우리가 정하는 게 아니다.
      질병관리청 표준예방접종일정표(국가예방접종·NIP)를 그대로 옮긴다.
      시기를 우리가 계산해서 바꾸지 않는다.

   ⚠️ "맞아야 한다" 고 말하지 않는다.
      아이마다 사정이 다르고, 정하는 건 소아과다.
      우리는 "표준일정상 이때쯤" 까지만 말하고 확인은 병원에 맡긴다.

   ⚠️ 지나간 접종을 빨간색으로 만들지 않는다.
      늦은 접종은 흔하고, 늦었다고 겁주면 부모가 앱을 닫는다.
      지난 건 조용히 회색으로 두고, 체크만 할 수 있게 둔다.

   왜 이 앱이 이걸 제일 잘할 수 있나
     다른 앱은 일정만 알려주고 끝난다.
     배냇함은 접종 다음에 오는 것까지 갖고 있다.

       D-7 알림  →  당일  →  접종 후 48시간 열 지켜보기
                            →  열나면 해열제 안전장치(feverguard)
                            →  이틀 가면 진료 브리핑(emergency119)

   index.html 에서 feverguard.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY   = "tosil_vaccines";        // { 접종id: "2026-09-12" }
    var TKEY  = "tosil_vaccines_t";      // { 접종id: 마지막으로 누른 시각 } — 두 폰 중 나중에 누른 쪽이 이긴다
    var CARD  = "home-vaccine-card";
    var DAY   = 86400000;

    var PURPLE = "#7F77DD";
    var GOLD   = "#B98A2E";
    var INK_S  = "#7A6F68";

    /* ==========================================================
       ⭐ 질병관리청 표준예방접종일정표 — 만 2세까지
          months = 권장 시작 월령. 바꾸려면 반드시 고시를 확인할 것.
       ========================================================== */

    var SCHEDULE = [
        { id: "bcg",     months: 0,  name: "BCG (결핵)",        dose: "1회",   note: "생후 4주 이내" },
        { id: "hepb1",   months: 0,  name: "B형간염 1차",        dose: "1/3",   note: "출생 직후" },
        { id: "hepb2",   months: 1,  name: "B형간염 2차",        dose: "2/3",   note: "" },

        { id: "dtap1",   months: 2,  name: "DTaP 1차",          dose: "1/5",   note: "디프테리아·파상풍·백일해" },
        { id: "ipv1",    months: 2,  name: "폴리오 1차",         dose: "1/4",   note: "" },
        { id: "hib1",    months: 2,  name: "Hib 1차",           dose: "1/4",   note: "뇌수막염" },
        { id: "pcv1",    months: 2,  name: "폐렴구균 1차",       dose: "1/4",   note: "" },
        { id: "rv1",     months: 2,  name: "로타바이러스 1차",    dose: "1/2~3", note: "먹는 백신" },

        { id: "dtap2",   months: 4,  name: "DTaP 2차",          dose: "2/5",   note: "" },
        { id: "ipv2",    months: 4,  name: "폴리오 2차",         dose: "2/4",   note: "" },
        { id: "hib2",    months: 4,  name: "Hib 2차",           dose: "2/4",   note: "" },
        { id: "pcv2",    months: 4,  name: "폐렴구균 2차",       dose: "2/4",   note: "" },
        { id: "rv2",     months: 4,  name: "로타바이러스 2차",    dose: "2/2~3", note: "" },

        { id: "dtap3",   months: 6,  name: "DTaP 3차",          dose: "3/5",   note: "" },
        { id: "hepb3",   months: 6,  name: "B형간염 3차",        dose: "3/3",   note: "" },
        { id: "hib3",    months: 6,  name: "Hib 3차",           dose: "3/4",   note: "" },
        { id: "pcv3",    months: 6,  name: "폐렴구균 3차",       dose: "3/4",   note: "" },
        { id: "ipv3",    months: 6,  name: "폴리오 3차",         dose: "3/4",   note: "6~18개월 사이" },
        { id: "rv3",     months: 6,  name: "로타바이러스 3차",    dose: "3/3",   note: "로타텍만 해당" },
        { id: "flu1",    months: 6,  name: "인플루엔자",         dose: "매년",  note: "생후 6개월부터, 해마다" },

        { id: "mmr1",    months: 12, name: "MMR 1차",           dose: "1/2",   note: "홍역·볼거리·풍진" },
        { id: "var1",    months: 12, name: "수두",              dose: "1회",   note: "" },
        { id: "hib4",    months: 12, name: "Hib 4차",           dose: "4/4",   note: "12~15개월" },
        { id: "pcv4",    months: 12, name: "폐렴구균 4차",       dose: "4/4",   note: "12~15개월" },
        { id: "hepa1",   months: 12, name: "A형간염 1차",        dose: "1/2",   note: "12~23개월" },
        { id: "je1",     months: 12, name: "일본뇌염 1차",       dose: "1/2~3", note: "12~23개월" },
        { id: "je2",     months: 13, name: "일본뇌염 2차",       dose: "2/2~3", note: "불활성화 백신: 1차 뒤 7~30일" },

        { id: "dtap4",   months: 15, name: "DTaP 4차",          dose: "4/5",   note: "15~18개월" },
        { id: "hepa2",   months: 18, name: "A형간염 2차",        dose: "2/2",   note: "1차 뒤 6~12개월" }
    ];

    /* ---------- 작은 도구 ---------- */

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function pad(n) { return String(n).padStart(2, "0"); }
    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }

    function birth() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var p = String(s).split("-");
        var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        return isNaN(d.getTime()) ? null : d;
    }

    function todayStart() {
        var d = new Date(); d.setHours(0, 0, 0, 0);
        return d;
    }

    function keyOf(d) {
        return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }

    // 태어난 날 + N개월. 말일이 넘치면 그 달 마지막 날로 당긴다.
    function plusMonths(d, n) {
        var y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate();
        var last = new Date(y, m + 1, 0).getDate();
        return new Date(y, m, Math.min(day, last));
    }

    /* ---------- 맞은 기록 ---------- */

    function done() {
        try {
            var v = JSON.parse(localStorage.getItem(KEY));
            return (v && typeof v === "object" && !Array.isArray(v)) ? v : {};
        } catch (e) { return {}; }
    }

    function saveDone(o) {
        try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
        sync();
    }

    function edits() {
        try {
            var v = JSON.parse(localStorage.getItem(TKEY));
            return (v && typeof v === "object" && !Array.isArray(v)) ? v : {};
        } catch (e) { return {}; }
    }
    function saveEdits(o) {
        try { localStorage.setItem(TKEY, JSON.stringify(o)); } catch (e) {}
    }

    window.toggleVaccine = function (id) {
        var o = done();
        if (o[id]) delete o[id];
        else o[id] = keyOf(new Date());
        var te = edits(); te[id] = Date.now(); saveEdits(te);   // 누른 시각
        saveDone(o);
        paint();
        mount();
        /* ⚠️ 일정표를 연 채로 눌러도 체크 표시가 안 바뀌었다 (닫았다 다시 열어야 보였다).
              제자리에서 다시 그린다. 보던 자리(스크롤)는 그대로. */
        var sh = document.getElementById("vaccine-sheet");
        if (sh && sh.firstElementChild) {
            var top = sh.firstElementChild.scrollTop;
            window.openVaccineSheet();
            var sh2 = document.getElementById("vaccine-sheet");
            if (sh2 && sh2.firstElementChild) sh2.firstElementChild.scrollTop = top;
        }
        toast(o[id] ? "맞은 것으로 표시했어요" : "표시를 지웠어요");
    };

    /* ---------- 가족과 함께 보기 ----------
       접종은 부부 둘 다 알아야 하는 일이다.
       다른 동기화 파일들과 같은 모양을 쓴다. -------- */

    function ref() {
        var code = localStorage.getItem("family_sync_code");
        if (!code || !window.db || typeof window.doc !== "function") return null;
        return window.doc(window.db, "settings_" + code + (window.currentBabySuffix || ""), "vaccines");
    }

    function sync() {
        var r = ref();
        if (!r || typeof window.setDoc !== "function") return;
        /* ⚠️ { merge: true } 로 올렸다. 그러면 서버 목록(list)에서 지운 칸이 안 지워진다.
              체크를 풀어도 서버엔 남아 있다가 다음 동기화 때 되살아나서,
              가족 연동을 켠 집은 한 번 누른 접종을 영영 못 풀었다.
              통째로 올리고, 칸마다 '마지막으로 누른 시각'(t) 을 같이 올려서 나중에 누른 쪽이 이긴다. */
        try {
            var pr = window.setDoc(r, { list: done(), t: edits(), at: Date.now() });
            if (pr && pr.catch) pr.catch(function () {});
        }
        catch (e) {}
    }

    var unsub = null, repush = null;
    function watch() {
        var r = ref();
        if (!r || typeof window.onSnapshot !== "function") return;
        if (unsub) { try { unsub(); } catch (e) {} }
        var u = window.onSnapshot(r, function (snap) {
            if (!snap.exists()) return;
            var data = snap.data() || {};
            var remote = data.list || {}, rt = data.t || {};
            var local = done(), lt = edits(), merged = {}, mt = {};
            Object.keys(local).concat(Object.keys(remote), Object.keys(lt), Object.keys(rt)).forEach(function (k) {
                if (k in mt) return;
                var a = Number(lt[k]) || 0, b = Number(rt[k]) || 0;
                if (!a && !b) {
                    // 예전 기록(누른 시각 없음) — 둘 중 하나라도 맞았으면 맞은 것, 날짜는 먼저 적은 날
                    var x = local[k], y = remote[k];
                    var v = (x && y) ? (x <= y ? x : y) : (x || y);
                    if (v) merged[k] = v;
                    mt[k] = 0;
                    return;
                }
                if (a >= b) { if (local[k]) merged[k] = local[k]; mt[k] = a; }
                else        { if (remote[k]) merged[k] = remote[k]; mt[k] = b; }
            });

            // 이 폰에서 더 나중에 누른 게 있으면(짝꿍 폰이 옛 목록으로 덮었으면) 다시 올린다
            var needPush = Object.keys(mt).some(function (k) { return (Number(mt[k]) || 0) > (Number(rt[k]) || 0); });
            if (needPush) { clearTimeout(repush); repush = setTimeout(sync, 1500); }

            if (JSON.stringify(merged) === JSON.stringify(local) && JSON.stringify(mt) === JSON.stringify(lt)) return;
            try {
                localStorage.setItem(KEY, JSON.stringify(merged));
                localStorage.setItem(TKEY, JSON.stringify(mt));
            } catch (e) {}
            paint(); mount();
        }, function () {});
        unsub = (typeof window.addLiveListener === "function") ? window.addLiveListener(u) : u;
    }

    /* ==========================================================
       계산 — 각 접종의 권장일과 남은 날
       ========================================================== */

    window.vaccineList = function () {
        var b = birth();
        if (!b) return [];
        var d = done();
        var t = todayStart().getTime();

        return SCHEDULE.map(function (v) {
            var at = plusMonths(b, v.months);
            var left = Math.round((at.getTime() - t) / DAY);
            return {
                id: v.id, name: v.name, dose: v.dose, note: v.note,
                months: v.months,
                at: keyOf(at),
                left: left,
                done: !!d[v.id],
                doneAt: d[v.id] || null
            };
        });
    };

    /* ⚠️ 예전엔 '아직 안 온 것' 을 먼저 골랐다.
          그래서 6개월 접종이 9일 지났는데도 "다음은 MMR 1차 · D-172" 라고 떴다.
          부모가 지금 해야 할 일은 172일 뒤가 아니라 9일 지난 그거다.

          지난 것부터 본다. 단, 60일 넘게 지난 건 안 센다 —
          그건 이미 병원에서 정리했거나 체크를 안 한 것이고,
          몇 달 된 걸 계속 들이밀면 그냥 무시하게 된다. */
    window.nextVaccine = function () {
        var list = window.vaccineList().filter(function (v) { return !v.done; });
        if (!list.length) return null;

        var late = list.filter(function (v) { return v.left < 0 && v.left >= -60; });
        if (late.length) {
            late.sort(function (a, b) { return b.left - a.left; });   // 가장 최근에 지난 것
            return late[0];
        }

        var future = list.filter(function (v) { return v.left >= 0; });
        if (future.length) {
            future.sort(function (a, b) { return a.left - b.left; });
            return future[0];
        }

        list.sort(function (a, b) { return b.left - a.left; });
        return list[0];
    };

    /* infopick.js 가 읽으려던 값. 이제 진짜로 만들어준다. */
    Object.defineProperty(window, "vacSoon", {
        configurable: true,
        get: function () {
            // '다음 접종까지 며칠' — 지난 것 말고, 앞으로 올 것 중 가장 가까운 것
            var f = nextFuture();
            return f ? f.left : 0;
        }
    });

    /* ==========================================================
       홈 카드 — 일주일 안으로 들어왔을 때만
       ========================================================== */

    function cardHTML(v) {
        var when = v.left === 0 ? "오늘이에요"
                 : v.left === 1 ? "내일이에요"
                 : v.left + "일 남았어요";

        return '<div id="' + CARD + '" onclick="window.openVaccineSheet()" ' +
            'style="display:flex; align-items:center; gap:13px; ' +
            'background:rgba(127,119,221,0.07); border:1px solid rgba(127,119,221,0.20); ' +
            'border-radius:20px; padding:15px 16px; margin-bottom:24px; cursor:pointer;">' +

            '<svg class="bn-ico" width="26" height="26" aria-hidden="true"><use href="#bn-syringe"/></svg>' +   // ⚠️ 예전엔 💉 이모지

            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:14px; font-weight:900; color:' + PURPLE + '; ' +
                    'letter-spacing:-0.3px; word-break:keep-all; line-height:1.4;">' +
                    esc(v.name) + ' · ' + when + '</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:var(--text-sub); ' +
                    'margin-top:3px; word-break:keep-all;">표준일정 기준이에요. 병원에 미리 확인해 주세요</div>' +
            '</div>' +

            '<div style="font-size:12px; color:' + PURPLE + '; flex-shrink:0;">›</div>' +
        '</div>';
    }

    /* 앞으로 올 접종 중 가장 가까운 것.
       ⚠️ 홈 카드가 nextVaccine() 을 썼다. 그건 '지난 것' 을 먼저 돌려줘서,
          태어날 때 맞은 BCG 를 체크 안 한 집은 2개월 접종이 5일 남아도 홈 카드가 안 떴다. */
    function nextFuture() {
        return window.vaccineList().filter(function (v) { return !v.done && v.left >= 0; })
            .sort(function (a, b) { return a.left - b.left; })[0] || null;
    }

    /* ---------- 접종 뒤 이틀 ----------
       머리말의 흐름(접종 → 48시간 열 지켜보기 → 해열제 안전장치)에서 가운데 칸이 비어 있었다.
       오늘·어제 '맞았어요' 를 누른 게 있으면 그 이틀은 이 카드가 뜬다.
       ⚠️ 몇 달 전 접종을 오늘 몰아서 체크한 건 빼야 한다 (그날 맞은 게 아니다).
          권장일에서 45일 넘게 떨어진 체크는 '밀린 체크' 로 보고 안 띄운다. */
    function vKey(k) {
        var p = String(k).split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    function recentShot() {
        var best = null;
        window.vaccineList().forEach(function (v) {
            if (!v.done || !v.doneAt) return;
            var shot = vKey(v.doneAt);
            var days = Math.round((todayStart().getTime() - shot.getTime()) / DAY);
            if (days < 0 || days > 1) return;
            if (Math.abs(v.left) > 45) return;
            if (!best || shot.getTime() > best.shot.getTime()) best = { v: v, shot: shot, days: days };
        });
        return best;
    }

    function monthsNow() {
        var b = birth();
        if (!b) return null;
        var n = new Date(), m = (n.getFullYear() - b.getFullYear()) * 12 + (n.getMonth() - b.getMonth());
        if (n.getDate() < b.getDate()) m--;
        return Math.max(0, m);
    }

    function watchHTML(s) {
        var mo = monthsNow();
        return '<div id="' + CARD + '" onclick="window.directGoToolbox && window.directGoToolbox(\'fever\')" ' +
            'style="display:flex; align-items:center; gap:13px; ' +
            'background:rgba(127,119,221,0.07); border:1px solid rgba(127,119,221,0.20); ' +
            'border-radius:20px; padding:15px 16px; margin-bottom:24px; cursor:pointer;">' +
            '<svg class="bn-ico" width="26" height="26" aria-hidden="true"><use href="#bn-thermo"/></svg>' +   // ⚠️ 예전엔 🌡️ 이모지
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:14px; font-weight:900; color:' + PURPLE + '; letter-spacing:-0.3px; ' +
                    'word-break:keep-all; line-height:1.4;">' + (s.days === 0 ? "오늘" : "어제") + ' ' + esc(s.v.name) +
                    ' 맞았어요 · 이틀은 열을 지켜봐 주세요</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:var(--text-sub); margin-top:3px; ' +
                    'word-break:keep-all; line-height:1.55;">' +
                    ((mo !== null && mo < 3) ? '생후 3개월 전에는 38도가 넘으면 바로 병원에 가요'
                                             : '열이 나면 해열제 기록에서 먹일 수 있는 시간을 확인하세요') + '</div>' +
            '</div>' +
            '<div style="font-size:12px; color:' + PURPLE + '; flex-shrink:0;">›</div>' +
        '</div>';
    }

    function mount() {
        var old = document.getElementById(CARD);
        var v = nextFuture();
        var shot = recentShot();

        // 일주일 안쪽일 때만. 매일 뜨면 그냥 벽지가 된다.
        if (!shot && (!v || v.left < 0 || v.left > 7)) { if (old) old.remove(); return; }

        var anchor = document.getElementById("baby-dashboard") ||
                     document.getElementById("now-status-card");
        if (!anchor) return;

        var home = document.getElementById("tab-home");
        var block = anchor;
        while (block && block.parentNode && block.parentNode !== home) block = block.parentNode;
        if (!block || block.parentNode !== home) block = anchor;

        var box = document.createElement("div");
        box.innerHTML = shot ? watchHTML(shot) : cardHTML(v);
        var el = box.firstChild;

        if (old) old.parentNode.replaceChild(el, old);
        else block.parentNode.insertBefore(el, block.nextSibling);
    }

    window.refreshVaccineCard = mount;

    /* ==========================================================
       전체 일정표
       ========================================================== */

    function rowHTML(v) {
        var late = !v.done && v.left < 0;

        var right = v.done
            ? '<span style="font-size:11px; font-weight:800; color:' + GOLD + '; ' +
                  'background:rgba(185,138,46,0.12); padding:5px 10px; border-radius:9px; ' +
                  'flex-shrink:0; white-space:nowrap;">맞았어요</span>'
            : '<span style="font-size:11.5px; font-weight:800; flex-shrink:0; white-space:nowrap; ' +
                  'color:' + (v.left >= 0 && v.left <= 7 ? PURPLE : "var(--text-sub)") + ';">' +
                  (v.left >= 0 ? "D-" + v.left : Math.abs(v.left) + "일 지남") + '</span>';

        return '<div onclick="window.toggleVaccine(\'' + v.id + '\')" ' +
            'style="display:flex; align-items:center; gap:11px; padding:13px 2px; cursor:pointer; ' +
            'opacity:' + (late ? "0.62" : "1") + ';">' +

            '<span style="width:19px; height:19px; border-radius:6px; flex-shrink:0; ' +
                'display:flex; align-items:center; justify-content:center; font-size:11px; ' +
                (v.done
                    ? 'background:' + GOLD + '; color:#FFF;'
                    : 'border:1.5px solid var(--border);') + '">' +
                (v.done ? "✓" : "") + '</span>' +

            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:13.5px; font-weight:800; color:var(--text-m); ' +
                    'letter-spacing:-0.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
                    esc(v.name) + '</div>' +
                '<div style="font-size:11px; font-weight:700; color:var(--text-sub); margin-top:2px; ' +
                    'white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
                    esc(v.dose) + (v.note ? "  ·  " + esc(v.note) : "") + '</div>' +
            '</div>' +

            right +
        '</div>';
    }

    /* infopick.js 의 카드가 이걸 부른다.
       거기서 정의한 게 있으면 존중하고, 없을 때만 우리가 연다. */
    (function bridge() {
        var t = setInterval(function () {
            if (typeof window.goVaccineSchedule !== "function") return;
            clearInterval(t);
            var orig = window.goVaccineSchedule;
            if (orig.__sheet) return;
            var w = function () {
                if (typeof window.openVaccineSheet === "function") {
                    try { return window.openVaccineSheet(); } catch (e) {}
                }
                return orig.apply(this, arguments);
            };
            w.__sheet = true;
            window.goVaccineSchedule = w;
        }, 300);
        setTimeout(function () { clearInterval(t); }, 12000);
    })();

    window.openVaccineSheet = function () {
        var old = document.getElementById("vaccine-sheet");
        if (old) old.remove();

        var b = birth();
        if (!b) return toast("설정에서 아기 생일을 먼저 넣어주세요");

        var list = window.vaccineList();
        var groups = {};
        list.forEach(function (v) {
            var k = v.months;
            if (!groups[k]) groups[k] = [];
            groups[k].push(v);
        });

        var body = Object.keys(groups).map(Number).sort(function (a, c) { return a - c; })
            .map(function (m) {
                return '<div style="margin-top:22px;">' +
                    '<div style="font-size:11.5px; font-weight:900; color:' + PURPLE + '; ' +
                        'margin-bottom:4px;">' + (m === 0 ? "태어나고 바로" : "생후 " + m + "개월") + '</div>' +
                    groups[m].map(rowHTML).join(
                        '<div style="height:1px; background:var(--border); opacity:0.5;"></div>') +
                '</div>';
            }).join("");

        var wrap = document.createElement("div");
        wrap.id = "vaccine-sheet";
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100002; " +
            "background:rgba(35,29,24,0.55); display:flex; align-items:flex-end; justify-content:center;");
        wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };

        var n = list.filter(function (v) { return v.done; }).length;

        wrap.innerHTML =
        '<div style="width:100%; max-width:520px; max-height:86vh; overflow-y:auto; ' +
            'overscroll-behavior:contain; background:var(--bg-card); border-radius:26px 26px 0 0; ' +
            'padding:22px 20px calc(34px + env(safe-area-inset-bottom, 0px));">' +

            '<div style="display:flex; justify-content:space-between; align-items:center;">' +
                '<span style="font-size:16.5px; font-weight:900; color:var(--text-m); ' +
                    'letter-spacing:-0.4px;"><svg class="bn-ico bn-in" width="19" height="19" aria-hidden="true"><use href="#bn-syringe"/></svg>예방접종</span>' +
                '<span onclick="document.getElementById(\'vaccine-sheet\').remove()" ' +
                    'style="font-size:22px; font-weight:300; color:var(--text-sub); ' +
                    'cursor:pointer; line-height:1; padding:0 6px;">×</span>' +
            '</div>' +

            '<div style="font-size:12px; font-weight:700; color:var(--text-sub); margin-top:5px;">' +
                n + ' / ' + list.length + '  ·  맞은 건 눌러서 표시해 주세요</div>' +

            /* ⚠️ 이 두 줄이 이 화면의 법적 안전선이다. 지우지 말 것.
                  (말투만 앱의 다른 말과 같게 — '~정합니다' → '~정해요'. 뜻은 그대로) */
            '<div style="margin-top:14px; padding:13px 15px; background:var(--bg-sub); ' +
                'border-radius:13px; font-size:11.5px; font-weight:700; color:' + INK_S + '; ' +
                'line-height:1.65; word-break:keep-all;">' +
                '질병관리청 표준예방접종일정표를 생일에 맞춰 계산한 것이에요.<br>' +
                '아이마다 시기가 다를 수 있으니 <b>실제 맞는 날은 병원에서 정해요.</b></div>' +

            body +

            '<div style="text-align:center; font-size:11px; font-weight:600; color:var(--text-sub); ' +
                'margin-top:26px; line-height:1.7;">' +
                '늦어진 접종은 흔한 일이에요<br>남은 일정은 병원에서 다시 잡아 줘요</div>' +
        '</div>';

        document.body.appendChild(wrap);
    };

    /* ---------- 육아정보 탭 입구 ---------- */

    function mountEntry() {
        var box = document.getElementById("tab-info");
        if (!box || document.getElementById("vaccine-entry")) return;
        if (!birth()) return;

        var v = window.nextVaccine();
        if (!v) return;

        var el = document.createElement("div");
        el.id = "vaccine-entry";
        el.onclick = window.openVaccineSheet;
        el.style.cssText = "display:flex; align-items:center; gap:12px; " +
            "background:rgba(127,119,221,0.06); border:1px solid rgba(127,119,221,0.18); " +
            "border-radius:18px; padding:16px 18px; margin-bottom:20px; cursor:pointer;";
        el.innerHTML =
            '<svg class="bn-ico" width="26" height="26" aria-hidden="true"><use href="#bn-syringe"/></svg>' +   // ⚠️ 예전엔 💉 이모지
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:14.5px; font-weight:900; color:var(--text-m); ' +
                    'letter-spacing:-0.3px;">예방접종 일정</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:var(--text-sub); margin-top:3px; ' +
                    'white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
                    (v.left >= 0
                        ? "다음은 " + esc(v.name) + " · D-" + v.left
                        : esc(v.name) + " 부터 남아 있어요") + '</div>' +
            '</div>' +
            '<span style="font-size:12px; color:' + PURPLE + '; flex-shrink:0;">›</span>';

        box.insertBefore(el, box.firstChild);
    }

    function paint() {
        var e = document.getElementById("vaccine-entry");
        if (e) { e.remove(); mountEntry(); }
    }

    /* ---------- 시작 ---------- */

    /* ⚠️ 화면에 카드를 두 개 더 만들고 있었다. 그런데 infopick.js 가
          이미 같은 걸 하고 있었다(info-vaccine). 그쪽이 더 낫다 —
          한 달 안쪽일 때만 뜨고, 지났으면 빨갛게 알려준다.

          우리가 또 만드니 육아정보 탭 맨 위에 "다음은 MMR 1차 · D-172" 가
          덩그러니 붙고, 바로 밑에 "생후 6개월 접종 9일 지남" 이 따로 떴다.
          같은 화면에서 두 카드가 서로 다른 말을 하고 있었던 것이다.

          카드는 infopick 에 맡기고, 우리는 '일정표' 만 맡는다.
          infopick 의 카드를 누르면 goVaccineSchedule() 이 불리는데
          그게 우리 일정표를 연다. 역할이 깔끔하게 갈린다. */

    function boot() {
        setTimeout(function () { watch(); mount(); }, 4000);   // 일주일 안쪽이면 홈에 (켤 때부터)
        setInterval(mount, 60 * 60000);                        // 자정을 넘기면 D-7 이 바뀐다
        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) setTimeout(mount, 600);
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.vaccineDebug = function () {
        var b = birth();
        if (!b) return console.log("생일이 없습니다");
        console.log("생일:", keyOf(b));
        var list = window.vaccineList();
        console.log("맞은 것:", list.filter(function (v) { return v.done; }).length + " / " + list.length);
        var n = window.nextVaccine();
        console.log("다음:", n ? (n.name + " · " + n.at + " · " + (n.left >= 0 ? "D-" + n.left : Math.abs(n.left) + "일 지남")) : "없음");
        console.log("window.vacSoon =", window.vacSoon);
        console.log("홈 카드:", !!document.getElementById(CARD), "(7일 안쪽일 때만 뜹니다)");
        return list;
    };
})();
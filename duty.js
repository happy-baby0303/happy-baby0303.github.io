/* ============================================================
   배냇함 — 아기랑 있어요 / 밖에 있어요 + 교대 (duty.js)

   ⚠️ 예전엔 '엄마 모드 / 아빠 모드' 로 화면을 나눴는데 둘이 거의 같았고,
      아빠 화면은 '엄마가 집에 있다' 를 전제로 했다 (엄마가 복직하면 틀린다).
      진짜로 다른 건 성별이 아니라 '지금 아기 곁에 있느냐' 다.

     아기랑 있어요 — 지금 홈 그대로 (기록 버튼이 먼저)
     밖에 있어요   — 내가 나간 뒤로 무슨 일이 있었는지 · 받은 부탁 · 집에 가기 전에
                    [곧 들어가요] → 가족 폰에 "아빠가 20분 뒤에 들어가요"
                    [교대할게요]  → 가족 폰에 "아빠가 교대했어요. 이제 쉬어요", 짝꿍 화면은 '밖에 있어요' 로

   엄마 · 아빠는 이제 '나는 누구' (알림 · 문답 이름표) 로만 쓴다.
   돌봄 도우미 화면(mode-senior)은 이 파일이 건드리지 않는다.

   저장: 이 폰 tosil_where = "with" | "away", tosil_away_since = 시각
   동기화: duty_가족코드 / status 문서의 handoff 칸 (교대 신호만)
           reminders/가족코드 의 away.{내 uid} = 나간 시각 (돌아오면 0)
           → 서버가 수유 · 기저귀 알림을 '아기 곁에 있는 사람' 폰으로만 보낸다

   index.html 에서 script.js · rolelock.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var INK = "#4A413C", SUB = "#8A7F76", LINE = "var(--border)", MIN = 60000;

    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }
    function senior() { return localStorage.getItem("user_role") === "senior"; }
    /* 가족방에 나 혼자일 때 (짝꿍 · 도우미가 아직 안 들어왔다) — '밖에 있어요' 로 할 일이 없다.
       ⚠️ 처음 깐 사람 홈에서 이 스위치가 기록 버튼보다 먼저 자리를 차지했다. 밖에 있는 중이면 돌아올 수 있게 남겨 둔다 */
    function soloHere() {
        try { return localStorage.getItem("tosil_family_size") === "1" && where() === "with"; } catch (e) { return false; }
    }
    /* 빌드 351: 셋 — with (아기랑 있어요) · rest (쉬는 중 — 집에서 쉬거나 자는 중) · away (밖에 있어요).
       교대하면 넘겨준 사람이 '밖에 있어요' 가 됐는데, 집에서 자는 사람에게 '19:40에 나왔어요' · '곧 들어가요' 는 맞지 않았다.
       쉬는 중도 밖에 있어요처럼 맘마 · 기저귀 알림이 이 폰에 안 온다 (서버는 둘 다 away 장부로 본다) */
    function where() { var w = localStorage.getItem("tosil_where"); return (w === "away" || w === "rest") ? w : "with"; }
    function myWord() { return (typeof window.myRoleWord === "function") ? window.myRoleWord() : (localStorage.getItem("user_role") === "dad" ? "아빠" : "엄마"); }
    function myUid() { return (window.auth && window.auth.currentUser && window.auth.currentUser.uid) || localStorage.getItem("firebase_uid") || ""; }
    function code() { return localStorage.getItem("family_sync_code") || ""; }
    function records() { try { return JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) { return []; } }
    function pad(n) { return String(n).padStart(2, "0"); }
    function hhmm(ms) { var d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
    // 알림 글에 쓰는 시각 — '15:40' 대신 '오후 3시 40분'
    function kclock(ms) { var d = new Date(ms), h = d.getHours(), mi = d.getMinutes(), hh = h % 12 === 0 ? 12 : h % 12; return (h < 12 ? "오전 " : "오후 ") + hh + "시" + (mi ? " " + mi + "분" : ""); }
    function ago(ms) {
        var m = Math.max(0, Math.floor((Date.now() - ms) / MIN));
        if (m < 1) return "방금";
        if (m < 60) return m + "분 전";
        if (m >= 1440) return Math.floor(m / 1440) + "일 전";        // '49시간 전' 대신
        var h = Math.floor(m / 60), r = m % 60;
        return h + "시간" + (r ? " " + r + "분" : "") + " 전";
    }
    function callBaby(j) { try { if (typeof window.babyCall === "function") return window.babyCall(j || ""); } catch (e) {} return (localStorage.getItem("tosil_babyName") || "우리 아기") + (j || ""); }

    /* ---------- 상태 바꾸기 ---------- */
    function setWhere(w, quiet) {
        var was = where();
        try {
            localStorage.setItem("tosil_where", w);
            /* ⚠️ 이미 밖에 있을 때 한 번 더 누르면 '내가 나간 뒤로 · 몇 시부터' 가 지금 시각으로 바뀌었다 */
            if (w !== "with" && was === "with") localStorage.setItem("tosil_away_since", String(Date.now()));   // 351: 쉬는 중 ↔ 밖에 있어요를 오가도 '몇 시부터' 는 그대로
            if (w === "rest") localStorage.setItem("tosil_rest_used", "1");
        } catch (e) {}
        apply();
        if (w !== was) syncAway();
        /* 알림 글(토스트)은 띄우지 않는다. 화면이 바뀌는 것 자체가 알림이다
           (눌렀는데 글자만 잠깐 떴다 사라진다는 말을 들었다) */
    }

    /* 수유 · 기저귀 알림을 누구 폰으로 보낼지 서버가 알 수 있게 (밖에 있는 사람 폰은 빼고 보낸다) */
    function syncAway(tries) {
        var c = code(), uid = myUid();
        if (!c || senior()) return;
        if (!uid || !window.db || typeof window.setDoc !== "function" || typeof window.doc !== "function" ||
            !(window.auth && window.auth.currentUser)) {
            if ((tries || 0) < 8) setTimeout(function () { syncAway((tries || 0) + 1); }, 2500);
            return;
        }
        var mark = {};
        mark[uid] = where() !== "with" ? (Number(localStorage.getItem("tosil_away_since")) || Date.now()) : 0;   // 351: 쉬는 중도
        window.setDoc(window.doc(window.db, "reminders", c), { away: mark }, { merge: true })
            .catch(function (e) { console.warn("[교대] 알림 장부에 적기 실패", e); });
    }
    window.setDutyWhere = function (w) { setWhere(w === "away" || w === "rest" ? w : "with"); };

    /* ---------- 화면 ---------- */
    function css() {
        if (document.getElementById("duty-css")) return;
        var s = document.createElement("style");
        s.id = "duty-css";
        s.textContent =
            /* 아빠 전용이던 덩어리(받은 부탁 · 브리핑)는 이제 '밖에 있어요' 일 때 누구에게나 */
            "body.mode-dad:not(.state-away):not(.state-rest) .show-on-dad-block, body.mode-dad:not(.state-away) .show-on-dad { display: none !important; }" +
            "body.state-away:not(.mode-senior) .show-on-dad-block, body.state-rest:not(.mode-senior) .show-on-dad-block { display: block !important; }" +
            "body.state-away:not(.mode-senior) .show-on-dad { display: flex !important; }" +
            /* 밖에 있을 땐 · 쉬는 중엔(351) 기록 버튼 · 루틴 · 오늘의 우리는 접어 둔다 (돌아오면 그대로) */
            "body.state-away #now-status-card, body.state-away #routine-checklist-container, body.state-away #em-count, " +
            "body.state-away #info-month-home, body.state-rest #now-status-card, body.state-rest #routine-checklist-container, " +
            "body.state-rest #em-count, body.state-rest #info-month-home { display: none !important; }" +
            ".duty-hint{font-size:12px;font-weight:700;color:" + SUB + ";margin:-6px 4px 14px;line-height:1.5;word-break:keep-all;}" +
            ".duty-seg{display:flex;gap:4px;padding:4px;background:var(--bg-sub);border:1px solid var(--border);border-radius:14px;margin:0 0 14px;}" +
            ".duty-seg div{flex:1;text-align:center;padding:10px 0;border-radius:11px;font-size:14px;font-weight:800;color:" + SUB + ";cursor:pointer;}" +
            ".duty-seg div.on{background:var(--bg-card);color:" + INK + ";box-shadow:0 1px 3px rgba(59,50,44,0.10);}";
        document.head.appendChild(s);
    }

    function segHTML() {
        var w = where(), h = new Date().getHours();
        /* 355: 밤 교대 (nightplan.js) — 정해 둔 집은 지금 누구 차례인지, 안 정한 집은 저녁에 '정하기' 한 줄.
                351 의 '먼저 자는 사람은 쉬는 중으로…' 는 nightplan.js 가 없을 때만 (손으로 두 번 바꿔야 했다) */
        var hint = (typeof window.nightPlanLine === "function") ? window.nightPlanLine(w)
            : ((w === "with" && (h >= 20 || h < 1) && localStorage.getItem("tosil_rest_used") !== "1")
                ? '<div class="duty-hint">먼저 자는 사람은 \'쉬는 중\'으로 바꿔 두면 새벽 알림이 아기 보는 사람 폰으로만 가요</div>' : '');
        return '<div class="duty-seg">' +
            '<div data-w="with" class="' + (w === "with" ? "on" : "") + '" onclick="window.setDutyWhere(\'with\')">아기랑 있어요</div>' +
            '<div data-w="rest" class="' + (w === "rest" ? "on" : "") + '" onclick="window.setDutyWhere(\'rest\')">쉬는 중</div>' +
            '<div data-w="away" class="' + (w === "away" ? "on" : "") + '" onclick="window.setDutyWhere(\'away\')">밖에 있어요</div></div>' + hint;
    }

    /* 다시 졸릴 때 (sleepwindow.js) — 집에 가기 전에 '곧 재울 때' 인지 알 수 있게 */
    function sleepyTxt() {
        var g = (typeof window.sleepyGuess === "function") ? window.sleepyGuess() : null;
        return g ? g.short : "";
    }

    function sinceStats(since) {
        var R = records().filter(function (r) { return r && Number(r.timestamp) >= since && Number(r.timestamp) <= Date.now() + 5 * MIN; });
        var feeds = R.filter(function (r) { return r.type === "feed" && r.subType !== "이유식"; });
        var foods = R.filter(function (r) { return r.type === "feed" && r.subType === "이유식"; });
        var diapers = R.filter(function (r) { return r.type === "diaper"; });
        var all = records(), byNew = function (a, b) { return b.timestamp - a.timestamp; };
        /* ⚠️ 맘마 줄이 분유 · 모유만 봤다. 이유식을 남겨도 '맘마 3시간 전' 그대로라 기록이 안 된 줄 알았다.
              홈 '지금 꿈이' 칸(script.js latestMeal)처럼 이유식까지 '마지막으로 먹은 것' 으로 센다 */
        var lastMilk = all.filter(function (r) { return r.type === "feed" && r.subType !== "이유식"; }).sort(byNew)[0];
        var lastFood = all.filter(function (r) { return r.type === "feed" && r.subType === "이유식"; }).sort(byNew)[0];
        var lastFeed = (lastFood && (!lastMilk || Number(lastFood.timestamp) > Number(lastMilk.timestamp))) ? lastFood : lastMilk;
        var lastDiaper = all.filter(function (r) { return r.type === "diaper"; }).sort(byNew)[0];
        return { feeds: feeds, foods: foods, diapers: diapers, lastFeed: lastFeed, lastMilk: lastMilk, lastDiaper: lastDiaper };
    }

    /* 잠 — 맘마 · 기저귀처럼 늘 보인다.
       ⚠️ 자는 중인지 · 언제 깼는지를 홈 기록판(script.js)이 아직 안 셌으면 '잠' 줄이 통째로 빠졌다.
          그때는 기록에서 직접 센다 (기록판과 같은 방식: 끝난 잠의 끝 시각, 그 뒤에 시작한 잠이면 자는 중) */
    function sleepState() {
        if (window._activeSleepStart) return { on: true, at: Number(window._activeSleepStart) };
        if (window._lastWakeTime) return { on: false, at: Number(window._lastWakeTime) };
        var lastEnd = 0;
        records().forEach(function (r) {
            if (!r || r.type !== "sleep" || !(Number(r.amount) > 0)) return;
            var e = (typeof window.getSleepRange === "function") ? window.getSleepRange(r).end : Number(r.timestamp) + Number(r.amount) * MIN;
            if (e > lastEnd && e <= Date.now() + 5 * MIN) lastEnd = e;
        });
        var st = Number(localStorage.getItem("tosil_sleep_start")) || 0;
        if (st && st > lastEnd) return { on: true, at: st };
        return lastEnd ? { on: false, at: lastEnd } : null;
    }

    function awayHTML() {
        var rest = where() === "rest", during = rest ? "쉬는 동안" : "나간 뒤로";   // 351: 쉬는 중 카드도 같은 칸
        var since = Number(localStorage.getItem("tosil_away_since")) || new Date(new Date().setHours(0, 0, 0, 0)).getTime();
        var s = sinceStats(since);
        var sl = sleepState(), sleepTxt = "", sa = sl ? ago(sl.at) : "";
        if (sl && sl.on) sleepTxt = sa === "방금" ? "방금 잠들었어요" : "지금 자는 중 · " + sa.replace(" 전", "째");
        else if (sl) sleepTxt = sa === "방금" ? "방금 깼어요" : "깬 지 " + sa.replace(" 전", "");
        var row = function (label, val, sub) {
            return '<div style="display:flex;justify-content:space-between;align-items:baseline;padding:11px 0;border-top:1px solid ' + LINE + ';">' +
                '<span style="font-size:14px;font-weight:700;color:' + SUB + ';">' + label + '</span>' +
                '<span style="text-align:right;"><span style="font-size:15px;font-weight:800;color:' + INK + ';">' + val + '</span>' +
                    (sub ? '<div style="font-size:12px;font-weight:600;color:' + SUB + ';margin-top:2px;">' + sub + '</div>' : '') + '</span></div>';
        };
        var lf = s.lastFeed, ld = s.lastDiaper;
        /* 밖에 있는 사람이 제일 궁금한 건 '마지막으로 먹은 게 언제냐' 다. 그걸 크게 쓰고,
           내가 나간 뒤로 몇 번이었는지는 있을 때만 작게 붙인다.
           ⚠️ 예전엔 '나간 뒤로 몇 번' 을 크게 써서, 나간 뒤로 아무도 안 남겼으면 '아직 기록 없어요' 바로 밑에
              '마지막 1시간 전 · 분유' 가 떴다. 기록이 없다면서 마지막 기록이 있어서 무슨 뜻인지 몰랐다.
           ⚠️ 그 전엔 '아직' 만 써서 '아직 안 갈았다' 는 건지 헷갈렸다. 앱은 남긴 기록만 안다 —
              기록이 하나도 없을 때만 '남긴 기록이 없어요' 라고 쓴다. */
        var NONE = '<span style="font-size:13.5px;font-weight:700;color:' + SUB + ';">남긴 기록이 없어요</span>';
        function joinSub(a) { return a.filter(Boolean).join(" · "); }
        function meal(r) {      // '분유 120ml' · '모유 15분' · '이유식 80g'
            if (!r) return "";
            var u = r.subType === "이유식" ? "g" : r.subType === "모유" ? "분" : "ml";
            return ((r.subType || "") + (r.amount ? " " + r.amount + u : "")).trim();
        }
        function eunNeun(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? "은" : "는"); }
        var feedWhat = meal(lf);
        /* 마지막이 이유식이면 '젖병은 언제였나' 도 붙인다 — 밖에서 다음 수유를 가늠하려면 그게 필요하다 (홈 칸처럼 12시간 안만) */
        var lm = s.lastMilk;
        var milkAgo = (lf && lm && lf !== lm && Date.now() - Number(lm.timestamp) < 12 * 60 * MIN) ? eunNeun(lm.subType || "수유") + " " + ago(lm.timestamp) : "";
        var cnt = [];
        if (s.feeds.length) cnt.push((s.foods.length ? "수유 " : "") + s.feeds.length + "번");
        if (s.foods.length) cnt.push("이유식 " + s.foods.length + "번");
        var awayCnt = cnt.length ? during + " " + cnt.join(" · ") : "";
        var feedSub = milkAgo ? joinSub([feedWhat, milkAgo]) + (awayCnt ? "<br>" + awayCnt : "") : joinSub([feedWhat, awayCnt]);
        /* 빌드 348: 다음 맘마 — 들어가는 사람이 제일 먼저 알아야 하는 건 '곧 먹일 때인가' 다 (handnote.js · 요즘 낮 간격) */
        var fn = (typeof window.feedNextGuess === "function") ? window.feedNextGuess() : null;
        if (fn) feedSub += (feedSub ? "<br>" : "") + '<b style="color:' + INK + ';">' + (fn.late ? "먹을 때가 지났어요" : hhmm(fn.at) + "쯤 먹을 때예요") + "</b> · 요즘 " + (fn.why ? fn.why + " " : "") + fn.soft + "마다";   // 356: 요즘 밤엔 …
        var dpWhat = ld ? (ld.subType === "소변+대변" ? "소변 · 대변" : (ld.subType || "")) : "";
        /* 받은 부탁 — 아래쪽 바통 카드까지 내려가지 않아도 보이게, 맨 위에서 몇 개인지와 첫 부탁을 */
        var myId = myUid(), bat = [];
        try { bat = (JSON.parse(localStorage.getItem("tosil_baton_records")) || []).filter(function (r) { return (r.status === "requested" || r.status === "accepted") && (!r.by || r.by !== myId) && !(typeof window.batonIsTake === "function" && window.batonIsTake(r)); });   /* 348: '이제 내가 볼게요' 는 알림이지 부탁이 아니다 */ } catch (e) {}
        var firstAsk = bat.length ? String(bat[0].task || bat[0].title || bat[0].text || bat[0].mission || "").slice(0, 30) : "";
        return '<div id="duty-away-card" style="background:var(--bg-card);border:1px solid var(--border);border-radius:20px;padding:18px 18px 14px;margin-bottom:14px;box-shadow:0 2px 8px rgba(0,0,0,0.02);">' +
            '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">' +
                '<span style="font-size:16px;font-weight:900;color:' + INK + ';">지금 ' + callBaby("") + '</span>' +
                '<span style="font-size:12.5px;font-weight:700;color:' + SUB + ';">' + hhmm(since) + (rest ? '부터 쉬는 중' : '에 나왔어요') + '</span></div>' +
            row("맘마", lf ? ago(lf.timestamp) : NONE, feedSub) +
            row("기저귀", ld ? ago(ld.timestamp) : NONE, joinSub([dpWhat, s.diapers.length ? during + " " + s.diapers.length + "번" : ""])) +
            row("잠", sleepTxt || NONE, sl ? sleepyTxt() : "") +
            ((typeof window.handNoteAwayHTML === "function") ? window.handNoteAwayHTML() : "") +   // 빌드 348: 넘겨줄 말
            (bat.length ? '<div onclick="var t=document.getElementById(\'home-dad-baton-list\'); if(t) t.scrollIntoView({behavior:\'smooth\', block:\'center\'});" ' +
                'style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;padding:12px 14px;border-radius:13px;background:rgba(127,119,221,0.08);cursor:pointer;">' +
                '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:800;color:#5B53B8;"><svg width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:-0.25em;margin-right:5px;"><use href="#bn-mail"/></svg>받은 부탁 ' + bat.length + '개' + (firstAsk ? ' · ' + firstAsk.replace(/</g, "&lt;") : '') + '</span>' +
                '<span style="flex-shrink:0;white-space:nowrap;font-size:13px;font-weight:800;color:#5B53B8;">보기 ›</span></div>' : '') +
            (rest ? '<div style="font-size:12px;font-weight:700;color:' + SUB + ';margin-top:12px;line-height:1.55;word-break:keep-all;">쉬는 동안엔 맘마 · 기저귀 알림이 아기 보는 사람 폰으로 가요' +
                ((typeof window.nightPlanRestLink === "function") ? window.nightPlanRestLink() : '') + '</div>' : '') +   // 351 · 355: 밤 교대를 안 정했으면 한 줄
            '<div style="display:flex;gap:8px;margin-top:12px;">' +
                (rest ? '<div onclick="window.setDutyWhere(\'with\')" style="flex:1;text-align:center;padding:14px;border-radius:14px;border:1px solid ' + LINE + ';background:var(--bg-card);' +
                    'color:' + INK + ';font-size:14.5px;font-weight:800;cursor:pointer;">일어났어요</div>' :   // 352: 알림 없이 아기랑 있어요로 (아침 · 낮잠 뒤)
                '<div onclick="window.openComingHome()" style="flex:1;text-align:center;padding:14px;border-radius:14px;border:1px solid ' + LINE + ';background:var(--bg-card);' +
                    'color:' + INK + ';font-size:14.5px;font-weight:800;cursor:pointer;">곧 들어가요</div>') +   // 351: 집에서 쉬는 사람에게 '곧 들어가요' 는 없다
                '<div onclick="window.takeOverDuty()" style="flex:1;text-align:center;padding:14px;border-radius:14px;background:' + INK + ';color:#FFF;' +
                    'font-size:14.5px;font-weight:800;cursor:pointer;">교대할게요</div>' +
            '</div></div>';
    }

    function apply() {
        css();
        var w0 = senior() ? "with" : where(), away = w0 === "away", off = w0 !== "with";   // 351: 쉬는 중(rest)도 카드를 쓴다
        document.body.classList.toggle("state-away", away);
        document.body.classList.toggle("state-rest", w0 === "rest");
        var host = document.getElementById("tab-home");
        if (!host) return;
        var seg = document.getElementById("duty-seg-wrap"), card = document.getElementById("duty-away-card");
        if (senior() || soloHere()) { if (seg) seg.remove(); if (card) card.remove(); return; }
        /* 사진(아기 대시보드) 바로 아래에 둔다 */
        var anchor = document.getElementById("baby-dashboard");
        while (anchor && anchor.parentNode && anchor.parentNode !== host) anchor = anchor.parentNode;
        if (!seg) { seg = document.createElement("div"); seg.id = "duty-seg-wrap"; }
        seg.innerHTML = segHTML();
        if (seg.parentNode !== host) {
            if (anchor && anchor.parentNode === host) host.insertBefore(seg, anchor.nextSibling);
            else host.insertBefore(seg, host.firstChild);
        }
        if (off) {
            var box = document.createElement("div"); box.innerHTML = awayHTML();
            var fresh = box.firstChild;
            if (card) card.parentNode.replaceChild(fresh, card); else host.insertBefore(fresh, seg.nextSibling);
        } else if (card) card.remove();
        if (typeof window.renderDadCommute === "function") { try { window.renderDadCommute(); } catch (e) {} }
        if (typeof window.renderHomeBatonList === "function") { try { window.renderHomeBatonList(); } catch (e) {} }
    }
    window.refreshDuty = apply;

    /* ---------- 다른 코드가 홈을 다시 그려도 제자리로 ----------
       '밖에 있어요' 를 눌렀는데 1초쯤 뒤에 원래 화면으로 돌아간다는 말을 들었다.
       시험 화면에서는 재현되지 않았다. 실제 폰에서만 도는 동기화가 홈을 다시 그리며
       스위치나 '내가 나간 뒤로' 카드를 지웠을 수 있다. 그래서 홈 덩어리가 바뀔 때마다
       지금 상태와 화면이 맞는지 보고, 다르면 다시 그린다. (맞으면 아무것도 안 한다) */
    function healIfNeeded() {
        if (senior() || soloHere()) return;
        var w = where(), away = w === "away", off = w !== "with";
        var seg = document.getElementById("duty-seg-wrap");
        var on = seg ? seg.querySelector(".on") : null;
        var ok = !!(seg && seg.parentNode && on && on.getAttribute("data-w") === w) &&
                 (!off || !!document.getElementById("duty-away-card")) &&
                 document.body.classList.contains("state-away") === away &&
                 document.body.classList.contains("state-rest") === (w === "rest");
        if (!ok) apply();
    }
    var healT = null;
    function scheduleHeal() { if (healT) return; healT = setTimeout(function () { healT = null; healIfNeeded(); }, 80); }
    function watchHome() {
        var host = document.getElementById("tab-home");
        if (!host || !window.MutationObserver) return;
        new MutationObserver(scheduleHeal).observe(host, { childList: true });
        new MutationObserver(scheduleHeal).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    /* ---------- 알림 ---------- */
    async function push(title, body) {
        var c = code();
        if (!c || !window.functions || typeof window.httpsCallable !== "function") return false;
        try {
            await window.httpsCallable(window.functions, "sendFamilyPush")({
                syncCode: c, excludeUid: myUid(),
                excludeToken: (typeof window.myPushToken === "function") ? window.myPushToken() : "",
                title: title, body: body, link: "index.html"
            });
            return true;
        } catch (e) { console.warn("[교대] 알림 실패", e); return false; }
    }

    function sheet(inner) {
        var old = document.getElementById("duty-sheet"); if (old) old.remove();
        var w = document.createElement("div");
        w.id = "duty-sheet";
        w.setAttribute("style", "position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:100006;background:rgba(43,36,30,0.5);display:flex;align-items:flex-end;justify-content:center;");
        w.onclick = function (e) { if (e.target === w) w.remove(); };
        w.innerHTML = '<div style="width:100%;max-width:480px;background:var(--bg-card);border-radius:24px 24px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));box-sizing:border-box;">' + inner + '</div>';
        document.body.appendChild(w);
    }
    function closeSheet() { var s = document.getElementById("duty-sheet"); if (s) s.remove(); }

    window.openComingHome = function () {
        var chip = function (m, t) {
            return '<div onclick="window.__comingHome(' + m + ')" style="flex:1;text-align:center;padding:14px 0;border-radius:13px;border:1px solid ' + LINE + ';' +
                'font-size:15px;font-weight:800;color:' + INK + ';cursor:pointer;">' + t + '</div>';
        };
        sheet('<div style="font-size:18px;font-weight:900;color:' + INK + ';">언제쯤 들어가요?</div>' +
            '<div style="font-size:13px;font-weight:600;color:' + SUB + ';margin:6px 0 16px;">집에 있는 가족 폰에 알려 드릴게요.</div>' +
            '<div style="display:flex;gap:8px;">' + chip(10, "10분") + chip(20, "20분") + chip(30, "30분") + chip(60, "1시간") + '</div>');
    };
    window.__comingHome = async function (m) {
        closeSheet();
        var at = kclock(Date.now() + m * MIN);
        var ok = await push("🏠 " + myWord() + "가 집에 가는 중이에요", (m >= 60 ? "1시간" : m + "분") + " 뒤, " + at + "쯤 도착해요. 조금만 버텨요");
        toast(ok ? "가족에게 " + at + "쯤 도착한다고 알렸어요" : "지금은 알리지 못했어요. 연결을 확인해 주세요");
    };

    /* 빌드 348: 교대 신호만 (알림 없이) — 바통 '퇴근 완료, 이제 내가 볼게요' 도 이걸 부른다.
       예전엔 그 단추가 알림만 보내고 짝꿍 폰은 '아기랑 있어요' 그대로여서 교대가 두 갈래였다 */
    window.dutyHandoff = async function () {
        setWhere("with", true);
        var c = code();
        if (c && window.db && typeof window.setDoc === "function") {
            try { await window.setDoc(window.doc(window.db, "duty_" + c, "status"), { handoff: { by: myUid(), word: myWord(), at: Date.now() } }, { merge: true }); } catch (e) {}
        }
    };

    window.takeOverDuty = async function () {
        await window.dutyHandoff();
        var ok = await push("🙌 " + myWord() + "가 교대했어요", "이제 " + callBaby("는") + " " + myWord() + "가 볼게요. 푹 쉬어요");
        toast(ok ? "교대했어요. 가족에게 알렸어요" : "교대했어요");
    };

    /* 짝꿍이 교대하면: 이 폰은 '밖에 있어요' (쉬는 쪽) 로 */
    var lastSeen = Number(localStorage.getItem("tosil_handoff_seen")) || 0;
    function watch() {
        var c = code();
        if (!c || !window.db || typeof window.onSnapshot !== "function" || senior()) return;
        window.onSnapshot(window.doc(window.db, "duty_" + c, "status"), function (snap) {
            if (!snap.exists()) return;
            var data = snap.data() || {};
            /* 355: 밤 교대 (nightplan.js) — 같은 문서를 또 듣지 않게 여기서 넘긴다 */
            try { window.dispatchEvent(new CustomEvent("baenaet:duty", { detail: data })); } catch (e) {}
            var h = data.handoff;
            if (!h || !h.at || Number(h.at) <= lastSeen) return;
            lastSeen = Number(h.at);
            try { localStorage.setItem("tosil_handoff_seen", String(lastSeen)); } catch (e) {}
            if (h.by && h.by === myUid()) return;
            if (Date.now() - Number(h.at) > 30 * MIN) return;          // 오래된 신호는 무시
            setWhere("rest", true);   // 351: 넘겨준 사람은 보통 집에서 쉰다 — '밖에 있어요' 가 아니라 '쉬는 중' (나가면 그때 바꾼다)
            toast((h.word || "짝꿍") + "가 교대했어요. 넘겨줄 말이 있으면 남겨 주세요");   // 빌드 348 · 🙌 는 emoji.js 가 곧바로 지워서 깜빡였다
        }, function () {});
    }

    /* ---------- 짝꿍 폰 기록이 오면 카드도 바로 ----------
       ⚠️ 이 카드는 1분마다 · 앱으로 돌아올 때만 다시 그렸다.
          돌아오는 그 순간엔 짝꿍 기록이 아직 서버에서 안 와서 옛 숫자를 그렸고, 기록이 온 뒤에도
          1분 가까이 '맘마 3시간 10분 전' 이 그대로였다. 밖에서 앱을 연 사람이 제일 먼저 보는 칸이다.
          홈 대시보드를 다시 그릴 때마다 (내가 남기거나 짝꿍 폰에서 오면) 카드도 다시 그린다. */
    var awayT = null;
    function soonAway() {
        if (awayT || where() === "with") return;
        awayT = setTimeout(function () { awayT = null; if (where() !== "with") apply(); }, 60);
    }
    function wrapDash() {
        var d = window.updateTrackerDashboard;
        if (typeof d !== "function") return false;
        if (d.__duty) return true;
        var w = function () {
            var out;
            try { out = d.apply(this, arguments); } finally { soonAway(); }
            return out;
        };
        Object.keys(d).forEach(function (k) { try { w[k] = d[k]; } catch (e) {} });
        w.__duty = true;
        window.updateTrackerDashboard = w;
        return true;
    }

    function boot() {
        apply();
        watchHome();
        (function go(n) { if (!wrapDash() && n < 40) setTimeout(function () { go(n + 1); }, 250); })(0);
        setTimeout(apply, 1500);
        setTimeout(watch, 3500);
        setTimeout(function () { syncAway(0); }, 4000);   // 이 버전 전에 '밖에 있어요' 로 둔 폰도 서버에 알린다
        setInterval(function () { if (where() !== "with" && !document.hidden) apply(); }, 60000);
        document.addEventListener("visibilitychange", function () { if (!document.hidden) apply(); });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
})();

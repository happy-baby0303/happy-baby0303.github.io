/* ============================================================
   배냇함 — 짝꿍과 같이 (partnercard.js)

   배냇함이 큰 육아 앱들과 다른 건 '둘이 쓰는 앱' 이라는 것 하나다.
     엄마가 남긴 기록이 아빠 폰에 바로 뜨고, 문답은 둘 다 답해야 열린다.
   그런데 짝꿍 초대는 기록을 세 번 남긴 뒤 한 번 뜨는 창(checkAndShowInviteNudge),
   첫 담기 끝의 작은 한 줄, 설정 깊숙한 단추뿐이었다. 짝꿍이 없으면 문답은 영영 안 열린다.

   그래서 짝꿍이 없는 집의 홈에 '첫 할 일' 로 둔다 (기록 단추 바로 아래 · homelayout.js).
     invite   짝꿍이 아직 없다                  → 카카오톡으로 초대하기 · 닫기
     sent     초대장을 보냈고 아직 열려 있다      → 언제까지 열려 있는지 · 다시 보내기
     expired  초대장이 닫혔는데 아직 안 들어왔다  → 다시 보내기 (보내면 하루 더 열린다)
     joined   보낸 뒤 짝꿍이 들어왔다 (하루 동안) → 문답 열기
     welcome  초대받아 들어온 폰 (사흘 동안) · 짝꿍이 먼저 답한 질문이 있다 → 내 답 쓰기
              초대장 링크에 그 질문의 쪽 번호(qa)가 실려 왔으면, 엄마 · 아빠를 고르자마자 그 질문을 한 번 바로 연다 (빌드 317)

   초대장 글(partnerInviteCopy) — 내가 먼저 답한 질문이 있으면 그 질문을 싣는다.
     "엄마가 문답에 먼저 답했어요 · 「…」 아빠 답을 쓰면 서로의 답이 열려요"
     받는 사람이 눌러 볼 까닭이 생긴다. 들어오면 welcome 카드가 그 질문으로 데려간다.

   ⚠️ 짝꿍이 있는지 모르면(인터넷 · 로그인 전) 아무것도 안 띄운다. 이미 같이 쓰는 집에 초대하라고 하면 안 된다.
   ⚠️ '들어왔어요' 는 보낼 때 가족방에 없던 사람이 생겼을 때만 (같은 엄마가 폰을 하나 더 쓰는 걸 짝꿍으로 보면 안 된다).
   ⚠️ 어느 카드든 '닫기' 를 누르면 다시 안 띄운다 — 설정 '가족' 의 '아빠 초대하기' · 문답 창에서 언제든 초대할 수 있다.
      (빌드 312: '혼자 쓸게요' 였다. 한부모 가정에겐 무거운 말이고, 한 번 누르면 끝이라는 것도 안 보였다)
   ⚠️ 처음 깐 날, 아직 아무것도 안 남겼으면 invite 를 띄우지 않는다 (tooEarly — 알림 카드 pushcheck.js 와 같은 규칙).
      첫 담기 끝에서 노란 단추로 이미 권했는데 홈에 오자마자 또 권하면 재촉이 된다.
      기록이나 문답 답을 하나라도 남기면 ('아빠 폰에도 바로 떠요' 가 내 얘기가 된 뒤) 보여 주고, 아니면 하루 뒤.
   ⚠️ 할머니 · 시터 선생님 폰, 엄마 · 아빠를 아직 안 고른 폰에는 없다.

   index.html 에서 joinhello.js 다음에 로드하세요 (script.js 의 sendKakaoInvite · openFamilyInvite 가 여기 함수를 부른다).
   ============================================================ */
(function () {
    'use strict';
    if (window.__partnerCardOn) return;
    window.__partnerCardOn = true;

    var ID = "home-partner-card";
    var K = {
        mark: "tosil_partner_card",            // solo: 닫았다 (옛 이름 그대로) · done: 들어온 걸 봤다 · 처음부터 같이 쓴다
        sent: "tosil_invite_sent_at",          // 짝꿍 초대장을 보낸 때 (sendKakaoInvite)
        until: "tosil_invite_until",           // 그 초대장이 닫히는 때 (openFamilyInvite)
        base: "tosil_invite_base",             // 보낼 때 가족방에 있던 다른 보호자들
        seen: "tosil_partner_joined_seen",     // 들어온 걸 처음 본 때 — 하루 동안 '들어왔어요'
        welcome: "tosil_partner_welcome",      // 초대받은 폰 — 먼저 답한 질문에 답했거나 닫았으면 done
        since: "tosil_partner_since",          // 이 카드가 처음 짝꿍 없는 걸 본 때 (첫날은 기다린다)
        start: "tosil_partner_start",          // 빌드 349: 초대받은 폰 — '지금 같이 있어요?' 를 골랐다
        quiet: "tosil_partner_quiet"           // 360: 이때까지 '짝꿍 폰엔 아직 알림이 안 가요' 카드를 쉰다 (닫았다 · 켜는 법을 보냈다)
    };
    var DAY = 86400000;
    var INK = "#4A413C", KAKAO = "#FEE500";

    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
    function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
    function esc(s) {
        return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function toast(m) { try { if (typeof window.showToast === "function") window.showToast(m); } catch (e) {} }
    function code() { return get("family_sync_code") || ""; }
    function helper() { return get("tosil_role_locked") === "viewer" || get("user_role") === "senior"; }
    function role() { var r = get("user_role"); return (r === "mom" || r === "dad") ? r : ""; }
    function me() { return role() === "mom" ? "엄마" : (role() === "dad" ? "아빠" : ""); }
    function you() { return role() === "mom" ? "아빠" : (role() === "dad" ? "엄마" : "짝꿍"); }
    function myUid() { return (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid : ""; }
    function baby() {
        try { if (typeof window.babyCall === "function") return window.babyCall(""); } catch (e) {}
        return get("tosil_babyName") || "우리 아기";
    }

    /* ---------- 가족방에 누가 있나 (보호자만 · 1분 기억) ---------- */
    var fam = null;
    function readFamily(force) {
        var c = code(), uid = myUid();
        if (!c || !uid || !window.db || typeof window.getDoc !== "function" || typeof window.doc !== "function") return Promise.resolve(null);
        if (!force && fam && fam.code === c && Date.now() - fam.at < 60000) return Promise.resolve(fam);
        return window.getDoc(window.doc(window.db, "families", c)).then(function (snap) {
            var m = snap && snap.exists() ? (snap.data() || {}).members : null;
            var ids = !m ? [] : (Array.isArray(m) ? m.slice() : Object.keys(m).filter(function (u) { return m[u] !== "viewer"; }));
            fam = { code: c, me: uid, at: Date.now(), others: ids.filter(function (u) { return u !== uid; }) };
            return fam;
        }).catch(function () { return null; });
    }

    /* ---------- 360: 짝꿍 폰 — 가족 보관함(settings_코드/devices · rolelock.js 가 폰마다 적는다) ----------
       { role: mom|dad, app: app|iphone|web, push: on|off|ask|blocked|na, at: 마지막으로 연 때 }
       ⚠️ 짝꿍 폰에 알림이 안 켜지면 다음 맘마 때 · 부탁 · 교대를 보내도 그 폰이 안 울린다. 보내는 쪽은
          설정 깊숙한 '우리 가족' 줄에서만 알 수 있었다. 같이 쓰는 집이 같이 안 쓰게 되는 첫 갈림길이다 */
    var devs = null;
    function readDevices(force) {
        var c = code();
        if (!c || !window.db || typeof window.getDoc !== "function" || typeof window.doc !== "function") return Promise.resolve(null);
        if (!force && devs && devs.code === c && Date.now() - devs.at < 60000) return Promise.resolve(devs.data);
        return window.getDoc(window.doc(window.db, "settings_" + c, "devices")).then(function (snap) {
            var d = snap && snap.exists() ? (snap.data() || {}) : {};
            devs = { code: c, at: Date.now(), data: d };
            return d;
        }).catch(function () { return null; });
    }
    function partnerPhone(f, dev) {
        var want = role() === "mom" ? "dad" : (role() === "dad" ? "mom" : ""), pick = null;
        if (!f || !dev || !want) return null;
        f.others.forEach(function (u) { var x = dev[u]; if (x && x.role === want && x.at && (!pick || x.at > pick.at)) pick = x; });
        return pick;
    }
    var APPS = ["iphone", "web", "app"], PUSHES = ["ask", "blocked", "na"];   // 보관함 글자는 가족 누구나 고칠 수 있다 — 아는 값만 쓴다
    function quietState(f, dev) {
        var p = partnerPhone(f, dev);
        if (!p || Date.now() - p.at > 30 * DAY) return null;                // 모른다 · 한 달 넘게 안 연 폰
        if (PUSHES.indexOf(p.push) < 0) return null;                        // 켜져 있다 · 일부러 꺼 뒀다(off) · 모른다
        if (Number(get(K.quiet) || 0) > Date.now()) return null;            // 닫았다 · 방금 보냈다
        return { kind: "quiet", app: APPS.indexOf(p.app) > -1 ? p.app : "web", push: p.push };
    }
    function quietLater() { if (Number(get(K.quiet) || 0) < Date.now()) set(K.quiet, Date.now() + 12 * 3600000); }
    /* 짝꿍 폰에서 어떻게 켜는지 — 그 폰이 배냇함을 여는 곳에 맞게 */
    function quietFix(app, push) {
        if (app === "iphone") return push === "na" ? "아이폰은 홈 화면에 둔 배냇함에만 알림이 와요."
            : push === "blocked" ? "아이폰 설정 → 알림 → 배냇함에서 켜면 와요." : "홈 화면 배냇함에서 알림을 켜면 와요.";
        if (app === "app") return push === "blocked" ? "폰 설정 → 애플리케이션 → 배냇함 → 알림을 켜면 와요." : "배냇함 앱에서 알림을 켜면 와요.";
        return push === "blocked" ? "브라우저에서 알림을 막아 뒀어요." : push === "na" ? "지금 브라우저는 알림을 못 받아요. 배냇함 앱을 쓰면 와요." : "배냇함에서 알림을 켜면 와요.";
    }
    window.partnerQuietFix = quietFix;   // rolelock.js '우리 가족' 줄이 같은 말을 쓴다

    /* ---------- 문답 — 내가 먼저 답했고 짝꿍은 아직인 질문 ---------- */
    function QA() { return window.QA || null; }
    function myAloneDay() {
        var A = QA(); if (!A || !A.myKey()) return 0;
        var mk = A.myKey(), yk = A.otherKey(mk), st = A.scan();
        for (var i = 0; i < st.alone.length; i++) { var d = A.read(st.alone[i]); if (d[mk] && !d[yk]) return st.alone[i]; }
        return 0;
    }
    function myAnswered() {
        var A = QA(); if (!A || !A.myKey()) return false;
        var mk = A.myKey(), st = A.scan();
        return st.done.length > 0 || st.alone.some(function (d) { return !!A.read(d)[mk]; });
    }
    function tooEarly() {
        var recs = []; try { recs = JSON.parse(get("tosil_tracker_records")) || []; } catch (e) {}
        if (recs.length || myAnswered()) return false;
        var since = Number(get(K.since) || 0);
        if (!since) { set(K.since, Date.now()); return true; }
        return Date.now() - since < 20 * 3600000;
    }
    function qaDay() {   // 문답을 열 날 — 짝꿍을 기다리는 내 답이 있으면 그날, 없으면 내가 안 쓴 첫 질문
        var A = QA(); if (!A) return 1;
        return myAloneDay() || A.scan().firstMine || 1;
    }
    function question(day) {
        var A = QA(); if (!A) return "";
        try { return String(A.question(day) || "").trim(); } catch (e) { return ""; }
    }

    /* ---------- 초대장에 실려 온 질문 (빌드 317) ----------
       초대장 링크에 짝꿍이 먼저 답한 질문의 쪽 번호(qa)가 실려 온다 (script.js sendKakaoInvite).
       index.html 이 들어올 때 tosil_join_qa 로 넘긴다.
       ⚠️ 예전엔 초대장에서 질문을 보고 들어와도 홈 카드 한 장뿐이었다. 그 질문을 찾으러 가야 했다.
          엄마 · 아빠를 고르면 그 질문을 한 번 바로 연다. 닫으면 홈 welcome 카드가 사흘 동안 남는다.
       ⚠️ 짝꿍 답이 서버에서 아직 안 왔으면 열지 않는다 (빈 질문만 열면 '서로의 답이 열려요' 가 거짓말이 된다).
          30분 안에 못 열면 그만둔다 — 그동안 첫 담기도 기다린다 (firstfill.js) */
    var JOIN = "tosil_join_qa", JOIN_OPEN = "tosil_join_qa_opened";
    function joinDay() {
        var n = parseInt(get(JOIN) || "", 10);
        return n >= 1 && n <= 2000 ? n : 0;
    }
    function joinPending() {
        var at = Number(get("tosil_joined_at") || 0);
        return !!joinDay() && !get(JOIN_OPEN) && at > 0 && Date.now() - at < 30 * 60000;
    }
    window.partnerJoinQaPending = joinPending;
    function openJoinQa() {
        if (!joinPending()) return;
        var A = QA(); if (!A || !A.myKey()) return;
        var jd = joinDay(), mk = A.myKey(), yk = A.otherKey(mk), d = A.read(jd);
        if (d[mk]) { set(JOIN_OPEN, "1"); return; }             // 이미 답했다
        if (!d[yk]) return;                                       // 짝꿍 답이 아직 안 왔다 — 다음에 다시 받아 본다
        if (document.getElementById("firstfill") || document.getElementById("role-onboarding-overlay") || document.getElementById("join-welcome")) return;   // 360
        if (typeof window.openQaSheet !== "function") return;
        set(JOIN_OPEN, "1");
        window.openQaSheet(jd);
    }

    /* ---------- 지금 어떤 카드인가 ---------- */
    /* 빌드 349 — 초대받아 들어온 폰의 첫 할 일: 지금 아기 곁인지 고르기 (duty.js 교대 스위치).
       들어와도 홈이 엄마 폰과 똑같아서 이 폰으로 뭘 하면 되는지 몰랐다. 고르는 게 곧 설정이다 */
    function startState(joinedAt) {
        if (get(K.start) === "done" || Date.now() - joinedAt > 3 * DAY) return null;
        if (typeof window.setDutyWhere !== "function") return null;
        return { kind: "start" };
    }
    function babyJ(j) {
        try { if (typeof window.babyCall === "function") return window.babyCall(j); } catch (e) {}
        return baby() + j;
    }
    function hm(t) { var d = new Date(t); return (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes(); }
    function agoText(t) {
        var m = Math.max(0, Math.floor((Date.now() - t) / 60000));
        if (m < 1) return "방금";
        if (m < 60) return m + "분 전";
        var h = Math.floor(m / 60), r = m % 60;
        return h >= 24 ? Math.floor(h / 24) + "일 전" : h + "시간" + (r ? " " + r + "분" : "") + " 전";
    }
    /* 빌드 349 — 초대하면 짝꿍 폰에 뭐가 뜨는지, 지금 내 기록으로 보여 준다 ('밖에 있어요' 카드와 같은 셈) */
    function previewHTML() {
        var recs = []; try { recs = JSON.parse(get("tosil_tracker_records")) || []; } catch (e) {}
        var last = 0, rows = [];
        recs.forEach(function (r) { var t = Number(r && r.timestamp); if (r && r.type === "feed" && t <= Date.now() + 300000 && t > last) last = t; });
        if (last && Date.now() - last < 24 * 3600000) {
            var fn = (typeof window.feedNextGuess === "function") ? window.feedNextGuess() : null;
            rows.push(["맘마", agoText(last) + (fn ? " · " + (fn.late ? "먹을 때가 지났어요" : hm(fn.at) + "쯤 먹을 때") : "")]);
        }
        var g = (typeof window.sleepyGuess === "function") ? window.sleepyGuess() : null;
        if (g && g.at && g.state !== "late") rows.push(["잠", hm(g.at) + (g.night ? "쯤 밤잠 들 때" : "쯤 졸려할 때")]);
        if (!rows.length) return "";
        return '<div class="pc-pre"><div class="pc-pre-t">' + esc(you()) + ' 폰엔 이렇게 떠요</div>' +
            rows.map(function (r) { return '<div class="pc-pre-r"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
    }
    function welcomeState(joinedAt) {
        if (get(K.welcome) === "done" || Date.now() - joinedAt > 3 * DAY) return null;
        var A = QA(); if (!A || !A.myKey()) return null;
        var st = A.scan();
        if (st.done.length) { set(K.welcome, "done"); return null; }   // 서로의 답이 한 번 열렸다 — 이 카드는 할 일을 다 했다
        var mk = A.myKey(), yk = A.otherKey(mk), day = st.firstMine, d = A.read(day);
        // 초대장에 실려 온 질문이 있으면 그 쪽 (빌드 317)
        var jd = joinDay(), j = jd ? A.read(jd) : null;
        if (j && j[yk] && !j[mk]) { day = jd; d = j; }
        return (d[yk] && !d[mk]) ? { kind: "welcome", day: day, q: question(day) } : null;
    }
    function state(f, dev) {
        if (helper() || !role() || !code() || !get("tosil_babyName")) return null;
        var joinedAt = Number(get("tosil_joined_at") || 0);
        if (joinedAt) return welcomeState(joinedAt) || startState(joinedAt) || (f ? quietState(f, dev) : null);   // 360: 그다음은 짝꿍 폰 알림   // 초대받아 들어온 폰은 초대하지 않는다 · 349: 먼저 답한 문답이 없으면 '지금 같이 있어요?' 
        if (!f) return null;                                    // 모르면 안 띄운다
        var now = Date.now(), mark = get(K.mark), sent = Number(get(K.sent) || 0);
        if (f.others.length) {
            if (mark === "done") return quietState(f, dev);        // 360: 같이 쓰는 집 — 짝꿍 폰에 알림이 안 가면 알려 준다
            if (!sent) { set(K.mark, "done"); return quietState(f, dev); }      // 처음부터 같이 쓰는 집
            var base = null; try { base = JSON.parse(get(K.base) || "null"); } catch (e) {}
            var fresh = Array.isArray(base) ? f.others.some(function (u) { return base.indexOf(u) < 0; }) : true;
            if (!fresh) {
                // 보낼 때부터 있던 사람뿐 — 초대장이 닫힐 때까지 새 사람이 없으면 끝
                if (now > (Number(get(K.until) || 0) || (sent + DAY))) set(K.mark, "done");
                return quietState(f, dev);
            }
            var seen = Number(get(K.seen) || 0);
            if (!seen) { seen = now; set(K.seen, seen); }
            if (now - seen < DAY) return { kind: "joined", phone: partnerPhone(f, dev) };
            set(K.mark, "done");
            quietLater();   // 360: '들어왔어요' 가 끝나고 12시간 뒤부터 (그동안 짝꿍 폰의 첫 화면이 알림을 맡는다 · joinwelcome.js)
            return null;
        }
        if (mark === "solo") return null;
        if (sent) {
            var until = Number(get(K.until) || 0) || (sent + DAY);
            return { kind: until > now ? "sent" : "expired", until: until };
        }
        if (tooEarly()) return null;
        return { kind: "invite" };
    }

    /* ---------- 그리기 ---------- */
    function whenText(t) {
        var d = new Date(t), n = new Date(), tm = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
        var day = d.toDateString() === n.toDateString() ? "오늘"
                : d.toDateString() === tm.toDateString() ? "내일" : (d.getMonth() + 1) + "월 " + d.getDate() + "일";
        var h = d.getHours(), m = d.getMinutes();
        return day + " " + (h < 12 ? "오전 " : "오후 ") + (h % 12 || 12) + "시" + (m ? " " + m + "분" : "");
    }
    function icon(id) {
        return '<span class="pc-ico"><svg class="bn-ico" width="24" height="24" aria-hidden="true"><use href="#' + id + '"/></svg></span>';
    }
    function btn(label, act, kind) {
        return '<div class="pc-btn ' + kind + '" onclick="' + act + '">' + label + '</div>';
    }
    function cardHTML(s) {
        var Y = you(), M = me(), title, sub, acts;
        var who = role() === "dad" ? "bn-mom" : "bn-dad";
        if (s.kind === "invite") {
            title = Y + "도 같이 쓰게 초대해요";
            // 내가 먼저 쓴 문답 답이 있으면 그게 첫 까닭이다 — 짝꿍이 답해야 열린다
            /* 빌드 349: '기록이 짝꿍 폰에도 떠요' 는 큰 앱도 다 한다 — 배냇함은 교대다. 지금 내 기록으로 미리보기까지 */
            sub = myAloneDay() ? M + "가 쓴 문답 답은 " + Y + "가 답해야 열려요. 지금 " + babyJ("도") + " " + Y + " 폰에 바로 떠요."
                               : Y + " 폰에도 지금 " + babyJ("가") + " 떠요. 교대할 땐 넘겨줄 말까지 한 장으로 넘겨요.";
            acts = btn("카카오톡으로 초대하기", "window.__partnerInvite()", "kakao") + btn("닫기", "window.__partnerSolo()", "text");
        } else if (s.kind === "sent") {
            title = Y + "에게 초대장을 보냈어요";
            sub = Y + "가 링크를 누르면 바로 같이 써요. " + whenText(s.until) + "까지 열려 있어요.";
            acts = btn("초대장 다시 보내기", "window.__partnerInvite()", "line") + btn("닫기", "window.__partnerSolo()", "text");
        } else if (s.kind === "expired") {
            title = "초대장이 닫혔어요";
            sub = Y + "가 아직 못 들어왔어요. 다시 보내면 하루 더 열려요.";
            acts = btn("카카오톡으로 다시 보내기", "window.__partnerInvite()", "kakao") + btn("닫기", "window.__partnerSolo()", "text");
        } else if (s.kind === "joined") {
            who = "bn-qa";
            var waiting = myAloneDay();
            title = Y + "가 들어왔어요";
            /* 360: 짝꿍 폰에 알림이 가는지 한 줄 (가족 보관함) */
            var ph = s.phone, pl = !ph ? "" : ph.push === "on" ? Y + " 폰에도 맘마 때 · 부탁 알림이 가요." : (PUSHES.indexOf(ph.push) > -1 ? Y + " 폰은 아직 알림을 안 켰어요." : "");
            sub = "이제 기록이 두 폰에 같이 떠요. " + (waiting ? M + "가 먼저 답한 질문이 " + Y + "를 기다려요." : (pl || "나갈 땐 '밖에 있어요'에서 넘겨줄 말을 남길 수 있어요."));   // 349
            acts = btn("문답 열기", "window.__partnerQa(" + qaDay() + ", 'joined')", "ink") + btn("닫기", "window.__partnerDone()", "text");
        } else if (s.kind === "start") {   // 빌드 349 — 초대받아 들어온 폰
            who = "bn-baton";
            title = "지금 " + babyJ("랑") + " 같이 있어요?";
            sub = "밖에 있으면 나간 뒤 " + babyJ("가") + " 어땠는지, 다음 맘마는 언제인지 한 장으로 보여 줘요. 들어갈 땐 '교대할게요'를 누르면 " + Y + " 폰에 알려요.";
            acts = btn("같이 있어요", "window.__partnerWhere('with')", "ink") + btn("밖에 있어요", "window.__partnerWhere('away')", "line");
        } else if (s.kind === "quiet") {   // 360 — 같이 쓰는 집 · 짝꿍 폰에 알림이 안 간다
            who = "bn-bell";
            title = Y + " 폰엔 아직 알림이 안 가요";
            sub = "다음 맘마 때 · 부탁을 보내도 " + Y + " 폰이 울리지 않아요. " + quietFix(s.app, s.push);
            acts = btn("카톡으로 켜는 법 보내기", "window.__partnerNudge()", "kakao") + btn("닫기", "window.__partnerQuietLater()", "text");
        } else {   // welcome
            who = "bn-qa";
            title = Y + "가 먼저 답한 질문이 있어요";
            sub = (s.q ? "「" + s.q + "」 " : "") + "내 답을 쓰면 서로의 답이 열려요.";
            acts = btn("내 답 쓰기", "window.__partnerQa(" + s.day + ", 'welcome')", "ink") + btn("닫기", "window.__partnerWelcomeDone()", "text");
        }
        return '<div class="pc-row">' + icon(who) +
                '<div class="pc-txt"><div class="pc-title">' + esc(title) + '</div><div class="pc-sub">' + esc(sub) + '</div></div></div>' +
            (s.kind === "invite" ? previewHTML() : '') +   // 349
            '<div class="pc-acts">' + acts + '</div>';
    }
    function css() {
        if (document.getElementById("partner-card-css")) return;
        var s = document.createElement("style");
        s.id = "partner-card-css";
        s.textContent =
            '#' + ID + '{background:var(--bg-card);border:1px solid var(--border);border-radius:20px;padding:16px 16px 14px;margin-bottom:16px;box-sizing:border-box;}' +
            '#' + ID + ' .pc-row{display:flex;gap:12px;align-items:flex-start;}' +
            '#' + ID + ' .pc-ico{width:40px;height:40px;border-radius:13px;flex-shrink:0;background:rgba(127,119,221,0.10);display:flex;align-items:center;justify-content:center;}' +
            '#' + ID + ' .pc-txt{flex:1;min-width:0;}' +
            '#' + ID + ' .pc-title{font-size:15.5px;font-weight:900;color:var(--text-m);letter-spacing:-0.3px;word-break:keep-all;line-height:1.4;}' +
            '#' + ID + ' .pc-sub{font-size:13px;font-weight:600;color:var(--text-sub);margin-top:4px;line-height:1.6;word-break:keep-all;}' +
            '#' + ID + ' .pc-acts{display:flex;align-items:center;gap:8px;margin-top:13px;}' +
            '#' + ID + ' .pc-btn{cursor:pointer;text-align:center;font-weight:800;-webkit-tap-highlight-color:transparent;}' +
            '#' + ID + ' .pc-btn.kakao,#' + ID + ' .pc-btn.ink,#' + ID + ' .pc-btn.line{flex:1;padding:13px 10px;border-radius:14px;font-size:14.5px;}' +
            '#' + ID + ' .pc-btn.kakao{background:' + KAKAO + ';color:#3B322C;}' +
            '#' + ID + ' .pc-btn.ink{background:' + INK + ';color:#FFFDF9;}' +
            '#' + ID + ' .pc-btn.line{border:1px solid var(--border);color:var(--text-m);background:transparent;}' +
            '#' + ID + ' .pc-btn.text{flex-shrink:0;padding:13px 6px 13px 10px;font-size:13px;color:var(--text-sub);}' +
            '#' + ID + ' .pc-pre{margin-top:12px;background:var(--bg-sub);border-radius:14px;padding:11px 14px 6px;}' +
            '#' + ID + ' .pc-pre-t{font-size:11.5px;font-weight:800;color:var(--text-sub);margin-bottom:2px;}' +
            '#' + ID + ' .pc-pre-r{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:5px 0;font-size:13px;font-weight:700;color:var(--text-sub);}' +
            '#' + ID + ' .pc-pre-r b{font-weight:800;color:var(--text-m);text-align:right;word-break:keep-all;}' +
            'body.dark-mode #' + ID + ' .pc-btn.ink{background:#FBF8F3;color:#1E2024;}';
        document.head.appendChild(s);
    }

    function place(el) {
        var host = document.getElementById("tab-home");
        if (!host) return false;
        var now = document.getElementById("now-status-card");
        while (now && now.parentNode && now.parentNode !== host) now = now.parentNode;
        if (now && now.parentNode === host) host.insertBefore(el, now.nextSibling); else host.appendChild(el);
        if (typeof window.relayoutHome === "function") setTimeout(window.relayoutHome, 30);
        return true;
    }
    var last = null;
    function paint(s) {
        last = s;
        var el = document.getElementById(ID);
        if (!s) { if (el) el.remove(); return; }
        css();
        if (!el) {
            el = document.createElement("div");
            el.id = ID;
            el.className = "hide-on-senior";
            if (!place(el)) return;
        }
        var html = cardHTML(s);
        if (el.innerHTML !== html) el.innerHTML = html;
    }

    var pulled = {};
    function mount(force) {
        try {
            if (helper() || !role() || !code()) { paint(null); return; }
            var joinedAt = Number(get("tosil_joined_at") || 0);
            if (joinedAt) {
                var js = state(null);
                if (js) paint(js);
                else readFamily(!!force).then(function (f) {   // 360: 첫 카드들이 끝났으면 짝꿍 폰 알림
                    if (!f) return paint(null);
                    return readDevices(!!force).then(function (d) { paint(state(f, d)); });
                });
                // 초대받아 들어온 폰엔 짝꿍 답이 아직 없다 — 그날 한 칸만 받아 본다
                var A = QA();
                if (A && A.myKey() && get(K.welcome) !== "done" && Date.now() - joinedAt <= 3 * DAY) {
                    var day = joinDay() || A.scan().firstMine;
                    // 그 질문을 바로 열 차례면 자주 받아 본다 (로그인이 막 붙는 중일 수 있다) · 아니면 5분에 한 번
                    var gap = joinPending() ? 4000 : 5 * 60000;
                    if (!pulled[day] || Date.now() - pulled[day] > gap) {
                        pulled[day] = Date.now();
                        A.pull(day).then(function (changed) { if (changed) { var s2 = state(null); if (s2) paint(s2); } openJoinQa(); }, function () {});   // 360: 짝꿍 폰 알림 카드를 지우지 않게
                    } else openJoinQa();
                    if (joinPending()) setTimeout(function () { mount(); }, gap + 500);
                }
                return;
            }
            var mark = get(K.mark);
            if (mark === "solo") { paint(null); return; }   // 혼자 쓴다고 했다 — 가족방을 읽지 않는다
            /* 360: 같이 쓰는 집(done)도 읽는다 — 짝꿍 폰에 알림이 안 가면 알려 준다 (가족방 · 보관함은 1분 기억) */
            readFamily(!!force).then(function (f) {
                if (!f || !f.others.length) return paint(state(f, null));
                return readDevices(!!force).then(function (d) { paint(state(f, d)); });
            });
        } catch (e) { console.warn("[짝꿍 카드]", e); }
    }
    window.refreshPartnerCard = mount;

    /* ---------- 누르기 ---------- */
    window.__partnerInvite = function () {
        if (typeof window.sendKakaoInvite === "function") window.sendKakaoInvite("master");
        setTimeout(function () { mount(); }, 600);
    };
    window.__partnerSolo = function () {
        set(K.mark, "solo");
        paint(null);
        toast("다시 띄우지 않을게요. 설정 '가족'에서 언제든 초대할 수 있어요");
    };
    window.__partnerWelcomeDone = function () { set(K.welcome, "done"); paint(null); };
    /* 빌드 349 — '지금 같이 있어요?' 에 답했다: 교대 스위치를 그대로 맞춘다 */
    window.__partnerWhere = function (w) {
        set(K.start, "done");
        paint(null);
        if (typeof window.setDutyWhere === "function") window.setDutyWhere(w === "away" ? "away" : "with");
        toast(w === "away" ? "밖에 있어요로 뒀어요. 들어갈 땐 '교대할게요'를 눌러요" : "아기랑 있어요로 뒀어요. 나갈 땐 위에서 바꿔요");
    };
    window.__partnerDone = function () { set(K.mark, "done"); quietLater(); paint(null); };
    /* 360: 짝꿍 폰 알림 카드 — 닫기는 일주일 쉰다 (설정 '우리 가족' 에서도 볼 수 있다) */
    window.__partnerQuietLater = function () {
        set(K.quiet, Date.now() + 7 * DAY);
        paint(null);
        toast("일주일 뒤에 다시 알려 드릴게요. 설정 '우리 가족'에서도 볼 수 있어요");
    };
    /* 360: 짝꿍에게 켜는 법을 카톡으로 — 짝꿍 폰이 배냇함을 여는 곳에 맞는 말과 길로.
       ⚠️ 카톡 링크는 그 폰의 기본 브라우저로 열린다 (index.html 맨 위). 짝꿍이 그 브라우저로 쓰고 있을 때만 링크가 그 폰의 배냇함에 닿는다:
            아이폰 사파리 탭 → ?guide=home (두는 법이 바로 열린다 · iosguide.js)
            안드로이드 · 컴퓨터 브라우저 → ?guide=push (알림 켜기가 바로 뜬다 · pushcheck.js)
          홈 화면 배냇함 · 플레이 앱은 링크로 열 수 없다 → 글로만 ('홈 화면 배냇함을 열고 …') */
    window.partnerNudgeSend = function (app, push) {
        app = APPS.indexOf(app) > -1 ? app : "web";
        push = PUSHES.indexOf(push) > -1 ? push : "ask";
        var Y = you(), b = baby(), w = role() === "dad" ? "d" : "m", base = "https://happy-baby0303.github.io/";
        var title = Y + " 폰에도 " + b + " 알림이 오게", desc, url, button, link = true;
        if (app === "iphone" && push === "na") {
            desc = "아이폰은 홈 화면에 둔 배냇함에만 알림이 와요. 눌러서 방법을 보고, 홈 화면 배냇함에서 카카오로 시작하면 돼요.";
            url = base + "?guide=home&w=" + w; button = "방법 보기";
        } else if (app === "web" && push !== "na") {
            desc = push === "blocked" ? "알림이 막혀 있어요. 눌러서 켜는 법을 봐 주세요." : "눌러서 배냇함을 열고 '알림 켜기'만 누르면 다음 맘마 때 · 부탁이 이 폰으로 와요.";
            url = base + "?guide=push&w=" + w; button = push === "blocked" ? "켜는 법 보기" : "알림 켜기";
        } else {
            link = false;
            desc = app === "web" ? "지금 쓰는 브라우저는 알림을 못 받아요. 배냇함 앱을 받아서 카카오로 시작하면 이 가족방으로 바로 들어오고, 알림도 와요."
                 : (app === "iphone" ? "홈 화면에 있는 배냇함을 열고 " : "배냇함 앱을 열고 ") +
                   (push === "blocked" ? (app === "iphone" ? "아이폰 설정 → 알림 → 배냇함에서 알림 허용을 켜 주세요." : "폰 설정 → 애플리케이션 → 배냇함 → 알림을 켜 주세요.")
                                       : "알림을 켜 주세요.") + " 다음 맘마 때 · 부탁이 그 폰으로 와요.";
            url = base + "go/?from=nudge"; button = "배냇함 안내";
        }
        var sent = false;
        try {
            if (typeof Kakao !== "undefined" && Kakao.isInitialized && Kakao.isInitialized()) {
                if (link) Kakao.Share.sendDefault({
                    objectType: "feed",
                    content: { title: title, description: desc, imageUrl: base + "icon-512.png", link: { mobileWebUrl: url, webUrl: url } },
                    buttons: [{ title: button, link: { mobileWebUrl: url, webUrl: url } }]
                });
                else Kakao.Share.sendDefault({ objectType: "text", text: title + "\n" + desc, link: { mobileWebUrl: url, webUrl: url }, buttonTitle: button });
                sent = true;
            }
        } catch (e) { console.warn("[짝꿍 알림] 카톡 보내기 실패", e); }
        if (!sent) {
            if (navigator.share) navigator.share({ title: title, text: desc, url: url }).catch(function () {});
            else window.prompt("아래 글을 복사해서 카톡으로 보내 주세요", title + "\n" + desc + " " + url);
        }
        set(K.quiet, Date.now() + 2 * DAY);   // 보냈으니 이틀은 쉰다 — 그사이 켜면 이 카드는 안 뜬다
        if (last && last.kind === "quiet") paint(null);
        toast(Y + " 폰에서 알림을 켜면 이 카드는 사라져요");
    };
    window.__partnerNudge = function () { if (last && last.kind === "quiet") window.partnerNudgeSend(last.app, last.push); };
    window.__partnerQa = function (day, from) {
        if (from === "joined") { set(K.mark, "done"); quietLater(); }
        if (typeof window.openQaSheet === "function") window.openQaSheet(Number(day) || 1);
        else location.href = "diary.html";
        setTimeout(function () { mount(); }, 400);
    };

    /* ---------- script.js 의 초대장이 부른다 ---------- */
    /* 짝꿍 초대장을 보냈다 — 그때 가족방에 있던 사람을 적어 둔다 (나중에 '새로 들어온 사람' 을 가려낸다) */
    window.partnerInviteSent = function () {
        if (helper()) return;
        set(K.sent, Date.now());
        del(K.seen);
        del(K.mark);       // 혼자 쓴다고 했거나 끝났던 집이 다시 초대장을 보냈다 — 카드가 다시 상황을 알려 준다
        readFamily(true).then(function (f) { if (f) set(K.base, JSON.stringify(f.others)); else del(K.base); paint(state(f)); });
    };
    /* 초대장이 닫히는 때 (openFamilyInvite 가 서버에 연 시간) */
    window.partnerInviteUntil = function (t) { if (t > Date.now()) set(K.until, t); };
    /* 초대장 글 — 내가 먼저 답한 질문이 있으면 그 질문으로.
       빌드 317: 문답 창의 '카톡으로 아빠 부르기' 는 지금 보고 있는 쪽(want)을 싣는다. day 는 링크의 qa 가 된다 */
    window.partnerInviteCopy = function (want) {
        var A = QA(), w = 0;
        if (A && A.myKey() && want >= 1) {
            var wd = A.read(Number(want)), mk = A.myKey();
            if (wd[mk] && !wd[A.otherKey(mk)]) w = Number(want);
        }
        var M = me(), Y = you(), b = baby(), day = w || myAloneDay(), q = day ? question(day) : "";
        if (q && M) {
            if (q.length > 60) q = q.slice(0, 58) + "…";
            return { title: M + "가 문답에 먼저 답했어요",
                     desc: "「" + q + "」 " + Y + " 답을 쓰면 서로의 답이 열려요. " + b + " 기록도 같이 봐요.", day: day };
        }
        /* 빌드 349: '기록, 같이 봐요' 는 다른 기록 앱을 쓰는 사람에게 눌러 볼 까닭이 안 된다 — 교대 육아로.
           시각(21:00쯤)은 싣지 않는다. 카톡은 다음 날 열어 볼 수도 있다 */
        return { title: b + " 지금 어떤지, " + (M ? Y + " 폰에서도 봐요" : "같이 봐요"),
                 desc: "마지막 맘마 · 다음 맘마 때 · 졸려할 때가 " + (M ? Y + " 폰" : "다른 사람 폰") + "에도 바로 떠요. 교대할 땐 넘겨줄 말도 남겨요.", day: 0 };
    };

    /* ---------- 언제 다시 보나 ---------- */
    var timer = null;
    function tick() {
        clearTimeout(timer);
        // 초대장이 열려 있는 동안엔 들어왔는지 가끔 본다 (화면이 켜져 있을 때만 · 90초에 한 번)
        timer = setTimeout(function () {
            if (!document.hidden && last && last.kind === "sent") mount(true);
            tick();
        }, 90000);
    }
    function boot() {
        [3500, 8000, 15000, 30000].forEach(function (t) { setTimeout(function () { if (!document.getElementById(ID) || t === 3500) mount(); }, t); });
        document.addEventListener("visibilitychange", function () { if (!document.hidden) mount(true); });
        tick();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.partnerCardDebug = function () {
        return readFamily(true).then(function (f) {
            console.log("가족방:", f, "· 지금 카드:", state(f), "· 표시:", get(K.mark), "· 보낸 때:", get(K.sent), "· 닫히는 때:", get(K.until));
            return state(f);
        });
    };
    window.__partnerTest = { state: state, cardHTML: cardHTML, whenText: whenText, paint: paint, K: K, quietState: quietState, quietFix: quietFix };
})();

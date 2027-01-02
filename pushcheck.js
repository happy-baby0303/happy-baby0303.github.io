/* ============================================================
   배냇함 — 알림 켜기 · 알림 점검 (pushcheck.js)

   ⚠️ 안드로이드에서 알림 허용을 묻는 곳이 설정 안쪽 '가족 알림' 하나뿐이었다.
      처음 깐 폰은 허용 전이라 수유 · 육퇴 · 가족 알림이 하나도 안 왔고,
      화면 어디에도 그렇다는 말이 없었다. 앱(플레이 스토어 앱)으로 새로 깔면 특히 그렇다 —
      크롬에서 허용해 둔 것과 앱의 허용은 따로다.

   그래서 이 파일이 하는 일
     1. 알림을 켤 때가 된 순간에 묻는다
        · 첫 수유 · 기저귀를 적은 직후 — "다음 맘마는 오후 5시쯤이에요. 그때 알려 드릴까요?"
        · 홈에 작은 카드 — 꺼져 있을 때만, 닫으면 며칠 뒤에 한 번 더
     2. 설정에 '수유 · 기저귀 알림' 카드와 '알림이 안 오나요?' 점검
     3. 점검은 알림이 폰에 뜨기까지 거치는 곳을 차례로 본다

         ① 이 폰에서 알림 허용        (폰 · 크롬 설정)
         ② 알림 받을 준비             (서비스워커)
         ③ 로그인
         ④ 이 폰 등록                 (알림 주소 = 토큰)
         ⑤ 알림 서버                  (서버 코드가 새것인지 · 정기 작업이 도는지)
         ⑥ 서버에 이 폰 저장          (users 문서의 fcm_tokens)
         ⑦ 가족 연결                  (families 명단 · 다른 가족 폰)
         ⑧ 육퇴 알림 · ⑨ 수유 · 기저귀 알림 · ⑩ 졸릴 때 알림 · ⑪ 바꿀 때 알림

        ⑤~⑪ 은 functions 의 pushCheck 가 본 그대로를 받아 온다.
        결과는 글로 복사할 수 있다 — 그대로 보내 주면 어디가 문제인지 바로 안다.

   index.html 에서 carealarm.js 다음, settingscards.js 앞에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var SERVER_EXPECT = "2026-11-02";   // functions/index.js 의 SERVER_VERSION 과 같아야 한다
    var SLEEPY_SINCE = "2026-10-25";    // 졸릴 때 알림이 들어간 서버
    var NEXT_SINCE = "2026-11-02";      // 바꿀 때 알림이 들어간 서버
    var INK = "#4A413C", PURPLE = "#7F77DD";
    var OK = "#5B9A6E", WARN = "#B07A22", BAD = "#C9574B", WAIT = "#B5AAA0";
    var ASK_KEY = "tosil_pushask";      // { n: 닫은 횟수, at: 마지막으로 닫은 시각, feed: 기록 직후에 물어봤나 }

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }
    function code() { return (typeof window.getSyncCode === "function" && window.getSyncCode()) || localStorage.getItem("family_sync_code") || ""; }
    function perm() { return ("Notification" in window) ? Notification.permission : "unsupported"; }
    function every(key) { var v = parseInt(localStorage.getItem(key), 10); return isNaN(v) ? 180 : v; }
    function sleepyOn() { return typeof window.sleepyPushOn === "function" ? window.sleepyPushOn() : localStorage.getItem("tosil_sleepy_push") !== "off"; }
    function nextOn() { return typeof window.nextPushOn === "function" ? window.nextPushOn() : localStorage.getItem("tosil_next_push") !== "off"; }
    function hm(m) { var h = Math.floor(m / 60), mm = m % 60; return h ? (h + "시간" + (mm ? " " + mm + "분" : "")) : (mm + "분"); }
    function kTime(ts) {
        var d = new Date(ts), h = d.getHours(), m = d.getMinutes(), hh = h % 12 === 0 ? 12 : h % 12;
        return (h < 12 ? "오전 " : "오후 ") + hh + "시" + (m ? " " + m + "분" : "");
    }
    function bucketTime(b) { return /^\d\d:\d\d$/.test(b || "") ? kTime(new Date().setHours(Number(b.slice(0, 2)), Number(b.slice(3, 5)), 0, 0)) : (b || ""); }
    function md(key) { var p = String(key || "").split("-"); return p.length === 3 ? Number(p[1]) + "월 " + Number(p[2]) + "일" : ""; }
    function dayWord(ms) {   // 오늘 · 내일 · 11월 9일
        var d = new Date(ms), a = new Date(ms), t = new Date();
        a.setHours(0, 0, 0, 0); t.setHours(0, 0, 0, 0);
        var n = Math.round((a - t) / 86400000);
        return n === 0 ? "오늘" : n === 1 ? "내일" : (d.getMonth() + 1) + "월 " + d.getDate() + "일";
    }
    function ago(ms) {
        var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
        if (m < 1) return "방금";
        if (m < 60) return m + "분 전";
        if (m < 48 * 60) return Math.round(m / 60) + "시간 전";
        return Math.round(m / 1440) + "일 전";
    }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function readAsk() { try { return JSON.parse(localStorage.getItem(ASK_KEY)) || {}; } catch (e) { return {}; } }
    function writeAsk(o) { try { localStorage.setItem(ASK_KEY, JSON.stringify(o)); } catch (e) {} }

    var ua = navigator.userAgent || "";
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.indexOf("Mac") > -1 && "ontouchend" in document);
    function standalone() {
        if (window.__NATIVE_APP__ === true) return true;   // 크롬 없이 뜨는 앱 껍데기 (native.js)
        return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
               document.referrer.indexOf("android-app://") === 0 || window.navigator.standalone === true;
    }

    /* 알림이 꺼져 있을 때 켜는 곳 — 어디서 열었는지에 따라 다르다.
       ⚠️ 앱(플레이 스토어 앱 · 홈 화면 아이콘)에는 주소창이 없다. '주소창 왼쪽 자물쇠' 는 크롬에서만 맞는 말이다 */
    function deniedHelp() {
        if (isIOS) return "아이폰 설정 → 알림 → 배냇함에서 '알림 허용' 을 켜 주세요.";
        if (standalone()) return "폰 설정 → 애플리케이션 → 배냇함 → 알림을 켜 주세요.";
        return "크롬 주소창 왼쪽 아이콘 → 권한 → 알림을 '허용' 으로 바꿔 주세요.";
    }
    window.pushDeniedHelp = deniedHelp;

    /* 359: 이 폰에 알림이 올 수 있는가
         ok      — 허용됨
         ios-tab — 아이폰 사파리 탭(인스타 · 카톡 안 포함): 알림 자체가 없다. 홈 화면에 둔 배냇함에서만 온다
         ask     — 아직 안 물었다 (안드로이드 · 아이폰 홈 화면 배냇함 · 플레이 앱)
         denied  — 막아 둠
         none    — 이 브라우저엔 알림이 없다 (오래된 브라우저 · iOS 16.4 전 홈 화면 앱 — iospush.js 가 업데이트를 권한다) */
    function where() {
        var p = perm();
        if (p === "granted") return "ok";
        if (isIOS && !standalone()) return "ios-tab";
        if (p === "unsupported") return "none";
        return p === "denied" ? "denied" : "ask";
    }
    window.pushWhere = where;

    /* ---------- 1. 알림 켜기 ---------- */

    /* 허용을 묻고, 허용되면 서버에 이 폰을 적고 알림 시각들을 다시 올린다.
       ⚠️ 사람이 버튼을 누른 그 순간에 불러야 폰이 물어봐 준다 (그냥 부르면 조용히 무시된다) */
    window.askPush = async function () {
        if (perm() === "unsupported" || typeof window.requestPushPermission !== "function") return false;
        if (perm() === "denied") { toast(deniedHelp()); return false; }
        var ok = await window.requestPushPermission();
        if (ok) {
            try { if (typeof window.refreshCareAlarm === "function") window.refreshCareAlarm(true); } catch (e) {}
            try { if (typeof window.syncBedtimeReminder === "function") window.syncBedtimeReminder(true); } catch (e) {}
        }
        redrawAll();
        return ok;
    };

    function ready() {
        return !!(localStorage.getItem("tosil_babyName") && localStorage.getItem("tosil_startDate")) &&
               (!!localStorage.getItem("tosil_firstfill") || (localStorage.getItem("tosil_tracker_records") || "[]").length > 2);
    }

    /* 처음 깐 날, 아직 아무것도 안 적었으면 홈 카드를 띄우지 않는다.
       ⚠️ 첫 화면에 '알림이 아직 꺼져 있어요' 가 기록 버튼보다 먼저 떠서, 기록 버튼이 화면 아래로 밀렸다.
          첫 기록을 남기면 그 자리에서 묻고(afterSaveAsk), 하루가 지나면 카드로 한 번 더 묻는다. */
    function tooEarly() {
        var recs = []; try { recs = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) {}
        if (recs.length) return false;
        var since = 0; try { since = Number(localStorage.getItem("tosil_pushask_since")) || 0; } catch (e) {}
        if (!since) { try { localStorage.setItem("tosil_pushask_since", String(Date.now())); } catch (e) {} return true; }
        return Date.now() - since < 20 * 3600000;
    }

    /* 홈 카드 — 알림이 꺼져 있을 때만. 닫으면 사흘 뒤 한 번 더, 세 번 닫으면 그만 (설정에서는 언제든 켤 수 있다) */
    function askCardWanted() {
        /* 359: 아이폰도 — 사파리 탭이면 '홈 화면 배냇함에서 와요', 홈 화면 배냇함이면 안드로이드와 같은 '켜기'
                (예전엔 아이폰을 빼고 iospush.js 가 로그인 직후에 쪽지를 띄웠다) */
        var w = where();
        if (w === "ok" || w === "none") return false;
        if (!ready()) return false;
        if (tooEarly()) return false;
        var a = readAsk();
        if ((a.n || 0) >= 3) return false;
        if (a.at && Date.now() - a.at < 3 * 86400000) return false;
        return true;
    }
    function askCardHTML() {
        var denied = perm() === "denied", tab = where() === "ios-tab";
        var senior = localStorage.getItem("user_role") === "senior";
        var what = senior ? "맘마 시간, 가족이 남긴 말" : "맘마 시간, 육퇴, 가족이 남긴 부탁";
        var title = tab ? "지금은 사파리라 알림이 안 와요" : denied ? "이 폰은 알림이 꺼져 있어요" : "알림이 아직 꺼져 있어요";
        var sub = tab ? "홈 화면에 둔 배냇함에서 " + what + "을 알려 드려요" : what + "을 폰으로 알려 드려요";
        var btn = tab ? "방법 보기" : denied ? "켜는 법" : "켜기";
        return '<div style="display:flex; align-items:center; gap:12px;">' +
                '<div style="width:38px; height:38px; border-radius:12px; flex-shrink:0; background:rgba(127,119,221,0.10); display:flex; align-items:center; justify-content:center; font-size:19px;"><svg class="bn-ico" width="24" height="24" aria-hidden="true"><use href="#bn-bell"/></svg></div>' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:14.5px; font-weight:900; color:' + INK + ';">' + title + '</div>' +
                    '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub); margin-top:2px; line-height:1.5; word-break:keep-all;">' + sub + '</div>' +
                    '<div onclick="window.__pushAskLater()" style="display:inline-block; margin-top:5px; font-size:12px; font-weight:700; color:#A3958A; cursor:pointer; text-decoration:underline; text-underline-offset:2px;">나중에</div>' +
                '</div>' +
                '<div onclick="window.__pushAskTap()" style="flex-shrink:0; align-self:center; padding:10px 15px; border-radius:12px; background:' + INK + '; color:#FFF; font-size:13.5px; font-weight:800; cursor:pointer; white-space:nowrap;">' + btn + '</div>' +
            '</div>';
    }
    function mountAskCard() {
        var old = document.getElementById("home-push-ask");
        if (!askCardWanted()) { if (old) old.remove(); return; }
        var host = document.getElementById("tab-home");
        if (!host) return;
        if (!old) {
            old = document.createElement("div");
            old.id = "home-push-ask";
            old.style.cssText = "background:var(--bg-card); border:1px solid var(--border); border-radius:18px; padding:14px 16px; margin-bottom:14px; box-sizing:border-box;";
            var anchor = document.getElementById("duty-away-card") || document.getElementById("duty-seg-wrap") || document.getElementById("senior-status-board");
            if (anchor && anchor.parentNode === host) host.insertBefore(old, anchor.nextSibling);
            else {
                var now = document.getElementById("now-status-card");
                while (now && now.parentNode && now.parentNode !== host) now = now.parentNode;
                if (now && now.parentNode === host) host.insertBefore(old, now); else host.appendChild(old);
            }
        }
        old.innerHTML = askCardHTML();
    }
    window.__pushAskTap = async function () {
        if (where() === "ios-tab") { if (typeof window.openIosGuide === "function") window.openIosGuide({ from: "card" }); return; }
        if (perm() === "denied") return window.openPushCheck();
        var ok = await window.askPush();
        toast(ok ? "이제 알림이 와요" : (perm() === "denied" ? deniedHelp() : "알림을 켜지 않았어요. 설정에서 언제든 켤 수 있어요"));
        mountAskCard();
    };
    window.__pushAskLater = function () {
        var a = readAsk(); a.n = (a.n || 0) + 1; a.at = Date.now(); writeAsk(a);
        var c = document.getElementById("home-push-ask"); if (c) c.remove();
    };

    /* 359: 아이폰 사파리 탭 — 켤 길이 없다. 같은 순간에 '알림은 홈 화면 배냇함에서 와요' 와 두는 법 (iosguide.js)
       '알겠어요' 든 바깥을 누르든 홈 카드는 사흘 쉰다 (안드로이드 '괜찮아요' 와 같다) */
    function iosAfterSave(line) {
        var w = document.createElement("div");
        w.id = "pushask-sheet";
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100004; background:rgba(43,36,30,0.45); display:flex; align-items:flex-end; justify-content:center;");
        function close() { w.remove(); var a2 = readAsk(); a2.at = Date.now(); writeAsk(a2); mountAskCard(); }
        w.onclick = function (e) { if (e.target === w) close(); };
        w.innerHTML =
            '<div style="width:100%; max-width:480px; max-height:92vh; max-height:92dvh; overflow-y:auto; background:var(--bg-card); border-radius:24px 24px 0 0; padding:24px 20px calc(22px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box;">' +
                '<div style="font-size:18px; font-weight:900; color:' + INK + '; line-height:1.45; word-break:keep-all;">' + esc(line.replace(/\.$/, "")) + '<br>알림은 홈 화면 배냇함에서 와요</div>' +
                '<div style="font-size:13px; font-weight:600; color:var(--text-sub); margin:8px 0 16px; line-height:1.6; word-break:keep-all;">아이폰은 사파리에선 알림을 안 보내 줘요<br>한 번만 옮겨 두면 그때부터 와요</div>' +
                (typeof window.iosGuideSteps === "function" ? window.iosGuideSteps() : "") +
                '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub); margin:14px 2px 0; line-height:1.6; word-break:keep-all;">홈 화면 배냇함에서 카카오로 시작하면 지금 기록이 그대로 이어져요</div>' +
                '<div id="pushask-yes" style="text-align:center; padding:15px; margin-top:16px; border-radius:14px; background:' + INK + '; color:#FFF; font-size:15px; font-weight:900; cursor:pointer;">알겠어요</div>' +
            '</div>';
        document.body.appendChild(w);
        document.getElementById("pushask-yes").onclick = close;
    }

    /* 첫 수유 · 기저귀를 적은 직후 — 제일 알림이 필요해 보이는 순간에 한 번만 묻는다 */
    function afterSaveAsk() {
        var wh = where();   // 359: 아이폰도 (사파리 탭 · 홈 화면 배냇함)
        if ((wh !== "ask" && wh !== "ios-tab") || !ready()) return;
        var a = readAsk();
        if (a.feed) return;
        var recs = []; try { recs = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) {}
        var last = recs.filter(function (r) { return r && (r.type === "feed" || r.type === "diaper"); })   // 이유식도 맘마 (알림과 같은 규칙)
                       .sort(function (x, y) { return Number(y.timestamp) - Number(x.timestamp); })[0];
        if (!last || Date.now() - Number(last.timestamp) > 30 * 60000) return;   // 방금 적은 게 아니면 묻지 않는다
        var gap = every(last.type === "feed" ? "tosil_feed_interval" : "tosil_diaper_interval");
        if (!(gap > 0)) return;
        a.feed = Date.now(); writeAsk(a);
        /* 358: 맘마 알림이 꿈이 리듬에 맞춰져 있으면 그 시각으로 (carealarm.js careAlarmPlan · 알림이 실제로 오는 때) */
        var cp = (last.type === "feed" && typeof window.careAlarmPlan === "function") ? ((window.careAlarmPlan() || {}).feed || null) : null;
        var at0 = (cp && cp.from === Number(last.timestamp)) ? cp.at : Number(last.timestamp) + gap * 60000;
        var when = kTime(Math.round(at0 / 600000) * 600000);   // '6시 39분쯤' 보다 '6시 40분쯤'
        var line = last.type === "feed" ? "다음 맘마는 " + when + "쯤이에요." : "다음 기저귀는 " + when + "쯤 보면 돼요.";
        if (wh === "ios-tab") return iosAfterSave(line);
        var w = document.createElement("div");
        w.id = "pushask-sheet";
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100004; background:rgba(43,36,30,0.45); display:flex; align-items:flex-end; justify-content:center;");
        w.onclick = function (e) { if (e.target === w) w.remove(); };
        w.innerHTML =
            '<div style="width:100%; max-width:480px; background:var(--bg-card); border-radius:24px 24px 0 0; padding:24px 20px calc(22px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box;">' +
                '<div style="font-size:18px; font-weight:900; color:' + INK + '; line-height:1.45; word-break:keep-all;">' + esc(line) + '<br>그때 알려 드릴까요?</div>' +
                '<div style="font-size:13px; font-weight:600; color:var(--text-sub); margin:8px 0 18px; line-height:1.6; word-break:keep-all;">앱을 닫아 둬도 폰으로 알려 드려요. 육퇴 시간과 가족이 남긴 부탁도 같이 와요.</div>' +
                '<div id="pushask-yes" style="text-align:center; padding:15px; border-radius:14px; background:' + INK + '; color:#FFF; font-size:15px; font-weight:900; cursor:pointer;">알려 주세요</div>' +
                '<div id="pushask-no" style="text-align:center; padding:13px; margin-top:6px; font-size:13.5px; font-weight:700; color:var(--text-sub); cursor:pointer;">괜찮아요</div>' +
            '</div>';
        document.body.appendChild(w);
        document.getElementById("pushask-yes").onclick = async function () {
            w.remove();
            var ok = await window.askPush();
            toast(ok ? when + "쯤 알려 드릴게요" : (perm() === "denied" ? deniedHelp() : "알림을 켜지 않았어요. 설정에서 언제든 켤 수 있어요"));
        };
        /* '괜찮아요' 라고 했으면 홈 카드도 사흘 쉰다 (방금 거절했는데 홈에 또 '알림이 꺼져 있어요' 가 떴다) */
        document.getElementById("pushask-no").onclick = function () { w.remove(); var a2 = readAsk(); a2.at = Date.now(); writeAsk(a2); mountAskCard(); };
    }
    function hookSave() {
        var orig = window.saveTrackerToFirebase;
        if (typeof orig !== "function" || orig.__ask) return;
        var wrapped = function () {
            var out = orig.apply(this, arguments);
            setTimeout(afterSaveAsk, 1300);
            return out;
        };
        wrapped.__ask = true;
        if (orig.__care) wrapped.__care = true;
        window.saveTrackerToFirebase = wrapped;
    }

    /* ---------- 2. 설정 카드 ---------- */

    var CARD = "display:flex; align-items:center; gap:14px; background:var(--bg-card); padding:18px 20px; border-radius:16px; " +
               "border:1px solid var(--border); margin-bottom:12px; box-sizing:border-box; width:100%; cursor:pointer;";

    function careCardHTML() {
        var f = every("tosil_feed_interval"), d = every("tosil_diaper_interval"), z = sleepyOn(), nx = nextOn();
        var on = f > 0 || d > 0 || z || nx;
        var p = perm();
        var line;
        if (!on) line = '지금은 꺼져 있어요';
        // 막아 둔 알림(denied)은 눌러서 켤 수 없다 — 누르면 켜는 법이 열린다. 가족 알림 칸과 같은 말로 (script.js pushPermLine)
        /* 359: 아이폰 사파리 탭 — '이 브라우저는 알림을 지원하지 않아요' 가 아니라 홈 화면 배냇함에서 온다 */
        else if (where() === "ios-tab") line = '<span style="color:' + WARN + '; font-weight:800;">지금은 사파리라 알림이 안 와요</span><br>홈 화면에 둔 배냇함에서 와요' +
                '  <span style="color:' + PURPLE + '; font-weight:800;">바꾸기 ›</span>';
        else if (p !== "granted") line = '<span style="color:' + WARN + '; font-weight:800;">' + (typeof window.pushPermLine === "function" ? window.pushPermLine(p) : "이 폰 알림이 꺼져 있어요") + '</span>';
        else {
            /* 한 줄에 다 넣으면 '바꾸기 ›' 만 다음 줄로 떨어진다. 졸릴 때 · 바꿀 때는 둘째 줄로 */
            var t = [f > 0 ? "맘마 " + hm(f) : "", d > 0 ? "기저귀 " + hm(d) : ""].filter(Boolean).join(" · ");   // 341: 폰 알림 글 · 설정 창과 같은 말
            /* 358: 맘마가 리듬에 맞춰져 있으면 '맘마 3시간' 이 아니다 — '맘마 꿈이 리듬대로 · 기저귀 3시간마다' */
            var auto = f > 0 && typeof window.careFeedAuto === "function" && window.careFeedAuto();
            var tt = auto ? [(localStorage.getItem("tosil_babyName") || "아기") + " 리듬대로", d > 0 ? "기저귀 " + hm(d) + "마다" : ""].filter(Boolean).join(" · ")
                          : (t ? t + "마다" : "");
            if (auto) tt = "맘마 " + tt;
            var more = [z ? "졸릴 때" : "", nx ? "바꿀 때" : ""].filter(Boolean).join(" · ");
            /* 341: 다음 알림이 언제인지 한 줄 (alarminfo.js) — 예전엔 알림이 와 봐야 되는 줄 알았다 */
            var soon = typeof window.careNextSummary === "function" ? window.careNextSummary() : "";
            line = (tt ? esc(tt) + (more ? "<br>" + more + "도" : "") : more) + ' 알려 드려요' +
                   (soon ? '<br><span style="color:var(--text-s); font-weight:800;">' + esc(soon) + '</span>' : '') +
                   '  <span style="color:' + PURPLE + '; font-weight:800;">바꾸기 ›</span>';
        }
        return '<svg class="bn-ico" width="26" height="26" aria-hidden="true"><use href="#bn-bottle"/></svg>' +   // ⚠️ 예전엔 🍼 이모지
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:15px; font-weight:900; color:var(--text-m);">맘마 · 기저귀 · 졸릴 때 알림</div>' +
                '<div style="font-size:12px; font-weight:600; color:var(--text-sub); margin-top:2px; word-break:keep-all;">' + line + '</div>' +
            '</div>';
    }
    function checkCardHTML() {
        return '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:14px; font-weight:800; color:var(--text-m);">알림이 안 오나요?</div>' +
                '<div style="font-size:12px; font-weight:600; color:var(--text-sub); margin-top:2px;">어디가 끊겼는지 차례로 볼게요</div>' +
            '</div>' +
            '<div style="font-size:13px; font-weight:800; color:' + PURPLE + '; flex-shrink:0;">점검하기 ›</div>';
    }
    async function onCareCard() {
        var on = every("tosil_feed_interval") > 0 || every("tosil_diaper_interval") > 0 || sleepyOn() || nextOn();
        if (on && perm() === "default") {
            var ok = await window.askPush();
            return toast(ok ? "이제 맘마 · 기저귀 · 졸릴 때 알려 드릴게요" : "알림을 허용해야 폰으로 알려 드릴 수 있어요");
        }
        if (on && perm() === "denied") return window.openPushCheck();
        if (typeof window.openTrackerSettings === "function") window.openTrackerSettings();
    }
    function redrawCare() {
        var a = document.getElementById("care-alarm-card");
        if (a) a.innerHTML = careCardHTML();
    }
    function redrawAll() {
        redrawCare();
        mountAskCard();
        if (typeof window.redrawPushPermissionCard === "function") window.redrawPushPermissionCard();
    }
    window.redrawCareAlarmCard = redrawCare;

    /* 359: 알림 설정 창 맨 위 — 이 폰에 알림이 안 오면 왜인지 한 줄 (alarminfo.js 가 그린다).
       창은 '앱을 닫아 둬도 폰으로 알려 드려요' 라고만 해서, 켜 두지 않은 폰 · 아이폰 사파리에서도 오는 줄 알았다 */
    window.pushStateRowHTML = function () {
        var w = where();
        if (w === "ok") return "";
        var t, go = "", act = "";
        if (w === "ios-tab") { t = "지금은 사파리라 알림이 안 와요"; go = "홈 화면에 두기 ›"; act = "window.openIosGuide && window.openIosGuide({from:'settings'})"; }
        else if (w === "ask") { t = "이 폰은 아직 알림이 꺼져 있어요"; go = "켜기 ›"; act = "window.__pushRowTap()"; }
        else if (w === "denied") { t = "이 폰은 알림을 막아 뒀어요"; go = "켜는 법 ›"; act = "window.__pushBlockedTap && window.__pushBlockedTap()"; }
        else t = "이 브라우저에선 알림이 안 와요";
        return '<div' + (act ? ' role="button" onclick="' + act + '"' : '') +
               ' style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:12px; padding:11px 14px; border-radius:14px; background:rgba(176,122,34,0.09); text-align:left;' + (act ? ' cursor:pointer;' : '') + '">' +
               '<span style="font-size:13px; font-weight:800; color:' + WARN + '; line-height:1.5; word-break:keep-all;">' + t + '</span>' +
               (go ? '<span style="font-size:13px; font-weight:900; color:' + INK + '; white-space:nowrap; flex-shrink:0;">' + go + '</span>' : '') + '</div>';
    };
    /* '켜기' — 누른 그 순간에 폰이 묻게 (askPush 는 첫 줄에서 바로 허용 창을 부른다) */
    window.__pushRowTap = async function () {
        var ok = await window.askPush();
        toast(ok ? "이제 알림이 와요" : (perm() === "denied" ? deniedHelp() : "알림을 켜지 않았어요. 설정에서 언제든 켤 수 있어요"));
        try { if (typeof window.refreshAlarmInfo === "function") window.refreshAlarmInfo(); } catch (e) {}
    };

    (function mount() {
        var _origin = window.renderSettingsTab;
        window.renderSettingsTab = function () {
            var out;
            if (typeof _origin === "function") out = _origin.apply(this, arguments);
            var container = document.getElementById("tab-settings");
            if (!container) return out;
            if (!document.getElementById("care-alarm-card")) {
                var a = document.createElement("div");
                a.id = "care-alarm-card";
                a.className = "bnh-settings-card";
                a.style.cssText = CARD;
                a.innerHTML = careCardHTML();
                a.onclick = onCareCard;
                container.appendChild(a);
            } else redrawCare();
            if (!document.getElementById("pushcheck-card")) {
                var b = document.createElement("div");
                b.id = "pushcheck-card";
                b.className = "bnh-settings-card";
                b.style.cssText = CARD.replace("padding:18px 20px", "padding:15px 20px") + " background:var(--bg-sub); border-style:dashed;";
                b.innerHTML = checkCardHTML();
                b.onclick = function () { window.openPushCheck(); };
                container.appendChild(b);
            }
            return out;
        };
    })();

    /* 알림 텀을 저장하면 카드 글도 바로 바뀌게.
       ⚠️ 텀을 정해도 이 폰이 알림 허용을 안 했으면 아무것도 안 왔다. 저장 버튼을 누른 그 순간에 허용을 묻는다. */
    var _saveSet = window.saveTrackerSettings;
    if (typeof _saveSet === "function") {
        window.saveTrackerSettings = function () {
            var out = _saveSet.apply(this, arguments);
            var f = every("tosil_feed_interval"), d = every("tosil_diaper_interval");
            if ((f > 0 || d > 0 || sleepyOn() || nextOn()) && perm() === "default") window.askPush();
            setTimeout(redrawCare, 50);
            return out;
        };
    }

    /* ---------- 3. 점검 시트 ---------- */

    var ROWS = [
        ["perm", "이 폰의 알림 허용"],
        ["sw", "알림 받을 준비"],
        ["auth", "로그인"],
        ["token", "이 폰 등록"],
        ["job", "알림 서버"],
        ["server", "서버에 이 폰 저장"],
        ["family", "가족 연결"],
        ["bed", "육퇴 알림"],
        ["care", "맘마 · 기저귀 알림"],
        ["sleepy", "졸릴 때 알림"],
        ["next", "바꿀 때 알림"]
    ];
    var state = {};       // id → { s: ok|warn|bad|wait|off, d: 설명, a: [버튼 글, 할 일] }
    var running = false, lastToken = "";

    function set(id, s, d, a) { state[id] = { s: s, d: d || "", a: a || null }; paint(); }

    function mark(s) {
        var c = s === "ok" ? OK : s === "warn" ? WARN : s === "bad" ? BAD : WAIT;
        var t = s === "ok" ? "✓" : s === "warn" ? "!" : s === "bad" ? "✕" : (s === "off" ? "–" : "·");
        return '<div style="width:22px; height:22px; border-radius:50%; flex-shrink:0; margin-top:1px; display:flex; align-items:center; justify-content:center; ' +
               'background:' + (s === "wait" || s === "off" ? "var(--bg-sub)" : c) + '; color:' + (s === "wait" || s === "off" ? WAIT : "#FFF") + '; font-size:12px; font-weight:900;">' + t + '</div>';
    }

    function paint() {
        var list = document.getElementById("pc-list");
        if (!list) return;
        list.innerHTML = ROWS.map(function (r) {
            var x = state[r[0]] || { s: "wait", d: "" };
            return '<div style="display:flex; gap:12px; padding:13px 0; border-bottom:1px solid var(--border);">' +
                mark(x.s) +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:14px; font-weight:800; color:var(--text-m);">' + esc(r[1]) + '</div>' +
                    (x.d ? '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub); margin-top:3px; line-height:1.55; word-break:keep-all;">' + esc(x.d) + '</div>' : '') +
                    (x.a ? '<div onclick="window.__pcAct(\'' + x.a[1] + '\')" style="display:inline-block; margin-top:8px; padding:7px 12px; border-radius:10px; background:rgba(127,119,221,0.1); color:' + PURPLE + '; font-size:12.5px; font-weight:800; cursor:pointer;">' + esc(x.a[0]) + '</div>' : '') +
                '</div>' +
            '</div>';
        }).join("");
    }

    function sheet() {
        var old = document.getElementById("pushcheck-sheet");
        if (old) old.remove();
        var w = document.createElement("div");
        w.id = "pushcheck-sheet";
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100004; background:rgba(43,36,30,0.5); display:flex; align-items:flex-end; justify-content:center;");
        w.onclick = function (e) { if (e.target === w) w.remove(); };
        w.innerHTML =
            '<div style="width:100%; max-width:480px; max-height:88vh; overflow-y:auto; background:var(--bg-card); border-radius:24px 24px 0 0; ' +
                'padding:22px 20px calc(24px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box;">' +
                '<div style="display:flex; justify-content:space-between; align-items:center;">' +
                    '<div style="font-size:18px; font-weight:900; color:var(--text-m);">알림 점검</div>' +
                    '<div onclick="document.getElementById(\'pushcheck-sheet\').remove()" style="font-size:24px; font-weight:300; color:var(--text-sub); cursor:pointer; line-height:1; padding:0 0 6px 12px;">×</div>' +
                '</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub); margin:4px 0 6px; line-height:1.6;">알림이 폰에 뜨기까지 거치는 곳을 차례로 봐요.</div>' +
                '<div id="pc-list"></div>' +
                '<div id="pc-test" onclick="window.__pcAct(\'test\')" style="margin-top:18px; text-align:center; padding:15px; border-radius:14px; background:' + INK + '; color:#FFF; font-size:15px; font-weight:900; cursor:pointer;">이 폰으로 시험 알림 보내기</div>' +
                '<div id="pc-test-msg" style="font-size:12.5px; font-weight:600; color:var(--text-sub); text-align:center; margin-top:10px; line-height:1.6; word-break:keep-all;"></div>' +
                '<div style="display:flex; gap:8px; margin-top:12px;">' +
                    '<div onclick="window.__pcAct(\'rerun\')" style="flex:1; text-align:center; padding:13px; border-radius:13px; background:var(--bg-sub); color:var(--text-m); font-size:13.5px; font-weight:800; cursor:pointer;">다시 점검</div>' +
                    '<div onclick="window.__pcAct(\'copy\')" style="flex:1; text-align:center; padding:13px; border-radius:13px; background:var(--bg-sub); color:var(--text-m); font-size:13.5px; font-weight:800; cursor:pointer;">결과 복사하기</div>' +
                '</div>' +
            '</div>';
        document.body.appendChild(w);
    }

    window.openPushCheck = function () {
        state = {};
        sheet();
        paint();
        run();
    };

    async function waitAuth(ms) {
        var t = Date.now();
        while (Date.now() - t < ms) {
            if (window.auth && window.auth.currentUser) return window.auth.currentUser;
            await sleep(250);
        }
        return (window.auth && window.auth.currentUser) || null;
    }

    async function callCheck(extra) {
        if (!window.functions || typeof window.httpsCallable !== "function") throw { code: "no-functions" };
        var body = { syncCode: code(), token: lastToken || "" };
        Object.keys(extra || {}).forEach(function (k) { body[k] = extra[k]; });
        var r = await window.httpsCallable(window.functions, "pushCheck")(body);
        return (r && r.data) || {};
    }

    function serverErr(e) {
        var c = String((e && (e.code || e.message)) || e || "");
        if (c === "no-functions") return "서버 연결이 아직 준비되지 않았어요. 잠시 뒤 '다시 점검' 을 눌러 주세요.";
        if (/not-found|NOT_FOUND/i.test(c)) return "알림 서버에 점검 기능이 아직 없어요. 서버(functions)를 새로 올려야 해요.";
        if (/unauthenticated/i.test(c)) return "로그인이 풀려 있어요. 앱을 다시 열어 주세요.";
        if (/unavailable|network|internal|deadline/i.test(c)) return "서버에 닿지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";
        return "서버에서 오류가 났어요 (" + c.slice(0, 60) + ")";
    }
    function writeErr(r) {
        var c = String((r && r.code) || "");
        if (/permission/i.test(c)) return "가족 서버에 알림 시각을 적지 못했어요 (보안 규칙이 막고 있어요).";
        if (c === "no-family") return "가족 코드가 없어요.";
        if (c === "not-ready") return "서버 연결이 아직 준비되지 않았어요.";
        return "알림 시각을 적지 못했어요 (" + c.slice(0, 40) + ")";
    }

    async function run() {
        if (running) return;
        running = true;
        try {
            /* ① 허용 */
            var p = perm();
            if (p === "granted") set("perm", "ok", "허용돼 있어요");
            else if (p === "default") set("perm", "warn", "아직 허용하지 않았어요. 허용해야 이 폰으로 알림이 와요.", ["알림 허용하기", "allow"]);
            else if (p === "denied") set("perm", "bad", "꺼져 있어요. " + deniedHelp());
            else set("perm", "bad", isIOS ? "홈 화면에 추가한 배냇함 아이콘으로 열어야 알림을 받을 수 있어요." : "이 브라우저는 알림을 받을 수 없어요.");

            /* ② 서비스워커 — 앱 껍데기는 알림을 앱이 직접 받는다 (서비스워커를 거치지 않는다) */
            var reg = null;
            try { reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null; } catch (e) {}
            if (window.__NATIVE_APP__ === true) set("sw", "ok", "앱이 직접 받아요");
            else if (reg && reg.active) set("sw", "ok", "준비돼 있어요");
            else set("sw", "bad", "알림 받을 준비가 안 됐어요. 앱을 완전히 닫았다가 다시 열어 주세요.");

            /* ③ 로그인 */
            set("auth", "wait", "확인하는 중…");
            var user = await waitAuth(4000);
            if (user) set("auth", "ok", "로그인돼 있어요");
            else set("auth", "bad", "로그인이 아직 안 잡혔어요. 잠시 뒤 '다시 점검' 을 눌러 주세요.");

            /* ④ 토큰 */
            lastToken = "";
            if (p !== "granted") set("token", "off", "알림을 허용하면 이어서 볼게요");
            else if (typeof window.getPushToken !== "function") set("token", "bad", "앱을 새로 고친 뒤 다시 점검해 주세요.");
            else {
                set("token", "wait", "등록하는 중…");
                var t = await window.getPushToken();
                if (t && t.token) { lastToken = t.token; set("token", "ok", "등록돼 있어요 (끝자리 " + t.token.slice(-4) + ")"); }
                else set("token", "bad", /permission/.test(String(t && t.error)) ? "알림 허용이 필요해요"
                    : "구글 알림 서버에 등록하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요. (" + String(t && t.error || "").slice(0, 40) + ")");
            }

            if (!user) {
                ["job", "server", "family", "bed", "care", "sleepy", "next"].forEach(function (id) { set(id, "off", "로그인이 되면 이어서 볼게요"); });
                return;
            }

            /* 서버에 묻기 전에 이 폰이 아는 시각을 먼저 올린다 (적다가 막히면 그것도 알려 준다) */
            var bedW = null, careW = null;
            try { if (typeof window.syncBedtimeReminder === "function") bedW = await window.syncBedtimeReminder(true); } catch (e) { bedW = { ok: false, code: e && e.code }; }
            try { if (typeof window.refreshCareAlarm === "function") careW = await window.refreshCareAlarm(true); } catch (e) { careW = { ok: false, code: e && e.code }; }
            var nextW = null;
            try { if (typeof window.refreshNextStep === "function") nextW = await window.refreshNextStep(true); } catch (e) { nextW = { ok: false, code: e && e.code }; }

            /* ⑤ 알림 서버 */
            set("job", "wait", "서버에 물어보는 중…");
            var s;
            try { s = await callCheck(); }
            catch (e) {
                set("job", "bad", serverErr(e));
                ["server", "family", "bed", "care", "sleepy", "next"].forEach(function (id) { set(id, "off", "서버 점검이 되면 이어서 볼게요"); });
                return;
            }
            if (!s.ok) {
                set("job", "bad", s.error || "서버에서 점검하지 못했어요");
                ["server", "family", "bed", "care", "sleepy", "next"].forEach(function (id) { set(id, "off", ""); });
                return;
            }
            var beat = (s.beat && s.beat.care) || 0;
            if (!s.version || s.version < SERVER_EXPECT) set("job", "warn", "알림 서버가 옛 버전이에요. 서버(functions)를 새로 올려야 새 알림이 다 와요.");
            else if (!beat) set("job", "bad", "5분마다 도는 알림 작업 기록이 없어요. 서버(functions)가 제대로 올라갔는지 봐야 해요.");
            else if (Date.now() - beat > 15 * 60000) set("job", "bad", "5분마다 도는 알림 작업이 " + ago(beat) + "부터 멈춰 있어요.");
            else set("job", "ok", "잘 돌고 있어요 · 마지막 확인 " + ago(beat));

            /* ⑥ 이 폰 저장 */
            if (!lastToken) set("server", s.myTokens ? "warn" : "bad", s.myTokens ? "다른 기기는 저장돼 있어요. 이 폰은 알림을 허용하면 저장돼요." : "저장된 기기가 없어요. 이 폰에서 알림을 허용해 주세요.");
            else if (s.tokenRepaired) set("server", "ok", "빠져 있어서 방금 다시 넣었어요. 이제 이 폰으로 알림이 갈 거예요.");
            else set("server", "ok", "저장돼 있어요" + (s.myTokens > 1 ? " · 이 계정 기기 " + s.myTokens + "대" : ""));

            /* ⑦ 가족 */
            if (!code()) set("family", "bad", "가족 코드가 없어요. 앱을 다시 열면 만들어져요.");
            else if (s.family === false) set("family", "bad", "가족방을 서버에서 찾지 못했어요. 설정 → 가족 연결을 다시 해 주세요.");
            else if (s.member === false) set("family", "bad", "이 계정이 가족방 명단에 없어요. 초대 코드로 다시 연결해 주세요.");
            else if ((s.members || 1) > 1 && !s.otherTokens) set("family", "warn", "가족 " + s.members + "명 · 다른 가족 폰은 아직 알림을 켜지 않았어요. 그 폰에서도 이 점검을 한 번 눌러 주세요.");
            else set("family", "ok", ((s.members || 1) > 1 ? "가족 " + s.members + "명 · 다른 가족 폰 " + (s.otherTokens || 0) + "대" : "혼자 쓰는 중이에요") +
                     (s.batonOff ? " · 가족 알림(부탁 · 문답)은 꺼 두셨어요" : ""));

            /* ⑧ 육퇴 */
            var b = s.bedtime;
            if (bedW && bedW.ok === false && bedW.code !== "not-ready") set("bed", "bad", writeErr(bedW), ["다시 적기", "bedsync"]);
            else if (!s.reminders || !b) set("bed", "warn", "서버에 육퇴 알림이 아직 적히지 않았어요.", ["다시 적기", "bedsync"]);
            else if (!b.enabled) set("bed", "off", "꺼져 있어요", ["켜기", "bedon"]);
            else if (s.role === "viewer") set("bed", "off", "육퇴 알림은 엄마 · 아빠 폰으로만 가요");
            else if (b.snoozeUntil) set("bed", "warn", "한동안 아무도 앱을 안 열어서 " + md(b.snoozeUntil) + "까지 쉬어요. 앱을 열었으니 곧 다시 와요.");
            else if (b.stuck) set("bed", "bad", "오늘 " + bucketTime(b.bucket) + "에 갔어야 하는데 아직 안 갔어요.");
            /* 빌드 318 — 서버가 오늘 질문을 싣는다 (qaPush). 짝꿍이 있는데 앱이 질문을 서버에 못 적었으면 그걸 말한다 */
            else if (b.qaPush && (s.members || 1) > 1 && !b.qa) set("bed", "warn", "매일 " + bucketTime(b.bucket) + "쯤 · 오늘 질문이 아직 서버에 안 적혔어요. 앱을 닫았다 열면 적혀요.");
            else if (b.qaPush) set("bed", "ok", "매일 " + bucketTime(b.bucket) + "쯤 · 오늘 질문을 실어 보내요. 둘이 답하고 사진도 담은 날엔 안 보내요" + (b.lastSentAt ? " · 마지막으로 보낸 날 " + md(b.lastSentAt) : ""));
            else set("bed", "ok", "매일 " + bucketTime(b.bucket) + "쯤 · 그날 사진을 담았으면 안 보내요" + (b.lastSentAt ? " · 마지막으로 보낸 날 " + md(b.lastSentAt) : ""));

            /* ⑨ 수유 · 기저귀 */
            var f = every("tosil_feed_interval"), d = every("tosil_diaper_interval");
            var key = window.currentBabySuffix || "main";
            var c = (s.care || []).filter(function (x) { return x.key === key; })[0];
            var me = s.careMe || null, now = Date.now();
            if (careW && careW.ok === false && careW.code !== "not-ready") set("care", "bad", writeErr(careW), ["다시 적기", "caresync"]);
            else if (!(f > 0) && !(d > 0)) set("care", "off", "이 폰은 꺼 뒀어요 (텀 0)", ["텀 정하기", "careset"]);
            else if (!c) set("care", "warn", "아직 다음 알림 시각이 없어요. 맘마나 기저귀를 하나 적으면 잡혀요.");
            else if (s.careStuck) set("care", "bad", "알림 시각이 15분 넘게 지났는데 서버가 보내지 않았어요.");
            else {
                var bits = [];
                if (f > 0 && c.feedAt) bits.push((c.feedAt > now ? "다음 맘마 " : "맘마 ") + kTime(c.feedAt) + (c.feedAt <= now && c.feedPushed === c.feedAt ? " 보냄" : ""));
                if (d > 0 && c.diaperAt) bits.push((c.diaperAt > now ? "기저귀 " : "기저귀 ") + kTime(c.diaperAt) + (c.diaperAt <= now && c.diaperPushed === c.diaperAt ? " 보냄" : ""));
                var tail = me && me.away ? " · 지금 '밖에 있어요' 라서 아기 곁에 있는 가족 폰으로 가요"
                         : (me && me.plan === "off" ? " · 지금은 밤 교대로 짝꿍 차례라 짝꿍 폰으로 가요" : "");   // 355
                set("care", "ok", (bits.length ? bits.join(" · ") : "기록을 하나 남기면 다음 알림 시각이 잡혀요") + tail);
            }

            /* ⑩ 졸릴 때 */
            var g = typeof window.sleepyGuess === "function" ? window.sleepyGuess() : null;
            var asleep = !!localStorage.getItem("tosil_sleep_start");
            if (!sleepyOn()) set("sleepy", "off", "이 폰은 꺼 뒀어요", ["켜기", "careset"]);
            else if (!s.version || s.version < SLEEPY_SINCE) set("sleepy", "warn", "알림 서버를 새로 올려야 와요");
            else if (me && me.away) set("sleepy", "ok", "지금 '밖에 있어요' 라서 아기 곁에 있는 가족 폰으로 가요");
            else if (me && me.plan === "off") set("sleepy", "ok", "지금은 밤 교대로 짝꿍 차례라 짝꿍 폰으로 가요");   // 355
            else if (asleep) set("sleepy", "ok", "자는 중이에요. 깨면 다음 알림 시각을 잡아요");
            else if (c && c.sleepyAt > now && c.sleepyPushed !== c.sleepyFrom) set("sleepy", "ok", "다음 알림 " + kTime(c.sleepyAt) + " · " + kTime(c.sleepyFor || c.sleepyAt) + "쯤 졸려할 때예요");
            else if (c && c.sleepyFrom && c.sleepyPushed === c.sleepyFrom) set("sleepy", "ok", "이번에 깬 건 알려 드렸어요. 다시 자고 깨면 또 잡아요");
            else if (g && g.at - 10 * 60000 > now) set("sleepy", "warn", "서버에 다음 알림 시각이 아직 안 적혔어요.", ["다시 적기", "caresync"]);
            else set("sleepy", "off", "잠 기록이 더 쌓이면 시작해요. 비슷한 때 깬 날이 사흘 넘게 있어야 해요");

            /* ⑪ 바꿀 때 — 이유식 단계 · 컵 · 젖꼭지 · 카시트 (서버가 매일 아침 10시에 본다) */
            var nx = s.next || null, nb = (s.beat && s.beat.next) || 0;
            if (!nextOn()) set("next", "off", "이 폰은 꺼 뒀어요", ["켜기", "careset"]);
            else if (s.role === "viewer" || localStorage.getItem("user_role") === "senior") set("next", "off", "바꿀 때 알림은 엄마 · 아빠 폰으로만 가요");
            else if (nextW && nextW.ok === false && !/^(not-ready|no-family|no-uid|senior)$/.test(String(nextW.code))) set("next", "bad", writeErr(nextW), ["다시 적기", "nextsync"]);
            else if (!s.version || s.version < NEXT_SINCE) set("next", "warn", "알림 서버를 새로 올려야 와요");
            else if (nb && Date.now() - nb > 26 * 3600000) set("next", "bad", "매일 아침 10시 작업이 " + ago(nb) + "부터 멈춰 있어요.");
            else if (!nx || !nx.mine) set("next", "warn", "서버에 이 폰의 목록이 아직 안 적혔어요.", ["다시 적기", "nextsync"]);
            else if (nx.first) set("next", "ok", "다음 알림 " + dayWord(nx.first.when || nx.first.at) + " 아침 10시 · " + String(nx.first.t || "").replace(/^\S+\s+/, ""));
            else set("next", "ok", "켜져 있어요 · 지금은 넉 달 안에 알려 드릴 게 없어요");
        } finally {
            running = false;
        }
    }

    async function test() {
        var msg = document.getElementById("pc-test-msg");
        var btn = document.getElementById("pc-test");
        var say = function (m) { if (msg) msg.textContent = m; };
        if (perm() !== "granted") return say("먼저 이 폰에서 알림을 허용해 주세요.");
        if (!lastToken && typeof window.getPushToken === "function") {
            var t = await window.getPushToken();
            if (t && t.token) lastToken = t.token;
        }
        if (!lastToken) return say("이 폰 등록이 안 돼서 보낼 수 없어요. 위에서 끊긴 곳을 먼저 확인해 주세요.");
        if (btn) btn.style.opacity = "0.5";
        /* 앱을 보고 있으면 알림 대신 화면 위에 작게 뜬다. 진짜 알림을 보려면 잠깐 나가 있어야 한다. */
        for (var i = 5; i > 0; i--) { say(i + "초 뒤에 보내요. 지금 홈 화면으로 나가서 기다려 보세요."); await sleep(1000); }
        try {
            var r = await callCheck({ send: true });
            if (r.sent) say("보냈어요. 몇 초 안에 알림이 떠야 해요. 안 뜨면 " + deniedHelp().replace("켜 주세요", "켜져 있는지 봐 주세요"));
            else say(r.tokenDead ? "이 폰 등록이 만료돼 있었어요. '다시 점검' 을 누르면 새로 등록돼요." : "보내지 못했어요 (" + (r.sendError || r.error || "알 수 없음") + ")");
        } catch (e) {
            say(serverErr(e));
        } finally {
            if (btn) btn.style.opacity = "1";
        }
    }

    function summary() {
        var d = new Date();
        var lines = ["배냇함 알림 점검 · " + (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"),
                     (isIOS ? "아이폰" : "안드로이드") + (standalone() ? " · 앱으로 실행" : " · 브라우저")];
        ROWS.forEach(function (r) {
            var x = state[r[0]] || { s: "wait", d: "" };
            var t = x.s === "ok" ? "✓" : x.s === "warn" ? "!" : x.s === "bad" ? "✕" : "-";
            lines.push(t + " " + r[1] + ": " + x.d);
        });
        var m = document.getElementById("pc-test-msg");
        if (m && m.textContent) lines.push("시험 알림: " + m.textContent);
        return lines.join("\n");
    }

    window.__pcAct = async function (what) {
        var c = code();
        if (what === "rerun") return run();
        if (what === "test") return test();
        if (what === "copy") {
            var text = summary();
            try { await navigator.clipboard.writeText(text); toast("결과를 복사했어요. 그대로 보내 주세요"); }
            catch (e) { window.prompt("아래 글을 길게 눌러 복사해 주세요", text); }
            return;
        }
        if (what === "allow") { await window.askPush(); return run(); }
        if (what === "bedsync" && typeof window.syncBedtimeReminder === "function") { await window.syncBedtimeReminder(true, "time"); return run(); }
        if (what === "bedon" && typeof window.setBedtimeReminder === "function") { await window.setBedtimeReminder(true); return run(); }
        if (what === "caresync" && typeof window.refreshCareAlarm === "function") { await window.refreshCareAlarm(true); await sleep(800); return run(); }
        if (what === "nextsync" && typeof window.refreshNextStep === "function") { await window.refreshNextStep(true); await sleep(600); return run(); }
        if (what === "careset" && typeof window.openTrackerSettings === "function") {
            var s = document.getElementById("pushcheck-sheet"); if (s) s.remove();
            return window.openTrackerSettings();
        }
        if (c) return run();
    };

    /* ---------- 360: 짝꿍이 카톡으로 보낸 '켜는 법' 링크 (?guide=push&w=m|d · partnercard.js partnerNudgeSend) ----------
       안드로이드 · 컴퓨터 브라우저로 쓰는 폰 — 열자마자 '엄마가 알림 켜는 법을 보냈어요 · 알림 켜기'.
       (아이폰 사파리 탭 링크는 ?guide=home — iosguide.js 가 두는 법을 연다) 주소에서는 바로 지운다 (새로 고쳐도 또 뜨지 않게) */
    var linkPush = "", linkWho = "";
    try {
        var lsp = new URLSearchParams(location.search);
        if (lsp.get("guide") === "push") {
            linkPush = "push"; linkWho = lsp.get("w") === "d" ? "아빠" : lsp.get("w") === "m" ? "엄마" : "";
            lsp.delete("guide"); lsp.delete("w");
            var lqs = lsp.toString();
            history.replaceState(history.state, "", location.pathname + (lqs ? "?" + lqs : "") + location.hash);
        }
    } catch (e) {}
    function linkAsk() {
        var w = document.createElement("div");
        w.id = "pushask-sheet";
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100004; background:rgba(43,36,30,0.45); display:flex; align-items:flex-end; justify-content:center;");
        w.onclick = function (e) { if (e.target === w) w.remove(); };
        w.innerHTML =
            '<div style="width:100%; max-width:480px; background:var(--bg-card); border-radius:24px 24px 0 0; padding:24px 20px calc(22px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box;">' +
                '<div style="font-size:18px; font-weight:900; color:' + INK + '; line-height:1.45; word-break:keep-all;">' + (linkWho ? linkWho + "가 알림 켜는 법을 보냈어요" : "알림을 켤까요?") + '</div>' +
                '<div style="font-size:13px; font-weight:600; color:var(--text-sub); margin:8px 0 18px; line-height:1.6; word-break:keep-all;">이 폰에도 다음 맘마 때 · 부탁 · 교대 알림이 오게 할까요?<br>앱을 닫아 둬도 와요</div>' +
                '<div id="pushask-yes" style="text-align:center; padding:15px; border-radius:14px; background:' + INK + '; color:#FFF; font-size:15px; font-weight:900; cursor:pointer;">알림 켜기</div>' +
                '<div id="pushask-no" style="text-align:center; padding:13px; margin-top:6px; font-size:13.5px; font-weight:700; color:var(--text-sub); cursor:pointer;">나중에</div>' +
            '</div>';
        document.body.appendChild(w);
        document.getElementById("pushask-yes").onclick = async function () {
            w.remove();
            var ok = await window.askPush();   // ⚠️ 누른 그 자리에서 — askPush 는 첫 줄에서 바로 허용 창을 부른다
            toast(ok ? "이제 알림이 와요" : (perm() === "denied" ? deniedHelp() : "알림을 켜지 않았어요. 설정에서 언제든 켤 수 있어요"));
        };
        document.getElementById("pushask-no").onclick = function () { w.remove(); };
    }
    function fromLink() {
        if (linkPush !== "push") return;
        var tries = 0;
        (function wait() {
            if (!localStorage.getItem("firebase_uid") || !localStorage.getItem("family_sync_code")) return;   // 로그인 전 — 시작 화면이 먼저
            var busy = false;
            try { busy = typeof window.__anyLayerOpen === "function" && window.__anyLayerOpen(); } catch (e) {}
            if (!busy) busy = !!(document.getElementById("role-onboarding-overlay") || document.getElementById("join-welcome") || document.getElementById("pushask-sheet"));
            if (busy) { if (++tries < 180) setTimeout(wait, 1000); return; }   // 첫 담기 같은 창이 닫힐 때까지 (3분)
            var wh = where();
            if (wh === "ok") return toast("이 폰은 알림이 이미 켜져 있어요");
            if (wh === "ios-tab") { if (typeof window.openIosGuide === "function") window.openIosGuide({ from: "nudge", who: linkWho }); return; }
            if (wh === "denied") return window.openPushCheck();
            if (wh === "none") return toast("이 브라우저는 알림을 못 받아요. 배냇함 앱을 쓰면 와요");
            linkAsk();
        })();
    }

    /* ---------- 시작 ---------- */
    function boot() {
        setTimeout(fromLink, 2500);   // 360
        hookSave();
        setTimeout(hookSave, 5500);            // carealarm.js 가 감싼 뒤에도 한 번 더 (순서와 상관없이)
        setTimeout(mountAskCard, 2500);
        document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(mountAskCard, 600); });
        var _sw = window.switchTab;
        if (typeof _sw === "function" && !_sw.__ask) {
            var w = function () { var out = _sw.apply(this, arguments); setTimeout(mountAskCard, 300); return out; };
            w.__ask = true;
            window.switchTab = w;
        }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.pushCheckText = summary;
})();

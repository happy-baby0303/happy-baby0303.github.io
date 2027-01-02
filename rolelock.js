/* ============================================================
   배냇함 — 역할 자물쇠 (rolelock.js)

   화면에서 가리는 건 잠금이 아니다.
   시터가 설정 탭에서 '엄마'를 누르면 그만이었다.
   그러면 가계부도 문답도 다 보인다. 돈 받고 파는 기능인데.

   진짜 자물쇠는 서버에 있어야 한다.
   families/{코드}.members[내uid] 가 유일한 진실이다.

   하는 일 셋
     1. 앱을 켤 때마다 서버에 내 역할을 다시 묻는다
     2. viewer 면 기기에 자물쇠를 채운다 (앱 데이터를 지워도 다시 채워진다)
     3. 서버에서 역할이 바뀌면 즉시 따라간다 (부모가 권한을 회수할 수 있다)

   ⚠️ 이건 1차 방어선이다.
      진짜 방어는 보안 규칙이 시터에게 데이터를 안 내려주는 것이다.
      화면 잠금은 실수를 막고, 보안 규칙은 고의를 막는다.

   index.html 에서 script.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var LOCK = "tosil_role_locked";

    function syncCode() { return localStorage.getItem("family_sync_code"); }

    function myUid() {
        return (window.auth && window.auth.currentUser && window.auth.currentUser.uid) ||
               localStorage.getItem("firebase_uid") || "";
    }

    /* ---------- 서버가 정한 역할 ---------- */

    function applyRole(serverRole) {
        if (!serverRole) return;

        if (serverRole === "viewer") {
            localStorage.setItem(LOCK, "viewer");

            // 다른 모드로 켜져 있으면 즉시 되돌린다
            if (localStorage.getItem("user_role") !== "senior") {
                localStorage.setItem("user_role", "senior");
                document.body.classList.remove("mode-dad");
                document.body.classList.add("mode-senior");
                if (typeof window.renderSettingsTab === "function") window.renderSettingsTab();
                if (typeof window.showToast === "function") {
                    var lb = window.helperLabel ? window.helperLabel() : "";
                    window.showToast(isFamilyLabel(lb) ? lb + " 화면으로 연결됐어요" : "돌봄 화면으로 연결됐어요");
                }
            }
        } else {
            // 부모가 권한을 올려줬으면 자물쇠를 푼다
            if (localStorage.getItem(LOCK)) {
                localStorage.removeItem(LOCK);
                if (typeof window.showToast === "function") {
                    window.showToast("가족 권한이 열렸어요");
                }
                if (typeof window.renderSettingsTab === "function") window.renderSettingsTab();
            }
        }
    }

    /* 가족방 사람 수 — 혼자 쓰는 동안엔 홈의 '아기랑 있어요 / 밖에 있어요' 를 숨긴다 (duty.js)
       짝꿍이나 도우미가 들어오면 바로 다시 보인다 */
    function noteSize(m) {
        var n = String(Object.keys(m || {}).length);
        try {
            if (localStorage.getItem("tosil_family_size") === n) return;
            localStorage.setItem("tosil_family_size", n);
        } catch (e) { return; }
        if (typeof window.refreshDuty === "function") { try { window.refreshDuty(); } catch (e) {} }
    }

    /* ---------- 켤 때 한 번 물어본다 ---------- */

    window.verifyMyRole = async function () {
        var code = syncCode(), uid = myUid();
        if (!code || !uid) return null;
        if (!window.db || typeof window.getDoc !== "function") return null;

        try {
            var snap = await window.getDoc(window.doc(window.db, "families", code));
            if (!snap.exists()) return null;

            var m = (snap.data() || {}).members;
            if (!m) return null;

            // 옛 구조(배열)면 아직 이전 전이다. 건드리지 않는다.
            if (Array.isArray(m)) return null;

            if (checkRemoved(m, uid)) return null;
            rememberMyLabel(snap.data() || {});
            noteSize(m);
            var role = m[uid] || null;
            applyRole(role);
            if (role) {
                registerDevice(role);   // 가족 명단에 '이 폰은 아빠 · 오늘' 을 적는다 (6시간에 한 번)
                /* 342: 앱(플레이)은 알림 허용 여부를 몇 초 뒤에야 안다 — 그 뒤에 한 번 더 (바뀐 게 없으면 적지 않는다) */
                setTimeout(function () { registerDevice(role); }, 8000);
            }
            return role;
        } catch (e) {
            console.warn("[역할] 확인 실패", e);
            return null;
        }
    };

    /* ---------- 서버에서 바뀌면 따라간다 ----------
       부모가 시터 권한을 회수하면 그 폰에서 바로 반영된다. -------- */

    var unsub = null;

    window.watchMyRole = function () {
        var code = syncCode(), uid = myUid();
        if (!code || !uid) return;
        if (!window.db || typeof window.onSnapshot !== "function") return;
        if (unsub) { try { unsub(); } catch (e) {} unsub = null; }

        var u = window.onSnapshot(window.doc(window.db, "families", code), function (snap) {
            if (!snap.exists()) return;
            var m = (snap.data() || {}).members;
            if (!m || Array.isArray(m)) return;
            if (checkRemoved(m, uid)) return;
            rememberMyLabel(snap.data() || {});
            noteSize(m);
            applyRole(m[uid] || null);
        }, function (e) {
            console.warn("[역할] 실시간 확인 에러", e);
        });

        unsub = (typeof window.addLiveListener === "function") ? window.addLiveListener(u) : u;
    };

    /* ---------- 도우미 ---------- */

    window.isViewerLocked = function () {
        return localStorage.getItem(LOCK) === "viewer";
    };

    /* ---------- 엄마 · 아빠 폰을 잠깐 맡길 때 (도우미 화면 잠금) ----------
       서버가 viewer 로 정한 폰은 위 자물쇠가 막는다.
       그런데 엄마 폰을 할머니께 잠깐 맡기며 설정에서 '돌봄 도우미' 를 누른 경우는
       서버 역할이 엄마 그대로라, 설정에서 '엄마' 만 누르면 가계부 · 문답이 다 열렸다.
       → 도우미 화면으로 들어갈 때 숫자 4자리를 정하고, 나올 때 그 숫자를 묻는다.
         잊어버리면 가족 코드(TS-…)로 푼다. 엄마 · 아빠는 설정에서 볼 수 있고, 맡긴 분은 모른다. */
    var PIN = "tosil_sitter_pin";
    async function hash(s) {
        try {
            var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("baenaet-sitter:" + s));
            return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
        } catch (e) { return "p:" + s; }
    }
    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }
    function box(inner) {
        var old = document.getElementById("pin-sheet"); if (old) old.remove();
        var w = document.createElement("div");
        w.id = "pin-sheet";
        w.setAttribute("style", "position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:10000002;background:rgba(43,36,30,0.5);display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;");
        w.innerHTML = '<div style="width:100%;max-width:340px;background:var(--bg-card,#FFF);border-radius:22px;padding:26px 22px 20px;box-sizing:border-box;text-align:center;">' + inner + '</div>';
        document.body.appendChild(w);
        var inp = w.querySelector("input"); if (inp) setTimeout(function () { inp.focus(); }, 60);
        return w;
    }
    function close() { var s = document.getElementById("pin-sheet"); if (s) s.remove(); }
    var INPUT = 'style="width:100%;box-sizing:border-box;margin-top:16px;padding:14px;border:1px solid var(--border,#EDE6DE);border-radius:14px;' +
                'font-size:24px;font-weight:800;letter-spacing:12px;text-align:center;font-family:inherit;color:var(--text-m,#4A413C);background:#FFF;"';
    function btns(okLabel, okAct) {
        return '<div style="display:flex;gap:8px;margin-top:16px;">' +
            '<div onclick="window.__pinCancel()" style="flex:1;padding:14px;border-radius:14px;border:1px solid var(--border,#EDE6DE);font-size:14.5px;font-weight:700;color:var(--text-s,#8A7F76);cursor:pointer;">취소</div>' +
            '<div onclick="' + okAct + '" style="flex:1.4;padding:14px;border-radius:14px;background:#4A413C;color:#FFF;font-size:14.5px;font-weight:800;cursor:pointer;">' + okLabel + '</div></div>';
    }
    var MSG = '<div id="pin-msg" style="font-size:12.5px;font-weight:700;color:#B42318;min-height:18px;margin-top:8px;"></div>';
    var pending = null, first = "", tries = 0, waitUntil = 0;

    function askNew(done) {
        pending = done; first = "";
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">나올 때 쓸 숫자 4자리</div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.7;margin-top:8px;word-break:keep-all;">' +
                '도우미 화면에서 엄마 · 아빠 화면으로 돌아올 때 물어볼게요. 맡기시는 분이 모르는 숫자로 정해 주세요.</div>' +
            '<input id="pin-in" type="password" inputmode="numeric" maxlength="4" autocomplete="off" ' + INPUT + '>' + MSG +
            btns("다음", "window.__pinNew()"));
    }
    window.__pinNew = async function () {
        var inp = document.getElementById("pin-in"), msg = document.getElementById("pin-msg");
        var v = ((inp || {}).value || "").trim();
        if (!/^\d{4}$/.test(v)) { if (msg) msg.textContent = "숫자 4자리로 정해 주세요"; return; }
        if (!first) {
            first = v; inp.value = ""; inp.focus();
            if (msg) { msg.style.color = "var(--text-sub,#8A7F76)"; msg.textContent = "한 번 더 눌러 주세요"; }
            return;
        }
        if (v !== first) {
            first = ""; inp.value = "";
            if (msg) { msg.style.color = "#B42318"; msg.textContent = "두 번이 달라요. 처음부터 다시 정해 주세요"; }
            return;
        }
        try { localStorage.setItem(PIN, await hash(v)); } catch (e) {}
        close(); var d = pending; pending = null; if (d) d();
    };
    function askPin(done) {
        pending = done;
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">엄마 · 아빠 화면으로 돌아가요</div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.7;margin-top:8px;">정해 둔 숫자 4자리를 눌러 주세요.</div>' +
            '<input id="pin-in" type="password" inputmode="numeric" maxlength="4" autocomplete="off" ' + INPUT + '>' + MSG +
            btns("확인", "window.__pinCheck()") +
            '<div onclick="window.__pinForgot()" style="font-size:12.5px;font-weight:700;color:var(--text-sub,#8A7F76);margin-top:14px;cursor:pointer;">숫자를 잊었어요</div>');
    }
    window.__pinCheck = async function () {
        var msg = document.getElementById("pin-msg"), inp = document.getElementById("pin-in");
        if (Date.now() < waitUntil) { if (msg) msg.textContent = "잠시 뒤에 다시 해 주세요"; return; }
        if ((await hash(((inp || {}).value || "").trim())) === localStorage.getItem(PIN)) {
            tries = 0; close(); var d = pending; pending = null; if (d) d(); return;
        }
        tries++;
        if (tries >= 5) { waitUntil = Date.now() + 30000; tries = 0; if (msg) msg.textContent = "다섯 번 틀렸어요. 30초 뒤에 다시 해 주세요"; }
        else if (msg) msg.textContent = "숫자가 달라요";
        if (inp) { inp.value = ""; inp.focus(); }
    };
    window.__pinForgot = function () {
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">가족 코드로 풀기</div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.7;margin-top:8px;word-break:keep-all;">' +
                '엄마나 아빠 폰의 설정에 있는 가족 코드(TS-로 시작)를 넣어 주세요.</div>' +
            '<input id="pin-code" type="text" autocomplete="off" autocapitalize="characters" style="width:100%;box-sizing:border-box;margin-top:16px;padding:14px;' +
                'border:1px solid var(--border,#EDE6DE);border-radius:14px;font-size:17px;font-weight:700;text-align:center;font-family:inherit;color:var(--text-m,#4A413C);background:#FFF;">' +
            MSG + btns("풀기", "window.__pinByCode()"));
    };
    window.__pinByCode = function () {
        var v = ((document.getElementById("pin-code") || {}).value || "").trim().toUpperCase().replace(/\s/g, "");
        var code = String(syncCode() || "").toUpperCase();
        if (code && v === code) {
            try { localStorage.removeItem(PIN); } catch (e) {}
            close(); var d = pending; pending = null; if (d) d();
            toast("숫자를 지웠어요. 다음에 맡길 때 새로 정해요");
        } else { var msg = document.getElementById("pin-msg"); if (msg) msg.textContent = "가족 코드가 달라요"; }
    };
    window.__pinCancel = function () { pending = null; first = ""; close(); };



    /* ---------- 같은 권한, 다른 이름 (조부모 · 시터) ----------
       할머니 · 할아버지와 시터 선생님은 권한이 같다(둘 다 viewer). 그런데 화면이 둘을 똑같이
       '돌봄 도우미' 라고 부르고, 출근 도장('왔어요')까지 찍게 하면 할머니는 남 취급받는 기분이 든다.
       → 초대할 때 누구인지 고르고(inviteLabel), 가족 문서 labels[uid] 에 이름을 남긴다.
         이름에 따라 말투와 카드가 달라진다. 권한(보안 규칙)은 그대로다. */
    var LABELS = ["할머니", "할아버지", "시터 선생님", "가족"];
    /* 가족 줄 맨 앞 네모 — 부르는 이름의 첫 글자 (엄 · 아 · 할 · 시 · 가 · 보).
       ⚠️ 예전엔 👩 👨 👵 👴 🧑‍🍼 🏠 🤝 👤 이모지였다. 폰마다 생김새가 달랐고, 설정 화면에서 이 줄만 이모지가 남아 있었다.
          (그보다 전엔 엄마 · 아빠 줄이 집 🏠 이라 '우리 가족' 이 집 목록처럼 보였다 — 사람으로 읽히는 건 그대로 지킨다) */
    function initial(t) { var s = String(t || "").replace(/<[^>]*>/g, "").trim(); return s ? s.charAt(0) : "?"; }
    function isFamilyLabel(l) { return l === "할머니" || l === "할아버지" || l === "가족"; }
    window.helperLabel = function () { return localStorage.getItem("tosil_helper_label") || ""; };
    window.helperIsFamily = function () { return isFamilyLabel(window.helperLabel()); };
    function rememberMyLabel(fam) {
        var me = myUid(), l = fam && fam.labels && fam.labels[me];
        if (l && LABELS.indexOf(l) > -1) { try { localStorage.setItem("tosil_helper_label", l); } catch (e) {} }
    }
    window.__rememberMyLabel = rememberMyLabel;

    /* ---------- 우리 가족 (설정) — 누가 들어와 있는지 보고, 돌봄 도우미를 내보낸다 ----------
       ⚠️ 시터 일이 끝나도 내보낼 방법이 없었다. 그 폰은 계속 기록을 보고 남길 수 있었고,
          무료는 도우미 한 명이라 새 분을 초대할 수도 없었다.
       엄마 · 아빠(보호자)는 서로 못 내보낸다. 도우미만 내보낸다 (실수로 짝꿍을 잠그지 않게). */
    var famCache = null, famAt = 0;
    function roleName(r) { return r === "viewer" ? "돌봄 도우미" : (r === "member" ? "가족" : "보호자"); }
    async function loadFamily(force) {
        var code = syncCode();
        if (!code || !window.db || typeof window.getDoc !== "function") return null;
        if (!force && famCache && Date.now() - famAt < 60000) return famCache;
        try {
            var s = await window.getDoc(window.doc(window.db, "families", code));
            famCache = s.exists() ? (s.data() || {}) : null; famAt = Date.now();
        } catch (e) { famCache = null; }
        return famCache;
    }
    /* ---------- 이 기기를 가족 보관함에 알리기 ----------
       ⚠️ '우리 가족' 에 '보호자' 가 네 줄 떴다. 테스트하며 여러 번 로그인해 남은 옛 연결들인데,
          누가 엄마고 누가 아빠인지, 어느 줄이 지금도 쓰이는지 알 길이 없었다.
          그래서 짝꿍을 잘못 내보낼까 봐 정리도 못 했다.
       → 기기마다 열릴 때(6시간에 한 번) 가족 보관함(settings_코드/devices)에
         '나는 아빠 · 카카오 이름 · 언제 열었다' 를 적는다. 명단은 그걸 보고 '아빠 · 이름 · 오늘' 로 보여 주고,
         엄마 · 아빠가 이미 따로 보이는데 남은 줄, 오래 아무도 안 연 줄만 '정리' 할 수 있게 한다. */
    var DEV_MARK = "tosil_device_seen";
    var DAY = 86400000;
    function devicesRef(code) { return window.doc(window.db, "settings_" + code, "devices"); }
    function appKind() {
        if (window.__NATIVE_APP__) return "app";
        return /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ? "iphone" : "web";
    }
    function kakaoName() {
        try { return typeof window.realKakaoName === "function" ? window.realKakaoName() : ""; } catch (e) { return ""; }
    }
    /* 342: 이 폰에 가족 알림이 오는지 — 짝꿍 줄에 '알림 꺼짐' 을 띄우려고
         on · off(가족 알림을 꺼 둠) · blocked(폰에서 막음) · ask(아직 허용 안 함) · na(이 브라우저는 못 받음) */
    function pushState() {
        var p = ("Notification" in window) ? Notification.permission : "unsupported";
        if (p === "granted") return localStorage.getItem("tosil_baton_push_off") === "true" ? "off" : "on";
        return p === "denied" ? "blocked" : (p === "default" ? "ask" : "na");
    }
    var lastRole = null;
    async function registerDevice(serverRole) {
        if (serverRole) lastRole = serverRole; else serverRole = lastRole;   // 342: 알림을 켜고 끌 때 · 앱으로 돌아올 때 다시 부른다
        var code = syncCode(), uid = myUid();
        if (!serverRole || !code || !uid || !window.db || typeof window.setDoc !== "function" || typeof window.getDoc !== "function") return;
        var role = serverRole === "viewer" ? "senior" : (localStorage.getItem("user_role") || "");
        var label = localStorage.getItem("tosil_helper_label") || "";
        var me = { role: role, label: label, name: kakaoName(), app: appKind(), push: pushState() };
        var sig = [code, uid, me.role, me.label, me.name, me.app, me.push].join("|");
        var last = {};
        try { last = JSON.parse(localStorage.getItem(DEV_MARK) || "{}") || {}; } catch (e) {}
        if (last.sig === sig && Date.now() - (last.at || 0) < 6 * 3600000) return;
        me.at = Date.now();
        var data = {}; data[uid] = me;
        try {
            var snap = await window.getDoc(devicesRef(code)), cur = snap.exists() ? (snap.data() || {}) : {};
            if (!snap.exists() || !cur._since) data._since = Date.now();
            /* 360: 아이폰 사파리 탭(알림이 아예 없다)으로 열었는데, 같은 사람의 홈 화면 배냇함이 알림을 받고 있으면 '켜짐' 을 지킨다.
                  사파리로 들어왔다가 홈 화면으로 옮긴 사람은 사파리에도 로그인이 남아 있어서, 링크로 사파리가 한 번 열리면
                  짝꿍 폰에 '사파리라 알림 안 감' 이 잘못 떴다 (알림은 홈 화면 배냇함으로 잘 가고 있는데) */
            var old = cur[uid];
            if (me.push === "na" && me.app === "iphone" && old && old.push === "on" && old.at && Date.now() - old.at < 30 * DAY) me.push = "on";
            await window.setDoc(devicesRef(code), data, { merge: true });
            localStorage.setItem(DEV_MARK, JSON.stringify({ sig: sig, at: Date.now() }));
            devCache = null;
        } catch (e) { /* 인터넷이 없으면 다음에 다시 */ }
    }
    window.__registerDevice = registerDevice;
    /* 342: 폰 설정에서 알림을 켜고 돌아오면 바로 가족 명단에 (바뀐 게 없으면 적지 않는다) */
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible" && lastRole) registerDevice();
    });

    /* 빌드 323 — 가족방에 이미 있는 엄마 · 아빠 자리 (이 폰을 뺀 엄마 · 아빠 폰이 가족 보관함에 적어 둔 역할).
       '이 폰은 누구 폰인가요?' 가 쓴다 (script.js showRoleOnboarding).
       돌려주는 값: 'mom' · 'dad' · '' (모르거나, 둘 다 있거나, 아직 아무도 안 적었다)
       ⚠️ 방금 새로 연 폰은 로그인이 몇 초 뒤에 붙는다 — 로그인 전에 읽으면 막힌다. 10초까지 기다린다 */
    window.__otherParentRole = async function () {
        for (var i = 0; i < 34 && !(window.auth && window.auth.currentUser && window.db && typeof window.getDoc === "function"); i++) {
            await new Promise(function (res) { setTimeout(res, 300); });
        }
        if (!(window.auth && window.auth.currentUser)) return "";
        var fam = await loadFamily(true), m = fam && fam.members, me = myUid();
        if (!m) return "";
        var dev = await loadDevices(true) || {}, seen = {};
        Object.keys(m).forEach(function (u) {
            if (u === me || m[u] === "viewer") return;
            var r = dev[u] && dev[u].role;
            if (r === "mom" || r === "dad") seen[r] = true;
        });
        return (seen.mom && !seen.dad) ? "mom" : (seen.dad && !seen.mom) ? "dad" : "";
    };

    /* 360: 같은 카카오 계정이 전에 이 가족방에서 고른 자리 (가족 보관함 devices[나].role).
          홈 화면 배냇함 · 새 폰 · 다시 설치한 앱은 저장 공간이 새로 시작해서 '이 폰은 누구 폰인가요?' 를 또 물었다
          (사파리로 들어와 홈 화면으로 옮긴 짝꿍이 한 번 더 골라야 했다). 이 가족방 엄마 · 아빠 자리에 있을 때만 돌려준다 */
    window.__myKnownRole = async function () {
        for (var i = 0; i < 34 && !(window.auth && window.auth.currentUser && window.db && typeof window.getDoc === "function"); i++) {
            await new Promise(function (res) { setTimeout(res, 300); });
        }
        if (!(window.auth && window.auth.currentUser)) return "";
        var fam = await loadFamily(true), m = fam && fam.members, me = myUid();
        if (!m || !me) return "";
        var inRoom = Array.isArray(m) ? m.indexOf(me) > -1 : (Object.prototype.hasOwnProperty.call(m, me) && m[me] !== "viewer");
        if (!inRoom) return "";
        var dev = await loadDevices(true) || {}, r = dev[me] && dev[me].role;
        return (r === "mom" || r === "dad") ? r : "";
    };

    var devCache = null, devAt = 0;
    async function loadDevices(force) {
        var code = syncCode();
        if (!code || !window.db || typeof window.getDoc !== "function") return {};
        if (!force && devCache && Date.now() - devAt < 60000) return devCache;
        try {
            var s = await window.getDoc(devicesRef(code));
            devCache = s.exists() ? (s.data() || {}) : {}; devAt = Date.now();
        } catch (e) { devCache = {}; }
        return devCache;
    }

    function roleWord(info, serverRole) {
        if (serverRole === "viewer") return "";
        var r = info && info.role;
        return r === "mom" ? "엄마" : (r === "dad" ? "아빠" : "");
    }
    function seenText(at) {
        if (!at) return "";
        var d = Math.floor((startOfDay(Date.now()) - startOfDay(at)) / DAY);
        if (d <= 0) return "오늘";
        if (d === 1) return "어제";
        if (d < 30) return d + "일 전";
        return "한 달 넘게 안 열었어요";
    }
    function startOfDay(t) { var x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); }
    function escName(s) {
        return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
    }

    /* 이 줄을 정리해도 되나 — 짝꿍을 잘못 내보내는 일이 없게, 확실할 때만
         · 한 달 넘게 이 연결로 연 기기가 없다
         · 이 연결로 연 기록이 아예 없는데, 엄마 · 아빠는 다른 줄로 이미 보인다 (최근 한 달 안)
         · 이 연결로 연 기록이 아예 없는데, 기기 기록을 모은 지 사흘이 지났다 */
    function stale(uid, m, dev, me) {
        if (uid === me || m[uid] === "viewer") return false;
        var info = dev[uid], now = Date.now();
        if (info && info.at) return now - info.at > 30 * DAY;
        var mom = false, dad = false;
        Object.keys(m).forEach(function (u) {
            var x = dev[u];
            if (u === uid || !x || !x.at || now - x.at > 30 * DAY) return;
            if (x.role === "mom") mom = true;
            if (x.role === "dad") dad = true;
        });
        if (mom && dad) return true;
        return !!(dev._since && now - dev._since > 3 * DAY);
    }

    async function paintMembers() {
        var card = document.getElementById("family-members-card");
        if (!card) return;
        var fam = await loadFamily(false), m = fam && fam.members;
        if (!m || Array.isArray(m)) { card.style.display = "none"; return; }
        var dev = await loadDevices(false);
        /* 이름표는 고를 수 있는 넷(LABELS)만 읽는다.
           ⚠️ 가족 문서는 가족 누구나 고칠 수 있는데, 이름표 글자를 그대로 화면(HTML)에 그렸다 — 다른 글자가 들어 있으면 그대로 그려질 뻔했다 */
        var labels = {};
        Object.keys(fam.labels || {}).forEach(function (u) { if (LABELS.indexOf(fam.labels[u]) > -1) labels[u] = fam.labels[u]; });
        /* 방금 초대한 사람(이름표 없는 도우미가 딱 한 명)에게 초대할 때 고른 이름을 붙인다 */
        var unnamed = Object.keys(m).filter(function (u) { return m[u] === "viewer" && !labels[u]; });
        // 새 앱은 도우미 자리(helperLabel)에, 예전 앱은 짝꿍 자리(inviteLabel)에 이름을 적었다 (규칙 v4.4)
        var picked = LABELS.indexOf(fam.helperLabel) > -1 ? fam.helperLabel : fam.inviteLabel;
        if (LABELS.indexOf(picked) > -1 && unnamed.length === 1 && typeof window.updateDoc === "function") {
            labels[unnamed[0]] = picked;
            try { await window.updateDoc(window.doc(window.db, "families", syncCode()), { labels: labels, inviteLabel: "", helperLabel: "" }); famCache = null; } catch (e) {}
        }
        card.style.display = "";
        var me = myUid(), ids = Object.keys(m), helpers = 0, tidy = 0, quiet = null;
        /* 나 → 엄마 · 아빠 → 확인 전 → 도우미 순서 */
        function rank(u) {
            if (u === me) return 0;
            if (m[u] === "viewer") return 3;
            return roleWord(dev[u], m[u]) ? 1 : 2;
        }
        var rows = ids.sort(function (a, b) { return rank(a) - rank(b); }).map(function (uid) {
            var r = m[uid], isMe = uid === me, info = dev[uid] || null;
            var n = r === "viewer" ? ++helpers : 0, lb = r === "viewer" ? (labels[uid] || "") : "";
            var word = roleWord(isMe ? { role: localStorage.getItem("user_role") } : info, r);
            var title = lb || word || roleName(r);
            var old = stale(uid, m, dev, me);
            if (old) tidy++;
            /* 342: 할머니 · 시터 선생님 줄엔 이름표뿐이었다 — 이름 · 그 폰에서 마지막으로 연 날도 (기기 기록이 있을 때) */
            var bits = [];
            var nm = isMe ? kakaoName() : (info && info.name);
            if (nm) bits.push(escName(nm));
            if (isMe) bits.push("이 폰");
            else if (info && info.at) bits.push(seenText(info.at));
            if (r !== "viewer") {
                if (!info && !isMe) bits.push(old ? "예전 로그인으로 남은 연결 같아요" : "아직 확인 전이에요");
                /* 342: 짝꿍 폰 알림이 꺼져 있으면 부탁 · 교대를 보내도 안 울리는데, 보내는 쪽은 몰랐다 */
                if (!isMe && !old && info && info.push && info.push !== "on") {
                    /* 360: 아이폰 사파리로 쓰는 폰은 '꺼짐' 이 아니라 사파리라 안 가는 것 — 홈 화면 배냇함에서 온다 */
                    var tab = info.app === "iphone" && info.push === "na";
                    bits.push('<span style="color:#B07A22;font-weight:800;">' + (info.push === "off" ? "가족 알림 꺼 둠" : tab ? "사파리라 알림 안 감" : "알림 꺼짐") + '</span>');
                    if (!quiet) quiet = { who: word || "짝꿍", off: info.push === "off", app: ["iphone", "web", "app"].indexOf(info.app) > -1 ? info.app : "web",
                                          push: ["ask", "blocked", "na"].indexOf(info.push) > -1 ? info.push : "ask" };
                }
            }
            var sub = bits.join(" · ");
            return '<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--border);">' +
                '<span style="width:34px;height:34px;border-radius:12px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:14.5px;font-weight:800;' +
                    'color:' + (r === "viewer" ? "#8A7F76" : "#7F77DD") + ';background:' + (r === "viewer" ? "#F3EFE9" : "#EFEDFB") + ';">' + initial(title) + '</span>' +
                '<div style="flex:1;min-width:0;">' +
                    '<div style="font-size:14.5px;font-weight:700;color:var(--text-m);">' + title + (!lb && n && helpers > 1 ? ' ' + n : '') +
                        (r === "viewer" ? ' <span onclick="window.__nameHelper(\'' + uid + '\')" style="font-size:11.5px;font-weight:700;color:var(--text-sub);cursor:pointer;margin-left:4px;">' + (lb ? '호칭 바꾸기' : '호칭 정하기') + '</span>' : '') +
                        (isMe ? ' <span style="font-size:11.5px;font-weight:800;color:#7F77DD;background:#EFEDFB;padding:2px 7px;border-radius:7px;margin-left:4px;">나</span>' : '') + '</div>' +
                    (sub ? '<div style="font-size:12px;font-weight:600;color:var(--text-sub);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + sub + '</div>' : '') +
                '</div>' +
                (r === "viewer" && !isMe ? '<span onclick="window.__kickHelper(\'' + uid + '\')" style="font-size:12.5px;font-weight:800;color:var(--text-sub);' +
                    'border:1px solid var(--border);padding:7px 11px;border-radius:10px;cursor:pointer;flex-shrink:0;">' + (isFamilyLabel(lb) ? '연결 끊기' : '내보내기') + '</span>' : '') +
                (old ? '<span onclick="window.__tidyMember(\'' + uid + '\')" style="font-size:12.5px;font-weight:800;color:var(--text-sub);' +
                    'border:1px solid var(--border);padding:7px 11px;border-radius:10px;cursor:pointer;flex-shrink:0;">정리</span>' : '') +
            '</div>';
        }).join("");
        card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">' +
                '<span style="font-size:16px;font-weight:900;color:var(--text-m);">우리 가족</span>' +
                '<span style="font-size:12.5px;font-weight:700;color:var(--text-sub);">' + (ids.length - tidy) + '명</span></div>' + rows +   // 342: 예전 로그인 줄은 사람이 아니다
            (quiet ? '<div style="font-size:12px;font-weight:600;color:var(--text-sub);line-height:1.6;margin-top:10px;word-break:keep-all;">' +
                (quiet.off ? quiet.who + (quiet.who === "짝꿍" ? "이" : "가") + ' 가족 알림을 꺼 둬서 부탁 · 교대 · 문답을 보내도 폰이 울리지 않아요.'
                           /* 360: 그 폰이 배냇함을 여는 곳에 맞는 고치는 법 (partnercard.js) · 카톡으로 켜는 법 보내기 */
                           : quiet.who + (quiet.app === "iphone" && quiet.push === "na" ? ' 폰은 사파리로 열고 있어서' : ' 폰은 알림이 꺼져 있어서') +
                             ' 부탁 · 교대 · 문답을 보내도 울리지 않아요. ' +
                             (typeof window.partnerQuietFix === "function" ? window.partnerQuietFix(quiet.app, quiet.push)
                                 : quiet.who + ' 폰 배냇함 설정에서 \'알림이 안 오나요?\' 를 누르면 차례로 고칠 수 있어요.') +
                             (typeof window.partnerNudgeSend === "function" ? ' <span role="button" onclick="window.partnerNudgeSend(\'' + quiet.app + '\', \'' + quiet.push + '\')" ' +
                                 'style="color:#7F77DD;font-weight:800;cursor:pointer;white-space:nowrap;">카톡으로 켜는 법 보내기 ›</span>' : '')) + '</div>' : '') +
            (tidy ? '<div style="font-size:12px;font-weight:600;color:var(--text-sub);line-height:1.6;margin-top:10px;word-break:keep-all;">' +
                '\'정리\'는 예전 로그인으로 남은 줄을 지우는 거예요. 기록은 그대로예요.</div>' : '') +
            (helpers ? '<div style="font-size:12px;font-weight:600;color:var(--text-sub);line-height:1.6;margin-top:10px;word-break:keep-all;">' +
                '돌봄이 끝나면 연결을 끊어 주세요. 그 폰에서는 더 이상 기록을 보거나 남길 수 없어요. 엄마 아빠 둘만의 기록(가계부 · 문답 · 편지)은 처음부터 보이지 않아요.</div>' : '');
        card.setAttribute("data-labels", JSON.stringify(labels));
        partnerInvite(m, dev, me);
    }

    /* ⚠️ 아빠가 이미 가족방에 있는데도 설정 '안심 클라우드' 의 큰 단추가 '아빠 초대하기' 였다.
          짝꿍 폰이 한 달 안에 이 가족방으로 열렸으면 그 단추는 접는다.
          (짝꿍이 폰을 바꿔도 카카오로 들어오면 원래 가족방으로 돌아온다 — familyhome.js) */
    function partnerInvite(m, dev, me) {
        var btn = document.querySelector('#settings-cloud-card [onclick*="sendKakaoInvite(\'master\')"]');
        if (!btn) return;
        var mine = localStorage.getItem("user_role"), want = mine === "mom" ? "dad" : (mine === "dad" ? "mom" : "");
        var now = Date.now();
        var inRoom = !!want && Object.keys(m).some(function (u) {
            var x = dev[u];
            return u !== me && m[u] !== "viewer" && x && x.role === want && x.at && now - x.at < 30 * DAY;
        });
        btn.style.display = inRoom ? "none" : "";
    }

    window.__tidyMember = function (uid) {
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">이 줄을 정리할까요?</div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.7;margin-top:8px;word-break:keep-all;">' +
                '예전 로그인으로 남은 연결이에요. 정리해도 아기 기록은 그대로예요. 혹시 이 연결로 쓰던 폰이 있으면 초대 링크로 다시 들어오면 돼요.</div>' +
            '<div style="display:flex;gap:8px;margin-top:18px;">' +
                '<div onclick="window.__pinCancel()" style="flex:1;padding:14px;border-radius:14px;border:1px solid var(--border,#EDE6DE);font-size:14.5px;font-weight:700;color:var(--text-s,#8A7F76);cursor:pointer;">취소</div>' +
                '<div onclick="window.__tidyConfirm(\'' + uid + '\')" style="flex:1.4;padding:14px;border-radius:14px;background:#4A413C;color:#FFF;font-size:14.5px;font-weight:800;cursor:pointer;">정리하기</div></div>');
    };
    window.__tidyConfirm = async function (uid) {
        close();
        var code = syncCode(), fam = await loadFamily(true), m = fam && fam.members, dev = await loadDevices(true);
        /* 누르는 사이 그 연결로 누가 열었으면 멈춘다 */
        if (!code || !m || Array.isArray(m) || !(uid in m) || !stale(uid, m, dev, myUid()) || typeof window.updateDoc !== "function") {
            paintMembers();
            return toast("지금은 정리하지 않을게요. 그 연결로 방금 연 폰이 있어요");
        }
        var next = {}; Object.keys(m).forEach(function (k) { if (k !== uid) next[k] = m[k]; });
        try {
            await window.updateDoc(window.doc(window.db, "families", code), { members: next });
            famCache = null; toast("정리했어요"); paintMembers();
        } catch (e) { console.warn("[가족] 정리 실패", e); toast("정리하지 못했어요. 다시 해 주세요"); }
    };
    window.__nameHelper = function (uid) {
        var b = LABELS.map(function (l) {
            return '<div onclick="window.__setHelperName(\'' + uid + '\',\'' + l + '\')" style="padding:13px;border-radius:13px;border:1px solid var(--border,#EDE6DE);' +
                'font-size:15px;font-weight:700;color:var(--text-m,#4A413C);cursor:pointer;">' + l + '</div>';
        }).join("");
        /* 342: 부모가 고르는 창인데 '누구신가요?' 였다. 호칭에 따라 그 폰 화면이 달라지는 것도 여기서 말한다 (grandhome.js) */
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">이분을 어떻게 부를까요?</div>' +
            '<div style="font-size:12.5px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.6;margin:6px 0 14px;word-break:keep-all;">' +
                '할머니 · 할아버지 · 가족은 그 폰에서 배냇함 사진도 보여요. 시터 선생님은 홈 맨 위 사진 한 장만 보여요.</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' + b + '</div>' +
            '<div onclick="window.__pinCancel()" style="margin-top:14px;font-size:13.5px;font-weight:700;color:var(--text-sub,#8A7F76);cursor:pointer;">취소</div>');
    };
    window.__setHelperName = async function (uid, l) {
        close();
        var fam = await loadFamily(true); if (!fam || typeof window.updateDoc !== "function") return toast("지금은 바꿀 수 없어요");
        var labels = Object.assign({}, fam.labels || {}); labels[uid] = l;
        try { await window.updateDoc(window.doc(window.db, "families", syncCode()), { labels: labels }); famCache = null; paintMembers(); toast(l + "(으)로 바꿨어요"); }
        catch (e) { toast("바꾸지 못했어요"); }
    };
    window.__kickHelper = function (uid) {
        var card = document.getElementById("family-members-card"), labels = {};
        try { labels = JSON.parse(card.getAttribute("data-labels") || "{}"); } catch (e) {}
        var lb = labels[uid] || "", fam = isFamilyLabel(lb);
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">' + (fam ? lb + ' 폰 연결을 끊을까요?' : '돌봄 도우미를 내보낼까요?') + '</div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.7;margin-top:8px;word-break:keep-all;">' +
                '그 폰에서는 바로 더 이상 기록을 보거나 남길 수 없어요. 다시 도와주실 땐 새 초대 링크를 보내면 돼요.</div>' +
            '<div style="display:flex;gap:8px;margin-top:18px;">' +
                '<div onclick="window.__pinCancel()" style="flex:1;padding:14px;border-radius:14px;border:1px solid var(--border,#EDE6DE);font-size:14.5px;font-weight:700;color:var(--text-s,#8A7F76);cursor:pointer;">취소</div>' +
                '<div onclick="window.__kickConfirm(\'' + uid + '\')" style="flex:1.4;padding:14px;border-radius:14px;background:#4A413C;color:#FFF;font-size:14.5px;font-weight:800;cursor:pointer;">' + (fam ? '연결 끊기' : '내보내기') + '</div></div>');
    };
    window.__kickConfirm = async function (uid) {
        close();
        var code = syncCode(), fam = await loadFamily(true), m = fam && fam.members;
        if (!code || !m || Array.isArray(m) || m[uid] !== "viewer" || typeof window.updateDoc !== "function") return toast("지금은 내보낼 수 없어요. 연결을 확인해 주세요");
        var next = {}; Object.keys(m).forEach(function (k) { if (k !== uid) next[k] = m[k]; });
        try {
            await window.updateDoc(window.doc(window.db, "families", code), { members: next });   // members 칸만 통째로 바꾼다
            var nextLabels = Object.assign({}, fam.labels || {}); var was = nextLabels[uid] || ""; delete nextLabels[uid];
            try { await window.updateDoc(window.doc(window.db, "families", code), { labels: nextLabels }); } catch (e) {}
            famCache = null; toast(isFamilyLabel(was) ? was + " 폰 연결을 끊었어요" : "돌봄 도우미를 내보냈어요"); paintMembers();
        } catch (e) { console.warn("[가족] 내보내기 실패", e); toast("내보내지 못했어요. 다시 해 주세요"); }
    };
    (function hookMembersCard() {
        var orig = window.renderSettingsTab;
        if (typeof orig !== "function" || orig.__members) return;
        var w = function () {
            var out = orig.apply(this, arguments);
            try {
                var host = document.getElementById("tab-settings");
                var senior = localStorage.getItem("user_role") === "senior";
                var old = document.getElementById("family-members-card");
                if (senior) { if (old) old.remove(); }
                else if (host && syncCode() && !old) {
                    var card = document.createElement("div");
                    card.id = "family-members-card";
                    card.style.cssText = "background:var(--bg-card); padding:18px 20px 12px; border-radius:16px; border:1px solid var(--border); margin-bottom:12px; box-sizing:border-box; width:100%; display:none;";
                    /* ⚠️ 도우미 카드들이 아직 안 그려진 때가 많아서, 늘 설정 맨 아래(꼬리말 밑)에 붙었다.
                          가족을 초대하는 '안심 클라우드' 카드 바로 밑이 제자리다. */
                    var after = document.getElementById("settings-cloud-card") || document.getElementById("parent-notice-card") || document.getElementById("parent-phone-card");
                    if (after && after.parentNode) after.parentNode.insertBefore(card, after.nextSibling); else host.appendChild(card);
                    paintMembers();
                }
            } catch (e) {}
            return out;
        };
        w.__members = true;
        window.renderSettingsTab = w;
    })();

    /* 내보내진 도우미 폰: 서버 명단에서 빠지면 이 폰에 남은 아기 기록을 지운다 */
    function removedNotice() {
        if (document.getElementById("pin-sheet")) return;
        var lb = window.helperLabel ? window.helperLabel() : "";
        box('<div style="font-size:18px;font-weight:800;color:var(--text-m,#4A413C);">' + (isFamilyLabel(lb) ? '연결이 끝났어요' : '돌봄 연결이 끝났어요') + '</div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-sub,#8A7F76);line-height:1.7;margin-top:8px;word-break:keep-all;">' +
                '엄마 아빠가 이 폰의 돌봄 연결을 끝냈어요. 이 폰에 남은 아기 기록은 지울게요. 다시 도와주실 땐 새 초대 링크를 받아 주세요.</div>' +
            '<div onclick="window.__removedOk()" style="margin-top:18px;padding:14px;border-radius:14px;background:#4A413C;color:#FFF;font-size:14.5px;font-weight:800;cursor:pointer;">확인</div>');
    }
    window.__removedOk = function () { try { localStorage.clear(); } catch (e) {} location.reload(); };
    function checkRemoved(m, uid) {
        // 도우미로 잠긴 폰만. 엄마 · 아빠 폰은 절대 여기 안 온다 (잠겨 있지 않으니까)
        if (localStorage.getItem(LOCK) !== "viewer" || !m || Array.isArray(m) || !uid) return false;
        if (Object.keys(m).length && !(uid in m)) { removedNotice(); return true; }
        return false;
    }
    window.__checkRemoved = checkRemoved;

    (function wrapRoleChange() {
        var orig = window.changeUserRole;
        if (typeof orig !== "function" || orig.__pin) return;
        var w = function (role) {
            var self = this, args = arguments, cur = localStorage.getItem("user_role") || "mom";
            if (window.isViewerLocked()) return orig.apply(self, args);               // 서버가 정한 도우미 — script.js 쪽 자물쇠가 막는다
            if (role === "senior" && cur !== "senior") {
                /* ⚠️ PLUS 가 아니면 숫자를 묻지 않고 넘겼다 (그쪽에서 결제 안내가 떴기 때문).
                      돌봄 화면이 무료가 된 뒤로는(v123) 숫자 없이 도우미 화면으로 바뀌어서, 무료 개방이 끝나면
                      도우미가 엄마 · 아빠 화면으로 그냥 돌아올 수 있게 된다. 누구에게나 숫자를 정하게 한다. */
                askNew(function () { orig.apply(self, args); });
                return;
            }
            if (cur === "senior" && role !== "senior" && localStorage.getItem(PIN)) {
                askPin(function () { orig.apply(self, args); });
                return;
            }
            return orig.apply(self, args);
        };
        w.__pin = true;
        window.changeUserRole = w;
    })();


    /* ---------- 시작 ---------- */

    function boot() {
        setTimeout(function () {
            window.verifyMyRole();
            window.watchMyRole();
        }, 3000);

        // 앱으로 돌아올 때마다 다시 확인한다
        document.addEventListener("visibilitychange", function () {
            // 실시간 감시(watchMyRole)가 이미 따라간다. 돌아올 때마다 다시 묻지 않고 10분에 한 번만 (읽기 비용)
            if (!document.hidden && Date.now() - (window.__roleCheckedAt || 0) > 10 * 60000) {
                window.__roleCheckedAt = Date.now();
                setTimeout(window.verifyMyRole, 500);
            }
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.roleDebug = async function () {
        console.log("가족 코드:", syncCode() || "없음");
        console.log("내 uid:", myUid() || "없음");
        console.log("기기의 역할:", localStorage.getItem("user_role") || "없음");
        console.log("자물쇠:", localStorage.getItem(LOCK) || "없음");
        var r = await window.verifyMyRole();
        console.log("서버가 정한 역할:", r === null ? "확인 실패 또는 옛 구조" : r);
    };
})();
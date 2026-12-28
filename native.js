/* ============================================================
   배냇함 — 앱 껍데기 연결 (native.js)

   왜 필요한가
     플레이 앱이 크롬(TWA) 대신 우리 앱 껍데기(캐패시터) 안에서 사이트를 띄운다.
     그래서 'Chrome에서 실행 중' 이 안 뜬다.
     대신 크롬이 해 주던 일 몇 가지를 껍데기가 맡는다. 이 파일이 그 둘을 잇는다.

       카카오 로그인   크롬: 새 창(팝업)        → 앱: 카카오 SDK (카톡으로 한 번에)
       푸시 알림       크롬: 웹 푸시           → 앱: 안드로이드 푸시 (같은 서버, 같은 토큰 자리)
       저장 · 공유     크롬: 다운로드 · 공유 창 → 앱: 먼저 사진첩 · 다운로드에 저장, 보낼지는 그다음에 (빌드 316)
       앱 안 알림      크롬: 브라우저 알림      → 앱: 화면 위 안내(토스트)

   언제 켜지나
     앱 껍데기의 웹뷰 이름표(user agent)에 BaenatApp 이 붙어 있을 때만.
     웹(크롬 · 사파리 · 아이폰 홈 화면)에서는 첫 줄에서 바로 빠져나간다.
     하나만 손본다 — 안드로이드 웹의 '저장 · 보내기' 는 먼저 내려받는다 (3번 '저장 · 보내기' · 빌드 316).

   index.html <head> 위쪽, playlite.js 바로 다음에 한 줄 (문답 화면 diary.html 은 night.js 다음 · 빌드 316):
     <script src="./native.js?v=1"></script>
   (사이트 스크립트들이 푸시 · 로그인 함수를 만들기 전에 자리를 잡아야 해서 위에 둔다)
   ============================================================ */

(function () {
    'use strict';

    var UA = navigator.userAgent || '';
    if (!/BaenatApp/i.test(UA)) {               // 웹이면 여기서 끝 — 안드로이드 웹의 '저장 · 보내기' 만 손본다 (3번)
        if (/Android/i.test(UA)) webSaveFirst();
        return;
    }

    window.__NATIVE_APP__ = true;                // iospush.js 등이 '이미 앱이다' 를 안다
    try { document.documentElement.classList.add('in-app'); } catch (e) {}

    function plugin(name) {
        var C = window.Capacitor;
        return C && C.Plugins ? C.Plugins[name] : null;
    }
    function toast(msg) {
        /* ⚠️ 푸시 제목 · 내용은 가족이 쓴 글자다 (바통 부탁 등). showToast 는 HTML 로 그리므로 꺾쇠 · 따옴표 · & 를 바꿔 넣는다 */
        msg = String(msg == null ? '' : msg).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
        try {
            if (typeof window.showToast === 'function') window.showToast(msg);
            else console.log('[앱]', msg);
        } catch (e) {}
    }

    /* ==========================================================
       1. 카카오 로그인 — Kakao.Auth.login 을 앱 로그인으로 바꿔 끼운다
          index.html 의 loginWithKakao 는 그대로 둔다. 받는 토큰 모양이 같다.
       ---------------------------------------------------------- */
    function patchKakao() {
        var K = window.Kakao;
        if (!K || !K.Auth) return false;
        if (K.Auth.__native) return true;

        K.Auth.login = function (opts) {
            opts = opts || {};
            var P = plugin('KakaoLogin');
            if (!P) {
                if (opts.fail) opts.fail({ error: 'no_native_login' });
                return;
            }
            P.login().then(function (r) {
                if (opts.success) opts.success({ access_token: r.accessToken, token_type: 'bearer' });
            }).catch(function (e) {
                // 취소는 조용히 (웹처럼 '실패했습니다' 를 띄우지 않는다)
                if (e && e.code === 'CANCELLED') return;
                if (opts.fail) opts.fail({ error: (e && e.message) || 'kakao_login_failed' });
            });
        };

        // 로그아웃 · 탈퇴: script.js 는 getAccessToken() 이 있을 때만 카카오 쪽도 정리한다
        K.Auth.getAccessToken = function () { return 'app'; };
        K.Auth.logout = function (cb) {
            var P = plugin('KakaoLogin');
            var done = function () { if (typeof cb === 'function') cb(); };
            if (P) P.logout().then(done, done); else done();
        };
        if (K.API && K.API.request && !K.API.__native) {
            var origRequest = K.API.request;
            K.API.request = function (opts) {
                if (opts && opts.url === '/v1/user/unlink') {
                    var P = plugin('KakaoLogin');
                    if (!P) return;
                    return P.unlink().then(function (r) {
                        if (opts.success) opts.success(r || {});
                    }).catch(function (e) {
                        if (opts.fail) opts.fail(e);
                    });
                }
                return origRequest.apply(this, arguments);
            };
            K.API.__native = true;
        }
        K.Auth.__native = true;
        return true;
    }

    /* ==========================================================
       2. 푸시 알림 — 안드로이드 푸시로 토큰을 받아 웹과 같은 자리에 적는다
          서버(sendFamilyPush · careReminder …)는 바꿀 것 없다. 토큰 모양만 다르다.
       ---------------------------------------------------------- */
    var tokenWaiters = [];
    var lastToken = null;

    // 웹 코드는 'Notification' in window 로 알림 지원을 본다. 앱에도 자리를 만들어 둔다.
    function AppNotification(title, opts) {
        var body = (opts && opts.body) || '';
        toast(body ? title + '\n' + body : title);
    }
    AppNotification.permission = 'default';
    AppNotification.requestPermission = function (cb) {
        return window.requestPushPermission().then(function (ok) {
            var p = ok ? 'granted' : (AppNotification.permission === 'denied' ? 'denied' : 'default');
            if (typeof cb === 'function') cb(p);
            return p;
        });
    };
    try { window.Notification = AppNotification; } catch (e) {}

    // 서비스워커가 띄우던 앱 안 알림도 화면 위 안내로
    try {
        if (window.ServiceWorkerRegistration && window.ServiceWorkerRegistration.prototype) {
            window.ServiceWorkerRegistration.prototype.showNotification = function (title, opts) {
                AppNotification(title, opts);
                return Promise.resolve();
            };
        }
    } catch (e) {}

    function mapPerm(receive) {
        return receive === 'granted' ? 'granted' : (receive === 'denied' ? 'denied' : 'default');
    }

    var listening = false;
    function listenPush() {
        var P = plugin('PushNotifications');
        if (!P || listening) return;
        listening = true;

        P.addListener('registration', function (t) {
            lastToken = t && t.value;
            tokenWaiters.splice(0).forEach(function (w) { w.ok(lastToken); });
        });
        P.addListener('registrationError', function (e) {
            tokenWaiters.splice(0).forEach(function (w) { w.fail(e); });
        });

        // 앱을 보고 있을 때 온 푸시: 웹(onMessage)처럼 화면 위 안내. 10분 안 같은 제목은 건너뛴다
        P.addListener('pushNotificationReceived', function (n) {
            var t = (n && n.title) || '배냇함';
            var b = (n && n.body) || '';
            var seen = window.__pushSeen || (window.__pushSeen = {});
            if (seen[t] && Date.now() - seen[t] < 10 * 60000) return;
            seen[t] = Date.now();
            toast(b ? t + '\n' + b : t);
        });

        // 알림을 눌러 들어왔을 때: 서버가 넣어 준 link 로 간다 (diary.html?day=12 같은)
        P.addListener('pushNotificationActionPerformed', function (a) {
            var data = (a && a.notification && a.notification.data) || {};
            var link = data.link || data.url;
            if (!link) return;
            try {
                var to = new URL(link, location.href);
                if (to.origin === location.origin && to.href !== location.href) location.href = to.href;
            } catch (e) {}
        });

        P.checkPermissions().then(function (st) {
            AppNotification.permission = mapPerm(st && st.receive);
        }).catch(function () {});
    }

    function nativeToken() {
        var P = plugin('PushNotifications');
        if (!P) return Promise.reject(new Error('no_push_plugin'));
        if (lastToken) return Promise.resolve(lastToken);
        return new Promise(function (ok, fail) {
            var timer = setTimeout(function () { fail(new Error('timeout')); }, 20000);
            tokenWaiters.push({
                ok: function (v) { clearTimeout(timer); ok(v); },
                fail: function (e) { clearTimeout(timer); fail(e); }
            });
            P.register().catch(function (e) { clearTimeout(timer); fail(e); });
        });
    }

    /* index.html 의 requestPushPermission 과 같은 자리에 같은 모양으로 적는다
       (users/{카카오 ID} 의 fcm_token · fcm_tokens) */
    function saveToken(token) {
        try { localStorage.setItem('fcm_token', token); } catch (e) {}
        var user = window.auth && window.auth.currentUser;
        if (!user || !window.setDoc || !window.doc || !window.db || !window.arrayUnion) {
            console.warn('[앱 푸시] 로그인이 아직 안 잡혀 토큰 저장을 미룹니다.');
            return Promise.resolve(false);
        }
        try { localStorage.setItem('firebase_uid', user.uid); } catch (e) {}
        var kid = localStorage.getItem('kakao_id') || user.uid;
        /* ⚠️ 앱을 깔기 전에 크롬(웹 푸시)으로 알림을 받던 폰은, 서버에 그 크롬 알림 주소가 그대로 남아 있었다.
              그래서 알림이 앱으로 한 번, 크롬으로 한 번 왔다 (크롬은 '스팸일 수 있음' 이라며 가렸다).
              이 앱이 새 알림 주소를 처음 적을 때 한 번만, 내 문서의 알림 주소를 이 앱 것 하나로 바꾼다.
              태블릿 · 컴퓨터를 같이 쓰면 그 기기는 다음에 열 때 자기 주소를 다시 적는다. */
        var ONLY = 'tosil_native_push_only';
        var fresh = false;
        try { fresh = localStorage.getItem(ONLY) !== token; } catch (e) {}
        return window.setDoc(window.doc(window.db, 'users', String(kid)), {
            fcm_token: token,
            fcm_tokens: fresh ? [token] : window.arrayUnion(token),
            firebase_uid: user.uid,
            native_app_at: Date.now(),
            token_updated_at: Date.now()
        }, { merge: true }).then(function () {
            try { localStorage.setItem(ONLY, token); } catch (e) {}
            return true;
        });
    }

    /* 바탕화면 위젯이 놓인 폰만 '가족 기록 신호' (서버 widgetPing 의 데이터 푸시)를 받는다
       users/{카카오 ID}.widget_tokens 에 이 폰 알림 주소를 넣거나 뺀다 — widget.js 가 위젯 수를 보고 부른다 (앱 1.1.5 부터) */
    window.baenaetWidgetToken = function (on) {
        var user = window.auth && window.auth.currentUser;
        if (!user || !window.setDoc || !window.doc || !window.db || !window.arrayUnion || !window.arrayRemove) return Promise.resolve(false);
        return nativeToken().then(function (token) {
            var KEY = 'tosil_widget_token', had = '';
            try { had = localStorage.getItem(KEY) || ''; } catch (e) {}
            var want = on ? token : '';
            if (had === want) return true;                     // 그대로면 안 쓴다
            var kid = localStorage.getItem('kakao_id') || user.uid;
            var upd = { firebase_uid: user.uid };
            upd.widget_tokens = on ? window.arrayUnion(token) : window.arrayRemove(had || token);
            return window.setDoc(window.doc(window.db, 'users', String(kid)), upd, { merge: true }).then(function () {
                try { localStorage.setItem(KEY, want); } catch (e) {}
                return true;
            });
        }).catch(function () { return false; });
    };

    var impl = {
        requestPushPermission: function () {
            var P = plugin('PushNotifications');
            if (!P) return Promise.resolve(false);
            listenPush();
            return P.checkPermissions().then(function (st) {
                if (st && st.receive === 'granted') return st;
                return P.requestPermissions();
            }).then(function (st) {
                AppNotification.permission = mapPerm(st && st.receive);
                if (!st || st.receive !== 'granted') return false;
                return nativeToken().then(saveToken);
            }).catch(function (e) {
                console.error('[앱 푸시] 권한/토큰 에러:', e);
                return false;
            });
        },
        // 이미 켠 사람은 켤 때마다 조용히 토큰 갱신 (권한은 다시 묻지 않는다)
        syncPushToken: function () {
            var P = plugin('PushNotifications');
            if (!P) return Promise.resolve();
            listenPush();
            return P.checkPermissions().then(function (st) {
                AppNotification.permission = mapPerm(st && st.receive);
                if (!st || st.receive !== 'granted') return;
                return nativeToken().then(saveToken);
            }).catch(function () {});
        },
        // 알림 점검(pushcheck.js)이 쓴다
        getPushToken: function () {
            var P = plugin('PushNotifications');
            if (!P) return Promise.resolve({ error: 'unsupported' });
            return P.checkPermissions().then(function (st) {
                AppNotification.permission = mapPerm(st && st.receive);
                if (!st || st.receive !== 'granted') return { error: 'permission' };
                return nativeToken().then(function (token) {
                    try { localStorage.setItem('fcm_token', token); } catch (e) {}
                    return { token: token };
                });
            }).catch(function (e) {
                return { error: (e && (e.code || e.message)) || String(e) };
            });
        }
    };

    // ⚠️ index.html 의 모듈이 나중에 window.requestPushPermission = … 으로 웹 방식을 덮어쓴다.
    //    앱에서는 그 덮어쓰기를 받지 않는다 (받으면 웹 푸시를 시도하다 조용히 실패한다).
    Object.keys(impl).forEach(function (name) {
        try {
            Object.defineProperty(window, name, {
                configurable: true,
                get: function () { return impl[name]; },
                set: function () { /* 웹 방식은 앱에서 쓰지 않는다 */ }
            });
        } catch (e) { window[name] = impl[name]; }
    });

    /* ==========================================================
       3. 저장 · 공유 — 크롬 대신 사진첩 저장, 안드로이드 공유 창
       ---------------------------------------------------------- */
    function blobToBase64(blob) {
        return new Promise(function (ok, fail) {
            var r = new FileReader();
            r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
            r.onerror = function () { fail(r.error); };
            r.readAsDataURL(blob);
        });
    }

    var Files = function () { return plugin('BaenaetFiles'); };

    try {
        navigator.canShare = function (data) { return !!data && !!Files(); };
        navigator.share = function (data) {
            var F = Files();
            if (!F) return Promise.reject(new DOMException('공유를 쓸 수 없어요', 'NotAllowedError'));
            data = data || {};
            var text = [data.text, data.url].filter(Boolean).join('\n');
            var file = data.files && data.files[0];
            if (!file) return F.share({ title: data.title || '', text: text });
            return blobToBase64(file).then(function (b64) {
                var name = file.name || 'baenaet', mime = file.type || 'application/octet-stream';
                var send = function () {
                    return F.share({ base64: b64, name: name, mime: mime, title: data.title || '', text: text });
                };
                /* 빌드 316 — 먼저 폰에 저장하고, 보낼지는 그다음에 묻는다 (아래 '저장 · 보내기').
                   이미 저장한 쪽(포토북)은 __saved 로 바로 공유 창 */
                if (data.__saved || typeof F.save !== 'function') return send();
                return F.save({ base64: b64, name: name, mime: mime }).then(function (r) {
                    if (!r || !r.where) return;      // 안드로이드 9 이하 — save 가 공유 창을 띄워 거기서 저장하게 했다
                    askSend(placeName(r.where) + '에 저장했어요', file, function () {
                        send().catch(function (e) { console.error('[앱 공유]', e); toast('보내지 못했어요. 잠시 뒤 다시 해 주세요'); });
                    });
                }, function (e) {
                    console.warn('[앱 저장] 공유 창으로 대신', e);
                    return send();                   // 저장이 안 되면 공유 창으로라도
                });
            });
        };
    } catch (e) {}

    /* ---------- 저장 · 보내기 (빌드 316) ----------
       안드로이드 공유 창(카톡 · 문자 · 드라이브 …)에는 '사진첩에 저장' 이 없다. 그래서 '한 장으로 저장 · 보내기'(한 달의 문답),
       이달의 자람 · 이달의 카드 · 추억 엽서, '배냇함 꺼내기'(통째로 내려받기)가 공유 창만 띄웠고,
       보낼 곳을 고르지 않고 닫으면 사진도 파일도 어디에도 남지 않았다 (포토북만 따로 고쳐 두었다 · photobook.js).
       파일을 건네받으면 먼저 폰에 저장하고, 보낼지는 그다음에 묻는다.
         앱   사진 → 사진첩(Pictures/배냇함) · 동영상 → Movies/배냇함 · 그 밖 → Download/배냇함 (BaenaetFiles.save)
         웹   안드로이드 크롬 · 삼성 인터넷: 내려받기(다운로드 폴더) → '보내기' 를 누르면 원래 공유 창 (webSaveFirst)
              아이폰은 그대로 둔다 — 공유 창에 '이미지 저장' · '파일에 저장' 이 있다
       ⚠️ 문답 화면(diary.html)엔 showConfirm 이 없다 → 같은 모양의 작은 창을 여기서 그린다 (밤 화면 색도)
       ⚠️ 함수 선언이라 맨 위(웹에서 빠져나가는 줄)에서도 부를 수 있다. 여기 안에서 var 로 만든 것(Files 등)은 쓰지 않는다 */
    function placeName(where) {
        return where === '사진첩' ? '사진첩 › 배냇함 앨범' : where === '동영상' ? '동영상 › 배냇함 앨범' : '다운로드 › 배냇함 폴더';
    }
    function sendNote(file) {
        var t = (file && file.type) || '';
        if (/^image\//.test(t)) return '카톡이나 인스타로 바로 보낼 수도 있어요.';
        if (/zip|pdf/.test(t)) return '드라이브나 카톡으로 한 벌 더 보내 두면 든든해요.';
        return '카톡으로 바로 보낼 수도 있어요.';
    }
    function askSend(msg, file, send) {
        var sub = sendNote(file), img = /^image\//.test((file && file.type) || '');
        var modal = document.getElementById('custom-confirm-modal');
        if (typeof window.showConfirm === 'function' && modal) {
            window.showConfirm(msg + "<br><span style='font-size:12px;color:#A3958A;'>" + sub + '</span>', send, img ? '📸' : '📖', '보내기', '#B98A2E');
            /* 이미 저장은 끝났다. 여기서 '취소' 는 어색하다 → '닫기' (포토북과 같은 말).
               창이 닫히면 원래 글자로 — 뒤로 가기로 닫혀도 다음 확인창이 '닫기' 를 물려받지 않게 */
            var bc = document.getElementById('btn-confirm-cancel');
            if (bc) {
                bc.textContent = '닫기';
                var t = setInterval(function () {
                    if (modal.style.display !== 'none') return;
                    clearInterval(t);
                    if (bc.textContent === '닫기') bc.textContent = '취소';
                }, 200);
            }
            return;
        }
        miniAsk(msg, sub, send);
    }
    function miniAsk(msg, sub, send) {
        var old = document.getElementById('bn-save-ask');
        if (old && old.parentNode) old.parentNode.removeChild(old);
        if (!document.getElementById('bn-save-ask-css')) {
            var st = document.createElement('style');
            st.id = 'bn-save-ask-css';
            st.textContent =
                '#bn-save-ask{position:fixed;top:0;right:0;bottom:0;left:0;z-index:999999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;}' +
                '#bn-save-ask .c{background:#FFFDF9;width:85%;max-width:320px;border-radius:24px;padding:24px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.15);box-sizing:border-box;}' +
                '#bn-save-ask .m{font-size:15px;font-weight:800;color:#4A413C;line-height:1.5;word-break:keep-all;}' +
                '#bn-save-ask .s{font-size:12px;color:#A3958A;line-height:1.5;word-break:keep-all;margin:4px 0 20px;}' +
                '#bn-save-ask .r{display:flex;gap:10px;}' +
                '#bn-save-ask button{flex:1;padding:14px;border-radius:14px;border:none;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;}' +
                '#bn-save-ask .no{background:#F7F3ED;color:#7A6F68;}' +
                '#bn-save-ask .ok{background:#B98A2E;color:#FFF;}' +
                'html.night #bn-save-ask .c{background:#221E1A;}' +
                'html.night #bn-save-ask .m{color:#EDE7E1;}' +
                'html.night #bn-save-ask .s{color:#9A8E84;}' +
                'html.night #bn-save-ask .no{background:#2B2621;color:#C4B8AE;}';
            (document.head || document.documentElement).appendChild(st);
        }
        var w = document.createElement('div');
        w.id = 'bn-save-ask';
        w.innerHTML = '<div class="c" role="dialog" aria-modal="true"><div class="m"></div><div class="s"></div>' +
            '<div class="r"><button type="button" class="no">닫기</button><button type="button" class="ok">보내기</button></div></div>';
        w.querySelector('.m').textContent = msg;
        w.querySelector('.s').textContent = sub;
        var close = function () { if (w.parentNode) w.parentNode.removeChild(w); };
        w.addEventListener('click', function (ev) { if (ev.target === w) close(); });
        w.querySelector('.no').onclick = close;
        w.querySelector('.ok').onclick = function () { close(); send(); };
        document.body.appendChild(w);
    }
    /* 안드로이드 웹 — 공유 창 대신 먼저 내려받고, '보내기' 를 누르면 원래 공유 창 (누른 손으로 여니 막히지 않는다) */
    function webSaveFirst() {
        var orig = navigator.share;
        if (typeof orig !== 'function' || typeof navigator.canShare !== 'function') return;   // 공유가 없는 브라우저는 원래대로 내려받는다
        orig = orig.bind(navigator);
        try {
            navigator.share = function (data) {
                data = data || {};
                var file = data.files && data.files[0], plain = {};
                Object.keys(data).forEach(function (k) { if (k !== '__saved') plain[k] = data[k]; });
                if (!file || data.__saved) return orig(plain);
                try {
                    var url = URL.createObjectURL(file), a = document.createElement('a');
                    a.href = url; a.download = file.name || 'baenaet';
                    document.body.appendChild(a); a.click(); document.body.removeChild(a);
                    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
                } catch (e) { return orig(plain); }
                askSend('다운로드 폴더에 내려받았어요', file, function () { orig(plain).catch(function () {}); });
                return Promise.resolve();
            };
        } catch (e) {}
    }

    function saveFromLink(a) {
        var F = Files();
        if (!F) return false;
        var href = a.href || '';
        if (href.indexOf('blob:') !== 0 && href.indexOf('data:') !== 0) return false;
        var name = a.getAttribute('download') || 'baenaet';
        fetch(href).then(function (r) { return r.blob(); }).then(function (blob) {
            return blobToBase64(blob).then(function (b64) {
                return F.save({ base64: b64, name: name, mime: blob.type || 'application/octet-stream' });
            });
        }).then(function (r) {
            toast((r && r.where ? r.where : '폰') + '에 저장했어요');
        }).catch(function (e) {
            console.error('[앱 저장]', e);
            toast('저장하지 못했어요. 잠시 뒤 다시 해 주세요');
        });
        return true;
    }

    // 사이트는 a.download 를 만들어 .click() 한다 → 그 순간을 가로채 사진첩에 저장
    try {
        var origClick = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
            if (this.hasAttribute && this.hasAttribute('download') && saveFromLink(this)) return;
            return origClick.apply(this, arguments);
        };
    } catch (e) {}
    // 손가락으로 누른 다운로드 링크도
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[download]') : null;
        if (a && saveFromLink(a)) { ev.preventDefault(); ev.stopPropagation(); }
    }, true);

    /* ==========================================================
       4. 준비되면 바로 연결
       ---------------------------------------------------------- */
    /* 플레이 스토어에 보이는 앱 버전 (1.1.4) — 설정 '앱 버전' 줄 · 의견 보내기에 쓴다.
       1.1.4 껍데기부터 BaenaetApp 이 알려 준다. 그 전 껍데기면 지운다 (script.js 가 1.1.3 으로 본다) */
    function noteVersion() {
        var P = plugin('BaenaetApp');
        try {
            if (!P || typeof P.info !== 'function') { localStorage.removeItem('tosil_native_ver'); return; }
            P.info().then(function (r) {
                if (r && /^\d+(\.\d+){1,3}$/.test(String(r.version || ''))) localStorage.setItem('tosil_native_ver', String(r.version));
            }).catch(function () {});
        } catch (e) {}
    }

    function boot() {
        noteVersion();
        listenPush();
        if (!patchKakao()) {
            // 카카오 SDK 가 늦게 뜨는 화면 대비: 잠깐 기다렸다 다시
            var n = 0, t = setInterval(function () {
                if (patchKakao() || ++n > 40) clearInterval(t);
            }, 250);
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

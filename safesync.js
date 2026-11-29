/* ============================================================
   배냇함 — 가족이 남긴 글자 닦기 (safesync.js)

   왜 있나
     짝꿍 · 할머니 · 시터가 남긴 기록 · 이름 · 메모 · 부탁은 서버(Firestore)를 거쳐 이 폰에 온다.
     화면을 그리는 코드 여러 곳이 그 글자를 확인 없이 HTML 로 넣었다.
     누가 메모나 이름 자리에 코드를 적어 두면, 그 화면을 연 다른 가족 폰에서 그 코드가 실행될 수 있었다.
     (앱 버전 217 에서 가족 이름표 한 곳을 막았는데, 같은 길이 아기 이름 · 기록 · 바통 부탁 · 야간 당번 이름에도 있었다)
     그리는 곳을 하나하나 다 고치는 대신, 서버에서 받는 문서를 들어오는 자리(getDoc · onSnapshot)에서 한 번 닦는다.
     index.html 의 Firebase 모듈이 window.getDoc · window.onSnapshot 을 이 파일의 __safeSnap 으로 감싼다.

   어떻게 닦나 — 보통 글자는 한 글자도 안 바꾼다
     ⚠️ 닦은 글자가 이 폰 글자와 달라지면, 합치기(바통 · 가계부 · 사진 …)가 '서버에 없는 게 있다' 며
        올리기를 되풀이할 수 있다. 그래서 위험한 모양만 바꾼다.
     <  바로 뒤가 영어 글자 · / · ! · ? 일 때만 → ‹   (태그를 못 연다. '<3' · '5<6' · '<중간' 은 그대로)
     id · uid · …Id · …_id 값 → 따옴표 · < > & \ ` 를 뺀다 (누르기 단추 onclick 안에 그대로 들어가는 값이라서)
     https · blob 주소(빈칸 없음) · data 주소 → " ' < > ` 만 %22 처럼 바꾼다 (주소는 그대로 열린다)
     javascript: · vbscript: 로 시작하는 글자 → 비운다
     문서 안 이름표(키) → 따옴표 · < > & \ ` 를 뺀다
     숫자 · 참/거짓 · 서버 시각(Timestamp) 같은 값은 그대로
   따옴표 속(value="…" 등)에 가족 글자가 들어가는 곳은 그리는 곳에서 escapeHTML 로 따로 막는다.
   운영자가 쓰는 문서(app_settings · news · admins)는 닦지 않는다 (공지에 굵은 글씨 같은 꾸밈이 들어간다)

   index.html <head>: native.js 다음 (Firebase 모듈보다 먼저 읽혀야 한다)
     <script src="./safesync.js?v=1"></script>
   ============================================================ */
(function () {
    'use strict';

    var TRUST = /^(app_settings|news|admins)\//;
    var ID_KEY = /^(id|uid|.*Id|.*_id)$/;
    var BAD = /["'<>&\\`]/g;
    var PCT = { '"': '%22', "'": '%27', '<': '%3C', '>': '%3E', '`': '%60' };

    function str(s, k) {
        if (/^\s*(javascript|vbscript):/i.test(s)) return '';
        if (/^data:/i.test(s) || /^(https?:|blob:)\S*$/i.test(s)) {
            return /["'<>`]/.test(s) ? s.replace(/["'<>`]/g, function (c) { return PCT[c]; }) : s;
        }
        if (k && ID_KEY.test(k)) return /["'<>&\\`]/.test(s) ? s.replace(BAD, '') : s;
        return s.indexOf('<') < 0 ? s : s.replace(/<(?=[A-Za-z\/!?])/g, '‹');
    }

    function clean(v, k) {
        if (typeof v === 'string') return str(v, k);
        if (!v || typeof v !== 'object') return v;
        if (Array.isArray(v)) {
            var a = [];
            for (var i = 0; i < v.length; i++) a.push(clean(v[i], k));
            return a;
        }
        var p = Object.getPrototypeOf(v);
        if (p !== Object.prototype && p !== null) return v;     // 서버 시각(Timestamp) · 위치 · 문서 참조는 그대로
        var o = {};
        for (var n in v) {
            if (Object.prototype.hasOwnProperty.call(v, n)) o[/["'<>&\\`]/.test(n) ? n.replace(BAD, '') : n] = clean(v[n], n);
        }
        return o;
    }

    function pass(t, p) {
        var v = Reflect.get(t, p);
        return typeof v === 'function' ? v.bind(t) : v;
    }

    function doc(d) {
        if (!d || typeof d.data !== 'function') return d;
        var path = '';
        try { path = (d.ref && d.ref.path) || ''; } catch (e) {}
        if (TRUST.test(path)) return d;
        return new Proxy(d, {
            get: function (t, p) {
                if (p === 'data') return function () { return clean(t.data.apply(t, arguments), ''); };
                if (p === 'get') return function (f) {
                    return clean(t.get.apply(t, arguments), typeof f === 'string' ? f.split('.').pop() : '');
                };
                return pass(t, p);
            }
        });
    }

    function snap(s) {
        if (!s || typeof s !== 'object') return s;
        if (typeof s.data === 'function') return doc(s);
        if (typeof s.forEach !== 'function') return s;
        return new Proxy(s, {
            get: function (t, p) {
                if (p === 'forEach') return function (fn, self) { return t.forEach(function (d) { return fn.call(self, doc(d)); }); };
                if (p === 'docs') return (t.docs || []).map(doc);
                if (p === 'docChanges') return function () {
                    return t.docChanges.apply(t, arguments).map(function (c) {
                        return { type: c.type, doc: doc(c.doc), oldIndex: c.oldIndex, newIndex: c.newIndex };
                    });
                };
                return pass(t, p);
            }
        });
    }

    window.cleanShared = function (v) { return clean(v, ''); };
    window.__safeSnap = snap;
})();

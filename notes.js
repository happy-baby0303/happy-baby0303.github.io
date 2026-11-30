/* ============================================================
   배냇함 — 한 줄 (notes.js)

   지금까지 배냇함에서 부모가 쓸 수 있는 글은
   사진에 붙는 캡션과 편지 답장뿐이었다.

   그런데 정작 남기고 싶은 건 이런 거다.
     "오늘 처음으로 나를 보고 웃었다."

   사진도 없고 도감에도 없는 날의, 한 줄.
   프리미엄으로 잠그지 않는다. 이건 배냇함의 뼈대다.

   index.html 에서 voice.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var IDX_KEY = "tosil_day_notes";
    var MAX_LEN = 200;
    var DAY = 86400000;

    /* ---------- 작은 도구들 ---------- */

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }

    // 역할 키가 앱 안에 두 개다.
    //   emotion.js  → user_role      ('dad' / 'mom')
    //   diary.html  → tosil_userRole ('husband' / 'wife')
    // 둘 다 본다. 안 그러면 아빠가 쓴 글에 '엄마'가 붙는다.
    function myTitle() {
        var a = localStorage.getItem("user_role");
        if (a) return a === "dad" ? "아빠" : "엄마";
        var b = localStorage.getItem("tosil_userRole");
        if (b) return b === "husband" ? "아빠" : "엄마";
        return "엄마";
    }

    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }

    function uid8() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    function todayKey() {
        var d = new Date();
        return d.getFullYear() + "-" +
               String(d.getMonth() + 1).padStart(2, "0") + "-" +
               String(d.getDate()).padStart(2, "0");
    }

    function fromKey(k) {
        var p = String(k).split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    function prettyKey(k) {
        var d = fromKey(k);
        return (d.getMonth() + 1) + "월 " + d.getDate() + "일";
    }

    function ddayOf(k) {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return "";
        var b = new Date(s + "T00:00:00").getTime();
        if (isNaN(b)) return "";
        var n = Math.floor((fromKey(k).getTime() - b) / DAY);
        return n >= 0 ? "D+" + n + "일" : "";
    }

    /* 예시 글도 그날 아기 나이에 맞춘다.
       ⚠️ 여덟 달 된 아기의 한 줄 칸에도 늘 '오늘 처음으로 나를 보고 웃었다' (생후 두 달 즈음 일) 가 떠 있었다 */
    function hintFor(k) {
        var s = localStorage.getItem("tosil_startDate");
        var b = s ? new Date(s + "T00:00:00").getTime() : NaN;
        if (isNaN(b)) return "오늘 처음으로 나를 보고 웃었다";
        var n = Math.floor((fromKey(k).getTime() - b) / DAY);
        if (n < 0) return "오늘 처음으로 태동을 느꼈다";
        if (n < 75) return "오늘 처음으로 나를 보고 웃었다";
        if (n < 150) return "까르르 소리 내서 한참 웃었다";
        if (n < 240) return "혼자 뒤집고는 스스로도 놀란 얼굴이었다";
        if (n < 330) return "소파를 잡고 서서 나를 보고 웃었다";
        if (n < 480) return "한 발짝 떼고 내 품으로 왔다";
        return "처음으로 두 단어를 이어서 말했다";
    }

    function repaint() {
        if (typeof window.renderMemoryBox === "function") {
            try { window.renderMemoryBox(); } catch (e) {}
        }
    }

    /* ---------- 저장소 ----------
       note = { id, text, ts, who } -------- */

    function loadIndex() {
        try {
            var v = JSON.parse(localStorage.getItem(IDX_KEY));
            return (v && typeof v === "object") ? v : {};
        } catch (e) { return {}; }
    }

    function saveIndex(o) {
        try { localStorage.setItem(IDX_KEY, JSON.stringify(o)); } catch (e) {}
    }

    window.getDayNotes = function (key) {
        var a = loadIndex()[key];
        return Array.isArray(a) ? a : [];
    };

    window.noteDays = function () {
        var idx = loadIndex();
        return Object.keys(idx).filter(function (k) {
            return Array.isArray(idx[k]) && idx[k].length;
        });
    };

    window.noteCount = function () {
        var idx = loadIndex(), n = 0;
        Object.keys(idx).forEach(function (k) { if (Array.isArray(idx[k])) n += idx[k].length; });
        return n;
    };

    function putNote(key, note) {
        var idx = loadIndex();
        if (!Array.isArray(idx[key])) idx[key] = [];
        idx[key].push(note);
        saveIndex(idx);
    }

    function editNote(key, id, text) {
        var idx = loadIndex();
        (idx[key] || []).forEach(function (n) {
            if (n.id === id) { n.text = text; n.ts = Date.now(); }
        });
        saveIndex(idx);
    }

    function dropNote(key, id) {
        var idx = loadIndex();
        if (!Array.isArray(idx[key])) return;
        idx[key] = idx[key].filter(function (n) { return n.id !== id; });
        if (!idx[key].length) delete idx[key];
        saveIndex(idx);
    }

    /* ---------- 가족 동기화 ---------- */

    function syncCode() { return localStorage.getItem("family_sync_code"); }
    function suffix() { return window.currentBabySuffix || ""; }

    window.syncNotesToFirebase = async function () {
        var code = syncCode();
        if (!code || !window.db || typeof window.setDoc !== "function") return;
        try {
                await window.setDoc(window.doc(window.db, "notes_" + code + suffix(), "status"), {
                days: loadIndex(),
                deleted: (window.Grave ? window.Grave.list("note") : {})   // 지운 목록도 같이
            });
        } catch (e) { console.warn("[한 줄] 동기화 실패", e); }
    };

    var unsub = null, repushTimer = null;
    window.startNoteRealtimeSync = function () {
        var code = syncCode();
        if (!code || !window.db || typeof window.onSnapshot !== "function") return;
        if (unsub) { try { unsub(); } catch (e) {} }

        var u = window.onSnapshot(window.doc(window.db, "notes_" + code + suffix(), "status"), function (snap) {
            if (!snap.exists()) return;
            var data = snap.data() || {};
            var remote = data.days || {};
            if (window.Grave) window.Grave.merge("note", data.deleted);   // 짝꿍이 지운 것 받아오기
            var gone = (window.Grave && window.Grave.peek) ? window.Grave.peek("note") : {};   // 묘비는 한 번만 읽는다
            var local = loadIndex(), merged = {};

            Object.keys(local).concat(Object.keys(remote)).forEach(function (k) {
                if (merged[k]) return;
                var seen = {}, out = [];
                (local[k] || []).concat(remote[k] || []).forEach(function (n) {
                    if (!n || !n.id) return;
                    if (gone[n.id]) return;   // 지운 건 되살리지 않기
                    // 같은 글이 양쪽에 있으면 나중에 고친 쪽을 남긴다
                    if (seen[n.id]) {
                        if ((n.ts || 0) > (seen[n.id].ts || 0)) {
                            out[out.indexOf(seen[n.id])] = n;
                            seen[n.id] = n;
                        }
                        return;
                    }
                    seen[n.id] = n; out.push(n);
                });
                out.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
                if (out.length) merged[k] = out;
            });

            /* ⚠️ 한 줄 전체를 문서 하나에 통째로 올린다. 엄마·아빠가 비슷한 때에 쓰면
                  나중에 올린 폰의 옛 사본이 서버에 남아서, 먼저 쓴 한 줄이 짝꿍 폰에 끝내 안 갔다.
                  서버에 없는 게 이 폰에 있으면 한 번 더 올린다 (서버가 다 가지면 멈춘다). */
            if (window.syncNeedsPush && window.syncNeedsPush(remote, merged, data.deleted, "note")) {
                clearTimeout(repushTimer);
                repushTimer = setTimeout(window.syncNotesToFirebase, 1500);
            }

            if (JSON.stringify(merged) === JSON.stringify(local)) return;
            saveIndex(merged);
            repaint();
        });

        unsub = (typeof window.addLiveListener === "function") ? window.addLiveListener(u) : u;
    };

    /* ---------- 쓰기 ---------- */

    var editing = { key: null, id: null };

    window.openNoteSheet = function (key, id) {
        /* 짝꿍이 쓴 한 줄은 짝꿍 것이다. 내 폰에서 고치거나 지우지 않는다 (편지함과 같은 규칙). */
        if (id) {
            var owner = window.getDayNotes(key || todayKey()).filter(function (x) { return x.id === id; })[0];
            if (owner && owner.who && owner.who !== myTitle()) return toast("짝꿍이 쓴 한 줄은 짝꿍 폰에서 고칠 수 있어요");
        }
        editing = { key: key || todayKey(), id: id || null };

        var cur = "";
        if (id) {
            var n = window.getDayNotes(editing.key).filter(function (x) { return x.id === id; })[0];
            cur = n ? n.text : "";
        }

        var old = document.getElementById("note-sheet");
        if (old) old.remove();

        var wrap = document.createElement("div");
        wrap.id = "note-sheet";
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100002; background:rgba(35,29,24,0.55); display:flex; align-items:flex-end; justify-content:center;");
        wrap.onclick = function (e) { if (e.target === wrap) window.closeNoteSheet(); };

        wrap.innerHTML =
        '<div style="width:100%; max-width:480px; background:var(--bg-card); border-radius:26px 26px 0 0; padding:22px 20px calc(28px + env(safe-area-inset-bottom, 0px));">' +

            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
                '<span style="font-size:16px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px;"><svg class="bn-ico bn-in" width="18" height="18" aria-hidden="true"><use href="#bn-pencil"/></svg>' + esc(myTitle()) + '의 한 줄</span>' +   // ⚠️ 예전엔 ✍️ 이모지
                '<span onclick="window.closeNoteSheet()" style="font-size:22px; font-weight:300; color:var(--text-sub); cursor:pointer; line-height:1; padding:0 4px;">×</span>' +
            '</div>' +
            '<div style="font-size:12px; font-weight:700; color:var(--text-sub); margin-bottom:16px;">' +
                esc(prettyKey(editing.key)) + (ddayOf(editing.key) ? "  ·  " + esc(ddayOf(editing.key)) : "") + '</div>' +

            '<textarea id="note-input" rows="5" maxlength="' + MAX_LEN + '" ' +
                'placeholder="' + esc(hintFor(editing.key)) + '" ' +
                'style="width:100%; box-sizing:border-box; padding:16px; border-radius:16px; border:1px solid var(--border); ' +
                'background:var(--bg-sub); color:var(--text-m); font-family:\'Nanum Pen Script\',cursive; ' +
                'font-size:22px; line-height:1.6; outline:none; resize:none;">' + esc(cur) + '</textarea>' +

            '<div id="note-count" style="text-align:right; font-size:11px; font-weight:700; color:var(--text-sub); margin-top:7px;">' +
                cur.length + ' / ' + MAX_LEN + '</div>' +

            '<div style="display:flex; gap:9px; margin-top:14px;">' +
                (id ? '<div onclick="window.deleteNote()" style="padding:15px 20px; background:var(--bg-sub); color:var(--text-sub); border-radius:14px; font-size:14px; font-weight:700; cursor:pointer;">지우기</div>' : '') +
                '<div onclick="window.saveNote()" style="flex:1; text-align:center; padding:15px; background:#7F77DD; color:#FFF; border-radius:14px; font-size:15px; font-weight:800; cursor:pointer;">' +
                    (id ? "고쳐 두기" : "배냇함에 남기기") + '</div>' +
            '</div>' +

            '<div style="text-align:center; font-size:11px; font-weight:600; color:var(--text-sub); margin-top:13px; line-height:1.6;">' +
                '사진이 없어도 괜찮아요. 한 줄이면 그날이 남아요' +
            '</div>' +
        '</div>';

        document.body.appendChild(wrap);

        var ta = document.getElementById("note-input");
        if (ta) {
            ta.addEventListener("input", function () {
                var c = document.getElementById("note-count");
                if (c) c.textContent = ta.value.length + " / " + MAX_LEN;
            });
            setTimeout(function () { ta.focus(); }, 120);
        }
    };

    window.closeNoteSheet = function () {
        var el = document.getElementById("note-sheet");
        if (el) el.remove();
        editing = { key: null, id: null };
    };

    window.saveNote = function () {
        var ta = document.getElementById("note-input");
        if (!ta) return;
        var text = String(ta.value || "").trim();
        if (!text) return toast("한 줄만 적어주세요");

        if (editing.id) editNote(editing.key, editing.id, text);
        else putNote(editing.key, { id: uid8(), text: text, ts: Date.now(), who: myTitle() });

        window.syncNotesToFirebase();
        window.closeNoteSheet();
        repaint();
        toast("배냇함에 남겼어요");
    };

    window.deleteNote = function () {
        var k = editing.key, id = editing.id;
        if (!id) return;
            var go = function () {
            if (window.Grave) window.Grave.add("note", id);   // 묘비 세우기
            dropNote(k, id);
            window.syncNotesToFirebase();
            window.closeNoteSheet();
            repaint();
        };
        if (typeof window.showConfirm === "function") {
            window.showConfirm("이 한 줄을 지울까요?\n되돌릴 수 없어요.", go, "✍️", "지우기", "#D32F2F");
        } else if (confirm("이 한 줄을 지울까요?")) go();
    };

    /* ---------- 배냇함에 그리기 ---------- */

    window.renderNoteRow = function (key) {
        var list = window.getDayNotes(key);
        if (!list.length) return "";

        var me = myTitle();
        return list.map(function (n) {
            var who = n.who || me;
            var mine = (who === me);          // 내 것만 눌러서 고친다. 짝꿍 것은 읽기만.
            return '<div' + (mine ? ' onclick="event.stopPropagation(); window.openNoteSheet(\'' + key + '\',\'' + esc(n.id) + '\')"' : '') + ' ' +
                'style="background:var(--bg-sub); border-radius:16px; padding:15px 17px; margin-top:14px;' + (mine ? ' cursor:pointer;' : '') + '">' +
                // 엄마는 코랄, 아빠는 파랑 — 편지함·문답과 같은 색
                '<div style="font-size:10px; font-weight:800; color:' + (who === "아빠" ? "#4F86E0" : "#E0705B") + '; letter-spacing:1.8px; margin-bottom:8px;">' +
                    esc(who) + '의 한 줄</div>' +
                /* ⚠️ 22px 이었다. 아기 편지가 20px 인데 부모 한 줄이 더 컸다.
                   그러면 눈이 아래(부모 글)로 먼저 가고 편지가 묻힌다.
                   이 화면의 주인공은 아기 편지다. 한 줄은 거기 붙는 말이다.
                   17px 로 낮춘다. 같은 손글씨라 작아도 결이 안 깨진다. */
                '<div class="user-text" style="font-family:\'Nanum Pen Script\',cursive; font-size:17px; line-height:1.6; color:var(--text-s); word-break:keep-all; white-space:pre-wrap;">' +
                    esc(n.text) + '</div>' +
            '</div>';
        }).join("");
    };

    window.renderNoteAdd = function (key) {
        var n = window.getDayNotes(key).length;
        return '<div onclick="event.stopPropagation(); window.openNoteSheet(\'' + key + '\')" ' +
            'style="margin-top:10px; font-size:12px; font-weight:700; color:var(--text-sub); cursor:pointer;">' +
            (n ? "한 줄 더 남기기" : "이 날 한 줄 남기기") + ' +</div>';
    };

    window.renderNoteBar = function () {
        var key = todayKey();
        var n = window.getDayNotes(key).length;
        return '<div onclick="window.openNoteSheet(\'' + key + '\')" style="display:flex; justify-content:space-between; align-items:center; padding:17px 18px; border:1px dashed var(--border); border-radius:18px; margin-bottom:14px; cursor:pointer;">' +
            '<span style="font-size:13.5px; font-weight:800; color:var(--text-m);"><svg class="bn-ico bn-in" width="17" height="17" aria-hidden="true"><use href="#bn-pencil"/></svg>' + (n ? "오늘 한 줄 더 남기기" : "오늘 한 줄 남기기") + '</span>' +
            '<span style="font-size:11.5px; font-weight:600; color:var(--text-sub);">' +
                (n ? n + "줄 남겼어요" : "사진이 없어도 괜찮아요") + '</span>' +
        '</div>';
    };

    /* ---------- 시작 ---------- */

    function boot() { window.startNoteRealtimeSync(); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.noteDebug = function () {
        console.log("한 줄 남긴 날:", window.noteDays().length + "일");
        console.log("총 줄 수:", window.noteCount());
        return loadIndex();
    };
})();
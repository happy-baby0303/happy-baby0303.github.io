/* ============================================================
   배냇함 — 배냇함 사진 (photos.js)

   사진은 두 갈래로 담긴다.
     · 그날의 사진    — 아무 날에나, 하루 세 장까지
     · 첫 순간의 사진 — 도감 항목 하나에 딱 한 장

   갤러리에 3000장 있어도 "이게 첫 목욕이었나"는 아무도 모른다.
   여기 담긴 사진은 스스로 무슨 날인지 알고 있다.

   index.html 에서 memorybox.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var IDX_KEY     = "tosil_day_photos";
    /* 화질을 두 갈래로 나눈다.
       그날의 사진은 화면에서 보는 것이라 가볍게.
       도감 사진은 언젠가 종이책이 될 것이라 넉넉하게.

       한번 압축해서 올리면 원본은 영영 못 되찾는다.
       나중에 코드를 고쳐도 오늘 올린 사진은 오늘 화질 그대로다.
       그래서 아낄 데와 안 아낄 데를 지금 갈라둔다. */
    var MAX_SIDE    = 1080;   // 그날의 사진 — 긴 변 기준
    var QUALITY     = 0.72;
    var MS_SIDE     = 1600;   // 도감 사진 — 인쇄까지 버티는 크기
    var MS_QUALITY  = 0.85;

    /* 목록에 뜨는 사진은 대부분 54~110px 칸이다.
       거기에 1080px(120KB)·1600px(250KB) 원본을 내려받고 있었다.
       도감 100줄이면 그것만 25MB. 320px 썸네일을 같이 올려두면
       목록 트래픽이 1/10 로 준다. 사용자한테 뺏는 건 하나도 없다. */
    var TH_SIDE     = 320;
    var TH_QUALITY  = 0.7;
    var MAX_PER_DAY = 3;      // '그날의 사진'만 해당. 첫 순간 사진은 항목마다 1장씩 따로.

    /* ⚠️ 여기 3 이 못 박혀 있었다. premium.js 가 플러스를 통과시켜도
          이 파일이 다시 3장에서 막았다. '플러스 하루 사진 무제한' 이 거짓이었다.
          한도는 premium.js 의 표(window.PLAN) 한 곳에서만 읽는다. */
    function dayCap() {
        try { if (typeof window.photoCapPerDay === "function") return window.photoCapPerDay(); } catch (e) {}
        return MAX_PER_DAY;
    }
    var DAY         = 86400000;

    /* ---------- 작은 도구들 ---------- */

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    // 서준 + 의 → 서준이의 (data.js 의 babyCall 과 같은 규칙 · 성까지 쓴 이름은 '이' 없이)
    function nameJ(j) {
        try { if (typeof window.babyCall === "function") return window.babyCall(j); } catch (e) {}
        return babyName() + j;
    }
    function babyName() {
        return localStorage.getItem("tosil_babyName") || "우리 아기";
    }

    function dayKeyOf(ts) {
        var d = new Date(ts);
        return d.getFullYear() + "-" +
               String(d.getMonth() + 1).padStart(2, "0") + "-" +
               String(d.getDate()).padStart(2, "0");
    }

    function todayKey() { return dayKeyOf(Date.now()); }

    function parseKey(key) {
        var p = String(key).split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    function ddayOf(key) {
        var d = localStorage.getItem("tosil_startDate");
        if (!d) return "";
        var b = new Date(d + "T00:00:00").getTime();
        if (isNaN(b)) return "";
        var diff = Math.floor((parseKey(key).getTime() - b) / DAY);
        return diff >= 0 ? "D+" + diff + "일" : "";
    }

    function prettyKey(key) {
        var d = parseKey(key);
        return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일";
    }

    function toast(msg) {
        if (typeof window.showToast === "function") window.showToast(msg);
    }

    function uid8() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    // 도감 항목 제목 (MILESTONE_DATA 는 const 라 window 에 안 붙는다)
    function milestoneTitle(msId) {
        var list = null;
        try { if (typeof MILESTONE_DATA !== "undefined" && MILESTONE_DATA) list = MILESTONE_DATA; } catch (e) {}
        if (!list) list = window.MILESTONE_DATA;
        if (!list) return "";
        for (var i = 0; i < list.length; i++) if (list[i].id === msId) return list[i].title || "";
        return "";
    }

    /* ---------- 저장소 ----------
       무거운 사진은 스토리지에. 로컬에는 주소만.
       photo = { id, url, path, ts, caption, msId }
       msId 가 있으면 그 도감 항목의 사진, 없으면 그날의 사진. -------- */

    function loadIndex() {
        try {
            var v = JSON.parse(localStorage.getItem(IDX_KEY));
            return (v && typeof v === "object") ? v : {};
        } catch (e) { return {}; }
    }

    function saveIndex(idx) {
        try { localStorage.setItem(IDX_KEY, JSON.stringify(idx)); } catch (e) {}
    }

    window.getDayPhotos = function (key) {
        var arr = loadIndex()[key];
        return Array.isArray(arr) ? arr : [];
    };

    // 도감에 매이지 않은, 그냥 그날의 사진
    window.getLoosePhotos = function (key) {
        return window.getDayPhotos(key).filter(function (p) { return !p.msId; });
    };

    // 도감 항목의 사진. 나중에 도감 날짜를 고쳐도 따라오도록 전체를 훑는다.
    window.getMilestonePhoto = function (msId) {
        if (!msId) return null;
        var idx = loadIndex();
        var keys = Object.keys(idx);
        for (var i = 0; i < keys.length; i++) {
            var arr = idx[keys[i]];
            if (!Array.isArray(arr)) continue;
            for (var j = 0; j < arr.length; j++) {
                if (arr[j] && arr[j].msId === msId) return { photo: arr[j], key: keys[i] };
            }
        }
        return null;
    };

    window.photoDays = function () {
        var idx = loadIndex();
        return Object.keys(idx).filter(function (k) {
            return Array.isArray(idx[k]) && idx[k].length;
        });
    };

    window.photoCount = function () {
        var idx = loadIndex(), n = 0;
        Object.keys(idx).forEach(function (k) { if (Array.isArray(idx[k])) n += idx[k].length; });
        return n;
    };

    // 첫 순간 중 사진이 붙은 개수
    window.milestonePhotoCount = function () {
        var idx = loadIndex(), seen = {};
        Object.keys(idx).forEach(function (k) {
            (idx[k] || []).forEach(function (p) { if (p && p.msId) seen[p.msId] = 1; });
        });
        return Object.keys(seen).length;
    };

    function putPhoto(key, photo) {
        var idx = loadIndex();
        if (!Array.isArray(idx[key])) idx[key] = [];
        idx[key].push(photo);
        saveIndex(idx);
    }

    function dropPhoto(key, id) {
        var idx = loadIndex();
        if (!Array.isArray(idx[key])) return;
        idx[key] = idx[key].filter(function (p) { return p.id !== id; });
        if (!idx[key].length) delete idx[key];
        saveIndex(idx);
    }

    function setCaption(key, id, text) {
        var idx = loadIndex();
        if (!Array.isArray(idx[key])) return;
        idx[key].forEach(function (p) { if (p.id === id) { p.caption = text; p.ets = Date.now(); } });
        saveIndex(idx);
    }

    function repaint() {
        if (typeof window.renderMemoryBox === "function") {
            try { window.renderMemoryBox(); } catch (e) {}
        }
    }

    /* ---------- 사진 캐시 ----------
       스토리지 URL 을 캔버스로 옮기려면 crossOrigin 이 필요하고,
       그건 버킷에 CORS 가 열려 있어야 한다. 열기 전에도 엽서가 되도록
       올릴 때 압축본을 이 기기에 같이 남겨둔다. 용량 제한이 사실상
       없는 IndexedDB 를 쓴다 (localStorage 는 사진 몇 장에 터진다). -------- */

    var DB_NAME = "tosil-photos", STORE = "thumbs", QSTORE = "pending";

    /* ⚠️ 이 저장소를 여는 곳이 둘이었다 (idb · qdb). 둘 다 2번판으로 열었는데
          칸(store)을 만드는 건 '처음 여는 쪽' 뿐이다.
          사진을 먼저 담은 폰은 idb 가 먼저 열어서 'thumbs' 칸만 생겼고,
          나중에 지하철에서 올리다 실패하면 qdb 가 'pending' 칸을 못 찾아
          못 올린 사진 · 옹알이를 재워두지 못하고 그대로 잃었다.
          여는 곳을 하나로 합치고 3번판으로 올려서, 칸이 빠진 폰도 이번에 채운다. */
    function openPhotoDB() {
        return new Promise(function (res, rej) {
            if (!window.indexedDB) return rej(new Error("no indexedDB"));
            var req = indexedDB.open(DB_NAME, 3);
            req.onupgradeneeded = function () {
                var db = req.result;
                if (!db.objectStoreNames.contains(STORE))  db.createObjectStore(STORE);
                if (!db.objectStoreNames.contains(QSTORE)) db.createObjectStore(QSTORE);
            };
            req.onsuccess = function () { res(req.result); };
            req.onerror = function () { rej(req.error); };
        });
    }

    function idb() { return openPhotoDB(); }

    window.cachePhotoData = async function (id, dataUrl) {
        try {
            var db = await idb();
            await new Promise(function (res, rej) {
                var tx = db.transaction(STORE, "readwrite");
                tx.objectStore(STORE).put(dataUrl, id);
                tx.oncomplete = res;
                tx.onerror = function () { rej(tx.error); };
            });
        } catch (e) { console.warn("[사진 캐시] 저장 실패", e); }
    };

    window.dropCachedPhotoData = async function (id) {
        try {
            var db = await idb();
            await new Promise(function (res) {
                var tx = db.transaction(STORE, "readwrite");
                tx.objectStore(STORE).delete(id);
                tx.oncomplete = res; tx.onerror = res;
            });
        } catch (e) {}
    };

    /* ---------- 못 올린 것들 ----------
       지하철에서 옹알이를 녹음했는데 업로드가 실패하면 그대로 날아갔다.
       실패하면 기기에 재워뒀다가, 연결이 돌아오면 다시 올린다. -------- */

    function qdb() { return openPhotoDB(); }

    // job = { id, kind:'photo'|'voice', path, dataUrl, meta }
    window.queueUpload = async function (job) {
        try {
            var db = await qdb();
            await new Promise(function (res) {
                var tx = db.transaction(QSTORE, "readwrite");
                tx.objectStore(QSTORE).put(job, job.id);
                tx.oncomplete = res; tx.onerror = res;
            });
            toast("연결이 돌아오면 자동으로 담을게요");
        } catch (e) { console.warn("[대기열] 저장 실패", e); }
    };

    window.pendingUploads = async function () {
        try {
            var db = await qdb();
            return await new Promise(function (res) {
                var tx = db.transaction(QSTORE, "readonly");
                var r = tx.objectStore(QSTORE).getAll();
                r.onsuccess = function () { res(r.result || []); };
                r.onerror = function () { res([]); };
            });
        } catch (e) { return []; }
    };

    async function dropJob(id) {
        try {
            var db = await qdb();
            await new Promise(function (res) {
                var tx = db.transaction(QSTORE, "readwrite");
                tx.objectStore(QSTORE).delete(id);
                tx.oncomplete = res; tx.onerror = res;
            });
        } catch (e) {}
    }

    window.flushUploads = async function () {
        if (!navigator.onLine) return;
        var jobs = await window.pendingUploads();
        if (!jobs.length) return;
        if (!window.storage || !window.uploadString || !window.getDownloadURL || !window.storageRef) return;

        for (var i = 0; i < jobs.length; i++) {
            var j = jobs[i];
            try {
                var ref = window.storageRef(window.storage, j.path);
                await window.uploadString(ref, j.dataUrl, "data_url");
                var url = await window.getDownloadURL(ref);

                if (j.kind === "voice" && typeof window.acceptQueuedVoice === "function") {
                    window.acceptQueuedVoice(j, url);
                } else {
                    var th = null;
                    if (j.thumbData && j.thumbPath) {
                        try {
                            var tr = window.storageRef(window.storage, j.thumbPath);
                            await window.uploadString(tr, j.thumbData, "data_url");
                            th = await window.getDownloadURL(tr);
                        } catch (e) {}
                    }
                    putPhoto(j.meta.key, {
                        id: j.id, url: url, path: j.path,
                        thumb: th, thumbPath: th ? j.thumbPath : null,
                        ts: j.meta.ts, caption: j.meta.caption || "", msId: j.meta.msId || null
                    });
                    if (window.cachePhotoData) window.cachePhotoData(j.id, j.dataUrl);
                    window.syncPhotosToFirebase();
                }
                await dropJob(j.id);
                toast("미뤄 둔 " + (j.kind === "voice" ? "목소리" : "사진") + "를 담았어요");
                repaint();
            } catch (e) {
                console.warn("[대기열] 재시도 실패", e);
                break;                       // 아직 안 되면 다음 기회에
            }
        }
    };

    window.addEventListener("online", function () { setTimeout(window.flushUploads, 1500); });

    window.getCachedPhotoData = async function (id) {
        try {
            var db = await idb();
            return await new Promise(function (res) {
                var tx = db.transaction(STORE, "readonly");
                var r = tx.objectStore(STORE).get(id);
                r.onsuccess = function () { res(r.result || null); };
                r.onerror = function () { res(null); };
            });
        } catch (e) { return null; }
    };

    /* ---------- 가족 동기화 ---------- */

    function syncCode() { return localStorage.getItem("family_sync_code"); }
    function suffix() { return window.currentBabySuffix || ""; }

    /* ⚠️ 할머니와 시터 선생님이 같은 '도우미' 라서 배냇함 사진 목록이 시터 폰에도 내려갔다 (화면엔 없어도 폰 안에는 있었다).
          초대할 때 고른 이름이 할머니 · 할아버지 · 가족일 때만 받는다. 그 밖의 도우미 폰에서는 받지 않고, 받아 둔 것도 지운다.
          도우미 폰은 어느 쪽이든 목록을 올리지 않는다 (보기만 한다). 서버 규칙도 같이 막는다 (firestore.rules isSitter). */
    function helperPhone() { return localStorage.getItem("user_role") === "senior"; }
    function familyHelper() { return ["할머니", "할아버지", "가족"].indexOf(localStorage.getItem("tosil_helper_label") || "") > -1; }
    window.photoSyncAllowed = function () { return !helperPhone() || familyHelper(); };

    window.syncPhotosToFirebase = async function () {
        if (helperPhone()) return;
        var code = syncCode();
        if (!code || !window.db || typeof window.setDoc !== "function" || typeof window.doc !== "function") return;
        try {
                await window.setDoc(window.doc(window.db, "photos_" + code + suffix(), "status"), {
                days: loadIndex(),
                deleted: (window.Grave ? window.Grave.list("photo") : {})   // 지운 목록도 같이
            });
        } catch (e) { console.warn("[배냇함 사진] 동기화 실패", e); }
    };

    var photoUnsub = null, repushTimer = null;
    window.startPhotoRealtimeSync = function () {
        if (!window.photoSyncAllowed()) {
            if (photoUnsub) { try { photoUnsub(); } catch (e) {} photoUnsub = null; }
            window.__photoSyncOn = false;
            try { if (localStorage.getItem(IDX_KEY)) localStorage.removeItem(IDX_KEY); } catch (e) {}
            return;
        }
        window.__photoSyncOn = true;
        var code = syncCode();
        if (!code || !window.db || typeof window.onSnapshot !== "function" || typeof window.doc !== "function") return;
        if (photoUnsub) { try { photoUnsub(); } catch (e) {} }

        var ref = window.doc(window.db, "photos_" + code + suffix(), "status");
        var unsub = window.onSnapshot(ref, function (snap) {
            if (!snap.exists()) return;
            var data = snap.data() || {};
            var remote = data.days || {};
            if (window.Grave) window.Grave.merge("photo", data.deleted);   // 짝꿍이 지운 것 받아오기
            var local = loadIndex();
            var merged = {};
            var gone = (window.Grave && window.Grave.peek) ? window.Grave.peek("photo") : {};   // 묘비는 한 번만 읽는다

            Object.keys(local).concat(Object.keys(remote)).forEach(function (k) {
                if (merged[k]) return;
                var seen = {}, out = [];
                /* ⚠️ 이 폰 것을 먼저 놓아서, 짝꿍이 캡션을 고쳐도 이 폰의 옛 글이 늘 이겼다.
                      서버 것을 먼저 놓고, 이 폰에서 더 나중에 고친 것(ets)만 이 폰 것으로 바꾼다. */
                (remote[k] || []).concat(local[k] || []).forEach(function (p) {
                    if (!p || !p.id) return;
                    if (gone[p.id]) return;                                    // 지운 건 되살리지 않기
                    if (seen[p.id]) {
                        if ((Number(p.ets) || 0) > (Number(seen[p.id].ets) || 0)) {
                            out[out.indexOf(seen[p.id])] = p; seen[p.id] = p;
                        }
                        return;
                    }
                    seen[p.id] = p;
                    out.push(p);
                });
                out.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
                if (out.length) merged[k] = out;
            });

            /* ⚠️ 사진 목록 전체를 문서 하나에 통째로 올린다. 두 폰이 비슷한 때에 올리면
                  나중에 올린 폰의 옛 사본이 서버에 남아서, 방금 담은 사진이 짝꿍 폰에 끝내 안 갔다.
                  서버에 없는 게 이 폰에 있으면 한 번 더 올린다 (서버가 다 가지면 멈춘다). */
            if (window.syncNeedsPush && window.syncNeedsPush(remote, merged, data.deleted, "photo")) {
                clearTimeout(repushTimer);
                repushTimer = setTimeout(window.syncPhotosToFirebase, 1500);
            }

            if (JSON.stringify(merged) === JSON.stringify(local)) return;
            saveIndex(merged);
            repaint();
        });

        photoUnsub = (typeof window.addLiveListener === "function") ? window.addLiveListener(unsub) : unsub;
    };

    /* ---------- 담기 ---------- */

    var pendingKey = null, pendingMs = null;

    function fileInput() {
        var el = document.getElementById("mb-photo-input");
        if (el) return el;
        el = document.createElement("input");
        el.type = "file";
        el.id = "mb-photo-input";
        el.accept = "image/*";
        el.multiple = true;
        el.style.display = "none";
        el.addEventListener("change", function () {
            var files = Array.prototype.slice.call(this.files || []);
            this.value = "";
            if (files.length) handleFiles(pendingKey || todayKey(), pendingMs, files);
        });
        document.body.appendChild(el);
        return el;
    }

    // 그날의 사진
    window.addDayPhoto = function (key) {
        pendingKey = key || todayKey();
        pendingMs = null;
        if (window.getLoosePhotos(pendingKey).length >= dayCap()) {
            toast("이 날은 이미 " + dayCap() + "장이 담겨 있어요");
            return;
        }
        fileInput().click();
    };

    // 첫 순간의 사진 — 항목 하나에 한 장. 이미 있으면 그 사진을 연다.
    window.addMilestonePhoto = function (key, msId) {
        var have = window.getMilestonePhoto(msId);
        if (have) { openViewer([have.photo], 0, have.key); return; }
        pendingKey = key || todayKey();
        pendingMs = msId;
        fileInput().click();
    };

    function handleFiles(key, msId, files) {
        var picked;
        if (msId) {
            picked = files.slice(0, 1);           // 첫 순간은 한 장이면 된다
        } else {
            var cap = dayCap();
            var room = cap - window.getLoosePhotos(key).length;
            if (room <= 0) return;
            picked = files.slice(0, room);
            if (files.length > room) toast("이 날은 " + cap + "장까지만 담겨요");
        }

        var uidNow = window.auth && window.auth.currentUser && window.auth.currentUser.uid;
        if (!uidNow) { toast("사진은 로그인한 뒤에 담을 수 있어요"); return; }
        if (!window.storage || !window.uploadString || !window.getDownloadURL || !window.storageRef) {
            toast("스토리지를 불러오지 못했어요. 새로고침해 주세요");
            return;
        }

        toast("배냇함에 담는 중이에요…");
        /* ⚠️ 한 장이라도 실패하면(읽기 실패 · 업로드 실패) '다 끝났다' 가 안 와서
              잘 올라간 사진까지 가족 동기화가 안 됐고, '담겼어요' 도 안 떴다.
              성공이든 실패든 끝난 걸 센다. */
        var finished = 0, ok = 0;
        var finish = function (success) {
            finished++;
            if (success) ok++;
            if (finished < picked.length) return;
            if (ok) {
                var t = msId ? milestoneTitle(msId) : "";
                toast(t ? "'" + t + "'에 사진을 붙였어요"
                        : nameJ("의") + " 배냇함에 담겼어요");
                window.syncPhotosToFirebase();
            }
            repaint();
        };
        picked.forEach(function (file) {
            shrinkBoth(file, !!msId, function (dataUrl, thumbUrl) {
                if (!dataUrl) { toast("사진 한 장을 읽지 못했어요"); finish(false); return; }
                upload(key, msId, uidNow, dataUrl, thumbUrl, finish);
            });
        });
    }

    // 원본과 썸네일을 한 번에 만든다. 파일은 한 번만 읽는다.
    function shrinkBoth(file, forMilestone, cb) {
        var side = forMilestone ? MS_SIDE : MAX_SIDE;
        var q    = forMilestone ? MS_QUALITY : QUALITY;
        var draw = function (img, maxSide, quality) {
            var w = img.width, h = img.height;
            if (w > h) { if (w > maxSide) { h *= maxSide / w; w = maxSide; } }
            else       { if (h > maxSide) { w *= maxSide / h; h = maxSide; } }
            var c = document.createElement("canvas");
            c.width = Math.round(w); c.height = Math.round(h);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL("image/jpeg", quality);
        };

        var reader = new FileReader();
        reader.onload = function (e) {
            var img = new Image();
            img.onload = function () {
                try { cb(draw(img, side, q), draw(img, TH_SIDE, TH_QUALITY)); }
                catch (err) { console.warn("[배냇함 사진] 변환 실패", err); cb(null, null); }
            };
            img.onerror = function () { cb(null, null); };
            img.src = e.target.result;
        };
        reader.onerror = function () { cb(null, null); };
        reader.readAsDataURL(file);
    }

    // 예전 이름 (지금은 안 쓰이지만 남겨둔다)
    function shrink(file, forMilestone, cb) {
        var side = forMilestone ? MS_SIDE : MAX_SIDE;
        var q    = forMilestone ? MS_QUALITY : QUALITY;
        var reader = new FileReader();
        reader.onload = function (e) {
            var img = new Image();
            img.onload = function () {
                var w = img.width, h = img.height;
                if (w > h) { if (w > side) { h *= side / w; w = side; } }
                else       { if (h > side) { w *= side / h; h = side; } }
                var c = document.createElement("canvas");
                c.width = Math.round(w); c.height = Math.round(h);
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                try { cb(c.toDataURL("image/jpeg", q)); }
                catch (err) { console.warn("[배냇함 사진] 변환 실패", err); cb(null); }
            };
            img.onerror = function () { cb(null); };
            img.src = e.target.result;
        };
        reader.onerror = function () { cb(null); };
        reader.readAsDataURL(file);
    }

    async function upload(key, msId, uidNow, dataUrl, thumbUrl, done) {
        var id = uid8();
        var base = "memories/" + uidNow + "/" + key + "_" + id;
        var path = base + ".jpg";
        var thumbPath = base + "_t.jpg";
        try {
            var ref = window.storageRef(window.storage, path);
            await window.uploadString(ref, dataUrl, "data_url");
            var url = await window.getDownloadURL(ref);

            // 썸네일은 실패해도 사진은 살린다. 목록이 좀 무거워질 뿐이다.
            var thumb = null;
            if (thumbUrl) {
                try {
                    var tref = window.storageRef(window.storage, thumbPath);
                    await window.uploadString(tref, thumbUrl, "data_url");
                    thumb = await window.getDownloadURL(tref);
                } catch (e) { console.warn("[썸네일] 업로드 실패", e); }
            }

            putPhoto(key, {
                id: id, url: url, path: path,
                thumb: thumb, thumbPath: thumb ? thumbPath : null,
                ts: Date.now(), caption: "", msId: msId || null
            });
            if (window.cachePhotoData) window.cachePhotoData(id, dataUrl);   // 엽서용
            done(true);
        } catch (err) {
            console.error("[배냇함 사진] 업로드 실패", err);
            if (window.queueUpload) {
                await window.queueUpload({
                    id: id, kind: "photo", path: path, dataUrl: dataUrl,
                    thumbPath: thumbPath, thumbData: thumbUrl || null,
                    meta: { key: key, ts: Date.now(), msId: msId || null, caption: "" }
                });
            } else {
                toast("사진을 담지 못했어요. 연결을 확인해 주세요");
            }
            done(false);
        }
    }

    /* ---------- 목록용 주소 ----------
       썸네일이 있으면 그걸, 없으면(옛날 사진) 원본을 쓴다. -------- */

    window.photoThumb = function (p) {
        return (p && p.thumb) ? p.thumb : (p ? p.url : "");
    };

    /* ---------- 날짜 카드 안의 사진 줄 (그날의 사진만) ---------- */

    window.renderPhotoStrip = function (key) {
        var list = window.getLoosePhotos(key);
        if (!list.length) return "";

        if (list.length === 1) {
            return '<div onclick="window.openLoosePhoto(\'' + key + '\',0)" style="margin-bottom:16px; border-radius:16px; overflow:hidden; cursor:pointer; background:var(--bg-sub);">' +
                '<img src="' + esc(list[0].url) + '" loading="lazy" alt="" style="width:100%; display:block; object-fit:cover; max-height:340px;">' +
                (list[0].caption ? '<div class="user-text" style="font-family:\'Nanum Pen Script\',cursive; font-size:19px; line-height:1.5; color:var(--text-m); padding:12px 14px 14px; word-break:keep-all;">' + esc(list[0].caption) + '</div>' : '') +
            '</div>';
        }

        var cells = list.map(function (p, i) {
            return '<div onclick="window.openLoosePhoto(\'' + key + '\',' + i + ')" style="flex:1; aspect-ratio:1/1; border-radius:13px; overflow:hidden; cursor:pointer; background:var(--bg-sub);">' +
                '<img src="' + esc(window.photoThumb(p)) + '" loading="lazy" alt="" style="width:100%; height:100%; object-fit:cover; display:block;">' +
            '</div>';
        }).join("");

        // 네 장부터는 세 칸씩 줄을 바꾼다 (플러스). 한 줄에 다 넣으면 손톱만 해진다.
        return list.length > 3
            ? '<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:7px; margin-bottom:16px;">' + cells + '</div>'
            : '<div style="display:flex; gap:7px; margin-bottom:16px;">' + cells + '</div>';
    };

    window.renderPhotoAdd = function (key) {
        var n = window.getLoosePhotos(key).length;
        if (n >= dayCap()) return "";
        return '<div onclick="event.stopPropagation(); window.addDayPhoto(\'' + key + '\')" style="margin-top:14px; padding-top:13px; border-top:1px dashed var(--border); font-size:12px; font-weight:700; color:var(--text-sub); cursor:pointer;">' +
            (n ? "사진 한 장 더 담기" : "이 날의 사진 담기") + ' +</div>';
    };

    /* ---------- 첫 순간 옆의 작은 사진 ----------
       도감 항목마다 딱 한 장. 없으면 점선 자리가 남아
       "여기 아직 비었다"고 말해준다. -------- */

    window.renderMilestonePhoto = function (key, msId) {
        if (!msId) return "";
        var found = window.getMilestonePhoto(msId);
        var tap = 'onclick="event.stopPropagation(); window.addMilestonePhoto(\'' + key + '\',\'' + msId + '\')"';

        if (found) {
            return '<div ' + tap + ' style="width:62px; height:62px; border-radius:13px; overflow:hidden; flex-shrink:0; cursor:pointer; background:var(--bg-sub);">' +
                '<img src="' + esc(window.photoThumb(found.photo)) + '" loading="lazy" alt="" style="width:100%; height:100%; object-fit:cover; display:block;">' +
            '</div>';
        }

        return '<div ' + tap + ' style="width:62px; height:62px; border-radius:13px; flex-shrink:0; cursor:pointer; border:1px dashed var(--border); display:flex; align-items:center; justify-content:center;">' +
            '<span style="font-size:18px; font-weight:300; color:var(--text-sub); line-height:1;">+</span>' +
        '</div>';
    };

    /* ---------- 사진 보기 ---------- */

    var vList = [], vIdx = 0, vKey = null;

    function openViewer(list, idx, key) {
        if (!list || !list.length) return;
        vList = list;
        vIdx = Math.max(0, Math.min(idx || 0, list.length - 1));
        vKey = key;
        drawViewer();
        document.body.style.overflow = "hidden";
    }

    window.openLoosePhoto = function (key, idx) {
        openViewer(window.getLoosePhotos(key), idx, key);
    };

    // 예전 이름도 살려둔다
    window.openPhotoViewer = window.openLoosePhoto;

    /* 날짜와 사진 id 로 그 한 장을 연다 (홈 배냇함 카드).
       ⚠️ 홈 칸을 누르면 openLoosePhoto(날짜, 0) — 그날 첫 사진이 열렸다. 도감 사진(첫 순간)이면 그날 '그냥 사진' 이 없어서 아무것도 안 열렸다 */
    window.openDayPhoto = function (key, id) {
        var all = window.getDayPhotos(key), hit = null;
        for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === id) { hit = all[i]; break; }
        if (!hit) return window.openLoosePhoto(key, 0);
        if (hit.msId) return openViewer([hit], 0, key);
        var loose = window.getLoosePhotos(key);
        for (var j = 0; j < loose.length; j++) if (loose[j].id === id) return openViewer(loose, j, key);
    };

    window.closePhotoViewer = function () {
        var w = document.getElementById("mb-photo-viewer");
        if (w) w.remove();
        document.body.style.overflow = "";
        vList = []; vKey = null;
    };

    window.photoStep = function (delta) {
        var next = vIdx + delta;
        if (next < 0 || next >= vList.length) return;
        vIdx = next;
        drawViewer();
    };

    window.savePhotoCaption = function () {
        var el = document.getElementById("mb-caption-input");
        var p = vList[vIdx];
        if (!el || !p) return;
        setCaption(vKey, p.id, el.value.trim());
        p.caption = el.value.trim();
        window.syncPhotosToFirebase();
        drawViewer();
        repaint();
        toast("적어두었어요");
    };

    window.removePhoto = function () {
        var p = vList[vIdx];
        if (!p) return;

        var go = function () {
            if (window.deleteObject && window.storage && window.storageRef) {
                var del = function (path) {
                    try {
                        var pr = window.deleteObject(window.storageRef(window.storage, path));
                        if (pr && pr.catch) pr.catch(function () {});
                    } catch (e) {}
                };
                if (p.path) del(p.path);
                if (p.thumbPath) del(p.thumbPath);
            }
            if (window.dropCachedPhotoData) window.dropCachedPhotoData(p.id);
            if (window.Grave) window.Grave.add("photo", p.id);   // 묘비 세우기
            dropPhoto(vKey, p.id);
            window.syncPhotosToFirebase();
            vList = vList.filter(function (x) { return x.id !== p.id; });
            if (!vList.length) window.closePhotoViewer();
            else { vIdx = Math.min(vIdx, vList.length - 1); drawViewer(); }
            repaint();
        };

        if (typeof window.showConfirm === "function") {
            window.showConfirm("이 사진을 배냇함에서 빼낼까요?\n되돌릴 수 없어요.", go, "🧺", "빼내기", "#D32F2F");
        } else if (confirm("이 사진을 배냇함에서 빼낼까요?")) { go(); }
    };

    function drawViewer() {
        var p = vList[vIdx];
        if (!p) return;

        var w = document.getElementById("mb-photo-viewer");
        if (!w) {
            w = document.createElement("div");
            w.id = "mb-photo-viewer";
            document.body.appendChild(w);
        }
        w.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100000; background:#191512; overflow-y:auto; -webkit-overflow-scrolling:touch;");
        w.onclick = function (e) { if (e.target === w) window.closePhotoViewer(); };

        var msTitle = p.msId ? milestoneTitle(p.msId) : "";
        var dday = ddayOf(vKey);
        var pager = vList.length > 1
            ? '<div style="display:flex; justify-content:center; align-items:center; gap:18px; margin-top:16px;">' +
                '<div onclick="window.photoStep(-1)" style="font-size:20px; color:' + (vIdx > 0 ? "#FFF" : "#4A3F36") + '; cursor:pointer; padding:4px 12px;">‹</div>' +
                '<div style="font-size:12px; font-weight:700; color:#A3958A;">' + (vIdx + 1) + ' / ' + vList.length + '</div>' +
                '<div onclick="window.photoStep(1)" style="font-size:20px; color:' + (vIdx < vList.length - 1 ? "#FFF" : "#4A3F36") + '; cursor:pointer; padding:4px 12px;">›</div>' +
              '</div>'
            : '';

        w.innerHTML =
        '<div style="max-width:520px; margin:0 auto; padding:0 18px 50px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:flex-start; padding:20px 2px 16px;">' +
                '<div>' +
                    (msTitle ? '<div style="font-size:10px; font-weight:800; color:#B3ABF0; letter-spacing:2px; margin-bottom:7px;">처음 해낸 일</div>' : '') +
                    '<div style="font-family:\'Nanum Myeongjo\',serif; font-size:19px; font-weight:700; color:#FFF;">' + esc(msTitle || prettyKey(vKey)) + '</div>' +
                    '<div style="font-size:12px; font-weight:600; color:#A3958A; margin-top:5px;">' +
                        (msTitle ? esc(prettyKey(vKey)) + "  ·  " : "") + esc(babyName()) + (dday ? " · " + esc(dday) : "") +
                    '</div>' +
                '</div>' +
                '<div onclick="window.closePhotoViewer()" style="font-size:24px; font-weight:300; color:#A3958A; cursor:pointer; padding:0 6px; line-height:1;">×</div>' +
            '</div>' +

            '<img src="' + esc(p.url) + '" alt="" style="width:100%; border-radius:18px; display:block; background:#241E19;">' +
            pager +

            '<div style="margin-top:24px;">' +
                '<div style="font-size:10.5px; font-weight:800; color:#8A7C71; letter-spacing:2px; margin-bottom:10px;">이 날의 한 줄</div>' +
                '<textarea id="mb-caption-input" rows="3" placeholder="나중에 다시 읽을 한 줄을 남겨두세요" style="width:100%; box-sizing:border-box; padding:15px; border-radius:14px; border:1px solid #362C24; background:#231D18; color:#EDE7E1; font-family:\'Nanum Pen Script\',cursive; font-size:20px; line-height:1.6; outline:none; resize:none;">' + esc(p.caption || "") + '</textarea>' +
                '<div style="display:flex; gap:9px; margin-top:11px;">' +
                    '<div onclick="window.savePhotoCaption()" style="flex:1; text-align:center; padding:14px; background:#7F77DD; color:#FFF; border-radius:13px; font-size:14px; font-weight:800; cursor:pointer;">적어두기</div>' +
                    (typeof window.downloadPhotoCard === "function"
                        ? '<div onclick="window.downloadPhotoCard(\'' + vKey + '\',\'' + p.id + '\')" style="padding:14px 20px; background:#332B24; color:#EDE7E1; border-radius:13px; font-size:14px; font-weight:700; cursor:pointer; white-space:nowrap;">엽서로 저장</div>'
                        : '') +
                '</div>' +
                '<div onclick="window.removePhoto()" style="text-align:center; margin-top:16px; font-size:12.5px; font-weight:700; color:#8A7C71; cursor:pointer;">배냇함에서 빼내기</div>' +
            '</div>' +
        '</div>';
    }

    /* ---------- 손글씨 폰트 ---------- */

    (function ensureFont() {
        if (document.getElementById("mb-pen-font")) return;
        var link = document.createElement("link");
        link.id = "mb-pen-font";
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap";
        document.head.appendChild(link);
    })();

    /* ---------- 시작 ---------- */

    function boot() {
        fileInput();
        window.startPhotoRealtimeSync();
        setTimeout(window.flushUploads, 3000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.photoDebug = function () {
        console.log("사진 담긴 날:", window.photoDays().length + "일");
        console.log("총 장수:", window.photoCount());
        console.log("첫 순간에 붙은 사진:", window.milestonePhotoCount() + "개");
        console.log("동기화 코드:", syncCode() || "없음 (이 기기에만 저장됨)");
        return loadIndex();
    };
})();
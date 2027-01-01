/* ============================================================
   배냇함 — 감성 엔진
   1) 오늘의 편지   : 아기 시점 손편지 (밤 8시부터)
   2) 오늘 당신     : 부모가 움직인 횟수
   3) 지나간 순간   : 마지막인 줄 몰랐던 마지막

   기존 코드는 한 줄도 고치지 않습니다.
   index.html 에서 script.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var LEDGER_KEY = 'tosil_life_ledger';
    var DAY = 86400000;
    var DAWN_END = 5;      // 0시~5시를 '새벽'으로 본다
    var GAP_DAYS = 7;      // 며칠 안 나타나면 '지나간 순간'이 된다
    var GAP_MAX = 120;     // 너무 오래된 건 그만 보여준다
    var MIN_DAYS = 10;     // 기록이 이만큼 쌓여야 판단한다
    var LETTER_HOUR = 20;  // 밤 8시부터 편지가 뜬다

    /* ---------- 작은 도구들 ---------- */

    function dayKey(ts) {
        var d = new Date(ts);
        return d.getFullYear() + '-' +
               String(d.getMonth() + 1).padStart(2, '0') + '-' +
               String(d.getDate()).padStart(2, '0');
    }

    function todayKey() { return dayKey(Date.now()); }

    /* ---------- 잠의 하루는 자정에 안 끝난다 ----------
       19:30 에 자서 07:00 에 깬 잠을 자정에서 자르면
       '4시간 30분 + 7시간' 두 조각이 된다.
       11시간을 잔 아기가 화면에는 4시간 반 잔 걸로 보인다.

       그래서 잠만 새벽 4시를 하루의 시작으로 본다.
         · 기상 시각은 아기마다, 개월마다 달라서 기준이 될 수 없다
         · 새벽 2~3시 밤중 수유까지 전날 밤으로 묶인다
         · 4시는 밤잠 한가운데가 아니라 끝자락이라 잠을 안 자른다

       ⚠️ dayKey 는 그대로 둔다. 수유·기저귀·통계가 다 그걸 쓴다.
          여기서 바꾸는 건 '잠' 뿐이다. -------- */

    var SLEEP_DAY_START_H = 4;          // 잠의 하루 시작 (0~23). 5시로 바꾸려면 여기만.
    var SD_OFFSET = SLEEP_DAY_START_H * 60 * 60000;

    // 그 시각이 속한 '잠의 하루' 가 시작된 순간
    function sleepDayStart(ts) {
        var d = new Date(ts - SD_OFFSET);
        d.setHours(SLEEP_DAY_START_H, 0, 0, 0);
        return d.getTime();
    }
    function sleepDayKey(ts) { return dayKey(sleepDayStart(ts) + 60000); }

    function fmtWhen(ts) {
        var d = new Date(ts);
        var h = d.getHours();
        var period = h < 5 ? '새벽' : (h < 12 ? '아침' : (h < 18 ? '낮' : '밤'));
        var hh = h % 12; if (hh === 0) hh = 12;
        return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' +
               period + ' ' + hh + '시 ' + d.getMinutes() + '분';
    }

    function daysAgo(ts) { return Math.floor((Date.now() - ts) / DAY); }

    // 날짜를 씨앗으로 쓰는 고정 랜덤. 화면이 새로고침돼도 문구가 안 바뀐다.
    function pickStable(arr, salt) {
        var k = todayKey() + (salt || '');
        var sum = 0;
        for (var i = 0; i < k.length; i++) sum += k.charCodeAt(i);
        return arr[sum % arr.length];
    }

    // 서준 + 의 → 서준이의 (data.js 의 babyCall 과 같은 규칙 · 성까지 쓴 이름은 '이' 없이)
    function nameJ(j) {
        try { if (typeof window.babyCall === "function") return window.babyCall(j); } catch (e) {}
        return babyName() + j;
    }
    function babyName() {
        return localStorage.getItem('tosil_babyName') || '우리 아기';
    }

    function myTitle() {
        return (localStorage.getItem('user_role') || 'mom') === 'dad' ? '아빠' : '엄마';
    }

    /* ⚠️ 이름 뒤에 '가' 를 그냥 붙여서 "서준가 밤중수유를…", 편지 끝 서명 "— 서준가" 가 나왔다.
          받침이 있으면 '이' 를 붙인다.  서준 → 서준이가 · 지우 → 지우가 */
    function callName(j) {
        try { if (typeof window.babyCall === 'function') return window.babyCall(j || ''); } catch (e) {}
        var n = babyName(), c = n.charCodeAt(n.length - 1);
        var jong = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
        return n + (jong && n !== '우리 아기' ? '이' : '') + (j || '');
    }
    var SOFT = { '이가': '가', '가': '가', '은': '는', '는': '는', '을': '를', '를': '를',
                 '과': '와', '와': '와', '이라': '라', '라': '라', '아': '야', '야': '야', '의': '의' };

    function fill(text) {
        var me = myTitle();
        var partner = me === '아빠' ? '엄마' : '아빠';
        return String(text).replace(/{me}/g, me)
                           .replace(/{partner}/g, partner)
                           .replace(/{name}(이가|이라|가|은|는|을|를|과|와|라|아|야|의)?/g, function (m, j) {
                               return j ? callName(SOFT[j] || j) : babyName();
                           });
    }

    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    /* ---------- 평생 장부 ----------
       기록(tosil_tracker_records)은 100개까지만 남는다.
       그래서 날짜별 횟수와 '마지막 순간'만 따로 영구 보관한다. */

    // 기록 하나를 구분하는 이름표. id가 없는 옛 기록도 안전하게 처리한다.
    function recId(r) {
        if (r && r.id) return String(r.id);
        return (r && r.type ? r.type : '?') + '_' + (r && r.timestamp ? r.timestamp : '0');
    }

    function sleepRange(r) {
        var start = Number(r.timestamp);
        var end = r.endTs ? Number(r.endTs) : start + ((Number(r.amount) || 0) * 60000);
        return { start: start, end: end };
    }

    // 수면 하나를 날짜 경계로 잘라 각 날의 [시작분, 끝분] 목록에 넣는다.
    // 최근 3일은 매번 다시 만들고(수정·삭제 자가 치유), 그보다 오래된 날은 한 번 쌓고 유지한다.
    function collectSleepSegs(ledger, records) {
        var changed = false;
        var base = new Date(sleepDayStart(Date.now()));
        var recentStart = base.getTime() - 2 * DAY;
        var rebuilt = {};

        records.forEach(function (r) {
            if (!r || r.type !== "sleep") return;
            var sr = sleepRange(r);
            if (!(sr.end > sr.start)) return;
            /* \u26a0\ufe0f 자르지 않는다. 잠 하나는 잠 하나다.
                  경계를 자정에서 새벽 4시로 옮겨도, 그 선을 넘는 잠은 또 잘린다.
                  (02:20~07:00 을 4시에서 자르면 1시간 40분 + 3시간이 된다)
                  그래서 '시작한 날' 에 통째로 넣는다.
                  19:30 에 자서 07:00 에 깬 잠은 그날 밤 11시간 30분 한 덩어리다.

                  그러면 조각의 끝(분)이 1440 을 넘을 수 있다.
                  띠를 그릴 때 100% 에서 잘라주면 되고, 숫자는 그대로 정확하다. */
            var dStart = sleepDayStart(sr.start);
            var key = sleepDayKey(dStart + 60000);
            var seg = [Math.round((sr.start - dStart) / 60000),
                       Math.round((sr.end - dStart) / 60000)];

            // 20시간을 넘는 건 '끝났다' 를 안 누른 기록이다. 그건 세지 않는다.
            if (seg[1] - seg[0] > 20 * 60) return;

            if (dStart >= recentStart) {
                if (!rebuilt[key]) rebuilt[key] = [];
                rebuilt[key].push(seg);
            } else if (ledger.days[key]) {
                if (!ledger.days[key].segs) ledger.days[key].segs = [];
                var dup = ledger.days[key].segs.some(function (g) { return g[0] === seg[0] && g[1] === seg[1]; });
                if (!dup) { ledger.days[key].segs.push(seg); changed = true; }
            }
        });

        Object.keys(rebuilt).forEach(function (k) {
            if (!ledger.days[k]) ledger.days[k] = { care: 0, dawn: 0, feed: 0, diaper: 0, sleep: 0 };
            rebuilt[k].sort(function (x, y) { return x[0] - y[0]; });
            if (JSON.stringify(ledger.days[k].segs || []) !== JSON.stringify(rebuilt[k])) {
                ledger.days[k].segs = rebuilt[k];
                changed = true;
            }
        });

        return changed;
    }

    function loadLedger() {
        try {
            var raw = localStorage.getItem(LEDGER_KEY);
            if (raw) {
                var l = JSON.parse(raw);
                if (l && l.days && l.last) return l;
            }
        } catch (e) {}
        return { v: 2, days: {}, last: {}, seen: {} };
    }

    function saveLedger(l) {
        try { localStorage.setItem(LEDGER_KEY, JSON.stringify(l)); } catch (e) {}
    }

    function syncLedger() {
        var ledger = loadLedger();
        var records = [];
        try { records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || []; } catch (e) {}

        var tk = todayKey();
        var changed = false;

        // 예전 버전(lastSeenTs 방식)에서 넘어올 때 한 번만 정리
        if (!ledger.seen) {
            ledger.seen = {};
            if (ledger.lastSeenTs) {
                records.forEach(function (r) {
                    var ts = Number(r && r.timestamp);
                    if (ts && ts <= ledger.lastSeenTs) ledger.seen[recId(r)] = 1;
                });
            }
            changed = true;
        }

        // 지난 날들: 처음 보는 기록만 더한다.
        // 시각이 아니라 기록 하나하나를 기준으로 보기 때문에,
        // 과거 시각으로 뒤늦게 입력한 기록도 빠짐없이 들어간다.
        records.forEach(function (r) {
            var ts = Number(r && r.timestamp);
            if (!ts) return;
            var key = dayKey(ts);
            if (key === tk) return;

            var rid = recId(r);
            if (ledger.seen[rid]) return;
            ledger.seen[rid] = 1;
            changed = true;

            if (!ledger.days[key]) ledger.days[key] = { care: 0, dawn: 0, feed: 0, diaper: 0, sleep: 0 };
            var d = ledger.days[key];
            d.care++;
            if (new Date(ts).getHours() < DAWN_END) d.dawn++;
            if (r.type === 'feed') d.feed++;
            else if (r.type === 'diaper') d.diaper++;
            else if (r.type === 'sleep') d.sleep++;
        });

        // 오늘치는 매번 통째로 다시 센다.
        // 기록을 고치거나 지워도 숫자가 스스로 맞아진다.
        var fresh = { care: 0, dawn: 0, feed: 0, diaper: 0, sleep: 0 };
        records.forEach(function (r) {
            var ts = Number(r && r.timestamp);
            if (!ts || dayKey(ts) !== tk) return;
            fresh.care++;
            if (new Date(ts).getHours() < DAWN_END) fresh.dawn++;
            if (r.type === 'feed') fresh.feed++;
            else if (r.type === 'diaper') fresh.diaper++;
            else if (r.type === 'sleep') fresh.sleep++;
        });
        var before = ledger.days[tk];
        if (!before || before.care !== fresh.care || before.dawn !== fresh.dawn) changed = true;
        ledger.days[tk] = fresh;

        // 마지막 순간들 — 오래된 것부터 훑어서, 밀려난 값은 prev에 남긴다.
        // prev가 있어야 "몇 일 만에 다시 나타났는지"를 알 수 있다.
        if (!ledger.prev) ledger.prev = {};
        var dawnRecs = records.filter(function (r) {
            var ts = Number(r && r.timestamp);
            return ts && new Date(ts).getHours() < DAWN_END;
        }).sort(function (a, b) { return a.timestamp - b.timestamp; });

        dawnRecs.forEach(function (r) {
            var ts = Number(r.timestamp);
            if (r.type === "feed") {
                // ⚠️ 이유식은 밤중수유가 아니다. 모유는 분(分)이라 'ml' 를 붙이면 안 된다
                var fk = feedKind(r);
                if (fk === "food") return;
                var nf = { ts: ts, amount: Number(r.amount) || 0, unit: fk === "breast" ? "분" : "ml" };
                if (!ledger.last.nightFeed) {
                    ledger.last.nightFeed = nf; changed = true;
                } else if (ts > ledger.last.nightFeed.ts) {
                    ledger.prev.nightFeed = { ts: ledger.last.nightFeed.ts };
                    ledger.last.nightFeed = nf; changed = true;
                }
            } else if (r.type === "diaper") {
                if (!ledger.last.dawnDiaper) {
                    ledger.last.dawnDiaper = { ts: ts }; changed = true;
                } else if (ts > ledger.last.dawnDiaper.ts) {
                    ledger.prev.dawnDiaper = { ts: ledger.last.dawnDiaper.ts };
                    ledger.last.dawnDiaper = { ts: ts }; changed = true;
                }
            }
        });

        // 잠든 구간을 날짜별로 쌓는다 (나중에 잠 지도가 이걸 읽는다)
        if (collectSleepSegs(ledger, records)) changed = true;

        if (!changed) return ledger;

        // 하루 8번 넘게 먹던 마지막 날
        var manyDate = null;
        Object.keys(ledger.days).forEach(function (k) {
            if (ledger.days[k].feed >= 8 && (!manyDate || k > manyDate)) manyDate = k;
        });
        if (manyDate) ledger.last.manyFeeds = { date: manyDate, count: ledger.days[manyDate].feed };

        // 400일 넘은 날짜, 800개 넘은 기록표는 정리
        var keys = Object.keys(ledger.days).sort();
        /* ⚠️ 400일 넘은 날은 그냥 지웠다. 그러면 '모두 N번 안아줬어요' 가
              돌이 지나면서 오히려 줄어들고, 첫 해의 기록이 영영 사라진다.
              날짜별 칸(잠 조각 포함)은 400일만 두고, 횟수는 달별로 접어서 평생 남긴다. */
        if (keys.length > 400) {
            if (!ledger.months) ledger.months = {};
            keys.slice(0, keys.length - 400).forEach(function (k) {
                var d = ledger.days[k] || {}, ym = k.slice(0, 7);
                var m = ledger.months[ym] || (ledger.months[ym] = { care: 0, dawn: 0, feed: 0, diaper: 0, sleep: 0 });
                m.care += d.care || 0; m.dawn += d.dawn || 0; m.feed += d.feed || 0;
                m.diaper += d.diaper || 0; m.sleep += d.sleep || 0;
                delete ledger.days[k];
            });
        }
        var ids = Object.keys(ledger.seen);
        if (ids.length > 800) {
            ids.slice(0, ids.length - 800).forEach(function (k) { delete ledger.seen[k]; });
        }

        delete ledger.lastSeenTs;
        saveLedger(ledger);
        return ledger;
    }

    /* ---------- 1. 오늘의 편지 ---------- */

    /* ---------- 1. 오늘의 편지 (P.S. 추신 엔진 추가) ---------- */
    /* ---------- 이모지 제거 ----------
       이모지 그림은 OS 제조사 아트워크다. 화면은 괜찮지만
       이미지로 저장하거나 책으로 인쇄하면 그 그림이 제품에 실려 나간다.
       문장 풀은 그대로 두고, 편지를 지을 때만 걸러낸다. -------- */

    var EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}\u{200D}\u{20E3}\u{2122}\u{00A9}\u{00AE}]/gu;

    function stripEmoji(t) {
        return String(t || "")
            .replace(EMOJI_RE, "")
            .replace(/[ \t]{2,}/g, " ")
            .replace(/ +([,.!?~])/g, "$1")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    }

    /* ---------- 부모의 답장 ---------- */

    var REPLIES_KEY = "tosil_replies";
    var editingKey = null;

    // 엄마와 아빠가 각자 한 통씩 남긴다.
    // 옛 구조({date:{text,by}})는 읽을 때 자동으로 새 구조로 바꾼다.
    function loadReplies() {
        var raw = {};
        try { raw = JSON.parse(localStorage.getItem(REPLIES_KEY)) || {}; } catch (e) { return {}; }
        var out = {}, changed = false;
        Object.keys(raw).forEach(function (k) {
            var v = raw[k];
            if (v && typeof v.text === "string") {
                var slot = (v.by === "아빠") ? "dad" : "mom";
                out[k] = {};
                out[k][slot] = { text: v.text, at: v.at || Date.now() };
                changed = true;
            } else {
                out[k] = v || {};
            }
        });
        if (changed) { try { localStorage.setItem(REPLIES_KEY, JSON.stringify(out)); } catch (e) {} }
        return out;
    }

    function myRoleSlot() { return myTitle() === "아빠" ? "dad" : "mom"; }
    function slotTitle(slot) { return slot === "dad" ? "아빠" : "엄마"; }
    function saveReplies(o) {
        try { localStorage.setItem(REPLIES_KEY, JSON.stringify(o)); } catch (e) {}
    }

    /* ---------- 가족 보관함 (편지 · 답장) ----------
       ⚠️ 편지와 답장이 이 기기에만 있었다.
          · 폰을 바꾸면 편지함이 통째로 사라졌다 (기록은 100건만 남아 다시 지을 수도 없다)
          · '엄마의 답장 / 아빠의 답장' 칸을 만들어 두고, 짝꿍이 쓴 답장은
            짝꿍 폰에만 있어서 내 편지함엔 한 번도 안 보였다
       letters_{가족코드}{아기번호} 안에 해마다 문서 하나씩 둔다.
          letters_2026   그해 편지 (한 해 400KB 안쪽 — 문서 한도 1MB)
          replies_2026   그해 답장 (엄마·아빠 칸이 따로라 서로 안 덮는다)
       ⚠️ 처음엔 settings_ 에 뒀다. 그런데 settings_ 는 돌봄 도우미(시터)도 읽는 자리라
          엄마·아빠의 답장이 시터 폰에 내려갔다. 보안 규칙의 사생활 목록(isPrivateBucket)에
          letters 를 넣고 여기로 옮긴다. 시터 폰은 아예 서버에 묻지 않는다.
       서버가 안 되면 조용히 예전처럼 이 기기에서만 돈다. -------- */

    function cloudRef(kind, year) {
        var code = localStorage.getItem("family_sync_code");
        if (!code || !window.db || typeof window.doc !== "function") return null;
        if (!(window.auth && window.auth.currentUser)) return null;
        if (localStorage.getItem("tosil_role_locked") === "viewer") return null;   // 시터 폰
        return window.doc(window.db, "letters_" + code + (window.currentBabySuffix || ""), kind + "_" + year);
    }

    function cloudReady() {
        return typeof window.setDoc === "function" && typeof window.getDoc === "function" &&
               !!cloudRef("letters", new Date().getFullYear());
    }

    // patch = { "2026-09-19": {...}, ... } → 해마다 한 번씩 merge 로 올린다
    function cloudPush(kind, patch) {
        if (!patch || !cloudReady()) return false;
        var byYear = {};
        Object.keys(patch).forEach(function (k) {
            var y = String(k).slice(0, 4);
            if (!/^\d{4}$/.test(y) || !patch[k]) return;
            (byYear[y] = byYear[y] || {})[k] = patch[k];
        });
        Object.keys(byYear).forEach(function (y) {
            var ref = cloudRef(kind, y);
            if (!ref) return;
            window.setDoc(ref, byYear[y], { merge: true }).catch(function (e) {
                console.warn("[편지 보관] 올리기 실패", kind, y, e);
            });
        });
        return true;
    }

    async function cloudPull(kind) {
        if (!cloudReady()) return null;
        var y1 = new Date().getFullYear();
        var birth = String(localStorage.getItem("tosil_startDate") || "");
        var y0 = /^\d{4}/.test(birth) ? Number(birth.slice(0, 4)) : y1;
        if (!(y0 <= y1) || y0 < y1 - 25) y0 = y1;
        var out = {};
        for (var y = y0; y <= y1; y++) {
            var ref = cloudRef(kind, y);
            if (!ref) return null;
            try {
                var snap = await window.getDoc(ref);
                if (snap && snap.exists()) {
                    var d = snap.data() || {};
                    Object.keys(d).forEach(function (k) { out[k] = d[k]; });
                }
            } catch (e) { console.warn("[편지 보관] 받기 실패", kind, y, e); return null; }
        }
        return out;
    }

    // 서버에만 있는 편지를 채운다. 이 기기에서 지은 편지는 덮지 않는다.
    function mergeLetters(server) {
        if (!server) return false;
        var box = loadLetters(), changed = false;
        Object.keys(server).forEach(function (k) {
            var v = server[k];
            if (!v || typeof v.text !== "string" || box[k]) return;
            box[k] = v; changed = true;
        });
        if (changed) saveLetters(box);
        return changed;
    }

    // 답장은 칸(엄마·아빠)마다 더 나중에 쓴 쪽이 이긴다. 빈 글 = 지운 답장.
    function mergeReplies(server) {
        if (!server) return false;
        var box = loadReplies(), changed = false;
        Object.keys(server).forEach(function (k) {
            var sv = server[k] || {};
            ["mom", "dad"].forEach(function (slot) {
                var r = sv[slot];
                if (!r || typeof r.text !== "string") return;
                var mine = box[k] && box[k][slot];
                if (!mine || (Number(r.at) || 0) > (Number(mine.at) || 0)) {
                    if (!box[k]) box[k] = {};
                    box[k][slot] = { text: r.text, at: Number(r.at) || 0 };
                    changed = true;
                }
            });
        });
        if (changed) saveReplies(box);
        return changed;
    }

    var syncing = false;
    async function cloudSync(force) {
        if (syncing || !cloudReady()) return;
        var last = Number(localStorage.getItem("tosil_letters_pulled_at") || 0);
        if (!force && Date.now() - last < 12 * 3600000) return;
        syncing = true;
        try {
            var ls = await cloudPull("letters");
            var rs = await cloudPull("replies");
            if (ls === null || rs === null) {
                // 못 받았으면 한 시간 뒤에 다시 (앱을 열 때마다 서버를 두드리지 않는다)
                localStorage.setItem("tosil_letters_pulled_at", String(Date.now() - 11 * 3600000));
                return;
            }
            var changed = mergeLetters(ls);
            if (mergeReplies(rs)) changed = true;

            /* 처음 한 번 — 이 폰에만 있던 편지와 '내' 답장을 올린다.
               짝꿍 칸은 올리지 않는다. 오래된 사본으로 짝꿍 글을 덮을 수 있어서다. */
            if (!localStorage.getItem("tosil_letters_cloud_v1")) {
                var mine = loadLetters(), up = {};
                Object.keys(mine).forEach(function (k) { if (!ls[k]) up[k] = mine[k]; });
                if (Object.keys(up).length) cloudPush("letters", up);

                var slot = myRoleSlot(), rp = loadReplies(), upR = {};
                Object.keys(rp).forEach(function (k) {
                    if (rp[k] && rp[k][slot]) { upR[k] = {}; upR[k][slot] = rp[k][slot]; }
                });
                if (Object.keys(upR).length) cloudPush("replies", upR);
                localStorage.setItem("tosil_letters_cloud_v1", "1");
            }
            localStorage.setItem("tosil_letters_pulled_at", String(Date.now()));
            if (changed && document.getElementById("letterbox-modal") && editingKey === null) {
                window.openLetterBox(true);
            }
        } finally {
            syncing = false;
        }
    }
    window.syncLetterBox = function () { return cloudSync(true); };

    /* ---------- 편지함: 저장소와 생성기 ---------- */

    var LETTERS_KEY = "tosil_letters";

    function loadLetters() {
        try { return JSON.parse(localStorage.getItem(LETTERS_KEY)) || {}; } catch (e) { return {}; }
    }
    function saveLetters(o) {
        try { localStorage.setItem(LETTERS_KEY, JSON.stringify(o)); }
        catch (e) { console.warn("[편지함] 이 기기에 저장 못 함 (용량) — 가족 보관함 사본은 남습니다", e); }
    }

    /* 같은 날은 몇 번을 열어도 같은 문장 (날짜가 씨앗).
       ⚠️ 예전엔 날마다 제비뽑기라, 문장이 몇 개 안 되는 칸은 며칠 만에 같은 문장이 또 나왔다.
          이제 칸마다 한 바퀴를 다 돌아야 같은 문장이 다시 나온다 (여는 말 32개면 32일).
          칸마다 길이가 달라서 문장끼리의 조합은 바퀴마다 달라진다. */
    function seedPick(arr, key) {
        if (!arr || !arr.length) return "";
        var n = arr.length;
        var hash = function (s) { var x = 0; for (var q = 0; q < s.length; q++) x = (x * 31 + s.charCodeAt(q)) % 1000003; return x; };
        var m = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(String(key || ""));
        if (!m) return arr[hash(String(key || "")) % n];
        var day = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
        var round = Math.floor(day / n), pos = day % n;
        var order = [];
        for (var i = 0; i < n; i++) order.push(i);
        var s = (hash(m[4]) % 2147483646) + 1;          // 칸마다 순서는 고정 — 바퀴 경계에서 같은 문장이 붙어 나오지 않게
        for (var j = n - 1; j > 0; j--) {
            s = (s * 48271) % 2147483647;
            var k = s % (j + 1), t = order[j]; order[j] = order[k]; order[k] = t;
        }
        return arr[order[pos]];
    }

    /* ---------- 하루 숫자 ----------
       ⚠️ 이유식(g)이 '수유(ml)' 에 더해졌다. 편지함에 '수유 1,240ml' 가 찍혔고,
          이유식을 먹는 날은 거의 매일 '많이 먹은 날' 편지가 갔다.
          분유 · 유축(ml), 모유(분 · 번), 이유식(g)을 따로 센다. */
    function feedKind(r) {
        var sub = String((r && r.subType) || "");
        if (sub.indexOf("모유") > -1) return "breast";
        if (sub.indexOf("이유식") > -1 || sub.indexOf("유아식") > -1) return "food";
        return "milk";                                   // 분유 · 유축 (ml)
    }

    // 기록은 한 번만 읽는다 (지난 편지를 몰아 쓸 때 하루에 여덟 번씩 읽었다)
    var recCache = null, recCacheAt = 0;
    function allRecords() {
        if (recCache && Date.now() - recCacheAt < 1500) return recCache;
        try { recCache = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) { recCache = []; }
        recCacheAt = Date.now();
        return recCache;
    }
    function keyStart(key) {
        var p = String(key).split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getTime();
    }
    function rdata() {
        var rd = null;
        try { if (typeof receiptData !== "undefined" && receiptData) rd = receiptData; } catch (e) {}
        return rd || window.receiptData || null;
    }

    function dayStats(s0) {
        var records = allRecords();
        var e0 = s0 + DAY, H = 3600000, nightEnd = s0 + DAWN_END * H;
        var st = { milk: 0, milkCount: 0, breastMins: 0, breastCount: 0, food: 0, foodCount: 0,
                   sleepMins: 0, restMins: 0, poop: 0, diaper: 0, care: 0, dawn: 0,
                   wakes: 0, eveWakes: 0, nightFeeds: 0, longestNight: 0, longestNap: 0, naps: 0 };
        var segs = [], nightRecs = [];
        var eveStart = s0 - 3 * H;                       // 어젯밤 9시
        records.forEach(function (r) {
            var ts = Number(r && r.timestamp);
            if (!ts) return;

            /* ⚠️ 잠을 '시작한 날' 에 셌다. 편지는 재운 직후(육퇴)에 쓰이는데
                  그때 오늘 밤잠은 아직 안 끝났고, 어젯밤 11시간은 어제 몫이었다.
                  잠은 '깬 날' 에 센다. 오늘 편지 = 어젯밤 잠 + 오늘 낮잠. 겹치지도 빠지지도 않는다. */
            if (r.type === "sleep") {
                var end = r.endTs ? Number(r.endTs) : (Number(r.amount) ? ts + Number(r.amount) * 60000 : 0);
                var len = end ? Math.round((end - ts) / 60000) : 0;
                // 20시간 넘는 건 '끝났다' 를 안 누른 기록이다
                if (end && len > 0 && len <= 20 * 60) {
                    /* 화면에 찍는 숫자(sleepMins)는 그날 0시~24시 안에 든 잠 — 홈 '오늘 하루' · 영수증과 같은 셈.
                       '잘 잤다 / 못 잤다' 문장(restMins)은 어젯밤 잠 + 오늘 낮잠.
                       ⚠️ '깬 날' 로 셌더니 밤 11시에 한 번 깬 날은 저녁 8시 반~11시 잠이 어제 몫으로 넘어가
                          푹 잔 밤이 '못 잔 날' 이 됐다. 잠의 한가운데가 어제 저녁 6시 ~ 오늘 저녁 6시면 오늘 몫이다. */
                    var inA = Math.max(ts, s0), inB = Math.min(end, e0);
                    if (inB > inA) st.sleepMins += Math.floor((inB - inA) / 60000);
                    var segMid = (ts + end) / 2;
                    if (segMid >= s0 - 6 * H && segMid < s0 + 18 * H) st.restMins += len;
                    segs.push([ts, end]);
                }
            }
            // 어젯밤 9시 ~ 오늘 새벽 5시에 남긴 기록 (잠 말고) — 깬 횟수를 셀 재료
            else if (ts >= eveStart && ts < nightEnd) {
                nightRecs.push({ t: ts, feed: r.type === "feed" && feedKind(r) !== "food", by: r.byWord || "" });
            }

            if (ts < s0 || ts >= e0) return;
            st.care++;
            if (ts < nightEnd) st.dawn++;

            if (r.type === "feed") {
                var k = feedKind(r), amt = Number(r.amount) || 0;
                if (k === "breast") { st.breastMins += amt; st.breastCount++; }
                else if (k === "food") { st.food += amt; st.foodCount++; }
                else { st.milk += amt; st.milkCount++; }
            } else if (r.type === "diaper") {
                st.diaper++;
                if (r.subType && String(r.subType).indexOf("대변") > -1) st.poop++;
            }
        });

        /* 밤잠 · 낮잠 · 새벽에 깬 횟수.
           ⚠️ 새벽 기록(수유 · 기저귀 · 다시 재움)이 셋이면 '새벽 3번' 이 됐다. 한 번 깨서 한 일들이다.
              45분 안에 붙어 있는 건 한 번 깬 것으로 묶는다. 기록 없이 깼다 다시 재운 것도 센다.
           ⚠️ 자정 넘어 재운 날, 재우기 전에 먹인 맘마가 '새벽에 깸' 으로 셌다.
              그날 밤 한 번 잠든 뒤의 기록만 센다. 잠을 안 적는 집은 새벽 1시부터 센다.
           ⚠️ 밤 11시에 깨서 먹은 날에도 '한 번도 안 깨고 잤다' 가 나갈 수 있었다.
              새벽(0~5시)에 깬 것(wakes)과 따로 어젯밤 9시~자정에 깬 것(eveWakes)도 센다.
           ⚠️ 밤잠을 기록 하나(9시~6시 반)로 적고 새벽 2시 수유를 따로 적으면 '한 번에 9시간 반' 이 됐다.
              잠 기록 안에 깬 기록이 있으면 거기서 끊어 잰다. */
        segs.sort(function (a, b) { return a[0] - b[0]; });
        var nightSegs = segs.filter(function (g) { return g[1] > s0 - 4 * H && g[0] < nightEnd; });
        var events = [];
        nightRecs.forEach(function (x) {
            var asleepBefore = nightSegs.some(function (g) { return g[0] < x.t; });
            if (nightSegs.length ? asleepBefore : x.t >= s0 + H) events.push(x);
        });
        segs.forEach(function (g, i) {
            var len = Math.round((g[1] - g[0]) / 60000);
            if (g[0] >= s0 + 7 * H && g[0] < s0 + 19 * H && len >= 20) { st.naps++; st.longestNap = Math.max(st.longestNap, len); }
            var next = segs[i + 1];
            if (g[1] >= eveStart && g[1] < nightEnd && next && next[0] > g[1] && next[0] - g[1] < 3 * H) events.push({ t: g[1], feed: false });
        });
        events.sort(function (a, b) { return a.t - b.t; });
        var last = -Infinity, meW = myTitle(), ptW = meW === '아빠' ? '엄마' : '아빠';
        st.dawnByMe = 0; st.dawnByPartner = 0;
        events.forEach(function (x) {
            if (x.t - last > 45 * 60000) { if (x.t >= s0) st.wakes++; else st.eveWakes++; }
            if (x.feed && x.t >= s0) st.nightFeeds++;
            // 새벽을 누가 챙겼나 — 기록에 붙은 이름 (nightcard.js). 이름 없는 옛 기록은 세지 않는다
            if (x.t >= s0 && x.by === meW) st.dawnByMe++;
            else if (x.t >= s0 && x.by === ptW) st.dawnByPartner++;
            last = x.t;
        });
        segs.forEach(function (g) {
            var mid = (g[0] + g[1]) / 2;
            if (mid < s0 - 4 * H || mid >= s0 + 7 * H) return;          // 어젯밤 8시 ~ 오늘 아침 7시
            var cuts = [g[0]];
            events.forEach(function (x) { if (x.t > g[0] && x.t < g[1]) cuts.push(x.t); });
            cuts.push(g[1]);
            for (var c = 1; c < cuts.length; c++) st.longestNight = Math.max(st.longestNight, Math.round((cuts[c] - cuts[c - 1]) / 60000));
        });
        return st;
    }

    function todayStats() {
        var d0 = new Date(); d0.setHours(0, 0, 0, 0);
        return dayStats(d0.getTime());
    }

    /* 지난 7일 평균 — '많이 먹은 날 · 덜 먹은 날 · 못 잔 날' 은 이 아이의 평소와 견준다.
       ⚠️ 700ml 한 줄 기준은 신생아에겐 늘 '덜 먹은 날', 이유식 섞인 숫자로는 늘 '많이 먹은 날' 이었다. */
    function baseline(s0) {
        var a = { milk: [], food: [], feeds: [], breast: [], rest: [] };
        for (var d = 1; d <= 7; d++) {
            var b = dayStats(s0 - d * DAY);
            if (b.care < 2) continue;
            var feeds = b.milkCount + b.breastCount;
            if (b.milk > 0) a.milk.push(b.milk);
            if (b.food > 0) a.food.push(b.food);
            if (feeds > 0) a.feeds.push(feeds);
            if (b.breastMins > 0) a.breast.push(b.breastMins);
            if (b.restMins > 0) a.rest.push(b.restMins);
        }
        var avg = function (x) { if (!x.length) return 0; var t = 0; x.forEach(function (v) { t += v; }); return t / x.length; };
        return { feedDays: a.feeds.length, feeds: avg(a.feeds), milkDays: a.milk.length, milk: avg(a.milk),
                 foodDays: a.food.length, food: avg(a.food), breastDays: a.breast.length, breast: avg(a.breast),
                 restDays: a.rest.length, rest: avg(a.rest) };
    }

    // 먹은 날의 결: much · normal · little · zero
    function feedLevel(st, b) {
        var feeds = st.milkCount + st.breastCount;
        if (!feeds && !st.foodCount) return "zero";
        if (b.feedDays < 3 && b.foodDays < 3) return "normal";        // 평소를 모르면 많다 · 적다를 말하지 않는다
        // 평소만큼 적었나 — 숫자가 작은 날이 '덜 먹은 날' 인지 '덜 적은 날' 인지 가른다
        var logged = b.feeds > 0 ? feeds / b.feeds : 1;
        var milkUp = b.milkDays >= 3 && st.milk >= b.milk * 1.12 && st.milk - b.milk >= 60;
        var foodUp = b.foodDays >= 3 && st.food >= b.food * 1.25 && st.food - b.food >= 30;
        var milkDown = b.milkDays >= 3 && st.milk > 0 && st.milk <= b.milk * 0.75;
        var breastDown = b.milkDays < 3 && b.breastDays >= 3 && st.breastMins > 0 && st.breastMins <= b.breast * 0.7;
        if ((milkUp || foodUp) && !milkDown) return "much";
        if ((milkDown || breastDown) && logged >= 0.75 && !foodUp) return "little";
        return "normal";
    }

    // 잔 날의 결: good · bad · (모르면 '')
    function sleepLevel(st, b) {
        if (st.restMins <= 0) return "";                               // 잠을 안 적은 날은 말하지 않는다
        var w = st.wakes + (st.eveWakes || 0);
        if (w >= 3) return "bad";
        if (w === 2) return "";        // ⚠️ 두 번 깬 밤에 '깊이 자고 깨어 보니' 가 나갔다. 새벽 문단이 그 밤을 대신 말한다
        if (b.restDays >= 3) return st.restMins < b.rest * 0.8 ? "bad" : "good";
        return st.restMins >= 9 * 60 ? "good" : "bad";
    }

    /* 문장 앞의 [태그] — 그날 기록이 맞을 때만 쓴다 (receiptData.js 맨 위 설명) */
    function tagOf(line) { var m = /^\[(\w+)\]/.exec(line || ""); return m ? m[1] : ""; }
    function untag(line) { return String(line || "").replace(/^\[\w+\]/, ""); }
    function tagFits(tag, st) {
        if (!tag) return true;
        if (tag === "nowake") return st.wakes === 0 && !st.eveWakes && st.longestNight >= 360;
        if (tag === "longnight") return st.longestNight >= 360;
        if (tag === "nap") return st.naps > 0;
        if (tag === "longnap") return st.longestNap >= 90;
        if (tag === "night") return st.wakes + (st.eveWakes || 0) >= 1;
        if (tag === "nightfeed") return st.nightFeeds >= 1;
        if (tag === "bottle") return st.milkCount > 0;
        if (tag === "both") return st.dawnByMe > 0 && st.dawnByPartner > 0;
        // 빌드 329 — 숫자가 든 문장은 그 숫자가 기록에 있을 때만
        if (tag === "feeds") return (st.milkCount || 0) + (st.breastCount || 0) > 0;
        if (tag === "milkml") return st.milk > 0;
        if (tag === "foodg") return st.food > 0;
        if (tag === "diapers") return st.diaper > 0;
        return false;
    }
    function pickRaw(pool, key, st) {
        if (!pool || !pool.length) return "";
        var ok = pool.filter(function (x) { return tagFits(tagOf(x), st); });
        if (!ok.length) ok = pool.filter(function (x) { return !tagOf(x); });
        return seedPick(ok, key) || "";
    }
    function pickFor(pool, key, st) { return untag(pickRaw(pool, key, st)); }

    /* 한 편지 안에서 같은 장면 · 같은 말이 두 번 나오지 않게 한다.
       ⚠️ 여는 말 '그 소리가 좋아서 눈을 감았다' 바로 뒤에 '울다 지쳐 잠들었다' 가 붙었다.
          잠드는 장면이 둘인데, 하나는 웃으며 하나는 울면서였다.
          잠을 설친 날 '조용한 하루였다' 로 열고, 바로 '방 안을 몇 바퀴나 돌았다' 가 이어진 날도 있었다.
          '심장 소리' · '기다려 준' · '내일은 ~할게' 가 한 편지에 두 번씩 나온 날도 있었다.
       고른 문장이 앞 문장과 겹치면 씨앗만 바꿔 다시 고른다. 안 겹치는 날은 예전과 같은 문장이 나온다. */
    var MOTIFS = [
        ["drift", /눈을 감았다|눈이 스르르|잠들었다|잠이 왔다|졸음이 왔다|잠든다|잠들 수 있었다|잠들 때/],   // 잠드는 장면
        ["wait", /기다려/],
        ["heart", /심장 소리/],
        ["song", /노래|자장가|흥얼/],
        ["back", /등을 토닥|등을 쓸어/],
        ["tomorrow", /내일/],
        ["quiet", /조용한 하루|특별한 일 없는 하루/]
    ];
    function motifsOf(line) {
        var s = untag(line);
        return MOTIFS.filter(function (m) { return m[1].test(s); }).map(function (m) { return m[0]; });
    }
    function pickApart(pick, used) {
        var line = pick("");
        for (var i = 1; i <= 5 && line && motifsOf(line).some(function (m) { return used.indexOf(m) > -1; }); i++) {
            line = pick("~" + i) || line;
        }
        return line;
    }
    /* 새벽을 짝꿍만 챙긴 날 — 그 문장의 '나를 부르는 말' 과 '짝꿍' 을 바꿔 끼운다 */
    function swapRoles(line) {
        return String(line || "").replace(/\{me\}/g, "\u0000").replace(/\{partner\}/g, "{me}").replace(/\u0000/g, "{partner}");
    }

    // 이유식을 처음 먹은 날 (기록을 쓴 지 일주일은 넘어야 '처음' 이라고 말한다)
    function isFirstFoodDay(s0) {
        var earliest = Infinity, before = false, today = false;
        allRecords().forEach(function (r) {
            var ts = Number(r && r.timestamp);
            if (!ts) return;
            if (ts < earliest) earliest = ts;
            if (r.type === "feed" && feedKind(r) === "food") {
                if (ts < s0) before = true;
                else if (ts < s0 + DAY) today = true;
            }
        });
        return today && !before && earliest <= s0 - 7 * DAY;
    }

    // 영수증 문장 풀(receiptData)로 그날의 편지를 짓는다. 목소리는 하나뿐이다.
    function composeLetter(st, key, base) {
        var rd = rdata();
        if (!rd || !rd.intro) return "";
        var s0 = keyStart(key);
        var b = base || baseline(s0);
        var clean = function (x) { return stripEmoji(String(x || "")); };

        // 날짜에서 뽑은 고정 난수. 같은 날은 늘 같은 편지가 나온다.
        var dice = function (salt) {
            var h = 0, t = key + salt;
            for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000;
            return h / 1000;
        };

        // 문단을 매일 똑같이 쌓으면 한 달이면 눈치챈다. 있는 날만 넣고, 가끔은 통째로 뺀다.
        var paras = [];

        /* 새벽을 누가 챙겼나. ⚠️ 아빠가 새벽 맘마를 다 했는데 엄마 폰 편지에 '제일 먼저 일어나는 건 늘 엄마였다' 가 나갔다.
              짝꿍 기록뿐이면 새벽 문장을 짝꿍 이야기로, 둘 다 있으면 '둘이 같이' 문장으로 쓴다. 이름이 없는 옛 기록은 그대로. */
        var theirsOnly = st.dawnByPartner > 0 && !st.dawnByMe, both = st.dawnByPartner > 0 && st.dawnByMe > 0;

        var sl = sleepLevel(st, b), sleepLine = "";
        // 쓴 장면을 모아 두고, 다음 문장은 겹치지 않게 고른다 (pickApart). 잠을 설친 날은 '조용한 하루' 로 열지 않는다
        var used = sl === "bad" ? ["quiet"] : [];
        var take = function (line) { used = used.concat(motifsOf(line)); return line; };
        var intro = take(pickApart(function (s) { return seedPick(rd.intro, key + "a" + s); }, used));
        if (sl === "good") sleepLine = take(pickApart(function (s) { return pickFor(rd.sleepGood, key + "b" + s, st); }, used));
        else if (sl === "bad") {
            var rawBad = take(pickApart(function (s) { return pickRaw(rd.sleepBad, key + "c" + s, st); }, used));
            sleepLine = untag(theirsOnly && tagOf(rawBad) === "night" ? swapRoles(rawBad) : rawBad);
        }
        paras.push([intro, sleepLine]);

        // 새벽에 깬 날 — 부모가 제일 힘든 시간을 아기가 알아봐 주는 자리
        if (st.wakes >= 1 && rd.dawn && rd.dawn.length) {
            var bothPool = rd.dawn.filter(function (x) { return tagOf(x) === "both"; });
            var dawnLine = both ? pickApart(function (s) { return pickFor(bothPool, key + "n" + s, st); }, used) : "";
            if (!dawnLine) {
                dawnLine = pickApart(function (s) { return pickFor(rd.dawn, key + "n" + s, st); }, used);
                if (theirsOnly) dawnLine = swapRoles(dawnLine);
            }
            paras.push([take(dawnLine)]);
        }

        var body = [];
        var fl = feedLevel(st, b);
        var pool = fl === "much" ? rd.feedMuch : fl === "little" ? rd.feedLittle : fl === "zero" ? rd.feedZero : (rd.feedNormal || rd.feedMuch);
        var feedSalt = key + ({ much: "d", little: "e", zero: "f" }[fl] || "k");
        body.push(take(pickApart(function (s) { return pickFor(pool, feedSalt + s, st); }, used)));

        var foodLine = "";
        if (st.foodCount > 0) {
            var msFood = milestoneTitlesOn(key).some(function (t) { return t.indexOf("이유식") > -1; });   // 도감에 이미 적혔으면 겹치지 않게
            if (rd.foodFirst && !msFood && isFirstFoodDay(s0)) foodLine = pickApart(function (s) { return seedPick(rd.foodFirst, key + "ff" + s); }, used);
            // ⚠️ 덜 먹은 날 '입을 꼭 닫고 고개를 돌렸다' 바로 뒤에 '대답 대신 입을 또 벌렸다' 가 붙었다
            else if (rd.food && fl !== "little" && dice("fd") < 0.7) foodLine = pickApart(function (s) { return pickFor(rd.food, key + "fo" + s, st); }, used);
        }
        if (foodLine) body.push(take(foodLine));

        /* 응가 얘기는 다섯 중 넷만 (이유식 얘기가 들어간 날은 둘 중 하나). 매일 나오면 편지가 아니라 보고서다.
           ⚠️ 기저귀를 안 적는 집에도 '오늘은 소식이 없었다' 가 매일 갔다. 기저귀를 적은 날만 말한다. */
        // 빌드 329 — 응가 · 이유식 문장에도 숫자 태그([diapers] · [foodg])가 붙어서 태그를 보고 고른다 (pickFor)
        if (st.poop > 0) body.push(take(pickApart(function (s) { return pickFor(rd.poopMuch, key + "g" + s, st); }, used)));
        else if (st.diaper > 0 && dice("p") < (foodLine ? 0.5 : 0.8)) body.push(take(pickApart(function (s) { return pickFor(rd.poopZero, key + "h" + s, st); }, used)));
        paras.push(body);

        // 열흘에 한 번쯤 오는 말. 매일 나오면 무뎌진다.
        if (rd.rare && rd.rare.length && dice("r") < 0.12) {
            paras.push([take(pickApart(function (s) { return seedPick(rd.rare, key + "z" + s); }, used))]);
        }

        paras.push([pickApart(function (s) { return seedPick(rd.outro, key + "i" + s); }, used)]);
        var t = paras.map(function (g) {
            return g.map(clean).filter(function (x) { return x; }).join(" ");
        }).filter(function (x) { return x; }).join("\n\n");
        return stripEmoji(fill(nums(t, st)));
    }

    /* 편지 속 숫자 (빌드 329) — 그날 기록으로 채운다. 횟수는 손글씨답게 '여덟 번'.
       ⚠️ 숫자가 든 문장은 그 숫자가 있을 때만 고른다 (receiptData 태그 [feeds] · [milkml] · [foodg] · [diapers]) */
    var KN = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];
    function kTimes(n) {
        n = Math.round(Number(n) || 0);
        if (n <= 0) return "";
        if (n <= 10) return KN[n] + " 번";
        if (n < 20) return "열" + KN[n - 10] + " 번";
        if (n === 20) return "스무 번";
        return n + "번";
    }
    function hmWords(mins) {
        mins = Math.round(Number(mins) || 0);
        var h = Math.floor(mins / 60), m = mins % 60;
        return h ? h + "시간" + (m ? " " + m + "분" : "") : m + "분";
    }
    function nums(t, st) {
        st = st || {};
        return String(t)
            .replace(/\{feeds\}/g, kTimes((st.milkCount || 0) + (st.breastCount || 0)))
            .replace(/\{milk\}/g, (Number(st.milk) || 0).toLocaleString("ko-KR") + "ml")
            .replace(/\{food\}/g, (Number(st.food) || 0).toLocaleString("ko-KR") + "g")
            .replace(/\{longNight\}/g, hmWords(st.longestNight))
            .replace(/\{wakes\}/g, kTimes(st.wakes))
            .replace(/\{poop\}/g, kTimes(st.poop))
            .replace(/\{diapers\}/g, kTimes(st.diaper));
    }

    // 편지함에 남기는 그날의 숫자 (v2: 분유 · 유축 / 모유 / 이유식을 나눠 센다)
    function letterRec(st, text, ms) {
        return { at: Date.now(), text: text, ms: ms, v: 2,
                 milk: st.milk, milkCount: st.milkCount, food: st.food, foodCount: st.foodCount,
                 breastMins: st.breastMins, breastCount: st.breastCount,
                 sleepMins: st.sleepMins, poop: st.poop, diaper: st.diaper, care: st.care, dawn: st.dawn, wakes: st.wakes };
    }

    /* 이미 쓴 편지의 숫자를 고친다 (이유식이 수유에 섞여 있던 편지).
       글은 그대로 둔다 — 이미 읽고 한 줄까지 남긴 편지의 글이 바뀌면 안 된다.
       그날 기록이 아직 남아 있으면 다시 세고, 없으면 statLine 이 1,500ml 넘는 숫자를 숨긴다. */
    function upgradeLetters() {
        var box = loadLetters(), patch = {}, n = 0;
        Object.keys(box).forEach(function (k) {
            var l = box[k];
            if (!l || l.v >= 2 || !/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
            var st = dayStats(keyStart(k));
            if (st.care < 2) return;
            ["milk", "milkCount", "food", "foodCount", "breastMins", "breastCount", "sleepMins", "poop", "diaper", "dawn", "wakes"].forEach(function (f) { l[f] = st[f]; });
            l.v = 2; patch[k] = l; n++;
        });
        if (n) { saveLetters(box); cloudPush("letters", patch); }
        return n;
    }

    // 이미 저장된 편지에 남은 이모지를 한 번 걸러낸다
    function cleanStoredLetters() {
        var box = loadLetters();
        var touched = false;
        Object.keys(box).forEach(function (k) {
            var t = stripEmoji(box[k].text);
            if (t !== box[k].text) { box[k].text = t; touched = true; }
        });
        if (touched) saveLetters(box);
    }

    /* ---------- 도감과 연결 ----------
       그날 처음 해낸 것이 있으면 편지 맨 앞에 올라간다. -------- */

    function milestoneTitlesOn(key) {
        var dates = {};
        try { dates = JSON.parse(localStorage.getItem("tosil_milestone_dates")) || {}; } catch (e) {}
        var list = null;
        try { if (typeof MILESTONE_DATA !== "undefined" && MILESTONE_DATA) list = MILESTONE_DATA; } catch (e) {}
        if (!list) list = window.MILESTONE_DATA;
        if (!list || !list.length) return [];

        var out = [];
        Object.keys(dates).forEach(function (id) {
            var ts = Number(dates[id]);
            if (!ts || dayKey(ts) !== key) return;
            for (var i = 0; i < list.length; i++) {
                if (list[i].id === id) { out.push(stripEmoji(list[i].title)); break; }
            }
        });
        return out;
    }

    // 받침이 있으면 a, 없으면 b ('배냇짓을' · '첫 뒤집기를')
    function josa(word, a, b) {
        var s = String(word || "").replace(/[^가-힣]+$/g, "");
        var c = s.charCodeAt(s.length - 1);
        if (!(c >= 0xAC00 && c <= 0xD7A3)) return b;
        return (c - 0xAC00) % 28 !== 0 ? a : b;
    }

    /* ⚠️ '오늘 나 ‘첫 뒤집기’ 처음 해냈다! 나 좀 대단하지?' — 편지의 약속(느낌표 없이, 자기 자랑보다 부모를 본다)과 달랐다.
          receiptData 의 '처음 해낸 날' 문장 풀을 쓴다. */
    function milestoneLine(key) {
        var t = milestoneTitlesOn(key);
        if (!t.length) return "";
        var rd = rdata();
        /* ⚠️ '오늘 나는 ‘백일’을 처음 해냈다' · '‘첫 감기’를 처음 해냈다' · '‘첫 뒤집기’를 처음 해냈다' —
              도감 이름이 해낸 일만 있는 게 아니라(백일 · 첫 감기 · 첫 검진) 어색했고, '첫 … 처음' 이 겹쳤다. 도감에 적힌 걸 말한다 */
        var head = t.length === 1
            ? "오늘 내 첫 순간 도감에 ‘" + t[0] + "’" + josa(t[0], "이", "가") + " 적혔다. "
            : "오늘 내 첫 순간 도감에 " + t.length + "가지가 한꺼번에 적혔다. ‘" + t.slice(0, 3).join("’, ‘") + "’" + (t.length > 3 ? " 말고도 더 있다. " : ". ");
        var tail = (rd && rd.firstDay && rd.firstDay.length) ? seedPick(rd.firstDay, key + "ms") : "";
        return stripEmoji(fill(head + tail));
    }

    function saveTodayLetter() {
        if (window.babyStage && window.babyStage() !== "born") return;   // 태어나기 전 아기에게는 밤 편지를 쓰지 않는다 (stage.js)
        // 편지는 하루가 닫힌 뒤에 쓴다. 아침에 두 번 기록했다고
        // 그날의 편지가 완성될 수는 없다.
        if (typeof window.isWindDownTime === "function" && !window.isWindDownTime()) return;
        var st = todayStats();
        if (st.care < 2) return;
        var key = todayKey();
        var text = composeLetter(st, key);
        if (!text) return;
        var ms = milestoneLine(key);
        var box = loadLetters();
        var cur = box[key];
        if (cur && cur.v === 2 && cur.text === text && cur.ms === ms && cur.milk === st.milk && cur.food === st.food &&
            cur.sleepMins === st.sleepMins && cur.poop === st.poop && cur.wakes === st.wakes) return;
        box[key] = letterRec(st, text, ms);
        /* ⚠️ 400통이 넘으면 오래된 편지부터 지웠다. 평생 보관함에서 첫 해 편지가 지워지는 셈이다.
              지우지 않는다. 대신 가족 보관함(서버)에도 한 벌 둔다. */
        saveLetters(box);
        var patch = {}; patch[key] = box[key];
        cloudPush("letters", patch);
    }

    // 설치 전에 쌓인 기록으로 지난 편지를 뒤늦게 써둔다
    function backfillLetters() {
        if (window.babyStage && window.babyStage() !== "born") return;   // 태어나기 전 아기에게는 밤 편지를 쓰지 않는다 (stage.js)
        var records = [];
        try { records = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) {}
        if (!records.length) return;
        var box = loadLetters();
        var tk = todayKey();
        var seenDays = {};
        var touched = false;
        var added = {};

        records.forEach(function (r) {
            var ts = Number(r && r.timestamp);
            if (!ts) return;
            var d = new Date(ts); d.setHours(0, 0, 0, 0);
            var key = dayKey(d.getTime());
            if (key === tk || seenDays[key] || box[key]) return;
            seenDays[key] = 1;
            var st = dayStats(d.getTime());
            if (st.care < 2) return;
            var text = composeLetter(st, key);
            if (!text) return;
            box[key] = letterRec(st, text, milestoneLine(key));
            added[key] = box[key];
            touched = true;
        });
        if (touched) { saveLetters(box); cloudPush("letters", added); }
    }

    // 영수증이 이 함수를 불러서 같은 편지를 인화한다
    window.getTodayLetter = function () {
        if (window.babyStage && window.babyStage() !== "born") return null;
        var l = loadLetters()[todayKey()];
        if (!l) return "";
        return l.ms ? (l.ms + "\n\n" + l.text) : l.text;
    };

    function firstSentence(t) {
        t = String(t).replace(/\s+/g, " ").trim();
        var cut = -1;
        ["。", ". ", "! ", "? ", "요 ", "야 "].forEach(function (m) {
            var i = t.indexOf(m);
            if (i > -1 && (cut === -1 || i < cut)) cut = i + m.length;
        });
        if (cut === -1 || cut > 80) return t.length > 80 ? t.slice(0, 78).trim() + "…" : t;
        var head = t.slice(0, cut).trim();
        if (head.length < 18 && t.length > cut) {
            var rest = firstSentence(t.slice(cut));
            head = (head + " " + rest).trim();
        }
        return head.length > 80 ? head.slice(0, 78).trim() + "…" : head;
    }

    function buildLetter(ledger) {
        // 🚨 기존 8시 고정 삭제! -> bedtime.js의 스마트 육퇴 판독기로 교체!
        if (!(window.isWindDownTime && window.isWindDownTime())) return '';

        var today = ledger.days[todayKey()];
        if (!today || today.care < 2) return '';

        /* ⚠️ 편지가 아직 없으면 여기서 따로 지은 문장을 띄웠다.
              '오늘 1240ml나 먹었어. 나 쑥쑥 크고 있지?' — 이유식까지 더한 숫자에, 편지와 다른 목소리(자기 자랑 · 느낌표)였다.
              태어나기 전(임신 모드)에도 이 문장은 떴다.
              홈 카드는 편지함에 들어간 그날 편지의 첫 문장만 보여 준다. 편지가 없으면 카드도 없다. */
        var storedToday = loadLetters()[todayKey()];
        if (!storedToday || !storedToday.text) return '';
        var text = firstSentence(storedToday.ms || storedToday.text);

        /* 추신 — 그날 기록에서 한 줄.
           ⚠️ '냄새났지 ㅋㅋㅋ 🍑 · 나 오늘 엄청 잘 먹었지? 칭찬해 줘 🍼' 는 편지의 약속(이모지 · 자기 자랑 없이)과 달랐다.
              숫자는 편지함과 같은 셈(todayStats)을 쓴다. */
        var tst = todayStats();
        var psLines = [];
        // 손글씨 편지라 '1번' 대신 '한 번' 으로 쓴다
        var times = function (n) { var w = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열']; return (n >= 1 && n <= 10) ? w[n] + ' 번' : n + '번'; };
        if (tst.wakes >= 1) psLines.push('P.S. 새벽에 ' + times(tst.wakes) + ' 깼다. 깰 때마다 안아 준 품이 있어서 다시 잤다.');
        if (tst.diaper >= 5) psLines.push('P.S. 오늘 기저귀를 ' + times(tst.diaper) + ' 새로 찼다. 그때마다 엉덩이가 뽀송해졌다.');
        if (feedLevel(tst, baseline(keyStart(todayKey()))) === 'much') psLines.push('P.S. 오늘은 평소보다 많이 먹었다. 맘마 챙기느라 고생 많았어.');

        var psText = '';
        if (psLines.length > 0) {
            psText = '<div style="margin-top:12px; font-size:20px; line-height:1.5; color:var(--text-sub); font-family:\'Nanum Pen Script\', cursive; word-break:keep-all;">' + esc(fill(pickStable(psLines, 'ps'))) + '</div>';
        }

        var dday = '';
        var el = document.getElementById('res-baby-dday');
        if (el && el.innerText && el.innerText.indexOf('D') === 0) dday = el.innerText.trim();

        return '' +
        '<div class="hide-on-senior" style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:24px; margin-bottom:24px; box-shadow:0 8px 24px rgba(0,0,0,0.04); position:relative; overflow:hidden;">' +
            // 편지지 귀퉁이 테이프 포인트
            '<div style="position:absolute; top:-10px; left:50%; width:60px; height:20px; background:rgba(0,0,0,0.05); transform:translateX(-50%) rotate(-2deg);"></div>' +
            '<div style="font-size:12px; font-weight:800; color:#A3958A; margin-bottom:14px;">오늘의 편지</div>' +
            '<div style="font-family:\'Nanum Pen Script\', cursive; font-size:24px; line-height:1.6; color:var(--text-m); letter-spacing:0.5px; word-break:keep-all;">' + esc(text) + '</div>' +
            psText +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-top:20px;">' +
                '<div onclick="window.openLetterBox()" style="font-size:12.5px; font-weight:700; color:#7F77DD; cursor:pointer;">편지 전체 읽기 ›</div>' +
                '<div style="font-size:12px; font-weight:600; color:var(--text-sub);">— ' + esc(babyName()) + (dday ? ' · ' + esc(dday) : '') + '</div>' +
            '</div>' +
        '</div>';
    }

    /* ---------- 2. 오늘 당신 ---------- */

    function dawnWakesToday() { try { return todayStats().wakes || 0; } catch (e) { return 0; } }

    function buildParentCount(ledger) {
        var today = ledger.days[todayKey()];
        if (!today || today.care < 2) return '';

        var ym = todayKey().slice(0, 7);
        var month = 0, total = 0;
        Object.keys(ledger.days).forEach(function (k) {
            var n = ledger.days[k].care || 0;
            total += n;
            if (k.indexOf(ym) === 0) month += n;
        });
        // 400일 넘어 달별로 접어 둔 것까지 — 이 숫자는 줄어들면 안 된다
        Object.keys(ledger.months || {}).forEach(function (k) { total += ledger.months[k].care || 0; });

        // 방문 횟수에 따른 훈장 수여식
        var gradeMsg = '';
        /* ⚠️ '1분 대기조 명예 훈장', '새벽의 수호자 임명장 쾅쾅!' 은 꾸민 말이라 어색했다 */
        if (today.care >= 20) gradeMsg = "정말 바쁜 하루였어요. 수고 많았어요.";
        /* ⚠️ 새벽 기록 수(맘마 · 기저귀 · 다시 재움)로 셌더니 한 번 깨서 세 가지를 한 날도 '많이 깬 날' 이 됐다.
              편지와 같은 셈으로 '깬 횟수' 를 본다 (45분 안에 붙은 기록은 한 번 깬 것) */
        else if (dawnWakesToday() >= 3) gradeMsg = "새벽에 많이 깬 날이에요. 낮에 잠깐이라도 눈 붙여요.";
        /* ⚠️ 아침 9시에도 '오늘은 조금 여유로웠네요' 가 떴다. 하루가 다 가지 않았다. 저녁에만 말한다 */
        else if (today.care <= 5 && new Date().getHours() >= 18) gradeMsg = "오늘은 조금 여유로웠네요.";

        var sub = '';
        if (today.dawn > 0) sub = '그중 ' + today.dawn + '번은 모두가 잠든 새벽이었고요.';
        else sub = '새벽에 한 번도 안 깬 날이에요.';

        var tail = '';
        if (total > 0 && total % 100 === 0) {
            tail = '<div style="font-size:13px; font-weight:800; color:#7F77DD; margin-top:10px; background:#F0EEFB; padding:8px 12px; border-radius:10px; display:inline-block;">기록을 시작한 뒤로 딱 ' + total.toLocaleString() + '번째예요.</div>';
        } else if (total >= 50) {
            tail = '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub); margin-top:8px;">기록을 시작한 뒤로 모두 ' + total.toLocaleString() + '번 달려갔어요.</div>';
        }

        /* 345: 한 줄로 — 큰 숫자 · 제목 · 작은 글 세 줄에 172px 이었다 ('홈이 길다'). 숫자는 왼쪽, 말은 오른쪽 두 줄 */
        var small = [sub.replace(/\.$/, ''), gradeMsg.replace(/\.$/, '')].filter(Boolean).join(' · ');
        if (tail && total >= 50 && total % 100 !== 0) small += (small ? ' · ' : '') + '모두 ' + total.toLocaleString() + '번';
        return '' +
        '<div class="hide-on-senior" style="display:flex; align-items:center; gap:14px; background:var(--bg-card); border:1px solid var(--border); border-radius:18px; padding:13px 16px; margin-bottom:16px;">' +
            '<div style="flex-shrink:0; min-width:44px; text-align:center;">' +
                '<span style="font-size:26px; font-weight:900; color:#7F77DD; letter-spacing:-1px; line-height:1;">' + today.care + '</span>' +
                '<span style="font-size:12px; font-weight:800; color:#7F77DD;">번</span></div>' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:14px; font-weight:800; color:var(--text-m); letter-spacing:-0.3px; word-break:keep-all;">오늘 ' + esc((typeof window.babyCall === "function") ? window.babyCall("에게") : babyName() + "에게") + ' 달려갔어요</div>' +
                (small ? '<div style="font-size:12px; font-weight:600; color:var(--text-s); line-height:1.5; margin-top:2px; word-break:keep-all;">' + esc(small) + '</div>' : '') +
                (total > 0 && total % 100 === 0 ? tail : '') +      // 100번째 같은 날은 작은 띠를 그대로
            '</div>' +
        '</div>';
    }

    /* ---------- 3. 지나간 순간 ---------- */

    /* ---------- 3. 지나간 순간 ---------- */

    function dismissKey(id) { return 'tosil_moment_hide_' + id; }

    function isDismissed(id) {
        var until = Number(localStorage.getItem(dismissKey(id)) || 0);
        return until > Date.now();
    }

    /* ⚠️ 여행 가서 일주일 앱을 안 열면 돌아와서 "밤중수유를 끊은 지 8일째예요" 가 떴다.
          끊은 게 아니라 안 적은 거다. 그 사이에도 기록을 이어갔을 때만 말한다.
          (그 기간 날의 60% 이상이 하루 3건 넘게 적힌 날) */
    function keptLogging(ledger, fromTs, toTs) {
        var a = new Date(fromTs); a.setHours(0, 0, 0, 0);
        var b = new Date(toTs);   b.setHours(0, 0, 0, 0);
        var days = 0, active = 0;
        for (var t = a.getTime() + DAY; t < b.getTime(); t += DAY) {
            days++;
            var d = ledger.days[dayKey(t)];
            if (d && d.care >= 3) active++;
        }
        return days === 0 || active / days >= 0.6;
    }

    /* 마지막 밤중수유의 양 — 분유 · 유축은 ml, 모유는 분.
       ⚠️ 모유 15분이 '15ml' 로 찍혔다. 단위가 없는 옛 칸은 그 기록을 찾아 보고, 못 찾으면 양을 말하지 않는다. */
    function nightFeedAmt(nf) {
        var amt = Number(nf && nf.amount) || 0;
        if (!amt) return '';
        var unit = nf.unit;
        if (!unit) {
            var hit = null;
            allRecords().some(function (x) {
                if (x && x.type === 'feed' && Number(x.timestamp) === Number(nf.ts)) { hit = x; return true; }
                return false;
            });
            if (!hit || feedKind(hit) === 'food') return '';
            unit = feedKind(hit) === 'breast' ? '분' : 'ml';
        }
        return unit === '분' ? ', 모유 ' + amt + '분' : ', ' + amt + 'ml';
    }

    function buildLastMoment(ledger) {
        if (Object.keys(ledger.days).length < MIN_DAYS) return '';

        var name = babyName();
        var picks = [];

        if (ledger.last.nightFeed) {
            var g1 = daysAgo(ledger.last.nightFeed.ts);
            if (g1 >= GAP_DAYS && g1 <= GAP_MAX && keptLogging(ledger, ledger.last.nightFeed.ts, Date.now())) {
                picks.push({
                    id: 'nightFeed',
                    head: callName('가') + ' 밤중수유를 끊은 지 ' + g1 + '일째예요',
                    body: '마지막 밤중수유는 ' + fmtWhen(ledger.last.nightFeed.ts) + nightFeedAmt(ledger.last.nightFeed) + '였어요.'
                });
            }
        }

        if (ledger.last.manyFeeds) {
            var t2 = new Date(ledger.last.manyFeeds.date + 'T12:00:00').getTime();
            var g2 = daysAgo(t2);
            if (g2 >= GAP_DAYS * 2 && g2 <= GAP_MAX && keptLogging(ledger, t2, Date.now())) {
                picks.push({
                    id: 'manyFeeds',
                    head: '수유 텀이 길어진 지 ' + g2 + '일째예요',
                    body: '하루 ' + ledger.last.manyFeeds.count + '번씩 먹던 마지막 날은 ' +
                          ledger.last.manyFeeds.date.replace(/^\d+-0?/, '').replace('-', '월 ') + '일이었어요.'
                });
            }
        }

        if (ledger.last.dawnDiaper) {
            var g3 = daysAgo(ledger.last.dawnDiaper.ts);
            if (g3 >= GAP_DAYS && g3 <= GAP_MAX && keptLogging(ledger, ledger.last.dawnDiaper.ts, Date.now())) {
                picks.push({
                    id: 'dawnDiaper',
                    head: '새벽에 기저귀를 간 지 ' + g3 + '일 됐어요',
                    body: '마지막은 ' + fmtWhen(ledger.last.dawnDiaper.ts) + '이었어요.'
                });
            }
        }

        var pick = null;
        for (var i = 0; i < picks.length; i++) {
            if (!isDismissed(picks[i].id)) { pick = picks[i]; break; }
        }
        if (!pick) return '';

        var closers = [
            '그때는 이게 마지막인 줄 몰랐죠.',
            '그날 기억나세요?',
            '아기는 그렇게 조금씩 자라요.',
            '고생한 밤들이 지나가고 있어요.'
        ];
        var closer = pickStable(closers, pick.id);

        return '' +
        '<div class="hide-on-senior" style="background:linear-gradient(145deg, #191F28 0%, #202632 100%); border-radius:24px; padding:28px 24px; margin-bottom:24px; box-shadow:0 10px 20px rgba(0,0,0,0.1); position:relative; overflow:hidden;">' +
            // 배경 따옴표 워터마크
            '<div style="position:absolute; top: -10px; right: 10px; font-size: 80px; font-family: serif; color: rgba(255,255,255,0.03); line-height: 1;">"</div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; position:relative; z-index:2;">' +
                '<div style="font-size:12px; font-weight:800; color:#8B95A1;">지나간 순간</div>' +
                '<div onclick="window.hideMoment(\'' + pick.id + '\')" style="font-size:12px; font-weight:700; background:rgba(255,255,255,0.1); color:#B0B8C1; cursor:pointer; padding:4px 10px; border-radius:12px; backdrop-filter:blur(4px);">기억할게요</div>' +
            '</div>' +
            '<div class="serif-display" style="font-size:21px; font-weight:900; line-height:1.5; color:#FFFFFF; margin-bottom:12px; font-family: \'Nanum Myeongjo\', serif; font-style: italic; word-break:keep-all; position:relative; z-index:2;">"' + esc(pick.head) + '"</div>' +
            '<div style="font-size:14px; font-weight:600; color:#B0B8C1; line-height:1.6; position:relative; z-index:2;">' + esc(pick.body) + '</div>' +
            '<div style="font-size:13px; font-weight:700; color:#6B7684; margin-top:20px; border-top:1px solid rgba(255,255,255,0.1); padding-top:16px; position:relative; z-index:2;">' + esc(closer) + '</div>' +
        '</div>';
    }

    window.hideMoment = function (id) {
        try { localStorage.setItem(dismissKey(id), String(Date.now() + 7 * DAY)); } catch (e) {}
        render();
    };

    /* ---------- 4. 다시 시작된 순간 ---------- */

    function buildResumed(ledger) {
        if (Object.keys(ledger.days).length < MIN_DAYS) return "";
        var prev = ledger.prev || {};
        var name = babyName();

        var items = [
            { id: "resumeNightFeed", last: ledger.last.nightFeed, prev: prev.nightFeed, act: "새벽에 먹었어요", tail: "그 전 밤중수유는 " },
            { id: "resumeDawnDiaper", last: ledger.last.dawnDiaper, prev: prev.dawnDiaper, act: "새벽에 기저귀를 갈았어요", tail: "그 전 새벽 기저귀는 " }
        ];

        var pick = null;
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it.last || !it.prev) continue;
            if (daysAgo(it.last.ts) > 2) continue;                 // 막 다시 나타난 것만
            var gap = Math.floor((it.last.ts - it.prev.ts) / DAY);
            if (gap < GAP_DAYS) continue;                          // 충분히 오래 끊겼던 것만
            if (!keptLogging(ledger, it.prev.ts, it.last.ts)) continue;   // 그 사이 기록이 비었으면 모른다
            if (isDismissed(it.id)) continue;
            pick = { id: it.id, gap: gap, it: it };
            break;
        }
        if (!pick) return "";

        var head = callName("가") + " " + pick.gap + "일 만에 " + pick.it.act;
        var body = fmtWhen(pick.it.last.ts) + "이었어요. " + pick.it.tail + fmtWhen(pick.it.prev.ts) + "이었고요.";

        var closers = [
            "이앓이나 도약기일 수 있어요. 며칠 지켜봐 주세요.",
            "갑자기 그러는 데는 대개 이유가 있어요.",
            "오늘 밤은 조금 길지도 몰라요. 미리 마음의 준비를요.",
            "며칠 이러다 다시 돌아가는 경우도 많아요."
        ];
        var closer = pickStable(closers, pick.id);

        return "" +
        '<div class="hide-on-senior" style="background:var(--bg-card); border:1px solid var(--border); border-radius:24px; padding:28px 24px; margin-bottom:24px; box-shadow:0 8px 24px rgba(0,0,0,0.04); position:relative; overflow:hidden;">' +
            '<div style="position:absolute; top:0; left:0; width:4px; height:100%; background:#EF9F27;"></div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">' +
                '<div style="font-size:12px; font-weight:800; color:#8B95A1;">다시 시작된 순간</div>' +
                '<div onclick="window.hideMoment(\'' + pick.id + '\')" style="font-size:12px; font-weight:700; background:var(--bg-sub); color:var(--text-sub); cursor:pointer; padding:4px 10px; border-radius:12px;">알겠어요</div>' +
            '</div>' +
            '<div class="serif-display" style="font-size:21px; font-weight:900; line-height:1.5; color:var(--text-title); margin-bottom:12px; word-break:keep-all;">' + esc(head) + '</div>' +
            '<div style="font-size:14px; font-weight:600; color:var(--text-s); line-height:1.6; word-break:keep-all;">' + esc(body) + '</div>' +
            '<div style="font-size:13px; font-weight:700; color:var(--text-sub); margin-top:20px; border-top:1px solid var(--border); padding-top:16px;">' + esc(closer) + '</div>' +
        '</div>';
    }

    /* ---------- 편지함 화면 ---------- */

    var WEEK = ["일", "월", "화", "수", "목", "금", "토"];

    function prettyDate(key) {
        var p = key.split("-");
        var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        return { md: Number(p[1]) + "월 " + Number(p[2]) + "일", dow: WEEK[d.getDay()] + "요일", ym: p[0] + "년 " + Number(p[1]) + "월" };
    }

    /* 편지지 줄 · 편지 쓴 날의 나이 (빌드 329) */
    var LINED = " background-image:repeating-linear-gradient(to bottom, transparent 0, transparent 37px, rgba(185,138,46,0.15) 37px, rgba(185,138,46,0.15) 38.4px);";
    function letterAge(k) {
        var s = localStorage.getItem("tosil_startDate");
        var p = String(s || "").split("-"), q = String(k || "").split("-");
        if (p.length < 3 || q.length < 3) return "";
        var b = new Date(+p[0], +p[1] - 1, +p[2]), d = new Date(+q[0], +q[1] - 1, +q[2]);
        var days = Math.round((d.getTime() - b.getTime()) / DAY);
        if (!(days >= 1)) return "";
        var mb = (window.BabyAge && typeof window.BabyAge.monthsBetween === "function") ? window.BabyAge.monthsBetween(b, d) : Math.floor(days / 30.4375);
        if (mb >= 1) return mb + "개월 ";
        return "태어난 지 " + days + "일, ";
    }

    function statLine(l) {
        var bits = [], v2 = Number(l.v) >= 2;
        var milk = Number(l.milk) || 0;
        // 옛 편지(v1)는 이유식이 섞였을 수 있다. 기록이 사라져 다시 못 센 날의 큰 숫자는 숨긴다
        // ⚠️ '수유 840ml · 모유 2번' 이라 모유는 수유가 아닌 것처럼 읽혔다. 젖병으로 먹은 양이다 (기록 창의 '분유/유축')
        if (milk && (v2 || milk <= 1500)) bits.push("분유/유축 " + milk.toLocaleString() + "ml");
        if (l.food) bits.push("이유식 " + Number(l.food).toLocaleString() + "g");
        if (l.breastCount || l.breastMins) bits.push("모유 " + (l.breastCount ? l.breastCount + "번" : "") + (l.breastMins ? (l.breastCount ? " (" + l.breastMins + "분)" : l.breastMins + "분") : ""));
        if (l.sleepMins) {
            var h = Math.floor(l.sleepMins / 60), m = l.sleepMins % 60;
            bits.push(("잠 " + (h ? h + "시간 " : "") + (m ? m + "분" : "")).trim());
        }
        if (l.poop) bits.push("응가 " + l.poop + "번");
        // '새벽 3번' 은 새벽 기록 수였다 (수유 · 기저귀 · 재움). 이제 깬 횟수만
        if (v2 && l.wakes) bits.push("새벽에 " + l.wakes + "번 깸");
        return bits.join("   ·   ");
    }

    /* 그날 아이에게 남긴 한 줄 — 엄마는 코랄, 아빠는 파랑 (문답 화면과 같은 색) */
    function lineBlock(slot, text, editAct) {
        var color = slot === "dad" ? "#4F86E0" : "#E0705B";
        var bg = slot === "dad" ? "rgba(79,134,224,0.07)" : "rgba(224,112,91,0.07)";
        return '<div style="margin-top:14px; padding:16px 18px; background:' + bg + '; border-left:3px solid ' + color + '; border-radius:0 14px 14px 0;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
                '<span style="font-size:11px; font-weight:800; color:' + color + '; letter-spacing:1.5px;">' + esc(slotTitle(slot)) + '의 한 줄</span>' +
                (editAct ? '<span onclick="' + editAct + '" style="font-size:11.5px; font-weight:700; color:var(--text-sub); cursor:pointer;">고치기</span>' : '') +
            '</div>' +
            '<div class="user-text" style="font-family:\'Nanum Pen Script\', cursive; font-size:21px; line-height:1.6; color:var(--text-m); white-space:pre-line; word-break:keep-all;">' + esc(text) + '</div>' +
        '</div>';
    }

    /* 편지함 위에서 '한 줄' 시트로 쓰고 나면 편지함도 바로 다시 그린다 (notes.js 는 배냇함만 다시 그린다) */
    function hookNotes() {
        ["saveNote", "deleteNote"].forEach(function (name) {
            var f = window[name];
            if (typeof f !== "function" || f.__lb) return;
            var w = function () {
                var out = f.apply(this, arguments);
                setTimeout(function () {
                    if (document.getElementById("letterbox-modal") && editingKey === null) window.openLetterBox(true);
                }, 80);
                return out;
            };
            w.__lb = true;
            window[name] = w;
        });
    }

    window.openLetterBox = function (fromSync) {
        hookNotes();
        // 사람이 열 때만 서버를 본다 (고치기·저장으로 다시 그릴 땐 안 본다)
        if (!fromSync) {
            cloudPull("replies").then(function (rs) {
                if (mergeReplies(rs) && document.getElementById("letterbox-modal") && editingKey === null) {
                    window.openLetterBox(true);
                }
            });
            cloudSync(false);
        }
        try { upgradeLetters(); } catch (e) {}
        var box = loadLetters();
        var keys = Object.keys(box).sort().reverse();
        var tk = todayKey();
        var name = babyName();
        var me = myTitle();
        var replies = loadReplies();

        var body = "";
        if (!keys.length) {
            body =
            '<div style="text-align:center; padding:80px 24px;">' +
                '<div style="font-family:\'Nanum Pen Script\', cursive; font-size:26px; color:var(--text-sub); line-height:1.6;">' +
                    '아직 받은 편지가 없어요<br>오늘 기록을 남기면<br>밤에 편지가 도착해요' +
                '</div>' +
            '</div>';
        } else {
            var lastYm = "";
            keys.forEach(function (k) {
                var l = box[k];
                var d = prettyDate(k);
                if (d.ym !== lastYm) {
                    lastYm = d.ym;
                    body += '<div style="font-size:12px; font-weight:800; color:var(--text-sub); letter-spacing:2px; margin:28px 4px 14px;">' + esc(d.ym) + '</div>';
                }
                var isToday = (k === tk);
                var stats = statLine(l);
                var reply = replies[k];
                var editing = (editingKey === k);

                var mySlot = myRoleSlot();
                var replyHtml = "";

                /* ⚠️ 배냇함 날짜 카드의 '+ 한 줄' 과 편지함의 '답장' 이 따로 놀았다.
                      부부가 배냇함에서 편지 밑에 한 줄씩 남겨도, 편지를 열면 아무것도 없었다.
                      둘 다 '그날 아이에게 남긴 한 줄' 이다. 편지함에도 같이 보인다.
                      (엄마 → 아빠 순, 각자 편지함에서 쓴 것 + 배냇함에서 쓴 것) */
                var dayNotes = (typeof window.getDayNotes === "function") ? (window.getDayNotes(k) || []) : [];
                var iWrote = false;

                ["mom", "dad"].forEach(function (slot) {
                    var who = slotTitle(slot);
                    var mine = (slot === mySlot);

                    var r = reply && reply[slot];
                    if (r && r.text && !(editing && mine)) {
                        if (mine) iWrote = true;
                        replyHtml += lineBlock(slot, r.text, mine ? "window.editReply('" + k + "')" : "");
                    }
                    dayNotes.forEach(function (n) {
                        if (!n || !n.text) return;
                        if ((n.who || me) !== who) return;
                        if (mine) iWrote = true;
                        var act = (mine && typeof window.openNoteSheet === "function" && n.id)
                            ? "window.openNoteSheet('" + k + "','" + esc(String(n.id)) + "')" : "";
                        replyHtml += lineBlock(slot, n.text, act);
                    });
                });

                var myReply = reply && reply[mySlot];
                if (editing) {
                    replyHtml +=
                    '<div style="margin-top:16px; padding-top:16px; border-top:1px dashed var(--border);">' +
                        '<div style="font-size:11px; font-weight:800; color:#7F77DD; letter-spacing:1.5px; margin-bottom:10px;">' + esc(me) + '의 한 줄</div>' +
                        '<textarea id="reply-input" placeholder="' + esc(name) + '에게 한 줄 남겨보세요" style="width:100%; min-height:84px; box-sizing:border-box; background:rgba(127,119,221,0.05); border:1px solid var(--border); border-radius:14px; padding:14px; font-family:\'Nanum Pen Script\', cursive; font-size:21px; line-height:1.5; color:var(--text-m); resize:vertical; outline:none;">' + esc(myReply && myReply.text ? myReply.text : "") + '</textarea>' +
                        '<div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;">' +
                            '<div onclick="window.cancelReply()" style="font-size:12.5px; font-weight:700; color:var(--text-sub); cursor:pointer; padding:8px 14px;">취소</div>' +
                            '<div onclick="window.saveReply(\'' + k + '\')" style="font-size:12.5px; font-weight:800; color:#FFF; background:#7F77DD; cursor:pointer; padding:8px 18px; border-radius:12px;">남기기</div>' +
                        '</div>' +
                    '</div>';
                } else if (!iWrote) {
                    // 새로 쓰는 한 줄은 배냇함과 같은 곳에 남긴다 — 어디서 쓰든 두 화면에 다 보인다
                    var writeAct = (typeof window.openNoteSheet === "function")
                        ? "window.openNoteSheet('" + k + "')" : "window.editReply('" + k + "')";
                    replyHtml +=
                    '<div onclick="' + writeAct + '" style="margin-top:16px; padding-top:14px; border-top:1px dashed var(--border); font-size:12.5px; font-weight:700; color:#7F77DD; cursor:pointer;"><svg class="bn-ico bn-in" width="16" height="16" aria-hidden="true"><use href="#bn-pencil"/></svg>' + esc(me) + '도 한 줄 남기기</div>';
                }
                body +=
                '<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:26px 22px 22px; margin-bottom:14px; box-shadow:0 4px 14px rgba(0,0,0,0.03); position:relative;">' +
                    (isToday ? '<div style="position:absolute; top:-8px; left:50%; transform:translateX(-50%) rotate(-2.5deg); width:52px; height:16px; background:rgba(127,119,221,0.22); border-radius:2px;"></div>' : "") +
                    '<div style="display:flex; align-items:baseline; gap:8px; margin-bottom:16px;">' +
                        '<span class="serif-display" style="font-size:17px; font-weight:700; color:var(--text-title);">' + esc(d.md) + '</span>' +
                        '<span style="font-size:12px; font-weight:600; color:var(--text-sub);">' + esc(d.dow) + '</span>' +
                        (isToday ? '<span style="font-size:10.5px; font-weight:800; color:#7F77DD; background:rgba(127,119,221,0.12); padding:3px 8px; border-radius:8px; margin-left:auto;">오늘</span>' : "") +
                    '</div>' +
                    /* ⚠️ style.css 의 '* { font-family: Pretendard }' 가 안쪽 칸마다 다시 걸려서
                          손글씨는 바깥 칸에만 있고 편지 글은 고딕으로 나왔다. 안쪽 칸은 바깥 글꼴을 물려받게 한다. */
                    /* 줄 쳐진 편지지 (빌드 329) — 손글씨 한 줄(24px × 1.6 = 38.4px)마다 밑줄. 칸마다 따로 그어서 칸 사이가 떠도 줄이 글자에 맞는다 */
                    '<div style="font-family:\'Nanum Pen Script\', cursive; font-size:24px; line-height:1.6; color:var(--text-m); letter-spacing:0.4px; word-break:keep-all;">' +
                        '<div style="margin-bottom:14px; font-family:inherit;' + LINED + '">' + esc(me) + '에게,</div>' +
                        (l.ms ? '<div style="margin-bottom:16px; font-family:inherit;">' +
                            '<div style="display:inline-block; font-family:Pretendard, sans-serif; font-size:10.5px; font-weight:800; color:#7F77DD; background:rgba(127,119,221,0.12); padding:3px 9px; border-radius:8px; letter-spacing:0.5px; margin-bottom:8px;">오늘의 처음</div>' +
                            '<div style="color:#6C63D8; font-family:inherit;">' + esc(l.ms) + '</div>' +
                        '</div>' : '') +
                        '<div style="white-space:pre-line; font-family:inherit;' + LINED + '">' + esc(l.text) + '</div>' +
                        /* 끝인사에 그날 나이 — 스무 살에 꺼내 읽을 때 '아홉 달 된 내가 쓴 편지' 로 읽힌다 */
                        '<div style="text-align:right; margin-top:16px; font-family:inherit;' + LINED + '">— ' + esc(letterAge(k) + callName('가')) + '</div>' +
                    '</div>' +
                    (stats ? '<div style="margin-top:18px; padding-top:14px; border-top:1px dashed var(--border); font-size:11.5px; font-weight:600; color:var(--text-sub);">' + esc(stats) + '</div>' : "") +
                    replyHtml +
                '</div>';
            });
        }

        var wrap = document.getElementById("letterbox-modal");
        var keepTop = wrap ? wrap.scrollTop : 0;     // 다시 그려도 읽던 자리 그대로
        if (!wrap) {
            wrap = document.createElement("div");
            wrap.id = "letterbox-modal";
            document.body.appendChild(wrap);
        }
       wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:9999; background:var(--bg-main); overflow-y:auto; -webkit-overflow-scrolling:touch;");
wrap.innerHTML =
// 🚨 아이폰 상태표시줄 및 노치 영역만큼 알아서 띄워주는 안전장치(env) 장착!
'<div style="max-width:520px; margin:0 auto; padding:calc(24px + env(safe-area-inset-top)) 20px 60px;">' +
    '<div style="position:relative; background:var(--bg-main); padding:0 0 16px; z-index:2;">' +
        '<div style="display:flex; justify-content:space-between; align-items:flex-start;">' +
            '<div>' +
                '<div class="serif-display" style="font-size:23px; font-weight:700; color:var(--text-title); letter-spacing:-0.5px;">' + esc(nameJ("의")) + ' 편지함</div>' +
                '<div style="font-size:13px; font-weight:600; color:var(--text-sub); margin-top:6px;">' +
                    (keys.length ? esc(keys.length + "통이 쌓였어요") : "첫 편지를 기다리는 중") + '</div>' +
            '</div>' +
            // 🚨 X 버튼을 조금 더 크고, 대충 눌러도 닫히도록 여백(padding) 튜닝!
            '<div onclick="window.closeLetterBox()" style="font-size:28px; font-weight:300; color:var(--text-sub); cursor:pointer; padding:0 0 16px 16px; line-height:0.8;">×</div>' +
        '</div>' +
    '</div>' +
            body +
            (keys.length ? '<div style="text-align:center; font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:34px; line-height:1.7;">' +
                (cloudReady() ? "편지와 한 줄은 가족 보관함에도 함께 보관돼요" : "편지는 이 기기에만 저장돼요") +
                '<br>기록을 남기면 하루에 한 통씩 도착해요</div>' : "") +
        '</div>';
        document.body.style.overflow = "hidden";
        if (fromSync && keepTop) wrap.scrollTop = keepTop;
    };

    window.editReply = function (key) {
        editingKey = key;
        window.openLetterBox(true);
        setTimeout(function () {
            var ta = document.getElementById("reply-input");
            try { if (ta && ta.focus) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } } catch (e) {}
        }, 60);
    };

    window.cancelReply = function () {
        editingKey = null;
        window.openLetterBox(true);
    };

    window.saveReply = function (key) {
        var ta = document.getElementById("reply-input");
        var text = ta ? String(ta.value || "").trim() : "";
        var box = loadReplies();
        var slot = myRoleSlot();
        if (!box[key]) box[key] = {};
        /* 지울 때도 칸을 비워 둔다. 칸을 없애면 짝꿍 폰에서 서버 사본이 되살아난다. */
        var entry = { text: text, at: Date.now() };
        box[key][slot] = entry;
        saveReplies(box);
        var patch = {}; patch[key] = {}; patch[key][slot] = entry;
        cloudPush("replies", patch);
        editingKey = null;
        window.openLetterBox(true);
    };

    window.closeLetterBox = function () {
        editingKey = null;
        var wrap = document.getElementById("letterbox-modal");
        if (wrap) wrap.remove();
        document.body.style.overflow = "";
    };

    /* ---------- 잠 지도 ----------
       하루의 띠를 일주일치 쌓아 겹치면 아기가 진짜로 자는 시간대가 나온다. ---- */

    function recentDays(n) {
        var ledger = loadLedger();
        var out = [];
        var base = new Date(sleepDayStart(Date.now()));
        for (var i = n - 1; i >= 0; i--) {
            var ts = base.getTime() - i * DAY;
            var d = ledger.days[sleepDayKey(ts + 60000)];
            out.push({ ts: ts, segs: d ? (d.segs || []) : null, today: i === 0 });
        }
        return out;
    }

    function sleepStats(days) {
        var totals = [], bedtimes = [], longest = 0, have = 0, wakes = [];
        /* 잠 기록 하나 안에 맘마 · 기저귀 기록이 있으면 그때 깬 것이다 (편지의 새벽 셈 dayStats 와 같다).
           ⚠️ 밤잠을 한 줄(8시 반~6시 반)로 적고 새벽 맘마를 따로 적는 집은
              '밤에 깨는 횟수 0번 · 안 깨고 잔 최장 10시간' 이 떴다. 같은 밤을 편지는 '새벽에 깬 날' 로 썼다. */
        var MIN = 60000, marks = [];
        if (days.length) {
            var from = days[0].ts, to = days[days.length - 1].ts + 2 * DAY;
            allRecords().forEach(function (r) {
                var t = Number(r && r.timestamp);
                if (t && r.type !== "sleep" && t > from && t < to) marks.push(t);
            });
            marks.sort(function (a, b) { return a - b; });
        }
        function inside(a, b) { return marks.filter(function (t) { return t > a && t < b; }); }
        days.forEach(function (x) {
            /* \u26a0\ufe0f segs 가 빈 배열인 날은 '기록 있는 날' 이 아니다.
                  그걸 세면 평균이 0 으로 깎여 '하루 평균 수면 0분' 이 뜬다. */
            if (!x.segs || !x.segs.length) return;
            have++;
            var sum = 0, bt = null;

            /* \u26a0\ufe0f 예전엔 자정을 넘은 조각을 다음날과 이어붙였다.
                  이제 하루가 새벽 4시에 시작하므로 밤잠이 애초에 안 잘린다.
                  한 조각이 곧 한 번의 잠이다. */
            x.segs.forEach(function (g) {
                sum += g[1] - g[0];
                // 안 깨고 잔 최장 — 잠 안에 남긴 기록에서 끊어 잰다. 잠든 시각은 아래에서 따로 고른다
                var a = x.ts + g[0] * MIN, b = x.ts + g[1] * MIN, prev = a;
                inside(a, b).forEach(function (t) { longest = Math.max(longest, Math.round((t - prev) / MIN)); prev = t; });
                longest = Math.max(longest, Math.round((b - prev) / MIN));
            });

            /* 밤에 몇 번 깼나 — 밤 구간(저녁 이후)의 조각 수 - 1.
               8시간을 자도 네 번 깨면 부모는 못 잔 것이다.
               총 시간보다 이 숫자가 삶을 결정한다. */
            /* ⚠️ 잠든 시각을 '저녁 이후 가장 늦게 시작한 잠' 으로 잡았다. 밤에 깼다 다시 자면(21시~1시, 1시반~6시)
                  잠드는 시간이 '새벽 1시 반' 이 됐다. → 저녁 6시 이후 시작해 1시간 반 넘게 잔 것 중 가장 이른 것.
                  (저녁 6시쯤 잠깐 조는 건 빼고, 밤중에 깬 뒤 다시 잔 것도 빼려는 것) */
            var cands = x.segs.filter(function (g) { return g[0] >= 14 * 60 && (g[1] - g[0]) >= 90; });
            if (!cands.length) cands = x.segs.filter(function (g) { return g[0] >= 13 * 60; });
            if (cands.length) bt = cands.reduce(function (a, g) { return g[0] < a[0] ? g : a; })[0];
            /* ⚠️ 아직 안 끝난 오늘까지 나눠서 '하루 평균 수면' 이 늘 낮게 나왔다
                  (저녁 8시에 6시간 54분 — 같은 때 '기록 · 통계' 창은 7시간 30분).
                  평균(잠 · 밤에 깬 횟수)은 다 지난 날로만 낸다 (statweek.js · weekly.js 와 같은 셈).
                  띠 · 겹쳐보기 · 안 깨고 잔 최장 · 잠드는 시간은 오늘 것도 본다 */
            var night = x.segs.filter(function (g) { return g[0] >= 13 * 60; });
            if (night.length && !x.today) {
                var w = night.length - 1;
                night.forEach(function (g) {
                    // 45분 안에 붙은 기록(맘마 → 기저귀)은 한 번 깬 것. 끝나기 45분 안쪽은 그 잠에서 깬 때라 따로 안 센다
                    var last = -Infinity;
                    inside(x.ts + g[0] * MIN, x.ts + g[1] * MIN - 45 * MIN).forEach(function (t) {
                        if (t - last > 45 * MIN) w++;
                        last = t;
                    });
                });
                wakes.push(w);
            }

            if (!x.today) totals.push(sum);
            if (bt !== null) bedtimes.push(bt);
        });
        var avg = function (a) {
            if (!a.length) return null;
            var t = 0; a.forEach(function (v) { t += v; });
            return Math.round(t / a.length);
        };
        return { have: have, avgTotal: avg(totals), avgBed: avg(bedtimes),
                 longest: longest, bedCount: bedtimes.length, avgWakes: avg(wakes) };
    }

    function overlay(days, slots) {
        var per = 1440 / slots;
        var counts = [], i;
        for (i = 0; i < slots; i++) counts.push(0);
        var n = 0;
        days.forEach(function (x) {
            if (!x.segs) return;
            n++;
            var mark = [];
            for (i = 0; i < slots; i++) mark.push(false);
            x.segs.forEach(function (g) {
                var a = Math.floor(Math.min(g[0], 1440) / per), b = Math.ceil(Math.min(g[1], 1440) / per);
                for (var j = a; j < b && j < slots; j++) mark[j] = true;
            });
            for (i = 0; i < slots; i++) if (mark[i]) counts[i]++;
        });
        return { counts: counts, days: n };
    }

    /* \u26a0\ufe0f mins 는 '하루 시작(새벽 4시)부터 몇 분' 이다.
          그대로 읽으면 21시에 잠든 걸 17시로 말하게 된다. */
    function hhmm(mins) {
        var abs = (mins + SLEEP_DAY_START_H * 60) % 1440;
        var h = Math.floor(abs / 60), m = Math.round(abs % 60);
        return h + "시 " + (m ? m + "분" : "정각");
    }
    /* '20시 41분 쯤' 대신 '밤 8시 40분쯤' — 10분 단위로 */
    function bedWords(mins) {
        var abs = Math.round(((mins + SLEEP_DAY_START_H * 60) % 1440) / 10) * 10 % 1440;
        var h = Math.floor(abs / 60), m = abs % 60;
        var period = h < 5 ? "새벽" : (h < 12 ? "오전" : (h < 18 ? "오후" : "밤"));
        var hh = h % 12; if (hh === 0) hh = 12;
        return period + " " + hh + "시" + (m ? " " + m + "분" : "") + "쯤";
    }
    function dur(mins) {
        var h = Math.floor(mins / 60), m = mins % 60;
        return (h ? h + "시간 " : "") + (m ? m + "분" : (h ? "" : "0분"));
    }

    function miniRibbon(segs, h) {
        var bars = "";
        if (segs) {
            segs.forEach(function (g) {
                /* 조각이 1440 을 넘을 수 있다 (밤잠이 다음날 아침까지).
                   숫자는 그대로 두고 그림만 오른쪽 끝에서 자른다. */
                var left = Math.min(g[0], 1440) / 1440 * 100;
                var w = Math.max((Math.min(g[1], 1440) - Math.min(g[0], 1440)) / 1440 * 100, 0.7);
                if (left + w > 100) w = 100 - left;
                bars += '<span style="position:absolute; left:' + left + '%; width:' + w + '%; height:100%; background-color:#7F77DD !important; border-radius:5px;"></span>';
            });
        }
        /* 띠는 새벽 4시에서 시작해 다음날 새벽 4시에 끝난다.
           밤(저녁 7시~새벽 4시)에 옅은 음영을 깔아 어디가 밤인지 보이게 한다.
           19시 = 하루 시작에서 15시간째 = 62.5% 지점부터 끝까지. */
        /* ⚠️ 밤 시간을 잠과 같은 보라로 칠해서 '칠해진 게 잠인지 밤인지' 헷갈렸다. '오늘 하루' 카드와 같은 모양으로:
              밤은 아주 옅은 회색, 6시간마다 가는 선 */
        var grid = [25, 50, 75].map(function (p) { return '<span style="position:absolute; left:' + p + '%; top:0; bottom:0; width:1px; background-color:rgba(74,65,60,0.08) !important;"></span>'; }).join("");
        return '<div style="position:relative; height:' + h + 'px; background:var(--bg-sub); border-radius:7px; overflow:hidden;">' +
               '<span style="position:absolute; left:62.5%; width:37.5%; height:100%; background-color:rgba(74,65,60,0.05) !important;"></span>' +
               grid + bars + '</div>';
    }

    window.openSleepMap = function () {
        var days = recentDays(7);
        var st = sleepStats(days);
        var name = babyName();
        var WD = ["일", "월", "화", "수", "목", "금", "토"];

        /* ⚠️ 밤 12시에 열면 '오늘' 줄에 낮잠만 있고, 9시부터 자고 있는 잠은 빠져 있었다 (홈 '오늘 하루' 띠에는 보이는데).
              지금 자는 중이면 잠든 때부터 지금까지를 오늘 줄에 그린다. 평균 · 최장에는 안 넣는다 (아직 안 끝났다) */
        var live = null;
        try {
            var ss = Number(localStorage.getItem("tosil_sleep_start")), t0 = days.length ? days[days.length - 1].ts : 0;
            if (ss > 0 && t0) {
                var la = Math.max(0, Math.round((ss - t0) / 60000)), lb = Math.round((Date.now() - t0) / 60000);
                if (lb > la && lb - la < 20 * 60) live = [la, lb];
            }
        } catch (e) {}

        var rows = "";
        days.forEach(function (x) {
            var d = new Date(x.ts), total = 0;
            var segs = x.today && live ? (x.segs || []).concat([live]) : x.segs;
            (segs || []).forEach(function (g) { total += Math.max(0, g[1] - g[0]); });
            rows +=
            '<div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">' +
                '<div style="width:46px; flex-shrink:0; font-size:11.5px; font-weight:700; color:' + (segs ? "var(--text-s)" : "var(--text-sub)") + ';">' +
                    (x.today ? '오늘' : d.getDate() + '일 ' + WD[d.getDay()]) + '</div>' +
                '<div style="flex:1;">' + miniRibbon(segs, 18) + '</div>' +
                '<div style="width:74px; flex-shrink:0; text-align:right; font-size:12px; font-weight:800; white-space:nowrap; color:' + (total ? "var(--text-m)" : "var(--text-sub)") + ';">' +
                    (total ? dur(total) : '없음') + '</div>' +
            '</div>';
        });

        var ov = overlay(days, 48);
        var band = "";
        for (var i = 0; i < 48; i++) {
            var a = ov.days ? (ov.counts[i] / ov.days) : 0;
            band += '<span style="flex:1; height:100%; background-color:rgba(127,119,221,' + (a * 0.9).toFixed(2) + ') !important;"></span>';
        }

        var summary = "";
        if (st.have < 3) {
            summary = '<div style="text-align:center; padding:26px 20px; font-size:13px; font-weight:600; color:var(--text-sub); line-height:1.7;">' +
                (st.have ? '아직 ' + st.have + '일치만 있어요' : '아직 잠 기록이 없어요') + '<br>사흘치가 모이면 무늬가 보이기 시작해요' +'</div>';
        } else {
            var cells = [];
            if (st.avgBed !== null) cells.push(["잠드는 시간", bedWords(st.avgBed)]);
            if (st.avgTotal) cells.push(["하루 평균 수면", dur(st.avgTotal)]);
            if (st.longest) cells.push(["안 깨고 잔 최장", dur(st.longest)]);
            if (st.avgWakes !== null && st.avgTotal) cells.push(["밤에 깨는 횟수", st.avgWakes + "번"]);
            /* ⚠️ 네 칸을 한 줄에 넣어서 '20시 41 / 분 쯤' 처럼 글자가 깨졌다. 두 줄 두 칸으로 */
            summary = '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:22px;">';
            cells.forEach(function (c) {
                summary += '<div style="background:var(--bg-sub); border-radius:14px; padding:14px 12px; text-align:left;">' +
                    '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-bottom:5px;">' + esc(c[0]) + '</div>' +
                    '<div style="font-size:17px; font-weight:800; color:#6C63D8; letter-spacing:-0.3px; white-space:nowrap;">' + esc(c[1]) + '</div>' +
                '</div>';
            });
            summary += '</div>';
        }

        var wrap = document.getElementById("sleepmap-modal");
        if (!wrap) {
            wrap = document.createElement("div");
            wrap.id = "sleepmap-modal";
            document.body.appendChild(wrap);
        }
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:9999; background:var(--bg-main); overflow-y:auto; -webkit-overflow-scrolling:touch;");
        wrap.innerHTML =
        '<div style="max-width:520px; margin:0 auto; padding:0 20px 60px;">' +
            // 붙어 다니던 속성은 지우고 배경색과 여백만 남긴다
            '<div style="background:var(--bg-main); padding:22px 0 16px;">' +
                '<div style="display:flex; justify-content:space-between; align-items:flex-start;">' +
                    '<div>' +
                        '<div class="serif-display" style="font-size:23px; font-weight:700; color:var(--text-title); letter-spacing:-0.5px;">' + esc(nameJ("의")) + ' 일주일 잠</div>' +
                        '<div style="font-size:13px; font-weight:600; color:var(--text-sub); margin-top:6px;">날마다 언제 잤는지, 하루에 얼마나 잤는지</div>' +
                        '<div style="font-size:11px; font-weight:600; color:var(--text-sub); margin-top:4px; opacity:0.8;">새벽 ' + SLEEP_DAY_START_H + '시를 하루의 시작으로 봐요 · 밤잠이 안 잘리게요</div>' +
                    '</div>' +
                    '<div onclick="window.closeSleepMap()" style="font-size:22px; font-weight:300; color:var(--text-sub); cursor:pointer; padding:2px 8px; line-height:1;">×</div>' +
                '</div>' +
            '</div>' +

            '<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:22px 20px; box-shadow:0 4px 14px rgba(0,0,0,0.03);">' +
                '<div style="display:flex; align-items:center; gap:12px; font-size:11.5px; font-weight:600; color:var(--text-sub); margin-bottom:14px;">' +
                    '<span style="display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:8px; border-radius:3px; background-color:#7F77DD !important;"></span>잠</span>' +
                    '<span style="display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:8px; border-radius:3px; background-color:rgba(74,65,60,0.10) !important;"></span>밤 시간</span>' +
                    '<span style="margin-left:auto;">하루 합계</span></div>' +
                rows +
                /* ⚠️ 눈금 다섯 개가 좁은 띠 아래에서 '새벽 4 / 시' 처럼 두 줄로 깨졌다. 세 개만, 한 줄로 */
                '<div style="position:relative; height:14px; font-size:10.5px; font-weight:500; color:var(--text-sub); white-space:nowrap; margin:8px 84px 0 56px;">' +
                    '<span style="position:absolute; left:0;">새벽 4시</span><span style="position:absolute; left:50%; transform:translateX(-50%);">오후 4시</span>' +
                    '<span style="position:absolute; right:0;">새벽 4시</span></div>' +

                '<div style="margin-top:26px; padding-top:22px; border-top:1px dashed var(--border);">' +
                    '<div style="font-size:12.5px; font-weight:700; color:var(--text-s); margin-bottom:6px;">겹쳐보면</div>' +
                    '<div style="font-size:11.5px; font-weight:500; color:var(--text-sub); margin-bottom:14px;">일주일을 겹쳤을 때 진한 곳이 자주 자는 시간이에요</div>' +
                    '<div style="display:flex; height:34px; border-radius:10px; overflow:hidden; background:var(--bg-sub);">' + band + '</div>' +
                    '<div style="display:flex; justify-content:space-between; font-size:10px; font-weight:500; color:var(--text-sub); white-space:nowrap; margin-top:7px;">' +
                        '<span>새벽 4시</span><span>오전 10시</span><span>오후 4시</span><span>밤 10시</span><span>새벽 4시</span></div>' +
                '</div>' +
                summary +
            '</div>' +

            '<div style="text-align:center; font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:30px; line-height:1.7;">기록이 쌓일수록 이 아이가 자는 시간이 또렷해져요</div>' +
        '</div>';
        document.body.style.overflow = "hidden";
    };

    window.closeSleepMap = function () {
        var w = document.getElementById("sleepmap-modal");
        if (w) w.remove();
        document.body.style.overflow = "";
    };

    function sleepMapEntry() {
        var days = recentDays(7);
        var n = 0;
        days.forEach(function (x) { if (x.segs) n++; });
        return '<div onclick="window.openSleepMap()" style="display:flex; justify-content:space-between; align-items:center; padding:14px 4px 20px; cursor:pointer;">' +
            '<span style="font-size:13px; font-weight:700; color:#7F77DD;">이번 주 잠 지도 ›</span>' +
            '<span style="font-size:11.5px; font-weight:600; color:var(--text-sub);">' + n + '일치 모임</span>' +
        '</div>';
    }

    /* ---------- 자리 만들기 ---------- */

    function slot(id, anchorId, where) {
        var el = document.getElementById(id);
        if (el) return el;
        var anchor = document.getElementById(anchorId);
        if (!anchor) return null;
        el = document.createElement('div');
        el.id = id;
        anchor.insertAdjacentElement(where, el);
        return el;
    }

    function render() {
        try {
            recCache = null;                       // 방금 남긴 기록까지 읽는다
            var ledger = syncLedger();
            saveTodayLetter();
            backfillLetters();

            var hero = document.getElementById('baby-dashboard');
            var heroWrap = hero ? hero.parentElement : null;
            if (heroWrap && !heroWrap.id) heroWrap.id = 'em-hero-wrap';

            var letterBox = slot('em-letter', 'em-hero-wrap', 'afterend');
            if (letterBox) letterBox.innerHTML = buildLetter(ledger);

            var countBox = slot('em-count', 'tracker-stats-container', 'afterend');
            if (countBox) countBox.innerHTML = buildParentCount(ledger);

            var mapBox = document.getElementById('em-sleepmap');
            if (mapBox) mapBox.remove();   // 진입구를 하루의 띠 카드 안으로 옳김

            var momentBox = document.getElementById('em-moment');
            if (!momentBox && countBox) {
                momentBox = document.createElement('div');
                momentBox.id = 'em-moment';
                countBox.insertAdjacentElement('afterend', momentBox);
            }
            if (momentBox) momentBox.innerHTML = buildLastMoment(ledger);

            var resumeBox = document.getElementById('em-resume');
            if (!resumeBox && momentBox) {
                resumeBox = document.createElement('div');
                resumeBox.id = 'em-resume';
                momentBox.insertAdjacentElement('afterend', resumeBox);
            }
            if (resumeBox) resumeBox.innerHTML = buildResumed(ledger);
        } catch (e) {
            console.warn('[감성 엔진]', e);
        }
    }

    /* ---------- 손글씨 폰트 ---------- */

    (function ensureFont() {
        if (document.getElementById('em-pen-font')) return;
        var link = document.createElement('link');
        link.id = 'em-pen-font';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap';
        document.head.appendChild(link);
    })();

    /* ---------- 기존 대시보드에 얹기 (원본 수정 없음) ---------- */

    var origUpdate = window.updateTrackerDashboard;
    window.updateTrackerDashboard = function () {
        var out;
        try {
            if (typeof origUpdate === 'function') out = origUpdate.apply(this, arguments);
        } finally {
            render();
        }
        return out;
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', render);
    } else {
        render();
    }
    setInterval(render, 60000);

    try { cleanStoredLetters(); } catch (e) {}
    setTimeout(function () { try { upgradeLetters(); } catch (e) {} }, 4000);
    // 로그인이 붙을 시간을 주고 맞춘다 (12시간에 한 번)
    setTimeout(function () { cloudSync(false); }, 7000);
    setTimeout(function () { cloudSync(false); }, 25000);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) setTimeout(function () { cloudSync(false); }, 1500);
    });

    /* ---------- 점검용 ----------
       콘솔에서 window.emotionDebug() 를 치면 장부 상태가 보입니다. */
    /* 잠 무늬 점검 — 하루 경계가 제대로 옮겨졌는지 눈으로 본다 */
    window.sleepDebug = function () {
        var days = recentDays(7), st = sleepStats(days);
        console.log("잠의 하루 시작: 새벽 " + SLEEP_DAY_START_H + "시");
        days.forEach(function (x) {
            var d = new Date(x.ts);
            if (!x.segs || !x.segs.length) { console.log("  " + (d.getMonth()+1) + "/" + d.getDate() + "  기록 없음"); return; }
            var sum = 0, max = 0;
            x.segs.forEach(function (g) { sum += g[1]-g[0]; if (g[1]-g[0] > max) max = g[1]-g[0]; });
            console.log("  " + (d.getMonth()+1) + "/" + d.getDate() +
                        "  총 " + dur(sum) + " · 통잠 최장 " + dur(max) + " · 조각 " + x.segs.length + "개");
            x.segs.forEach(function (g) {
                console.log("       " + hhmm(g[0]) + " ~ " + hhmm(g[1]) + "   " + dur(g[1]-g[0]) +
                            (g[1] > 1440 ? "  (다음날 아침까지)" : ""));
            });
        });
        console.log("7일 요약: 평균 " + (st.avgTotal ? dur(st.avgTotal) : "-") +
                    " · 통잠 최장 " + (st.longest ? dur(st.longest) : "-") +
                    " · 밤에 깨는 횟수 " + (st.avgWakes === null ? "-" : st.avgWakes + "번"));
    };

    window.emotionDebug = function () {
        var l = loadLedger();
        console.log('기록된 날짜 수:', Object.keys(l.days).length, '· 달별로 접은 달:', Object.keys(l.months || {}).length);
        console.log('오늘:', l.days[todayKey()]);
        console.log('마지막 순간들:', l.last);
        console.log('편지:', Object.keys(loadLetters()).length + '통 · 답장:', Object.keys(loadReplies()).length + '날');
        console.log('가족 보관함 준비:', cloudReady(),
                    '· 마지막으로 맞춘 때:', new Date(Number(localStorage.getItem('tosil_letters_pulled_at') || 0)).toLocaleString());
        return l;
    };

    /* 가족 보관함이 서버에 실제로 쓰이는지 한 번에 본다 (보안 규칙 확인용)
       콘솔에서 window.letterCloudTest() */
    window.letterCloudTest = async function () {
        if (!cloudReady()) { console.log('❌ 준비 안 됨 — 로그인 · 가족 코드 · 시터 폰 여부를 확인하세요'); return false; }
        var ref = cloudRef('letters', new Date().getFullYear());
        try {
            await window.setDoc(ref, { _check: Date.now() }, { merge: true });
            var snap = await window.getDoc(ref);
            console.log('✅ 쓰기·읽기 됨 —', ref.path, '· 이 폰 편지', Object.keys(loadLetters()).length + '통 /',
                        '서버 편지', Object.keys((snap.exists() && snap.data()) || {}).filter(function (k) { return k !== '_check'; }).length + '통');
            return true;
        } catch (e) {
            console.log('❌ 막힘 —', e.code || '', e.message || e);
            return false;
        }
    };
})();
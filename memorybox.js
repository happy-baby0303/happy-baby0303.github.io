/* ============================================================
   배냇함 — 디지털 배냇함 (memorybox.js)

   흩어져 있던 기록을 한 곳에 모아 시간순으로 세운다.
   아이가 그리울 때 들어와 꺼내보는 곳.

   기존 코드는 한 줄도 고치지 않는다.
   index.html 에서 emotion.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var DAY = 86400000;
    var WEEK = ["일", "월", "화", "수", "목", "금", "토"];

    /* ---------- 작은 도구들 ---------- */

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function babyName() {
        return localStorage.getItem("tosil_babyName") || "우리 아기";
    }

    // 서준 + 가 → 서준이가 (data.js 의 babyCall 과 같은 규칙)
    function callName(j) {
        try { if (typeof window.babyCall === "function") return window.babyCall(j || ""); } catch (e) {}
        var n = babyName(), c = n.charCodeAt(n.length - 1);
        var jong = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
        return n + (jong && n !== "우리 아기" ? "이" : "") + (j || "");
    }

    /* ⚠️ window.isPremium 은 어느 파일에도 없을 수 있다. 없으면 '무제한' 으로 봐서
          무료 회원에게 사진 한도 자물쇠가 한 번도 안 떴다. 앱 전체가 쓰는 판별을 따른다. */
    function isPlusUser() {
        try { if (typeof window.isPremium === "function") return !!window.isPremium(); } catch (e) {}
        try { if (typeof window.isPremiumUser === "function") return !!window.isPremiumUser(); } catch (e) {}
        return localStorage.getItem("tosil_plan_cache") === "premium" ||
               localStorage.getItem("tosil_is_founder") === "true" ||
               localStorage.getItem("tosil_is_master") === "true";
    }

    function birthTime() {
        var d = localStorage.getItem("tosil_startDate");
        if (!d) return null;
        var t = new Date(d + "T00:00:00").getTime();
        return isNaN(t) ? null : t;
    }

    function dayKeyOf(ts) {
        var d = new Date(ts);
        return d.getFullYear() + "-" +
               String(d.getMonth() + 1).padStart(2, "0") + "-" +
               String(d.getDate()).padStart(2, "0");
    }

    function parseKey(key) {
        var p = String(key).split("-");
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    // 그날이 D+며칠이었는지
    function ddayOf(key) {
        var b = birthTime();
        if (!b) return "";
        var diff = Math.floor((parseKey(key).getTime() - b) / DAY);
        return diff >= 0 ? "D+" + diff + "일" : "";
    }

    function readJSON(key, fallback) {
        try {
            var v = JSON.parse(localStorage.getItem(key));
            return v || fallback;
        } catch (e) { return fallback; }
    }

    // MILESTONE_DATA 는 const 라서 window 에 안 붙는다. 전역 이름으로 먼저 찾는다.
    function milestoneList() {
        var list = null;
        try { if (typeof MILESTONE_DATA !== "undefined" && MILESTONE_DATA) list = MILESTONE_DATA; } catch (e) {}
        if (!list) list = window.MILESTONE_DATA;
        return list || [];
    }

    function myTitle() {
        return (localStorage.getItem("user_role") || "mom") === "dad" ? "아빠" : "엄마";
    }

    /* ---------- 도감 날짜 ----------
       저장 형식이 섞여 있다. "2026. 08. 15", "2026-08-15", 타임스탬프,
       그리고 날짜를 모르는 옛 기록까지.
       진짜 날짜만 YYYY-MM-DD 로 돌려주고, 아니면 빈 문자열. -------- */

    function normalizeDate(v) {
        if (v == null) return "";
        var t = String(v).trim();
        var m = t.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
        if (m) return m[1] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[3]).padStart(2, "0");
        var n = Number(t);
        if (n && !isNaN(n) && n > 946684800000) return dayKeyOf(n);
        return "";
    }

    function toStoredFormat(key) { return key.replace(/-/g, ". "); }

    /* ---------- 그날의 숫자 (하루 카드 · 빌드 327) ----------
       셈은 기록 · 통계의 날짜 칸 · 홈 '오늘 하루' 와 같다:
       분유 · 유축 ml, 모유 분, 이유식 g, 기저귀 번, 잠은 그날 0~24시 안에 든 만큼 (자정을 넘긴 잠은 나눠 센다) */
    var dayNumCache = null;
    function dayNumbers() {
        if (dayNumCache) return dayNumCache;
        var out = {}, recs = readJSON("tosil_tracker_records", []);
        if (!Array.isArray(recs)) recs = [];
        function slot(k) { return out[k] || (out[k] = { milk: 0, breast: 0, food: 0, diaper: 0, sleep: 0 }); }
        recs.forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (!t) return;
            if (r.type === "sleep") {
                var e = r.endTs ? Number(r.endTs) : (Number(r.amount) ? t + Number(r.amount) * 60000 : 0);
                if (!e || e <= t || e - t > 20 * 3600000) return;          // 끝을 안 누른 잠은 세지 않는다
                var c = t;
                while (c < e) {
                    var d0 = new Date(c); d0.setHours(24, 0, 0, 0);
                    var to = Math.min(e, d0.getTime());
                    slot(dayKeyOf(c)).sleep += Math.round((to - c) / 60000);
                    c = to;
                }
                return;
            }
            var s = slot(dayKeyOf(t)), amt = Number(r.amount) || 0, sub = String(r.subType || "");
            if (r.type === "feed") {
                if (sub.indexOf("모유") > -1) s.breast += amt;
                else if (sub.indexOf("이유식") > -1 || sub.indexOf("유아식") > -1) s.food += amt;
                else s.milk += amt;
            } else if (r.type === "diaper") s.diaper++;
        });
        /* 343: 기록은 최근 500개(4주 남짓)만 남는다 — 그 전 날 · 앞부분이 잘린 날은 하루 요약(daysum.js)으로 */
        if (window.DaySum && typeof window.DaySum.all === "function") {
            var ds = window.DaySum.all(), from = window.DaySum.liveFrom();
            Object.keys(ds).forEach(function (k) {
                if (out[k] && !(from && k < from)) return;
                var v = ds[k];
                out[k] = { milk: Number(v.m) || 0, breast: Number(v.b) || 0, food: Number(v.f) || 0, diaper: Number(v.d) || 0, sleep: Number(v.s) || 0 };
            });
        }
        dayNumCache = out;
        return out;
    }
    function dayNumbersLine(key) {
        var n = dayNumbers()[key];
        if (!n) return "";
        var bits = [];
        if (n.milk > 0) bits.push("분유 " + n.milk.toLocaleString("ko-KR") + "ml");
        if (n.breast > 0) bits.push("모유 " + n.breast + "분");
        if (n.food > 0) bits.push("이유식 " + n.food + "g");
        if (n.sleep > 0) {
            var h = Math.floor(n.sleep / 60), m = n.sleep % 60;
            bits.push("잠 " + (h ? h + "시간" + (m ? " " + m + "분" : "") : m + "분"));
        }
        if (n.diaper > 0) bits.push("기저귀 " + n.diaper + "번");
        return bits.map(function (b) { return b.replace(/ /g, "\u00a0"); }).join(" · ");
    }

    function saveMilestoneDate(id, key) {
        var arr = readJSON("tosil_milestones", []);
        if (!Array.isArray(arr)) return;
        var changed = false;
        arr = arr.map(function (a) {
            if (typeof a === "string") a = { id: a, date: "" };
            // editedAt — 사람이 직접 고친 날짜라는 표시. 합칠 때 '먼저 날짜' 보다 이긴다 (milestonesync.js)
            if (a && a.id === id) { a.date = toStoredFormat(key); a.editedAt = Date.now(); changed = true; }
            return a;
        });
        if (!changed) return;
        try { localStorage.setItem("tosil_milestones", JSON.stringify(arr)); } catch (e) {}
        var alt = readJSON("tosil_milestone_dates", {});
        alt[id] = parseKey(key).getTime();
        try { localStorage.setItem("tosil_milestone_dates", JSON.stringify(alt)); } catch (e) {}
        /* ⚠️ 고친 날짜를 서버에 안 올렸다. 짝꿍 폰엔 예전 날짜가 남았고,
              다음에 합칠 때 '먼저 달성한 날' 규칙이 고친 날짜를 되돌리기도 했다. */
        if (typeof window.syncMilestonesToFirebase === "function") window.syncMilestonesToFirebase();
    }

    function dateOptionBtn(label, sub, key, id) {
        return '<div onclick="window.pickMilestoneDate(\'' + id + '\', \'' + key + '\')" style="display:flex; justify-content:space-between; align-items:center; padding:17px 18px; background:var(--bg-sub); border-radius:16px; margin-bottom:9px; cursor:pointer;">' +
            '<span style="font-size:15px; font-weight:800; color:var(--text-m);">' + label + '</span>' +
            '<span style="font-size:12.5px; font-weight:600; color:var(--text-sub);">' + sub + '</span>' +
        '</div>';
    }

    window.editMilestoneDate = function (id) {
        var list = milestoneList();
        var item = null;
        for (var i = 0; i < list.length; i++) if (list[i].id === id) { item = list[i]; break; }
        if (!item) return;

        var b = birthTime();
        var now = new Date(); now.setHours(0, 0, 0, 0);
        var opts = [["오늘", 0], ["어제", 1], ["그저께", 2], ["일주일 전", 7]].map(function (o) {
            var d = new Date(now.getTime() - o[1] * DAY);
            var key = dayKeyOf(d.getTime());
            var dd = b ? "D+" + Math.floor((d.getTime() - b) / DAY) + "일" : "";
            return dateOptionBtn(o[0], (d.getMonth() + 1) + "월 " + d.getDate() + "일  " + dd, key, id);
        }).join("");

        var minDate = b ? dayKeyOf(b) : "";
        var wrap = document.getElementById("ms-date-sheet");
        if (!wrap) {
            wrap = document.createElement("div");
            wrap.id = "ms-date-sheet";
            document.body.appendChild(wrap);
        }
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:99999; background:rgba(0,0,0,0.5); display:flex; align-items:flex-end;");
        wrap.onclick = function (e) { if (e.target === wrap) window.closeMilestoneDate(); };
        wrap.innerHTML =
        '<div onclick="event.stopPropagation()" style="width:100%; max-width:520px; margin:0 auto; background:var(--bg-card); border-radius:26px 26px 0 0; padding:26px 22px 34px;">' +
            '<div style="width:40px; height:4px; background:var(--border); border-radius:2px; margin:0 auto 22px;"></div>' +
            '<div style="font-size:11px; font-weight:800; color:var(--text-sub); letter-spacing:2px; margin-bottom:10px;">언제 있었던 일인가요</div>' +
            '<div class="serif-display" style="font-size:20px; font-weight:700; color:var(--text-title); margin-bottom:6px;">' + esc(item.title) + '</div>' +
            '<div style="font-size:13px; font-weight:500; color:var(--text-s); line-height:1.6; margin-bottom:22px; word-break:keep-all;">' + esc(item.desc || "") + '</div>' +
            opts +
            '<div style="margin-top:6px; padding:17px 18px; background:var(--bg-sub); border-radius:16px;">' +
                '<div style="font-size:13px; font-weight:800; color:var(--text-m); margin-bottom:11px;">직접 고르기</div>' +
                '<input type="date" id="ms-date-input" max="' + dayKeyOf(Date.now()) + '"' + (minDate ? ' min="' + minDate + '"' : '') + ' style="width:100%; box-sizing:border-box; padding:13px; border-radius:12px; border:1px solid var(--border); background:var(--bg-card); font-size:15px; font-weight:700; color:var(--text-m); outline:none;">' +
                '<div onclick="window.pickMilestoneDate(\'' + id + '\', document.getElementById(\'ms-date-input\').value)" style="margin-top:11px; text-align:center; padding:13px; background:#7F77DD; color:#FFF; border-radius:12px; font-size:14px; font-weight:800; cursor:pointer;">이 날로 정하기</div>' +
            '</div>' +
            '<div onclick="window.closeMilestoneDate()" style="text-align:center; margin-top:16px; font-size:13.5px; font-weight:700; color:var(--text-sub); padding:10px; cursor:pointer;">닫기</div>' +
        '</div>';
        document.body.style.overflow = "hidden";
    };

    window.pickMilestoneDate = function (id, key) {
        if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
        var b = birthTime();
        var t = parseKey(key).getTime();
        if (t > Date.now()) return;
        if (b && t < b) return;
        saveMilestoneDate(id, key);
        window.closeMilestoneDate();
        /* 도감이 열려 있을 때만 다시 그린다 — 발달 지도(develop.js)에서 날짜를 고르면 도감이 튀어나왔다 */
        var msSheet = document.getElementById("milestone-bottom-sheet");
        if (msSheet && msSheet.classList.contains("show") && typeof window.openMilestoneModal === "function") window.openMilestoneModal();
        try { window.renderMemoryBox(); } catch (e) {}
        if (typeof window.showToast === "function") {
            var d = parseKey(key);
            var dd = b ? " (D+" + Math.floor((t - b) / DAY) + "일)" : "";
            window.showToast((d.getMonth() + 1) + "월 " + d.getDate() + "일로 기록했어요" + dd);
        }
    };

    window.closeMilestoneDate = function () {
        var w = document.getElementById("ms-date-sheet");
        if (w) w.remove();
        document.body.style.overflow = "";
    };

   /* ---------- 흩어진 기록을 하루 단위로 모은다 ---------- */

    function buildTimeline() {
        var days = {};

        var touch = function (key) {
            if (!days[key]) days[key] = { key: key, milestones: [], letter: null, replies: [], growth: null, photos: [] };
            return days[key];
        };

        // 1. 첫 순간 (도감 달성일)
        var list = milestoneList();
        var findTitle = function (id) {
            for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
            return null;
        };
        var seenMs = {};
        var putMilestone = function (key, id) {
            if (!key || seenMs[id]) return;
            var item = findTitle(id);
            if (!item) return;
            seenMs[id] = 1;
            touch(key).milestones.push({ id: id, title: item.title, desc: item.desc });
        };

        var achieved = readJSON("tosil_milestones", []);
        if (Array.isArray(achieved)) {
            achieved.forEach(function (a) {
                if (a && typeof a === "object" && a.id) {
                    var key = normalizeDate(a.date);
                    if (key) putMilestone(key, a.id);
                }
            });
        }

        var msDates = readJSON("tosil_milestone_dates", {});
        Object.keys(msDates).forEach(function (id) {
            var ts = Number(msDates[id]);
            if (ts) putMilestone(dayKeyOf(ts), id);
        });

        // 2. 아기가 보낸 편지
        var letters = readJSON("tosil_letters", {});
        Object.keys(letters).forEach(function (k) {
            var l = letters[k];
            if (l && l.text) touch(k).letter = l;
        });

        // 3. 부모가 남긴 답장
        var replies = readJSON("tosil_replies", {});
        Object.keys(replies).forEach(function (k) {
            var r = replies[k];
            if (!r) return;
            ["mom", "dad"].forEach(function (slot) {
                if (r[slot] && r[slot].text) {
                    touch(k).replies.push({ who: slot === "dad" ? "아빠" : "엄마", slot: slot, text: r[slot].text });
                }
            });
        });

        // 4. 키와 몸무게
        var growth = readJSON("tosil_growth_records", []);
        growth.forEach(function (g) {
            if (!g || !g.date) return;
            if (!g.height && !g.weight) return;
            touch(g.date).growth = g;
        });

        // 5. 그날의 사진
        if (typeof window.photoDays === "function") {
            window.photoDays().forEach(function (k) {
                touch(k).photos = window.getDayPhotos(k);
            });
        }

        // 6. 문답, 한 줄, 소리, 기념일
        if (typeof window.diaryDays === "function") {
            window.diaryDays().forEach(function (k) { touch(k).mine = true; });
        }
        if (typeof window.noteDays === "function") {
            window.noteDays().forEach(function (k) { touch(k).mine = true; });
        }
        if (typeof window.voiceDays === "function") {
            window.voiceDays().forEach(function (k) { touch(k).mine = true; });
        }
        if (typeof window.anniversaryDays === "function") {
            window.anniversaryDays().forEach(function (k) { touch(k); });
        }

        // NaN 유령 데이터 차단!
        // 저장소에 찌꺼기(NaN, undefined 등)가 들어와도, YYYY-MM-DD 형식이 아니면 아예 화면에 그리지 못하게 폐기 처분합니다!
        return Object.keys(days)
            .filter(function (k) { return k && /^\d{4}-\d{2}-\d{2}$/.test(k); })
            .sort()
            .reverse()
            .map(function (k) { return days[k]; });
    }

    /* ---------- 요약 숫자 ---------- */

    function summary() {
        var letters = readJSON("tosil_letters", {});
        var b = birthTime();
        /* ⚠️ 태어난 날을 0일로 세서, 백일(태어난 날 + 99일)에 '함께한 날 99' 가 떴다.
              함께한 날은 태어난 날이 1일이다 (백일은 100번째 날). 태어나기 전이면 0 */
        var days = b ? Math.floor((Date.now() - b) / DAY) : -1;
        var together = days >= 0 ? days + 1 : 0;

        var ids = {};
        var achieved = readJSON("tosil_milestones", []);
        if (Array.isArray(achieved)) {
            achieved.forEach(function (a) {
                if (typeof a === "string") ids[a] = 1;
                else if (a && a.id) ids[a.id] = 1;
            });
        }
        Object.keys(readJSON("tosil_milestone_dates", {})).forEach(function (id) { ids[id] = 1; });

        return {
            letters: Object.keys(letters).length,
            firsts: Object.keys(ids).length,
            together: together
        };
    }

    /* ---------- 화면 조각 ---------- */

    // 부모는 달력이 아니라 개월 수로 기억한다.
    // ⚠️ 그 달 마지막 날 나이로 '생후 4개월' 이라고 적었다 — 5월 26일생이면 9월은 25일까지 3개월이라 그 달 대부분과 안 맞았다.
    //    태어난 다음 달부터는 달마다 'N개월 되는 날' 이 꼭 한 번 들어 있으니 그걸 적는다 (9월 · 4개월 되는 달)
    function monthAgeLabel(key) {
        var b = birthTime();
        if (!b) return "";
        var d = parseKey(key), bd = new Date(b);
        var n = (d.getFullYear() - bd.getFullYear()) * 12 + (d.getMonth() - bd.getMonth());
        if (n < 0) return "";
        if (n === 0) return "  ·  태어난 달";
        return "  ·  " + (n === 12 ? "돌" : n === 24 ? "두 돌" : n === 36 ? "세 돌" : n + "개월") + " 되는 달";
    }

    function statBox(num, label) {
        return '<div style="flex:1; text-align:center;">' +
            '<div class="serif-display" style="font-size:26px; font-weight:700; color:var(--text-title); letter-spacing:-1px;">' + num + '</div>' +
            '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:5px;">' + label + '</div>' +
        '</div>';
    }

    /* ---------- 오늘 담기 ----------
       사진·소리·한 줄이 각자 점선 바를 하나씩 차지하고 있었다.
       똑같이 생긴 줄이 세 개면 눈이 셋 다 안 읽는다. 한 칸에 모은다. -------- */

    /* 그림 (index.html 의 <symbol id="bn-…">) — 첫 담기 그림(firstfill.js)과 같은 결.
       ⚠️ 예전엔 📷 🎙️ ✍️ · 💌 🎙️ 💬 🏅 📖 🌙 이모지였다. 배냇함 탭이 앱의 얼굴인데 어느 앱에나 있는 그림이었다 */
    function ico(id, s) {
        return '<svg width="' + s + '" height="' + s + '" aria-hidden="true" style="display:block; margin:0 auto; color:#5B4636;"><use href="#bn-' + id + '"/></svg>';
    }

    function tile(icon, label, action, locked) {
        return '<div onclick="' + action + '" style="flex:1; padding:13px 6px; border-radius:14px; ' +
            'border:1px dashed var(--border); text-align:center; cursor:pointer;">' +
            '<div style="margin-bottom:5px; line-height:1;">' + icon + '</div>' +
            '<div style="font-size:11.5px; font-weight:800; color:var(--text-s); letter-spacing:-0.2px;">' +
                esc(label) + (locked ? ' 🔒' : '') + '</div>' +
        '</div>';
    }

    /* ---------- 이 기기에만 있는 상태 ----------
       동기화 코드가 없으면 사진·소리·한 줄·편지가 전부 이 폰에만 있다.
       폰을 바꾸거나 브라우저를 지우면 통째로 사라진다.
       '평생 앱'이라면서 이 사실을 작은 글씨로만 적어둘 수는 없다. -------- */

    function unsyncedWarning() {
        if (localStorage.getItem("family_sync_code")) return "";

        var n = 0;
        if (typeof window.photoCount === "function") n += window.photoCount();
        if (typeof window.voiceCount === "function") n += window.voiceCount();
        if (typeof window.noteCount === "function")  n += window.noteCount();
        if (n < 1) return "";                       // 담긴 게 없으면 겁줄 일도 없다

        // ⚠️ 없는 함수(openFamilySync)를 불러서 눌러도 아무 일이 없었다 — 가족 연동 창(openFamilySyncModal)을 연다
        return '<div onclick="window.openFamilySyncModal && window.openFamilySyncModal()" ' +
            'style="background:rgba(240,68,82,0.07); border:1px solid rgba(240,68,82,0.20); ' +
            'border-radius:18px; padding:15px 17px; margin-bottom:14px; cursor:pointer;">' +
            '<div style="font-size:12.5px; font-weight:800; color:#D93B48; letter-spacing:-0.3px;">' +
                '지금 담긴 ' + n + '개가 이 폰에만 있어요</div>' +
            '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:5px; line-height:1.6; word-break:keep-all;">' +
                '폰을 바꾸거나 브라우저를 정리하면 사라져요. 가족 연동을 하면 안전하게 보관돼요 ›</div>' +
        '</div>';
    }

    function todayBar() {
        var key = dayKeyOf(Date.now());
        var dd = ddayOf(key);

        var photos = (typeof window.getLoosePhotos === "function") ? window.getLoosePhotos(key).length : 0;
        var voices = (typeof window.getDayVoices === "function") ? window.getDayVoices(key).length : 0;
        var notes  = (typeof window.getDayNotes === "function")  ? window.getDayNotes(key).length  : 0;

        var pro = isPlusUser();
        var cap = (typeof window.photoCapPerDay === "function") ? window.photoCapPerDay() : 3;

        var bits = [];
        if (photos) bits.push("사진 " + photos);
        if (voices) bits.push("소리 " + voices);
        if (notes)  bits.push("한 줄 " + notes);
        var right = bits.length ? bits.join("  ·  ") : (dd || "오늘");

        var cells = "";
        if (typeof window.addDayPhoto === "function") {
            cells += tile(ico("photo", 26), "사진", "window.addDayPhoto('" + key + "')", !pro && photos >= cap);
        }
        if (typeof window.openVoiceSheet === "function") {
            cells += tile(ico("tape", 26), "소리", "window.openVoiceSheet('" + key + "')", false);
        }
        if (typeof window.openNoteSheet === "function") {
            cells += tile(ico("pencil", 26), "한 줄", "window.openNoteSheet('" + key + "')", false);
        }
        if (!cells) return "";

        return '<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:16px; margin-bottom:14px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">' +
                '<span style="font-size:13px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px;">오늘 담기</span>' +
                '<span style="font-size:11.5px; font-weight:700; color:var(--text-sub);">' + esc(right) + '</span>' +
            '</div>' +
            '<div style="display:flex; gap:8px;">' + cells + '</div>' +
        '</div>';
    }

    // 날짜 카드 바닥. 세 줄이 아니라 한 줄.
    function addRow(key) {
        var chip = function (label, action) {
            return '<span onclick="event.stopPropagation(); ' + action + '" style="flex:1; text-align:center; ' +
                'padding:9px 4px; border-radius:11px; background:var(--bg-sub); font-size:11px; font-weight:800; ' +
                'color:var(--text-sub); cursor:pointer;">＋ ' + esc(label) + '</span>';
        };
        var out = "";
        if (typeof window.addDayPhoto === "function") {
            // 무료 한도를 채웠으면 사라지는 게 아니라 잠긴 채로 남는다
            var n = (typeof window.getLoosePhotos === "function") ? window.getLoosePhotos(key).length : 0;
            var cap = (typeof window.photoCapPerDay === "function") ? window.photoCapPerDay() : 3;
            var pro = isPlusUser();
            // ⚠️ window.openUpsell 은 없는 함수라 눌러도 아무 일이 없었다. 창구(openPlus)로.
            out += (n >= cap && !pro)
                ? '<span onclick="event.stopPropagation(); window.openPlus && window.openPlus(\'photo\')" style="flex:1; text-align:center; ' +
                  'padding:9px 4px; border-radius:11px; background:rgba(185,138,46,0.10); font-size:11px; font-weight:800; ' +
                  'color:#B98A2E; cursor:pointer;">사진 · PLUS</span>'   // ⚠️ 예전엔 '🔒 사진' — 이모지 대신 PLUS 로 잠긴 칸임을 말한다
                : chip("사진", "window.addDayPhoto('" + key + "')");
        }
        if (typeof window.openVoiceSheet === "function") out += chip("소리", "window.openVoiceSheet('" + key + "')");
        if (typeof window.openNoteSheet === "function")  out += chip("한 줄", "window.openNoteSheet('" + key + "')");
        if (!out) return "";
        return '<div style="display:flex; gap:6px; margin-top:15px; padding-top:13px; border-top:1px dashed var(--border);">' + out + '</div>';
    }

    // 기록이 하나도 없는 날에도 사진은 담을 수 있어야 한다.
    function todayPhotoBar() {
        var key = dayKeyOf(Date.now());
        var n = window.getDayPhotos ? window.getDayPhotos(key).length : 0;
        var dd = ddayOf(key);
        return '<div onclick="window.addDayPhoto(\'' + key + '\')" style="display:flex; justify-content:space-between; align-items:center; padding:17px 18px; border:1px dashed var(--border); border-radius:18px; margin-bottom:14px; cursor:pointer;">' +
            '<span style="font-size:13.5px; font-weight:800; color:var(--text-m);">' +
                (n ? "오늘 사진 한 장 더 담기" : "오늘 사진 담기") + '</span>' +
            '<span style="font-size:11.5px; font-weight:600; color:var(--text-sub);">' +
                (dd ? esc(dd) : "오늘") + (n ? "  ·  " + n + "장" : "") + '</span>' +
        '</div>';
    }

    /* ---------- 보관함 ----------
       편지함·소리함·문답함·첫도감·포토북·잠무늬.
       3구에 넣으려니 소리함과 문답함이 서로 자리를 뺏었다.
       한 격자로 펴면 다 보이고, 비어 있는 칸도 초대장이 된다. -------- */

    function boxGrid(s) {
        var pro = isPlusUser();
        var vN  = (typeof window.voiceCount === "function") ? window.voiceCount() : 0;
        var dN  = (typeof window.diaryCount === "function") ? window.diaryCount() : 0;
        var lock = (typeof window.lockChip === "function") ? window.lockChip("프리미엄") : "";

        var items = [
            // ⚠️ 편지가 0통이어도 '쌓인 편지 읽기' 였다. 소리함 · 문답함처럼 개수를 말한다
            { icon: ico("mail", 30), label: "편지함", sub: s.letters ? s.letters + "통 쌓였어요" : "아직 비어 있어요",
              act: "window.openLetterBox()" },
            { icon: ico("tape", 30), label: "소리함", sub: vN ? vN + "개 담겼어요" : "아직 비어 있어요",
              act: vN ? "window.openVoiceBox()" : "window.openVoiceSheet()" },
            { icon: ico("qa", 30), label: "문답함", sub: dN ? "문답 " + dN + "개" : "아직 비어 있어요",
              act: "window.openDiaryBox && window.openDiaryBox()" },
            { icon: ico("medal", 30), label: "첫 도감", sub: milestoneSub(s),
              act: "window.openMilestoneModal && window.openMilestoneModal()" },
            { icon: ico("book", 30), label: "포토북", sub: pro ? "한 권으로 내보내기" : null,
              act: "window.exportMemoryBook && window.exportMemoryBook()" },
            /* ⚠️ 여기 '잠 무늬' 가 있었다 — 홈 '오늘 하루' 의 '일주일 잠 보기' 와 같은 화면이고 추억이 아니다.
                  홈에만 있던 봉인 편지를 이 자리로 (빌드 232 · 홈 네 칸을 숨기면서) */
            { icon: ico("seal", 30), label: "봉인 편지",
              sub: (typeof window.sealedCount === "function" && window.sealedCount()) ? window.sealedCount() + "통 잠가 뒀어요" : "미래로 보내는 편지",
              act: "window.openSealedBox && window.openSealedBox()" }
        ];

        return '<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:9px; margin-bottom:8px;">' +
            items.map(function (it) {
                return '<div onclick="' + it.act + '" style="background:var(--bg-card); border:1px solid var(--border); ' +
                    'border-radius:18px; padding:15px 8px; text-align:center; cursor:pointer;">' +
                    '<div style="margin-bottom:7px; line-height:1;">' + it.icon + '</div>' +
                    '<div style="font-size:12px; font-weight:800; color:var(--text-m); letter-spacing:-0.3px; margin-bottom:4px;">' +
                        esc(it.label) + '</div>' +
                    (it.sub === null ? lock
                        : '<div style="font-size:10px; font-weight:700; color:var(--text-sub); line-height:1.35;">' + esc(it.sub) + '</div>') +
                '</div>';
            }).join("") +
        '</div>';
    }

    // 도감에 사진이 몇 장 붙었는지. 빈자리가 곧 다음에 찍을 사진 목록이다.
    function milestoneSub(s) {
        if (typeof window.milestonePhotoCount !== "function" || !s.firsts) return "해낸 일 모아보기";
        var n = window.milestonePhotoCount();
        // ⚠️ '사진 1 / 5장' 은 무슨 뜻인지 한참 봐야 알았다 — 남은 빈칸을 바로 말한다
        /* ⚠️ 해낸 일이 넷인데 '사진은 아직 없어요' 만 보였다 — 모은 수를 앞에 */
        if (!n) return s.firsts + "개 · 사진은 아직";
        return n >= s.firsts ? s.firsts + "개 · 사진 다 채움" : s.firsts + "개 · 사진 빈칸 " + (s.firsts - n);
    }

    function shortcut(icon, title, sub, action) {
        return '<div onclick="' + action + '" style="flex:1; background:var(--bg-card); border:1px solid var(--border); border-radius:18px; padding:18px 12px; text-align:center; cursor:pointer; box-shadow:0 4px 14px rgba(0,0,0,0.03);">' +
            '<div style="font-size:22px; margin-bottom:9px;">' + icon + '</div>' +
            '<div style="font-size:13px; font-weight:800; color:var(--text-m); margin-bottom:3px;">' + title + '</div>' +
            '<div style="font-size:11px; font-weight:600; color:var(--text-sub);">' + sub + '</div>' +
        '</div>';
    }

    // 도감 도장 중 그날 기념일과 같은 일 (도감 id → 기념일 이름 · anniversaries.js)
    var SAME_AS_ANNIV = { m18: "백일", m45: "첫 번째 생일" };

    // 기념일 칸 안에 들어가는 도감 한 줄 — 제목은 기념일이 이미 말했으니 설명 · 사진 · 소리만
    function annexHTML(key, m) {
        var thumb = (typeof window.renderMilestonePhoto === "function") ? window.renderMilestonePhoto(key, m.id) : "";
        var voice = (typeof window.renderMilestoneVoice === "function") ? window.renderMilestoneVoice(m.id) : "";
        return '<div data-annex="' + esc(m.id) + '" style="display:flex; gap:12px; align-items:center; margin-top:16px; padding-top:15px; border-top:1px dashed rgba(185,138,46,0.32); text-align:left;">' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:10.5px; font-weight:800; color:#B98A2E; letter-spacing:0.5px; margin-bottom:5px;">첫 순간 도감</div>' +
                (m.desc ? '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub); line-height:1.55; word-break:keep-all;">' + esc(m.desc) + '</div>' : '') +
                voice +
            '</div>' +
            thumb +
        '</div>';
    }

    function dayCard(d) {
        var date = parseKey(d.key);
        var dday = ddayOf(d.key);
        var inner = "";

        // 기념일이 맨 위. 그날이 무슨 날이었는지가 먼저다.
        /* ⚠️ 백일 날 카드에 '기념일 · 백일' 과 '처음 해낸 일 · 백일' 이 위아래로 두 번 나왔다 (첫돌도 같다).
              같은 날 찍은 백일 · 첫돌 도장은 기념일 칸 안에 (도감 사진 · 소리 자리째) 넣고, '처음 해낸 일' 에서는 뺀다. */
        var firsts = d.milestones;
        if (typeof window.renderAnniversary === "function") {
            var attach = {}, annOn = [];
            try { annOn = window.anniversariesOn(d.key).map(function (a) { return a.label; }); } catch (e) {}
            d.milestones.forEach(function (m) {
                var lab = SAME_AS_ANNIV[m.id];
                if (lab && annOn.indexOf(lab) > -1 && !attach[lab]) attach[lab] = annexHTML(d.key, m);
            });
            var ann = window.renderAnniversary(d.key, attach);
            inner += ann;
            // 기념일 칸 안에 실제로 들어간 것만 뺀다 (못 들어갔으면 예전처럼 '처음 해낸 일' 에)
            firsts = d.milestones.filter(function (m) {
                return ann.indexOf('data-annex="' + m.id + '"') < 0;
            });
        }

        // 사진이 먼저. 배냇함을 열면 글자보다 얼굴이 먼저 나와야 한다.
        if (typeof window.renderPhotoStrip === "function") {
            inner += window.renderPhotoStrip(d.key);
        }

        // 소리는 사진 바로 아래. 얼굴 다음은 목소리다.
        if (typeof window.renderVoiceRow === "function") {
            inner += window.renderVoiceRow(d.key);
        }

        // 첫 순간 — 여러 개여도 라벨은 한 번만. 배지가 반복되면 정작 이름이 묻힌다.
        if (firsts.length) {
            var msLabel = firsts.length > 1
                ? "처음 해낸 일 " + firsts.length + "가지"
                : "처음 해낸 일";
            inner +=
            '<div style="margin-bottom:18px;">' +
                '<div style="display:inline-block; font-size:10.5px; font-weight:800; color:#7F77DD; background:rgba(127,119,221,0.12); padding:3px 9px; border-radius:8px; letter-spacing:0.5px; margin-bottom:14px;">' + esc(msLabel) + '</div>';
            firsts.forEach(function (m, i) {
                var thumb = (typeof window.renderMilestonePhoto === "function")
                    ? window.renderMilestonePhoto(d.key, m.id) : "";
                inner +=
                '<div style="display:flex; gap:11px; align-items:flex-start; ' + (i ? 'margin-top:16px;' : '') + '">' +
                    '<div style="width:5px; height:5px; border-radius:50%; background:#7F77DD; margin-top:9px; flex-shrink:0;"></div>' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div class="serif-display" style="font-size:18px; font-weight:700; color:var(--text-title); line-height:1.45; margin-bottom:4px; word-break:keep-all;">' + esc(m.title) + '</div>' +
                        (m.desc ? '<div style="font-size:12.5px; font-weight:500; color:var(--text-sub); line-height:1.6; word-break:keep-all;">' + esc(m.desc) + '</div>' : '') +
                        (typeof window.renderMilestoneVoice === "function" ? window.renderMilestoneVoice(m.id) : '') +
                    '</div>' +
                    thumb +
                '</div>';
            });
            inner += '</div>';
        }
        // 아기가 보낸 편지
        if (d.letter) {
            var line = String(d.letter.ms || d.letter.text || "").split("\n")[0];
            inner +=
            '<div onclick="window.openLetterBox()" style="margin-bottom:14px; cursor:pointer;">' +
                '<div style="font-size:10.5px; font-weight:800; color:var(--text-sub); letter-spacing:1.5px; margin-bottom:9px;">' +
                    (d.key === dayKeyOf(Date.now()) ? "오늘의 편지" : "그날의 편지") + '</div>' +
                '<div style="font-family:\'Nanum Pen Script\', cursive; font-size:20px; line-height:1.6; color:var(--text-m); letter-spacing:0.3px; word-break:keep-all;">' + esc(line) + '</div>' +
            '</div>';
        }

        // 부모가 편지함에서 남긴 한 줄은 아래 '부모의 한 줄' 자리로 옮겼다 (배냇함에서 쓴 것과 한데)

        /* 그날의 숫자 — 편지는 그날 기록으로 문장을 고르지만 숫자는 어디에도 안 남았다.
           스무 살에 꺼내 볼 때 '그날 730ml 먹고 12시간 잤다' 가 문장보다 오래 남는다 (빌드 327) */
        var nums = dayNumbersLine(d.key);
        if (nums) {
            inner +=
            '<div style="margin-top:2px; margin-bottom:4px; font-size:12px; font-weight:600; color:var(--text-sub); line-height:1.6;">' +
                (d.key === dayKeyOf(Date.now()) ? "오늘 지금까지 · " : "그날 기록 · ") + esc(nums) +
            '</div>';
        }

        // 키와 몸무게
        if (d.growth) {
            var bits = [];
            if (d.growth.height) bits.push("키 " + d.growth.height + "cm");
            if (d.growth.weight) bits.push("몸무게 " + d.growth.weight + "kg");
            inner +=
            '<div style="margin-top:12px; padding-top:12px; border-top:1px dashed var(--border); font-size:12px; font-weight:600; color:var(--text-sub);">' +
                '이날 재본 키와 몸무게 · ' + esc(bits.join("  ·  ")) +
            '</div>';
        }

        // 부부가 나눈 말
        /* ⚠️ 편지 바로 밑에 붙어 있어서, 문답이 '아기 편지 안에' 들어 있는 것처럼 보였다.
              하루 카드는 그날 남은 것(편지 · 문답 · 사진 · 소리)을 모으는 곳이다. 칸이 다르다는 걸 점선으로 나눠 보인다. */
        if (typeof window.renderDiaryRow === "function") {
            var qa = window.renderDiaryRow(d.key);
            if (qa) inner += '<div style="margin-top:16px; border-top:1px dashed var(--border);">' + qa + '</div>';
        }

        /* 부모의 한 줄은 맨 마지막. 하루를 닫는 글이다.
           ⚠️ 편지함에서 쓴 '답장' 과 여기서 쓴 '한 줄' 이 따로 놀았다 (이름도, 모양도, 자리도).
              둘 다 '그날 아이에게 남긴 한 줄' 이다. 같은 모양으로 나란히 둔다. */
        d.replies.forEach(function (r) {
            inner +=
            '<div onclick="event.stopPropagation(); window.openLetterBox && window.openLetterBox()" ' +
                'style="background:var(--bg-sub); border-radius:16px; padding:15px 17px; margin-top:14px; cursor:pointer;">' +
                '<div style="font-size:10px; font-weight:800; color:' + (r.slot === "dad" ? "#4F86E0" : "#E0705B") + '; letter-spacing:1.8px; margin-bottom:8px;">' +
                    esc(r.who) + '의 한 줄</div>' +
                '<div class="user-text" style="font-family:\'Nanum Pen Script\', cursive; font-size:17px; line-height:1.6; color:var(--text-s); word-break:keep-all; white-space:pre-wrap;">' +
                    esc(r.text) + '</div>' +
            '</div>';
        });
        if (typeof window.renderNoteRow === "function") {
            inner += window.renderNoteRow(d.key);
        }

        if (!inner) return "";

        // 그 자리에서 바로 담을 수 있게
        inner += addRow(d.key);

        return '<div data-day="' + d.key + '" style="position:relative; background:var(--bg-card); border:1px solid var(--border); border-radius:22px; padding:24px 22px; margin-bottom:16px; box-shadow:0 4px 16px rgba(0,0,0,0.03);">' +
            '<div style="position:absolute; left:-29px; top:30px; width:11px; height:11px; border-radius:50%; background:#7F77DD; border:3px solid var(--bg-main); box-shadow:0 0 0 1px rgba(127,119,221,0.25);"></div>' +
            '<div style="display:flex; align-items:baseline; gap:8px; margin-bottom:18px;">' +
                '<span class="serif-display" style="font-size:17px; font-weight:700; color:var(--text-title);">' + (date.getMonth() + 1) + '월 ' + date.getDate() + '일</span>' +
                '<span style="font-size:12px; font-weight:600; color:var(--text-sub);">' + WEEK[date.getDay()] + '요일</span>' +
                (dday ? '<span style="font-size:11px; font-weight:700; color:#7F77DD; margin-left:auto;">' + dday + '</span>' : '') +
            '</div>' +
            inner +
        '</div>';
    }

    // 연대기의 바닥. 배냇함은 여기서 시작한다.
    function birthCard() {
        var b = birthTime();
        if (!b) return "";
        var d = new Date(b);
        return '<div style="position:relative; background:rgba(127,119,221,0.06); border:1px solid rgba(127,119,221,0.18); border-radius:22px; padding:28px 22px; margin-top:6px; text-align:center;">' +
            '<div style="position:absolute; left:-29px; top:34px; width:11px; height:11px; border-radius:50%; background:#7F77DD; border:3px solid var(--bg-main);"></div>' +
            '<div style="font-size:10.5px; font-weight:800; color:#7F77DD; letter-spacing:2px; margin-bottom:12px;">D+0</div>' +
            '<div class="serif-display" style="font-size:20px; font-weight:700; color:var(--text-title); line-height:1.5; margin-bottom:8px;">' +
                esc(callName("가")) + ' 세상에 온 날</div>' +
            '<div style="font-size:13px; font-weight:600; color:var(--text-sub);">' +
                d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일</div>' +
        '</div>';
    }

    /* ---------- 연대기 서랍 ----------
       하루씩 쌓이면 1년에 카드가 이백 장이 된다.
       피드로 줄줄이 내려가면 '첫 목욕이 언제였지'를 못 찾는다.

       실제 배냇함에도 칸막이가 있다. 연도 탭, 월 칸,
       그리고 열려 있는 달 안에만 주 구분선. -------- */

    var openYear = null;      // 지금 보고 있는 연도
    var openMonth = null;     // 펼쳐둔 달 (YYYY-M)

    function ymOf(key) {
        var d = parseKey(key);
        return d.getFullYear() + "-" + (d.getMonth() + 1);
    }

    function groupTimeline(timeline) {
        var years = {};
        timeline.forEach(function (d) {
            var dt = parseKey(d.key);
            var y = dt.getFullYear(), m = dt.getMonth() + 1;
            if (!years[y]) years[y] = {};
            if (!years[y][m]) years[y][m] = [];
            years[y][m].push(d);
        });
        return years;
    }

    window.mbGoYear = function (y) {
        openYear = Number(y);
        openMonth = null;                     // 그 해에서 가장 최근 달이 열린다
        window.renderMemoryBox();
        var box = document.getElementById("mb-chronicle");
        if (box && box.scrollIntoView) box.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    /* 이달의 함(boxfill.js)에서 칸을 누르면 — 그 달을 펴고 그날 카드로 간다 */
    window.mbGoDay = function (key) {
        var p = String(key).split("-");
        if (p.length < 3) return;
        openYear = Number(p[0]);
        openMonth = openYear + "-" + Number(p[1]);
        window.renderMemoryBox();
        setTimeout(function () {
            var el = document.querySelector('[data-day="' + key + '"]') || document.getElementById("mb-m-" + openMonth);
            if (!el) return;
            if (el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.classList.add("mb-flash");
            setTimeout(function () { el.classList.remove("mb-flash"); }, 1700);
        }, 60);
    };
    /* 선반의 지난 함을 누르면 — 그 달 서랍을 편다 (닫혀 있으면 열고, 열려 있으면 그대로) */
    window.mbGoMonth = function (ym) {
        var p = String(ym).split("-");
        openYear = Number(p[0]);
        openMonth = openYear + "-" + Number(p[1]);
        window.renderMemoryBox();
        var el = document.getElementById("mb-m-" + openMonth);
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    window.mbToggleMonth = function (ym) {
        openMonth = (openMonth === ym) ? null : ym;
        window.renderMemoryBox();
        var el = document.getElementById("mb-m-" + ym);
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    // 한 달 안에서 주 구분. 카드가 적으면 오히려 방해라 넉넉할 때만 넣는다.
    function weekLabel(key) {
        var d = parseKey(key);
        var w = Math.ceil(d.getDate() / 7);
        return ["첫째 주", "둘째 주", "셋째 주", "넷째 주", "다섯째 주"][Math.min(w, 5) - 1];
    }

    function yearTabs(years, cur) {
        var list = Object.keys(years).map(Number).sort(function (a, b) { return b - a; });
        if (list.length < 2) return "";
        return '<div style="display:flex; gap:7px; margin-bottom:14px; overflow-x:auto; -webkit-overflow-scrolling:touch;">' +
            list.map(function (y) {
                var on = (y === cur);
                return '<div onclick="window.mbGoYear(' + y + ')" style="flex-shrink:0; padding:8px 15px; border-radius:12px; cursor:pointer; ' +
                    'font-size:12.5px; font-weight:800; letter-spacing:-0.2px; ' +
                    (on ? 'background:#7F77DD; color:#FFF;' : 'background:var(--bg-card); color:var(--text-s); box-shadow:inset 0 0 0 1px var(--border);') + '">' +
                    y + '년</div>';
            }).join("") +
        '</div>';
    }

    function monthStrip(months, year, cur) {
        var cells = "";
        for (var m = 1; m <= 12; m++) {
            var has = !!months[m];
            var ym = year + "-" + m;
            var on = has && (ym === cur);
            cells += '<div' + (has ? ' onclick="window.mbToggleMonth(\'' + ym + '\')"' : '') + ' ' +
                'style="flex:1; text-align:center; padding:9px 0; border-radius:10px; ' +
                'font-size:11.5px; font-weight:800; letter-spacing:-0.3px; ' +
                (on ? 'background:rgba(127,119,221,0.14); color:#7F77DD;'
                    : has ? 'color:var(--text-s); cursor:pointer;'
                          : 'color:var(--text-sub); opacity:0.32;') + '">' +
                m + '월' +
                (has ? '<div style="width:3px; height:3px; border-radius:50%; background:' + (on ? '#7F77DD' : 'var(--border)') + '; margin:3px auto 0;"></div>'
                     : '<div style="height:6px;"></div>') +
            '</div>';
        }
        return '<div style="display:flex; gap:1px; background:var(--bg-card); border:1px solid var(--border); ' +
            'border-radius:16px; padding:5px 4px; margin-bottom:20px;">' + cells + '</div>';
    }

    /* 달 줄 오른쪽 숫자 — 담긴 날만 센다. 기념일(이백일 · 첫 추석 같은 빈 칸)만 있는 달은 '기념일 N'.
       ⚠️ 빈 기념일 칸까지 세서, 막 깐 사람도 달마다 '4일 ›' 처럼 무언가 담긴 것처럼 보였다 */
    function filledDay(d) {
        return !!(d.milestones.length || d.letter || d.replies.length || d.growth || (d.photos || []).length || d.mine);
    }
    function countLabel(days) {
        var n = days.filter(filledDay).length;
        return n ? n + '일' : '기념일 ' + days.length;
    }

    function monthRow(year, m, days, isOpen, thumbs) {
        var ym = year + "-" + m;
        var age = monthAgeLabel(days[0].key);
        // 접힌 달에 사진 줄이 붙으면 밑줄은 사진 줄 아래로 내려간다
        var under = !isOpen && !thumbs;
        return '<div id="mb-m-' + ym + '" onclick="window.mbToggleMonth(\'' + ym + '\')" ' +
            'style="position:relative; display:flex; justify-content:space-between; align-items:center; ' +
            'padding:' + (thumbs && !isOpen ? '14px 2px 10px' : '14px 2px') + '; margin:' + (isOpen ? '26px 0 14px' : '0') + '; cursor:pointer;' +
            (under ? ' border-bottom:1px solid var(--border);' : '') + '">' +
            // 점 — 7px 에 테두리 3px 이면 (모든 칸이 border-box) 가운데가 1px 만 남아 보이지 않았다. 13px 로 두고 세로 줄 한가운데에
            '<div style="position:absolute; left:-29px; top:50%; margin-top:-6.5px; width:13px; height:13px; border-radius:50%; ' +
                'background:' + (isOpen ? '#7F77DD' : 'var(--border)') + '; border:3px solid var(--bg-main);"></div>' +
            '<span style="font-size:' + (isOpen ? '13.5' : '13') + 'px; font-weight:800; color:' +
                (isOpen ? 'var(--text-m)' : 'var(--text-sub)') + '; letter-spacing:-0.2px;">' +
                m + '월' + esc(age) + '</span>' +
            '<span style="font-size:11.5px; font-weight:700; color:var(--text-sub);">' +
                countLabel(days) + (isOpen ? '' : '  ›') + '</span>' +
        '</div>';
    }

    /* ---------- 접힌 달의 사진 줄 ----------
       지난달들은 '8월 · 생후 3개월   10일 ›' 처럼 글자 한 줄로만 접혀 있었다.
       사진을 모아 두는 곳인데 열어 보기 전엔 어떤 달이었는지 보이지 않았다.
       가족 앨범 앱들처럼 그달 사진을 넉 장까지 미리 보여 준다 (최근 날부터 하루 한 장 · 남은 장 수는 +N).
       누르면 그 달이 펼쳐진다. 사진이 없는 달은 예전처럼 한 줄. -------- */

    function monthThumbs(year, m, days) {
        if (typeof window.getLoosePhotos !== "function") return "";
        var picks = [], total = 0;
        days.forEach(function (d) {
            var list = [];
            try { list = window.getLoosePhotos(d.key) || []; } catch (e) {}
            total += list.length;
            if (list.length && picks.length < 4) picks.push(list[0]);
        });
        if (!picks.length) return "";
        var thumbOf = (typeof window.photoThumb === "function") ? window.photoThumb : function (p) { return p && p.url; };
        var more = total - picks.length;
        return '<div class="mb-month-thumbs" onclick="window.mbToggleMonth(\'' + year + '-' + m + '\')" ' +
            'style="display:flex; gap:6px; padding:0 2px 14px; border-bottom:1px solid var(--border); cursor:pointer;">' +
            picks.map(function (p, i) {
                var plus = (i === picks.length - 1 && more > 0);
                return '<div style="position:relative; width:56px; height:56px; border-radius:11px; overflow:hidden; ' +
                        'flex-shrink:0; background:var(--bg-sub);">' +
                    '<img src="' + esc(thumbOf(p)) + '" loading="lazy" alt="" ' +
                        'style="width:100%; height:100%; object-fit:cover; display:block;">' +
                    (plus
                        ? '<div style="position:absolute; top:0;right:0;bottom:0;left:0;inset:0; background:rgba(40,32,28,0.42); color:#FFF; ' +
                          'font-size:12.5px; font-weight:800; display:flex; align-items:center; justify-content:center;">+' + more + '</div>'
                        : '') +
                '</div>';
            }).join("") +
        '</div>';
    }

    /* ---------- 찾기 — 필터 · 검색 ----------
       하루씩 쌓이면 1년에 카드가 이백 장이다. 달 서랍만으로는
       "첫 목욕이 언제였지" · "뒤집은 날" · "아빠가 쓴 한 줄" 을 못 찾는다.
       종류로 거르고, 글자로 찾는다. 찾는 동안에는 달 서랍을 다 편다. -------- */

    var mbFilter = "all";     // all | photo | first | letter | voice | line | diary
    var mbQuery = "";         // 찾을 글자 (띄어쓰기 없앤 것)
    var mbRawQuery = "";      // 사람이 친 그대로
    var mbTimer = null;

    var FILTERS = [
        ["all", "전체"], ["photo", "사진"], ["first", "처음 해낸 일"], ["letter", "편지"],
        ["voice", "소리"], ["line", "한 줄"], ["diary", "문답"]
    ];
    function filterName(f) {
        for (var i = 0; i < FILTERS.length; i++) if (FILTERS[i][0] === f) return FILTERS[i][1];
        return "";
    }
    function norm(t) { return String(t == null ? "" : t).toLowerCase().replace(/\s+/g, ""); }

    function listOf(fnName, key) {
        try { if (typeof window[fnName] === "function") return window[fnName](key) || []; } catch (e) {}
        return [];
    }

    function dayHas(d, f) {
        if (f === "photo")  return (d.photos || []).length > 0;
        if (f === "first")  return d.milestones.length > 0;
        if (f === "letter") return !!d.letter;
        if (f === "voice")  return listOf("getDayVoices", d.key).length > 0;
        if (f === "line")   return d.replies.length > 0 || listOf("getDayNotes", d.key).length > 0;
        if (f === "diary")  return listOf("diaryOn", d.key).length > 0;
        return true;
    }

    function dayText(d) {
        var parts = [];
        d.milestones.forEach(function (m) { parts.push(m.title, m.desc); });
        if (d.letter) parts.push(d.letter.text, d.letter.ms);
        d.replies.forEach(function (r) { parts.push(r.text); });
        (d.photos || []).forEach(function (p) { if (p) parts.push(p.caption); });
        listOf("getDayNotes", d.key).forEach(function (n) { if (n) parts.push(n.text); });
        listOf("getDayVoices", d.key).forEach(function (v) { if (v) parts.push(v.caption, v.note, v.title, v.label); });
        listOf("diaryOn", d.key).forEach(function (e) { if (e) parts.push(e.q, e.husband, e.wife); });
        if (d.growth) parts.push("키 몸무게");
        if (typeof window.renderAnniversary === "function") {
            try { parts.push(String(window.renderAnniversary(d.key) || "").replace(/<[^>]+>/g, " ")); } catch (e) {}
        }
        return norm(parts.filter(Boolean).join(" "));
    }

    /* 고르는 칩 — 안 고른 칩이 크림 바탕에 거의 같은 색(--bg-sub)이라 칩으로 안 보였고, 글씨(--text-sub)도 흐렸다.
       흰 칩 + 얇은 테두리(크기는 그대로 — 안쪽 그림자) + 한 단계 진한 글씨 (빌드 237 · 해 고르기 칩도 같이) */
    function chipsHTML() {
        return FILTERS.map(function (f) {
            var on = (mbFilter === f[0]);
            return '<span onclick="window.mbSetFilter(\'' + f[0] + '\')" style="flex-shrink:0; padding:8px 13px; ' +
                'border-radius:11px; font-size:12.5px; font-weight:800; letter-spacing:-0.2px; cursor:pointer; ' +
                (on ? 'background:#7F77DD; color:#FFF;' : 'background:var(--bg-card); color:var(--text-s); box-shadow:inset 0 0 0 1px var(--border);') + '">' +
                esc(f[1]) + '</span>';
        }).join("");
    }

    function findBarHTML() {
        return '<div id="mb-find" style="margin:30px 0 0;">' +
            '<div style="position:relative;">' +
                '<input id="mb-q" type="text" enterkeyhint="search" autocomplete="off" ' +
                    'placeholder="찾아보기 · 첫 목욕, 뒤집기, 웃었다" value="' + esc(mbRawQuery) + '" ' +
                    'oninput="window.mbSearch(this.value)" ' +
                    'style="width:100%; box-sizing:border-box; padding:13px 42px 13px 16px; border-radius:14px; ' +
                    'border:1px solid var(--border); background:var(--bg-card); font-size:14px; font-weight:600; ' +
                    'color:var(--text-m); outline:none;">' +
                '<span id="mb-q-x" onclick="window.mbClearSearch()" style="position:absolute; right:10px; top:50%; ' +
                    'transform:translateY(-50%); width:24px; height:24px; line-height:24px; text-align:center; ' +
                    'border-radius:50%; background:var(--bg-sub); color:var(--text-sub); font-size:14px; cursor:pointer; ' +
                    'display:' + (mbRawQuery ? 'block' : 'none') + ';">×</span>' +
            '</div>' +
            '<div id="mb-chips" style="display:flex; gap:6px; overflow-x:auto; margin-top:10px; padding-bottom:2px; ' +
                'scrollbar-width:none; -webkit-overflow-scrolling:touch;">' + chipsHTML() + '</div>' +
        '</div>';
    }

    // 찾는 중일 때 — 달 서랍 없이, 맞는 날만 달 이름 아래에 죽 편다
    function foundHTML(timeline) {
        var list = timeline.filter(function (d) {
            if (mbFilter !== "all" && !dayHas(d, mbFilter)) return false;
            if (mbQuery && dayText(d).indexOf(mbQuery) < 0) return false;
            return true;
        });
        var label = (mbFilter !== "all" ? filterName(mbFilter) : "") +
                    (mbRawQuery ? (mbFilter !== "all" ? "  ·  " : "") + "“" + mbRawQuery + "”" : "");

        if (!list.length) {
            return '<div style="text-align:center; padding:46px 10px; font-size:13px; font-weight:700; ' +
                'color:var(--text-sub); line-height:1.8; word-break:keep-all;">' + esc(label) +
                '<br>찾는 날이 아직 없어요</div>';
        }

        var out = '<div style="font-size:12px; font-weight:800; color:var(--text-sub); margin:4px 4px 16px; ' +
            'word-break:keep-all;">' + esc(label) + '  ·  ' + list.length + '일</div>';
        var lastYm = "";
        list.forEach(function (d) {
            var dt = parseKey(d.key);
            var ym = dt.getFullYear() + "-" + (dt.getMonth() + 1);
            if (ym !== lastYm) {
                lastYm = ym;
                out += '<div style="position:relative; font-size:13px; font-weight:800; color:var(--text-m); ' +
                    'letter-spacing:-0.2px; margin:22px 2px 14px;">' +
                    '<div style="position:absolute; left:-31px; top:50%; margin-top:-6.5px; width:13px; height:13px; ' +
                        'border-radius:50%; background:#7F77DD; border:3px solid var(--bg-main);"></div>' +
                    dt.getFullYear() + '년 ' + (dt.getMonth() + 1) + '월' + esc(monthAgeLabel(d.key)) + '</div>';
            }
            out += dayCard(d);
        });
        return out;
    }

    // 평소 — 연도 탭 · 달 띠 · 달 서랍
    function drawerHTML(timeline) {
        var body = "";
        var years = groupTimeline(timeline);
        var yearList = Object.keys(years).map(Number).sort(function (a, b) { return b - a; });

        // 처음 열면 가장 최근 해의 가장 최근 달
        if (openYear === null || !years[openYear]) openYear = yearList[0];
        var months = years[openYear];
        var monthList = Object.keys(months).map(Number).sort(function (a, b) { return b - a; });
        if (!openMonth || openMonth.split("-")[0] != openYear || !months[Number(openMonth.split("-")[1])]) {
            openMonth = openYear + "-" + monthList[0];
        }

        body += yearTabs(years, openYear);
        body += monthStrip(months, openYear, openMonth);

        monthList.forEach(function (m) {
            var ym = openYear + "-" + m;
            var days = months[m];
            var isOpen = (ym === openMonth);

            var strip = isOpen ? "" : monthThumbs(openYear, m, days);
            body += monthRow(openYear, m, days, isOpen, !!strip);
            if (!isOpen) { body += strip; return; }
            // 그 달 함에 붙일 사진 — 고르는 한 줄 (boxfill.js). 엄마 · 아빠, 사진이 두 장 넘는 달만
            if (typeof window.bfCoverRow === "function") { try { body += window.bfCoverRow(openYear, m); } catch (e) {} }

            // 카드가 많을 때만 주 구분선. 적으면 오히려 방해다.
            var showWeeks = days.length >= 8;
            var lastWeek = "";
            days.forEach(function (d) {
                if (showWeeks) {
                    var w = weekLabel(d.key);
                    if (w !== lastWeek) {
                        lastWeek = w;
                        body += '<div style="position:relative; font-size:10.5px; font-weight:800; color:var(--text-sub); ' +
                            'letter-spacing:1.8px; margin:20px 4px 12px; opacity:0.75;">' +
                            '<div style="position:absolute; left:-31px; top:50%; margin-top:-4.5px; width:9px; height:9px; border-radius:50%; ' +
                                'background:var(--border); border:2px solid var(--bg-main);"></div>' +
                            esc(w) + '</div>';
                    }
                }
                body += dayCard(d);
            });
        });
        return body;
    }

    function finding() { return mbFilter !== "all" || !!mbQuery; }

    /* 담은 게 있는 날 (기념일 카드만 있는 날은 빼고 센다)
       ⚠️ 아무것도 안 담은 첫날에 '5일이 담겼어요' 가 떴다. 생후 1개월 · 50일 같은 기념일을 같이 셌다 */
    function filledDays(timeline) {
        return timeline.filter(function (d) {
            return d.mine || d.photos.length || d.milestones.length || d.letter || d.replies.length || d.growth;
        }).length;
    }

    function chronicleHTML(timeline) {
        if (!timeline.length && !birthTime()) return "";
        var filled = filledDays(timeline);
        return '<div id="mb-chronicle" style="display:flex; justify-content:space-between; align-items:baseline; margin:26px 4px 18px;">' +
                '<span style="font-size:12px; font-weight:800; color:var(--text-sub); letter-spacing:2px;">연대기</span>' +
                (filled ? '<span style="font-size:11px; font-weight:700; color:var(--text-sub); opacity:0.7;">' + filled + '일이 담겼어요</span>' : '') +
            '</div>' +
            '<div style="position:relative; padding-left:28px;">' +
                '<div style="position:absolute; left:5px; top:6px; bottom:24px; width:1px; background:var(--border);"></div>' +
                (timeline.length ? (finding() ? foundHTML(timeline) : drawerHTML(timeline)) : "") +
                (finding() ? "" : birthCard()) +
            '</div>';
    }

    // 연대기만 다시 그린다 — 검색창은 그대로 둬야 글자를 치는 중에 키보드가 안 닫힌다
    function repaintChronicle() {
        var wrap = document.getElementById("mb-chronicle-wrap");
        if (!wrap) { window.renderMemoryBox(); return; }
        wrap.innerHTML = chronicleHTML(buildTimeline());
        var chips = document.getElementById("mb-chips");
        if (chips) chips.innerHTML = chipsHTML();
        var x = document.getElementById("mb-q-x");
        if (x) x.style.display = mbRawQuery ? "block" : "none";
        if (typeof window.refreshMonthCardButtons === "function") setTimeout(window.refreshMonthCardButtons, 60);
    }

    window.mbSetFilter = function (f) {
        mbFilter = f || "all";
        repaintChronicle();
    };
    window.mbSearch = function (v) {
        mbRawQuery = String(v || "").trim().slice(0, 30);
        clearTimeout(mbTimer);
        mbTimer = setTimeout(function () {
            mbQuery = norm(mbRawQuery);
            repaintChronicle();
        }, 250);
    };
    window.mbClearSearch = function () {
        mbRawQuery = ""; mbQuery = "";
        var q = document.getElementById("mb-q");
        if (q) q.value = "";
        repaintChronicle();
    };

    /* ---------- 배냇함 그리기 ---------- */

    window.renderMemoryBox = function () {
        var box = document.getElementById("tab-memorybox");
        if (!box) return;
        dayNumCache = null;                 // 그날 숫자는 열 때마다 새로 센다 (그새 기록이 늘었을 수 있다)

        var name = babyName();
        var s = summary();
        var timeline = buildTimeline();

        var empty = !timeline.length
            ? '<div style="text-align:center; padding:70px 24px;">' +
                '<img src="./box.webp" alt="" width="104" height="81" style="display:block; width:104px; height:auto; margin:0 auto 18px; opacity:0.95;">' +
                '<div class="serif-display" style="font-size:19px; font-weight:700; color:var(--text-m); line-height:1.6; margin-bottom:12px;">아직 배냇함이 비어 있어요</div>' +
                '<div style="font-size:13px; font-weight:500; color:var(--text-sub); line-height:1.8;">' +
                    '사진 한 장이면 충분해요<br>오늘부터 하나씩 담아 보세요' +
                '</div>' +
              '</div>'
            : "";

        /* 이달의 함 (boxfill.js) — 담을수록 칸이 찬다. 담는 단추(오늘 담기)는 그 바로 아래로 */
        var fill = "";
        try { fill = (typeof window.renderBoxFill === "function") ? window.renderBoxFill() : ""; } catch (e) { console.warn("[이달의 함]", e); }

        box.innerHTML =
        '<div style="padding:0 20px 110px;">' +
            '<div style="padding:26px 0 22px;">' +
                '<div class="serif-display" style="font-size:25px; font-weight:700; color:var(--text-title); letter-spacing:-0.5px; margin-bottom:8px;">' + esc(callName("의")) + ' 배냇함</div>' +
                '<div style="font-size:13px; font-weight:600; color:var(--text-sub);">' + (filledDays(timeline) ? '간직하고 싶은 순간들을 모아 뒀어요' : '간직하고 싶은 순간을 하나씩 모아 두는 곳이에요') + '</div>' +
            '</div>' +

            fill +
            todayBar() +

            '<div style="display:flex; background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:22px 12px; margin-bottom:14px; box-shadow:0 4px 14px rgba(0,0,0,0.03);">' +
                statBox(s.together, "함께한 날") +
                '<div style="width:1px; background:var(--border);"></div>' +
                statBox(s.firsts, "처음 해낸 일") +
                '<div style="width:1px; background:var(--border);"></div>' +
                statBox(s.letters, "받은 편지") +
            '</div>' +

            (typeof window.renderNextAnniversary === "function" ? window.renderNextAnniversary() : "") +
            unsyncedWarning() +
            /* ⚠️ 봉인 편지가 없을 때도 띠가 떠서, 바로 아래 '봉인 편지' 칸과 같은 곳을 두 번 가리켰다.
                  띠는 잠가 둔 편지가 있을 때만 — 열 수 있는 편지 · 다음 편지까지 며칠을 알려 준다 */
            (typeof window.renderSealedBar === "function" && typeof window.sealedCount === "function" && window.sealedCount() ? window.renderSealedBar() : "") +

            boxGrid(s) +

            empty +
            (timeline.length >= 3 ? findBarHTML() : "") +
            '<div id="mb-chronicle-wrap">' + chronicleHTML(timeline) + '</div>' +

            (timeline.length ? '<div style="text-align:center; font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:36px; line-height:1.8;">' +
                (localStorage.getItem("family_sync_code")
                    ? '가족 연동이 되어 있어서 안전하게 보관돼요'
                    : '여기 담긴 건 이 기기에만 있어요') +
                '<br>' + esc(callName("가")) + ' 자라는 만큼 배냇함도 무거워져요' +
            '</div>' : '') +
        '</div>';
    };

    /* ---------- 탭을 열 때 다시 그린다 (원본 수정 없음) ---------- */

    var origSwitchTab = window.switchTab;
    window.switchTab = function (id, el) {
        var out;
        try {
            if (typeof origSwitchTab === "function") out = origSwitchTab.apply(this, arguments);
        } finally {
            if (id === "memorybox") {
                try { window.renderMemoryBox(); } catch (e) { console.warn("[배냇함]", e); }
            }
        }
        return out;
    };

    /* ---------- 손글씨 폰트 (혹시 없을 때 대비) ---------- */

    (function ensureFont() {
        if (document.getElementById("mb-pen-font")) return;
        var link = document.createElement("link");
        link.id = "mb-pen-font";
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap";
        document.head.appendChild(link);
    })();

    /* ---------- 점검용 ---------- */
    window.memoryBoxDebug = function () {
        var t = buildTimeline();
        console.log("배냇함에 담긴 날:", t.length + "일");
        console.log("요약:", summary());
        t.slice(0, 5).forEach(function (d) {
            console.log("  " + d.key + " → 첫순간 " + d.milestones.length + " / 편지 " + (d.letter ? 1 : 0) + " / 답장 " + d.replies.length + " / 성장 " + (d.growth ? 1 : 0));
        });
        return t;
    };
})();
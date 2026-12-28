/* ============================================================
   배냇함 — 배냇함 포토북 (photobook.js)

   서버비가 0원인 프리미엄. 브라우저에서 만들어 바로 내려받는다.
   파일도, 변환 서버도, 저장소도 안 쓴다.

   책의 순서는 이렇다.
     표지 → 태어난 날 → (시간순) 기념일·첫 순간·사진·편지 → 담긴 목소리 → 맺음

   A5 판형(1240×1754)으로 굽는다. A4 는 무겁고, 배냇함은 손에 드는 크기다.

   index.html 에서 voice.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var PW = 1240, PH = 1754;          // A5 @ 210dpi
    var MAX_PAGES = 80;                // 그 이상은 책이 아니라 로그다
    var JSPDF_CDN = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";

    var INK   = "#4A413C";
    var INK_S = "#7A6F68";
    var INK_L = "#A3958A";
    var GOLD  = "#B98A2E";
    var PAPER = "#FDFBF7";
    var LINE  = "#EBE3D9";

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
    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }
    // 서준 + 가 → 서준이가 (data.js 의 babyCall 과 같은 규칙)
    function callName(j) {
        try { if (typeof window.babyCall === "function") return window.babyCall(j || ""); } catch (e) {}
        var n = babyName(), c = n.charCodeAt(n.length - 1);
        var jong = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
        return n + (jong && n !== "우리 아기" ? "이" : "") + (j || "");
    }
    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }

    function birth() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var p = s.split("-");
        var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        return isNaN(d.getTime()) ? null : d;
    }

    /* ⚠️ 날짜가 한 가지 모양으로만 들어오지 않는다.
          도감(script.js toggleMilestone)은 "2026. 09. 11" 로 저장하고,
          아주 옛 기록은 "예전 기록 \uD83E\uDD0D" 같은 글자였다.
          그걸 "-" 로 쪼개니 Number() 가 전부 NaN 이 되고
          new Date(NaN, NaN, NaN) → NaN년 NaN월 NaN일 이 찍혔다.

          게다가 "2026. 09. 11" 은 "2026-09-08" 보다 뒤로 정렬된다(. > -).
          그래서 책의 마지막 날짜가 도감 키로 잡히고,
          dday() 가 빈 값을 내서 맺음말이 "여기까지가 0일입니다" 가 됐다.

          들어오는 모양을 여기서 전부 한 줄로 편다. */

    function normKey(v) {
        if (v == null) return null;
        if (v instanceof Date) {
            if (isNaN(v.getTime())) return null;
            return v.getFullYear() + "-" +
                   String(v.getMonth() + 1).padStart(2, "0") + "-" +
                   String(v.getDate()).padStart(2, "0");
        }
        if (typeof v === "number") {
            var dn = new Date(v);
            return isNaN(dn.getTime()) ? null : normKey(dn);
        }
        var t = String(v).trim();
        if (!t) return null;

        // 숫자만 있으면 밀리초 시각으로 본다
        if (/^\d{10,}$/.test(t)) return normKey(Number(t));

        // 2026-09-11 / 2026. 09. 11 / 2026.9.11 / 2026/9/11 / 2026년 9월 11일
        var m = t.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
        if (!m) return null;

        var y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
        if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;

        return y + "-" + String(mo).padStart(2, "0") + "-" + String(da).padStart(2, "0");
    }

    function fromKey(k) {
        var key = normKey(k);
        if (!key) return null;
        var p = key.split("-");
        var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        return isNaN(d.getTime()) ? null : d;
    }

    function pretty(k) {
        var d = fromKey(k);
        if (!d) return "";                 // 모르면 아무 말도 안 한다. NaN 은 절대 안 찍는다.
        return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일";
    }

    function ddayNum(k) {
        var b = birth(), d = fromKey(k);
        if (!b || !d) return null;
        var n = Math.floor((d.getTime() - b.getTime()) / 86400000);
        return n >= 0 ? n : null;
    }

    function dday(k) {
        var n = ddayNum(k);
        return n === null ? "" : ("D+" + n);
    }

    function milestoneList() {
        var l = null;
        try { if (typeof MILESTONE_DATA !== "undefined" && MILESTONE_DATA) l = MILESTONE_DATA; } catch (e) {}
        return l || window.MILESTONE_DATA || [];
    }

    function msItem(id) {
        return milestoneList().filter(function (m) { return m.id === id; })[0] || null;
    }

    /* ---------- 사진을 데이터로 ----------
       html2canvas 에 URL 을 그냥 넘기면 페이지마다 다시 받아오고
       한 장이라도 늦으면 빈칸으로 굳는다. 미리 다 데이터로 바꿔둔다. -------- */

    function toDataUrl(src, maxSide) {
        return new Promise(function (res) {
            if (!src) return res(null);
            var img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = function () {
                try {
                    var w = img.naturalWidth, h = img.naturalHeight;
                    var k = Math.min(1, (maxSide || 1000) / Math.max(w, h));
                    var c = document.createElement("canvas");
                    c.width = Math.round(w * k); c.height = Math.round(h * k);
                    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                    res(c.toDataURL("image/jpeg", 0.86));
                } catch (e) { res(null); }
            };
            img.onerror = function () { res(null); };
            img.src = src;
        });
    }

    async function photoData(p) {
        if (typeof window.getCachedPhotoData === "function") {
            try {
                var c = await window.getCachedPhotoData(p.id);
                if (c) { var d = await toDataUrl(c, 1400); if (d) return d; }
            } catch (e) {}
        }
        return await toDataUrl(p.url, 1400);   // 도감 사진이 1600px 이라 책에서도 살린다
    }

    /* ---------- 재료 모으기 ---------- */

    function collect() {
        var days = {};

        /* ⚠️ 들어오는 키를 여기서 전부 편다.
              날짜로 못 읽는 키는 아예 안 받는다. 받으면 NaN 쪽이 생긴다. */
        var touch = function (k) {
            var key = normKey(k);
            if (!key) return null;
            if (!days[key]) days[key] = { key: key, ms: [], photos: [], letter: null, anni: [], diary: [] };
            return days[key];
        };

        // 사진
        if (typeof window.photoDays === "function") {
            window.photoDays().forEach(function (k) {
                var t = touch(k);
                if (t) t.photos = window.getDayPhotos(k) || [];
            });
        }

        // 처음 해낸 일
        var msDates = {};
        try { msDates = JSON.parse(localStorage.getItem("tosil_milestone_dates")) || {}; } catch (e) {}

        var raw = [];
        try { raw = JSON.parse(localStorage.getItem("tosil_milestones")) || []; } catch (e) {}
        raw.forEach(function (a) {
            var id = typeof a === "string" ? a : (a && a.id);
            if (!id) return;

            /* 날짜를 세 번 찾아본다.
                 ① 도감이 적어둔 날짜
                 ② 예전 버전이 남긴 밀리초 시각
               둘 다 못 읽으면 책에 넣지 않는다.
               날짜 없는 기록을 억지로 끼우면 엉뚱한 날에 박힌다. */
            var date = normKey(a && a.date) || normKey(msDates[id]);
            if (!date) return;

            var it = msItem(id);
            var t = touch(date);
            if (it && t) t.ms.push({ id: id, title: it.title, desc: it.desc });
        });

        /* ⚠️ 부부 문답은 이 책에 넣지 않는다.
              이건 아이의 배냇함이고, 문답은 부부 둘의 책이다.
              성격이 다르고, 따로 묶어서 팔 물건이다.
              (diaryPage 는 그 책을 만들 때 그대로 쓴다) */

        // 편지 — 전부 넣으면 책이 아니라 일지가 된다.
        // 사진이나 첫 순간이 있는 날은 그날 편지를, 그 외에는 달마다 한 통만.
        var letters = {};
        try { letters = JSON.parse(localStorage.getItem("tosil_letters")) || {}; } catch (e) {}
        var monthTaken = {};
        Object.keys(letters).sort().forEach(function (k) {
            var key = normKey(k);
            if (!key) return;
            var d = days[key];
            var rich = d && (d.photos.length || d.ms.length);
            var ym = key.slice(0, 7);
            if (rich || !monthTaken[ym]) {
                var t = touch(key);
                if (t) { t.letter = letters[k]; if (!rich) monthTaken[ym] = 1; }
            }
        });

        // 기념일 (큰 것만)
        if (typeof window.anniversaryDays === "function") {
            window.anniversaryDays().forEach(function (k) {
                var list = (window.anniversariesOn(k) || []).filter(function (a) { return a.tier === 1; });
                var t = list.length ? touch(k) : null;
                if (t) t.anni = list;
            });
        }

        /* 엄마·아빠의 한 줄 — 편지함 답장과 배냇함 한 줄을 같이. 그날 첫 장, 편지 밑에 붙는다.
           한 쪽에 두 줄까지, 한 줄은 100자까지 (넘치면 종이 밖으로 잘린다) */
        var replies = {};
        try { replies = JSON.parse(localStorage.getItem("tosil_replies")) || {}; } catch (e) {}
        var cut = function (t) { t = String(t || ""); return t.length > 100 ? t.slice(0, 99) + "…" : t; };
        Object.keys(days).forEach(function (k) {
            var out = [], r = replies[k] || {};
            if (r.mom && r.mom.text) out.push({ who: "엄마", text: cut(r.mom.text) });
            if (r.dad && r.dad.text) out.push({ who: "아빠", text: cut(r.dad.text) });
            if (typeof window.getDayNotes === "function") {
                (window.getDayNotes(k) || []).forEach(function (n) {
                    if (n && n.text) out.push({ who: n.who || "", text: cut(n.text) });
                });
            }
            days[k].lines = out.slice(0, 2);
        });

        return Object.keys(days).sort().map(function (k) { return days[k]; });
    }

    /* ---------- 페이지 판 ---------- */

    function shell(inner, folio) {
        return '<div style="width:' + PW + 'px; height:' + PH + 'px; background:' + PAPER + '; ' +
            'box-sizing:border-box; padding:120px 100px; position:relative; ' +
            'font-family:\'Pretendard\',sans-serif; color:' + INK + '; overflow:hidden;">' +
            inner +
            (folio ? '<div style="position:absolute; left:0; right:0; bottom:64px; text-align:center; ' +
                'font-size:19px; font-weight:600; color:' + INK_L + '; letter-spacing:2px;">' + esc(folio) + '</div>' : '') +
        '</div>';
    }

    function coverPage(cov, span) {
        return '<div style="width:' + PW + 'px; height:' + PH + 'px; background:linear-gradient(170deg,#FFFFFF 0%,' + PAPER + ' 55%,#F6EFE2 100%); ' +
            'box-sizing:border-box; padding:198px 100px 130px; display:flex; flex-direction:column; align-items:center; ' +
            'font-family:\'Pretendard\',sans-serif; text-align:center;">' +

            /* ⚠️ 표지 맨 위에 'MEMORY BOX' 가 있었다. 바로 아래 '○○의 배냇함' 을 영어로 한 번 더 적은 것이라 뺐다.
               그 줄(글자 24 + 여백 44)만큼 위 여백을 130 → 198 로 늘려서 동그라미와 이름은 원래 자리에 둔다 */

            (cov ? '<div style="width:640px; height:640px; border-radius:50%; overflow:hidden; background:#F1ECE8; margin-bottom:56px;">' +
                       '<img src="' + cov + '" style="width:100%; height:100%; object-fit:cover; display:block;">' +
                   '</div>'
                 : '<div style="width:1px; height:180px; background:' + LINE + '; margin-bottom:56px;"></div>') +

            '<div style="font-family:\'Gowun Batang\',serif; font-size:76px; font-weight:700; color:' + INK + '; letter-spacing:-3px; line-height:1.25;">' +
                esc(nameJ("의")) + '<br>배냇함</div>' +

            '<div style="font-size:24px; font-weight:500; color:' + INK_S + '; margin-top:38px; letter-spacing:-0.5px;">' + esc(span) + '</div>' +

            '<div style="margin-top:auto; font-size:19px; font-weight:600; color:' + INK_L + '; letter-spacing:3px;">배냇함</div>' +
        '</div>';
    }

    function openingPage() {
        var b = birth();
        var when = b ? (b.getFullYear() + "년 " + (b.getMonth() + 1) + "월 " + b.getDate() + "일") : "";
        return shell(
            '<div style="height:100%; display:flex; flex-direction:column; justify-content:center; text-align:center;">' +
                '<div style="font-size:19px; font-weight:800; color:' + GOLD + '; letter-spacing:6px; margin-bottom:40px;">D + 0</div>' +
                '<div style="font-family:\'Gowun Batang\',serif; font-size:54px; font-weight:700; letter-spacing:-2px; line-height:1.4;">' +
                    esc(callName("가")) + '<br>세상에 온 날</div>' +
                '<div style="font-size:25px; font-weight:500; color:' + INK_S + '; margin-top:34px;">' + esc(when) + '</div>' +
                '<div style="width:1px; height:120px; background:' + LINE + '; margin:56px auto 0;"></div>' +
                '<div style="font-size:22px; font-weight:400; color:' + INK_L + '; margin-top:48px; line-height:1.9;">' +
                    '여기서부터<br>하루씩 쌓인 기록입니다</div>' +
            '</div>', ""
        );
    }

    function anniPage(a, key, folio) {
        return shell(
            '<div style="height:100%; display:flex; flex-direction:column; justify-content:center; text-align:center;">' +
                '<div style="font-size:17px; font-weight:800; color:' + GOLD + '; letter-spacing:6px; margin-bottom:36px;">기념일</div>' +
                '<div style="font-family:\'Gowun Batang\',serif; font-size:64px; font-weight:700; letter-spacing:-2px;">' + esc(a.label) + '</div>' +
                (a.sub ? '<div style="font-size:24px; font-weight:400; color:' + INK_S + '; margin-top:28px; line-height:1.8;">' + esc(a.sub) + '</div>' : '') +
                '<div style="font-size:20px; font-weight:600; color:' + INK_L + '; margin-top:44px;">' + esc(pretty(key)) + '  ·  ' + esc(dday(key)) + '</div>' +
            '</div>', folio
        );
    }

    function scenePage(o, folio) {
        // o = { img, kicker, title, desc, note, key }
        return shell(
            '<div style="height:100%; display:flex; flex-direction:column;">' +
                (o.kicker ? '<div style="font-size:16px; font-weight:800; color:' + GOLD + '; letter-spacing:5px; margin-bottom:26px;">' + esc(o.kicker) + '</div>' : '') +

                (o.img ? '<div style="width:100%; height:790px; overflow:hidden; background:' + PAPER + '; ' +
                            'display:flex; align-items:center; justify-content:center;">' +
                            '<img src="' + o.img + '" style="max-width:100%; max-height:100%; object-fit:contain; ' +
                                'display:block; box-shadow:0 3px 16px rgba(96,78,60,0.13);">' +
                         '</div>' : '') +

                '<div style="margin-top:' + (o.img ? 52 : 0) + 'px;">' +
                    (o.title ? '<div style="font-family:\'Gowun Batang\',serif; font-size:46px; font-weight:700; letter-spacing:-2px; line-height:1.35; word-break:keep-all;">' + esc(o.title) + '</div>' : '') +
                    (o.desc ? '<div style="font-size:23px; font-weight:400; color:' + INK_S + '; margin-top:20px; line-height:1.75; word-break:keep-all;">' + esc(o.desc) + '</div>' : '') +
                    (o.note ? '<div style="font-family:\'Nanum Pen Script\',cursive; font-size:38px; color:' + INK_S + '; margin-top:30px; line-height:1.5; word-break:keep-all;">' + esc(o.note) + '</div>' : '') +
                '</div>' +

                '<div style="margin-top:auto; padding-top:34px; border-top:1px solid ' + LINE + '; display:flex; justify-content:space-between; font-size:19px; font-weight:600; color:' + INK_L + ';">' +
                    '<span>' + esc(pretty(o.key)) + '</span><span>' + esc(dday(o.key)) + '</span>' +
                '</div>' +
            '</div>', folio
        );
    }

    /* ==========================================================
       하루를 한 장에 \u2014 사진 + 그날 편지 + 그날 숫자
       ----------------------------------------------------------
       \u26a0\ufe0f 예전엔 같은 날인데 사진 쪽과 편지 쪽이 따로 만들어졌다.
          사진 쪽은 사진만, 편지 쪽은 글만 있어서
          42쪽 중 절반이 거의 빈 종이였다. 인쇄하면 종이가 그만큼 낭비된다.

       \u26a0\ufe0f 사진을 object-fit:cover 로 높이 790px 에 욱여넣고 있었다.
          세로 사진은 위아래가 잘리고 가로 사진은 옆으로 늘어났다.
          contain 으로 바꿔 원본 비율을 지킨다. 남는 자리는 여백으로 둔다.

       \u26a0\ufe0f 글 길이에 따라 사진 높이를 바꾼다.
          글이 짧은 날은 사진을 크게, 긴 날은 작게. 어느 쪽도 넘치지 않는다.
       ---------------------------------------------------------- */

    function statLine(l) {
        var stat = [];
        if (!l) return stat;
        if (l.milk) stat.push("수유 " + l.milk + "ml");
        if (l.breastMins) stat.push("모유 " + l.breastMins + "분");
        if (l.sleepMins) {
            var h = Math.floor(l.sleepMins / 60), m = l.sleepMins % 60;
            stat.push("수면 " + (h ? h + "시간 " : "") + (m ? m + "분" : ""));
        }
        if (l.dawn) stat.push("새벽 " + l.dawn + "번");
        return stat;
    }

    function dayPage(o, folio) {
        // o = { key, img, caption, kicker, title, desc, letter }
        var l = o.letter || null;
        var text = l ? String(l.text || "") : "";
        var lines = (o.lines && o.lines.length) ? o.lines : [];
        var chars = text.length + String(o.desc || "").length + String(o.caption || "").length +
                    lines.reduce(function (n, x) { return n + String(x.text || "").length; }, 0);

        /* 글 길이로 사진 크기의 '상한' 을 정한다. 종이 높이는 shell 이 잡아준다.
           ⚠️ 글이 한 줄(사진 설명)뿐인 날도 사진을 820px 에 묶어서 세로 사진 밑이 40% 비었다.
              글이 짧을수록 사진을 키운다 (위아래 머리 · 바닥 줄을 빼고 남는 자리 1,370px 안에서). */
        var hasText = !!(o.title || o.desc || o.caption || text || (l && l.ms) || lines.length);
        var imgH = 820;
        if (chars > 520) imgH = 400;
        else if (chars > 320) imgH = 480;
        else if (chars > 180) imgH = 620;
        else if (chars > 80) imgH = 720;
        else if (chars > 40) imgH = 940;
        else imgH = 1080;
        /* ⚠️ 글이 한 줄도 없는 날(사진만 있는 날)은 사진 밑이 통째로 빈 종이였다. 남은 자리를 전부 사진에 */
        if (!hasText) imgH = 1300;

        /* ⚠️ 사진 없는 날(첫 순간만 · 편지만)은 글이 종이 맨 위에 붙고 아래 80% 가 빈 종이였다.
              돈 받고 파는 책에서 그건 덜 만든 쪽으로 보인다. 사진이 없으면 글을 크게 쓴다.
           ⚠️ 가로 사진은 사진 칸(세로 1,080px) 가운데에 떠서, 사진과 설명 사이가 한 뼘씩 벌어졌다.
              사진 칸을 없애고 사진 자체에 상한을 준다. 사진 + 글을 한 덩어리로 묶어 종이 가운데에 놓는다. */
        var bare = !o.img;

        var stat = statLine(l);

        return shell(
            '<div style="height:100%; display:flex; flex-direction:column;">' +

                '<div style="font-size:16px; font-weight:800; color:' + GOLD + '; ' +
                    'letter-spacing:5px; margin-bottom:12px;">' + esc(o.kicker || "그날") + '</div>' +
                '<div style="font-size:21px; font-weight:600; color:' + INK_L + '; ' +
                    'margin-bottom:34px;">' + esc(pretty(o.key)) + '  ·  ' + esc(dday(o.key)) + '</div>' +

                '<div style="flex:1; min-height:0; display:flex; flex-direction:column; justify-content:center;' +
                    (bare ? ' padding:0 10px 70px;' : ' padding-bottom:24px;') + '">' +

                /* ⚠️ 사진 칸 바탕이 #F7F4F1 이었다. 종이색(#FDFBF7)과 달라서
                      세로 사진 양옆에 회색 띠가 그어진 것처럼 보였다.
                      사진 자체에 아주 옅은 그림자를 준다. 상자 안에 갇힌 그림이 아니라 종이에 놓인 인화지로 보이게. */
                (o.img
                    ? '<div style="width:100%; display:flex; justify-content:center; flex-shrink:0;">' +
                          '<img src="' + o.img + '" style="max-width:100%; max-height:' + imgH + 'px; ' +
                              'width:auto; height:auto; object-fit:contain; display:block; ' +
                              'box-shadow:0 3px 16px rgba(96,78,60,0.13);">' +
                      '</div>'
                    : '') +

                '<div style="' + (o.img && hasText ? 'margin-top:40px;' : '') + '">' +
                    (o.title ? '<div style="font-family:\'Gowun Batang\',serif; font-size:' + (bare ? 60 : 46) + 'px; ' +
                        'font-weight:700; letter-spacing:-2px; line-height:1.35; ' +
                        'word-break:keep-all; margin-bottom:' + (bare ? 24 : 18) + 'px;">' + esc(o.title) + '</div>' : '') +

                    (o.desc ? '<div style="font-size:' + (bare ? 27 : 23) + 'px; font-weight:400; color:' + INK_S + '; ' +
                        'line-height:1.75; word-break:keep-all; margin-bottom:' + (bare ? 40 : 18) + 'px;">' +
                        esc(o.desc) + '</div>' : '') +

                    (o.caption ? '<div style="font-family:\'Nanum Pen Script\',cursive; ' +
                        'font-size:36px; color:' + INK_S + '; line-height:1.5; ' +
                        'word-break:keep-all; margin-bottom:18px;">' + esc(o.caption) + '</div>' : '') +

                    (text ? '<div style="font-family:\'Nanum Pen Script\',cursive; ' +
                        'font-size:' + (chars > 320 ? 38 : (bare ? 52 : 44)) + 'px; color:' + INK + '; ' +
                        'line-height:1.7; white-space:pre-wrap; word-break:keep-all;">' +
                        esc(text) + '</div>' : '') +

                    (l && l.ms ? '<div style="font-family:\'Nanum Pen Script\',cursive; font-size:40px; ' +
                        'color:' + GOLD + '; margin-top:26px; line-height:1.6;">' + esc(l.ms) + '</div>' : '') +

                    /* 엄마·아빠의 한 줄 — 아기 편지 밑에, 조금 작게 */
                    (lines.length ? '<div style="margin-top:26px; padding-top:20px; border-top:1px dashed ' + LINE + ';">' +
                        lines.map(function (x) {
                            return '<div style="font-family:\'Nanum Pen Script\',cursive; font-size:32px; color:' + INK_S + '; ' +
                                'line-height:1.5; word-break:keep-all; margin-bottom:8px;">' +
                                (x.who ? '<span style="font-family:\'Pretendard\',sans-serif; font-size:16px; font-weight:800; ' +
                                    'color:' + INK_L + '; letter-spacing:2px; margin-right:12px;">' + esc(x.who) + '</span>' : '') +
                                esc(x.text) + '</div>';
                        }).join("") + '</div>' : '') +
                '</div>' +
                '</div>' +

                '<div style="padding-top:30px; border-top:1px solid ' + LINE + '; ' +
                    'display:flex; justify-content:space-between; align-items:center; ' +
                    'font-size:19px; font-weight:600; color:' + INK_L + '; letter-spacing:0.5px;">' +
                    '<span>' + esc(stat.join("   ·   ")) + '</span>' +
                    '<span>' + esc(dday(o.key)) + '</span>' +
                '</div>' +
            '</div>', folio
        );
    }

    function letterPage(l, key, folio) {
        var stat = [];
        if (l.milk) stat.push("수유 " + l.milk + "ml");
        if (l.breastMins) stat.push("모유 " + l.breastMins + "분");
        if (l.sleepMins) {
            var h = Math.floor(l.sleepMins / 60), m = l.sleepMins % 60;
            stat.push("수면 " + (h ? h + "시간 " : "") + (m ? m + "분" : ""));
        }
        if (l.dawn) stat.push("새벽 " + l.dawn + "번");

        return shell(
            '<div style="height:100%; display:flex; flex-direction:column;">' +
                '<div style="font-size:16px; font-weight:800; color:' + GOLD + '; letter-spacing:5px; margin-bottom:14px;">그날의 편지</div>' +
                '<div style="font-size:21px; font-weight:600; color:' + INK_L + '; margin-bottom:46px;">' + esc(pretty(key)) + '  ·  ' + esc(dday(key)) + '</div>' +

                '<div style="font-family:\'Nanum Pen Script\',cursive; font-size:46px; color:' + INK + '; line-height:1.75; white-space:pre-wrap; word-break:keep-all;">' +
                    esc(l.text || "") + '</div>' +

                (l.ms ? '<div style="font-family:\'Nanum Pen Script\',cursive; font-size:42px; color:' + GOLD + '; margin-top:30px; line-height:1.6;">' + esc(l.ms) + '</div>' : '') +

                (stat.length ? '<div style="margin-top:auto; padding-top:34px; border-top:1px solid ' + LINE + '; font-size:19px; font-weight:600; color:' + INK_L + '; letter-spacing:0.5px;">' +
                    esc(stat.join("   ·   ")) + '</div>' : '') +
            '</div>', folio
        );
    }

    function voicePage(list, folio, more) {
        /* ⚠️ 소리가 한두 개면 종이 위쪽에 한 줄 놓이고 나머지 4분의 3이 비었다. 적으면 가운데로, 파형도 크게 */
        var few = list.length <= 3;
        var rows = list.map(function (v) {
            var wave = (typeof window.renderWave === "function" && v.peaks)
                ? window.renderWave(v.peaks, { w: 900, h: few ? 130 : 74, color: "#C69A3C", gap: 2.2, min: 3 })
                : "";
            return '<div style="padding:26px 0; border-bottom:1px solid ' + LINE + ';">' +
                '<div style="display:flex; align-items:baseline; gap:16px; margin-bottom:' + (wave ? 14 : 0) + 'px;">' +
                    '<span style="flex:1; font-size:26px; font-weight:600;">' + esc(v.label) + '</span>' +
                    '<span style="font-size:19px; font-weight:600; color:' + INK_L + ';">' + esc(v.when) + '  ·  ' + v.sec + '초</span>' +
                '</div>' +
                wave +
            '</div>';
        }).join("");

        return shell(
            '<div style="height:100%; display:flex; flex-direction:column;' + (few ? ' justify-content:center; padding-bottom:90px; box-sizing:border-box;' : '') + '">' +
                '<div style="font-size:16px; font-weight:800; color:' + GOLD + '; letter-spacing:5px; margin-bottom:14px;">담긴 목소리</div>' +
                '<div style="font-family:\'Gowun Batang\',serif; font-size:44px; font-weight:700; letter-spacing:-2px; margin-bottom:36px;">' +
                    '소리의 모양</div>' +
                '<div>' + rows + '</div>' +
                (more ? '' : '<div style="margin-top:40px; font-size:22px; font-weight:400; color:' + INK_S + '; line-height:1.8;">' +
                    '소리는 종이에 담기지 않지만,<br>그 모양은 이렇게 남길 수 있습니다.</div>') +
            '</div>', folio
        );
    }

    function diaryPage(e, folio) {
        return shell(
            '<div style="height:100%; display:flex; flex-direction:column;">' +
                '<div style="font-size:16px; font-weight:800; color:' + GOLD + '; letter-spacing:5px; margin-bottom:26px;">우리의 문답</div>' +
                '<div style="font-family:\'Gowun Batang\',serif; font-size:38px; font-weight:700; letter-spacing:-1.5px; line-height:1.5; word-break:keep-all;">' +
                    esc(e.q) + '</div>' +
                '<div style="width:1px; height:60px; background:' + LINE + '; margin:44px 0;"></div>' +

                '<div style="font-size:17px; font-weight:800; color:' + GOLD + '; letter-spacing:3px; margin-bottom:14px;">아빠</div>' +
                '<div style="font-size:24px; font-weight:400; color:' + INK_S + '; line-height:1.8; word-break:keep-all; white-space:pre-wrap;">' + esc(e.husband) + '</div>' +

                '<div style="font-size:17px; font-weight:800; color:' + GOLD + '; letter-spacing:3px; margin:38px 0 14px;">엄마</div>' +
                '<div style="font-size:24px; font-weight:400; color:' + INK_S + '; line-height:1.8; word-break:keep-all; white-space:pre-wrap;">' + esc(e.wife) + '</div>' +

                '<div style="margin-top:auto; padding-top:34px; border-top:1px solid ' + LINE + '; display:flex; justify-content:space-between; font-size:19px; font-weight:600; color:' + INK_L + ';">' +
                    '<span>문답 ' + e.day + '일차</span><span>' + esc(pretty(e.key)) + '</span>' +
                '</div>' +
            '</div>', folio
        );
    }

    /* ==========================================================
       같은 날 사진 여러 장을 한 쪽에 — 두 장 · 세 장 · 네 장
       ----------------------------------------------------------
       ⚠️ 같은 날 찍은 사진도 한 장에 한 쪽씩 썼다. 하루에 다섯 장이면 다섯 쪽.
          인쇄 포토북들처럼 그날 사진을 한 쪽에 모은다 (넉 장까지).
          · 두 장: 나란히 (둘 다 가로 사진이면 위아래로)
          · 세 장: 위에 크게 한 장 + 아래 두 장
          · 네 장: 두 장씩 두 줄
          사진은 자르지 않는다 (contain) — 칸 가운데에 인화지처럼 놓는다.
       ---------------------------------------------------------- */

    function gridPage(o, folio) {
        var it = o.items || [], n = it.length;
        var W = 1040, GAP = 36, AREA = 1300;

        /* 사진 설명은 사진 바로 밑에 붙는다 (칸 바닥에 따로 떨어지면 어느 사진 말인지 모른다) */
        function cell(x, w, h) {
            var capH = x.caption ? 56 : 0;
            return '<div style="width:' + Math.floor(w) + 'px; height:' + Math.floor(h) + 'px; display:flex; flex-direction:column; ' +
                    'align-items:center; justify-content:center;">' +
                '<img src="' + x.img + '" style="max-width:100%; max-height:' + Math.floor(h - capH) + 'px; width:auto; height:auto; ' +
                    'object-fit:contain; display:block; box-shadow:0 3px 16px rgba(96,78,60,0.13);">' +
                (x.caption ? '<div style="height:' + capH + 'px; width:100%; padding-top:12px; box-sizing:border-box; text-align:center; ' +
                    'font-family:\'Nanum Pen Script\',cursive; font-size:30px; color:' + INK_S + '; line-height:1.3; ' +
                    'white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + esc(x.caption) + '</div>' : '') +
            '</div>';
        }
        function line(cells, dir) {
            return '<div style="display:flex; flex-direction:' + dir + '; gap:' + GAP + 'px; align-items:center; justify-content:center;">' +
                cells.join("") + '</div>';
        }

        var half = (W - GAP) / 2, body;
        if (n <= 1) {
            body = it.length ? cell(it[0], W, AREA) : "";
        } else if (n === 2) {
            // 둘 다 세로 사진일 때만 나란히. 가로 사진이 끼면 위아래로 놓아야 종이가 덜 빈다
            var tall = (it[0].r || 0.75) < 0.95 && (it[1].r || 0.75) < 0.95;
            body = tall ? line([cell(it[0], half, AREA), cell(it[1], half, AREA)], "row")
                        : line([cell(it[0], W, (AREA - GAP) / 2), cell(it[1], W, (AREA - GAP) / 2)], "column");
        } else if (n === 3) {
            var topH = Math.floor(AREA * 0.52), botH = AREA - topH - GAP;
            body = line([cell(it[0], W, topH), line([cell(it[1], half, botH), cell(it[2], half, botH)], "row")], "column");
        } else {
            var hh = (AREA - GAP) / 2;
            body = line([line([cell(it[0], half, hh), cell(it[1], half, hh)], "row"),
                         line([cell(it[2], half, hh), cell(it[3], half, hh)], "row")], "column");
        }

        return shell(
            '<div style="height:100%; display:flex; flex-direction:column;">' +
                '<div style="font-size:16px; font-weight:800; color:' + GOLD + '; letter-spacing:5px; margin-bottom:12px;">그날의 사진</div>' +
                '<div style="font-size:21px; font-weight:600; color:' + INK_L + '; margin-bottom:34px;">' +
                    esc(pretty(o.key)) + '  ·  ' + esc(dday(o.key)) + '</div>' +
                '<div style="flex:1; min-height:0; display:flex; align-items:center; justify-content:center; padding-bottom:24px;">' +
                    body +
                '</div>' +
                '<div style="padding-top:30px; border-top:1px solid ' + LINE + '; display:flex; justify-content:flex-end; ' +
                    'font-size:19px; font-weight:600; color:' + INK_L + '; letter-spacing:0.5px;">' +
                    '<span>' + esc(dday(o.key)) + '</span>' +
                '</div>' +
            '</div>', folio
        );
    }

    function endPage(n, sum, next) {
        /* 총계 한 줄이 있으면 '책' 이 되고, 없으면 '출력물' 로 끝난다. */
        var tail = "";
        if (sum) {
            var bits = [];
            if (sum.photos) bits.push("사진 " + sum.photos + "장");
            if (sum.letters) bits.push("편지 " + sum.letters + "통");
            if (sum.ms) bits.push("처음 해낸 일 " + sum.ms + "가지");
            if (bits.length) {
                tail = '<div style="margin-top:46px; font-size:21px; font-weight:600; color:' + INK_L + '; ' +
                       'letter-spacing:0.5px; line-height:1.9;">' + esc(bits.join("   \u00b7   ")) + '</div>';
            }
        }
        /* ⚠️ n 을 못 구하는 날이 있다(생일 미입력 등).
              그때 예전 코드는 "0" 을 넣어 "여기까지가 0일입니다" 로 끝났다.
              책의 마지막 장이다. 숫자가 없으면 숫자를 빼고 말한다. */
        var head = (n === "" || n === null || n === undefined || String(n) === "0")
            ? '여기까지<br>담았습니다'
            : '여기까지가<br>' + esc(String(n)) + '일입니다';

        return shell(
            '<div style="height:100%; display:flex; flex-direction:column; justify-content:center; text-align:center;">' +
                '<div style="font-family:\'Gowun Batang\',serif; font-size:50px; font-weight:700; letter-spacing:-2px; line-height:1.45;">' +
                    head + '</div>' +
                '<div style="width:1px; height:110px; background:' + LINE + '; margin:52px auto;"></div>' +
                '<div style="font-size:23px; font-weight:400; color:' + INK_S + '; line-height:1.9;">' +
                    /* 여러 권으로 나눈 책의 앞 권은 '다음 장은 비어 있다' 가 거짓말이 된다 */
                    (next ? '이야기는<br>' + esc(String(next)) + '권으로 이어집니다.'
                          : '다음 장은 아직 비어 있습니다.<br>내일 또 한 줄이 쌓입니다.') + '</div>' +   /* 한 문단에 '-어요' 와 '-ㅂ니다' 가 섞여 있었다 */
                tail +
                /* ⚠️ 맨 아래 '배냇함' 에 margin-top:auto 를 주니 가운데 정렬이 풀려서 마지막 장 글이 종이 위쪽에 몰렸다. 바닥에 따로 놓는다 */
                '<div style="position:absolute; left:0; right:0; bottom:64px; text-align:center; font-size:19px; font-weight:600; color:' + INK_L + '; letter-spacing:3px;">배냇함</div>' +
            '</div>', ""
        );
    }

    /* ---------- 굽기 ---------- */

    function ensureJsPDF() {
        return new Promise(function (res, rej) {
            if (window.jspdf && window.jspdf.jsPDF) return res();
            var s = document.createElement("script");
            s.src = JSPDF_CDN;
            // 받기는 됐는데 속이 비어 있을 때도 (막힌 망 · 잘린 파일) 못 불러온 것으로 본다
            s.onload = function () { (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error("jsPDF 없음")); };
            s.onerror = function () { rej(new Error("jsPDF 로드 실패")); };
            document.head.appendChild(s);
        });
    }

    function progress(now, total, label) {
        var el = document.getElementById("book-progress");
        if (!el) {
            el = document.createElement("div");
            el.id = "book-progress";
            el.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100004; background:rgba(35,29,24,0.72); display:flex; align-items:center; justify-content:center;");
            document.body.appendChild(el);
        }
        var pct = total ? Math.round((now / total) * 100) : 0;
        el.innerHTML =
            '<div style="width:280px; text-align:center; color:#FFF;">' +
                '<svg class="bn-ico" width="42" height="42" aria-hidden="true" style="margin:0 auto 18px;"><use href="#bn-book"/></svg>' +   // ⚠️ 예전엔 📖 이모지
                '<div style="font-size:15px; font-weight:800; letter-spacing:-0.3px;">' + esc(label) + '</div>' +
                '<div style="height:5px; background:rgba(255,255,255,0.18); border-radius:3px; margin-top:18px; overflow:hidden;">' +
                    '<div style="height:100%; width:' + pct + '%; background:#D2A340; transition:width .25s;"></div>' +
                '</div>' +
                '<div style="font-size:12px; font-weight:700; opacity:0.7; margin-top:10px;">' + pct + '%</div>' +
            '</div>';
    }

    function closeProgress() {
        var el = document.getElementById("book-progress");
        if (el) el.remove();
    }

    async function shoot(html) {
        var stage = document.createElement("div");
        stage.style.cssText = "position:fixed; top:0; left:0; z-index:-9999; pointer-events:none; opacity:1;";
        stage.innerHTML = html;
        document.body.appendChild(stage);
        await new Promise(function (r) { setTimeout(r, 120); });
        try {
            var canvas = await html2canvas(stage.firstChild, {
                scale: 1, backgroundColor: PAPER, useCORS: true, logging: false,
                width: PW, height: PH, windowWidth: PW, windowHeight: PH
            });
            return canvas.toDataURL("image/jpeg", 0.88);
        } finally {
            stage.remove();       // 한 장씩 지운다. 안 그러면 폰이 죽는다.
            // 브라우저가 방금 캔버스를 회수할 틈을 준다.
            // 이게 없으면 구형 폰에서 열 장쯤 굽다가 튕긴다.
            await new Promise(function (r) { setTimeout(r, 160); });
        }
    }

    /* ---------- 쪽 짜기 ----------
       날(collect 한 줄) 목록을 받아 본문 쪽(기념일 · 그날 · 모은 사진)만 짠다.
       표지 · 태어난 날 · 소리 · 맺음은 bakeBook 이 앞뒤에 붙인다.
       달마다 몇 쪽이 되는지 세어서 권을 나눌 때도 이걸 쓴다. -------- */

    function planContent(data) {
        var pages = [];
        /* ⚠️ 예전엔 사진 쪽, 편지 쪽을 따로 만들어서 절반이 빈 종이였다.
              하루를 한 장에 담는다. 사진이 여러 장인 날만 장수가 늘어나고,
              편지는 그 날의 첫 장에 같이 실린다. */
        data.forEach(function (d) {
            /* ⚠️ '백일' 은 기념일이기도 하고 첫 도감 항목이기도 하다. 둘 다 한 장씩 만들어서
                  백일만 세 쪽(기념일 · 도감 · 그날 사진)이 됐다. 같은 이름이면 기념일 쪽은 뺀다 (도감 쪽이 '기념일' 로 선다). */
            var msTitles = d.ms.map(function (m) { return m.title; });
            d.anni.forEach(function (a) {
                if (msTitles.indexOf(a.label) > -1) return;
                pages.push({ type: "anni", a: a, key: d.key });
            });
            var anniLabels = d.anni.map(function (a) { return a.label; });

            var letter = d.letter || null;   // 그 날 첫 장에만 싣는다
            var lines = (d.lines && d.lines.length) ? d.lines : null;   // 엄마·아빠의 한 줄도 첫 장에

            /* ⚠️ 도감에 사진을 따로 안 붙인 첫 순간은 글만 있는 쪽이 됐고, 바로 다음 쪽에 같은 날 찍은 사진이 따로 나왔다.
                  첫 순간에 사진이 없으면 그날 찍은 사진을 한 장 데려온다. */
            var loose = d.photos.filter(function (p) { return !p.msId; });

            d.ms.forEach(function (m) {
                var found = (typeof window.getMilestonePhoto === "function") ? window.getMilestonePhoto(m.id) : null;
                var src = found ? found.photo : null;
                if (!src && loose.length) src = loose.shift();
                pages.push({
                    type: "day", key: d.key, src: src,
                    kicker: anniLabels.indexOf(m.title) > -1 ? "기념일" : "처음 해낸 일", title: m.title, desc: m.desc,
                    caption: src ? (src.caption || "") : "",
                    letter: letter, lines: lines
                });
                letter = null; lines = null;
            });

            /* 그날 편지 · 한 줄이 아직 안 실렸으면 첫 사진과 한 쪽에 (글에 자리가 필요해서 사진은 한 장)
               ⚠️ 예전엔 사진마다 한 쪽이라 한 줄만 있는 날도 첫 사진 쪽에 실렸다. 그대로 지킨다 */
            if ((letter || lines) && loose.length) {
                var p0 = loose.shift();
                pages.push({
                    type: "day", key: d.key, src: p0,
                    kicker: "그날의 사진", title: "", desc: "",
                    caption: p0.caption || "",
                    letter: letter, lines: lines
                });
                letter = null; lines = null;
            }

            /* 남은 사진은 한 쪽에 넉 장까지 모은다. 고르게 나눈다 (다섯 장 → 3 + 2, 여섯 장 → 3 + 3).
               한 장만 남으면 예전처럼 한 쪽에 크게. */
            var left = loose.length;
            if (left) {
                var k = Math.ceil(left / 4), base = Math.floor(left / k), extra = left % k, at = 0;
                for (var g = 0; g < k; g++) {
                    var size = base + (g < extra ? 1 : 0);
                    var chunk = loose.slice(at, at + size);
                    at += size;
                    if (chunk.length === 1) {
                        pages.push({
                            type: "day", key: d.key, src: chunk[0],
                            kicker: "그날의 사진", title: "", desc: "",
                            caption: chunk[0].caption || "",
                            letter: null, lines: null
                        });
                    } else {
                        pages.push({ type: "grid", key: d.key, list: chunk });
                    }
                }
            }

            /* 부부 문답은 collect() 에서 아예 안 담는다. 여기도 만들지 않는다. */

            /* 사진도 도감도 없는 날은 편지만 한 장으로 */
            if (letter) pages.push({
                type: "day", key: d.key, src: null,
                kicker: "그날의 편지", title: "", desc: "", caption: "",
                letter: letter, lines: lines
            });
        });
        return pages;
    }

    // 담긴 목소리 — 권으로 나눌 때는 그 권에 든 날들의 소리만
    function voiceList(fromKey, toKey) {
        var vs = [];
        if (typeof window.voiceDays !== "function") return vs;
        window.voiceDays().sort().forEach(function (k) {
            var key = normKey(k) || String(k);
            if (fromKey && key < fromKey) return;
            if (toKey && key > toKey) return;
            (window.getDayVoices(k) || []).forEach(function (v) {
                var t = v.msId && typeof msItem === "function" && msItem(v.msId) ? msItem(v.msId).title : (v.note || "그날의 소리");
                vs.push({ label: t, when: pretty(k), sec: v.sec || 0, peaks: v.peaks || null, key: k, id: v.id });
            });
        });
        return vs.slice(0, 21);            // 한 쪽에 일곱 개 · 세 쪽까지
    }

    /* ---------- 여러 권으로 ----------
       ⚠️ 80쪽이 넘으면 뒤를 잘라 냈다 ('기록이 많아 80쪽까지만 담았어요').
          매일 사진을 담는 집은 석 달 치쯤에서 책이 끝나고, 그 뒤 달들은 어디에도 안 실렸다.
          포토북 서비스들처럼 달 단위로 끊어 여러 권으로 나누고, 만들 권을 고르게 한다.
          (한 권 = 표지 · [1권만 태어난 날] · 본문 · 소리 · 맺음, 80쪽 안) -------- */

    function splitVolumes(all) {
        var whole = 3 + planContent(all).length + Math.ceil(voiceList(null, null).length / 7);
        if (whole <= MAX_PAGES) return [{ no: 1, total: 1, days: all, pages: whole }];

        var LIMIT = MAX_PAGES - 6;         // 표지 · 태어난 날 · 소리(세 쪽까지) · 맺음 자리를 남긴다
        var months = [];
        all.forEach(function (d) {
            var ym = d.key.slice(0, 7), m = months[months.length - 1];
            if (!m || m.ym !== ym) months.push(m = { ym: ym, days: [] });
            m.days.push(d);
        });
        var vols = [], cur = null;
        months.forEach(function (m) {
            var n = planContent(m.days).length;
            if (!cur || (cur.days.length && cur.n + n > LIMIT)) vols.push(cur = { days: [], n: 0, from: m.ym, to: m.ym });
            cur.days = cur.days.concat(m.days);
            cur.n += n;
            cur.to = m.ym;
        });
        vols.forEach(function (v, i) {
            v.no = i + 1;
            v.total = vols.length;
            var fk = v.days[0].key, lk = v.days[v.days.length - 1].key;
            v.pages = Math.min(MAX_PAGES, (i === 0 ? 3 : 2) + v.n + Math.ceil(voiceList(fk, lk).length / 7));
        });
        return vols;
    }

    function ymText(a, b) {
        var ya = a.slice(0, 4), ma = Number(a.slice(5, 7)), yb = b.slice(0, 4), mb = Number(b.slice(5, 7));
        if (a === b) return ya + "년 " + ma + "월";
        if (ya === yb) return ya + "년 " + ma + "~" + mb + "월";
        return ya + "년 " + ma + "월 ~ " + yb + "년 " + mb + "월";
    }

    function pickVolume(vols) {
        if (typeof window.askChoice !== "function") return Promise.resolve(vols[0]);
        return window.askChoice({
            title: "기록이 많아서 " + vols.length + "권으로 나눴어요",
            sub: "한 권에 " + MAX_PAGES + "쪽까지 담겨요. 만들 권을 골라 주세요. 다른 권은 다시 눌러서 만들 수 있어요.",
            options: vols.map(function (v, i) {
                return { label: v.no + "권 · " + ymText(v.from, v.to) + " · " + v.pages + "쪽", value: i };
            }),
            no: "닫기"
        }).then(function (i) {
            return (i === null || i === undefined || !vols[i]) ? null : vols[i];
        });
    }

    // 모은 사진 쪽에서 두 장을 나란히 둘지 위아래로 둘지 — 사진 비율(가로/세로)
    function imgRatio(src) {
        return new Promise(function (ok) {
            if (!src) return ok(0.75);
            var im = new Image();
            im.onload = function () { ok(im.naturalHeight ? im.naturalWidth / im.naturalHeight : 0.75); };
            im.onerror = function () { ok(0.75); };
            im.src = src;
        });
    }

    window.makeMemoryBook = function () {
        // 조용히 끝나는 게 제일 나쁘다. 뭐가 됐든 흔적을 남긴다.
        return bakeBook().catch(function (e) {
            console.error("[포토북] 실패", e);
            closeProgress();
            /* ⚠️ '책을 만들지 못했어요: Cannot read properties of undefined (reading ...)' 처럼 영어 오류문이 그대로 떴다.
                  자세한 건 위의 console.error 에 남기고, 화면에는 할 수 있는 일을 말한다 */
            toast("책을 만들지 못했어요. 잠시 뒤에 다시 해 주세요");
        });
    };

    async function bakeBook(opts) {
        opts = opts || {};
        var previewOnly = !!opts.preview;      // 앞 몇 쪽만 굽고 화면에 보여준다
        if (typeof html2canvas === "undefined") return toast("이미지 라이브러리를 불러오지 못했어요");

        var all = collect();
        if (!all.length) return toast("아직 책으로 묶을 기록이 없어요");

        /* 80쪽이 넘는 집은 달 단위로 여러 권 (splitVolumes) — 미리보기는 늘 처음부터 */
        var vols = splitVolumes(all);
        var vol = null, data = all;
        if (!previewOnly && vols.length > 1) {
            vol = await pickVolume(vols);
            if (!vol) return;                         // 닫기
            data = vol.days;
        }
        var first = !vol || vol.no === 1;

        progress(0, 1, "재료를 모으는 중이에요");
        try { await ensureJsPDF(); }
        catch (e) { closeProgress(); return toast("책 만들기 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요"); }

        // 1) 페이지 목록부터 짠다
        var pages = [];
        var b = birth();
        var firstKey = data[0].key;
        var last = data[data.length - 1].key;
        var from = (first && b) ? (b.getFullYear() + "." + String(b.getMonth() + 1).padStart(2, "0"))
                                : (firstKey.slice(0, 4) + "." + firstKey.slice(5, 7));
        var span = (b || !first) ? (from + "  —  " + last.slice(0, 4) + "." + last.slice(5, 7)) : "";
        if (vol) span += "   ·   " + vol.no + "권";

        var covSrc = null;
        for (var i = data.length - 1; i >= 0 && !covSrc; i--) {
            if (data[i].photos.length) covSrc = data[i].photos[data[i].photos.length - 1];
        }

        pages.push({ type: "cover", src: covSrc, span: span });
        if (first) pages.push({ type: "opening" });       // 태어난 날은 1권에만
        pages = pages.concat(planContent(data));

        // 목소리 목록 (여러 권이면 이 권에 든 날들의 소리만)
        var vs = voiceList(vol ? firstKey : null, vol ? last : null);
        /* ⚠️ 예전에 담은 소리는 파형(peaks)이 없는 게 있다. 그러면 '소리의 모양' 쪽에 이름만 덩그러니 남았다.
              굽기 전에 한 번 계산해 본다 (한 개에 4초까지만 기다린다). */
        if (typeof window.voicePeaks === "function" && !previewOnly) {
            for (var vi = 0; vi < vs.length; vi++) {
                if (vs[vi].peaks || !vs[vi].id) continue;
                try {
                    vs[vi].peaks = await Promise.race([
                        window.voicePeaks(vs[vi].key, vs[vi].id),
                        new Promise(function (r) { setTimeout(function () { r(null); }, 4000); })
                    ]);
                } catch (e) {}
            }
        }
        /* 한 쪽에 일곱 개까지 (더 넣으면 종이 밖으로 넘친다). 넘으면 다음 쪽으로 */
        for (var vc = 0; vc < vs.length; vc += 7) {
            pages.push({ type: "voice", list: vs.slice(vc, vc + 7), more: vc + 7 < vs.length });
        }

        /* 이 책에 실제로 담긴 것들을 센다 */
        var sum = { photos: 0, letters: 0, ms: 0 };
        pages.forEach(function (p) {
            if (p.type === "grid") { sum.photos += p.list.length; return; }
            if (p.type !== "day") return;
            if (p.src) sum.photos++;
            if (p.letter) sum.letters++;
            if (p.kicker === "처음 해낸 일") sum.ms++;
        });
        /* ⚠️ 마지막 날짜로 일수를 센다.
              예전엔 도감 키("2026. 09. 11")가 정렬상 맨 뒤로 가서
              그게 last 가 되고, 날짜로 못 읽혀 "0일" 이 찍혔다.
              이제 키가 전부 펴져 있지만, 그래도 한 번 더 막아둔다. */
        var endN = ddayNum(last);
        if (endN === null) {
            for (var q = data.length - 1; q >= 0 && endN === null; q--) endN = ddayNum(data[q].key);
        }
        pages.push({ type: "end", n: endN === null ? "" : endN, sum: sum,
                     next: (vol && vol.no < vol.total) ? vol.no + 1 : 0 });

        /* 미리보기는 '전부 몇 쪽' 을 그대로 알려 준다 (잘라 낸 숫자가 아니라).
           권으로 나눠도 한 달이 80쪽을 넘는 아주 드문 집은 마지막으로 자른다 */
        if (!previewOnly && pages.length > MAX_PAGES) {
            pages = pages.slice(0, MAX_PAGES - 1).concat(pages[pages.length - 1]);
            toast("기록이 많아 " + MAX_PAGES + "쪽까지만 담았어요");
        }

        /* ⚠️ 미리보기는 앞 세 쪽만 굽는데, 사진은 80쪽 치를 전부 먼저 받고 있었다.
              무료 회원이 한 번 눌러볼 때마다 폰에서 수십 장을 내려받았다. 자르고 나서 받는다. */
        var total = pages.length;
        if (previewOnly) pages = pages.slice(0, 3);      // 표지 · 태어난 날 · 첫 장면

        // 2) 사진을 미리 데이터로 바꾼다
        progress(0, pages.length, "사진을 옮기는 중이에요");
        for (var j = 0; j < pages.length; j++) {
            if (pages[j].src) pages[j].img = await photoData(pages[j].src);
            if (pages[j].type === "grid") {
                // 모은 사진 쪽: 한 장씩 옮기고, 가로/세로를 재어 두 장일 때 놓는 방향을 정한다
                var items = [];
                for (var gi = 0; gi < pages[j].list.length; gi++) {
                    var gp = pages[j].list[gi], gimg = await photoData(gp);
                    if (gimg) items.push({ img: gimg, caption: gp.caption || "", r: await imgRatio(gimg) });
                }
                pages[j].items = items;
            }
        }

        // 3) 한 장씩 굽는다

        var jsPDF = window.jspdf.jsPDF;
        /* ⚠️ unit:"px" 로 1240×1754 를 주면 jsPDF 가 1px 을 1/72인치가 아니라 1/96인치로 늘려서
              쪽 크기가 58×82cm 로 찍혔다 ('A5 판형으로 인쇄소에 그대로' 가 아니었다). 진짜 A5(148×210mm)로 놓는다. */
        var pdf = previewOnly ? null
            : new jsPDF({ orientation: "portrait", unit: "mm", format: "a5", compress: true });
        var A5W = 148, A5H = 210, imgHmm = A5W * PH / PW, imgTop = (A5H - imgHmm) / 2;
        var shots = [];
        var folioNo = 0;

        for (var n = 0; n < pages.length; n++) {
            var p = pages[n], html;
            progress(n, pages.length, (n + 1) + " / " + pages.length + "쪽을 굽는 중");

            if (p.type === "cover")        html = coverPage(p.img, p.span);
            else if (p.type === "opening") html = openingPage();
            else if (p.type === "end")     html = endPage(p.n, p.sum, p.next);
            else {
                folioNo++;
                if (p.type === "anni")        html = anniPage(p.a, p.key, String(folioNo));
                else if (p.type === "letter") html = letterPage(p.l, p.key, String(folioNo));
                else if (p.type === "voice")  html = voicePage(p.list, String(folioNo), p.more);
                else if (p.type === "diary")  html = diaryPage(p.e, String(folioNo));
                else if (p.type === "grid")   html = gridPage({ key: p.key, items: p.items || [] }, String(folioNo));
                else if (p.type === "day") html = dayPage({
                    img: p.img, kicker: p.kicker, title: p.title,
                    desc: p.desc, caption: p.caption, key: p.key, letter: p.letter, lines: p.lines
                }, String(folioNo));
                else html = scenePage({
                    img: p.img, kicker: p.kicker, title: p.title,
                    desc: p.desc, note: p.note, key: p.key
                }, String(folioNo));
            }

            var jpg = await shoot(html);
            if (previewOnly) { shots.push(jpg); continue; }
            if (n > 0) pdf.addPage("a5", "portrait");
            pdf.addImage(jpg, "JPEG", 0, imgTop, A5W, imgHmm, undefined, "FAST");
        }

        closeProgress();

        if (previewOnly) { showPreview(shots, total, vols.length); return; }

        progress(pages.length, pages.length, "책을 묶는 중이에요");
        var fname = nameJ("의") + " 배냇함" + (vol ? " " + vol.no + "권" : "") + ".pdf";
        var made = "📖 " + (vol ? vol.no + "권 · " : "") + pages.length + "쪽짜리 책이 만들어졌어요";
        var ua = navigator.userAgent || "";
        var mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        var file = null;
        if (mobile && typeof File === "function") {
            try { file = new File([pdf.output("blob")], fname, { type: "application/pdf" }); } catch (e) { file = null; }
        }
        closeProgress();

        /* ⚠️ pdf.save() 는 '내려받기 링크' 다. 아이폰 홈 화면 앱에서는 다 굽고 나서 아무 일도 없었다.
              폰에서는 공유창에 태운다 (엽서·음성과 같은 방식).
              다 굽는 동안 '누른 손' 이 식어서, '저장하기' 를 한 번 더 받아 새 손으로 연다. */
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            /* 빌드 316 — native.js 가 공유하기 전에 먼저 폰에 저장한다 (앱 · 안드로이드 웹).
                  앱에서 이미 '다운로드 › 배냇함' 에 저장했으면 또 저장하지 않게 알린다 (__saved 는 앱 공유에만 붙는다) */
            var saved = false;
            var shareBook = function () {
                var d = { files: [file], title: nameJ("의") + " 배냇함" };
                if (saved) d.__saved = true;
                navigator.share(d).catch(function (e) {
                    if (e && e.name === "AbortError") return;      // 사람이 닫은 건 실패가 아니다
                    pdf.save(fname);
                });
            };
            /* ⚠️ 플레이 앱(안드로이드)에서는 '저장하기' 가 공유 창만 띄웠다. 안드로이드 공유 창에는 '파일에 저장' 이 없어서
                  카톡 · 드라이브로 보내지 않으면 책이 어디에도 안 남았다 (창을 닫으면 그대로 사라짐).
                  앱에서는 먼저 휴대폰 '다운로드 › 배냇함' 폴더에 저장하고, 그다음에 보낼지 묻는다. */
            var F = window.__NATIVE_APP__ && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BaenaetFiles;
            if (F && typeof F.save === "function" && typeof window.showConfirm === "function") {
                var saveBook = function () {
                    progress(1, 1, "휴대폰에 저장하는 중이에요");
                    new Promise(function (ok, fail) {
                        var r = new FileReader();
                        r.onload = function () { ok(String(r.result).split(",")[1] || ""); };
                        r.onerror = function () { fail(r.error); };
                        r.readAsDataURL(file);
                    }).then(function (b64) {
                        return F.save({ base64: b64, name: fname, mime: "application/pdf" });
                    }).then(function () {
                        closeProgress();
                        saved = true;
                        window.showConfirm("다운로드 › 배냇함 폴더에 저장했어요.<br><span style='font-size:12px;color:#A3958A;'>인쇄소나 가족에게 바로 보낼 수도 있어요.</span>",
                            shareBook, "📖", "보내기", "#B98A2E");
                        /* 이미 저장은 끝났다. 여기서 '취소' 는 어색하다 → '닫기' (창이 닫히면 원래 글자로) */
                        var bc = document.getElementById("btn-confirm-cancel"), bo = document.getElementById("btn-confirm-ok");
                        if (bc) {
                            bc.innerText = "닫기";
                            var back = function () { bc.innerText = "취소"; };
                            bc.addEventListener("click", back, { once: true });
                            if (bo) bo.addEventListener("click", back, { once: true });
                        }
                    }).catch(function (e) {
                        console.warn("[포토북] 앱 저장 실패", e);
                        closeProgress();
                        shareBook();         // 저장이 안 되면 공유 창으로라도
                    });
                };
                window.showConfirm(made + ".<br><span style='font-size:12px;color:#A3958A;'>휴대폰 '다운로드 › 배냇함' 폴더에 저장할게요.</span>",
                    saveBook, "📖", "저장하기", "#B98A2E");
                return;
            }
            if (typeof window.showConfirm === "function") {
                /* 빌드 316 — 안드로이드 웹은 native.js 가 먼저 '다운로드' 폴더에 내려받는다 (안드로이드 공유 창엔 '파일에 저장' 이 없다) */
                var how = /Android/i.test(navigator.userAgent || "") ? "휴대폰 '다운로드' 폴더에 저장할게요." : "창이 뜨면 '파일에 저장'을 누르거나 인쇄소로 바로 보내세요.";
                window.showConfirm(made + ".<br><span style='font-size:12px;color:#A3958A;'>" + how + "</span>",
                    shareBook, "📖", "저장하기", "#B98A2E");
            } else shareBook();
            return;
        }
        pdf.save(fname);
        toast(made);
    };

    /* ---------- 미리보기 ----------
       잠긴 문 앞에서 파는 것과, 열어보고 나서 파는 것은 다르다.
       앞 세 쪽은 무료로 구워서 손에 쥐여준다. -------- */

    function showPreview(shots, total, nVols) {
        var old = document.getElementById("book-preview");
        if (old) old.remove();
        nVols = nVols || 1;
        // 80쪽이 넘으면 달 단위로 여러 권 — 미리보기에서 미리 말해 둔다
        var volNote = nVols > 1 ? " · " + nVols + "권으로 나눠 담겨요" : "";

        var pro = (typeof window.isPremium !== "function") || window.isPremium();

        var wrap = document.createElement("div");
        wrap.id = "book-preview";
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100004; background:#241E19; " +
            "overflow-y:auto; -webkit-overflow-scrolling:touch;");

        wrap.innerHTML =
        '<div style="max-width:520px; margin:0 auto; padding:0 20px calc(40px + env(safe-area-inset-bottom, 0px));">' +

            '<div style="display:flex; justify-content:space-between; align-items:flex-start; padding:22px 2px 18px;">' +
                '<div>' +
                    '<div style="font-family:\'Gowun Batang\',serif; font-size:21px; font-weight:700; color:#FFF; letter-spacing:-0.5px;">' +
                        esc(nameJ("의")) + ' 배냇함</div>' +
                    '<div style="font-size:12px; font-weight:600; color:#A3958A; margin-top:6px;">' +
                        '전부 ' + total + '쪽' + volNote + ' · 앞 ' + shots.length + '쪽 미리보기</div>' +
                '</div>' +
                '<span onclick="document.getElementById(\'book-preview\').remove(); document.body.style.overflow=\'\';" ' +
                    'style="font-size:24px; font-weight:300; color:#A3958A; cursor:pointer; line-height:1;">×</span>' +
            '</div>' +

            shots.map(function (src, i) {
                return '<div style="margin-bottom:14px; border-radius:6px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,0.35);">' +
                    '<img src="' + src + '" style="width:100%; display:block;">' +
                '</div>' +
                '<div style="text-align:center; font-size:11px; font-weight:700; color:#7A6F68; margin-bottom:22px;">' +
                    (i + 1) + ' / ' + total + '</div>';
            }).join("") +

            '<div style="background:rgba(185,138,46,0.12); border:1px solid rgba(185,138,46,0.3); border-radius:20px; ' +
                'padding:22px 20px; margin-top:8px; text-align:center;">' +
                '<div style="font-size:15px; font-weight:800; color:#D2A340; letter-spacing:-0.3px;">' +
                    '나머지 ' + Math.max(0, total - shots.length) + '쪽이 남아 있어요</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:#A3958A; line-height:1.7; margin-top:9px; word-break:keep-all;">' +
                    '사진과 첫 순간, 그날의 편지, 담긴 목소리까지<br>한 권으로 묶여 있습니다.</div>' +
                '<div onclick="window.bookFromPreview()" style="margin-top:18px; padding:16px; background:#B98A2E; ' +
                    'color:#FFF; border-radius:15px; font-size:15px; font-weight:800; cursor:pointer;">' +
                    (pro ? (nVols > 1 ? '권을 골라 내려받기' : '전체 ' + total + '쪽 내려받기')
                         : '전체 ' + total + '쪽 뽑기') + '</div>' +
            '</div>' +

            '<div style="text-align:center; font-size:11px; font-weight:600; color:#7A6F68; margin-top:20px; line-height:1.8;">' +
                'A5 판형으로 인쇄소에 그대로 넘길 수 있어요' +
            '</div>' +
        '</div>';

        document.body.appendChild(wrap);
        document.body.style.overflow = "hidden";
    }

    window.bookFromPreview = function () {
        var el = document.getElementById("book-preview");
        if (el) { el.remove(); document.body.style.overflow = ""; }

        var pro = (typeof window.isPremium !== "function") || window.isPremium();
        if (!pro) {
            if (typeof window.openPlus === "function") return window.openPlus("book");
            return toast("PLUS에서 전체를 뽑을 수 있어요");
        }
        window.makeMemoryBook();
    };

    window.previewMemoryBook = function () {
        return bakeBook({ preview: true }).catch(function (e) {
            console.error("[포토북 미리보기] 실패", e);
            closeProgress();
            toast("미리보기를 만들지 못했어요. 잠시 뒤에 다시 해 주세요");   // 영어 오류문은 console.error 에만
        });
    };

    /* ---------- 프리미엄 문 ----------
       requirePremium('book') 은 프리미엄 사용자에게 true 만 돌려주고
       아무것도 안 한다. 그래서 눌러도 조용했다.
       여기서 가로채서, 통과한 사람은 실제로 책이 나오게 한다. -------- */

    window.exportMemoryBook = function () {
        // 무료 사용자에게 잠금창부터 들이밀지 않는다.
        // 앞 세 쪽을 굽어서 보여주고, 그 다음에 나머지를 판다.
        if (typeof window.isPremium === "function" && !window.isPremium()) {
            return window.previewMemoryBook();
        }
        window.makeMemoryBook();
    };

    /* 로드 순서에 기대지 않는 방법.
       premium.js 가 나중에 로드되면 window.exportMemoryBook 을 자기 껍데기로
       덮어쓴다. 그 껍데기는 프리미엄 사용자에게 아무것도 안 한다.
       그래서 두 겹으로 막는다.
         1) 클릭을 문서에서 캡처 단계로 먼저 잡고, 내부 함수를 직접 부른다
         2) 로드가 끝난 뒤 이름을 다시 가져온다 */

    var realExport = window.exportMemoryBook;

    document.addEventListener("click", function (e) {
        if (!e.target || !e.target.closest) return;
        var el = e.target.closest('[onclick*="MemoryBook"], [onclick*="requirePremium"]');
        if (!el) return;

        var oc = el.getAttribute("onclick") || "";
        var wantBook  = oc.indexOf("MemoryBook") > -1 || oc.indexOf("'book'") > -1 || oc.indexOf('"book"') > -1;
        var wantVoice = oc.indexOf("'voice'") > -1 || oc.indexOf('"voice"') > -1;
        if (!wantBook && !wantVoice) return;

        e.preventDefault();
        e.stopPropagation();

        var pro = (typeof window.isPremium !== "function") || window.isPremium();

        /* ⚠️ 여기가 돈이 새던 자리다.
              조건이 "구독 안 함 그리고 창을 여는 함수가 있음" 이었다.
              그런데 그 함수(openUpsell)가 어느 파일에도 없었다.
              그래서 조건이 통째로 거짓이 되고, 그냥 아래로 떨어져서
              구독 안 한 사람도 포토북이 그대로 만들어졌다.

              잠그는 일과 창을 여는 일을 갈라놓는다.
              창을 못 열어도 통과는 절대 안 시킨다. */
        if (wantBook) {
            if (!pro) {
                /* ⚠️ 무료 회원은 여기서 곧장 결제창으로 갔다. 배냇함의 '포토북' 칸이 이 길을 타서
                      "앞 세 쪽은 무료로 구워서 보여준다" 는 미리보기에 닿을 길이 없었다.
                      미리보기로 보낸다. 전체 책은 여전히 못 뽑는다 (미리보기 끝의 버튼이 플러스로 안내한다). */
                window.previewMemoryBook();
                return;
            }
            window.makeMemoryBook();          // 내부에서 다시 잡아둔 이름
        } else {
            // 목소리는 무료도 열 개까지 담긴다. 여기서 막지 않는다 — 한도는 openVoiceSheet 가 센다.
            if (typeof window.openVoiceSheet === "function") window.openVoiceSheet();
        }
    }, true);

    // 누가 덮어썼든 되찾는다
    function claim() {
        if (window.exportMemoryBook !== realExport) window.exportMemoryBook = realExport;
    }
    setTimeout(claim, 0);
    setTimeout(claim, 1200);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", claim);

    var origRequire = window.requirePremium;
    window.requirePremium = function (key) {
        var pro = (typeof window.isPremium !== "function") || window.isPremium();
        if (pro) {
            if (key === "book") { window.exportMemoryBook(); return true; }
            if (key === "voice" && typeof window.openVoiceSheet === "function") {
                window.openVoiceSheet(); return true;
            }
        }
        return (typeof origRequire === "function") ? origRequire.apply(this, arguments) : false;
    };

    /* ---------- 점검용 ---------- */
    window.bookDebug = function () {
        var d = collect();
        var vols = splitVolumes(d);
        console.log("담긴 날:", d.length + "일");
        console.log("예상 쪽수:", (3 + planContent(d).length + Math.ceil(voiceList(null, null).length / 7)) + "쪽" +
                    (vols.length > 1 ? " · " + vols.length + "권" : ""));
        return d;
    };

    // 굽지 않고 짜임만 본다 (쪽 종류 · 권 나눔)
    window.bookPlan = function () {
        var d = collect();
        return {
            content: planContent(d).map(function (p) {
                return p.type + ":" + p.key + (p.list ? ":" + p.list.length : "") + (p.letter ? ":편지" : "");
            }),
            vols: splitVolumes(d).map(function (v) {
                return { no: v.no, from: v.from || d[0].key.slice(0, 7), to: v.to || d[d.length - 1].key.slice(0, 7), pages: v.pages, days: v.days.length };
            })
        };
    };
})();
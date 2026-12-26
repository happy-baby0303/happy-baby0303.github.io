/* ============================================================
   배냇함 — 발달 지도 (develop.js)

   ⚠️ 사용자 피드백 (12월)
      "아기가 어릴 때나 기록하지, 커 가면서 부모는 성장에 중점을 두는데
       우리는 성장 계측이 있긴 하나 너무 단편적이다."
      키 · 몸무게 곡선은 있는데, 부모가 정작 기다리는 '앉았다 · 섰다 · 걸었다' 는
      도감 100칸 사이에 한 줄씩 흩어져 있었다. 언제쯤 오는지, 우리 아기가 어디쯤인지 볼 데가 없었다.

   지금
      · 툴박스 '성장' 안에 [키 · 몸무게] [발달 지도] 두 칸. 발달 지도는 몸으로 하는 큰 동작 여섯 가지를
        WHO 운동 발달 연구의 막대 위에 놓고, 도감에 도장을 찍은 날을 점으로 찍는다.
      · 막대 = 건강한 아기 100명 중 98명이 처음 해낸 때 (1 · 99 백분위).
        WHO 도 막대 안에 금을 긋지 않고 냈다. 여기서도 가운데 값 · 또래 평균 · '빠르다 · 늦다' 는 안 쓴다.
      · 도장을 안 찍은 집이 많다. 도장이 없다고 '아직 못 한다' 로 읽지 않는다 —
        막대가 지났으면 "했다면 도장을, 아직이면 검진 때 물어봐요" 한 줄만.
      · 다음 영유아 검진 (국민건강보험공단 8차 · 구강 4차). 플레이 앱은 의료 기능이라 숨긴다 (playlite.js #dv-checkup).

   근거
      · WHO Multicentre Growth Reference Study Group. WHO Motor Development Study: Windows of achievement
        for six gross motor development milestones. Acta Paediatrica Suppl 2006;450:86-95.
        가나 · 인도 · 노르웨이 · 오만 · 미국 아기 816명. 1 · 99 백분위(개월):
        앉기 3.8–9.2 · 잡고 서기 4.8–11.4 · 네발 기기 5.2–13.5 · 잡고 걷기 5.9–13.7 · 혼자 서기 6.9–16.9 · 혼자 걷기 8.2–17.6
        네발 기기를 안 보인 아기 4.3%. 각 동작의 기준(10초 · 다섯 걸음 …)은 같은 연구의 판정 기준.
      · 영유아 건강검진: 1차 생후 14~35일 · 2차 4~6개월 · 3차 9~12개월 · 4차 18~24 · 5차 30~36 · 6차 42~48 · 7차 54~60 · 8차 66~71개월.
        구강검진 18~29 · 30~41 · 42~53 · 54~65개월. '생후 4~6개월' = 4개월이 되는 날부터 6개월이 끝나는 날까지.
        발달 선별검사(K-DST)는 3차부터. 기간이 지나면 그 차수는 무료로 못 받는다 (연장 없음).

   나이
      · 발달은 교정 나이 (이른둥이 · 두 돌 전 — shared/babyage.js). 검진은 태어난 날 그대로.

   index.html: milestonesync.js 다음 (도장 찍기는 감싼 toggleMilestone 을 불러야 짝꿍 폰에도 간다)
   ============================================================ */
(function () {
    'use strict';
    var DAY = 86400000, MONTH = 30.4375;
    var TAB_KEY = 'tosil_growth_tab';

    /* 도감 id 는 script.js MILESTONE_DATA · toy/playstage.js MS_STAGE 와 같다. 고치면 같이 */
    var MOVES = [
        { id: 'm28', name: '혼자 앉기', from: 3.8, to: 9.2, how: '손으로 바닥을 짚지 않고, 허리와 고개를 세우고 10초쯤 앉아 있어요' },
        { id: 'm34', name: '잡고 서기', from: 4.8, to: 11.4, how: '가구를 두 손으로 잡고, 몸을 기대지 않은 채 두 발로 10초쯤 서 있어요' },
        { id: 'm30', name: '네발 기기', from: 5.2, to: 13.5, how: '배를 바닥에 대지 않고 손과 무릎으로 세 번 넘게 이어서 기어요' },
        { id: 'm35', name: '잡고 걷기', from: 5.9, to: 13.7, how: '가구를 잡고 옆이나 앞으로 다섯 걸음쯤 옮겨요' },
        { id: 'm41', name: '혼자 서기', from: 6.9, to: 16.9, how: '아무것도 잡지 않고 두 발로 10초쯤 서 있어요' },
        { id: 'm42', name: '혼자 걷기', from: 8.2, to: 17.6, how: '아무것도 잡지 않고 다섯 걸음쯤 걸어요' }
    ];

    /* 영유아 건강검진 — d: 생후 일, m: 생후 개월 (끝 달은 그달이 끝나는 날까지) */
    var ROUNDS = [
        { n: 1, d: [14, 35] },
        { n: 2, m: [4, 6] },
        { n: 3, m: [9, 12], dev: true },
        { n: 4, m: [18, 24], dev: true, oral: [18, 29] },
        { n: 5, m: [30, 36], dev: true, oral: [30, 41] },
        { n: 6, m: [42, 48], dev: true, oral: [42, 53] },
        { n: 7, m: [54, 60], dev: true, oral: [54, 65] },
        { n: 8, m: [66, 71], dev: true }
    ];

    /* ---------- 이맘때 놀이 (빌드 300) ----------
       장난감 큐레이터 놀이 처방전(toy/data.js playData)에서 몸을 쓰는 놀이를 단계마다 둘씩.
       ⚠️ 제목 · 설명은 data.js 그대로 옮겼다 — 거기를 고치면 여기도 같이. '하는 법' 은 큐레이터의 그 놀이로 간다 (?play=번호) */
    var PLAYS = {
        newborn: ['p22', 'p02'], tummy: ['p22', 'p02'], flip: ['p02', 'p20'],
        crawl: ['p08', 'p19'], stand: ['p74', 'p102'], walk: ['p101', 'p11']
    };
    var PLAY = {
        p22:  ['엄마 배 위 터미타임', '바닥 터미타임을 싫어하는 아기에게 좋아요. 엄마도 누워서 쉴 수 있어요.'],
        p02:  ['거울 속 친구랑 눈싸움', '아기는 사람 얼굴 보는 걸 좋아해요. 터미타임 할 때 거울을 세워 주면 얼굴을 보려고 고개를 들어요.'],
        p20:  ['이불 속 까꿍 보물찾기', '이불을 덮고 누워 손이나 발을 살짝 내밀어 아기가 찾게 해요.'],
        p08:  ['엄마 터널 통과하기', '배밀이나 기어가기를 시작할 때, 엄마는 가만히 있고 아기가 움직이는 놀이예요.'],
        p19:  ['이불 터널 탈출기', '배밀이하는 아기에게 딱 맞는 놀이. 엄마 다리 사이를 기어가게 만들어요.'],
        p74:  ['꿀벌 쿵 장애물 피하기', '막 서기 시작해서 잘 넘어질 때, 푹신한 데서 넘어 다니며 놀아요.'],
        p102: ['택배 상자 밀고 배달 가기', '그림책을 넣어 묵직하게 만든 상자는 밀어도 휙 미끄러지지 않아요. 걸음마를 막 뗀 아이가 짚고 밀며 걷기 좋아요.'],
        p101: ['테이프 길 따라 걷기', '혼자 걷기 시작한 아이에게 바닥에 길을 붙여 주면, 그 길을 벗어나지 않으려고 한 발 한 발 애써요.'],
        p11:  ['거인 발 밟기 놀이', '걸음마를 떼기 시작한 아기를 아빠 발등에 올려 같이 걸어요.']
    };
    /* 단계 · 이름은 toy/playstage.js 와 같다 (MS_STAGE · ORDER · NAME) */
    var PLAY_ORDER = ['newborn', 'tummy', 'flip', 'crawl', 'stand', 'walk'];
    var PLAY_NAME = { newborn: '신생아', tummy: '터미타임', flip: '뒤집기', crawl: '배밀이', stand: '잡고 서기', walk: '걷는 아이' };
    var PLAY_MS = { m17: 'flip', m21: 'flip', m28: 'crawl', m29: 'crawl', m30: 'crawl', m34: 'stand', m35: 'stand', m42: 'walk' };

    /* ---------- 이제 집에서 챙길 것 (빌드 300) ----------
       st — 0 처음부터 · 1 뒤집기 · 2 기기 · 3 잡고 서기 · 4 걷기. 근거는 파일 위 p300 설명과 같다 (공공기관 권고 · 통계만) */
    var SAFE_KEY = 'tosil_dv_safe';
    var SAFE_NAME = ['갓난아기', '뒤집기', '기기', '잡고 서기', '걷기'];
    var SAFE = [
        { id: 's1',  st: 0, t: '기저귀 갈 때 한 손은 아기 몸에',               d: '기저귀 갈이대에서 떨어진 사고가 2021년보다 182.4% 늘었어요' },
        { id: 's2',  st: 0, t: '유모차 · 카시트는 잠깐이라도 안전띠',           d: '0살 아기 사고 10건 중 6건이 떨어지는 사고예요' },
        { id: 's3',  st: 1, t: '침대엔 안전 난간, 바닥엔 푹신한 매트',           d: '아기가 떨어지는 사고의 절반 가까이가 침대에서 나요' },
        { id: 's4',  st: 2, t: '바닥의 동전 · 건전지 · 자석 바로 치우기',        d: '삼키면 숨이 막히거나 위장이 다칠 수 있어요' },
        { id: 's5',  st: 2, t: '콘센트에 커버 끼우기',                          d: '' },
        { id: 's6',  st: 2, t: '약 · 세제는 높은 곳에 두고 잠그기',              d: '' },
        { id: 's7',  st: 3, t: '서랍장 · 책장이 넘어지지 않게 고정하기',          d: '' },
        { id: 's8',  st: 3, t: '가구 모서리 보호대, 문 닫힘 방지 달기',           d: '' },
        { id: 's9',  st: 3, t: '전기밥솥 · 가습기는 손이 닿지 않는 곳에',         d: '커피포트 · 고데기 전선은 짧게, 쓰고 나면 바로 치워요' },
        { id: 's10', st: 4, t: '의자 · 침대를 창문 가까이 두지 않기',             d: '' },
        { id: 's11', st: 4, t: '바닥 장난감 치우고 미끄럼 방지 매트 깔기',        d: '걸음마를 떼면 미끄러지고 넘어지는 사고가 가장 많아요' },
        { id: 's12', st: 4, t: '욕실 바닥에 미끄럼 방지 스티커',                 d: '' }
    ];

    function $(id) { return document.getElementById(id); }
    function esc(t) {
        return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function getJSON(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function day0(d) { var t = new Date(d); t.setHours(0, 0, 0, 0); return t; }
    function parseKey(k) {
        var m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(String(k || ''));
        if (!m) return null;
        var d = new Date(+m[1], +m[2] - 1, +m[3]);
        return isNaN(d.getTime()) ? null : d;
    }
    function addDays(d, n) { var t = new Date(d); t.setDate(t.getDate() + n); return day0(t); }
    /* 생후 N개월이 되는 날 — 1월 31일생의 1개월은 2월 말일 */
    function addMonths(d, n) {
        var y = d.getFullYear(), m = d.getMonth() + n, last = new Date(y, m + 1, 0).getDate();
        return new Date(y, m, Math.min(d.getDate(), last));
    }
    function monthsBetween(a, b) {
        var m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
        if (b.getDate() < a.getDate()) m--;
        return m;
    }
    function ageText(a, b) {
        var m = monthsBetween(a, b);
        if (m < 0) return '';
        var dd = Math.round((day0(b) - addMonths(a, m)) / DAY);
        return m + '개월' + (dd ? ' ' + dd + '일' : '');
    }
    function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
    function ymdText(d) { return d.getFullYear() + '년 ' + md(d); }
    function josa(w, a, b) {
        var c = String(w || '').charCodeAt(String(w || '').length - 1);
        return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? a : b;
    }
    function babyName() { return String(get('tosil_babyName') || '').trim(); }
    /* 3.8 → '3개월 말' · 9.2 → '9개월 초' · 11.4 → '11개월 중순' */
    function monthWord(x) {
        var m = Math.floor(x), f = x - m;
        return m + '개월 ' + (f < 0.34 ? '초' : (f < 0.67 ? '중순' : '말'));
    }
    function lite() { return document.documentElement.classList.contains('play-lite'); }

    /* ---------- 나이 ---------- */
    function birth() {
        try { if (window.BabyAge) { var b = window.BabyAge.start('real'); if (b) return day0(b); } } catch (e) {}
        var d = parseKey(get('tosil_startDate'));
        return d ? day0(d) : null;
    }
    function devStart() {
        try { if (window.BabyAge) { var s = window.BabyAge.start(); if (s) return day0(s); } } catch (e) {}
        return birth();
    }
    function corrected() { try { return !!(window.BabyAge && window.BabyAge.on()); } catch (e) { return false; } }

    /* ---------- 도감 도장 ----------
       저장 형식이 섞여 있다: 'YYYY. MM. DD' · 'YYYY-MM-DD' · 옛 문자열 배열(날짜 없음) · '예전 기록 🤍' */
    function stamps() {
        var raw = getJSON('tosil_milestones', []), out = {};
        if (!Array.isArray(raw)) return out;
        raw.forEach(function (a) {
            var id = typeof a === 'string' ? a : (a && a.id);
            if (!id) return;
            var raw = typeof a === 'string' ? '' : a.date, d = parseKey(raw), n = Number(raw);
            if (!d && n > 946684800000) d = new Date(n);
            out[id] = { date: d ? day0(d) : null };
        });
        return out;
    }

    /* ---------- 모양 ---------- */
    function css() {
        if ($('dv-style')) return;
        var s = document.createElement('style');
        s.id = 'dv-style';
        s.textContent =
            /* 성장 안 두 칸 */
            '#gr-tabs{display:flex;gap:0;margin:0 0 14px;background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:4px;}' +
            '#gr-tabs button{flex:1;border:none;background:transparent;padding:12px 0;border-radius:12px;font-size:14px;font-weight:900;color:var(--text-sub);cursor:pointer;font-family:inherit;letter-spacing:-0.3px;}' +
            '#gr-tabs button.on{background:#F0EEFB;color:#6A61CE;}' +
            'body.dark-mode #gr-tabs button.on{background:rgba(155,147,232,0.18);color:#C9C3F5;}' +
            '#dv-root .gr-card{border-radius:20px;padding:22px 20px;box-shadow:0 4px 12px rgba(0,0,0,0.03);margin-bottom:14px;}' +
            '#dv-root .dv-h2{font-size:18px;font-weight:900;margin:0 0 6px;color:var(--text-m);letter-spacing:-0.5px;}' +
            '#dv-root .dv-who{font-size:13px;font-weight:800;color:var(--text-m);margin-bottom:6px;}' +
            '#dv-root .dv-lead{font-size:13px;font-weight:700;color:var(--text-s);line-height:1.6;word-break:keep-all;}' +
            '#dv-root .dv-chart{margin:16px -4px 4px;}' +
            '#dv-root .dv-chart svg{display:block;width:100%;height:auto;overflow:visible;}' +
            '#dv-root .dv-grid{stroke:var(--border);stroke-width:1;}' +
            '#dv-root .dv-tick{fill:var(--text-sub);font-size:11px;font-weight:700;}' +
            '#dv-root .dv-lab{fill:var(--text-m);font-size:12px;font-weight:800;}' +
            '#dv-root .dv-lab.done{fill:#8A6A2A;}' +
            '#dv-root .b-open{fill:#D6D0F4;}' +
            '#dv-root .b-done{fill:#EFDFB6;}' +
            '#dv-root .dv-dot{fill:#B98A2E;stroke:var(--bg-card);stroke-width:2;}' +
            '#dv-root .dv-check{fill:none;stroke:#FFFFFF;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}' +
            '#dv-root .dv-nowline{stroke:#7F77DD;stroke-width:1.6;stroke-dasharray:3 3;}' +
            '#dv-root .dv-nowtag{fill:#6A61CE;font-size:11px;font-weight:900;}' +
            '#dv-root .dv-key{display:flex;gap:14px;flex-wrap:wrap;font-size:11px;font-weight:700;color:var(--text-sub);margin:4px 2px 0;}' +
            '#dv-root .dv-key i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#B98A2E;margin-right:5px;vertical-align:-1px;}' +
            '#dv-root .dv-key i.bar{width:16px;height:8px;border-radius:4px;background:#D6D0F4;}' +
            '#dv-root .dv-key i.line{width:0;height:10px;border-radius:0;border-left:1.6px dashed #7F77DD;background:none;margin-right:6px;}' +
            /* 여섯 줄 */
            '#dv-root .dv-list{margin-top:14px;border-top:1px solid var(--border);}' +
            '#dv-root .dv-row{padding:14px 2px;border-bottom:1px solid var(--border);}' +
            '#dv-root .dv-row:last-child{border-bottom:none;padding-bottom:2px;}' +
            '#dv-root .dv-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}' +
            '#dv-root .dv-name{font-size:14px;font-weight:900;color:var(--text-m);letter-spacing:-0.3px;}' +
            '#dv-root .dv-when{font-size:12px;font-weight:700;color:var(--text-s);margin-top:3px;line-height:1.5;word-break:keep-all;}' +
            '#dv-root .dv-row.done .dv-when{color:#8A6A2A;font-weight:800;}' +
            '#dv-root .dv-how{font-size:12px;font-weight:600;color:var(--text-sub);margin-top:4px;line-height:1.55;word-break:keep-all;}' +
            '#dv-root .dv-past{font-size:12px;font-weight:700;color:var(--text-s);margin-top:10px;line-height:1.6;word-break:keep-all;}' +
            '#dv-root .dv-btn{flex:0 0 auto;border:none;background:var(--bg-sub);color:var(--text-m);font-size:13px;font-weight:800;padding:8px 13px;border-radius:12px;cursor:pointer;font-family:inherit;}' +
            '#dv-root .dv-link{flex:0 0 auto;border:none;background:none;color:var(--text-sub);font-size:12px;font-weight:800;padding:6px 2px;cursor:pointer;font-family:inherit;}' +
            /* 막대 읽는 법 */
            '#dv-root details.dv-more{margin-top:14px;background:var(--bg-sub);border-radius:14px;padding:0 14px;}' +
            '#dv-root details.dv-more summary{list-style:none;cursor:pointer;padding:13px 0;font-size:13px;font-weight:800;color:var(--text-m);}' +
            '#dv-root details.dv-more summary::-webkit-details-marker{display:none;}' +
            '#dv-root details.dv-more summary:after{content:"›";float:right;color:var(--text-sub);transition:transform .2s;}' +
            '#dv-root details.dv-more[open] summary:after{transform:rotate(90deg);}' +
            '#dv-root .dv-more p{margin:0 0 10px;font-size:12px;font-weight:600;color:var(--text-s);line-height:1.65;word-break:keep-all;}' +
            '#dv-root .dv-src{font-size:11px !important;color:var(--text-sub) !important;padding-bottom:4px;}' +
            /* 검진 */
            '#dv-root .dv-ck-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;}' +
            '#dv-root .dv-chip{flex:0 0 auto;font-size:12px;font-weight:900;padding:5px 10px;border-radius:10px;background:#F2F0FC;color:#6A61CE;}' +
            '#dv-root .dv-chip.now{background:#F6EDD8;color:#8A6A2A;}' +
            '#dv-root .dv-ck-when{font-size:14px;font-weight:900;color:var(--text-m);margin-top:10px;}' +
            '#dv-root .dv-ck-date{font-size:13px;font-weight:700;color:var(--text-s);margin-top:3px;}' +
            '#dv-root .dv-ck-what{font-size:13px;font-weight:600;color:var(--text-s);line-height:1.6;margin-top:10px;word-break:keep-all;}' +
            '#dv-root .dv-ck-oral{font-size:12px;font-weight:700;color:var(--text-s);margin-top:8px;line-height:1.55;word-break:keep-all;}' +
            '#dv-root .dv-ck-foot{font-size:11px;font-weight:600;color:var(--text-sub);line-height:1.6;margin-top:12px;word-break:keep-all;}' +
            '#dv-root .dv-nb{white-space:nowrap;}' +
            '#dv-root .dv-ck-oral b{font-weight:800;color:var(--text-m);}' +
            /* 이어 보기 */
            '#dv-root .dv-go{display:flex;justify-content:space-between;gap:8px;margin-top:12px;padding-top:2px;}' +
            '#dv-root .dv-go button{border:none;background:none;color:var(--text-s);font-size:13px;font-weight:800;padding:8px 2px;cursor:pointer;font-family:inherit;}' +
            /* 밤 화면 */
            'body.dark-mode #dv-root .dv-lab.done{fill:#D2A340;}' +
            'body.dark-mode #dv-root .b-open{fill:rgba(155,147,232,0.34);}' +
            'body.dark-mode #dv-root .b-done{fill:rgba(210,163,64,0.32);}' +
            'body.dark-mode #dv-root .dv-dot{fill:#D2A340;}' +
            'body.dark-mode #dv-root .dv-check{stroke:#221E1A;}' +
            'body.dark-mode #dv-root .dv-nowline{stroke:#9B93E8;}' +
            'body.dark-mode #dv-root .dv-nowtag{fill:#C9C3F5;}' +
            'body.dark-mode #dv-root .dv-key i{background:#D2A340;}' +
            'body.dark-mode #dv-root .dv-key i.bar{background:rgba(155,147,232,0.34);}' +
            'body.dark-mode #dv-root .dv-key i.line{border-left-color:#9B93E8;background:none;}' +
            'body.dark-mode #dv-root .dv-row.done .dv-when{color:#D2A340;}' +
            'body.dark-mode #dv-root .dv-chip{background:rgba(155,147,232,0.16);color:#C9C3F5;}' +
            'body.dark-mode #dv-root .dv-chip.now{background:rgba(210,163,64,0.18);color:#E3BE78;}' +
            /* 이맘때 해 주면 좋은 것 · 집에서 챙길 것 (빌드 300) */
            '#dv-root .dv-sub{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:900;color:var(--text-m);margin:0 0 8px;letter-spacing:-0.2px;}' +
            '#dv-root .dv-tag{font-size:11px;font-weight:800;color:#6A61CE;background:#F2F0FC;border-radius:8px;padding:3px 7px;}' +
            '#dv-root .dv-who-box{background:var(--bg-sub);border-radius:14px;padding:13px 14px;margin-top:10px;}' +
            '#dv-root .dv-ul{margin:0;padding:0;list-style:none;}' +
            '#dv-root .dv-ul li{position:relative;padding-left:12px;margin-top:4px;font-size:12.5px;font-weight:700;color:var(--text-s);line-height:1.6;word-break:keep-all;}' +
            '#dv-root .dv-ul li:before{content:"";position:absolute;left:1px;top:9px;width:4px;height:4px;border-radius:50%;background:#B98A2E;}' +
            '#dv-root .dv-srcline{font-size:11px;font-weight:600;color:var(--text-sub);margin-top:9px;}' +
            '#dv-root .dv-sec{margin-top:18px;}' +
            '#dv-root .dv-play{display:block;width:100%;text-align:left;border:1px solid var(--border);background:var(--bg-card);border-radius:14px;padding:12px 14px;margin:0 0 8px;cursor:pointer;font-family:inherit;}' +
            '#dv-root .dv-play-t{display:block;font-size:14px;font-weight:900;color:var(--text-m);letter-spacing:-0.3px;}' +
            '#dv-root .dv-play-d{display:block;font-size:12px;font-weight:600;color:var(--text-s);line-height:1.55;margin-top:3px;word-break:keep-all;}' +
            '#dv-root .dv-play-go{display:block;font-size:12px;font-weight:800;color:#6A61CE;margin-top:7px;}' +
            '#dv-root .dv-morelink{display:block;margin:2px 0 0 auto;font-size:13px;}' +
            '#dv-root .dv-grp{font-size:12px;font-weight:900;color:var(--text-sub);margin:16px 2px 2px;}' +
            '#dv-root .dv-safe{display:flex;gap:11px;align-items:flex-start;width:100%;text-align:left;border:none;border-bottom:1px solid var(--border);background:none;padding:12px 2px;cursor:pointer;font-family:inherit;}' +
            '#dv-root .dv-safe i{position:relative;flex:0 0 20px;height:20px;margin-top:1px;border-radius:50%;border:2px solid #D8CFC4;box-sizing:border-box;}' +
            '#dv-root .dv-safe.on i{background:#B98A2E;border-color:#B98A2E;}' +
            '#dv-root .dv-safe.on i:after{content:"";position:absolute;left:5px;top:1.5px;width:5px;height:9px;border:solid #FFFFFF;border-width:0 2px 2px 0;transform:rotate(45deg);}' +
            '#dv-root .dv-safe b{display:block;font-size:13.5px;font-weight:800;color:var(--text-m);line-height:1.45;word-break:keep-all;}' +
            '#dv-root .dv-safe em{display:block;font-style:normal;font-size:12px;font-weight:600;color:var(--text-s);line-height:1.5;margin-top:2px;word-break:keep-all;}' +
            '#dv-root .dv-safe.on b{color:var(--text-sub);}' +
            '#dv-root .dv-safe-n{font-size:12px;font-weight:800;color:#8A6A2A;margin:12px 2px 0;}' +
            '#dv-root .dv-safe-n:empty{display:none;}' +
            'body.dark-mode #dv-root .dv-tag{background:rgba(155,147,232,0.16);color:#C9C3F5;}' +
            'body.dark-mode #dv-root .dv-play-go{color:#C9C3F5;}' +
            'body.dark-mode #dv-root .dv-safe i{border-color:#5A4D44;}' +
            'body.dark-mode #dv-root .dv-safe.on i{background:#D2A340;border-color:#D2A340;}' +
            'body.dark-mode #dv-root .dv-safe.on i:after{border-color:#221E1A;}' +
            'body.dark-mode #dv-root .dv-safe-n{color:#D2A340;}';
        document.head.appendChild(s);
    }

    /* ---------- 지도 (SVG) ---------- */
    function stateOf(mv, ageM, st) {
        if (st) return 'done';
        if (ageM == null) return 'soon';
        if (ageM < mv.from) return 'soon';
        if (ageM <= mv.to) return 'now';
        return 'past';
    }

    function chartSVG(ageM, start, S) {
        var W = 320, L = 70, R = 10, T = 24, ROW = 30, BH = 12;
        var plotB = T + ROW * MOVES.length, H = plotB + 22;
        var xMax = (ageM != null && ageM > 18) ? 24 : 18;
        function X(m) { return L + (W - L - R) * Math.max(0, Math.min(m, xMax)) / xMax; }
        function f1(n) { return Math.round(n * 10) / 10; }
        var o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="몸 발달 지도 — 큰 동작 여섯 가지가 보통 처음 나오는 때와 도장 찍은 날">'];
        for (var m = 0; m <= xMax; m += 3) {
            var gx = f1(X(m));
            o.push('<line class="dv-grid" x1="' + gx + '" x2="' + gx + '" y1="' + (T - 4) + '" y2="' + plotB + '"/>');
            o.push('<text class="dv-tick" x="' + gx + '" y="' + (plotB + 16) + '" text-anchor="' + (m === xMax ? 'end' : 'middle') + '">' + m + '</text>');
        }
        o.push('<text class="dv-tick" x="' + (L - 9) + '" y="' + (plotB + 16) + '" text-anchor="end">개월</text>');
        MOVES.forEach(function (mv, i) {
            var cy = T + i * ROW + ROW / 2, st = S[mv.id], state = stateOf(mv, ageM, st);
            o.push('<text class="dv-lab' + (state === 'done' ? ' done' : '') + '" x="' + (L - 9) + '" y="' + f1(cy + 4) + '" text-anchor="end">' + esc(mv.name) + '</text>');
            var x1 = X(mv.from), x2 = X(mv.to);
            o.push('<rect class="b-' + (state === 'done' ? 'done' : 'open') + '" x="' + f1(x1) + '" y="' + f1(cy - BH / 2) + '" width="' + f1(x2 - x1) + '" height="' + BH + '" rx="' + BH / 2 + '"/>');
            if (st && st.date && start) {
                var am = (st.date - start) / DAY / MONTH;
                if (am >= 0) {
                    var dx = f1(X(am));
                    o.push('<circle class="dv-dot" cx="' + dx + '" cy="' + f1(cy) + '" r="7"/>');
                    o.push('<path class="dv-check" d="M' + f1(dx - 3) + ' ' + f1(cy) + ' L' + f1(dx - 0.8) + ' ' + f1(cy + 2.3) + ' L' + f1(dx + 3.2) + ' ' + f1(cy - 2.4) + '"/>');
                }
            }
        });
        if (ageM != null) {
            var nx = f1(X(ageM)), anchor = nx > W - 22 ? 'end' : (nx < L + 14 ? 'start' : 'middle');
            o.push('<line class="dv-nowline" x1="' + nx + '" x2="' + nx + '" y1="' + (T - 6) + '" y2="' + plotB + '"/>');
            o.push('<text class="dv-nowtag" x="' + nx + '" y="' + (T - 10) + '" text-anchor="' + anchor + '">지금' + (ageM > xMax ? ' →' : '') + '</text>');
        }
        o.push('</svg>');
        return o.join('');
    }

    /* ---------- 여섯 줄 ---------- */
    function rowHTML(mv, ageM, start, S, nextId) {
        var st = S[mv.id], state = stateOf(mv, ageM, st), when = '보통 ' + monthWord(mv.from) + ' ~ ' + monthWord(mv.to);
        var right = '', line = '';
        if (state === 'done') {
            if (st.date) {
                line = (start && st.date >= start ? ageText(start, st.date) + '에 처음 했어요 · ' : '처음 한 날 · ') + ymdText(st.date);
                right = '<button type="button" class="dv-link" onclick="window.Develop.date(\'' + mv.id + '\')">날짜 고치기</button>';
            } else {
                line = '도장을 찍었어요 · 날짜는 아직 안 적었어요';
                right = '<button type="button" class="dv-link" onclick="window.Develop.date(\'' + mv.id + '\')">날짜 적기</button>';
            }
        } else {
            line = when + (state === 'past' ? ' · 막대가 지났어요' : '');
            right = '<button type="button" class="dv-btn" onclick="window.Develop.stamp(\'' + mv.id + '\')">했어요</button>';
        }
        return '<div class="dv-row ' + state + '" data-id="' + mv.id + '">' +
            '<div class="dv-top"><div class="dv-name">' + esc(mv.name) + (mv.id === nextId ? ' <span class="dv-chip" style="font-size:11px;padding:3px 7px;vertical-align:2px;">다음</span>' : '') + '</div>' + right + '</div>' +
            '<div class="dv-when">' + esc(line) + '</div>' +
            ((state !== 'done' && (mv.id === nextId || state === 'past')) ? '<div class="dv-how">' + esc(mv.how) + '</div>' : '') +
        '</div>';
    }

    /* 다음에 볼 동작 — 도장이 없는 것 중 막대가 먼저 시작하는 것 (막대가 이미 지난 것은 빼고) */
    function nextOf(ageM, S) {
        var c = MOVES.filter(function (mv) { return !S[mv.id] && (ageM == null || ageM <= mv.to); });
        c.sort(function (a, b) { return a.from - b.from; });
        return c.length ? c[0].id : '';
    }

    /* ---------- 이맘때 해 주면 좋은 것 (빌드 300) ---------- */
    function isPlus() {
        try { if (typeof window.isPremiumUser === 'function') return !!window.isPremiumUser(); } catch (e) {}
        return false;
    }
    /* toy/playstage.js 의 babyPlayStage 와 같은 규칙 — 플러스는 제일 앞선 도장, 아니면 개월수 */
    function playStage(S) {
        var best = -1;
        if (isPlus()) Object.keys(S).forEach(function (id) {
            var st = PLAY_MS[id];
            if (st) best = Math.max(best, PLAY_ORDER.indexOf(st));
        });
        if (best >= 0) return PLAY_ORDER[best];
        var start = devStart();
        if (!start) return null;
        var m = monthsBetween(start, day0(new Date()));
        if (m < 0) return null;
        return m < 2 ? 'newborn' : m < 4 ? 'tummy' : m < 7 ? 'flip' : m < 10 ? 'crawl' : m < 13 ? 'stand' : 'walk';
    }

    /* WHO 5세 미만 신체활동 · 좌식 · 수면 지침 (2019) — 나이대 문장 그대로 옮기지 않고 뜻만 */
    function whoHTML(ageM, S) {
        if (ageM == null) return '';
        var L;
        if (ageM < 12) {
            L = ['깨어 있을 때 바닥에서 여러 번 놀아 주세요'];
            if (!S.m29 && !S.m30 && ageM < 9) L.push('아직 기지 못하면 엎드려 놀기를 하루 30분 넘게, 여러 번 나눠서');
            L.push('유모차 · 아기 식탁 의자 · 아기띠에 한 번에 1시간 넘게 두지 않기');
            L.push('영상은 아직 보여 주지 않기');
        } else {
            L = [ageM < 36 ? '하루에 모두 합쳐 3시간은 몸을 움직이며 놀기'
                           : '하루에 모두 합쳐 3시간은 몸을 움직이고, 그중 1시간은 숨이 찰 만큼',
                 '유모차 · 아기 식탁 의자 · 아기띠에 한 번에 1시간 넘게 두지 않기, 오래 앉혀 두지 않기',
                 ageM < 24 ? '앉아서 보는 영상은 아직 권하지 않아요' : '영상은 하루 1시간까지, 적을수록 좋아요'];
        }
        return '<div class="dv-who-box"><div class="dv-sub">WHO가 권하는 하루</div><ul class="dv-ul">' +
            L.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
            '<div class="dv-srcline">WHO 5세 미만 신체활동 · 좌식 · 수면 지침 (2019)</div></div>';
    }

    function playsHTML(stage) {
        var ids = stage && PLAYS[stage];
        if (!ids) return '';
        return '<div class="dv-sec"><div class="dv-sub">이맘때 놀이 <span class="dv-tag">' + esc(PLAY_NAME[stage]) + ' 시기</span></div>' +
            ids.map(function (id) {
                var p = PLAY[id];
                return '<button type="button" class="dv-play" onclick="location.href=\'./toy/index.html?play=' + id + '\'">' +
                    '<span class="dv-play-t">' + esc(p[0]) + '</span>' +
                    '<span class="dv-play-d">' + esc(p[1]) + '</span>' +
                    '<span class="dv-play-go">하는 법 ›</span></button>';
            }).join('') +
            '<button type="button" class="dv-link dv-morelink" onclick="location.href=\'./toy/index.html\'">놀이 더 보기 ›</button></div>';
    }

    /* ---------- 이제 집에서 챙길 것 (빌드 300) ---------- */
    function safeStage(ageM, S) {
        var s = 0;
        if (S.m17 || S.m21) s = 1;
        if (S.m29 || S.m30) s = Math.max(s, 2);
        if (S.m34 || S.m35) s = Math.max(s, 3);
        if (S.m41 || S.m42) s = Math.max(s, 4);
        if (ageM != null) s = Math.max(s, ageM < 4 ? 0 : ageM < 7 ? 1 : ageM < 10 ? 2 : ageM < 13 ? 3 : 4);
        return s;
    }
    function safeDone() {
        var a = getJSON(SAFE_KEY, []);
        return Array.isArray(a) ? a : [];
    }
    function safeItem(x, done) {
        var on = done.indexOf(x.id) > -1;
        return '<button type="button" class="dv-safe' + (on ? ' on' : '') + '" data-id="' + x.id + '" aria-pressed="' + on + '" ' +
            'onclick="window.Develop.safe(\'' + x.id + '\')"><i></i><span><b>' + esc(x.t) + '</b>' +
            (x.d ? '<em>' + esc(x.d) + '</em>' : '') + '</span></button>';
    }
    function safeCount() {
        var g = $('dv-safe-now');
        if (!g) return '';
        var all = g.querySelectorAll('.dv-safe'), on = g.querySelectorAll('.dv-safe.on');
        return on.length ? all.length + '개 중 ' + on.length + '개 해 뒀어요' : '';
    }
    function safeHTML(ageM, S) {
        var cur = safeStage(ageM, S), done = safeDone();
        var now = SAFE.filter(function (x) { return x.st === cur; });
        var soon = SAFE.filter(function (x) { return x.st === cur + 1; });
        var rest = SAFE.filter(function (x) { return x.st !== cur && x.st !== cur + 1; });
        var shown = now.concat(soon), n = shown.filter(function (x) { return done.indexOf(x.id) > -1; }).length;
        return '<div class="box-main gr-card" id="dv-safe">' +
            '<div class="dv-ck-head"><h2 class="dv-h2" style="margin:0;">이제 집에서 챙길 것</h2>' +
                '<span class="dv-chip">' + esc(SAFE_NAME[cur]) + ' 시기</span></div>' +
            '<div class="dv-lead" style="margin-top:6px;">영유아 안전사고 4건 중 3건은 집에서 나요. 움직임이 늘 때마다 다치는 곳도 바뀌어요. 해 둔 것은 눌러서 표시해 두세요.</div>' +
            '<div id="dv-safe-now">' +
                '<div class="dv-grp">지금</div>' + now.map(function (x) { return safeItem(x, done); }).join('') +
                (soon.length ? '<div class="dv-grp">곧 · ' + esc(SAFE_NAME[cur + 1]) + '</div>' + soon.map(function (x) { return safeItem(x, done); }).join('') : '') +
            '</div>' +
            '<div class="dv-safe-n" id="dv-safe-n">' + (n ? shown.length + '개 중 ' + n + '개 해 뒀어요' : '') + '</div>' +   // 0개일 땐 비워 둔다
            (rest.length ? '<details class="dv-more"><summary>다른 시기 것도 보기</summary>' +
                rest.map(function (x) { return safeItem(x, done); }).join('') + '<div style="height:6px;"></div></details>' : '') +
            '<details class="dv-more"><summary>어디서 나온 이야기예요?</summary>' +
                '<p>한국소비자원이 2024년에 접수한 위해정보를 보면, 영유아 안전사고의 75%가 집에서 났어요. 집에서 난 사고의 41.5%가 떨어지는 사고였고, 그중 47.7%가 침대였어요. 기저귀 갈이대에서 떨어진 사고는 144건으로 2021년 51건보다 182.4% 늘었어요.</p>' +
                '<p>공정거래위원회와 한국소비자원이 어린이 안전사고를 발달 단계별로 나눠 보니, 0살은 떨어지는 사고가 62.4%로 가장 많았고 걸음마를 뗀 뒤로는 미끄러지고 넘어지는 사고가 가장 많았어요.</p>' +
                '<p>챙길 것은 질병관리청 영유아 손상예방 자료, 공정거래위원회 · 한국소비자원 권고, 정책브리핑 어린이 안전사고 예방수칙, 소방 가정 안전수칙에서 골랐어요.</p>' +
                '<p class="dv-src">출처: 한국소비자원 위해정보 분석 (2025) · 공정거래위원회 · 한국소비자원 (2024) · 질병관리청 영유아 손상예방 (2026)</p>' +
            '</details>' +
        '</div>';
    }
    function toggleSafe(id) {
        var a = safeDone(), i = a.indexOf(id);
        if (i > -1) a.splice(i, 1); else a.push(id);
        set(SAFE_KEY, JSON.stringify(a));
        /* 다시 그리지 않고 그 칸만 바꾼다 — 접어 둔 '다른 시기 것도 보기' 를 연 채로 누를 수 있다 */
        [].forEach.call(document.querySelectorAll('#dv-safe .dv-safe[data-id="' + id + '"]'), function (b) {
            var on = i === -1;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var c = $('dv-safe-n');
        if (c) c.textContent = safeCount();
    }

    function careHTML(ageM, S) {
        var who = whoHTML(ageM, S), plays = playsHTML(playStage(S));
        if (!who && !plays) return '';
        return '<div class="box-main gr-card" id="dv-care">' +
            '<h2 class="dv-h2">이맘때 해 주면 좋은 것</h2>' + who + plays + '</div>';
    }

    /* ---------- 검진 ---------- */
    function roundWindow(r, b) {
        if (r.d) return [addDays(b, r.d[0]), addDays(b, r.d[1])];
        return [day0(addMonths(b, r.m[0])), addDays(addMonths(b, r.m[1] + 1), -1)];
    }
    function checkupHTML(b) {
        if (!b || lite()) return '';
        var today = day0(new Date()), pick = null, win = null;
        for (var i = 0; i < ROUNDS.length; i++) {
            var w = roundWindow(ROUNDS[i], b);
            if (today <= w[1]) { pick = ROUNDS[i]; win = w; break; }
        }
        if (!pick) return '';
        var open = today >= win[0], left = Math.round((win[1] - today) / DAY), until = Math.round((win[0] - today) / DAY);
        var chip = open ? '<span class="dv-chip now">지금 받을 때' + (left <= 30 ? ' · ' + (left ? left + '일 남음' : '오늘까지') : '') + '</span>'
                        : '<span class="dv-chip">' + (until <= 1 ? '내일부터' : until + '일 뒤부터') + '</span>';
        var range = pick.d ? '생후 ' + pick.d[0] + '~' + pick.d[1] + '일' : '생후 ' + pick.m[0] + '~' + pick.m[1] + '개월';
        var what = pick.dev ? '키 · 몸무게 · 머리둘레를 재고, 발달 선별검사(K-DST)와 상담을 받아요.'
                            : '키 · 몸무게 · 머리둘레를 재고, 진찰과 상담을 받아요.';
        var oral = '';
        if (pick.oral) {
            var ow = [day0(addMonths(b, pick.oral[0])), addDays(addMonths(b, pick.oral[1] + 1), -1)];
            oral = '<div class="dv-ck-oral"><b>구강검진도 이때 받을 수 있어요</b><br>생후 ' + pick.oral[0] + '~' + pick.oral[1] + '개월 · ' + ymdText(ow[0]) + ' ~ ' + ymdText(ow[1]) + '</div>';
        }
        return '<div class="box-main gr-card" id="dv-checkup">' +
            '<div class="dv-ck-head"><h2 class="dv-h2" style="margin:0;">영유아 검진</h2>' + chip + '</div>' +
            '<div class="dv-ck-when">' + pick.n + '차 · ' + range + '</div>' +
            '<div class="dv-ck-date">' + ymdText(win[0]) + ' ~ ' + ymdText(win[1]) + (pick.d ? '쯤' : '') + '</div>' +
            '<div class="dv-ck-what">' + what + '</div>' + oral +
            '<div class="dv-ck-foot">날짜는 태어난 날로 센 거예요. 정확한 기간은 국민건강보험공단(<span class="dv-nb">1577-1000</span>)에서 확인할 수 있어요. 기간이 지나면 그 차수는 무료로 받을 수 없어요.</div>' +
        '</div>';
    }

    /* ---------- 그리기 ---------- */
    function render() {
        var root = $('dv-root');
        if (!root) return;
        css();
        var start = devStart(), b = birth(), S = stamps(), today = day0(new Date());
        /* 예정일 전 이른둥이(교정 나이가 아직 0 전) · 태어나기 전 — 지금 선을 긋지 않는다 */
        var ageM = (start && today >= start) ? (today - start) / DAY / MONTH : null;
        var nm = babyName(), who = '';
        if (start) {
            var age = today >= start ? (corrected() ? '교정 ' : '생후 ') + ageText(start, today)
                    : (corrected() ? '예정일까지 ' + Math.round((start - today) / DAY) + '일' : '태어나면 지금 자리가 보여요');
            who = (nm ? esc(nm) + ' · ' : '') + age;
        }
        var done = MOVES.filter(function (mv) { return S[mv.id]; }).length;
        var nextId = nextOf(ageM, S);
        var lead = 'WHO가 지켜본 건강한 아기 100명 중 98명이 처음 해낸 때를 막대로 그렸어요. ' +
                   '첫 순간 도감에 도장을 찍으면 그날이 막대 위에 점으로 찍혀요.';
        var html =
            (window.GrowMonth ? window.GrowMonth.entryHTML() : '') +   // 이달의 자람 (빌드 301 · growmonth.js)
            '<div class="box-main gr-card">' +
                '<h2 class="dv-h2">앉기 · 서기 · 걷기</h2>' +
                (who ? '<div class="dv-who">' + who + (done ? ' · 6개 중 ' + done + '개 했어요' : '') + '</div>' : '<div class="dv-who">아기 태어난 날을 넣으면 지금 자리가 보여요</div>') +
                '<div class="dv-lead">' + lead + '</div>' +
                '<div class="dv-chart">' + chartSVG(ageM, start, S) + '</div>' +
                '<div class="dv-key"><span><i class="bar"></i>보통 처음 하는 때</span><span><i></i>도장 찍은 날</span>' + (ageM != null ? '<span><i class="line"></i>지금</span>' : '') + '</div>' +
                '<div class="dv-list">' + MOVES.map(function (mv) { return rowHTML(mv, ageM, start, S, nextId); }).join('') + '</div>' +
                (MOVES.some(function (mv) { return stateOf(mv, ageM, S[mv.id]) === 'past'; })
                    ? '<div class="dv-past">막대가 지난 동작을 이미 했다면 \'했어요\'로 도장을 찍어 두세요. 아직이라면 다음 영유아 검진 때 물어보면 돼요.</div>' : '') +
                '<details class="dv-more"><summary>막대는 이렇게 읽어요</summary>' +
                    '<p>WHO가 가나 · 인도 · 노르웨이 · 오만 · 미국 아기 816명을 두 돌 무렵까지 지켜본 기록이에요. 막대는 그중 100명 중 98명이 처음 해낸 때예요.</p>' +
                    '<p>막대 안에서는 앞쪽이든 끝쪽이든 건강한 아기들 사이의 자연스러운 차이예요. 그래서 평균 같은 금은 긋지 않았어요.</p>' +
                    '<p>네발 기기 없이 지나가는 아기도 있어요. 이 연구에서는 100명 중 4명쯤이었어요.</p>' +
                    (corrected() ? '<p>예정일보다 일찍 태어난 아기는 두 돌까지 예정일부터 센 나이(교정 나이)로 봐요.</p>' : '') +
                    '<p class="dv-src">출처: WHO Motor Development Study (Acta Paediatrica, 2006)</p>' +
                '</details>' +
                '<div class="dv-go">' +
                    '<button type="button" onclick="window.openMilestoneModal && window.openMilestoneModal()">첫 순간 도감 열기 ›</button>' +
                '</div>' +
            '</div>' +
            careHTML(ageM, S) + safeHTML(ageM, S) +   // 빌드 300
            checkupHTML(b);
        root.innerHTML = html;
    }

    /* ---------- 두 칸 ----------
       tab  — 사람이 칸을 눌렀을 때 (기억한다)
       show — 보여 주기만 (다른 화면에서 들어올 때 기억을 덮어쓰지 않는다) */
    function tab(t) {
        if (t !== 'dev') t = 'size';
        set(TAB_KEY, t);
        show(t);
    }
    function show(t) {
        var size = $('gr-view-size'), dev = $('dv-root'), bar = $('gr-tabs');
        if (bar) [].forEach.call(bar.querySelectorAll('button'), function (x) {
            var on = x.getAttribute('data-t') === t;
            x.classList.toggle('on', on);
            x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (size) size.style.display = t === 'size' ? '' : 'none';
        if (dev) dev.style.display = t === 'dev' ? '' : 'none';
        if (t === 'dev') { hook(); render(); }
    }

    function open(fromChip) {
        css();
        show(fromChip && get(TAB_KEY) === 'dev' ? 'dev' : 'size');
    }

    /* 도장이 바뀌면 (여기서 · 도감에서 · 짝꿍 폰에서) 열려 있는 지도를 다시 그린다 */
    function shown() { var r = $('dv-root'); return !!(r && r.style.display !== 'none' && r.offsetParent); }
    function hook() {
        ['updateMilestoneCounter', 'pickMilestoneDate', 'closeMilestoneDate'].forEach(function (name) {
            var orig = window[name];
            if (typeof orig !== 'function' || orig.__dv) return;
            var w = function () {
                var r = orig.apply(this, arguments);
                try { if (shown()) render(); } catch (e) {}
                return r;
            };
            w.__dv = true;
            window[name] = w;
        });
    }

    /* 날짜를 비운다 — 도감은 빈 날짜를 '날짜 기록' 단추로 보여 준다.
       editedAt 을 달아야 짝꿍 폰의 '오늘 날짜' 가 합칠 때 되돌려 놓지 않는다 (milestonesync.js earlier) */
    function clearDate(id) {
        var arr = getJSON('tosil_milestones', []), hit = false;
        if (!Array.isArray(arr)) return;
        arr = arr.map(function (a) {
            if (a && typeof a === 'object' && a.id === id) { hit = true; return { id: id, date: '', editedAt: Date.now() }; }
            return a;
        });
        if (!hit) return;
        set('tosil_milestones', JSON.stringify(arr));
        var alt = getJSON('tosil_milestone_dates', {});
        if (alt && typeof alt === 'object' && alt[id]) { delete alt[id]; set('tosil_milestone_dates', JSON.stringify(alt)); }
        if (typeof window.syncMilestonesToFirebase === 'function') { try { window.syncMilestonesToFirebase(); } catch (e) {} }
    }

    /* 했어요 — 도장을 찍고, 언제였는지 바로 묻는다 (지난주에 처음 앉았을 수 있다).
       막대가 지난 동작이면 오늘 한 일이 아닐 테니 날짜를 비워 둔다 — 안 고르고 닫으면 '날짜 모름' 으로 남는다 */
    function stamp(id) {
        if (typeof window.toggleMilestone !== 'function') return;
        if (stamps()[id]) return;
        hook();
        var start = devStart(), mv = null;
        for (var i = 0; i < MOVES.length; i++) if (MOVES[i].id === id) mv = MOVES[i];
        var ageM = start ? (day0(new Date()) - start) / DAY / MONTH : null;
        window.toggleMilestone(id);
        if (mv && ageM != null && ageM > mv.to) clearDate(id);
        render();
        /* ⚠️ '도감 ○○에 도장을 찍었어요' 알림을 띄웠더니 날짜 창의 '고르기' 단추를 가렸다.
              날짜 창 맨 위에 도감 이름('첫걸음' · '잡고 옆으로 걷기')이 나와서 알림 없이도 어느 칸인지 보인다 */
        if (typeof window.editMilestoneDate === 'function') setTimeout(function () { window.editMilestoneDate(id); }, 220);
    }
    function date(id) {
        hook();
        if (typeof window.editMilestoneDate === 'function') window.editMilestoneDate(id);
    }

    window.Develop = { open: open, tab: tab, render: render, stamp: stamp, date: date, safe: toggleSafe, MOVES: MOVES, ROUNDS: ROUNDS,
        /* 이달의 자람(growmonth.js · 빌드 301)이 같은 셈을 쓴다 — 나이 · 도장 · 다음 동작 · 집 안전 · 검진 기간.
           show 는 칸을 기억하지 않고 보여 주기만 (알림으로 들어올 때) */
        api: { birth: birth, devStart: devStart, corrected: corrected, monthsBetween: monthsBetween, ageText: ageText,
               monthWord: monthWord, stamps: stamps, nextOf: nextOf, safeStage: safeStage, safeDone: safeDone,
               SAFE: SAFE, SAFE_NAME: SAFE_NAME, MOVES: MOVES, ROUNDS: ROUNDS, roundWindow: roundWindow, show: show, lite: lite } };
    try { css(); } catch (e) {}   // 두 칸 단추는 index.html 에 먼저 있다 — 성장을 열기 전에도 모양이 잡혀 있게
})();

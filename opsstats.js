/* ============================================================
   배냇함 — 숫자 보기 (opsstats.js · 빌드 320)

   관리자 화면(설정 → 앱 버전 다섯 번) '숫자 보기'.
   다운로드가 안 느는데 들어온 사람이 어디서 빠지는지 몰라서, 고칠 곳을 감으로 정하고 있었다.
   서버 opsStats(관리자만)가 센 숫자를 보여 준다.

     사람   가입한 사람 · 이번 7일 새로 · 최근 7일에 연 사람 · 가입하고 일주일 뒤에도 연 사람
            주마다 새로 가입한 사람 (8주)
     집     쓰기 시작한 집 → 기록을 남긴 집 → 짝꿍을 초대한 집 → 짝꿍이 들어온 집 → 문답을 같이 쓴 집
            ('짝꿍을 초대한 집' 은 빌드 322 서버부터 — 옛 서버면 그 칸만 빠진다)
            제일 많이 빠지는 곳을 한 줄로 짚는다 (몇 집 중 몇 집 — 집이 적을 땐 퍼센트가 크게 흔들려서)
            지금도 쓰는 집(최근 7일에 기록이나 문답)은 깔때기 밖에 따로
     문답   둘 다 쓴 쪽 · 최근 7일에 열린 쪽

   ⚠️ 숫자만 받는다. 이름 · 아기 이름 · 글 · 가족 코드는 서버가 돌려주지 않는다.
   ⚠️ 우리 집(관리자가 들어 있는 방)과 그 방 사람, 심사용 계정은 서버에서 뺀다.
   ⚠️ 안드로이드 설치 수 · 스토어 방문자는 여기 없다 — 플레이 콘솔 통계에서 본다.
   index.html 에서 feedback.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.openOpsStats) return;

    var C = { bg: '#18181B', card: '#27272A', line: '#3F3F46', ink: '#FFFFFF', sub: '#A1A1AA', mute: '#71717A',
              purple: '#7F77DD', bar: '#3B3655', warn: '#E5A45C' };
    var cache = null, cachedAt = 0, busy = null;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function n(x) { return Number(x || 0).toLocaleString('ko-KR'); }
    function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
    function pad(x) { return (x < 10 ? '0' : '') + x; }
    function when(t) {
        var d = new Date(t);
        return d.getFullYear() + '. ' + pad(d.getMonth() + 1) + '. ' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    /* 5분 안에 다시 열면 받아 둔 숫자를 쓴다 ('다시 세기' 는 새로 센다) */
    function fetchStats(force) {
        if (!force && cache && Date.now() - cachedAt < 5 * 60 * 1000) return Promise.resolve(cache);
        if (busy) return busy;
        if (typeof window.httpsCallable !== 'function' || !window.functions) return Promise.resolve({ ok: false, error: 'offline' });
        busy = window.httpsCallable(window.functions, 'opsStats')({}).then(function (r) {
            var d = (r && r.data) || {};
            if (d.ok) { cache = d; cachedAt = Date.now(); }
            return d;
        }).catch(function (e) {
            return { ok: false, error: 'call', code: String((e && e.code) || '') };
        }).then(function (d) { busy = null; return d; });
        return busy;
    }

    function why(d) {
        if (d.error === 'admin') return '관리자 계정이 아니에요';
        if (d.error === 'offline') return '서버에 연결되기 전이에요. 잠시 뒤 다시 열어 주세요';
        if (d.error === 'call' && /not-found|internal|unimplemented/.test(d.code || ''))
            return '숫자를 못 가져왔어요. 서버 함수(opsStats)를 배포했는지 확인해 주세요';
        return '숫자를 못 가져왔어요. 잠시 뒤 다시 세어 주세요';
    }

    /* ---------- 관리자 화면 맨 위 두 칸 ---------- */
    window.opsStatsTiles = function () {
        var a = document.getElementById('adm-t-people'), b = document.getElementById('adm-t-homes');
        if (!a && !b) return;
        fetchStats(false).then(function (d) {
            if (a) a.textContent = d.ok ? n(d.person.total) + '명' : '—';
            if (b) b.textContent = d.ok ? n(d.home.recent) + '집' : '—';
        });
    };

    /* ---------- 숫자 보기 ---------- */
    function tile(label, value, note, color) {
        return '<div style="flex:1; min-width:0; background:' + C.card + '; border:1px solid ' + C.line + '; border-radius:16px; padding:14px 12px; text-align:center;">' +
            '<div style="font-size:11.5px; font-weight:800; color:' + C.sub + ';">' + label + '</div>' +
            '<div style="font-size:22px; font-weight:900; color:' + (color || C.ink) + '; margin-top:6px;">' + value + '</div>' +
            (note ? '<div style="font-size:11px; font-weight:700; color:' + C.mute + '; margin-top:4px;">' + note + '</div>' : '') +
        '</div>';
    }
    function head(t, s) {
        return '<div style="font-size:15px; font-weight:900; color:' + C.ink + '; margin:26px 0 4px;">' + t + '</div>' +
            (s ? '<div style="font-size:12px; font-weight:600; color:' + C.mute + '; margin-bottom:12px; line-height:1.5;">' + s + '</div>' : '');
    }
    function step(label, v, base, hot) {
        var p = pct(v, base);
        return '<div style="margin-bottom:12px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:baseline; font-size:13px; font-weight:800; color:' + (hot ? C.warn : C.ink) + ';">' +
                '<span>' + label + '</span><span>' + n(v) + '집 <span style="color:' + C.sub + '; font-weight:700;">· ' + p + '%</span></span></div>' +
            '<div style="height:10px; border-radius:5px; background:' + C.card + '; margin-top:6px; overflow:hidden;">' +
                '<div style="height:100%; width:' + Math.max(p, v ? 2 : 0) + '%; background:' + (hot ? C.warn : C.purple) + '; border-radius:5px;"></div></div>' +
        '</div>';
    }

    /* 빌드 348 — 짝꿍 있는 집 · 혼자 쓰는 집 (서버 opsStats 의 split · 옛 서버면 안내만) */
    function splitHTML(S, live) {
        if (!S || !S.partner || !S.solo) return head('짝꿍 있는 집 · 혼자 쓰는 집', '서버 함수(opsStats)를 새로 배포하면 보여요.');
        function col(title, g) {
            var avg = g.homes ? Math.round(g.days14 / g.homes * 10) / 10 : 0;
            var line = function (k, v) {
                return '<div style="display:flex; justify-content:space-between; align-items:baseline; gap:6px; padding:9px 0; border-top:1px solid ' + C.line + '; ' +
                    'font-size:12px; font-weight:700; color:' + C.sub + '; line-height:1.4;"><span>' + k + '</span>' +
                    '<span style="color:' + C.ink + '; font-weight:800; white-space:nowrap;">' + v + '</span></div>';
            };
            return '<div style="flex:1; min-width:0; background:' + C.card + '; border:1px solid ' + C.line + '; border-radius:16px; padding:14px 12px 6px;">' +
                '<div style="font-size:13px; font-weight:900; color:' + C.ink + '; margin-bottom:8px;">' + title + ' <span style="color:' + C.sub + ';">' + n(g.homes) + '집</span></div>' +
                line('최근 7일에 쓴 집', n(g.recent) + '집' + (g.homes ? ' · ' + pct(g.recent, g.homes) + '%' : '')) +
                line('2주 중 기록한 날', g.homes ? avg + '일' : '—') +
                line('일주일 뒤에도 연 사람', g.d7Base ? n(g.d7Kept) + '/' + n(g.d7Base) + '명' : '—') +
            '</div>';
        }
        return head('짝꿍 있는 집 · 혼자 쓰는 집', '짝꿍이 들어온 집이 더 자주, 더 오래 쓰는지 봐요. 2주 중 기록한 날은 한 집 평균이에요.') +
            '<div style="display:flex; gap:8px;">' + col('짝꿍 있는 집', S.partner) + col('혼자 쓰는 집', S.solo) + '</div>' +
            (live < 30 ? '<div style="font-size:12px; font-weight:600; color:' + C.mute + '; margin-top:6px; line-height:1.55;">집이 적을 땐 한두 집으로 크게 흔들려요. 차이가 몇 주 계속 나는지 같이 봐요.</div>' : '');
    }

    function render(d) {
        var P = d.person || {}, H = d.home || {};
        var live = H.live || 0;
        /* 깔때기 — 앞 칸에서 다음 칸으로 제일 많은 집이 멈추는 곳을 짚는다 (집이 3곳 이상일 때만).
           ⚠️ 처음엔 '몇 %가 줄었나' 로 골랐다. 문답 1집 → 최근 7일 0집이 '100% 멈춤' 으로 잡혀서,
              정작 9집 → 1집(짝꿍)이 묻혔다. 집이 적을 땐 퍼센트가 한 집에도 크게 흔들린다 → 멈춘 집 수로 고른다.
           ⚠️ '최근 7일에 쓴 집' 은 깔때기 다음 칸이 아니다 (문답을 안 써도 기록만 해도 쓴 집이다) → 따로 보인다 */
        var steps = [['쓰기 시작한 집', live], ['기록을 한 번이라도 남긴 집', H.recs || 0]];
        /* 빌드 322 — 초대를 안 하는 건지, 했는데 안 들어오는 건지 가른다.
           ⚠️ 기록 전에 초대부터 한 집이 많으면 '초대한 집' 이 '기록을 남긴 집' 보다 커진다 — 그땐 깔때기에 끼우지 않고 따로 적는다 */
        var inv = typeof H.invited === 'number' ? H.invited : -1;
        var invIn = inv >= 0 && inv <= (H.recs || 0) && inv >= (H.partner || 0);
        if (invIn) steps.push(['짝꿍을 초대한 집', inv]);
        steps.push(['짝꿍이 들어온 집', H.partner || 0], ['문답을 같이 쓴 집', H.qa || 0]);
        /* ⚠️ 빌드 323 — 16집 → 9집(기록)과 9집 → 2집(초대)이 똑같이 7집씩 빠졌는데 앞의 것만 짚었다.
              같은 수로 빠지는 곳이 여럿이면 다 짚는다 */
        var hots = [], lost = 0;
        if (live >= 3) {
            for (var i = 1; i < steps.length; i++) {
                var gone = steps[i - 1][1] - steps[i][1];
                if (gone > lost) { lost = gone; hots = [i]; }
                else if (gone === lost && gone > 0) hots.push(i);
            }
        }
        function drop(i) { return esc(steps[i - 1][0]) + ' → ' + esc(steps[i][0]) + ' (' + n(steps[i - 1][1]) + '집 중 ' + n(lost) + '집'; }
        var KN = ['', '한', '두', '세', '네'];
        var weeks = (P.weeks || []).slice(0, 8), top = Math.max.apply(null, weeks.concat([1]));
        var wk = '<div style="display:flex; align-items:flex-end; gap:6px; height:96px; padding:0 2px;">' +
            weeks.slice().reverse().map(function (v, i) {
                var h = Math.round(v / top * 72);
                return '<div style="flex:1; text-align:center;">' +
                    '<div style="font-size:10.5px; font-weight:800; color:' + C.sub + '; margin-bottom:4px;">' + (v || '') + '</div>' +
                    '<div style="height:' + Math.max(h, 2) + 'px; border-radius:4px; background:' + (i === 7 ? C.purple : C.bar) + ';"></div></div>';
            }).join('') + '</div>' +
            '<div style="display:flex; gap:6px; margin-top:6px; padding:0 2px;">' +
            ['7주 전', '', '', '4주 전', '', '', '지난주', '이번 주'].map(function (l) {
                return '<div style="flex:1; text-align:center; font-size:10px; font-weight:700; color:' + C.mute + '; white-space:nowrap;">' + l + '</div>';
            }).join('') + '</div>';

        var kept = P.d7Base ? n(P.d7Kept) + '명 (' + pct(P.d7Kept, P.d7Base) + '%)' : '—';
        return '<div style="font-size:12px; font-weight:600; color:' + C.mute + '; line-height:1.55;">' + esc(when(d.at)) + ' 기준 · 우리 집과 심사용 계정은 뺐어요</div>' +

            head('사람', '카카오로 로그인한 사람이에요. 웹 · 앱으로 두 번 들어와도 한 사람으로 세요.') +
            '<div style="display:flex; gap:8px;">' +
                tile('가입한 사람', n(P.total) + '명') +
                tile('이번 7일 새로', '+' + n((P.weeks || [])[0]), '그 전 7일 +' + n((P.weeks || [])[1]), C.purple) +
                tile('최근 7일에 연 사람', n(P.active7) + '명') +
            '</div>' +
            '<div style="background:' + C.card + '; border:1px solid ' + C.line + '; border-radius:16px; padding:14px 16px; margin-top:8px; font-size:13px; font-weight:700; color:' + C.ink + '; line-height:1.6;">' +
                '가입하고 일주일이 지난 ' + n(P.d7Base) + '명 중 <span style="color:' + C.purple + ';">' + kept + '</span>이 일주일 뒤에도 앱을 열었어요.' +
            '</div>' +
            '<div style="background:' + C.card + '; border:1px solid ' + C.line + '; border-radius:16px; padding:14px 12px 12px; margin-top:8px;">' +
                '<div style="font-size:12px; font-weight:800; color:' + C.sub + '; margin:0 2px 10px;">주마다 새로 가입한 사람</div>' + wk +
            '</div>' +

            /* ⚠️ '짝꿍 집으로 옮겨 가고 남은 빈 방' 이라고만 적었다. 들어와서 아무것도 안 쓰고 나간 방도 같이 빠진다 */
            head('집 — 어디서 빠지는지', '가족방 하나가 한 집이에요. 혼자 들어와 기록도 문답도 없는 빈 방 ' + n((H.rooms || 0) - live) +
                '곳은 뺐어요 (그냥 나간 방 · 새 폰이나 짝꿍 집으로 옮기고 남은 방).') +
            steps.map(function (s, i) { return step(s[0], s[1], live, hots.indexOf(i) > -1); }).join('') +
            (hots.length ? '<div style="font-size:12.5px; font-weight:800; color:' + C.warn + '; line-height:1.6; margin-top:2px;">' +
                (hots.length === 1
                    ? '제일 많이 빠지는 곳: ' + drop(hots[0]) + '이 여기서 멈춰요)'
                    : '제일 많이 빠지는 곳 — ' + (KN[hots.length] || hots.length) + ' 군데에서 ' + n(lost) + '집씩 멈춰요' +
                      hots.map(function (i) { return '<br>· ' + drop(i) + ')'; }).join('')) + '</div>' : '') +
            (live && live < 30 ? '<div style="font-size:12px; font-weight:600; color:' + C.mute + '; margin-top:6px;">집이 아직 적어서 퍼센트는 한두 집에도 크게 흔들려요.</div>' : '') +
            (inv >= 0 ? '<div style="font-size:12px; font-weight:600; color:' + C.mute + '; margin-top:6px; line-height:1.55;">' +
                (invIn ? '' : '짝꿍을 초대한 집 ' + n(inv) + '곳 — 기록 전에 초대부터 한 집이 있어서 위 순서에는 안 넣었어요.<br>') +
                '짝꿍을 초대한 집 = 카톡 초대장을 보냈거나 가족 코드를 꺼내 본 집이에요.</div>' : '') +
            '<div style="font-size:12px; font-weight:600; color:' + C.mute + '; margin-top:6px;">할머니 · 시터 선생님이 들어온 집 ' + n(H.helper) + '곳</div>' +

            head('지금도 쓰는 집', '최근 7일 안에 기록이나 문답을 남긴 집이에요.') +
            step('최근 7일에 쓴 집', H.recent || 0, live, false) +

            splitHTML(d.split, live) +

            head('문답') +
            '<div style="display:flex; gap:8px;">' +
                tile('둘 다 쓴 쪽', n(H.pages) + '쪽') +
                tile('최근 7일에 열린 쪽', n(H.pagesWeek) + '쪽', '', C.purple) +
            '</div>' +

            '<div style="font-size:11.5px; font-weight:600; color:' + C.mute + '; line-height:1.6; margin-top:24px;">' +
                '· 마지막으로 연 때 = 로그인을 마지막으로 새로 받은 때예요 (앱을 열어 두면 한 시간마다 새로 받아요).<br>' +
                '· 기록은 첫째 아기 기록만 셌어요.<br>' +
                '· 안드로이드 설치 수 · 스토어 방문자는 플레이 콘솔 통계에서 봐요.' +
            '</div>';
    }

    window.openOpsStats = function () {
        var old = document.getElementById('ops-stats');
        if (old) old.remove();
        var w = document.createElement('div');
        w.id = 'ops-stats';
        w.setAttribute('style', 'position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:10000000; background:' + C.bg + '; overflow-y:auto; ' +
            'padding:calc(22px + env(safe-area-inset-top, 0px)) 18px calc(40px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box; -webkit-overflow-scrolling:touch;');
        w.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">' +
                '<div style="font-size:20px; font-weight:900; color:' + C.ink + ';">숫자 보기</div>' +
                '<div style="display:flex; align-items:center; gap:6px;">' +
                    '<button type="button" id="ops-again" style="background:' + C.card + '; border:1px solid ' + C.line + '; color:' + C.ink + '; font-size:12.5px; font-weight:800; padding:8px 12px; border-radius:10px; cursor:pointer;">다시 세기</button>' +
                    '<button type="button" id="ops-x" aria-label="닫기" style="background:none; border:none; font-size:22px; color:' + C.ink + '; cursor:pointer; padding:4px 8px;">✕</button>' +
                '</div>' +
            '</div>' +
            '<div id="ops-body" style="font-size:13.5px; font-weight:600; color:' + C.sub + ';">세는 중이에요…</div>';
        document.body.appendChild(w);
        w.querySelector('#ops-x').onclick = function () { w.remove(); };
        var body = w.querySelector('#ops-body');
        var show = function (force) {
            body.innerHTML = '<div style="font-size:13.5px; font-weight:600; color:' + C.sub + ';">세는 중이에요…</div>';
            fetchStats(force).then(function (d) {
                if (!document.getElementById('ops-stats')) return;
                body.innerHTML = d.ok ? render(d) : '<div style="font-size:13.5px; font-weight:700; color:' + C.sub + '; line-height:1.6;">' + esc(why(d)) + '</div>';
                if (d.ok) window.opsStatsTiles();
            });
        };
        w.querySelector('#ops-again').onclick = function () { show(true); };
        show(false);
    };

    window.OpsStats = { render: render, fetch: fetchStats };
})();

/* ============================================================
   배냇함 — 내 주변 수유실 (nursing.js) 완전 개조판
   ============================================================ */
   (function () {
    'use strict';

    var SHEET_ID = "nursing-sheet";
    var data = null;      
    var loading = false;
    var myPos = null;

    // 서준 → 서준이 (받침이 있으면 '이') · 화면에 넣으니 escape 까지
    function nameCall() {
        var n = localStorage.getItem("tosil_babyName") || "우리 아기";
        try { if (typeof window.babyCall === "function") n = window.babyCall(""); } catch (e) {}
        return String(n).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function toast(m) { if (typeof window.showToast === "function") window.showToast(m); }

    /* ---------- 두 점 사이 거리 (km) ---------- */
    function dist(a, b, c, d) {
        var R = 6371;
        var dLa = (c - a) * Math.PI / 180;
        var dLo = (d - b) * Math.PI / 180;
        var s = Math.sin(dLa / 2) * Math.sin(dLa / 2) +
                Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) *
                Math.sin(dLo / 2) * Math.sin(dLo / 2);
        return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    }

    function distText(km) {
        if (km < 1) return Math.round(km * 1000) + "m";
        return km.toFixed(1) + "km";
    }

    /* ---------- 자료 불러오기 ---------- */
    function load() {
        if (data) return Promise.resolve(data);
        if (loading) return new Promise(function (r) {
            // ⚠️ 먼저 받던 쪽이 실패하면 data 가 영영 안 차서 이 타이머가 계속 돌았다
            var t = setInterval(function () { if (data || !loading) { clearInterval(t); r(data || []); } }, 200);
        });

                // 지도가 이미 받아뒀으면 그걸 쓴다. 800KB 를 두 번 받을 이유가 없다.
        if (window.__nursingCache) { data = window.__nursingCache; return Promise.resolve(data); }

        /* 빌드 325 — 관광공사가 2026년 12월에 확인한 수유실(nursing_kto.json)을 같이 받는다.
           2023년 자료에서 같은 곳(same — '이름|위도,경도')은 새 자료로 바꿔 보인다. 새 자료를 못 받으면 2023년 것만 */
        loading = true;
        var old = fetch("nursing.json").then(function (res) { return res.json(); });
        var ver = fetch("nursing_kto.json").then(function (res) { return res.ok ? res.json() : []; }).catch(function () { return []; });
        return Promise.all([old, ver])
            .then(function (r) { var j = mergeNursing(r[0], r[1]); data = j; window.__nursingCache = j; loading = false; return j; })
            .catch(function (e) {
                loading = false;
                console.warn("[수유실] 자료 불러오기 실패", e);
                return [];
            });
    }
    function nkey(p) { return String(p.title || "") + "|" + Number(p.lat).toFixed(3) + "," + Number(p.lng).toFixed(3); }
    function mergeNursing(old, ver) {
        old = Array.isArray(old) ? old : []; ver = Array.isArray(ver) ? ver.filter(function (p) { return p && p.title && p.lat && p.lng; }) : [];
        var hide = {};
        ver.forEach(function (p) { (p.same || []).forEach(function (k) { hide[k] = true; }); });
        return ver.concat(old.filter(function (p) { return !hide[nkey(p)]; }));
    }
    // 지도(script.js initNursingMap)도 같은 합친 자료를 쓴다
    window.loadNursingData = load;

    /* ---------- 내 위치 ---------- */
    function locate() {
        return new Promise(function (resolve) {
            if (!navigator.geolocation) return resolve(null);
            navigator.geolocation.getCurrentPosition(
                function (p) { resolve({ la: p.coords.latitude, lo: p.coords.longitude }); },
                function () { resolve(null); },
                { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
            );
        });
    }

    /* ---------- 어떤 곳인가 ----------
       2023년 자료는 문화시설 목록에서 온 것이라 종류가 넷뿐이다.
       백화점 · 마트는 '공연장' 으로 적혀 있어서 이름으로 알아본다. */
    var KIND = { "전시/기념관": "전시·기념관", "영화/연극/공연": "공연장", "관광지": "관광지", "명승지": "명승지", "대형마트": "백화점·마트" };
    function kindOf(p) {
        var t = String(p && p.title || "");
        if (/백화점|몰|스타필드|아울렛|이마트|홈플러스|롯데마트|세이브존|신세계/.test(t)) return "백화점·마트";
        return KIND[String(p && p.desc || "").split(" · ")[0]] || "";
    }

    // 시간 칸에 '행사별 상이' 같은 말만 있으면 안 적는다
    function hoursOf(p) {
        var h = String(p && p.datetime || "").trim();
        return /\d/.test(h) ? h : "";
    }

    var shown = [];   // 지금 목록에 보이는 곳 — '정보가 달라요' 는 몇 번째 줄인지로 찾는다

    /* ---------- 목록 한 줄 ----------
       ⚠️ 예전엔 주소를 '종로구' 까지만 보여 줬다. 어느 건물인지 알 수가 없었다. */
    function rowHTML(p, i) {
        var one = "white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
        var kto = p.src === "kto";
        var meta = [kto ? p.kind : kindOf(p), hoursOf(p)].filter(Boolean).join(" · ");
        // 빌드 325 — 관광공사가 확인한 곳: '2026년 12월 확인' · 수유실 글(층 · 위치 — 고치지 않는다) · 전화
        var at = kto && /^(\d{4})-(\d{2})/.exec(p.at || "");
        var verified = kto ? '<div style="font-size:11.5px; font-weight:700; color:var(--text-m); margin-top:4px; ' + one + '">' +
                '<b style="color:#2E8B6B; font-weight:900;">' + (at ? at[1] + "년 " + Number(at[2]) + "월 확인" : "관광공사 확인") + '</b>' +
                (p.nursing ? ' · ' + esc(String(p.nursing).replace(/\s*\n\s*/g, " · ")) : "") + '</div>' : "";
        var call = kto && p.tel ? '<a href="tel:' + esc(p.tel) + '" style="display:block; text-align:center; margin-top:6px; background:var(--bg-sub); color:var(--text-s); border:1px solid var(--border); ' +
                'border-radius:8px; padding:6px 14px; font-size:12px; font-weight:800; text-decoration:none;">전화 ›</a>' : "";
        var distanceHtml = p._d !== undefined
            ? '<div style="font-size:16px; font-weight:900; color:#7F77DD; margin-bottom:6px;">' + distText(p._d) + '</div>'
            : '<div style="font-size:12px; font-weight:700; color:var(--text-s); margin-bottom:6px;">거리 모름</div>';

        return '<div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:16px 0; border-bottom:1px solid var(--border);">' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:15px; font-weight:900; color:var(--text-m); margin-bottom:4px; ' + one + '">' + esc(p.title) + '</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:var(--text-s); ' + one + '">' + esc(p.review || p.locText || "주소 정보 없음") + '</div>' +
                (meta ? '<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:3px; ' + one + '">' + esc(meta) + '</div>' : '') +
                verified +
            '</div>' +
            '<div style="display:flex; flex-direction:column; align-items:flex-end; flex-shrink:0;">' +
                distanceHtml +
                '<button data-nursing-go="' + esc(p.title) + '" style="background:var(--bg-sub); color:var(--text-s); border:1px solid var(--border); border-radius:8px; padding:6px 14px; font-size:12px; font-weight:800; cursor:pointer; font-family:inherit;">길찾기 ›</button>' +
                call +
                '<button data-nursing-report="' + i + '" style="background:none; border:none; padding:8px 0 0; font-size:11.5px; font-weight:700; color:var(--text-sub); text-decoration:underline; text-underline-offset:2px; cursor:pointer; font-family:inherit;">정보가 달라요</button>' +
            '</div>' +
        '</div>';
    }

    /* ---------- 정보가 달라요 ----------
       따로 신고함을 만들지 않고 '의견 보내기' 로 받는다. 답장도 거기서 간다.
       어느 곳인지는 우리가 적어 둔다 — 쓰는 사람은 뭐가 달랐는지만 적으면 된다. */
    window.reportNursing = function (p) {
        if (!p) return;
        if (typeof window.openFeedback !== "function") return toast("잠시 뒤에 다시 눌러 주세요");
        var head = "[수유실 정보가 달라요] " + p.title + (p.review ? " · " + p.review : "");
        var d = {};
        try { d = JSON.parse(localStorage.getItem("tosil_feedback_draft") || "{}") || {}; } catch (e) {}
        var text = String(d.text || "");
        if (text.indexOf(head) === -1) text = head + "\n" + (text ? "\n" + text : "");
        try { localStorage.setItem("tosil_feedback_draft", JSON.stringify({ text: text, email: d.email || "" })); } catch (e) {}
        window.openFeedback();
        toast("뭐가 달랐는지 한 줄만 적어 주세요");
        setTimeout(function () {
            var t = document.getElementById("fb-text");
            if (!t) return;
            t.focus();
            try { t.setSelectionRange(head.length + 1, head.length + 1); } catch (e) {}
        }, 300);
    };

    /* 백화점 · 역 · 관공서 수유실은 우리 자료에 없다.
       인구보건복지협회가 운영하는 '수유정보 알리미' 가 전국 시설을 받아서 고친다. 거기로 보낸다. */
    var OFFICIAL = "https://sooyusil.com/home/23.htm";
    window.openNursingOfficial = function () { window.open(OFFICIAL, "_blank"); };

    window.openNursingMap = function (name) {
        window.open("https://map.naver.com/v5/search/" + encodeURIComponent(name), "_blank");
    };

    /* ⚠️ 예전에는 장소 이름을 onclick 문자열 안에 직접 넣었다.
          esc() 가 ' 를 &#39; 로 바꿔놓지만, HTML 파서가 속성을 읽을 때
          그걸 다시 ' 로 되돌린다. 그러면 JS 문자열이 그 자리에서 끊긴다.

              window.openNursingMap('엄마's 카페 수유실')
                                        ↑ 여기서 깨진다

          이름에 따옴표가 들어간 수유실은 길찾기 버튼이 안 눌렸다.
          공공데이터라 우리가 이름을 고를 수 없으니, 아예 문자열에 안 넣는다.
          속성에 담아두고 눌릴 때 읽는다. */
    document.addEventListener("click", function (e) {
        var t = e.target && e.target.closest ? e.target : null;
        if (!t) return;
        var b = t.closest("[data-nursing-go]");
        if (b) return window.openNursingMap(b.getAttribute("data-nursing-go"));
        var r = t.closest("[data-nursing-report]");
        if (r) return window.reportNursing(shown[+r.getAttribute("data-nursing-report")]);
        if (t.closest("[data-nursing-official]")) window.openNursingOfficial();
    });

    function render(list, hasPos) {
        var body = document.getElementById("nursing-body");
        if (!body) return;

        if (!list.length) {
            body.innerHTML = '<div style="padding:60px 0; text-align:center; font-size:14px; font-weight:700; color:var(--text-sub); line-height:1.6;">주변에 등록된 공공 수유실이 없어요<br>위치 권한을 허용했는지 확인해 주세요.</div>';
            return;
        }

        shown = list.slice(0, 50);
        body.innerHTML =
            (hasPos ? '' : '<div style="padding:12px; background:#FFF0F1; border-radius:12px; margin-bottom:16px; font-size:12.5px; font-weight:800; color:#D32F2F; text-align:center;">위치(GPS) 권한을 허용해야 가장 가까운 곳을 찾을 수 있어요</div>') +
            shown.map(rowHTML).join("");
    }

    /* ---------- 바텀시트 열기 ---------- */
    window.openNursingSheet = async function () {
        var old = document.getElementById(SHEET_ID);
        if (old) old.remove();

        // 아기 정보 연동
        var babyName = nameCall();
        
        var wrap = document.createElement("div");
        wrap.id = SHEET_ID;
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100002; background:rgba(0,0,0,0.6); display:flex; flex-direction:column; justify-content:flex-end; opacity:0; transition:opacity 0.2s;");

        wrap.innerHTML = `
        <div style="background:#FFFFFF; width:100%; border-radius:24px 24px 0 0; padding:24px 20px 40px; box-sizing:border-box; transform:translateY(100%); transition:transform 0.3s cubic-bezier(0.1, 1, 0.2, 1); display:flex; flex-direction:column; max-height:85vh;">
            <div style="width:40px; height:5px; background:var(--border); border-radius:3px; margin:0 auto 20px auto;"></div>
            
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px;">
                <div>
                    <div style="font-size:13px; font-weight:800; color:#D32F2F; margin-bottom:4px;">가까운 수유실</div>
                    <div style="font-size:22px; font-weight:900; color:var(--text-m); letter-spacing:-0.5px;">${babyName} 주변 수유실</div>
                </div>
                <button onclick="document.getElementById('${SHEET_ID}').style.opacity='0'; document.getElementById('${SHEET_ID}').children[0].style.transform='translateY(100%)'; setTimeout(()=>document.getElementById('${SHEET_ID}').remove(), 300); document.body.style.overflow='';" style="background:none; border:none; font-size:24px; color:#A3958A; cursor:pointer; padding:0;">✕</button>
            </div>
            
            <div style="font-size:12px; font-weight:600; color:var(--text-sub); margin-bottom:10px; background:var(--bg-sub); padding:10px 14px; border-radius:10px; word-break:keep-all; line-height:1.5;">
                <span id="nursing-total" style="font-weight:800; color:var(--text-s);">2023년 공공데이터</span><br><span id="nursing-total-sub">입장해야 쓸 수 있거나 바뀐 곳도 있어요. 가기 전에 전화로 확인해 주세요.</span>
            </div>

            <button data-nursing-official style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; text-align:left; background:var(--bg-card); border:1px solid var(--border); border-radius:12px; padding:12px 14px; margin-bottom:8px; cursor:pointer; font-family:inherit; box-sizing:border-box;">
                <span style="min-width:0;">
                    <span style="display:block; font-size:13px; font-weight:800; color:var(--text-m); margin-bottom:2px;">백화점·역·관공서 수유실은</span>
                    <span style="display:block; font-size:11.5px; font-weight:600; color:var(--text-sub);">인구보건복지협회 '수유정보 알리미'에 있어요</span>
                </span>
                <span style="flex-shrink:0; font-size:12.5px; font-weight:800; color:#7F77DD;">보러 가기 ›</span>
            </button>
            
            <div id="nursing-body" style="overflow-y:auto; flex:1; padding-bottom:20px; scrollbar-width:none;">
                <div style="padding:60px 0; text-align:center; font-size:14px; font-weight:800; color:#A3958A;">가까운 곳을 찾는 중…</div>
            </div>
        </div>`;

        document.body.appendChild(wrap);
        document.body.style.overflow = "hidden";
        
        setTimeout(() => {
            wrap.style.opacity = '1';
            wrap.children[0].style.transform = 'translateY(0)';
        }, 10);

        var list = await load();
        if (!list.length) {
            render([], false);
            return toast("수유실 자료를 불러오지 못했어요");
        }
  
        /* ⚠️ 예전엔 '001' 이 들어간 이름을 전부 버렸다.
              "제001호 수유실" 같은 멀쩡한 이름까지 같이 사라진다.
              시험 데이터는 이름이 통째로 숫자이거나 '테스트' 로 시작한다. */
        list = list.filter(function (p) {
            var t = String(p && p.title || "").trim();
            if (!t) return false;
            if (/^[0-9]+$/.test(t)) return false;
            return t.indexOf("테스트") !== 0;
        });

        /* 실제로 들고 있는 개수를 그대로 적는다. 1,102 는 자료가 늘면 거짓말이 된다.
           ⚠️ '전국 1,093곳' 이라고만 적었더니 전국 수유실이 다 있는 줄 알았다.
              박물관 · 공연장 · 관광지 목록이다. 무엇이 들었는지까지 적는다. */
        var tot = document.getElementById("nursing-total");
        var nv = list.filter(function (p) { return p.src === "kto"; }).length;
        if (tot) tot.textContent = "박물관·공원·관광지 위주 " + list.length.toLocaleString() + "곳" +
            (nv ? " · 그중 " + nv.toLocaleString() + "곳은 관광공사가 2026년 12월에 확인" : " · 2023년 공공데이터");
        var sub = document.getElementById("nursing-total-sub");
        if (sub && nv) sub.textContent = "나머지는 2023년 공공데이터예요. 입장해야 쓸 수 있거나 바뀐 곳도 있어요. 가기 전에 전화로 확인해 주세요.";
  
        var pos = myPos || await locate();
        myPos = pos;

        if (pos) {
            list = list.map(function (p) {
                var c = Object.create(p);
                c._d = dist(pos.la, pos.lo, p.lat, p.lng);
                return c;
            }).sort(function (a, b) { return a._d - b._d; });
        }

        render(list, !!pos);
    };

    /* ---------- 나들이 탭에 예쁘게 꽂아넣기 ---------- */
    function mount() {
        var box = document.getElementById("tab-hotplace");
        if (!box || document.getElementById("nursing-entry")) return;

        // 🌟 아기 나이 & 이름 가져오기
        var babyName = nameCall();
        var startDate = localStorage.getItem('tosil_startDate');
        var ageText = '';
        if (startDate) {
            var diffDays = Math.floor((new Date() - new Date(startDate)) / (1000 * 60 * 60 * 24));
            // 나들이 칩(placefilter)과 같은 셈 — 30일로 나누면 달 경계에서 한 달씩 어긋났다
                var months = (typeof window.babyMonthsForPlaces === "function" && window.babyMonthsForPlaces() !== null)
                    ? window.babyMonthsForPlaces() : Math.floor(diffDays / 30);
            if(months >= 0) ageText = `${months}개월 `;
        }

        var el = document.createElement("div");
        el.id = "nursing-entry";
        el.onclick = window.openNursingSheet;
        // 디자인 평탄화 (선, 색상 깔끔하게)
        el.style.cssText = "background: linear-gradient(135deg, #FFF0F1 0%, #FFE4E6 100%); border-radius: 16px; padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 12px rgba(225, 29, 72, 0.05); border: 1px solid #FFE4E6; cursor: pointer; margin-bottom: 24px;";
       // 글씨가 길어져도 버튼이 가운데로 딸려오지 않고 무조건 우측 끝에 붙도록 Flex 레이아웃 보정!
        el.innerHTML = `
            <div style="flex: 1; min-width: 0; padding-right: 12px;">
                <div style="font-size: 12px; font-weight: 800; color: #E11D48; margin-bottom: 4px;">급하게 수유실이 필요할 때</div>
                <div style="font-size: 16px; font-weight: 900; color: #BE123C; letter-spacing: -0.5px; word-break: keep-all; line-height: 1.3;">가까운 수유실 바로 찾기</div>
            </div>
            <div style="flex-shrink: 0; background: #FFFFFF; color: #E11D48; border-radius: 12px; padding: 8px 14px; font-size: 13px; font-weight: 900; box-shadow: 0 2px 8px rgba(225, 29, 72, 0.1); white-space: nowrap;">찾기 ›</div>
        `;

        // 🚨 이 눈치 없는 녀석을 맨 위가 아니라 '주말 나들이' 제목 바로 아래에 얌전히 꽂아 넣습니다!
        var titleNode = document.querySelector('#tab-hotplace .app-desc');
        if (titleNode && titleNode.nextSibling) {
            titleNode.parentNode.insertBefore(el, titleNode.nextSibling);
        } else {
            box.insertBefore(el, box.firstChild);
        }
    }

    window.refreshNursingEntry = mount;

    function boot() {
        setTimeout(mount, 500);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
})();

// 🚗 [니치 패치] 내비게이션 켜기 전 기저귀 가방 넛지(Nudge) 엔진
window.safeOpenMap = function(mapType, query) {
    // 1. 커스텀 팝업 생성
    const overlay = document.createElement('div');
    overlay.id = 'navi-nudge';   // 뒤로가기(backbutton.js)로 닫히게
    overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.6); z-index:999999; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(3px); animation:fadeIn 0.2s;';
    
    overlay.innerHTML = `
        <div style="background:var(--bg-card); width:85%; max-width:320px; border-radius:24px; padding:28px 24px; text-align:center; box-shadow:0 10px 30px rgba(0,0,0,0.15); animation:popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
            <div style="font-size:40px; margin-bottom:12px;">🎒</div>
            <div style="font-size:18px; font-weight:900; color:var(--text-m); margin-bottom:8px;">기저귀 가방은 챙기셨죠?</div>
            <div style="font-size:13px; font-weight:600; color:var(--text-s); margin-bottom:24px; line-height:1.5; word-break:keep-all;">
                출발 전, 빠진 물건이 없는지<br>3초만 확인하고 여유롭게 출발하세요
            </div>
            
            <div style="display:flex; flex-direction:column; gap:10px;">
                <button id="btn-go-navi" style="width:100%; padding:16px; background:#7F77DD; color:#FFF; border:none; border-radius:14px; font-size:15px; font-weight:900; cursor:pointer; box-shadow:0 4px 12px rgba(127, 119, 221,0.2);">
                    네, 맞아요 내비 켜기 🚗
                </button>
                <button id="btn-go-check" style="width:100%; padding:14px; background:var(--bg-sub); color:#7A6F68; border:1px solid var(--border); border-radius:14px; font-size:14px; font-weight:800; cursor:pointer;">
                    앗, 외출 체크리스트 열기
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    overlay.onclick = function (e) { if (e.target === overlay) overlay.remove(); };   // 바깥을 누르면 닫힌다

    // 내비 켜기 버튼
    document.getElementById('btn-go-navi').onclick = function() {
        overlay.remove();
        if(typeof window.openMap === 'function') window.openMap(mapType, query);
    };

    // 체크리스트 열기 버튼 (기존 함수 재활용)
    document.getElementById('btn-go-check').onclick = function() {
        overlay.remove();
        if(typeof window.openChecklistModal === 'function') window.openChecklistModal();
    };
};
/* ⚠️ 이 파일에는 ?. (옵셔널 체이닝) · ?? 를 쓰지 않는다.
      크롬 80 이전 웹뷰(안드로이드 10 이 처음 깔고 나오는 크롬 74 등)는 그 글자 하나 때문에 이 파일 전체를 못 읽어서,
      앱이 빈 홈('지금 우리 아기 - - -')에서 멈췄다. (a && a.b) · (a || {}).b 로 풀어 쓴다 — tools/es2019.cjs 로 확인 */
// 🛡️ XSS 방어막 (태그 무력화 엔진)
window.escapeHTML = function(text) {
    if (!text) return '';
    return text.replace(/[&<>'"]/g, function(tag) {
        const charsToReplace = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' };
        return charsToReplace[tag] || tag;
    });
};

// 문자열을 한국 로컬 날짜로 변환해주는 헬퍼!
window.parseLocalDate = function(str) {
    if (!str) return null;
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d); // UTC 오전 9시가 아닌 로컬 자정으로 고정
};

// ==========================================
// 🧬 [다둥이 코어 엔진] Storage Proxy (데이터 완벽 분리 마법)
// ==========================================

// 1. 아기마다 따로 관리해야 할 데이터 키값만 명시 (나머지 가계부, 냉장고, 커뮤니티는 자동 공용!)
const BABY_SPECIFIC_KEYS = [
    'tosil_babyName', 'tosil_startDate', 'tosil_feedingStage', 'tosil_baby_photo', 'tosil_baby_photo_quick',
    // 단계 (stage.js) — 기다림 · 임신 중 · 태어남. 둘째만 임신 중일 수 있으니 아기마다 따로
    'tosil_stage', 'tosil_due_date', 'tosil_preg_checks', 'tosil_born_from_preg', 'tosil_stage_at', 'tosil_preg_log', 'tosil_preg_since', 'tosil_preg_qa', 'tosil_preg_weeks', 'tosil_apply', 'tosil_ready', 'tosil_news_id', 'tosil_prep',
    'tosil_tracker_records', 'tosil_sleep_start', 'tosil_sleep_type',
    'tosil_fever_records','tosil_latest_weight', 'tosil_growth_records', 'tosil_growth_gender', 'tosil_growth_meta', 'tosil_latest_height', 'tosil_pong_plan', 'tosil_open_meta', 'tosil_cube_meta', 'tosil_baton_meta', 'tosil_milestones', 'tosil_routine_data',
    'tosil_routine_date',
    // 👶 배냇함도 아이별로 갈라야 한다.
    //    이게 빠져 있어서 둘째 배냇함에 첫째 사진이 그대로 보였다.
    'tosil_day_photos', 'tosil_day_voices', 'tosil_sealed', 'tosil_day_notes', 'tosil_first_words',
    // emotion.js 가 만드는 아기 시점 손편지와 답장, 그리고 도감 달성 날짜
    'tosil_letters', 'tosil_replies', 'tosil_milestone_dates',
    // 아기 정보 묶음, 그리고 아기마다 달라지는 돌봄 데이터
    'tosil_baby', 'tosil_open_records', 'tosil_cube_records', 'tosil_cube_quicks',
        'tosil_parent_notice', 'tosil_baton_records',
    // 이달의 배냇함은 아이마다 따로 도착해야 한다
    'tosil_monthgift_done',
    // 이달의 함 (boxfill.js) — 새로 찬 칸 · 담는 장면을 본 달 · 함에 붙일 사진. 쌍둥이면 함도 따로다
    'tosil_bf_seen', 'tosil_bf_closed', 'tosil_box_covers',
    // emotion.js 의 기록 장부 · 편지 가족 보관함 표시도 아이마다 따로
    //   (이게 없어서 다둥이일 때 '모두 N번 안아줬어요' · '지나간 순간' 이 두 아이 기록으로 섞였다)
    'tosil_life_ledger', 'tosil_letters_cloud_v1', 'tosil_letters_pulled_at',
    // 홈 사진 얼굴 위치(homefix.js)
    'tosil_hero_pos',
    // 예방접종 체크 (vaccine.js) — 쌍둥이면 따로 맞는다
    'tosil_vaccines', 'tosil_vaccines_t',
    // 이유식 달력 (식단 · 새 재료 · 알레르기). 큐레이터(babyswitch.js)는 이미 아이마다 따로 봤는데 본 앱에만 빠져 있었다.
    //   그래서 둘째를 고른 채 맘마 기록에서 토핑을 적으면 첫째 달력에 들어가고, 응급 카드는 늘 첫째 알레르기를 보여 줬다
    'tosil_food_calendar',
    // 이른둥이 교정 나이 (preterm.js · shared/babyage.js) — 출산 예정일은 아기마다 다르다
    'tosil_preterm',
    // 홈 '오늘 챙길 것' 에서 한 번 눌러 본 '지금 시기' 줄 (homefix.js) — 이유식 단계 · 놀이 시기는 아기마다 다르다
    'tosil_todo_seen',
    // 이번 주 한 장 (weekly.js) — 닫은 주 · 짝꿍에게 알린 주
    'tosil_week_card',
    // 하루 끝 짝꿍에게 (daysend.js) — 보낸 날
    'tosil_day_sent',
    // 백일 · 돌 한 장 (recap.js) — 닫은 날 · 알린 날 / 가족 장부 사본 (carelog.js) — 아기마다 따로 센다
    'tosil_recap', 'tosil_carelog',
    // 이달의 자람 (growmonth.js) — 짝꿍에게 알린 달
    'tosil_growmonth',
    // 큐레이터가 아이마다 따로 적는 것 — shared/babyswitch.js 와 같은 목록이어야 한다
    //   ⚠️ 이게 빠져 있어서 둘째를 고르면 홈 '오늘 챙길 것' · 바꿀 때 알림이 첫째의 젖꼭지 · 모유 재고 · 카시트를 봤다
    //      (큐레이터는 둘째 칸에 적고, 본 앱은 첫째 칸을 읽었다)
    'tosil_food_calendar', 'tosil_passed_asked', 'tosil_my_toys', 'tosil_playweek', 'tosil_nipple_changed', 'tosil_food_tool',
    'tosil_bottle_gear', 'tosil_bottle_parts', 'tosil_paci_tried', 'tosil_paci_symptom', 'tosil_bottle_refuse',
    'tosil_milk_stock', 'tosil_carseat_own', 'tosil_play_log', 'tosil_play_likes', 'tosil_playnow_done',
    'tosil_bathtoy_washed', 'tosil_meal_size', 'tosil_food_yield', 'tosil_shop_bought', 'tosil_bottle_cup', 'tosil_carseat_cry'
];

// 2. 현재 선택된 아기의 꼬리표 (첫째는 '', 둘째는 '_2', 셋째는 '_3')
window.currentBabySuffix = localStorage.getItem('tosil_active_baby_suffix') || '';

// 3. 브라우저의 기본 저장소 기능을 가로채는 '프록시' 마법!
const originalSetItem = Storage.prototype.setItem;
const originalGetItem = Storage.prototype.getItem;
const originalRemoveItem = Storage.prototype.removeItem;

Storage.prototype.getItem = function(key) {
    let finalKey = key;
    if (window.currentBabySuffix && BABY_SPECIFIC_KEYS.includes(key)) {
        finalKey = key + window.currentBabySuffix;
    }
    const value = originalGetItem.call(this, finalKey);
    // JSON 파싱 에러(데이터 깨짐) 자가 치유 로직
    try { if (value && (value.startsWith('[') || value.startsWith('{'))) JSON.parse(value); } 
    catch (e) { originalRemoveItem.call(this, finalKey); return null; }
    return value;
};

Storage.prototype.setItem = function(key, value) {
    let finalKey = key;
    if (window.currentBabySuffix && BABY_SPECIFIC_KEYS.includes(key)) {
        finalKey = key + window.currentBabySuffix;
    }
    originalSetItem.call(this, finalKey, value);
};

Storage.prototype.removeItem = function(key) {
    let finalKey = key;
    if (window.currentBabySuffix && BABY_SPECIFIC_KEYS.includes(key)) {
        finalKey = key + window.currentBabySuffix;
    }
    originalRemoveItem.call(this, finalKey);
};

// 4. 프로필 매니저 함수 (에러 완벽 방어 패치)
window.getBabyProfiles = function() {
    let profiles;
    try {
        profiles = JSON.parse(originalGetItem.call(localStorage, 'tosil_baby_profiles'));
    } catch(e) { profiles = null; }
    
       if (!Array.isArray(profiles) || profiles.length === 0) {
        const existingName = originalGetItem.call(localStorage, 'tosil_babyName') || '우리 아기';
        profiles = [{ id: '', name: existingName }];
        originalSetItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(profiles));
    }

    // 이름이 비었거나 '첫째' 로 굳어버린 프로필은 실제 이름으로 되살린다.
    // 둘째만 이름이 뜨고 첫째는 '첫째' 로 뜨면 남매가 아니라 목록처럼 보인다.
    let touched = false;
    profiles.forEach(p => {
        if (!p.name || p.name === '첫째' || p.name === '우리아기' || p.name === '우리 아기') {
            const real = originalGetItem.call(localStorage, 'tosil_babyName' + (p.id || ''));
            if (real && real.trim()) { p.name = real.trim(); touched = true; }
        }
    });
    if (touched) originalSetItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(profiles));

    return profiles;
};

// ==========================================
// 👶 [프리미엄] 넷플릭스급 프로필 전환 애니메이션 엔진
// ==========================================
window.switchBabyProfile = function(suffixId) {
    // 🚨 프록시를 타면 저장 위치가 어긋난다. 원본으로 직접 쓴다.
    Storage.prototype.setItem.call(localStorage, 'tosil_active_baby_suffix', suffixId);
    window.currentBabySuffix = suffixId;
    if(navigator.vibrate) navigator.vibrate(15);    
    const profiles = window.getBabyProfiles();
    const targetName = (profiles.find(p => p.id === suffixId) || {}).name || '우리아기';

    // 🎬 화면을 스무스하게 덮는 암전 트랜지션
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:#4A413C; z-index:9999999; display:flex; flex-direction:column; justify-content:center; align-items:center; opacity:0; transition:opacity 0.25s ease; color:#FFF;';
    
    overlay.innerHTML = `
        <div style="font-size: 50px; margin-bottom: 16px; animation: bounce 1s infinite;">🧸</div>
        <div style="font-size: 20px; font-weight: 900; letter-spacing: -0.5px;">${targetName}의 기록장으로 이동 중...</div>
    `;
    
    document.body.appendChild(overlay);

    // 0.01초 뒤에 opacity를 1로 만들어서 스르륵 나타나게 함
    setTimeout(() => { overlay.style.opacity = '1'; }, 10);
    
    // 0.4초 뒤에 데이터를 물고 새로고침! (체감 속도 최적화)
    setTimeout(() => { location.reload(); }, 400); 
};

// 👶 [다둥이] addNewBabyProfile 은 아래쪽(14007줄 부근)에 한 번만 정의합니다.
//    여기 있던 옛 버전은 지웠습니다. 무료 유저 검사가 없어서
//    로딩 순서가 꼬이면 돈 안 내고 아기가 추가될 수 있었습니다.
// ==========================================
// ==========================================
// 💎 [Phase 2] 숫자 롤링(Rolling) 애니메이션 엔진 (토스 감성)
// ==========================================
window.animateNumber = function(elementId, start, end, duration) {
    const obj = document.getElementById(elementId);
    if (!obj) return;
    const endVal = parseInt(String(end).replace(/[^0-9]/g, '')) || 0;
    const startVal = parseInt(String(start).replace(/[^0-9]/g, '')) || 0;
    if (startVal === endVal) { obj.innerText = endVal.toLocaleString(); return; }
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 4);
        obj.innerText = Math.floor(ease * (endVal - startVal) + startVal).toLocaleString();
        if (progress < 1) window.requestAnimationFrame(step);
        else obj.innerText = endVal.toLocaleString();
    };
    window.requestAnimationFrame(step);
};


// 📡 모든 실시간 리스너를 한 바구니에 담아두는 통
window.liveListeners = [];

// 리스너 등록용 헬퍼 — onSnapshot(...) 대신 이걸로 감싸서 부르면 끝
window.addLiveListener = function(unsubscribeFn) {
    if (typeof unsubscribeFn === 'function') window.liveListeners.push(unsubscribeFn);
    return unsubscribeFn;
};

// 전부 끊기 (숨어있는 좀비 리스너까지 한 방에 처단)
window.stopAllListeners = function() {
    window.liveListeners.forEach(fn => { try { fn(); } catch(e) {} });
    window.liveListeners = [];
};

// ==========================================
// 1. 전역 상태 변수 및 통합 데이터 베이스
// ==========================================
let trendChart = null;
let currentRegion = 'all'; 
let currentSubTab = 'list';    // ⚠️ 'event' 였다 — 나들이를 열면 '가볼 만한 곳' 부터 (빌드 232)
let apiFestivals = []; 
let hotplacesData = []; 
let currentSubRegion = 'all'; 
/* ⚠️ 나들이 시·군·구 칩 — 광역시 장소는 구 이름 대신 도시 이름 하나로 묶는다.
      부산 해운대 · 대구 수성 · 울산 남구 · 광주 북구 · 대전 유성은 경상 · 전라 · 충청을 눌러도 칩이 안 생겼다
      (이름에 '부산' 이 들어간 부산진만 떴다). 인천은 '인천' 칩을 누르면 영종도 두 곳만 남았다 (송도 · 제물포 · 남동이 빠짐).
      칩을 만들 때 (generateSubFilters) 와 고를 때 (filterPlaces · outingsmart.js) 가 같이 쓴다 */
const PLACE_METRO = { incheon: '인천', busan: '부산', daegu: '대구', ulsan: '울산', gwangju: '광주', daejeon: '대전' };
const PLACE_METRO_GROUP = { incheon: 'gyeonggi', busan: 'gyeongsang', daegu: 'gyeongsang', ulsan: 'gyeongsang', gwangju: 'jeolla', daejeon: 'chungcheong' };
function placeInSub(p, sub) {
    if (!sub || sub === 'all') return true;
    if (PLACE_METRO[p.region]) return PLACE_METRO[p.region] === sub;
    return String(p.locText || p.addr || '').includes(sub);
}
window.placeInSub = placeInSub;

let checklistData = [];
let selectedPillType = ''; 
let feverChartObj = null; 
let feverTimerInterval = null; 
let currentDonutChart = null;

window.getSyncCode = function() {
    return localStorage.getItem("family_sync_code") || null;
};

/* ⚠️ 내가 누구인지를 묻는 곳이 앱 전체에 흩어져 있었다.
      어떤 곳은 user_role, 어떤 곳은 body 의 mode-dad 클래스를 봤다.
      둘이 어긋나면 화면은 '오늘의 아빠' 인데 알림은 '엄마가 해냈어요' 가 된다.
      묻는 창구를 하나로 만든다. 화면이 아빠면 알림도 아빠다. */
window.myRoleWord = function () {
    var isDad = (document.body && document.body.classList.contains('mode-dad'))
             || localStorage.getItem('user_role') === 'dad';
    return isDad ? '아빠' : '엄마';
};

window.myUid = function () {
    return (window.auth && window.auth.currentUser)
        ? window.auth.currentUser.uid
        : (localStorage.getItem('firebase_uid') || '');
};

/* ⚠️ 내가 보낸 알림이 내 폰으로 돌아오면 안 된다.
      uid 로 거르는 건 서버가 이미 하고 있는데도 돌아왔다.
      토큰이 어느 계정 문서에 적혔는지가 어긋날 수 있기 때문이다.
      그래서 '이 기기의 토큰' 을 같이 올려서 서버가 그것만 콕 집어 뺀다. */
window.myPushToken = function () {
    return localStorage.getItem('fcm_token') || null;
};

/* 맘수다(누구나 읽는 공개 글)에서 쓰는 이름.
   ⚠️ 예전엔 로그인하면 kakao_nickname 이 늘 '육아동지' 여서 그게 익명 이름 노릇을 했다.
      이제 그 자리에 진짜 카카오 이름(실명일 수 있다)이 들어간다 (kakaoname.js).
      공개 글에 실명이 찍히지 않게, 맘수다는 카카오 이름을 쓰지 않는다. 직접 정한 이름이 없으면 예전처럼 '육아동지'. */
window.communityNick = function (def) {
    return localStorage.getItem('community_nickname') || (localStorage.getItem('kakao_id') ? '육아동지' : (def || '배냇함'));
};

/* ⚠️ PLUS 창을 여는 함수 이름이 파일마다 달랐다.
      homefix 는 openUpsell / startPremium 을 부르고
      photobook 도 openUpsell 을 부르는데,
      실제로 만들어진 건 showPaywall 하나뿐이다.

      inline onclick 은 없는 함수를 불러도 에러를 안 낸다.
      조용히 undefined 가 되고 끝난다.
      그래서 '눌러도 아무 일 없는' 버튼이 됐다. 콘솔에도 아무것도 안 남는다.

      창구를 하나로 만든다. 있는 것부터 차례로 시도하고,
      전부 없으면 조용히 넘어가지 않고 사람에게 말한다. */
window.openPlus = function (key) {
    /* ⚠️ 예전엔 '돌려준 값' 으로 열렸는지를 판단했다. openUpsell 은 아무것도 안 돌려줘서(undefined)
          실패로 보고 다음 것(결제 화면)까지 이어서 열었다 — 안내 시트 위에 결제 화면이 겹쳤다.
          있는 함수 하나를 부르고 멈춘다. 에러가 날 때만 다음으로 넘어간다. */
    var tries = [
        ['openUpsell',       function () { window.openUpsell(key || 'curator'); }],
        ['showPaywall',      function () { window.showPaywall(); }],
        ['startPremium',     function () { window.startPremium(); }],
        ['openPremiumModal', function () { window.openPremiumModal(); }]
    ];
    for (var i = 0; i < tries.length; i++) {
        if (typeof window[tries[i][0]] !== 'function') continue;
        try { tries[i][1](); return true; }
        catch (e) { console.warn('[PLUS] 여는 중 에러', e); }
    }
    console.warn('[PLUS] 열 수 있는 함수를 못 찾았습니다.');
    if (typeof window.showToast === 'function') window.showToast('잠시 뒤 다시 눌러주세요');
};

// ==========================================
// 🚀 [초고속 패치] 렉 없는 즉각 반응형 화면 내비게이션 엔진
// ==========================================
function switchTab(id, el) {
    if(navigator.vibrate) navigator.vibrate(10);  

    // 툴박스는 마지막에 쓴 도구로 연다.
    // 새벽에 열나서 들어온 사람이 매번 가계부를 지나칠 이유가 없다.
    if (id === 'toolbox') {
        setTimeout(function () {
            var last = localStorage.getItem('tosil_last_tool') || 'fever';
            if (document.getElementById('panel-' + last)) switchTool(last);
        }, 30);
    }
    // 1. 모든 탭 숨기기를 지연 없이 즉시 처리 (0.2초 대기 삭제)
    document.querySelectorAll('.tab-content').forEach(c => {
        c.classList.remove('active');
        c.style.display = 'none';
        c.style.opacity = '1';
        c.style.transform = 'translateY(0)';
    });
    
    // 2. 모든 탭 버튼 비활성화 및 아이콘 초기화
    document.querySelectorAll('.nav-item').forEach(n => {
        n.classList.remove('active');
        const icon = n.querySelector('img'); 
        const emoji = n.querySelector('span'); 
        if (icon) icon.style.transform = 'scale(1) translateY(0)';
        if (emoji) emoji.style.transform = 'scale(1) translateY(0)';
    });
    
    // 3. 선택한 탭 즉시 렌더링 (지연 시간 0초)
    const targetTab = document.getElementById('tab-' + id);
    if(targetTab) {
        targetTab.style.display = 'block';
        targetTab.classList.add('active');
        targetTab.style.opacity = '1';
        targetTab.style.transform = 'translateY(0)';
    }
    
    let targetNav = el;
    if (!targetNav) targetNav = document.getElementById('nav-' + id);
    
    if (targetNav) {
        targetNav.classList.add('active');
        const icon = targetNav.querySelector('img') || targetNav.querySelector('span'); 
        if (icon) {
            icon.style.transition = 'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)';
            icon.style.transform = 'scale(1.15) translateY(-2px)';
            setTimeout(() => { icon.style.transform = 'scale(1) translateY(0)'; }, 150);
        }
    }

    // 설정 탭 내부 렌더링
    if (id === 'settings') {
        if (typeof window.renderSettingsTab === 'function') {
            window.renderSettingsTab();
        }
    }

    // 플로팅 버튼 제어
    const fabBtn = document.getElementById('global-fab-write');
    if (fabBtn) {
        if (id === 'community') {  
            fabBtn.style.display = 'flex'; 
        } else {
            fabBtn.style.display = 'none'; 
        }
    }

    // 탭 바뀔 때 스크롤 맨 위로 즉시 이동
    window.scrollTo({ top: 0, behavior: 'auto' });
}
function directGoOuting(subType) {
    switchTab('hotplace', document.getElementById('nav-hotplace'));
    switchOutingSubTab(subType);
}

function directGoToolbox(toolType) {
    switchTab('toolbox', document.getElementById('nav-toolbox'));
    const targetChip = document.getElementById('btn-tool-' + toolType);
    switchTool(toolType, targetChip);
}

// 3개 탭 전환 및 수유실 지도(카카오맵) 백지 버그 해결 엔진
function switchOutingSubTab(type) {
    const btnEvent = document.getElementById('seg-event');
    const btnList = document.getElementById('seg-list');
    const btnMap = document.getElementById('seg-map');
    
    /* ⚠️ 'background: #FFF' 였다. cssText 로 칠한 색은 rgb 로 바뀌어 적혀서 밤 화면에서도 새하얬다 (빌드 298) */
    const onStyle = 'flex: 1; padding: 12px 0; border-radius: 12px; font-weight: 800; font-size: 13px; border: none; background: var(--seg-on, #FFF); color: var(--text-m); box-shadow: 0 2px 8px rgba(0,0,0,0.05); transition: 0.2s; cursor: pointer; white-space: nowrap;';
    const offStyle = 'flex: 1; padding: 12px 0; border-radius: 12px; font-weight: 800; font-size: 13px; border: none; background: transparent; color: var(--text-s); transition: 0.2s; cursor: pointer; white-space: nowrap;';
    
    if (btnEvent && btnList && btnMap) {
        btnEvent.style.cssText = (type === 'event') ? onStyle : offStyle;
        btnList.style.cssText = (type === 'list') ? onStyle : offStyle;
        btnMap.style.cssText = (type === 'map') ? onStyle : offStyle;
    }
    
    currentSubTab = type; currentSubRegion = 'all';
    
    const subRow = document.getElementById('sub-filter-row');
    const searchWrap = document.querySelector('.search-wrapper'); // 검색창
    const filterWrap = document.querySelector('.filter-wrap'); // 지역 필터
    const mapContainer = document.getElementById('nursing-map-container');
    const listContainer = document.getElementById('hotplace-container');

    if (type === 'map') {
        // 🗺️ 지도 모드: 검색창, 지역 필터, 리스트 숨기고 지도만 노출!
        if(searchWrap) searchWrap.style.display = 'none';
        if(filterWrap) filterWrap.style.display = 'none';
        if(subRow) subRow.style.display = 'none';
        if(listContainer) listContainer.style.display = 'none';
        
        // 지도가 보이도록 블록 처리 후
        if(mapContainer) mapContainer.style.display = 'block';
        const meBtn = document.getElementById('nursing-me-btn'), mapNote = document.getElementById('nursing-map-note');
        if (meBtn) meBtn.style.display = 'inline-block';
        if (mapNote) mapNote.style.display = 'block';
        
        // 약간의 딜레이를 주어 DOM이 완전히 펴진 후 지도를 갱신!
        setTimeout(() => {
            if(!window.kakaoMapInitialized) {
                window.kakaoMapInitialized = true;                     // 받는 동안 두 번 만들지 않게
                window.loadKakaoMaps().then(() => {
                    const box = document.getElementById('nursing-map-container');
                    if (box && box.querySelector('.map-fail')) box.innerHTML = '';
                    return window.initNursingMap();
                }).catch(() => {
                    window.kakaoMapInitialized = false;                // 다음에 열면 다시 받는다
                    window.showNursingMapFail();
                });
            } else if(window.nursingMapObj) {
                window.nursingMapObj.relayout(); // 백지 방지용 강제 리사이징
                if (window.nursingMapCenter) {
                    window.nursingMapObj.setCenter(window.nursingMapCenter); // 중심점 다시 잡아주기
                }
            }
        }, 150);

    } else {
        // 📝 리스트/행사 모드: 지도 숨기고 검색/필터 다시 노출!
        if(searchWrap) searchWrap.style.display = 'block';
        if(filterWrap) filterWrap.style.display = 'flex';
        if(listContainer) listContainer.style.display = 'block';
        if(mapContainer) mapContainer.style.display = 'none';
        // ⚠️ 지도 위에 붙인 '내 위치로' 단추와 안내 줄은 지도와 같이 숨긴다 (지도 칸 밖에 있어서 혼자 남았다)
        ['nursing-me-btn', 'nursing-map-note'].forEach(function (id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; });

        if (currentRegion !== 'all') { 
            generateSubFilters(currentRegion); 
        } else { 
            if(subRow) subRow.style.display = 'none'; 
        }
        filterPlaces();
    }
}

// ==========================================
// ✨ 툴박스 화면 부드러운 전환 (Fade-Up) 패치
// ==========================================
if (!document.getElementById('tool-animation-style')) {
    const style = document.createElement('style');
    style.id = 'tool-animation-style';
    style.innerHTML = `@keyframes toolFadeUp { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: translateY(0); } }`;
    document.head.appendChild(style);
}

function switchTool(panelId, el) {
    // 마지막에 쓴 도구를 기억한다.
    // 새벽에 해열제를 썼으면 다음에도 해열제가 먼저 나와야 한다.
    try { localStorage.setItem('tosil_last_tool', panelId); } catch (e) {}

    document.querySelectorAll('.tool-chip').forEach(c => c.classList.remove('active'));
    if(el) el.classList.add('active');
    else { const targetChip = document.getElementById('btn-tool-' + panelId); if(targetChip) targetChip.classList.add('active'); }
    
    const toolboxTab = document.getElementById('tab-toolbox');
    if(toolboxTab) {
        toolboxTab.querySelectorAll('.panel-block').forEach(p => { 
            p.classList.remove('active'); 
            p.style.display = 'none'; 
            p.style.animation = ''; // 기존 애니메이션 리셋
        });
    }
    
    const targetPanel = document.getElementById('panel-' + panelId);
    if(targetPanel) { 
        targetPanel.classList.add('active'); 
        targetPanel.style.display = 'block'; 
        // 팝업 효과
        targetPanel.style.animation = 'toolFadeUp 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) forwards';
    }

    if (panelId === 'fever') {
        const wInput = document.getElementById('v-weight');
        const savedW = localStorage.getItem('tosil_latest_weight');
        if (wInput && savedW && !wInput.value) {
            wInput.value = savedW;
            const label = wInput.parentElement ? wInput.parentElement.previousElementSibling : null;
            if (label && !label.innerText.includes('자동입력')) {
                label.innerHTML += ' <span style="font-size:11px; color:var(--primary); background:rgba(127, 119, 221,0.1); padding:2px 6px; border-radius:6px; margin-left:6px;">성장기록 자동입력</span>';
            }
        }
    }

    /* 성장 도구 — 등록된 생일 · 성별로 그래프와 지난 기록을 바로 그린다 (growth.js) */
    if (panelId === 'growth') {
        try { if (window.Growth) window.Growth.open(); } catch (e) {}
        /* 성장 안 [키 · 몸무게] [발달 지도] (develop.js)
           칩을 눌렀을 때만 마지막에 본 칸. 홈 '성장 기록' 알림처럼 다른 데서 오면 기록하러 온 거라 키 · 몸무게 */
        try { if (window.Develop) window.Develop.open(!!el); } catch (e) {}
    }
    /* 핫딜 — 산 값 목록 (hotdeal.js) */
    if (panelId === 'hotdeal') {
        try { if (window.Hotdeal) window.Hotdeal.open(); } catch (e) {}
    }
    /* 퐁당맘마 — 몸무게 · 하루 몇 번을 기록에서 먼저 채운다 (formula.js) */
    if (panelId === 'formula') {
        try { if (window.Formula) window.Formula.open(); } catch (e) {}
    }
}

function navigateToPanel(targetPanel) {
    if (targetPanel === 'hotplace') { switchTab('hotplace'); } 
    else { switchTab('toolbox'); switchTool(targetPanel === 'ledger' ? 'money' : targetPanel); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initQuickScrollDrag() {
    const slider = document.querySelector('.quick-scroll-wrap');
    if(!slider) return;
    let isDown = false, startX, scrollLeft;
    slider.addEventListener('mousedown', (e) => { isDown = true; slider.style.cursor = 'grabbing'; startX = e.pageX - slider.offsetLeft; scrollLeft = slider.scrollLeft; });
    slider.addEventListener('mouseleave', () => { isDown = false; slider.style.cursor = 'auto'; });
    slider.addEventListener('mouseup', () => { isDown = false; slider.style.cursor = 'auto'; });
    slider.addEventListener('mousemove', (e) => { if(!isDown) return; e.preventDefault(); slider.scrollLeft = scrollLeft - (e.pageX - slider.offsetLeft - startX) * 2; });
}

function getV(id) { const el = document.getElementById(id); return !el ? 0 : Number(el.value.replace(/,/g,'')) || 0; }
function formatNum(el) { let v = el.value.replace(/[^0-9]/g, ''); if(v) el.value = Number(v).toLocaleString(); }

// 한국 날짜 'YYYY-MM-DD' (toISOString 은 영국 시각이라 새벽~아침 9시엔 하루 전이 나온다)
function localDayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function loadAllExternalData() {
    filterPlaces();
    try {
        if (window.location.protocol !== 'file:') {
            /* ⚠️ 주소 끝에 매번 다른 숫자(?v=지금 시각)를 붙여 받았다.
                  그래서 앱을 열 때마다 두 파일(약 350KB)을 새로 내려받았고,
                  sw.js 가 그걸 주소마다 따로 담아서 폰 저장공간에 계속 쌓였다.
                  같은 주소로 받는다. 바뀌었는지는 브라우저가 서버에 짧게 물어보고 판단한다. */
            const resFest = await fetch('festivals.json');
            if (resFest.ok) { apiFestivals = await resFest.json(); filterPlaces(); }
            const resPlaces = await fetch('places.json');
            if (resPlaces.ok) { hotplacesData = await resPlaces.json(); filterPlaces(); mergeKtoPlaces(); }
        }
    } catch (e) { console.warn("데이터 로드 실패 - 앱은 정상 작동 중"); }
}

/* 빌드 324 — 나들이 '공식 자료로 찾은 곳' (tools/build_places.py · 한국관광공사 무장애 여행 정보)
   ⚠️ 손으로 고른 139곳만으로는 지역을 고르면 갈 곳이 몇 군데 없었다 (대전 4 · 광주 4 · 경상도 전체 6).
      유모차 대여 · 수유실 · 기저귀 교환대가 적힌 곳 수백 곳을 손으로 고른 곳 뒤에 붙인다.
      300KB 라서 앱을 열 때 받지 않는다 — 나들이 탭을 처음 열 때 받는다 (outingsmart.js 가 부른다) */
window.loadMorePlaces = function () {
    if (window.__ktoState) return;
    window.__ktoState = 'loading';
    fetch('places_kto.json').then(r => r.ok ? r.json() : null).then(arr => {
        window.__ktoPlaces = Array.isArray(arr) ? arr.filter(p => p && p.src === 'kto' && p.title) : [];
        window.__ktoState = 'ok';
        mergeKtoPlaces();
    }).catch(() => { window.__ktoState = null; });   // 인터넷이 없으면 다음에 탭을 열 때 다시
};
function mergeKtoPlaces() {
    const more = window.__ktoPlaces;
    if (!more || !more.length || !hotplacesData.length) return;          // 손으로 고른 곳(places.json)이 먼저 와야 한다
    if (hotplacesData.some(p => p && p.src === 'kto')) return;
    hotplacesData = hotplacesData.concat(more);
    if (currentRegion !== 'all' && currentSubTab !== 'event') generateSubFilters(currentRegion);
    filterPlaces();
}

// 큰 지역 누를 때 세부 지역 필터 재생성
function setRegion(region, btn) {
    currentRegion = region;
    document.querySelectorAll('.filter-wrap .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    currentSubRegion = 'all'; 
    if (currentRegion !== 'all') { 
        generateSubFilters(region); 
    } else {
        const subRow = document.getElementById('sub-filter-row');
        if(subRow) subRow.style.display = 'none'; 
    }
    
    filterPlaces();
}

function toggleAccordion(index) {
    const body = document.getElementById('acc-body-' + index), arrow = document.getElementById('acc-arrow-' + index);
    if(!body) return;
    if(body.style.display === 'block') { body.style.display = 'none'; if(arrow) arrow.style.transform = 'rotate(0deg)'; } 
    else { body.style.display = 'block'; if(arrow) arrow.style.transform = 'rotate(180deg)'; }
}

/* 나들이 '바뀐 곳 · 틀린 곳 알려 주기' — 앱 안 알려 주기 창 (feedback.js 의 reportPlace · 의견함으로 간다)
   ⚠️ 구글 설문으로 나갔다. 예전에 만든 '동탄 · 수원 · 용인 핫플 제보' 설문이라 묻는 말이 달랐고, 답이 의견함에 오지 않았다 */
function openPlaceReport() {
    if (typeof window.reportPlace === 'function') window.reportPlace();
    else if (typeof window.showToast === 'function') window.showToast('잠시 뒤 다시 눌러 주세요');
}
var openGoogleForm = openPlaceReport;   // 예전 이름 — 캐시에 남은 화면이 부를 수 있다

/* 행사 주소(관광공사 addr1)에서 시·도와 시·군·구를 읽는다.
   ⚠️ 주소에 '세종' · '광주' 가 들어 있는지만 봤더니, 서울 세종대로(광화문)에서 하는 행사 여섯 개가 충청에도 떴고
      경기도 광주시 행사는 전라에 뜨게 돼 있었다. 주소 첫 낱말(시·도)만 본다.
   ⚠️ 카드에는 첫 두 낱말에서 '특별' · '광역' 만 지워 적어서 '강원자치도 춘천시' · '세종자치시 한누리대로' ·
      '전남광주통합시 서구' 가 됐다. 흔히 부르는 짧은 이름으로 적는다 (강원 춘천시 · 세종 · 광주 서구).
   2026년 7월부터 광주 · 전남 주소는 '전남광주통합특별시' 로 온다 — 구는 광주, 시 · 군은 전남으로 읽는다. */
const FEST_SIDO = [['서울', '서울', 'seoul'], ['부산', '부산', 'gyeongsang'], ['대구', '대구', 'gyeongsang'], ['인천', '인천', 'gyeonggi'],
    ['광주', '광주', 'jeolla'], ['대전', '대전', 'chungcheong'], ['울산', '울산', 'gyeongsang'], ['세종', '세종', 'chungcheong'],
    ['경기', '경기', 'gyeonggi'], ['강원', '강원', 'gangwon'], ['충청북', '충북', 'chungcheong'], ['충북', '충북', 'chungcheong'],
    ['충청남', '충남', 'chungcheong'], ['충남', '충남', 'chungcheong'], ['전라북', '전북', 'jeolla'], ['전북', '전북', 'jeolla'],
    ['전라남', '전남', 'jeolla'], ['전남', '전남', 'jeolla'], ['경상북', '경북', 'gyeongsang'], ['경북', '경북', 'gyeongsang'],
    ['경상남', '경남', 'gyeongsang'], ['경남', '경남', 'gyeongsang'], ['제주', '제주', 'jeju']];
/* 직접 넣은 행사(places.json 의 isEvent)는 region 칸으로 */
const FEST_FIELD_GROUP = { seoul: 'seoul', gyeonggi: 'gyeonggi', incheon: 'gyeonggi', chungcheong: 'chungcheong', daejeon: 'chungcheong', gangwon: 'gangwon',
    jeolla: 'jeolla', gwangju: 'jeolla', gyeongsang: 'gyeongsang', daegu: 'gyeongsang', busan: 'gyeongsang', ulsan: 'gyeongsang', jeju: 'jeju' };
function festRegionOf(addr) {
    const parts = String(addr || '').trim().split(/\s+/), first = parts[0] || '';
    const sgg = /[시군구]$/.test(parts[1] || '') ? parts[1] : '';      // 세종은 둘째 낱말이 길 이름이다
    let sido = '', group = '';
    if (first.indexOf('전남광주') === 0 || first.indexOf('광주전남') === 0) { sido = /구$/.test(sgg) ? '광주' : '전남'; group = 'jeolla'; }
    else { for (const [head, short, g] of FEST_SIDO) { if (first.indexOf(head) === 0) { sido = short; group = g; break; } } }
    return { sido, sgg, group, key: sido + ' ' + sgg, label: sido ? (sgg ? sido + ' ' + sgg : sido) : parts.slice(0, 2).join(' ') };
}
window.festRegionOf = festRegionOf;

// 핫플 탭에서도 세부 지역 필터 나오게 수정 + 행사 없는 지역 빼기 로직 추가!
function generateSubFilters(mainRegion) {
    const subRow = document.getElementById('sub-filter-row');
    const subRegions = new Set();
    if(!subRow) return;

    let source = [];
    
    // 🚨 1. 현재 탭에 맞춰서 행사 데이터인지 핫플 데이터인지 원본 데이터를 정합니다.
    if (currentSubTab === 'event') {
        const now = new Date();
        const todayNum = parseInt(localDayKey(now).replace(/-/g,''));   // ⚠️ toISOString 은 영국 시각 — 아침 9시 전엔 어제였다
        const currentMonthNum = parseInt(localDayKey(now).replace(/-/g,'').substring(0, 6));

        // 행사 데이터는 끝나버린 행사인지 여기서 미리 한 번 걸러냅니다! (빈 깡통 지역 방지)
        source = [...apiFestivals, ...hotplacesData.filter(p => p.isEvent)].filter(p => {
            if (!festBabyOk(p)) return false;              // 술 축제 · 중학생 이상 행사는 빼고 지역 칩을 만든다
            if (p.expiryDate && localDayKey(now) > p.expiryDate) return false; 
            
            let rawStartDate = String(p.eventstartdate || p.datetime || '').replace(/[^0-9]/g, '');
            let rawEndDate = String(p.eventenddate || p.endDate || '').replace(/[^0-9]/g, '');
            
            let sMonth = rawStartDate.length >= 8 ? parseInt(rawStartDate.substring(0, 6)) : 0;
            let eDate = rawEndDate.length >= 8 ? parseInt(rawEndDate.substring(0, 8)) : 0;

            if (eDate && eDate < todayNum) return false; // 이미 끝난 행사
            if (sMonth && sMonth > currentMonthNum) return false; // 다음 달 이후 행사
            
            return true; // 진짜 현재 유효한 행사만 남김
        });
    } else {
        source = hotplacesData.filter(p => !p.isEvent);
    }

    // 2. 남은 유효한 데이터들을 돌면서 지역 필터를 생성합니다.
    const festSubs = new Map();
    source.forEach(item => {
        /* 행사는 주소 첫 낱말(시·도)로 가르고, 칩은 '시·도 + 시·군·구' 로 기억한다 (festRegionOf) */
        if (currentSubTab === 'event') {
            const R = festRegionOf(item.addr1 || item.addr || item.locText || '');
            if ((R.group || FEST_FIELD_GROUP[item.region] || '') === mainRegion && R.sgg) festSubs.set(R.key, R);
            return;
        }
        const addr = item.locText || item.addr1 || item.addr || '';
        let isMatched = false;

        // 🌟 큰 지역(전국/서울/경기 등) 카테고리 매칭 검사
        if (item.region === mainRegion || PLACE_METRO_GROUP[item.region] === mainRegion) {
            isMatched = true;
        } else {
            if (mainRegion === 'seoul' && addr.includes('서울')) isMatched = true;
            if (mainRegion === 'gyeonggi' && (addr.includes('경기') || addr.includes('인천') || addr.includes('용인') || addr.includes('동탄') || addr.includes('수원'))) isMatched = true;
            if (mainRegion === 'chungcheong' && (addr.includes('충청') || addr.includes('충북') || addr.includes('충남') || addr.includes('대전') || addr.includes('세종'))) isMatched = true;
            if (mainRegion === 'gangwon' && addr.includes('강원')) isMatched = true;
            if (mainRegion === 'jeolla' && (addr.includes('전라') || addr.includes('전북') || addr.includes('전남') || addr.includes('광주'))) isMatched = true;
            if (mainRegion === 'gyeongsang' && (addr.includes('경상') || addr.includes('경북') || addr.includes('경남') || addr.includes('부산') || addr.includes('대구') || addr.includes('울산'))) isMatched = true;
            if (mainRegion === 'jeju' && addr.includes('제주')) isMatched = true;
        }
        
        // 🌟 큰 지역에 맞다면, 그 안의 세부 시/군/구를 뽑아서 목록에 넣습니다.
        if (isMatched) { 
            if (PLACE_METRO[item.region]) {
                subRegions.add(PLACE_METRO[item.region]);     // 광역시는 도시 이름 칩 하나 (placeInSub)
            } else if (item.locText && item.locText.length >= 1 && item.locText !== '경기외곽' && item.locText !== '서울') {
                subRegions.add(item.locText);
            } else {
                const parts = addr.split(' '); 
                if (parts[1] && parts[1].length > 1) subRegions.add(parts[1]); 
            }
        }
    });

    // 🚨 3. 만약 살아남은 세부 지역이 하나도 없다면 가로 스크롤 막대를 아예 숨깁니다!
    if (subRegions.size === 0 && festSubs.size === 0) { 
        subRow.style.display = 'none'; 
        return; 
    }
    
    // 4. 지역이 있다면 버튼들을 예쁘게 그려줍니다.
    subRow.style.display = 'flex';
    subRow.style.overflowX = 'auto'; 
    subRow.style.gap = '8px';
    subRow.style.paddingBottom = '8px';

    let html = `<button class="filter-btn ${currentSubRegion === 'all' ? 'active' : ''}" style="padding:6px 12px; font-size:12px; flex-shrink:0; white-space:nowrap;" onclick="setSubRegion('all', this)">시·군·구 전체</button>`;
    
    Array.from(subRegions).sort().forEach(sub => { 
        html += `<button class="filter-btn ${currentSubRegion === sub ? 'active' : ''}" style="padding:6px 12px; font-size:12px; flex-shrink:0; white-space:nowrap;" onclick="setSubRegion('${sub}', this)">${sub}</button>`; 
    });
    /* 행사 칩 — 구 이름은 도시마다 겹친다 (부산 남구 · 울산 남구, 부산 서구 · 강서구).
       '남구' 가 들어 있는지만 보면 둘이 섞이니 '시·도 + 시·군·구' 가 똑같은 것만 고르고,
       그 지역에 시·도가 둘 이상이면 구 앞에 도시 이름을 붙여 적는다. */
    const festList = Array.from(festSubs.values());
    const manySido = new Set(festList.map(r => r.sido)).size > 1;
    festList.map(r => ({ key: r.key, label: (manySido && /구$/.test(r.sgg)) ? r.key : r.sgg }))
        .sort((x, y) => x.label.localeCompare(y.label, 'ko'))
        .forEach(c => { html += `<button class="filter-btn ${currentSubRegion === c.key ? 'active' : ''}" style="padding:6px 12px; font-size:12px; flex-shrink:0; white-space:nowrap;" onclick="setSubRegion('${c.key}', this)">${c.label}</button>`; });
    
    subRow.innerHTML = html;
}

// 세부 지역 탭핑 시 적용
function setSubRegion(sub, btn) {
    document.querySelectorAll('#sub-filter-row .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); 
    currentSubRegion = sub; 
    filterPlaces();
}

// 행사/핫플 카드 이모티콘 박멸 & 모달 분기 적용
function filterPlaces() {
    const searchInput = document.getElementById('spot-search');
    const keyword = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const container = document.getElementById('hotplace-container');
    if(!container) return; 
    container.innerHTML = ''; 
    
    const now = new Date();
    const todayNum = parseInt(localDayKey(now).replace(/-/g,''));   // ⚠️ toISOString 은 영국 시각 — 아침 9시 전엔 어제였다
    const currentMonthNum = parseInt(localDayKey(now).replace(/-/g,'').substring(0, 6));

    if (currentSubTab === 'event') {
        let eventSource = Array.from(new Map([...apiFestivals, ...hotplacesData.filter(p => p.isEvent)].map(i => [i.title, i])).values());
        const filteredEvents = eventSource.filter(p => {
            let addr = p.addr1 || p.addr || p.locText || '', title = p.title || '';
            if (!festBabyOk(p)) return false;              // 아기랑 못 가는 행사 (festBabyOk)
            if (p.expiryDate && localDayKey(now) > p.expiryDate) return false; 
            
            let rawStartDate = String(p.eventstartdate || p.datetime || '').replace(/[^0-9]/g, '');
            let rawEndDate = String(p.eventenddate || p.endDate || '').replace(/[^0-9]/g, '');
            
            let sMonth = rawStartDate.length >= 8 ? parseInt(rawStartDate.substring(0, 6)) : 0;
            let eDate = rawEndDate.length >= 8 ? parseInt(rawEndDate.substring(0, 8)) : 0;

            if (eDate && eDate < todayNum) return false; 
            if (sMonth && sMonth > currentMonthNum) return false;

            /* 지역은 주소 첫 낱말(시·도)로만, 세부 지역은 '시·도 + 시·군·구' 가 똑같을 때만 (festRegionOf) */
            const R = festRegionOf(addr);
            const matchesRegion = currentRegion === 'all' || (R.group || FEST_FIELD_GROUP[p.region] || '') === currentRegion;
            return matchesRegion && (currentSubRegion === 'all' || R.key === currentSubRegion) && `${title} ${addr}`.toLowerCase().includes(keyword);
        });
        
        /* ⚠️ '이번 달에 열리는 행사가 없어요.' 한 줄로 끝났다. 강원 · 제주처럼 행사가 적은 곳을 누르면 빈 화면에서 멈췄다.
              왜 비었는지(검색어 · 지역) 말하고, 다음에 누를 곳(전국 행사 · 가볼 만한 곳)을 같이 둔다 */
        if (filteredEvents.length === 0) {
            const escT = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const regBtn = document.querySelector('.filter-wrap .filter-btn.active');
            const regName = currentRegion !== 'all' && regBtn ? regBtn.textContent.trim() : '';
            const btn = (label, js, main) => `<button type="button" onclick="${js}" style="flex:1; min-width:0; padding:13px 8px; border-radius:12px; font-family:inherit; font-size:13.5px; font-weight:800; cursor:pointer; ` +
                (main ? 'background:#4A413C; color:#FFFFFF; border:none;' : 'background:var(--bg-sub); color:var(--text-m); border:1px solid var(--border);') + `">${label}</button>`;
            let msg, sub, btns = [];
            if (keyword) {
                msg = `'${escT(keyword)}' 로 찾은 행사가 없어요`;
                sub = '이름의 한 부분이나 동네 이름으로 찾아보세요';
                btns.push(btn('검색어 지우기', "var s=document.getElementById('spot-search'); if(s){s.value='';} filterPlaces();", true));
            } else if (regName) {
                msg = `이번 달 ${escT(regName)} 행사는 아직 없어요`;
                sub = '행사는 매주 새로 모아요. 가까운 곳은 언제 가도 좋아요';
                btns.push(btn('전국 행사 보기', "setRegion('all', document.querySelector('.filter-wrap .filter-btn'))", true));
                btns.push(btn('가볼 만한 곳', "switchOutingSubTab('list')", false));
            } else {
                msg = '이번 달 행사를 모으고 있어요';
                sub = '행사는 매주 새로 모아요. 그동안 가볼 만한 곳을 먼저 보세요';
                btns.push(btn('가볼 만한 곳 보기', "switchOutingSubTab('list')", true));
            }
            container.innerHTML = `<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:18px; padding:26px 20px 20px; text-align:center;">` +
                `<svg width="40" height="40" aria-hidden="true" style="display:block; margin:0 auto 12px; color:#5B4636;"><use href="#bn-cal"/></svg>` +
                `<div style="font-size:15px; font-weight:900; color:var(--text-m); word-break:keep-all;">${msg}</div>` +
                `<div style="margin-top:6px; font-size:12.5px; font-weight:700; color:var(--text-sub); line-height:1.6; word-break:keep-all;">${sub}</div>` +
                `<div style="display:flex; gap:8px; margin-top:16px;">${btns.join('')}</div></div>`;
            return;
        }

        /* ⚠️ 행사가 가나다순으로만 나왔고, 카드에 날짜가 없었다. '주말 행사' 인데 언제 하는지 알려면 하나씩 눌러 봐야 했다.
              지금 하는 행사를 먼저(곧 끝나는 순), 그다음 곧 시작하는 행사(가까운 순). 카드에 기간과 '진행 중 · D-3' 을 붙인다. */
        const ymd = (v, dflt) => { const s = String(v || '').replace(/[^0-9]/g, ''); return s.length >= 8 ? parseInt(s.substring(0, 8)) : dflt; };
        const dayOf = (n) => new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100).getTime();
        const startOf = (p) => ymd(p.eventstartdate || p.datetime, 0), endOf = (p) => ymd(p.eventenddate || p.endDate, 99999999);
        filteredEvents.sort((a, b) => {
            const aOn = startOf(a) <= todayNum, bOn = startOf(b) <= todayNum;
            if (aOn !== bOn) return aOn ? -1 : 1;
            return aOn ? (endOf(a) - endOf(b)) : (startOf(a) - startOf(b));
        });
        /* ⚠️ 이틀 안에 끝나는 행사에 다 '곧 끝나요' 를 붙였더니, 주말엔 맨 위 카드 스무 장이 전부 '곧 끝나요' 였다.
              뜻이 없어진다. 언제까지인지 말한다: 오늘 · 오늘까지 · 내일까지 · 모레까지 */
        const tagOf = (p) => {
            const s = startOf(p), e = endOf(p);
            if (s > todayNum) return 'D-' + Math.round((dayOf(s) - dayOf(todayNum)) / 86400000);
            if (e === 99999999) return '진행 중';
            const left = Math.round((dayOf(e) - dayOf(todayNum)) / 86400000);
            if (left <= 0) return s === e ? '오늘' : '오늘까지';
            if (left === 1) return '내일까지';
            if (left === 2) return '모레까지';
            return '진행 중';
        };

        const gridEl = document.createElement('div'); gridEl.className = 'festival-grid';
        const makeCard = (item) => {
            const title = item.title || '', addr = item.addr1 || item.addr || item.locText || '', rawImg = String(item.firstimage || '').replace(/^http:\/\//i, 'https://');
            let sd = item.eventstartdate || item.datetime || '', ed = item.eventenddate || '';
            if(sd.length >= 8) sd = `${sd.substring(4,6)}.${sd.substring(6,8)}`; if(ed.length >= 8) ed = `${ed.substring(4,6)}.${ed.substring(6,8)}`;
            /* 하루짜리 행사가 '10.24 ~ 10.24' 로 나왔다 */
            const dateText = ed ? (ed === sd ? `${sd} 하루` : `${sd} ~ ${ed}`) : sd, shortAddr = festRegionOf(addr).label;
            const card = document.createElement('div'); card.className = 'fest-card';
            let imgHtml = rawImg ? `<img src="${rawImg}" loading="lazy" decoding="async" onerror="this.style.display='none';">` : `<div style="width:100%; height:100%; background:var(--bg-main); display:flex; align-items:center; justify-content:center; font-size:32px;"><svg class="bn-ico" width="40" height="40" aria-hidden="true" style="opacity:0.55;"><use href="#bn-cal"/></svg></div>`;
            
            // 행사 탭에서는 마지막에 true를 보냅니다!
            card.onclick = () => openFestivalModal(title, dateText, addr, item.tel || '정보없음', item.review || '', title, rawImg || '⚙️GRAPHIC', true);
            /* 요금이 '무료' 로 시작하면 사진 오른쪽 위에 붙인다 (공식 요금 칸 그대로) */
            const freeTag = festIsFree(item) ? '<span style="position:absolute; top:8px; right:8px; background:rgba(255,255,255,0.94); color:#4A413C; font-size:11px; font-weight:800; padding:4px 8px; border-radius:8px; z-index:10;">무료</span>' : '';
            card.innerHTML = `<div class="fest-card-img-wrap"><span class="fest-dday-tag">${tagOf(item)}</span>${freeTag}${imgHtml}</div><div class="fest-card-info"><div class="fest-card-title">${title}</div><div class="fest-card-meta">${dateText}</div><div class="fest-card-meta" style="margin-top:2px;">${shortAddr}</div></div>`;
            return card;
        };
        /* ⚠️ '전국 전체' 면 행사가 200개 가까이 한 번에 그려졌다. 사진도 한꺼번에 받아서 느리고 데이터도 많이 썼다.
              24개씩 보여 주고, 아래 '더 보기' 로 이어서 연다. 사진은 화면에 가까워질 때 받는다(loading=lazy). */
        const PAGE = 24; let shown = 0;
        const more = document.createElement('button'); more.type = 'button';
        more.style.cssText = 'display:block; width:100%; margin:14px 0 4px; padding:14px; border-radius:14px; border:1px solid var(--border); background:var(--bg-card); color:var(--text-s); font-size:13.5px; font-weight:800; cursor:pointer; font-family:inherit;';
        const showMore = () => {
            filteredEvents.slice(shown, shown + PAGE).forEach(item => gridEl.appendChild(makeCard(item)));
            shown = Math.min(filteredEvents.length, shown + PAGE);
            const left = filteredEvents.length - shown;
            more.style.display = left > 0 ? 'block' : 'none';
            more.textContent = '행사 더 보기 (' + left + '개 남음)';
        };
        more.onclick = showMore;
        container.appendChild(gridEl); container.appendChild(more); showMore();
        /* ⚠️ 행사 정보와 사진은 한국관광공사(TourAPI) 자료다. 공공누리 제3유형이라
              '출처 표시' 가 쓰는 조건인데 화면 어디에도 없었다. 목록 맨 아래에 적는다. */
        const credit = document.createElement('div');
        credit.style.cssText = 'text-align:center; font-size:11px; font-weight:600; color:var(--text-sub); padding:18px 0 6px; line-height:1.6;';
        credit.textContent = '행사 정보·사진 출처: 한국관광공사 (공공누리 제3유형)';
        container.appendChild(credit);

    } else {
        // [검증 육아지도 핫플 리스트 - 🚨 이모티콘 싹 뺀 초깔끔 모드]
        const filteredPlaces = hotplacesData.filter(p => {
            if (p.isEvent) return false;
            if (typeof window.passesPlaceFilter === 'function' && !window.passesPlaceFilter(p)) return false;
            
            let matchesRegion = false;
            let addr = p.locText || p.addr || '';
            
            if (currentRegion === 'all') { matchesRegion = true; }
            else if (currentRegion === 'seoul') matchesRegion = p.region === 'seoul' || addr.includes('서울');
            else if (currentRegion === 'gyeonggi') matchesRegion = p.region === 'gyeonggi' || p.region === 'incheon' || addr.includes('경기') || addr.includes('인천') || addr.includes('동탄') || addr.includes('수원');
            else if (currentRegion === 'chungcheong') matchesRegion = p.region === 'chungcheong' || p.region === 'daejeon' || addr.includes('충') || addr.includes('대전') || addr.includes('세종');
            else if (currentRegion === 'gangwon')     matchesRegion = p.region === 'gangwon' || addr.includes('강원');
            else if (currentRegion === 'jeolla')      matchesRegion = p.region === 'jeolla' || p.region === 'gwangju' || addr.includes('전') || addr.includes('광주');
            else if (currentRegion === 'gyeongsang')  matchesRegion = p.region === 'gyeongsang' || p.region === 'daegu' || p.region === 'busan' || p.region === 'ulsan' || addr.includes('경') || addr.includes('대구') || addr.includes('부산') || addr.includes('울산');
            else if (currentRegion === 'jeju')        matchesRegion = p.region === 'jeju' || addr.includes('제주');
            
            return matchesRegion && placeInSub(p, currentSubRegion) && `${p.title} ${p.desc} ${p.locText}`.toLowerCase().includes(keyword);
        });

        let htmlString = ''; 
        // 빌드 324 — 이 목록은 outingsmart.js 가 곧 우리 카드(30곳씩 · 더 보기)로 바꿔 끼운다. 공식 자료까지 수백 곳을 다 그리지 않는다
        filteredPlaces.slice(0, 40).forEach((p) => {
            let realLocation = p.locText || '지역';
            if (p.addr) {
                const addrParts = p.addr.split(' ');
                if (addrParts.length > 1) {
                    realLocation = addrParts[1].replace('시', '').replace('구', '').replace('군', '');
                }
            }

            let tagsText = p.tags ? p.tags.map(t => `#${t.t || t}`).join(' ') : '#아기랑';
            let timeInfo = p.datetime || '운영시간 확인 필요';
            let fullAddr = p.addr || realLocation; 
            let safeTitle = (p.title || '').replace(/'/g, "\\'");
            let safeReview = (p.review || '').replace(/'/g, "\\'");
            let safeQuery = (p.query || p.title || '').replace(/'/g, "\\'");

            // 핫플 탭에서는 마지막에 false를 보냅니다! (절대 행사로 안 뜸)
            // 🚨 촌스러운 이모티콘(p.emoji) 코드 완벽 삭제!
            htmlString += `
                <div onclick="openFestivalModal('${safeTitle}', '${timeInfo}', '${fullAddr}', '${String(p.tel || '정보없음').replace(/'/g, '')}', '${safeReview}', '${safeQuery}', '', false)" style="display: flex; justify-content: space-between; align-items: center; padding: 20px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 20px; margin-bottom: 12px; cursor: pointer; transition: 0.2s; box-shadow: 0 4px 12px rgba(0,0,0,0.02);" onmousedown="this.style.transform='scale(0.98)'" onmouseup="this.style.transform='scale(1)'">
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 16px; font-weight: 900; color: var(--text-m); margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            ${p.title}
                        </div>
                        <div style="font-size: 12px; font-weight: 600; color: var(--text-s); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            ${tagsText}
                        </div>
                    </div>
                    <div style="flex-shrink: 0; margin-left: 12px;">
                        <span style="background: var(--bg-main); color: var(--text-s); padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 800; border: 1px solid var(--border);">
                            ${realLocation}
                        </span>
                    </div>
                </div>
            `;
        });
        container.innerHTML = htmlString;
    }
}

// ==========================================
// 🎪 행사/핫플 모달창: 스마트 짐싸기 자동 매칭 엔진 (초정밀 타격 패치)
// ==========================================
/* ============================================================
   행사 상세 — 관광공사 공식 정보 (update_events.py 가 매주 받아 온다)

   ⚠️ 행사 목록만 받아 와서 소개 칸이 비어 있었고, 거기에 지어낸 문장이 들어가 있었다.
      이제 행사마다 요금(usetimefestival) · 관람 연령(agelimit) · 시간(playtime) · 행사장(eventplace) ·
      소개 글(overview)을 같이 받아 온다. 주최 측이 적은 그대로 보여 준다.
   ⚠️ 공공누리 제3유형(출처 표시 · 변경 금지)이라 소개 글을 줄이거나 고쳐 쓰지 않는다.
      화면에서 네 줄만 보이고 '더 보기' 로 펼친다. 상자 아래에 출처를 적는다.
   ⚠️ '유모차 대여' · '수유실' 은 공식 글에 그 말이 있을 때만 붙인다.
      '유모차 반입 불가' · '유모차 대여는 하지 않습니다' · '수유실 없음' 같은 말에 붙지 않게,
      같은 문장 안에 부정어가 있으면 붙이지 않는다 (없는 걸 있다고 보여 주느니 안 보여 준다).
   ============================================================ */
function festInfoOf(title) {
    try { return (Array.isArray(apiFestivals) ? apiFestivals : []).find(f => f && f.title === title) || null; } catch (e) { return null; }
}
function festIsFree(fi) { return !!(fi && /^\s*무료/.test(String(fi.usetimefestival || ''))); }
/* ⚠️ 'DDP 건축투어 — 만 13세(중학생) 이상' 이 아기랑 갈 행사 목록에 떴다.
      로봇(update_events.py)의 나이 거르기가 '13세(중학생) 이상' 처럼 괄호가 끼면 못 알아봤다.
      '우리술 대축제' 같은 술 축제도 '주류 · 막걸리 · 맥주' 만 거르고 있어서 들어왔다.
      로봇도 고쳤지만 이미 받아 둔 목록(festivals.json)에도 바로 적용되게 화면에서 한 번 더 거른다. */
/* ⚠️ 빌드 232 (외부 평가): '《소장품, 시대의 장면들》(아르코미술관)' · '청춘마이크' · 뷰티페어 · AI 페스티벌 · 영재 교육 축제 · 달리기 대회가
      아기랑 갈 행사로 떴다. 나이 제한이 '전 연령' 이라 위 거르기를 다 통과했다.
      → 이름 · 장소에 어른 행사 말(페어 · 박람회 · 미술관 · 거장전 · 마라톤 …)이 있으면 빼고,
        전시 · 박람 · 공연 갈래(관광공사 분류 EV0301 · EV0302 · EV02)는 이름이나 소개에 아이 · 가족 신호가 있을 때만 둔다.
        축제 · 마켓 · 빛 축제 · 기념 행사(EV01 · EV0304)는 그대로 — 아기랑 걷기 좋은 바깥 행사가 많다. 온라인 행사는 나들이가 아니다 */
const FEST_KID = /어린이|아이(와|랑|들|가|를|에게)?\s|가족|키즈|유아|아기|베이비|영유아|육아|체험|놀이|동물|인형|마술|매직|서커스|동화|산타|크리스마스|뮤지컬|눈썰매|썰매|얼음/;   // ⚠️ '빛' 을 넣었더니 '사진 거장전 - 빛, 시간을 멈추다' 가 들어왔다. 빛 축제는 축제 갈래(EV01)라 원래 통과한다
const FEST_ADULT = /페어|fair|박람회|컨퍼런스|포럼|세미나|심포지엄|채용|창업|그랜드세일|세일\b|AI\s*페스티벌|영재|마라톤|\bRUN\b|러닝|레이스|비엔날레|미술관|사진전|거장전|기획\s*전시|청춘|버스킹|재즈|와인|칵테일/i;
function festKidOk(p) {
    const t = String(p.title || ''), place = String(p.eventplace || '') + ' ' + String(p.addr1 || '');
    const cat = String(p.lclsSystm3 || '');
    if (/온라인/.test(place) || /온라인\s*행사/.test(t)) return false;
    if (FEST_ADULT.test(t + ' ' + place) && !FEST_KID.test(t)) return false;
    if (/^EV030[12]/.test(cat) || /^EV02/.test(cat)) return FEST_KID.test(t + ' ' + String(p.overview || '').slice(0, 600));
    return true;
}
function festBabyOk(p) {
    if (!p || p.isEvent) return true;                 // 직접 고른 행사(places.json)는 그대로
    if (!festKidOk(p)) return false;
    // '술 축제' 는 미술 · 예술 · 기술 축제에 걸려서 안 쓴다
    if (/우리술|전통주|주류|막걸리|맥주|치맥|와인|소주|양조|위스키|칵테일|하이볼/.test(String(p.title || ''))) return false;
    const age = String(p.agelimit || '');
    if (!age || /누구나|전\s*연령|제한\s*없|연령\s*무관/.test(age)) return true;
    if (/(19|20)\s*세\s*이상|성인\s*(만|전용|관람)/.test(age)) return false;
    if (/(초등|중|고등)\s*학생\s*이상|초등\s*이상/.test(age)) return false;
    const mins = (age.match(/\d+\s*세(?:\s*\([^)]*\))?\s*이상/g) || []).map(s => parseInt(s, 10)).filter(n => !isNaN(n));
    return !(mins.length && Math.min.apply(null, mins) >= 4);
}
function festInfoHTML(fi) {
    if (!fi) return '';
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    /* 요금 · 시간 · 연령 · 행사장 칸은 글자는 그대로 두고 줄만 나눈다.
       API 글이 '- 성인 11,000원 - 국가유공자 5,500 - 아동 무료' · '50,000원※ 자세한 사항은' · '17:30[11월8일]- 10:00' 처럼 한 줄로 붙어 온다.
       ※ 와 [ 앞, 그리고 글자로 시작하는 '- 항목' 앞에서만 바꾼다. '10:00 - 18:00' 처럼 숫자가 이어지는 건 안 건드린다.
       소개 글(overview)은 손대지 않는다. */
    const tidy = (s) => String(s == null ? '' : s)
        .replace(/(\S)\s*※/g, '$1\n※')
        .replace(/(\S)\[/g, '$1\n[')
        .replace(/(\S)\s*-\s(?=[가-힣A-Za-z(\[])/g, '$1\n- ');
    const nl = (s) => esc(s).replace(/\n/g, '<br>');
    const nlRow = (s) => nl(tidy(s));
    const all = [fi.overview, fi.subevent, fi.placeinfo, fi.eventplace].filter(Boolean).join('\n');
    const chips = [];
    if (/유모차\s*(무료\s*)?대여/.test(all) && !/유모차[^\n.]{0,30}(불가|금지|제한|않|없|안\s*(해|함|돼|됨))/.test(all)) chips.push('유모차 대여');
    if (/수유실/.test(all) && !/수유실[^\n.]{0,20}(없|미운영|않|불가)/.test(all)) chips.push('수유실');
    const rows = [['요금', fi.usetimefestival], ['관람 연령', fi.agelimit], ['시간', fi.playtime], ['행사장', fi.eventplace]].filter(r => r[1]);
    const ov = String(fi.overview || '');
    if (!rows.length && !ov && !chips.length) return '';
    const clamp = (n) => `display:-webkit-box; -webkit-line-clamp:${n}; -webkit-box-orient:vertical; overflow:hidden;`;
    const long = ov.length > 110 || (ov.match(/\n/g) || []).length >= 3;
    return `<div style="background: rgba(127, 119, 221, 0.05); padding: 16px; border-radius: 14px; margin-bottom: 28px; border: 1px solid rgba(127, 119, 221, 0.1);">
                <div style="font-size: 12.5px; font-weight: 900; color: #7F77DD; margin-bottom: 10px;">행사 안내</div>
                ${chips.length ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">${chips.map(c => `<span style="font-size:11.5px; font-weight:800; color:#5B53B8; background:#FFFFFF; border:1px solid rgba(127,119,221,0.25); border-radius:8px; padding:4px 9px;">${c}</span>`).join('')}</div>` : ''}
                ${rows.length ? `<div style="display:grid; grid-template-columns:58px 1fr; gap:7px 10px; font-size:13px; line-height:1.45;">${rows.map(r => `<div style="color:var(--text-s); font-weight:700;">${r[0]}</div><div style="color:var(--text-m); font-weight:700; word-break:keep-all; ${clamp(6)}">${nlRow(r[1])}</div>`).join('')}</div>` : ''}
                ${ov ? `<div style="margin-top:${rows.length ? 12 : 0}px; font-size:13px; font-weight:500; color:var(--text-m); line-height:1.6; word-break:keep-all; ${long ? clamp(4) : ''}">${nl(ov)}</div>
                ${long ? `<button type="button" onclick="var o=this.previousElementSibling; o.style.display='block'; o.style.webkitLineClamp='unset'; this.remove();" style="margin-top:6px; padding:4px 0; background:none; border:none; color:#7F77DD; font-size:12.5px; font-weight:800; cursor:pointer; font-family:inherit;">더 보기</button>` : ''}` : ''}
                <div style="margin-top:10px; font-size:11px; font-weight:600; color:var(--text-sub);">출처: 한국관광공사 (공공누리 제3유형)</div>
            </div>`;
}

function openFestivalModal(title, dateText, addr, tel, review, query, image, isEvent = true) {
    const body = document.getElementById('modal-dynamic-body');
    if(!body) return;

    const dateLabel = isEvent ? '진행 기간' : '운영 정보';
    const locLabel = isEvent ? '방문 장소' : '위치 정보';
    /* ⚠️ '평일 13:00~19:00 · 주말·공휴일 12:00~19:00 · 화요일 휴무' 가 반 칸에서 '주말·' 뒤에 끊겨 '공휴일' 이 다음 줄로 갔다.
          장소 운영 정보가 세 토막 넘으면 토막마다 한 줄씩 (두 토막 '10:00~18:00 · 월요일 휴관' 은 한 줄에 들어가서 그대로) */
    const dateParts = String(dateText == null ? '' : dateText).split(' · ');
    const dateHTML = (!isEvent && dateParts.length >= 3) ? dateParts.map(s => `<div>${s}</div>`).join('') : dateText;

    const telBtn = tel && tel !== '정보없음' 
        ? `<button onclick="window.location.href='tel:${tel}'" style="flex: 1; padding: 14px 0; background: var(--bg-sub); color: var(--text-m); border-radius: 12px; font-weight: 800; font-size: 14.5px; border: 1px solid var(--border); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; transition: 0.2s;">전화 문의</button>` 
        : `<button disabled style="flex: 1; padding: 14px 0; background: var(--bg-main); color: #C4B5A9; border-radius: 12px; font-weight: 800; font-size: 14.5px; border: none;">번호 없음</button>`;
        
    let modalImgHtml = '';
    if (image && image.trim() !== '' && !image.startsWith('⚙️')) {
        modalImgHtml = `
        <div style="width: 100%; height: 140px; border-radius: 16px; overflow: hidden; margin-bottom: 20px; border: 1px solid var(--border); position: relative; background: var(--bg-main);">
             <img src="${image}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.style.display='none'">
        </div>`;
    }

    // 장소 자료에 검색어 칸이 없어도 멈추지 않게 (이름으로 대신 찾는다)
    const safeQuery = String(query || title || '').replace(/'/g, "\\'");

  // 나들이 종류 — 이름 · 소개 글에 든 말로 짐 목록을 고른다
    let suggestedTheme = 'basic';
    let themeName = '기본 외출';
    const keywordStr = `${title} ${query} ${review}`.toLowerCase();

    // 1. 1박 2일 (세면도구, 애착이불 필수)
    if (keywordStr.includes('호텔') || keywordStr.includes('리조트') || keywordStr.includes('펜션') || keywordStr.includes('숙박') || keywordStr.includes('글램핑') || keywordStr.includes('풀빌라')) {
        suggestedTheme = 'stay'; themeName = '1박 2일 여행';
    } 
    // 2. 🌊 물놀이 & 갯벌 (방수기저귀, 수건, 여벌옷 폭탄 필수) -> 갯벌, 바닥분수 추가!
    else if (keywordStr.includes('물놀이') || keywordStr.includes('수영') || keywordStr.includes('워터파크') || keywordStr.includes('계곡') || keywordStr.includes('해수욕') || keywordStr.includes('스파') || keywordStr.includes('갯벌') || keywordStr.includes('분수')) {
        suggestedTheme = 'water'; themeName = '물놀이/갯벌';
    } 
    // 3. 🏕️ 야외/행사/피크닉 (벌레기피제, 돗자리, 선크림 필수) -> 가든, 마켓, 축제, 농장 추가!
    else if (keywordStr.includes('캠핑') || keywordStr.includes('피크닉') || keywordStr.includes('공원') || keywordStr.includes('수목원') || keywordStr.includes('동물원') || keywordStr.includes('목장') || keywordStr.includes('야외') || keywordStr.includes('가든') || keywordStr.includes('마켓') || keywordStr.includes('축제') || keywordStr.includes('페스티벌') || keywordStr.includes('농장')) {
        suggestedTheme = 'picnic'; themeName = '야외 축제/피크닉';
    } 
    // 4. 🧸 실내 키즈카페 (미끄럼방지 양말 100% 필수인 곳만 핀포인트!)
    else if (keywordStr.includes('키즈카페') || keywordStr.includes('챔피언') || keywordStr.includes('바운스') || keywordStr.includes('뽀로로') || keywordStr.includes('키카') || keywordStr.includes('실내놀이터')) {
        suggestedTheme = 'indoor'; themeName = '실내 키즈카페';
    }
    // 5. 🎒 나머지는 전부 기본 외출 (박물관, 아쿠아리움, 쇼핑몰, 식당, 카페 등)
    else {
        suggestedTheme = 'basic'; themeName = '기본 외출';
    }

    /* ⚠️ '🎒 야외 축제/피크닉 맞춤 짐싸기 시작' 이라고 적혀 있었다. 무엇을 하는 단추인지만 적는다 */
    const packLabel = { stay: '1박 2일 짐 챙기기', water: '물놀이 짐 챙기기', picnic: '야외 나들이 짐 챙기기',
                        indoor: '키즈카페 짐 챙기기', basic: '외출 짐 챙기기' }[suggestedTheme] || '외출 짐 챙기기';
    const smartChecklistBtn = `
        <button onclick="closeFestivalModalForce(); window.openChecklistModal('${suggestedTheme}');" style="width: 100%; padding: 15px 0; background: #F2F0FC; color: #7F77DD; border-radius: 12px; font-weight: 900; font-size: 14.5px; border: 1px solid #D5D1F4; cursor: pointer;">${packLabel}</button>
    `;

    body.innerHTML = `
        <div>
            <!-- ⚠️ 제목 앞 🚩 · 📍 상자를 뺐다. 긴 행사 이름이 '…' 로 잘려서 두 줄까지 보이게 했다 -->
            <div style="font-size: 19px; font-weight: 900; color: var(--text-m); letter-spacing: -0.5px; line-height: 1.35; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin: 2px 0 16px;">${title}</div>

            ${modalImgHtml}

            <div style="display: flex; gap: 16px; margin-bottom: 24px; padding: 0 4px;">
                <div style="flex: 1; min-width: 0;">
                    <div style="font-size: 12px; font-weight: 700; color: var(--text-s); margin-bottom: 6px;">${dateLabel}</div>
                    <div style="font-size: 14px; font-weight: 800; color: var(--text-m); line-height: 1.3; word-break: keep-all;">${dateHTML}</div>
                </div>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-size: 12px; font-weight: 700; color: var(--text-s); margin-bottom: 6px;">${locLabel}</div>
                    <div style="font-size: 14px; font-weight: 800; color: var(--text-m); line-height: 1.3; word-break: keep-all;">${addr}</div>
                </div>
            </div>

            <!-- ⚠️ 행사 112곳은 소개 글이 전부 비어 있어서, 모든 행사에 똑같이
                 "주말에 아이와 방문하기 좋은 안전한 인프라를 갖추고 있습니다." 가 따옴표까지 달고 떴다.
                 확인한 적 없는 말을 후기처럼 보여 주면 안 된다. 적힌 게 있을 때만 칸을 그린다. -->
            ${isEvent ? festInfoHTML(festInfoOf(title)) : ''}
            ${review ? `<div style="background: rgba(127, 119, 221, 0.05); padding: 16px; border-radius: 14px; margin-bottom: 28px; border: 1px solid rgba(127, 119, 221, 0.1);">
                <div style="font-size: 12.5px; font-weight: 900; color: #7F77DD; margin-bottom: 6px;">${isEvent ? '가기 전에 알아두면' : '이곳은요'}</div>
                <div style="font-size: 13.5px; font-weight: 600; color: var(--text-m); line-height: 1.5; word-break: keep-all;">${review}</div>
            </div>` : ''}

            <div data-fest-maps style="display: flex; gap: 8px; margin-bottom: 10px;">
                <button onclick="window.openMap('naver', '${safeQuery}')" style="flex: 1; padding: 12px 0; background: var(--bg-card); color: var(--text-m); border: 1px solid var(--border); border-radius: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; font-weight: 800; font-size: 13px;">
                    <span style="color: #03C75A; font-size: 16px; font-weight: 900;">N</span> 네이버
                </button>
                <button onclick="window.openMap('tmap', '${safeQuery}')" style="flex: 1; padding: 12px 0; background: var(--bg-card); color: var(--text-m); border: 1px solid var(--border); border-radius: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; font-weight: 800; font-size: 13px;">
                    <span style="color: #111111; font-size: 16px; font-weight: 900;">T</span> 티맵
                </button>
                <button onclick="window.openMap('kakao', '${safeQuery}')" style="flex: 1; padding: 12px 0; background: var(--bg-card); color: var(--text-m); border: 1px solid var(--border); border-radius: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; font-weight: 800; font-size: 13px;">
                    <span style="color: #FEE500; font-size: 16px; font-weight: 900;">K</span> 카카오
                </button>
            </div>
            
            <!-- 짐 챙기기 — 나들이 종류에 맞춘 목록으로 -->
            ${smartChecklistBtn}

            <!-- 아래 단추 — 창 아래에 붙어 있다.
                 ⚠️ 창 높이를 막아 두지 않아서(max-height: none) 소개 글 '더 보기' 를 누르면 창이 화면보다 길어졌다.
                    닫기 단추가 화면 밖으로 밀렸고 창이 스크롤도 안 돼서, 닫을 방법이 없었다.
                    이제 창은 화면의 88% 까지만 크고 안에서 스크롤된다. 전화 · 닫기 단추는 늘 보인다. -->
            <div data-fest-foot style="position: sticky; bottom: 0; z-index: 2; display: flex; gap: 8px; margin: 16px -22px 0; padding: 12px 22px calc(14px + env(safe-area-inset-bottom, 0px)); background-color: var(--bg-card); border-top: 1px solid var(--border);">
                ${telBtn}
                <button onclick="closeFestivalModalForce()" style="flex: 1.5; padding: 14px 0; background: var(--btn-main, #4A413C); color: #FFFFFF; border-radius: 12px; font-weight: 800; font-size: 14.5px; border: none; cursor: pointer;">닫기</button>
            </div>
        </div>
    `;

    const modalWrap = document.getElementById('premium-modal');
    if (modalWrap) {
        /* 창은 아래에서 올라오는 시트 — 화면의 88% 까지, 안에서 스크롤.
           ⚠️ 예전엔 가운데 카드에 max-height: none 을 걸어서, 내용이 길면 위아래가 화면 밖으로 나갔다.
           ⚠️ 이 틀(premium-modal)은 새벽 근무 · 수유실 지도 · 소아과 리포트 창도 같이 쓴다.
              처음 모양을 적어 두었다가 닫을 때 돌려놓는다 (closeFestivalModalForce). */
        const box = modalWrap.querySelector('.modal-content') || modalWrap.querySelector('.box-main');
        if (modalWrap.dataset.base === undefined) {
            modalWrap.dataset.base = modalWrap.getAttribute('style') || '';
            if (box) box.dataset.base = box.getAttribute('style') || '';
        }
        if (modalWrap.dataset.fest !== '1') modalWrap.dataset.bodyOverflow = document.body.style.overflow || '';
        modalWrap.dataset.fest = '1';
        document.body.style.overflow = 'hidden';
        modalWrap.style.cssText = `
            display: flex !important; justify-content: center !important; align-items: flex-end !important;
            position: fixed !important; top: 0 !important; right: 0 !important; bottom: 0 !important; left: 0 !important;
            width: auto !important; height: auto !important;
            background: rgba(0, 0, 0, 0.55) !important; z-index: 999999 !important;
            padding: 0 !important; box-sizing: border-box !important; overflow: hidden !important;
        `;
        if (box) {
            // transform: none — .box-main:active 의 '눌리는 효과' 가 스크롤하려고 손댈 때마다 창을 줄였다
            box.style.cssText = `
                width: 100% !important; max-width: 480px !important; max-height: 88% !important;
                overflow-y: auto !important; overflow-x: hidden !important; overscroll-behavior: contain;
                border-radius: 24px 24px 0 0 !important; margin: 0 !important; transform: none !important;
                background-color: var(--bg-card, #FFFFFF) !important; box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.18) !important;
                padding: 22px 22px 0 !important; box-sizing: border-box !important; border: none !important;
            `;
            box.scrollTop = 0;
        }
    }
}

// 행사 · 장소 창 닫기 — 새벽 근무 · 수유실 지도 창도 이걸로 닫는다
function closeFestivalModalForce() {
    const m = document.getElementById('premium-modal');
    if (!m) return;
    if (m.dataset.fest === '1') {
        // 행사 창 모양을 걷어 내고 처음 모양으로 (같은 틀을 쓰는 다른 창이 이 모양을 물려받지 않게)
        const box = m.querySelector('.modal-content') || m.querySelector('.box-main');
        m.setAttribute('style', m.dataset.base || '');
        if (box) box.setAttribute('style', box.dataset.base || '');
        document.body.style.overflow = m.dataset.bodyOverflow || '';
        m.dataset.fest = '';
    } else {
        document.body.style.overflow = '';
    }
    m.style.display = 'none';
}
function closeFestivalModal(e) { if(e.target.className === 'modal-overlay') closeFestivalModalForce(); }

// ==========================================
// 🚨 3. 119 SOS 센터 모달
// ==========================================
window.openSOSModal = function() {
    const modal = document.getElementById('sos-modal'); if(!modal) return;
    const medStep = document.getElementById('sos-step-medical'); if(medStep) medStep.style.setProperty('display', 'none', 'important');
    const cryStep = document.getElementById('sos-step-cry'); if(cryStep) cryStep.style.setProperty('display', 'none', 'important');
    const backBtn = document.getElementById('btn-sos-back'); if(backBtn) backBtn.style.setProperty('display', 'none', 'important');
    const choiceStep = document.getElementById('sos-step-choice'); if(choiceStep) choiceStep.style.setProperty('display', 'block', 'important');
    
    const medBtn = document.querySelector('.sos-btn-medical');
    const cryBtn = document.querySelector('.sos-btn-cry');
    if(medBtn) medBtn.style.setProperty('display', 'flex', 'important');
    if(cryBtn) cryBtn.style.setProperty('display', 'flex', 'important');
    const closeBtn = document.getElementById('btn-sos-close'); if(closeBtn) closeBtn.style.setProperty('display', 'flex', 'important');
    modal.style.display = 'flex';
};
window.showSosMedical = function() { 
    const choiceStep = document.getElementById('sos-step-choice'); if(choiceStep) choiceStep.style.setProperty('display', 'none', 'important');
    const medBtn = document.querySelector('.sos-btn-medical');
    const cryBtn = document.querySelector('.sos-btn-cry');
    if(medBtn) medBtn.style.setProperty('display', 'none', 'important');
    if(cryBtn) cryBtn.style.setProperty('display', 'none', 'important');
     const medStep = document.getElementById('sos-step-medical'); if(medStep) medStep.style.setProperty('display', 'block', 'important');
    const backBtn = document.getElementById('btn-sos-back'); if(backBtn) backBtn.style.setProperty('display', 'flex', 'important');
    // 하위 단계에서는 닫기를 숨긴다. 급할 때 버튼 두 개를 고르게 하면 안 된다.
    const closeBtn = document.getElementById('btn-sos-close'); if(closeBtn) closeBtn.style.setProperty('display', 'none', 'important');
};
window.showSosChecklist = function() { 
    const choiceStep = document.getElementById('sos-step-choice'); if(choiceStep) choiceStep.style.setProperty('display', 'none', 'important');
    const medBtn = document.querySelector('.sos-btn-medical');
    const cryBtn = document.querySelector('.sos-btn-cry');
    if(medBtn) medBtn.style.setProperty('display', 'none', 'important');
    if(cryBtn) cryBtn.style.setProperty('display', 'none', 'important');
       const cryStep = document.getElementById('sos-step-cry'); if(cryStep) cryStep.style.setProperty('display', 'block', 'important');
    const backBtn = document.getElementById('btn-sos-back'); if(backBtn) backBtn.style.setProperty('display', 'flex', 'important');
    const closeBtn = document.getElementById('btn-sos-close'); if(closeBtn) closeBtn.style.setProperty('display', 'none', 'important');
};
window.closeSOSForce = function() { const modal = document.getElementById('sos-modal'); if(modal) modal.style.display = 'none'; };
window.closeSOS = function(e) { if(e.target.id === 'sos-modal') closeSOSForce(); };

// ==========================================
// 💰 [가계부 업그레이드] 투트랙 실시간 저금통 엔진 병합
// ==========================================
async function saveLedgerToFirebase(data) {
    /* 기록 단위로 합쳐서 올린다 — 둘이 적어도 한쪽이 사라지지 않게 (ledgersync.js) */
    if (window.Ledger) return window.Ledger.save(data);
    if (typeof db !== 'undefined' && typeof setDoc === 'function') {
        const syncCode = window.getSyncCode(); if (!syncCode) return;
        // 다둥이 — 가계부 저장 경로 분리
        try { await setDoc(doc(db, "ledger_" + syncCode + window.currentBabySuffix, "status"), data); } catch (e) { console.error(e); }
    }
    localStorage.setItem('tosil_ledger_data', JSON.stringify(data));
    updateLedgerUI();
}

const formatter = new Intl.NumberFormat('ko-KR'); 


// ==========================================
// 💡 숫자 길이에 맞춰 입력칸 넓이를 자동으로 계산해주는 무적 엔진 (잘림 영구 방지!)
// ==========================================
window.resizeInput = function(el) {
    // 1. 입력된 숫자의 길이를 잽니다. 아무것도 없으면 '1'로 계산
    const currentLength = el.value.length || 1;
    
    // 2. 글자 1개당 28px(글자 크기) + 최소 너비 40px을 보장해서 넓이를 쫙쫙 늘립니다!
    const newWidth = Math.max(40, currentLength * 28);
    
    // 3. 모바일 기기의 강제 CSS를 무시하고 무조건 늘어나도록 !important 장착
    el.style.setProperty('width', newWidth + 'px', 'important');
};
// ==========================================
// 🍩 토스 스타일 도넛 차트 (차트 바깥쪽 라벨 렌더링)
// ==========================================
function drawDonutChart(sums) {
    const canvas = document.getElementById('donutChart');
    if(!canvas || typeof Chart === 'undefined') return;
    const ctx = canvas.getContext('2d');
    
    if(currentDonutChart) { currentDonutChart.destroy(); }
    
    const cats = window.MONEY_CATS.filter(c => (sums[c.k] || 0) > 0);
    const total = cats.reduce((a, c) => a + sums[c.k], 0);

    const floatingLabelPlugin = {
        id: 'floatingLabels',
        afterDraw(chart) {
            const { ctx } = chart;
            const meta = chart.getDatasetMeta(0);
            
            ctx.save();
            ctx.textBaseline = 'middle';
            
            meta.data.forEach((arc, i) => {
                const val = chart.data.datasets[0].data[i];
                if (val === 0 || val / total < 0.07) return;     // 작은 조각은 아래 '어디에 썼나' 에 적는다
                
                const pct = Math.round((val / total) * 100) + '%';
                const labelName = chart.data.labels[i];
                const color = chart.data.datasets[0].backgroundColor[i];
                
                const angle = (arc.startAngle + arc.endAngle) / 2;
                const radius = arc.outerRadius + 20; 
                const x = arc.x + Math.cos(angle) * radius;
                const y = arc.y + Math.sin(angle) * radius;
                
                ctx.textAlign = x < arc.x ? 'right' : 'left';
                
                ctx.font = 'bold 13px sans-serif';
                ctx.fillStyle = color;
                ctx.fillText(`${labelName} ${pct}`, x, y - 8);
                
                ctx.font = 'bold 12px sans-serif';
                ctx.fillStyle = '#A3958A';
                ctx.fillText(`${formatter.format(val)}원`, x, y + 10);
            });
            ctx.restore();
        }
    };

    currentDonutChart = new Chart(ctx, { 
        type: 'doughnut', 
        data: { 
            labels: cats.map(c => c.n), 
            datasets: [{ 
                data: cats.map(c => sums[c.k]), 
                backgroundColor: cats.map(c => c.color), 
                borderWidth: 0, 
            }] 
        }, 
        plugins: [floatingLabelPlugin], 
        options: { 
            responsive: true, 
            maintainAspectRatio: false, 
            layout: { padding: 50 }, 
            cutout: '60%', 
            plugins: { 
                legend: { display: false }, 
                tooltip: { enabled: false } 
            }, 
            animation: { animateScale: true, animateRotate: true } 
        } 
    });
}

// ==========================================
// 💰 가계부 분석 (통합형 엔진 & 부드러운 카피라이팅 패치)
// ==========================================
/* ⚠️ 카테고리 합계(ledger.categories)는 한 번도 달을 나눈 적이 없는 '누적' 이다.
      그래서 9월에 들어와도 8월에 쓴 돈이 '이번 달 소비 패턴' 으로 떴다 (문의 들어온 것).
      기록 한 줄씩(history)을 달로 나눠서, 고른 달만 센다. */

// 이 기록이 몇 월 것인가 (예전 기록엔 연도가 없다 — "8/20 12:24")
window.moneyYM = function (h) {
    if (h && h.ym) return h.ym;
    const t = String((h && h.time) || "");
    const m = t.match(/^(\d{1,2})\//);
    if (!m) return "";
    const now = new Date();
    let y = now.getFullYear();
    if (Number(m[1]) > now.getMonth() + 1) y -= 1;        // 아직 안 온 달이면 작년 것
    return y + "-" + String(Number(m[1])).padStart(2, "0");
};

window.moneyThisYM = function () {
    const n = new Date();
    return n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0");
};

// 기록이 있는 달 + 이번 달
window.moneyMonths = function () {
    const led = JSON.parse(localStorage.getItem('tosil_ledger_data') || '{}');
    const set = {};
    (led.history || []).forEach(h => { const k = window.moneyYM(h); if (k) set[k] = 1; });
    set[window.moneyThisYM()] = 1;
    return Object.keys(set).sort();
};

window.moneyPickedYM = function () {
    const list = window.moneyMonths();
    return (window.moneySelectedYM && list.indexOf(window.moneySelectedYM) > -1)
        ? window.moneySelectedYM : window.moneyThisYM();
};

window.moneyMonthLabel = function (ym) {
    const p = String(ym).split("-");
    return (Number(p[0]) === new Date().getFullYear() ? "" : p[0] + "년 ") + Number(p[1]) + "월";
};

window.shiftMoneyMonth = function (delta) {
    const list = window.moneyMonths();
    const i = list.indexOf(window.moneyPickedYM());
    window.moneySelectedYM = list[Math.min(list.length - 1, Math.max(0, i + delta))];
    window.analyzeMoney();
    window.updateLedgerUI();
};

// 그 달의 항목별 합계
/* 아기 돈 항목 — 버튼 · 목록 딱지 · 그래프 · '어디에 썼나' 가 이 표 하나를 본다.
   ⚠️ 예전엔 위생 · 식비 · 기타 셋이라 옷 · 장난감 · 책 · 유모차 · 병원비가 다 '기타' 였다.
      옛 기록은 이름으로 읽는다 ('🧻 위생' → 기저귀 · 위생, '🍼 식비' → 분유 · 이유식, '🧸 기타' → 기타)
   d 는 그림 (index.html 의 bn-…). ⚠️ 예전엔 e 로 🧷 🍼 👕 🧸 🛒 🏥 📦 이모지를 이름 앞에 붙였다 */
window.MONEY_CATS = [
    { k: 'diaper',  d: 'diaper', n: '기저귀·위생', color: '#7F77DD', words: ['기저귀', '위생'] },
    { k: 'food',    d: 'bottle', n: '분유·이유식', color: '#B98A2E', words: ['분유', '이유식', '식비'] },
    { k: 'clothes', d: 'onesie', n: '옷',          color: '#D9785B', words: ['옷'] },
    { k: 'toy',     d: 'bear',   n: '장난감·책',   color: '#E8954A', words: ['장난감', '책'] },
    { k: 'gear',    d: 'bag',    n: '용품',        color: '#5E9C88', words: ['용품'] },
    { k: 'med',     d: 'medkit', n: '병원',        color: '#C0718F', words: ['병원'] },
    { k: 'etc',     d: 'parcel', n: '기타',        color: '#9C9088', words: [] }
];
window.moneyCat = function (k) { return window.MONEY_CATS.find(c => c.k === k) || window.MONEY_CATS[window.MONEY_CATS.length - 1]; };
window.moneyCatOf = function (h) {
    if (h && h.cat && window.MONEY_CATS.some(c => c.k === h.cat)) return h.cat;
    const name = String((h && h.catName) || '');
    const hit = window.MONEY_CATS.find(c => c.words.some(w => name.indexOf(w) > -1));
    return hit ? hit.k : 'etc';
};
window.moneyMonthSums = function (ym) {
    const led = JSON.parse(localStorage.getItem('tosil_ledger_data') || '{}');
    const s = { saved: 0, n: 0, total: 0 };
    window.MONEY_CATS.forEach(c => { s[c.k] = 0; });
    (led.history || []).forEach(h => {
        if (window.moneyYM(h) !== ym) return;
        const a = Number(h.amount) || 0;
        if (h.type === 'saving') { s.saved += a; return; }
        s[window.moneyCatOf(h)] += a; s.total += a;
        s.n++;
    });
    return s;
};

// 달 고르는 줄  ‹ 9월 ›
window.paintMoneyMonthBar = function (ym) {
    const t = document.getElementById('money-month-title');
    if (t) t.innerText = window.moneyMonthLabel(ym);
    const bar = document.getElementById('money-month-bar');
    if (!bar) return;
    const list = window.moneyMonths(), i = list.indexOf(ym);
    const arrow = (dir, on) =>
        `<span onclick="window.shiftMoneyMonth(${dir})" style="padding:7px 13px; border-radius:10px; ` +
        `cursor:${on ? 'pointer' : 'default'}; background:var(--bg-sub); font-size:15px; font-weight:900; ` +
        `color:${on ? 'var(--text-m)' : 'var(--border)'};">${dir < 0 ? '\u2039' : '\u203A'}</span>`;
    bar.innerHTML = arrow(-1, i > 0) +
        `<span style="font-size:14px; font-weight:900; color:var(--text-m);">${window.moneyMonthLabel(ym)}</span>` +
        arrow(1, i < list.length - 1);
};

/* ⚠️ 예산이 이 폰(tosil_budget)에만 있어서, 엄마 폰과 아빠 폰의 '남은 예산' 이 서로 달랐다.
      가계부 문서(budget · budgetAt)에 같이 둔다 — 나중에 고친 쪽이 두 폰 모두에 (ledgersync.js) */
window.moneyBudget = function () {
    let L = {}; try { L = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {}; } catch (e) {}
    if (Number(L.budget) > 0) return Number(L.budget);
    const mine = parseInt(localStorage.getItem('tosil_budget')) || 0;
    if (mine > 0 && !window.__budgetMoved) {
        /* 이 폰에만 있던 예산을 한 번 올린다. 시각은 1 — 다른 폰에서 새로 고친 예산이 이긴다 */
        window.__budgetMoved = true;
        window.saveMoneyBudget(mine, 1);
    }
    return mine > 0 ? mine : 500000;
};
window.saveMoneyBudget = function (v, at) {
    v = parseInt(v) || 0;
    if (v <= 0) return;
    try { localStorage.setItem('tosil_budget', v); } catch (e) {}
    let L = {}; try { L = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {}; } catch (e) {}
    if (Number(L.budget) === v) return;
    L.budget = v; L.budgetAt = at || Date.now();
    if (typeof saveLedgerToFirebase === 'function') saveLedgerToFirebase(L);
    else localStorage.setItem('tosil_ledger_data', JSON.stringify(L));
};
let moneyBudgetT = null;
window.queueMoneyBudget = function (v) {
    clearTimeout(moneyBudgetT);
    moneyBudgetT = setTimeout(() => window.saveMoneyBudget(v), 900);
};

window.analyzeMoney = function() {
    const ym = window.moneyPickedYM();
    window.paintMoneyMonthBar(ym);

    const sums = window.moneyMonthSums(ym);
    const detailsTotal = sums.total;

    /* 고치는 중(칸에 커서가 있을 때)만 칸의 숫자를 쓴다. 아니면 같이 쓰는 예산 */
    const budgetInput = document.getElementById('v-budget');
    let userBudget = window.moneyBudget();
    /* ⚠️ 예산을 정한 적이 없는데 칸에 흐리게 보이는 예시(500,000)를 정한 예산처럼 셌다 —
          '남은 예산 450,000원' · '예산의 92%를 썼어요' · '예산보다 더 썼어요' (빌드 330). 정한 예산이 있을 때만 % 와 남은 돈 */
    let hasBudget = false;
    try {
        const L0 = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {};
        hasBudget = Number(L0.budget) > 0 || (parseInt(localStorage.getItem('tosil_budget')) || 0) > 0;
    } catch (e) {}
    if (budgetInput && budgetInput.value && document.activeElement === budgetInput) {
        userBudget = parseInt(budgetInput.value.replace(/,/g, '')) || 500000;
        hasBudget = parseInt(budgetInput.value.replace(/,/g, '')) > 0;
        window.queueMoneyBudget(userBudget);
    }
    
    const budgetDisplayEl = document.getElementById('budget-display');
    if(budgetDisplayEl) budgetDisplayEl.innerText = Math.floor(userBudget / 10000);

    const resBox = document.getElementById('money-result'); 
    const emptyState = document.getElementById('money-empty-state');

    /* ⚠️ 처음 쓰는 사람(기록 0개)에게도 '전부 비우기' 가 떠 있었다. 비울 게 생기면 보인다 (다른 달 기록이 있으면 보인다) */
    const clearAll = document.getElementById('money-clear-all');
    if (clearAll) {
        let anyRec = true;
        try { const L = JSON.parse(localStorage.getItem('tosil_ledger_data') || '{}'); anyRec = Array.isArray(L.history) && L.history.length > 0; } catch (e) {}
        clearAll.style.visibility = anyRec ? 'visible' : 'hidden';
    }

    if(detailsTotal === 0) {
        if(resBox) resBox.style.display = 'none';
        if(emptyState) {
            emptyState.style.display = 'block';
            emptyState.innerHTML = (ym === window.moneyThisYM())
                ? '아직 이번 달 기록이 없어요.<br>위에 금액을 적고 항목을 눌러주세요.'
                : window.moneyMonthLabel(ym) + '엔 기록이 없어요.<br>위 화살표로 다른 달을 볼 수 있어요.';
        }
        return; 
    }

    const budgetPercent = Math.round((detailsTotal / userBudget) * 100);
    
    // 1. 예산 대비 소진율 그라데이션 바 업데이트! 🌟
    const progressBox = document.getElementById('v-budget-progress');
    const statusText = document.getElementById('budget-status-text');

    if (progressBox && statusText && !hasBudget) {
        statusText.innerText = '위에 예산을 적으면 몇 %를 썼는지 같이 보여 드려요';
        progressBox.style.background = '#F2F0FC';
        statusText.style.color = '#8A80D8';
    } else if (progressBox && statusText) {
        let visualPercent = Math.min(budgetPercent, 100); // 100%가 넘어도 배경색이 삐져나가지 않게 제한

        if (budgetPercent >= 90) {
            // 90% 이상: 경고 메시지와 빨간색 그라데이션 🚨
            statusText.innerText = budgetPercent >= 100 
                ? `예산을 넘었어요 · ${budgetPercent}%` 
                : `예산이 얼마 안 남았어요 · ${budgetPercent}%`;
            
            progressBox.style.background = `linear-gradient(90deg, #FCA5A5 ${visualPercent}%, #FEF2F2 ${visualPercent}%)`;
            statusText.style.color = '#EF4444';
        } else {
            // 90% 미만: 시원한 파란색 게이지 🌊
            statusText.innerText = `${window.moneyMonthLabel(ym)} 예산의 ${budgetPercent}%를 썼어요`;
            progressBox.style.background = `linear-gradient(90deg, #D5D1F4 ${visualPercent}%, #F2F0FC ${visualPercent}%)`;
            statusText.style.color = '#6A61CE';
        }
    }

    /* 2. 숫자로 말한다.
       ⚠️ '🏆 기저귀/위생용품 지출 비중이 가장 높아요 · 쌀 때 몰아 사 두세요' · '💡 예산 진단 결과 · 여유' 는
          누구에게나 같은 말이라 볼 게 없었다. 남은 예산과 하루에 쓸 수 있는 돈, 어디에 얼마 썼는지를 적는다. */
    const won = (n) => Math.round(n).toLocaleString() + '원';
    const parts = window.MONEY_CATS.map(c => [c.n, sums[c.k]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
    const left = hasBudget ? userBudget - detailsTotal : 0;
    let head, sub;
    if (!hasBudget) {
        /* 예산이 없으면 쓴 돈과 하루 평균만 — 지난달은 그 달 날수로, 이번 달은 오늘까지 지난 날수로 나눈다 */
        const p = String(ym).split('-').map(Number), now = new Date();
        const thisMonth = ym === window.moneyThisYM();
        const days = thisMonth ? now.getDate() : new Date(p[0], p[1], 0).getDate();
        const perDay = Math.floor(detailsTotal / Math.max(1, days) / 100) * 100;
        head = (thisMonth ? '이번 달 지금까지 ' : window.moneyMonthLabel(ym) + '에 ') + won(detailsTotal) + ' 썼어요';
        sub = '하루 평균 ' + won(perDay) + '꼴' + (thisMonth ? '이에요. 위에 예산을 적으면 남은 돈과 하루에 쓸 수 있는 돈도 같이 보여 드려요.' : '이었어요.');
    } else if (ym === window.moneyThisYM()) {
        const now = new Date(), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), daysLeft = last - now.getDate() + 1;
        if (left >= 0) { head = '남은 예산 ' + won(left); sub = '이번 달이 ' + daysLeft + '일 남았어요. 하루 ' + won(Math.floor(left / daysLeft / 100) * 100) + '쯤 쓸 수 있어요.'; }
        else { head = '예산보다 ' + won(-left) + ' 더 썼어요'; sub = '이번 달이 ' + daysLeft + '일 남았어요.'; }
    } else {
        head = left >= 0 ? '예산에서 ' + won(left) + ' 남겼어요' : '예산보다 ' + won(-left) + ' 더 썼어요';
        sub = window.moneyMonthLabel(ym) + ' 한 달 동안 ' + won(detailsTotal) + ' 썼어요.';
    }
    const partLine = parts.map(x => x[0] + ' ' + won(x[1]) + ' (' + Math.round(x[1] / detailsTotal * 100) + '%)').join(' · ');
    const saveLine = sums.saved > 0 ? '<div style="font-size: 13px; font-weight: 600; color: var(--text-s); line-height: 1.5; margin-top: 4px;">저축 ' + won(sums.saved) + '</div>' : '';

    const moneyInsightEl = document.getElementById('money-insight-detail');
    if(moneyInsightEl) {
        moneyInsightEl.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 14px;">
                <div>
                    <div style="font-size: 15px; font-weight: 900; color: ${left >= 0 ? 'var(--text-m)' : 'var(--danger)'}; margin-bottom: 4px;">${head}</div>
                    <div style="font-size: 13px; font-weight: 600; color: var(--text-s); line-height: 1.5; word-break: keep-all;">${sub}</div>
                </div>
                <div style="height: 1px; background: var(--border); width: 100%;"></div>
                <div>
                    <div style="font-size: 13px; font-weight: 800; color: var(--text-m); margin-bottom: 4px;">어디에 썼나</div>
                    <div style="font-size: 13px; font-weight: 600; color: var(--text-s); line-height: 1.5; word-break: keep-all;">${partLine}</div>${saveLine}
                </div>
            </div>
        `;
    }

    if(resBox) resBox.style.display = 'block';
    if(emptyState) emptyState.style.display = 'none';

    if (typeof drawDonutChart === 'function') {
        setTimeout(() => drawDonutChart(sums), 100);
    }
}

window.toggleHistory = function() {
    const area = document.getElementById('history-list-area');
    if(!area) return;
    
    if(area.style.display === 'block') { 
        area.style.display = 'none'; 
    } else {
        const history = JSON.parse(localStorage.getItem('TosilBabyApp')) || {};
        const items = document.getElementById('history-items'); 
        if(!items) return; 
        
        items.innerHTML = "";
        const date = new Date();
        const currentMonthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        const sortedKeys = Object.keys(history).filter(k => k !== currentMonthKey).sort().reverse();
        
        if(sortedKeys.length === 0) { 
            items.innerHTML = `
                <div style="text-align:center; padding:30px 10px;">
                    <div style="font-size:32px; margin-bottom:10px;">💨</div>
                    <div style="font-size:14.5px; font-weight:800; color:var(--text-m); margin-bottom:6px;">지난달 기록이 없어요</div>
                    <div style="font-size:12.5px; color:var(--text-s);">아직 지난달에 기록하신 가계부 내역이 없어요.</div>
                </div>`; 
        } else { 
            let html = '<div style="margin-top: 12px;">';
            sortedKeys.forEach(k => { 
                const [year, month] = k.split('-');
                html += `
                <div class="history-item" style="display:flex; justify-content:space-between; align-items:center; padding:16px; background:#FAF7F2; border-radius:12px; margin-bottom:8px; border:1px solid #EDE6DE;">
                    <span style="font-weight:900; color:#7A6F68; font-size:14px;">📅 ${year}년 ${month}월</span>
                    <span style="font-weight:900; color:#7F77DD; font-size:16px;">${history[k].toLocaleString()}원</span>
                </div>`; 
            }); 
            html += '</div>';
            items.innerHTML = html;
        }
        area.style.display = 'block';
    }
};

// 🌟 금액 입력 시 버튼 스르륵 나타나는 애니메이션 엔진
window.toggleCategoryButtons = function(el) {
    const val = Number(el.value.replace(/[^0-9]/g, ''));
    const area = document.getElementById('expense-category-area');
    if(val > 0) {
        area.style.opacity = '1';
        area.style.transform = 'translateY(0)';
        area.style.pointerEvents = 'auto';
        el.style.borderBottomColor = '#7F77DD';
    } else {
        area.style.opacity = '0.3';
        area.style.transform = 'translateY(10px)';
        area.style.pointerEvents = 'none';
        el.style.borderBottomColor = '#EDE6DE';
    }
};

// 🌟 가계부 원터치 빠른 입력 (통합형 적용 완료!)
window.addDailyExpense = async function(type, opt) {
    const input = document.getElementById('v-input-amount');
    const amount = (opt && opt.amount) ? Number(opt.amount) : (parseInt(input.value.replace(/,/g, '')) || 0);
    
    if(amount <= 0) {
        if(typeof showToast === 'function') return showToast("금액을 적어 주세요");
        else return alert("금액을 적어 주세요");
    }

    let ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || { total: 0, savedTotal: 0, goal: "", goalAmount: 100000, history: [], categories: { diaper: 0, food: 0, etc: 0 } };
    
    if(!ledger.categories) ledger.categories = { diaper: 0, food: 0, etc: 0 };
    if(!ledger.history) ledger.history = [];

    const now = new Date();
    const timeStr = `${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const ymNow = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');   // 달로 나누려면 연도가 있어야 한다
    let typeName = "";
    /* ⚠️ 기록이 '위생 38,000원' 뿐이라 나중에 보면 뭘 샀는지 알 수 없었다. 한마디를 같이 남긴다 (안 적어도 된다).
          id 는 한 줄만 골라 지우려고 붙인다 (잘못 적으면 전부 지우는 것밖에 없었다). */
    const memoEl = document.getElementById('v-input-memo');
    const memo = opt ? String(opt.memo || '').slice(0, 20) : (memoEl ? String(memoEl.value || '').replace(/\s+/g, ' ').trim().slice(0, 20) : '');
    const rid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const rts = Date.now(), rby = (localStorage.getItem('user_role') === 'dad') ? 'dad' : (localStorage.getItem('user_role') === 'mom' ? 'mom' : '');

    if(type === 'saving') {
        ledger.savedTotal += amount;
        ledger.history.unshift({ id: rid, ts: rts, by: rby, time: timeStr, ym: ymNow, amount: amount, type: 'saving', catName: '저축', memo: memo });
        if(typeof showToast === 'function') showToast(`${amount.toLocaleString()}원 저금했어요`);
    } else {
        ledger.total += amount;
        const C = window.moneyCat(type);
        typeName = C.n;
        ledger.history.unshift({ id: rid, ts: rts, by: rby, time: timeStr, ym: ymNow, amount: amount, type: 'expense', cat: C.k, catName: typeName, memo: memo });
        if(typeof showToast === 'function') showToast(`${memo || C.n} ${amount.toLocaleString()}원 적었어요`);
    }
    
    // 달별로 보려면 한 달치가 다 남아 있어야 한다 (30개면 두 달도 안 된다)
    /* ⚠️ 200 이었다 — 하루 서너 개면 두 달 만에 옛 기록이 지워졌고, 혼자 쓰는 폰은 그대로 사라졌다 (ledgersync.js 는 4000) */
    if(ledger.history.length > 4000) ledger.history.pop(); 
    
    if (typeof saveLedgerToFirebase === 'function') await saveLedgerToFirebase(ledger);
    
    /* ⚠️ 여기서 '지난달 내역' 용으로 처음부터의 합계를 그달 칸에 적었다 (그달 쓴 돈이 아니었다 · 이 폰에만 남았다).
          지난달은 위 '‹ 11월 ›' 로 넘겨 본다 */
    localStorage.setItem('tosil_money_total', ledger.total); 

    // UI 리셋 및 업데이트 (버튼 다시 숨기기) — '자주 적는 것' 에서 누른 거면 쓰던 칸은 그대로 둔다
    if (!opt) {
        input.value = '';
        if (memoEl) memoEl.value = '';
        window.toggleCategoryButtons(input);
        window.resizeInput(input);
    }

    window.moneySelectedYM = null;          // 방금 적은 건 이번 달이니 이번 달로 돌아온다
    window.updateLedgerUI(); 
    window.analyzeMoney(); // 입력과 동시에 차트를 알아서 다시 그림
    if(typeof updateHomeDashboard === 'function') updateHomeDashboard();
}

/* 적은 목표 금액 — 없으면 0. ⚠️ 예전엔 적은 적이 없어도 100,000 이 기본으로 들어갔다.
   고친 시각(goalAt)이 있으면 그 금액 그대로 · 없으면 100,000 이 아닌 금액만 (예전에 직접 적은 것) */
window.moneyGoalAmount = function (led) {
    led = led || {};
    const a = Number(led.goalAmount) || 0;
    if (a <= 0) return 0;
    return (Number(led.goalAt) > 0 || a !== 100000) ? a : 0;
};

window.saveGoal = function() {
    let ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || { total: 0, savedTotal: 0, goal: "", goalAmount: 100000, history: [] };
    const textEl = document.getElementById('v-goal-text');
    const amtEl = document.getElementById('v-goal-amount');
    
    if(textEl) ledger.goal = textEl.value;
    if(amtEl) {
        const amountVal = amtEl.value.replace(/,/g, '');
        ledger.goalAmount = parseInt(amountVal) || 0;      // 비우면 목표 없음 (빌드 331 — 예전엔 비워도 100,000)
    }
    ledger.goalAt = Date.now();     // 두 폰이 고치면 나중에 고친 쪽 (ledgersync.js)
    if (typeof saveLedgerToFirebase === 'function') saveLedgerToFirebase(ledger);
};

// 🌟 머니로그(히스토리) UI 업데이트 (앱 처음 켤 때도 글자 잘림 방지 적용)
window.updateLedgerUI = function() {
    const ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || { total: 0, savedTotal: 0, goal: "", goalAmount: 100000, history: [] };
    
    /* ⚠️ ledger.total 은 '처음부터 지금까지' 합계라 달을 나눈 적이 없다.
          그래서 9월에 들어와도 8월에 쓴 10만원이 '이번 달 누적 지출' 로 떴다 (문의 들어온 것).
          아래 소비 패턴에서 고른 달과 같은 달만 센다. 제목도 그 달로 바뀐다. */
    const moneyTotalEl = document.getElementById('money-total-display');
    if (moneyTotalEl) {
        let shown = ledger.total;
        if (typeof window.moneyMonthSums === 'function' && typeof window.moneyPickedYM === 'function') {
            const ym = window.moneyPickedYM();
            const ms = window.moneyMonthSums(ym);
            shown = ms.total;
            const lab = document.getElementById('money-total-label');
            if (lab) {
                lab.innerText = (ym === window.moneyThisYM() ? '이번 달' : window.moneyMonthLabel(ym)) + ' 지출';
            }
        }
        window.animateNumber('money-total-display', 0, shown, 800);
    }

    const goalInput = document.getElementById('v-goal-text');
    if(goalInput && document.activeElement !== goalInput && ledger.goal) goalInput.value = ledger.goal;

    /* ⚠️ 목표 금액을 적은 적이 없어도 칸에 '100,000' 이 차 있고 '달성률 30%' 였다 — 앱이 정해 둔 기본값이었다.
          적은 목표가 없으면 칸은 비우고(흐린 예시만), 모은 돈만 말한다 (빌드 331) */
    const goalAmt = window.moneyGoalAmount(ledger);
    const amountInput = document.getElementById('v-goal-amount');
    if(amountInput && document.activeElement !== amountInput) {
        amountInput.value = goalAmt ? Number(goalAmt).toLocaleString() : '';
        if (goalAmt) window.resizeInput(amountInput); // 앱 로딩 시 목표액 칸도 넉넉하게 자동 조절
    }

    const budgetInput = document.getElementById('v-budget');
    if (budgetInput && document.activeElement !== budgetInput && (Number(ledger.budget) > 0 || localStorage.getItem('tosil_budget'))) {
        budgetInput.value = window.moneyBudget().toLocaleString();
        window.resizeInput(budgetInput); // 앱 로딩 시 예산 칸도 넉넉하게 자동 조절
    }

    const savedNow = Number(ledger.savedTotal) || 0;
    const percentEl = document.getElementById('v-goal-percent');
    const goalLab = document.getElementById('v-goal-label');
    const goalSub = document.getElementById('v-goal-sub');
    if (goalAmt) {
        const percent = Math.min(Math.round((savedNow / goalAmt) * 100), 100);
        if (percentEl) percentEl.innerText = percent + "%";
        if (goalLab) goalLab.innerText = '달성률';
        if (goalSub) {
            goalSub.style.display = '';
            goalSub.innerText = savedNow >= goalAmt ? '목표만큼 다 모았어요 · ' + savedNow.toLocaleString() + '원'
                : savedNow.toLocaleString() + '원 모았어요 · ' + (goalAmt - savedNow).toLocaleString() + '원 더 모으면 돼요';
        }
    } else {
        if (percentEl) percentEl.innerText = savedNow.toLocaleString();
        if (goalLab) goalLab.innerText = '모은 돈(원)';
        if (goalSub) {
            goalSub.style.display = savedNow > 0 ? '' : 'none';
            goalSub.innerText = '지금까지 ' + savedNow.toLocaleString() + '원 모았어요 · 목표를 적으면 %로 보여 드려요';
        }
    }

    const listContainer = document.getElementById('ledger-history-list');
    if(listContainer) {
        let html = '';
        /* 위 소비 패턴에서 고른 달과 같은 달만 보여준다. 8월 기록이 9월 목록에 섞이면
           소비 패턴 숫자와 목록이 서로 안 맞는다. */
        const pickYM = (typeof window.moneyPickedYM === 'function') ? window.moneyPickedYM() : null;
        const rows = (ledger.history || []).filter(h => !pickYM || window.moneyYM(h) === pickYM);
        if (rows.length === 0) {
            html = `<div style="text-align:center; padding:20px; font-size:13px; color:#A3958A;">${pickYM ? window.moneyMonthLabel(pickYM) + '엔 기록이 없어요.' : '아직 남긴 내역이 없어요.'}</div>`;
        } else {
            rows.forEach(h => {
                const isSave = h.type === 'saving';
                
                const C = window.moneyCat(window.moneyCatOf(h));
                const bgColor = isSave ? "#F0EEFB" : C.color + '1F', textColor = isSave ? "#6A61CE" : C.color;
                const label = isSave ? bnIco('piggy', 15, 1) + '저축' : bnIco(C.d, 15, 1) + C.n;
                const badge = `<span style="background:${bgColor}; color:${textColor}; padding:6px 12px; border-radius:10px; font-size:13px; font-weight:900; white-space:nowrap;">${label}</span>`;
                const amountColor = isSave ? '#7F77DD' : 'var(--text-m)';

                const escM = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
                const idx = (ledger.history || []).indexOf(h);
                const byTag = h.by === 'dad' || h.by === 'mom' ? `<span style="color:var(--text-s); font-size:12px; font-weight:700;">· ${h.by === 'dad' ? '아빠' : '엄마'}</span>` : '';
                const memoLine = h.memo ? `<div style="font-size:13.5px; font-weight:800; color:var(--text-m); margin-top:7px; word-break:keep-all; overflow-wrap:anywhere;">${escM(h.memo)}</div>` : '';
                html += `<div role="button" onclick="window.ledgerRowMenu(${idx})" style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:16px; background:#FFF; border-radius:16px; font-size:13.5px; border:1px solid #EDE6DE; margin-bottom:8px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); cursor:pointer;">
                            <div style="min-width:0;"><div style="display:flex; align-items:center; gap:10px;">${badge} <span style="color:var(--text-s); font-size:12px; font-weight:700;">${h.time}</span>${byTag}</div>${memoLine}</div>
                            <span style="font-weight:900; color:${amountColor}; font-size:16px; flex-shrink:0;">${Number(h.amount).toLocaleString()}원</span>
                         </div>`;
            });
        }
        listContainer.innerHTML = html;
    }
    if (typeof window.paintMoneyQuick === 'function') window.paintMoneyQuick();
};

/* 자주 적는 것 — 같은 항목 · 금액 · 한마디를 두 번 넘게 적었거나 한마디를 단 최근 기록. 누르면 바로 남는다.
   ⚠️ 손으로 적는 가계부는 '적기 귀찮아서' 그만둔다. 기저귀 · 분유처럼 늘 같은 걸 사는 건 한 번에. */
window.moneyQuickList = function () {
    const led = JSON.parse(localStorage.getItem('tosil_ledger_data') || '{}');
    const since = Date.now() - 90 * 86400000, map = {};
    (led.history || []).forEach(h => {
        if (h.type === 'saving' || !(Number(h.amount) > 0)) return;
        if (h.ts && Number(h.ts) < since) return;
        const cat = window.moneyCatOf(h), memo = String(h.memo || ''), key = cat + '|' + Number(h.amount) + '|' + memo;
        if (memo === '핫딜') return;
        if (!map[key]) map[key] = { cat: cat, amount: Number(h.amount), memo: memo, n: 0, ts: Number(h.ts) || 0 };
        map[key].n++; map[key].ts = Math.max(map[key].ts, Number(h.ts) || 0);
    });
    return Object.values(map).filter(x => x.n >= 2 || x.memo)
        .sort((a, b) => (b.n - a.n) || (b.ts - a.ts)).slice(0, 4);
};
window.paintMoneyQuick = function () {
    const box = document.getElementById('money-quick'); if (!box) return;
    const list = window.moneyQuickList();
    window.__moneyQuick = list;
    if (!list.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    box.style.display = '';
    box.innerHTML = '<div style="font-size: 12px; font-weight: 800; color: var(--text-s); margin-bottom: 10px;">자주 적는 것 · 누르면 바로 남아요</div>' +
        '<div style="display:flex; flex-wrap:wrap; gap:8px; justify-content:center;">' +
        list.map((x, i) => { const C = window.moneyCat(x.cat);
            return '<button type="button" onclick="window.addMoneyQuick(' + i + ')" style="max-width:100%; padding:10px 13px; border-radius:12px; border:1px solid var(--border); background:var(--bg-sub); color:var(--text-m); font-family:inherit; font-size:13px; font-weight:800; cursor:pointer; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' +
                bnIco(C.d, 16, 1) + esc(x.memo || C.n) + ' <span style="color:var(--text-s); font-weight:700;">' + x.amount.toLocaleString() + '</span></button>'; }).join('') +
        '</div>';
};
window.addMoneyQuick = function (i) {
    const x = (window.__moneyQuick || [])[i]; if (!x) return;
    window.addDailyExpense(x.cat, { amount: x.amount, memo: x.memo });
};
/* 저금 — 목표 저금통에서 따로 (지출 단추 사이에 섞여 있었다) */
window.addMoneySaving = async function () {
    if (typeof window.askText !== 'function') return;
    const v = await window.askText({ title: '얼마를 모았나요?', sub: '목표 저금통에 쌓여요', placeholder: '예) 50,000', max: 12, numeric: true, yes: '저금하기' });
    const amount = parseInt(String(v || '').replace(/[^0-9]/g, ''), 10) || 0;
    if (amount > 0) window.addDailyExpense('saving', { amount: amount, memo: '' });
};

/* 한 줄만 지우기 — 목록의 줄을 누르면 묻는다. 합계 · 저축 · 달 통계를 같이 되돌린다 */
window.ledgerRowMenu = async function (idx) {
    let ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {};
    const h = (ledger.history || [])[idx];
    if (!h || typeof window.askChoice !== 'function') return;
    const amt = Number(h.amount) || 0, isSave = h.type === 'saving';
    const what = String(h.catName || (isSave ? '저축' : '지출')).replace(/^[^가-힣]+/, '') + ' ' + amt.toLocaleString() + '원' + (h.memo ? ' · ' + h.memo : '');
    /* ⚠️ 지우기뿐이었다 — 38,000 을 28,000 으로 잘못 적으면 지우고 다시 적어야 했다 (빌드 331) */
    const how = await window.askChoice({ title: isSave ? '저금한 기록' : '쓴 돈 기록', sub: what, options: [
        { label: '금액 고치기', value: 'amt' }, { label: '한마디 고치기', value: 'memo' }, { label: '지우기', value: 'del', danger: true }] });
    if (how === 'amt' || how === 'memo') return window.ledgerRowEdit(h, how);
    if (how !== 'del') return;
    /* 지운 것도 짝꿍 폰에 알린다 — 안 그러면 합칠 때 되살아난다 (ledgersync.js 묘비) */
    if (window.Ledger && h.id) {
        await window.Ledger.remove(h.id);
        window.updateLedgerUI(); window.analyzeMoney();
        if (typeof updateHomeDashboard === 'function') updateHomeDashboard();
        if (typeof showToast === 'function') showToast('지웠어요');
        return;
    }
    ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {};
    const i = (ledger.history || []).findIndex(x => h.id ? x.id === h.id : (x.time === h.time && Number(x.amount) === amt && x.catName === h.catName && x.type === h.type));
    if (i < 0) return;
    ledger.history.splice(i, 1);
    if (isSave) ledger.savedTotal = Math.max(0, (Number(ledger.savedTotal) || 0) - amt);
    else {
        ledger.total = Math.max(0, (Number(ledger.total) || 0) - amt);
        const cat = String(h.catName || ''), k = cat.indexOf('위생') > -1 ? 'diaper' : cat.indexOf('식비') > -1 ? 'food' : 'etc';
        if (ledger.categories) ledger.categories[k] = Math.max(0, (Number(ledger.categories[k]) || 0) - amt);
    }
    if (typeof saveLedgerToFirebase === 'function') await saveLedgerToFirebase(ledger);
    localStorage.setItem('tosil_money_total', ledger.total);
    window.updateLedgerUI(); window.analyzeMoney();
    if (typeof updateHomeDashboard === 'function') updateHomeDashboard();
    if (typeof showToast === 'function') showToast('지웠어요');
};

/* 한 줄 고치기 — 같은 줄을 새 이름(id)으로 바꾸고 옛 이름엔 묘비를 단다.
   ⚠️ 이름이 같으면 짝꿍 폰과 합칠 때 서버 것(고치기 전)이 이긴다 (ledgersync merge 는 먼저 본 쪽) */
window.ledgerRowEdit = async function (h, how) {
    const say = (m) => { if (typeof showToast === 'function') showToast(m); };
    if (!window.Ledger || !h || !h.id || typeof window.askText !== 'function') return say('지우고 다시 적어 주세요');
    const amt0 = Number(h.amount) || 0, memo0 = String(h.memo || '');
    let amount = amt0, memo = memo0;
    if (how === 'amt') {
        const v = await window.askText({ title: '얼마였나요?', sub: String(h.catName || (h.type === 'saving' ? '저축' : '')).replace(/^[^가-힣]+/, '') + (memo0 ? ' · ' + memo0 : ''),
            value: amt0 ? amt0.toLocaleString() : '', placeholder: '예) 32,900', numeric: true, max: 12, yes: '고치기' });
        if (v == null) return;
        amount = parseInt(String(v).replace(/[^0-9]/g, ''), 10) || 0;
        if (amount <= 0) return say('금액을 적어 주세요');
        if (amount === amt0) return;
    } else {
        const v = await window.askText({ title: '무엇을 샀나요?', sub: amt0.toLocaleString() + '원', value: memo0, placeholder: '예) 기저귀 3팩', max: 20, yes: '고치기' });
        if (v == null) return;
        memo = String(v).replace(/\s+/g, ' ').trim().slice(0, 20);
        if (memo === memo0) return;
    }
    const led = window.Ledger.normalize(JSON.parse(localStorage.getItem('tosil_ledger_data')) || {});
    const i = led.history.findIndex(x => x.id === h.id);
    if (i < 0) return;
    led.history[i] = Object.assign({}, led.history[i], { id: window.Ledger.newId(), amount: amount, memo: memo });
    led.deleted[h.id] = Date.now();
    await window.Ledger.save(led);
    window.updateLedgerUI(); window.analyzeMoney();
    if (typeof updateHomeDashboard === 'function') updateHomeDashboard();
    say('고쳤어요');
};

window.resetMoneyAll = async function() {
    /* 이번 달만 · 모두 — 예산과 목표는 그대로. 비운 것은 짝꿍 폰에서도 다시 들어오지 않는다 (ledgersync.js) */
    const ym = (typeof window.moneyPickedYM === 'function') ? window.moneyPickedYM() : '';
    const label = ym && typeof window.moneyMonthLabel === 'function' ? window.moneyMonthLabel(ym) : '이번 달';
    const how = await window.askChoice({
        title: '가계부를 비울까요?',
        sub: '예산과 목표는 그대로 둬요. 엄마 · 아빠 폰 모두에서 지워져요',
        options: [
            { label: label + ' 기록만 지우기', value: 'month' },
            { label: '모든 기록 지우기', value: 'all', danger: true }
        ]
    });
    if (!how) return;
    if (window.Ledger) {
        if (how === 'month' && ym) await window.Ledger.clearMonth(ym); else await window.Ledger.clearAll();
    } else {
        let ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {};
        ledger.total = 0; ledger.savedTotal = 0; ledger.history = []; ledger.categories = { diaper: 0, food: 0, etc: 0 };
        if (typeof saveLedgerToFirebase === 'function') await saveLedgerToFirebase(ledger);
    }
    localStorage.removeItem('TosilBabyApp');
    const L = JSON.parse(localStorage.getItem('tosil_ledger_data') || '{}');
    localStorage.setItem('tosil_money_total', L.total || 0);
    if (L.history && L.history.length) {
        window.updateLedgerUI(); window.analyzeMoney();
        if (typeof updateHomeDashboard === 'function') updateHomeDashboard();
        if (typeof showToast === 'function') showToast(label + ' 기록을 지웠어요');
        return;
    }

    const resBox = document.getElementById('money-result'); 
    if(resBox) resBox.style.display = 'none'; 
    const emptyState = document.getElementById('money-empty-state');
    if(emptyState) emptyState.style.display = 'block';

    const area = document.getElementById('history-list-area');
    if(area) area.style.display = 'none';
    
    window.updateLedgerUI();
    window.analyzeMoney(); // 0원으로 초기화된 차트 강제 적용
    
    if(typeof showToast === 'function') showToast("기록을 정리했어요");
    else alert("기록을 정리했어요. 다시 모아 봐요");
    
    if(typeof updateHomeDashboard === 'function') updateHomeDashboard();
};

// 처음 툴박스 화면 켰을 때 차트 불러오기
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        if(typeof window.analyzeMoney === 'function') window.analyzeMoney();
    }, 500);
});

// 🛍️ 핫딜 계산기 — hotdeal.js 로 옮겼다 (1장 · 100g 값으로 견주고, 산 값은 두 폰이 같이 본다)

// ==========================================
/* 동반 증상 이름 — 옛 기록은 '🤧기침' 처럼 이모지가 붙어 있다. 떼고 ', ' 로 잇는다 */
window.feverSym = function (list) {
    return (Array.isArray(list) ? list : []).map(s => String(s || '').replace(/^[^가-힣A-Za-z0-9]+/, '').replace('밥거부', '밥 거부')).filter(Boolean).join(', ');
};

// 5. 스마트 해열제 타이머 엔진 (실시간 연동형 + 하이엔드 디테일)
// ==========================================
/* ==========================================================
   해열제 안전 잠금
   ----------------------------------------------------------
   ⚠️ 이 숫자들은 아기 안전과 직결됩니다.
      바꾸기 전에 반드시 약사·소아과에 확인하세요.

   아세트아미노펜 (타이레놀 · 노랑/빨강 챔프)
     · 생후 4개월부터
     · 같은 약 최소 4시간
     · 하루 최대 5회

   이부프로펜 / 덱시부프로펜 (부루펜 · 파랑 챔프 · 맥시부펜)
     · 생후 6개월부터
     · 같은 약 최소 6시간
     · 하루 최대 4회

   다른 계열끼리 교차: 최소 2시간
   ========================================================== */
const PILL_RULES = {
    red:  { label: '아세트아미노펜', gap: 240, maxPerDay: 5, minAgeMonths: 4 },
    blue: { label: '이부프로펜 계열', gap: 360, maxPerDay: 4, minAgeMonths: 6 }
};
const CROSS_GAP_MINS = 120;

function hhmmOf(ts) {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// 아기 개월 수 (생년월일이 없으면 null)
function babyAgeMonths() {
    const s = localStorage.getItem('tosil_startDate');
    if (!s) return null;
    const b = new Date(s + 'T00:00:00');
    if (isNaN(b.getTime())) return null;
    const now = new Date();
    let m = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
    if (now.getDate() < b.getDate()) m--;
    return Math.max(0, m);
}
window.babyAgeMonths = babyAgeMonths;

/* 다음 투약 가능 시각과 이유를 한 번에 계산한다.
   화면 표시와 저장 검사가 같은 답을 쓰도록 여기 하나로 모은다. */
function doseStatus(type, atTime) {
    const rule = PILL_RULES[type];
    if (!rule) return { locked: false };

    const now = atTime || Date.now();
    const recs = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];

    const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    const dayStart = d0.getTime();

    // 배열 순서를 믿지 않고 전부 훑는다
    let sameLast = null, anyLast = null, todayCount = 0;
    for (let i = 0; i < recs.length; i++) {
        const ts = Number(recs[i].timestamp);
        if (!ts || ts > now) continue;
        if (anyLast === null || ts > anyLast) anyLast = ts;
        if (recs[i].type === type) {
            if (sameLast === null || ts > sameLast) sameLast = ts;
            if (ts >= dayStart) todayCount++;
        }
    }

    // 1) 하루 최대 횟수
    if (todayCount >= rule.maxPerDay) {
        return {
            locked: true, kind: 'daily', rule: rule,
            todayCount: todayCount,
            reason: `오늘 ${rule.label} ${todayCount}회 — 하루 권장(${rule.maxPerDay}회)을 채웠어요`,
            advice: '더 필요하면 소아과에 연락하세요'
        };
    }

    // 2) 같은 약 간격 / 3) 교차 간격 — 더 늦은 쪽이 이긴다
    let until = 0, kind = '';
    if (sameLast !== null && now - sameLast < rule.gap * 60000) {
        until = sameLast + rule.gap * 60000; kind = 'same';
    }
    if (anyLast !== null && now - anyLast < CROSS_GAP_MINS * 60000) {
        const u = anyLast + CROSS_GAP_MINS * 60000;
        if (u > until) { until = u; kind = (kind === 'same') ? 'same' : 'cross'; }
    }

    if (until > now) {
        const mins = Math.ceil((until - now) / 60000);
        return {
            locked: true, kind: kind, rule: rule, until: until, minsLeft: mins,
            reason: kind === 'same'
                ? `${rule.label}은 ${rule.gap / 60}시간 간격이 필요해요`
                : '다른 계열이어도 2~3시간은 띄워야 해요 (교차 복용은 의사·약사와 상의 후에)',
            advice: `${hhmmOf(until)}부터 가능 (${Math.floor(mins / 60)}시간 ${mins % 60}분 남음)`
        };
    }

    return { locked: false, rule: rule, todayCount: todayCount, sameLast: sameLast };
}
window.doseStatus = doseStatus;

/* 연령 경고 — 막지는 않는다.
   의사가 처방했을 수도 있고, 그때는 앱이 아니라 의사를 따라야 한다.
   다만 모르고 주는 일은 없어야 한다. */
function ageWarning(type) {
    const rule = PILL_RULES[type];
    const m = babyAgeMonths();
    if (!rule || m === null) return null;
    if (m >= rule.minAgeMonths) return null;
    return `생후 ${m}개월이에요. ${rule.label}은 보통 ${rule.minAgeMonths}개월부터 씁니다.\n` +
           `의사 처방이 아니라면 먼저 소아과에 확인하세요.`;
}
window.ageWarning = ageWarning;

/* 기존 이름 유지 — 저장 검사에서 쓰던 모양 그대로 돌려준다 */
function checkPillLock(type) {
    const st = doseStatus(type);
    if (!st.locked) return { locked: false, reason: '' };
    return { locked: true, reason: st.reason + '\n' + st.advice };
}

function selectPill(type) {
    const redBtn = document.getElementById('btn-pill-red');
    const blueBtn = document.getElementById('btn-pill-blue');
    
    // 🔄 먼저 기존 색상 싹 지우기 (버튼 초기화)
    if(redBtn) {
        redBtn.classList.remove('active');
        redBtn.style.setProperty('background', '', 'important');
        redBtn.style.setProperty('color', '', 'important');
        redBtn.style.setProperty('border', '', 'important');
    }
    if(blueBtn) {
        blueBtn.classList.remove('active');
        blueBtn.style.setProperty('background', '', 'important');
        blueBtn.style.setProperty('color', '', 'important');
        blueBtn.style.setProperty('border', '', 'important');
    }
    
    if (!type) { selectedPillType = ''; return; }
    
    /* ⚠️ 여기서 return 해 버려서 약 버튼 자체가 안 눌렸다.
          그래서 addFeverRecord 의 '이미 먹이셨나요? → 기록할게요' 확인창까지 한 번도 못 갔다.
          (간격이 안 지나도 막지 않고, 확인받고 사실대로 남긴다 — 그렇게 정했다)
          이미 먹인 약을 못 적으면 마지막 투약 시각이 틀리게 남는다. 그게 진짜 사고 지점이다.
          버튼은 눌리게 두고 경고는 크게 띄운다. 저장할 때 한 번 더 묻는다. */
    const lockStatus = checkPillLock(type);
    if (lockStatus.locked) {
        showToast((typeof bnIco === 'function' ? bnIco('siren', 15, 1) : '') + lockStatus.reason.replace(/\n/g, '<br>') +
                  '<br><span style="font-size:12.5px; opacity:0.8;">이미 먹였다면 그대로 기록하세요. 저장할 때 한 번 더 물어요</span>');
    }
    
    selectedPillType = type;
    
    // 🎨 CSS 에러 상관없이 JS로 무조건 활성화 색깔 입히기!
    if (type === 'red' && redBtn) {
        redBtn.classList.add('active');
        redBtn.style.setProperty('background', 'rgba(239, 68, 68, 0.15)', 'important');
        redBtn.style.setProperty('color', '#EF4444', 'important');
        redBtn.style.setProperty('border', '1px solid #EF4444', 'important');
    } else if (type === 'blue' && blueBtn) {
        blueBtn.classList.add('active');
        blueBtn.style.setProperty('background', 'rgba(127, 119, 221, 0.15)', 'important');
        blueBtn.style.setProperty('color', '#7F77DD', 'important');
        blueBtn.style.setProperty('border', '1px solid #7F77DD', 'important');
    }
    // 잠금 때문에 흐리게 칠해 둔 버튼이어도, 고른 순간엔 또렷하게 (타이머가 다음에 칠할 때까지 기다리지 않는다)
    const picked = (type === 'red') ? redBtn : blueBtn;
    if (picked) { picked.style.opacity = '1'; picked.style.filter = 'none'; picked.style.cursor = 'pointer'; }
}

function toggleCheck(e) { if(e.target.tagName !== 'INPUT') { const cb = document.getElementById('agree-check'); if(cb) cb.checked = !cb.checked; } }

/* ==========================================================
   용량 계산을 걷어냈습니다.

   기준은 전부 mg/kg 인데, ml 로 바꾸려면 그 제품의 농도를 알아야 합니다.
     아세트아미노펜 (챔프 빨강·타이레놀)  10~15 mg/kg
     덱시부프로펜   (챔프 파랑·맥시부펜)   5~7 mg/kg
     이부프로펜     (부루펜)              5~10 mg/kg

   같은 '파란약'이어도 성분이 다르고 기준이 다릅니다.
   앱이 제품을 묻지 않는 한 하나의 계수로 맞출 수 없습니다.
   용량은 약 상자의 몸무게별 표가 정확합니다.
   ========================================================== */
function calcFever() {
    // 🚨 체크박스 검사 로직 완전히 걷어냈습니다!
    const w = Number(document.getElementById('v-weight').value);
    if(!w) return window.showToast("몸무게를 적어 주세요");
    if(w < 1 || w > 40) return window.showToast("몸무게를 다시 확인해 주세요");

    // 소아과 리포트에서 쓰는 최신 체중은 그대로 저장한다
    localStorage.setItem('tosil_latest_weight', w);

    // 🚨 안내 멘트를 "계산"이 아닌 "상자 확인"으로 변경
    const guide = '<span style="font-size:15px; font-weight:800;">약 상자의 <b>' + w + 'kg</b> 줄을 확인하세요</span>';

    const red = document.getElementById('dose-red');
    const blue = document.getElementById('dose-blue');
    if (red)  red.innerHTML  = guide;
    if (blue) blue.innerHTML = guide;

    // 'ml' 글자를 숨긴다
    document.querySelectorAll('#fever-result .pill-dose small').forEach(function (el) {
        el.style.display = 'none';
    });

    // 🚨 불필요한 노란색 안내문(fever-dose-note) 생성 로직 삭제! (HTML 면책 조항으로 대체됨)

    const fRes = document.getElementById('fever-result'); if(fRes) fRes.style.display = 'block';
    if (typeof window.refreshFeverGuard === 'function') window.refreshFeverGuard();
}

async function addFeverRecord() {
    // 🚨 투약 기록 시 체크박스 깐깐하게 검사하는 로직 삭제 완료!

    const temp = parseFloat(document.getElementById('v-temp').value);
    if(!temp || !selectedPillType) return window.showToast('체온과 약 종류를 골라 주세요');
    
    /* 기록을 막지 않는다.
       이미 먹였는데 앱이 거부하면 '마지막 투약 시각'이 틀리게 남고,
       그러면 두 시간 뒤에 앱이 초록불을 켠다. 그게 진짜 사고 지점이다.
       대신 크게 경고하고, 확인을 받고, 사실대로 남긴다. */
    /* 간격만 보던 doseStatus 대신 checkPillLock 으로 묻는다.
       feverguard.js 가 여기에 월령(아세트 4개월 · 이부 6개월) · 24시간 횟수를 더해 둔다.
       어느 이유든 막지 않는다. 크게 경고하고, 확인받고, 사실대로 남긴다. */
    const lock = checkPillLock(selectedPillType);
    if (lock.locked) {
        // ⚠️ 기본 확인 창에 '[확인] 기록할게요 · [취소] 안 먹였어요' 라고 적어 읽게 했다 — 앱 창에서 고른다
        const ok = (typeof window.askChoice === 'function')
            ? await window.askChoice({
                title: '이미 먹이셨나요?',
                sub: String(lock.reason || '') + '\n먹였다면 사실대로 남겨야 다음 계산이 맞아요',
                options: [{ label: '먹였어요 · 기록할게요', value: 'yes' }, { label: '안 먹였어요', value: 'no' }]
              }) === 'yes'
            : confirm(String(lock.reason || '') + '\n\n이미 먹이셨나요?');
        if (!ok) return;
    }

    // 연령 경고 — 막지 않고 알리기만 한다
    const aw = window.ageWarning(selectedPillType);
    if (aw) window.showToast((typeof bnIco === 'function' ? bnIco('siren', 15, 1) : '') + aw.split('\n')[0]);
    
    const symptoms = [
        /* ⚠️ 예전엔 '🤧기침' 처럼 이모지를 붙여 저장했다. 옛 기록은 보여 줄 때 window.feverSym 이 뗀다 */
        document.getElementById('sym-cough').checked ? '기침' : '', 
        document.getElementById('sym-vomit').checked ? '구토' : '',
        document.getElementById('sym-diarrhea').checked ? '설사' : '', 
        document.getElementById('sym-nofood').checked ? '밥 거부' : ''
    ].filter(Boolean);
    
    const now = new Date(), timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const record = { time: timeStr, temp: temp, type: selectedPillType, timestamp: now.getTime(), symptoms: symptoms };
    
    let records = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    /* ⚠️ 10개만 남기고 지웠다. 열이 이틀 가면 체온만 열 번 넘게 잰다.
          그러면 아침에 먹인 해열제 기록이 밀려나서 '하루 몇 번' 을 덜 세고,
          하루 한도를 넘겨도 막지 못했다. 소아과 요약에도 앞부분이 빠졌다.
          2주 안의 기록은 다 둔다 (많아야 100개). */
    records.unshift(record);
    const keepFrom = Date.now() - 14 * 86400000;
    records = records.filter(function (r, i) { return i === 0 || Number(r.timestamp) >= keepFrom; }).slice(0, 100);
    
    /* ⚠️ 서버가 '받았다' 고 답할 때까지 await 한 뒤에야 이 폰에 저장했다.
          파이어베이스는 연결이 없으면 에러 없이 연결될 때까지 기다린다.
          그래서 신호 없는 곳(병원 지하 · 엘리베이터)에서 투약을 기록하면
          저장도, 타이머도, 완료 안내도 안 됐다. 부모는 한 번 더 누르게 된다.
          이 폰에 먼저 남긴다. 서버는 연결되면 알아서 따라온다 (파이어베이스가 줄 세워 둔다). */
    localStorage.setItem('tosil_fever_records', JSON.stringify(records));

    if (typeof db !== 'undefined' && typeof setDoc === 'function') {
        const syncCode = window.getSyncCode();
        if (syncCode) {
            // 다둥이 — 해열제 저장 경로 분리
            const docRef = doc(db, "fever_" + syncCode + window.currentBabySuffix, "status");
            setDoc(docRef, { records: records }, { merge: true })
                .catch(function (e) { console.warn('[해열제] 서버 저장 실패 — 이 폰엔 남아 있어요', e); });
        }
    }
    
    // ✨ 입력 후 원래대로 리셋!
    const tempInput = document.getElementById('v-temp');
    if (tempInput) {
        tempInput.value = '';
        tempInput.style.color = '';
        tempInput.style.borderBottom = '';
    }
    
    // 증상 체크박스 완벽 초기화
    ['sym-cough','sym-vomit','sym-diarrhea','sym-nofood'].forEach(id => { 
        const cb = document.getElementById(id); 
        if(cb) {
            cb.checked = false;
            if(cb.nextElementSibling) {
                cb.nextElementSibling.style.background = '';
                cb.nextElementSibling.style.border = '';
                cb.nextElementSibling.style.color = '';
            }
        } 
    });
    
    selectPill(''); 
    renderFeverTimeline(); 
    setTimeout(updateHomeDashboard, 100); 
    
    window.showToast("약 기록을 저장했어요");
}

function renderFeverTimeline() {
    const container = document.getElementById('fever-timeline'); if(!container) return; 
    let records = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    
    if(records.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:40px 20px; background:var(--bg-sub, #FAF7F2); border-radius:16px; border:1px dashed #EDE6DE;">아직 적은 열 기록이 없어요</div>`;
        ['fever-timer-box','fever-chart-container','fever-alert'].forEach(id => { const el = document.getElementById(id); if(el) el.style.display='none'; });
        if(feverTimerInterval) clearInterval(feverTimerInterval);
        
        // ✨ 여기서 빈 배열을 넘겨줘서 화면의 타이머 잠금 텍스트를 즉시 없앱니다!
        updateFeverTimer([]); 
        return;
    }
    
    let html = '';
    records.forEach(r => {
        const pillLabel = r.type === 'red' ? '<span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#E0524F; margin-right:6px; vertical-align:1px;"></span>아세트 (빨강)' : '<span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#4E7BD9; margin-right:6px; vertical-align:1px;"></span>이부 (파랑)'; 
        const tempStyle = r.temp >= 38.5 ? 'color:#FF4B2B; font-weight:900;' : 'font-weight:800;';
        let symHtml = r.symptoms && r.symptoms.length > 0 ? `<div style="margin-top:8px; font-size:11.5px; color:var(--text-m); background:var(--bg-sub); padding:6px 10px; border-radius:8px; display:inline-block; border:1px solid var(--border);">동반 증상: ${window.feverSym(r.symptoms)}</div>` : '';
        html += `<div class="timeline-item" style="padding:16px 12px; border-bottom:1px solid var(--border);"><div style="display:flex; justify-content:space-between; align-items:center; font-size:14px;"><span style="font-weight:800; opacity:0.7; width:45px;">${r.time}</span><span style="flex:1; text-align:center; font-weight:800;">${pillLabel}</span><span style="${tempStyle}">${r.temp}℃</span></div>${symHtml}</div>`;
    });
    container.innerHTML = html;
    
    const fChart = document.getElementById('fever-chart-container'); if(fChart) fChart.style.display = 'block';
    const fTimer = document.getElementById('fever-timer-box'); if(fTimer) fTimer.style.display = 'block'; 
    
    if (typeof drawFeverChart === 'function') drawFeverChart(records);
    if(feverTimerInterval) clearInterval(feverTimerInterval); 
    updateFeverTimer(records); 
    // 화면에 뜨는 건 '14:00부터 (2시간 5분)' — 분 단위라 1초마다 다시 그릴 필요가 없다 (배터리)
    feverTimerInterval = setInterval(() => updateFeverTimer(records), 15000);
}

// ==========================================
// ✨ [UX 패치] 스마트 해열제 타이머 (월령 버그 픽스 & 배지 디자인 가독성 압축)
// ==========================================
window.updateFeverTimer = function(records) {
    const redBtn = document.getElementById('btn-pill-red');
    const blueBtn = document.getElementById('btn-pill-blue');
    const timerRedEl = document.getElementById('timer-red');
    const timerBlueEl = document.getElementById('timer-blue');
    
    // 💡 헬퍼: 상태 판별 및 배지 디자인 자동 생성기
    const getStatusHtml = (type) => {
        // 1. 하드 락 (월령 제한, 하루 상한선 초과 등 최우선 검사!)
        const hardCheck = window.feverCheck(type);
        if (!hardCheck.ok && hardCheck.hard) {
            // feverguard 가 짧은 이름표(short)를 준다. 없으면 첫 줄에서 괄호 부분을 통째로 뺀다.
            //   (괄호 글자만 지우면 "생후 6개월 미만현재 3개월" 처럼 붙었다)
            let msg = hardCheck.short || hardCheck.why.split('\n')[0].replace(/\s*\([^)]*\)/g, '');
            return { 
                html: `<div style="background:#F7F3ED; color:#7A6F68; padding:5px 8px; border-radius:8px; font-size:11.5px; font-weight:800; white-space:nowrap; letter-spacing:-0.5px;">불가 (${msg})</div>`, 
                locked: true 
            };
        }

        // 2. 시간 락 (최근 복용으로 인한 쿨타임)
        const timeCheck = window.doseStatus(type);
        if (timeCheck.locked) {
            let match = timeCheck.advice.match(/(.*)부터 가능 \((.*) 남음\)/);
            let shortText = timeCheck.advice;
            if (match) { 
                // 🚨 "4시간 0분" -> "4시간", "0시간 30분" -> "30분" 처럼 쓸데없는 글자 압축
                let timeStr = match[2].replace(' 0분', '').replace('0시간 ', '');
                shortText = `${match[1]}부터 <span style="opacity:0.75; font-size:11px; margin-left:2px;">(${timeStr})</span>`;
            }
            return { 
                html: `<div style="background:#FFF0F1; color:#D32F2F; padding:5px 8px; border-radius:8px; font-size:11.5px; font-weight:800; white-space:nowrap; letter-spacing:-0.5px;">${shortText}</div>`, 
                locked: true 
            };
        }

        // 3. 진짜 교차 복용 가능 여부 판별
        const lastPill = records && records.length > 0 ? records[0] : null;
        if (lastPill && lastPill.type !== type) {
            const otherType = type === 'red' ? 'blue' : 'red';
            const otherTimeCheck = window.doseStatus(otherType);
            if (otherTimeCheck.locked) {
                return {
                    html: `<div style="background:#F2F0FC; color:#7F77DD; padding:5px 8px; border-radius:8px; font-size:11.5px; font-weight:800; white-space:nowrap; letter-spacing:-0.5px; animation:pulseSOS 1.5s infinite;">다른 계열 가능</div>`,
                    locked: false
                };
            }
        }

        // 4. 즉시 복용 가능
        return {
            html: `<div style="background:#FAF4E6; color:#B98A2E; padding:5px 8px; border-radius:8px; font-size:11.5px; font-weight:800; white-space:nowrap; letter-spacing:-0.5px;">복용 가능</div>`,
            locked: false
        };
    };

    // 💡 화면에 색깔 및 디자인 쏴주는 함수
    const applyStatus = (timerEl, btnEl, status) => {
        // ⚠️ 1초마다 같은 글을 다시 넣었다. 그때마다 화면 감시자(이모지 · 뒤로가기)가 깨어나 배터리를 썼다.
        if (timerEl && timerEl.__lastHtml !== status.html) { timerEl.innerHTML = status.html; timerEl.__lastHtml = status.html; }
        if (btnEl) {
            // 잠겨 있어도 부모가 이미 고른 버튼은 고른 게 보여야 한다 (기록은 확인받고 남긴다)
            if (status.locked && !btnEl.classList.contains('active')) {
                btnEl.style.cursor = 'not-allowed'; 
                btnEl.style.opacity = '0.3'; 
                btnEl.style.filter = 'grayscale(100%)'; 
            } else {
                btnEl.style.cursor = 'pointer'; 
                btnEl.style.opacity = '1'; 
                btnEl.style.filter = 'none'; 
            }
        }
    };

    /* ⚠️ 기록이 하나도 없으면 무조건 '✅ 즉시 복용 가능' 이었다.
          생후 3개월 아기가 처음 열이 난 날 — 이 화면을 제일 처음 여는 그 순간에
          파란약(이부프로펜, 6개월 미만 금기)도 '즉시 복용 가능' 으로 떴다.
          기록이 없어도 월령 검사는 한다. 아래 getStatusHtml 이 빈 기록도 처리한다. */

    // 빨간약, 파란약 동시 적용!
    applyStatus(timerRedEl, redBtn, getStatusHtml('red'));
    applyStatus(timerBlueEl, blueBtn, getStatusHtml('blue'));
};

// ✨ [니치 패치 2] 체온 입력 시 실시간 색상 변화 엔진
window.handleTempInputColor = function(inputEl) {
    const val = parseFloat(inputEl.value);
    if (!val || isNaN(val)) {
        inputEl.style.color = '';
        inputEl.style.borderBottom = '';
        return;
    }

    if (val >= 38.0) {
        inputEl.style.color = '#EF4444'; // 빨강 (고열)
        inputEl.style.borderBottom = '2px solid #EF4444';
    } else if (val >= 37.5) {
        inputEl.style.color = '#B98A2E'; // 주황 (미열)
        inputEl.style.borderBottom = '2px solid #B98A2E';
    } else {
        inputEl.style.color = '#B98A2E'; // 초록 (정상)
        inputEl.style.borderBottom = '2px solid #B98A2E';
    }
};

// 화면 켜질 때 이벤트 리스너 붙여주기
document.addEventListener('DOMContentLoaded', () => {
    const tempInput = document.getElementById('v-temp');
    if (tempInput) {
        tempInput.addEventListener('input', function() { window.handleTempInputColor(this); });
    }
});

// 해열제 기록 전체 지우기 - ✨ 퀄리티업 완료 ✨
async function clearFeverRecord() {
    /* ⚠️ '전체 지우기 → 즉시 새 기록이 가능합니다' 였다.
          30분 전에 먹인 약도 같이 지워져서, 지운 순간 타이머가 초록불(복용 가능)이 됐다.
          안전 잠금을 푸는 버튼이 된 셈이다. 최근 24시간 투약은 다음 투약 계산에 필요해서 남긴다. */
    showConfirm("지난 투약 기록을 정리할까요?<br><span style=\"font-size:12.5px; color:var(--text-sub);\">최근 24시간 기록은 다음 투약 시각 계산에 필요해서 남겨둬요</span>", async function() {
        const floor = Date.now() - 24 * 3600000;
        let all = [];
        try { all = JSON.parse(localStorage.getItem('tosil_fever_records')) || []; } catch (e) {}
        const keep = all.filter(function (r) { return r && Number(r.timestamp) >= floor; });
        if (keep.length) localStorage.setItem('tosil_fever_records', JSON.stringify(keep));
        else localStorage.removeItem('tosil_fever_records');

        if (typeof db !== 'undefined' && typeof setDoc === 'function') {
            const syncCode = window.getSyncCode();
            // 다둥이 — 해열제 삭제 경로 분리 · 기다리지 않는다 (오프라인이면 화면이 안 풀렸다)
            if (syncCode) {
                setDoc(doc(db, "fever_" + syncCode + window.currentBabySuffix, "status"), { records: keep })
                    .catch(function () {});
            }
        }
        
        // ✨ 핵심: 체온 숫자, 체크박스 버튼, 약 종류 전부 완벽하게 빈칸으로 강제 초기화!
        document.getElementById('v-temp').value = '';
        ['sym-cough','sym-vomit','sym-diarrhea','sym-nofood'].forEach(id => { 
            const cb = document.getElementById(id); 
            if(cb) {
                cb.checked = false; 
                // 동반 증상 버튼 파란색 칠해진 것도 원래 회색으로 원상복구
                if(cb.nextElementSibling) {
                    cb.nextElementSibling.style.background = '';
                    cb.nextElementSibling.style.border = '';
                    cb.nextElementSibling.style.color = '';
                }
            }
        });

        selectPill(''); // 약 버튼 선택 풀기
        renderFeverTimeline(); // 타임라인 다시 그리기
        updateFeverTimer(keep); // 남겨둔 24시간 기록 기준으로 다시 계산
        
        setTimeout(updateHomeDashboard, 100); 
        
        showToast(keep.length
            ? "지난 기록을 정리했어요. 최근 24시간 투약 " + keep.length + "건은 남겨 뒀어요"
            : "투약 기록을 정리했어요");
        
    }, "🧹", "정리하기", "#D32F2F");
}

window.addFeverRecord = addFeverRecord;
window.clearFeverRecord = clearFeverRecord;
window.selectPill = selectPill;
window.calcFever = calcFever;

function drawFeverChart(records) {
    const canvas = document.getElementById('feverChart'); if(!canvas || typeof Chart === 'undefined') return; 
    const ctx = canvas.getContext('2d'); if(feverChartObj) feverChartObj.destroy(); 
    const chartData = [...records].reverse(), labels = chartData.map(r => r.time), temps = chartData.map(r => r.temp);
    feverChartObj = new Chart(ctx, { type: 'line', data: { labels: labels, datasets: [{ label: '체온 변화 (℃)', data: temps, borderColor: '#FF4B2B', backgroundColor: 'rgba(255, 75, 43, 0.1)', borderWidth: 3, pointBackgroundColor: temps.map(t => t >= 38.5 ? '#FF4B2B' : '#7F77DD'), pointRadius: 5, fill: true, tension: 0.3 }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 36.5, max: 40.5 }, x: { grid: { display: false } } }, plugins: { legend: { display: false } } } });
}

function downloadFeverReport() {
    const target = document.getElementById('fever-timeline');
    if(!target || !target.innerHTML.trim() || target.innerText.includes("기록이 없습니다")) return alert("캡처할 기록이 없어요");
    if(typeof html2canvas === 'undefined') return alert("그림 만들 준비가 아직 안 됐어요. 잠시 뒤 다시 해 주세요.");
    html2canvas(target, { backgroundColor: '#ffffff', scale: 2, useCORS: true }).then(canvas => {
        const link = document.createElement('a'); link.download = '해열제_기록.png'; link.href = canvas.toDataURL("image/png"); link.click();
        alert("사진으로 저장했어요");
    });
}
window.downloadFeverReport = downloadFeverReport;

// ==========================================
// 🌡️ [해열제] 파이어베이스 실시간 수신 리스너 - 오프라인 방어막 추가!
// ==========================================
let feverUnsubscribe = null;
function startFeverRealtimeSync() {
    const syncCode = window.getSyncCode(); if (!syncCode) return;
    // 다둥이 — 해열제 수신 경로 분리
    const docRef = typeof doc !== 'undefined' && typeof window.db !== 'undefined' ? doc(window.db, "fever_" + syncCode + window.currentBabySuffix, "status") : null;
    
    if(!docRef) return; 

    // 기존 감시 중단
    if (feverUnsubscribe) feverUnsubscribe();
    if(typeof window.onSnapshot !== 'function') return;

    // 서버 변화 실시간 감시
    feverUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const serverData = docSnap.data().records || [];
            const localData = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
            
            if (serverData.length > 0 || (serverData.length === 0 && localData.length === 0)) {
                localStorage.setItem('tosil_fever_records', JSON.stringify(serverData));
            }
        }
        // 서버에서 데이터가 오면 즉시 화면 갱신
        if (typeof renderFeverTimeline === 'function') renderFeverTimeline();
        if (typeof updateHomeDashboard === 'function') updateHomeDashboard();
    }, (error) => {
       console.warn("해열제 실시간 연동 에러 (오프라인 모드)", error);
    }));
}
window.startFeverRealtimeSync = startFeverRealtimeSync;

// ==========================================
// 🎒 외출 준비물 체크리스트 (웜 베이지 테마 & 현관문 단속 니치 추가)
// ==========================================
window.currentChecklistTheme = 'basic'; 
// 지난번에 고른 시간을 기억한다. 매번 4시간으로 돌아가면 다시 맞춰야 한다.
window.outingHours = Number(localStorage.getItem('tosil_outing_hours')) || 4;

window.changeOutingHours = function(delta) {
    window.outingHours += delta;
    if(window.outingHours < 1) window.outingHours = 1;
    if(window.outingHours > 24) window.outingHours = 24;
    try { localStorage.setItem('tosil_outing_hours', window.outingHours); } catch(e) {}    
    const saveObj = {}; 
    if(window.checklistData) {
        window.checklistData.forEach(item => { 
            if (!item.isHeader) saveObj[item.id] = item.checked; 
        });
        localStorage.setItem('tosil_checklist_' + window.currentChecklistTheme, JSON.stringify(saveObj)); 
    }
    window.openChecklistModal(window.currentChecklistTheme);
};

window.openChecklistModal = function(theme = 'basic') {
    window.currentChecklistTheme = theme;
    // 나갈 때 고른 테마를 기억해뒀다가, 돌아와서 탭에서 쓴다
    if (theme !== 'comeback') {
        try { localStorage.setItem('tosil_last_outing_theme', theme); } catch(e) {}
    }
    let months = 99, targetDate = localStorage.getItem('tosil_startDate'); 
    if (targetDate) {
        const dday = Math.ceil(Math.abs(new Date() - window.parseLocalDate(targetDate)) / (1000 * 60 * 60 * 24));
        months = Math.floor(dday / 30);
        // 이른둥이는 교정 나이로 (분유 · 이유식 중 무엇을 챙길지는 먹는 단계를 따른다)
        if (window.BabyAge && window.BabyAge.on()) months = Math.max(0, Math.floor((window.BabyAge.days() || 0) / 30));
    }

    let h = window.outingHours;
    let diaperCount = Math.ceil(h / 2) + 2; 
    let feedCount = Math.ceil(h / 3.5); 
    if (feedCount < 1) feedCount = 1;

    let baseData = [];

    // 🎯 1. 가방에 미리 챙겨둘 용품
    baseData.push({ isHeader: true, label: '가방에 미리 챙겨둘 용품' });
    baseData.push(
        { id: 'c_diaper', label: `기저귀 ${diaperCount}장 (외출 ${h}시간 기준 + 비상용)`, checked: false }, 
        { id: 'c_wipe', label: '물티슈 및 가제 손수건 (얼굴/입가 전용)', checked: false },
        { id: 'c_plastic', label: '냄새 차단용 지퍼백 (사용한 기저귀 보관용)', checked: false },
        { id: 'c_cloth_baby', label: '아기 여벌옷 (바지에 오염물이 샐 경우 대비)', checked: false }
    );

    if (months <= 5) {
        baseData.push(
            { id: 'c_milk_powder', label: `소분된 분유 ${feedCount}세트 및 소독된 빈 젖병`, checked: false },
            { id: 'c_thermos_hot', label: '보온병 (70도 이상의 따뜻한 물)', checked: false }
        );
    } else {
        baseData.push(
            { id: 'c_snack', label: '아기 과자 · 간식 (식당에서 기다릴 때)', checked: false },
            { id: 'c_bib', label: '실리콘 턱받이 및 이유식 숟가락', checked: false }
        );
    }

    // 💡 [초정밀 니치 추가] 돌 이후 걷기 & 밖에서 밥 먹는 시기
    if (months >= 13) {
        baseData.push(
            { id: 'c_toddler_sanitizer', label: '소독티슈 (야외 식당 아기의자 닦기용)', checked: false },
            { id: 'c_toddler_bag', label: '미아방지 가방 또는 목걸이 (필수)', checked: false }
        );
    }
    // 💡 배변 훈련 시기
    if (months >= 18 && months <= 36) {
        baseData.push({ id: 'c_potty', label: '휴대용 변기 커버 & 여벌 팬티 (배변 훈련용)', checked: false });
    }

    // 🎯 2. 테마별 특수 아이템
    if (theme === 'basic') {
        baseData.push({ id: 'c_cloth_mom', label: '보호자 여벌 티셔츠 (갑작스러운 게워냄 대비)', checked: false });
    } else if (theme === 'water') {
        baseData.push(
            { id: 'c_water_diaper', label: `방수 기저귀 ${feedCount + 1}장 (입수 직전 교체 필수)`, checked: false },
            { id: 'c_normal_diaper', label: '일반 기저귀 (물 밖 체온 유지용 필수)', checked: false },
            { id: 'c_towel', label: '아기 비치타월 및 젖은 옷 담을 방수백', checked: false },
            { id: 'c_wash', label: '아기용 바디워시 및 고보습 로션', checked: false }
        );
    } else if (theme === 'winter') {
        baseData.push(
            { id: 'c_blanket', label: '두꺼운 방풍 블랭킷 및 방한모자', checked: false },
            { id: 'c_balm', label: '고보습 립밤 및 침독 크림', checked: false }
        );
    } else if (theme === 'picnic') {
        baseData.push(
            { id: 'c_mat', label: '방수 돗자리 및 쓰레기 수거용 봉지', checked: false },
            { id: 'c_bug', label: '아기용 모기 기피제 및 벌레 물림 연고', checked: false }
        );
    } else if (theme === 'indoor') {
        baseData.push(
            { id: 'c_socks', label: '아기 미끄럼 방지 양말 (미착용 시 위험)', checked: false },
            { id: 'c_mom_socks', label: '보호자용 양말 (맨발 시 매장 입장 불가)', checked: false }
        );
    } else if (theme === 'stay') {
        baseData.push(
            { id: 'c_bottle_wash', label: '휴대용 젖병 세제 및 세척솔 (숙소 비치 안됨)', checked: false },
            { id: 'c_bedding', label: '애착 인형 · 집에서 덮던 이불 (낯선 데서도 잠들기 쉬워요)', checked: false },
            { id: 'c_wash_travel', label: '아기 전용 세면도구 (어메니티 사용 주의)', checked: false }
        );
    }

    // 🎯 3. 냉장 보관용품
    baseData.push({ isHeader: true, label: '외출 직전 챙길 냉장 보관용품' });
    baseData.push({ id: 'c_thermos_cold', label: '식힌 물을 담은 텀블러 또는 빨대컵', checked: false });
    
    if (months > 5) {
        baseData.push(
            { id: 'c_cold_food', label: `냉장 보관 중인 이유식 ${feedCount}회분`, checked: false },
            { id: 'c_icepack', label: '보냉백 및 얼려둔 아이스팩', checked: false }
        );
    }
    if (theme === 'stay') {
        baseData.push(
            { id: 'c_cold_med', label: '냉장 보관용 처방 시럽약 및 항생제', checked: false },
            { id: 'c_fever', label: '해열제와 체온계', checked: false }
        );
    }

   // 4. 현관 나서기 전 — 짐이 아니라 집에 두고 가면 안 되는 것
    baseData.push({ isHeader: true, label: '나가기 전에 마지막으로' });
    
    // ⚠️ 숙박이면 애착 인형 · 이불이 위 '테마별' 칸(c_bedding)에 이미 있다. 여기서 또 물으면 두 번이 된다.
    if (theme === 'stay') {
        baseData.push(
            { id: 'c_laundry', label: '세탁기 안 빨래 널기 (며칠 두면 쉰내가 나서 다시 빨아야 해요)', checked: false }
        );
    } else {
        baseData.push(
            { id: 'c_doll_out', label: '좋아하는 장난감 · 쪽쪽이 (차가 막혀 보챌 때 꺼내요)', checked: false }
        );
    }

      /* 🏠 돌아와서 — 나가기 전이 아니라 돌아온 직후를 챙긴다.
       짐 든 채로 우는 아기를 안고 현관에 서 있는 그 순간,
       뭘 먼저 해야 할지 아무도 안 알려준다.
       미루면 다음 외출까지 그대로 남는 것들만 골랐다. */
    if (theme === 'comeback') {
        baseData = [];

        baseData.push({ isHeader: true, label: '아기부터' });
        baseData.push(
            { id: 'r_wash', label: '손발 씻기고 옷 갈아입히기 (밖에서 묻은 건 바로 씻는 게 편해요)', checked: false },
            { id: 'r_temp', label: '체온 한 번 재기 (사람 많은 곳에 다녀왔으면 특히)', checked: false },
            { id: 'r_feed', label: '수유 또는 이유식 (차에서 잠들었으면 깨자마자 배고파해요)', checked: false }
        );

        baseData.push({ isHeader: true, label: '지금 안 하면 내일 후회하는 것' });
        baseData.push(
            { id: 'r_laundry', label: '젖은 옷 바로 세탁기에 (가방에 두면 다음 날 쉰내가 나요)', checked: false },
            { id: 'r_bottle', label: '젖병·빨대컵 씻어서 소독 (밤에 하려면 이미 지쳐 있어요)', checked: false },
            /* ⚠️ '남은 이유식 냉장고에' 였다. 먹다 남은 이유식은 보관하지 말고 버린다 (식약처 안내 · 빌드 270) */
            { id: 'r_food', label: '먹다 남은 이유식은 버리기 (숟가락이 닿았거나 밖에서 몇 시간 지난 건 다시 넣지 않아요) · 안 뜯은 과자만 제자리에', checked: false }
        );

        if (window.currentChecklistTheme === 'comeback' && localStorage.getItem('tosil_last_outing_theme') === 'water') {
            baseData.push(
                { id: 'r_swim', label: '수영복·튜브 헹궈서 말리기 (염소가 남으면 다음에 못 써요)', checked: false }
            );
        }

        baseData.push({ isHeader: true, label: '다음 외출을 위해' });
        baseData.push(
            { id: 'r_stroller', label: '유모차 바퀴 닦고 접어두기 (흙 묻은 채로 두면 집안에 다 묻어요)', checked: false },
            { id: 'r_refill', label: '가방에 기저귀·물티슈 다시 채워두기 (다음에 급할 때 확인 안 해도 돼요)', checked: false },
            { id: 'r_charge', label: '휴대용 선풍기·보온병 충전하고 씻어두기', checked: false }
        );

        baseData.push({ isHeader: true, label: '오늘 남길 것' });
        baseData.push(
            { id: 'r_photo', label: '오늘 사진 한 장 배냇함에 담기 (지금 안 담으면 갤러리에 묻혀요)', checked: false }
        );

        window.checklistData = baseData;
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem('tosil_checklist_comeback')) || {}; } catch(e){}
        window.checklistData.forEach(it => { if (!it.isHeader && saved[it.id]) it.checked = true; });
        window.renderChecklist();
        document.getElementById('checklist-modal').style.display = 'flex';
        return;
    }

    // 공통 깜빡병 리스트
    // ⚠️ 12월에도 '에어컨 끄고 창문 닫기' 라고 했다 — 에어컨 얘기는 6~9월만 (체크는 id 로 저장돼서 글만 바뀐다)
    const airMonth = new Date().getMonth() + 1;
    const homeWindow = (airMonth >= 6 && airMonth <= 9) ? '에어컨 끄고 창문 닫기' : '창문 닫기';
    baseData.push(
        { id: 'c_home_trash', label: '기저귀 통 · 음식물 쓰레기 비우기 (돌아오면 집에 냄새가 배어 있어요)', checked: false },
        { id: 'c_home_robot', label: '바닥 장난감 치우기 (로봇청소기를 돌릴 거면 지금 켜 두기)', checked: false },
        { id: 'c_home_window', label: homeWindow + ' (갑자기 비가 오거나 미세먼지가 심해질 수 있어요)', checked: false }
    );

    window.checklistData = baseData;

    let savedChecks = {}; 
    try { savedChecks = JSON.parse(localStorage.getItem('tosil_checklist_' + theme)) || {}; } catch(e){}
    window.checklistData.forEach(item => { if (!item.isHeader && savedChecks[item.id]) item.checked = true; });
    
    window.renderChecklist();
    document.getElementById('checklist-modal').style.display = 'flex';
};

window.renderChecklist = function() {
    const container = document.getElementById('checklist-items'); 
    if(!container) return; 

    // 테마 색 (앱과 같은 따뜻한 베이지)
    /* ⚠️ 밤 화면에서 바깥 판만 미색으로 남았다. 아래에서 style.setProperty 로 칠하면 색이 rgb(…) 로 들어가서
          theme.js 가 밤 색으로 못 바꾼다 ('#' 이 있는 칸만 본다). 바깥 판은 여기서 밤 색을 고른다 */
    const night = document.body.classList.contains('dark-mode');
    const bgBase = night ? "#221E1A" : "#FDFBF7"; // 전체 바탕 (웜 베이지 · 밤에는 밤 카드색)
    const bgBox = "#F2EFE8"; // 탭, 버튼 배경
    const bgCard = "#FFFFFF"; // 리스트 아이템 (하얀색으로 띄워서 입체감 부여)
    const textMain = "#4A423C"; // 부드러운 다크 브라운
    const textSub = "#998F86"; 
    const brandColor = "#7A7DF2"; 

    // 🚨 1. 겉껍데기의 하얀색, 테두리, 선을 100% 박살내고 베이지색으로 강제 덮기
    const parentBox = container.closest('.box-main');
    if (parentBox) {
        parentBox.style.setProperty('padding', '0px', 'important');
        parentBox.style.setProperty('background', bgBase, 'important');
        parentBox.style.setProperty('border', 'none', 'important');
        parentBox.style.setProperty('box-shadow', 'none', 'important');
        parentBox.style.setProperty('outline', 'none', 'important');
        parentBox.style.setProperty('overflow', 'hidden', 'important');
    }

    // 메인 컨테이너도 베이지색으로 완벽 통일
    /* ⚠️ overflow: hidden 이었다. 화면이 낮거나(작은 폰 · 가로) 글자를 크게 해 둔 폰에서는
          위쪽(제목 · 외출 시간 · 진행 막대)만으로 창이 차서, 아래 '초기화' 단추가 잘린 채 스크롤도 안 됐다.
          보통 폰에서는 목록만 안에서 스크롤되고(아래 checklist-scroll), 모자랄 때만 창 전체가 스크롤된다. */
    container.style.cssText = `display: flex; flex-direction: column; height: 100%; min-height: 0; padding: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; background: ${bgBase} !important; border: none !important; border-radius: 0 0 24px 24px;`;

    let totalItems = 0; let checkedItems = 0;
    window.checklistData.forEach(item => {
        if(!item.isHeader) { totalItems++; if(item.checked) checkedItems++; }
    });
    let progress = Math.round((checkedItems / totalItems) * 100) || 0;
    let isAllChecked = progress === 100;
    let pColor = isAllChecked ? '#B98A2E' : brandColor;
    /* ⚠️ '돌아와서' 탭(손 씻기 · 체온 · 맘마)에도 '패킹 완료까지 10개 남았어요' 가 떴다. 짐 싸는 목록이 아니다.
          다 하면 '모든 패킹을 완료했습니다' 였는데, 앱의 다른 말과 같게 '다 챙겼어요' 로 */
    const isBack = window.currentChecklistTheme === 'comeback';
    const leftItems = totalItems - checkedItems;
    const progressText = isAllChecked ? (isBack ? '다 했어요' : '다 챙겼어요')
                                      : (isBack ? `${leftItems}개 남았어요` : `다 챙기려면 ${leftItems}개 남았어요`);

    // 🚨 2. 상단 헤더 (배경을 투명하게 해서 부모의 베이지색을 그대로 흡수, 상단 선 제거)
    let topHtml = `
        <div style="background: transparent !important; flex-shrink: 0; padding: 24px 20px 0 20px; z-index: 10; border: none !important;">
            <div style="font-size: 22px; font-weight: 900; color: ${textMain} !important; letter-spacing: -0.5px; margin-bottom: 24px;">외출 체크리스트</div>
            
           <!-- 🚨 외출 예상 시간 (하얀 박스, 테두리, 그림자 전부 철거 -> 배경과 혼연일체) -->
            <div style="display: ${isBack ? 'none' : 'flex'}; justify-content: space-between; align-items: center; background: transparent !important; padding: 0 !important; border: none !important; margin-bottom: 24px; height: 56px; box-sizing: border-box; box-shadow: none !important;">
                
                <!-- 왼쪽 글씨 (박스가 사라졌으므로 padding 0으로 맞춰서 위아래 글씨와 좌측 정렬 완벽 일치) -->
                <div style="font-size: 15px; font-weight: 800; color: #4A423C !important; margin: 0 !important; padding: 0 !important; line-height: 1 !important; display: flex; align-items: center;">외출 예상 시간</div>
                
                <!-- 오른쪽 컨트롤러 영역 -->
                <div style="display: flex; align-items: center; gap: 14px; margin: 0 !important; padding: 0 !important;">
                    <!-- 마이너스 버튼 (버튼만 하얗게 띄워서 누르는 맛 살림) -->
                    <button onclick="window.changeOutingHours(-1)" style="width: 32px !important; height: 32px !important; min-height: 32px !important; max-height: 32px !important; border-radius: 50% !important; border: 1px solid #E8E3D9 !important; background: #FFFFFF !important; color: #4A423C !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; cursor: pointer; padding: 0 !important; margin: 0 !important; transform: none !important; vertical-align: middle !important; outline: none; font-size: 20px !important; font-weight: 600 !important; line-height: 1 !important; font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;">-</button>
                    
                    <!-- 시간 숫자 -->
                    <div style="font-size: 16px; font-weight: 900; color: #7A7DF2 !important; width: 44px; text-align: center; margin: 0 !important; padding: 0 !important; letter-spacing: -0.5px; line-height: 1 !important; display: flex; align-items: center; justify-content: center;">${window.outingHours}시간</div>
                    
                    <!-- 플러스 버튼 (버튼만 하얗게 띄워서 누르는 맛 살림) -->
                    <button onclick="window.changeOutingHours(1)" style="width: 32px !important; height: 32px !important; min-height: 32px !important; max-height: 32px !important; border-radius: 50% !important; border: 1px solid #E8E3D9 !important; background: #FFFFFF !important; color: #4A423C !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; cursor: pointer; padding: 0 !important; margin: 0 !important; transform: none !important; vertical-align: middle !important; outline: none; font-size: 20px !important; font-weight: 600 !important; line-height: 1 !important; font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;">+</button>
                </div>
            </div>

            <div id="cl-theme-row" style="display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin-bottom: 24px; padding-bottom: 4px;">
    `;
    
          const themes = [
        { key: 'basic',  name: '기본 외출' }, { key: 'comeback', name: '돌아와서' },
        { key: 'water',  name: '물놀이' }, { key: 'winter', name: '한파 및 겨울' },
        { key: 'picnic', name: '야외 피크닉' }, { key: 'indoor', name: '실내 키즈카페' },
        { key: 'stay',   name: '1박 2일' }
    ];

    themes.forEach(t => {
        const isActive = window.currentChecklistTheme === t.key;
        const activeStyle = `background: ${textMain} !important; color: ${bgCard} !important; font-weight: 800 !important; border: none !important; box-shadow: 0 4px 10px rgba(74,66,60,0.2) !important;`;
        const inactiveStyle = `background: ${bgBox} !important; color: ${textSub} !important; font-weight: 700 !important; border: none !important;`;
        topHtml += `<button ${isActive ? 'data-on="1" ' : ''}onclick="window.openChecklistModal('${t.key}')" style="flex-shrink: 0; padding: 10px 14px; border-radius: 12px; font-size: 13.5px; cursor: pointer; outline: none; transition: 0.2s; ${isActive ? activeStyle : inactiveStyle}">${t.name}</button>`;
    });

    topHtml += `
            </div>
            
            <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 10px;">
                <span style="font-size: 13px; font-weight: 800; color: ${pColor} !important;">${progressText}</span>
                <span style="font-size: 15px; font-weight: 900; color: ${textMain} !important;">${checkedItems} / ${totalItems}</span>
            </div>
            <div style="width: 100%; height: 6px; background: #E8E3D9 !important; border-radius: 3px; overflow: hidden; margin-bottom: 20px;">
                <div style="width: ${progress}%; height: 100%; background: ${pColor} !important; border-radius: 3px; transition: width 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);"></div>
            </div>
        </div>
    `;

    // 🚨 3. 리스트 영역 (배경 투명화 -> 베이지색 통일)
    // min-height: 창이 모자랄 때 목록이 0 으로 접혀 사라지지 않게
    let listHtml = `<div id="checklist-scroll" style="flex: 1; min-height: 140px; overflow-y: auto; padding: 0 20px 20px 20px; display: flex; flex-direction: column; background: transparent !important; border: none !important;">`;
    
    window.checklistData.forEach((item, index) => {
        if (item.isHeader) {
            listHtml += `
                <div style="font-size: 13.5px; font-weight: 900; color: ${textSub} !important; padding: 24px 0 8px 4px;">
                    ${item.label}
                </div>
            `;
        } else {
            let textStyle = item.checked ? `text-decoration: line-through; color: #D1CBC5 !important; font-weight: 600;` : `color: ${textMain} !important; font-weight: 700;`;
            let boxBg = item.checked ? `${brandColor} !important` : `transparent !important`;
            let boxBorder = item.checked ? `none !important` : `2px solid #E8E3D9 !important`;
            let checkMark = item.checked ? `<span style="color:#ffffff !important; font-size: 11px;">✔</span>` : ``;

            const isLastItem = (index === window.checklistData.length - 1) || (window.checklistData[index + 1] && window.checklistData[index + 1].isHeader);
            const borderBottom = isLastItem ? "none" : "1px solid #F0EBE1 !important";

                        // 괄호 앞은 제목, 괄호 안은 설명. 두 줄로 나눈다.
            // 한 줄에 붙어 있으면 좁은 폰에서 어중간하게 접히고,
            // 정작 재미있는 설명이 제목처럼 커 보여서 눈이 피곤하다.
            const _m = String(item.label).match(/^(.+?)\s*\((.+)\)\s*$/);
            const mainTxt = _m ? _m[1].trim() : item.label;
            const subTxt  = _m ? _m[2].trim() : '';
            const subColor = item.checked ? '#D1CBC5' : textSub;

            listHtml += `
                <div class="check-item" onclick="window.toggleCheckItem(${index})" style="cursor:pointer; padding: 16px 18px; margin-bottom: 8px; border-radius: 16px; display: flex; gap: 13px; align-items: flex-start; background: ${bgCard} !important; box-shadow: 0 2px 6px rgba(0,0,0,0.02) !important; transition: 0.1s;">
                    <div style="width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: ${boxBg}; border: ${boxBorder}; transition: all 0.2s ease; flex-shrink: 0; margin-top: 1px;">${checkMark}</div>
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 14.5px; line-height: 1.4; word-break: keep-all; ${textStyle}">${mainTxt}</div>
                        ${subTxt ? `<div style="font-size: 11.5px; font-weight: 600; color: ${subColor} !important; line-height: 1.5; margin-top: 4px; word-break: keep-all;">${subTxt}</div>` : ''}
                    </div>
                </div>
            `;
        }
    });
    listHtml += `</div>`; 

    // 🚨 4. 하단 고정 버튼 (배경 투명화 -> 베이지색 통일, 하단 선 완벽 제거)
    let footerHtml = `
        <div style="flex-shrink: 0; padding: 16px 20px 24px 20px; background: transparent !important; display: flex; gap: 12px; z-index: 10; border: none !important;">
            <button onclick="window.resetChecklist()" style="flex: 1; padding: 16px; background: ${bgBox} !important; color: ${textMain} !important; border: none !important; border-radius: 12px; font-size: 15px; font-weight: 800; cursor: pointer; outline: none;">초기화</button>
            <button onclick="window.closeChecklistForce()" style="flex: 1; padding: 16px; background: ${textMain} !important; color: #ffffff !important; border: none !important; border-radius: 12px; font-size: 15px; font-weight: 800; cursor: pointer; outline: none; box-shadow: 0 4px 12px rgba(74,66,60,0.15) !important;">닫기</button>
        </div>
    `;

    container.innerHTML = topHtml + listHtml + footerHtml;

    // ⚠️ '한파 및 겨울' · '1박 2일' 처럼 뒤쪽 갈래로 열면 고른 칩이 줄 오른쪽 밖에 있어서 무엇을 골랐는지 안 보였다.
    //    다시 그릴 때마다 줄이 맨 앞으로 돌아가서, 뒤쪽 칩을 눌러도 눌린 칩이 사라졌다 → 고른 칩을 줄 가운데로.
    //    처음 열 때는 창이 아직 숨어 있어서(display 를 그린 다음에 켠다) 잴 수 없다 — 한 번 더 미뤄서 잰다
    const centerTheme = () => {
        try {
            const row = document.getElementById('cl-theme-row');
            const on = row && row.querySelector('[data-on="1"]');
            if (on && row.clientWidth) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2;
        } catch (e) {}
    };
    centerTheme();
    setTimeout(centerTheme, 0);
};

window.toggleCheckItem = function(index) {
    if (window.checklistData[index].isHeader) return;

    // 다시 그리기 전에 지금 어디를 보고 있었는지 기억해둔다.
    // 안 그러면 항목 하나 누를 때마다 맨 위로 튕겨 올라간다.
    const scroller = document.querySelector('#checklist-items [style*="overflow-y: auto"]');
    const keepTop = scroller ? scroller.scrollTop : 0;

    window.checklistData[index].checked = !window.checklistData[index].checked;
    const saveObj = {}; 
    window.checklistData.forEach(item => { 
        if (!item.isHeader) saveObj[item.id] = item.checked; 
    });
    localStorage.setItem('tosil_checklist_' + window.currentChecklistTheme, JSON.stringify(saveObj)); 
    window.renderChecklist();

    // 보던 자리로 되돌려 놓는다
    const after = document.querySelector('#checklist-items [style*="overflow-y: auto"]');
    if (after && keepTop) after.scrollTop = keepTop;
};

window.resetChecklist = function() {
    // ⚠️ 브라우저 기본 확인 창(confirm)이었다 — 앱 창으로
    window.showConfirm("체크 표시를 모두 지울까요?", function() {
        localStorage.removeItem('tosil_checklist_' + window.currentChecklistTheme);
        window.openChecklistModal(window.currentChecklistTheme);
    }, "🔄", "초기화", "#4A413C");
};

window.closeChecklistForce = function() { document.getElementById('checklist-modal').style.display = 'none'; };
window.closeChecklist = function(e) { if (e.target.id === 'checklist-modal') window.closeChecklistForce(); };
// ==========================================
// 🚨 7. 아기 발달 센서 엔진 (초압축 한줄 카피)
// ==========================================
function updateMainAISensors(months, realMonths) {
    const txtStroller = document.getElementById('main-txt-stroller');
    const txtCarseat = document.getElementById('main-txt-carseat');
    const txtBottle = document.getElementById('main-txt-bottle');
    const txtFood = document.getElementById('main-txt-food');
    const txtToy = document.getElementById('main-txt-toy');
    if(!txtStroller) return;

    /* ⚠️ 큐레이터 안의 기준과 같게. 예전엔 13~15개월에 '앞보기 전환' 이라고 해서 카시트 큐레이터의
       '15개월 전엔 반드시 뒤보기' 와 반대로 말했고, 0개월 아기에게 '초기 쌀미음' 을 권했다. */
    if (months <= 6) txtStroller.innerText = "디럭스 (누워서 타는 시기)";
    else if (months <= 12) txtStroller.innerText = "절충형 (혼자 앉는 시기)";
    else txtStroller.innerText = "휴대용 (가벼운 외출용)";

    // 카시트는 법 · 안전 기준이라 이른둥이도 태어난 날로 센다 (카시트 큐레이터와 같게)
    const carMonths = (typeof realMonths === 'number') ? realMonths : months;
    if (carMonths < 15) txtCarseat.innerText = "뒤보기 필수 (15개월까지)";
    else txtCarseat.innerText = "토들러용 (뒤보기 오래)";

    if (months <= 3) txtBottle.innerText = "신생아 (느리게 나오는 젖꼭지)";   // 284: 배앓이용 젖병이 배앓이를 줄인다는 근거가 없다
    else if (months <= 5) txtBottle.innerText = "젖꼭지 단계 맞는지 볼 때";   // 284: 단계는 개월수가 아니라 먹는 모습으로
    else if (months <= 8) txtBottle.innerText = "컵 처음 내밀 때";
    else if (months <= 11) txtBottle.innerText = "젖병 한 번을 컵으로";
    else txtBottle.innerText = "젖병 졸업할 때";

    if (months < 4) txtFood.innerText = "준비기 (아직 이유식 전)";
    else if (months <= 6) txtFood.innerText = "초기 (쌀미음부터)";
    else if (months <= 9) txtFood.innerText = "중기 (알갱이 조금씩 크게)";
    else if (months <= 11) txtFood.innerText = "후기 (무른 밥에 가깝게)";
    else if (months <= 14) txtFood.innerText = "완료기 (진밥 적응기)";
    else txtFood.innerText = "유아식 (싱겁게 반찬)";

   // 🧸 장난감 센서 (아기 발달 단계 세분화 완벽 적용!)
    if (months < 2) txtToy.innerText = "신생아 (보고 듣는 놀이)";
    else if (months < 4) txtToy.innerText = "터미타임 (고개 가누기)";
    else if (months < 7) txtToy.innerText = "뒤집기 (엎드려 노는 때)";
    else if (months < 10) txtToy.innerText = "배밀이 · 기어가기";
    else if (months <= 12) txtToy.innerText = "잡고 서기 (걸음마 전후)";
    else txtToy.innerText = "소근육 놀이 (블록·조작북)";
}

function setDefaultMainAISensors() {
    if(document.getElementById('main-txt-stroller')) {
        document.getElementById('main-txt-stroller').innerText = "개월수에 맞는 유모차 보기";
        document.getElementById('main-txt-carseat').innerText = "단계별 안전 규격 카시트 보기";
        document.getElementById('main-txt-bottle').innerText = "젖병과 젖꼭지 단계 보기";
        document.getElementById('main-txt-food').innerText = "개월수에 맞는 이유식 레시피 보기";
        document.getElementById('main-txt-toy').innerText = "부모의 자유시간 확보용 장난감";
    }
}

/* 📈 성장(키 · 몸무게) — 계산 · 기록 · 그래프 · 목록은 growth.js 로 옮겼다 (예전 것은 두 번 눌러야 남고, 결과의 반이 성장과 상관없었다).
      또래 기준은 growthref.js (WHO), 두 폰이 같은 기록을 보는 건 growthsync.js */

// 📸 아기 프로필 사진 업로드 (파이어베이스 스토리지 연동 버전 - 평생 무료 & 영구 보관)
window.uploadPhoto = function(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = async function() { // 🚨 async 추가
                const canvas = document.createElement('canvas');
                const maxSize = 800; // 화질 마케팅을 위해 800px 유지
                let width = img.width, height = img.height;
                
                if (width > height) {
                    if (width > maxSize) { height *= maxSize / width; width = maxSize; }
                } else {
                    if (height > maxSize) { width *= maxSize / height; height = maxSize; }
                }
                
                canvas.width = width; 
                canvas.height = height; 
                const ctx = canvas.getContext('2d'); 
                ctx.drawImage(img, 0, 0, width, height);
                
                // 화질 0.7로 압축 (용량을 깃털처럼 가볍게 만들면서 화질은 선명하게 유지)
                const dataUrl = canvas.toDataURL('image/jpeg', 0.7); 
                
                // 🚀 파이어베이스 스토리지로 업로드!
                if (window.storage && window.uploadString && window.getDownloadURL) {
                    try {
                        // 🚨 1. 로그인 검증 (안 되어있으면 칼같이 차단!)
                        const uid = ((window.auth && window.auth.currentUser) || {}).uid;
                        if (!uid) {
                            if(typeof window.showToast === 'function') window.showToast("사진은 로그인한 뒤에 담을 수 있어요");
                            return;
                        }

                        if(typeof window.showToast === 'function') window.showToast("아기 사진을 올리고 있어요");
                        
                        // 🚨 2. 파일명 고정 (새로 올릴 때마다 기존 사진을 덮어써서 용량 폭탄 방지!)
                                               /* 🚨 2. 아기마다 파일을 따로 둔다.
                           ⚠️ 예전엔 baby.jpg 하나로 덮어썼다. 용량은 아꼈지만
                              다둥이가 생기면서 나중에 올린 아기가 앞선 아기 사진을
                              지워버렸다. 한 아기당 한 장이라 용량은 그대로다. */
                        const babyTag = (window.currentBabySuffix || '').replace(/[^a-zA-Z0-9_]/g, '') || 'first';
                        const fileName = `profiles/${uid}/baby${babyTag === 'first' ? '' : '_' + babyTag}.jpg`;
                        const imgRef = window.storageRef(window.storage, fileName);
                        
                        await window.uploadString(imgRef, dataUrl, 'data_url');
                        const downloadUrl = await window.getDownloadURL(imgRef);
                        
                        // 무거운 사진 파일 자체가 아니라, 가벼운 서버 인터넷 주소(URL)만 로컬스토리지에 저장!
                        localStorage.setItem('tosil_baby_photo', downloadUrl); 
                        // 앱을 켤 때 바로 띄울 작은 사진도 이 폰에 같이 둔다
                        try { if (typeof window.saveQuickBabyPhoto === 'function') window.saveQuickBabyPhoto(downloadUrl, canvas); } catch (e) {}
                        // 짝꿍 폰에도 같은 얼굴이 뜨게 가족방에 주소를 적어둔다
                        if(typeof window.shareBabyPhoto === 'function') window.shareBabyPhoto(downloadUrl);
                        if(typeof window.loadBabyPhoto === 'function') window.loadBabyPhoto(); 
                        if(typeof window.showToast === 'function') window.showToast("아기 사진을 넣었어요");
                    } catch(err) {
                        console.error("아기 사진 업로드 실패", err);
                        alert("사진을 올리지 못했어요. 인터넷 연결을 확인해 주세요.");
                    }
                } else {
                    alert("사진을 올릴 준비가 아직 안 됐어요. 앱을 닫았다가 다시 열어 주세요.");
                }
            }; 
            img.src = e.target.result;
        }; 
        reader.readAsDataURL(input.files[0]);
    }
};

// ==========================================
// 📸 홈 화면 아기 사진 로딩 엔진 (회색 로딩 지연 완벽 차단 🚀)
// ==========================================
/* ==========================================
   ⚡ 아기 사진을 켜자마자 — 작은 사진을 폰에 두고 먼저 띄운다
   ⚠️ 서버 사진은 앱을 켤 때마다 다시 받아서, 그동안 위쪽이 빈칸이었다.
      가로 640px 짜리 작은 사진을 이 폰에 같이 두고 그걸 먼저 보여준다.
      서버 사진이 다 오면 조용히 바꿔 끼운다. 아기마다 따로 둔다.
   ========================================== */
window.saveQuickBabyPhoto = function (src, source) {
    try {
        const w0 = source.naturalWidth || source.width, h0 = source.naturalHeight || source.height;
        if (!w0 || !h0) return;
        const k = Math.min(1, 640 / Math.max(w0, h0));
        const c = document.createElement('canvas');
        c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
        c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
        const data = c.toDataURL('image/jpeg', 0.72);
        if (data.length > 400000) return;                     // 너무 크면 두지 않는다 (저장 공간)
        localStorage.setItem('tosil_baby_photo_quick', JSON.stringify({ src: src, data: data }));
    } catch (e) {}                                            // 사진 서버가 막으면 그냥 넘어간다
};
function quickBabyPhoto(src) {
    try {
        const q = JSON.parse(localStorage.getItem('tosil_baby_photo_quick') || 'null');
        return (q && q.src === src && q.data) ? q.data : null;
    } catch (e) { return null; }
}

window.loadBabyPhoto = function() {
    const savedPhoto = localStorage.getItem('tosil_baby_photo');
    const imgEl = document.querySelector('.home-hero-img');
    
    if (savedPhoto && imgEl) { 
        // 1. 기존 레이아웃 박스 배경 투명화
        imgEl.parentNode.style.background = 'none';

        // 2. 🚨 크롬 브라우저가 맘대로 회색 화면(지연 로딩) 띄우는 것 강제 금지!
        imgEl.removeAttribute('loading'); 

        // 3. 여백 없이 꽉 채우기 (Cover) + 초점 위로(25%) 유지
        imgEl.style.objectFit = 'cover'; 
        imgEl.style.objectPosition = 'center 25%'; 
        imgEl.style.width = '100%';
        imgEl.style.height = '100%';

        // 4. 🚨 쓸데없는 애니메이션 삭제! 투명도 100%로 딜레이 없이 바로 꽂아버리기!
        imgEl.style.opacity = '1';
        imgEl.style.transition = 'none'; 

        // 에러 시 엑스박스 뜨는 것 방지
        imgEl.onerror = function() {
            imgEl.style.display = 'none';
        };

        /* ⚠️ 같은 주소를 다시 꽂으면 브라우저가 그림을 다시 그린다. 그때 회색 칸이 번쩍인다. */
        if (imgEl.getAttribute('src') !== savedPhoto) {
            const quick = quickBabyPhoto(savedPhoto);
            if (quick) {
                if (imgEl.getAttribute('data-quick') !== savedPhoto) {
                    /* ⚡ 폰에 둔 작은 사진을 먼저. 서버 사진이 다 오면 바꿔 끼운다 */
                    imgEl.setAttribute('data-quick', savedPhoto);
                    imgEl.src = quick;
                    const big = new Image();
                    big.decoding = 'async';
                    big.onload = function () {
                        if (localStorage.getItem('tosil_baby_photo') === savedPhoto) imgEl.src = savedPhoto;
                    };
                    big.src = savedPhoto;
                }
            } else {
                imgEl.decoding = 'async';
                try { imgEl.fetchPriority = 'high'; } catch (e) {}
                imgEl.src = savedPhoto;
                /* 예전에 올린 사진이라 작은 사진이 아직 없으면 한 번 만들어 둔다 */
                const probe = new Image();
                probe.crossOrigin = 'anonymous';
                probe.onload = function () { window.saveQuickBabyPhoto(savedPhoto, probe); };
                probe.src = savedPhoto;
            }
        }
        imgEl.style.display = 'block'; 
    }
};

function updateHomeDashboard() {
    const feverRecords = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    const feverText = document.getElementById('db-fever-text');
    
    if (feverRecords.length > 0) {
        const latest = feverRecords[0];
        let color = "#4A413C";
        let subText = "정상 체온";
        
        if (latest.temp >= 38.0) { color = "#E32636"; subText = "고열 주의"; } 
        else if (latest.temp >= 37.5) { color = "#B98A2E"; subText = "미열"; }

        feverText.innerHTML = `
            <div style="font-size:24px; font-weight:900; color:${color}; letter-spacing:-0.5px;">${latest.temp}<span style="font-size:16px; margin-left:2px;">℃</span></div>
            <div style="font-size:12px; font-weight:800; color:var(--text-s); margin-top:4px;">${subText} <span style="opacity:0.6; font-weight:600;">(${latest.time})</span></div>
        `;
    } else {
        feverText.innerHTML = `<div style="font-size:13px; font-weight:700; color:#A3958A; line-height:1.5;">체온을 재면<br>여기에 적어 두세요</div>`;
    }

    const ledgerCard = document.getElementById('db-ledger-card');
    if (ledgerCard) {
        const ledger = JSON.parse(localStorage.getItem('tosil_ledger_data')) || { total: 0, savedTotal: 0, goal: "", goalAmount: 100000 };
        /* ⚠️ 목표 금액을 적은 적이 없어도 100,000 을 목표로 세서 '30%' 가 떴다 (빌드 331) — 없으면 모은 돈 */
        const targetAmount = window.moneyGoalAmount(ledger);
        const saved = Number(ledger.savedTotal) || 0;
        const percent = targetAmount ? Math.min(Math.round((saved / targetAmount) * 100), 100) : 0;
        const goalName = (ledger.goal && ledger.goal !== '목표 설정하기') ? ledger.goal : '';
        /* ⚠️ 목표를 정한 적도 없는데 '0% · 목표 설정하기' 가 크게 떴다. 정한 게 없으면 무엇을 하는 칸인지만 말한다 */
        const started = !!goalName || saved > 0;

        const textEl = document.getElementById('db-ledger-text');
        const progressWrap = document.getElementById('db-ledger-progress-wrap');
        const progressBar = document.getElementById('db-ledger-progress-bar');

        if(textEl) {
            textEl.innerHTML = started ? `
                <div style="font-size:22px; font-weight:900; color:#4A413C; letter-spacing:-0.5px; margin-bottom:4px;">${targetAmount ? percent + '%' : saved.toLocaleString() + '<span style="font-size:14px; margin-left:1px;">원</span>'}</div>
                <div style="font-size:12px; font-weight:800; color:var(--text-s); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${window.escapeHTML ? window.escapeHTML(goalName || '모으는 중') : (goalName || '모으는 중')}</div>
            ` : `<div style="font-size:13px; font-weight:700; color:#A3958A; line-height:1.5;">사고 싶은 걸 정해 두고<br>조금씩 모아요</div>`;
        }
        ledgerCard.classList.toggle('has-bar', started && !!targetAmount);
        if(progressWrap && progressBar) {
            progressWrap.style.display = (started && targetAmount) ? 'block' : 'none';
            progressBar.style.width = percent + "%";
        }
    }

    if (typeof updateSmartBanner === 'function') updateSmartBanner();
}

function initDarkMode() {
}
  
function toggleDarkMode() {
    const body = document.body; body.classList.toggle('dark-mode');
    const toggleBtn = document.getElementById('dark-mode-toggle');
    if(toggleBtn) toggleBtn.innerText = body.classList.contains('dark-mode') ? '☀️' : '🌙';
    localStorage.setItem('tosil_dark_mode', body.classList.contains('dark-mode') ? 'on' : 'off');
}
window.toggleDarkMode = toggleDarkMode;

// 🧊 이유식 큐브 냉장고 — 넣기 · 쓰기 · 목록 · 실시간은 cube.js (큐브 단위로 합친다. 예전엔 통째로 덮어써서 둘이 쓰면 사라졌고,
//    가족 코드가 없으면 아무것도 안 남았다)

// ==========================================
// 🧊 [안심 큐브 냉장고] 자주 쓰는 재료 커스텀 편집 엔진
// ==========================================
let isCubeQuickEditMode = false;
const DEFAULT_CUBE_QUICKS = [
    {cat: 'meat', name: '소고기'}, {cat: 'meat', name: '닭고기'},
    {cat: 'veg', name: '애호박'}, {cat: 'veg', name: '브로콜리'}, {cat: 'veg', name: '양배추'}
];

function renderCubeQuicks() {
    const container = document.getElementById('cube-quick-container');
    if(!container) return;
    
    let quicks = JSON.parse(localStorage.getItem('tosil_cube_quicks'));
    if(!quicks || quicks.length === 0) {
        quicks = DEFAULT_CUBE_QUICKS;
        localStorage.setItem('tosil_cube_quicks', JSON.stringify(quicks));
    }

    let html = '';
    quicks.forEach((q, index) => {
        /* ⚠️ 고기는 경고 빨강, 채소는 민트였다 (색 원칙에 없는 색). 색은 하나로, 종류는 그림으로 */
        const bg = '#FBF8F3', color = '#5A4D44', border = '#EDE6DE';
        /* ⚠️ 종류 그림이 🥩 🥦 🍎 🍲 🧊 이었다 — 채소는 다 🥦 라서 '🥦 애호박' 처럼 브로콜리 그림이 애호박에 붙었다.
              고기 · 잎 · 사과 · 그릇 · 얼음 그림 (index.html 의 bn-…) */
        const icon = bnIco(({ meat: 'meat', veg: 'leaf', fruit: 'apple', soup: 'bowl', etc: 'cube' })[q.cat] || 'leaf', 17, 1);
        /* ⚠️ 직접 적은 재료 이름을 그대로 단추 안(onclick 따옴표 · 글자)에 넣었다 — 이름에 따옴표가 있으면 단추가 깨졌다.
              이름은 바꿔 넣고, 누를 때는 data- 칸에서 읽는다 */
        const nm = window.escapeHTML(String(q.name || ''));

        if (isCubeQuickEditMode) {
            html += `<button onclick="deleteCubeQuick(${index})" style="flex-shrink:0; padding:8px 14px; background:#F6F2EC; color:#A3958A; border:1px dashed #D1D6DB; border-radius:20px; font-size:13px; font-weight:800; cursor:pointer; transition:0.2s;">${nm} <span style="font-weight:900; margin-left:2px;">×</span></button>`;
        } else {
            html += `<button onclick="setCubeQuick(this.dataset.cat, this.dataset.name)" data-cat="${window.escapeHTML(String(q.cat || ''))}" data-name="${nm}" style="flex-shrink:0; padding:8px 14px; background:${bg}; color:${color}; border:1px solid ${border}; border-radius:20px; font-size:13px; font-weight:800; cursor:pointer; transition:0.2s;">${icon}${nm}</button>`;
        }
    });

    if (isCubeQuickEditMode) {
        html += `<button onclick="addCubeQuick()" style="flex-shrink:0; padding:8px 14px; background:#F0EEFB; color:#7F77DD; border:1px dashed #7F77DD; border-radius:20px; font-size:13px; font-weight:800; cursor:pointer;">+ 새 재료 추가</button>`;
    }

    container.innerHTML = html;
    /* 고치는 중엔 '다 했어요'. ⚠️ 예전엔 늘 '⚙️ 편집' 이라 어떻게 끝내는지 몰랐다 */
    const eb = document.getElementById('cube-quick-edit-btn');
    if (eb) eb.innerHTML = isCubeQuickEditMode ? '다 했어요' : '<svg width="13" height="13" aria-hidden="true" style="display:inline-block; vertical-align:-0.15em; margin-right:4px;"><use href="#bn-pencil"/></svg>편집';
}

function toggleCubeQuickEdit() {
    isCubeQuickEditMode = !isCubeQuickEditMode;
    renderCubeQuicks();
}

// 🧊 큐브 퀵버튼 삭제 (모달 적용)
function deleteCubeQuick(index) {
    showConfirm("이 재료를 자주 쓰는 목록에서 삭제할까요?", function() {
        let quicks = JSON.parse(localStorage.getItem('tosil_cube_quicks')) || [];
        quicks.splice(index, 1);
        localStorage.setItem('tosil_cube_quicks', JSON.stringify(quicks));
        renderCubeQuicks();
        showToast("지웠어요");
    }, "✂️", "삭제", "#D32F2F");
}
window.deleteCubeQuick = deleteCubeQuick;

/* ⚠️ 이름은 기본 입력창(prompt), 종류는 기본 확인 창(confirm)으로 '고기면 [확인] · 채소면 [취소]' 라고 받았다.
      한 창에서 이름을 적고 종류를 고른다. */
async function addCubeQuick() {
    const got = await window.askText({
        title: '자주 쓰는 재료',
        placeholder: '예: 단호박, 대구살, 오트밀',
        chips: [{ value: 'meat', label: '고기·생선' }, { value: 'veg', label: '채소·곡물' }, { value: 'fruit', label: '과일' }, { value: 'soup', label: '육수·죽' }],
        yes: '넣기', max: 12
    });
    // 이름은 단추의 onclick 글자 안에 그대로 들어간다 — 따옴표 · 꺾쇠는 뺀다
    const name = got && String(got.text || '').replace(/[<>"'`\\]/g, '').trim();
    if (!name) return;
    
    let quicks = JSON.parse(localStorage.getItem('tosil_cube_quicks')) || [];
    quicks.push({cat: ['meat', 'veg', 'fruit', 'soup'].indexOf(got.chip) > -1 ? got.chip : 'veg', name: name});
    localStorage.setItem('tosil_cube_quicks', JSON.stringify(quicks));
    renderCubeQuicks();
}

function setCubeQuick(cat, name) {
    document.getElementById('cube-category').value = cat;
    document.getElementById('cube-name').value = name;
    document.getElementById('cube-qty').focus(); 
}

window.renderCubeQuicks = renderCubeQuicks;
window.toggleCubeQuickEdit = toggleCubeQuickEdit;
window.deleteCubeQuick = deleteCubeQuick;
window.addCubeQuick = addCubeQuick;
window.setCubeQuick = setCubeQuick;

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(renderCubeQuicks, 100);
});

// ==========================================
// 💌 [부부 육아 바통터치 엔진] (버그 완벽 수정본)
// ==========================================
/* 🔔 알림을 눌러 들어왔을 때 그 화면으로 데려간다.
      sw.js 가 '/?go=toolbox' 로 열어준다. */
(function () {
    try {
        var go = new URLSearchParams(location.search).get('go');
        if (!go) return;
        /* 🍼 '맘마 시간이에요' · '기저귀 확인할 때예요' 알림을 누르면 바로 그 기록 창 (?go=rec&k=feed · diaper).
              ⚠️ 예전엔 홈만 열려서, 알림을 보고 들어와서도 기록 단추를 한 번 더 찾아 눌러야 했다.
              홈 화면 아이콘을 길게 눌러 '맘마 기록' 으로 들어와도 같다 (manifest.json shortcuts).
              돌봄 도우미(어르신) 화면은 기록 단추가 따로라 홈만 연다. 아기 등록 전이면 아무것도 안 연다 */
        if (go === 'rec') {
            var kind = new URLSearchParams(location.search).get('k') || '';
            if (!/^(feed|diaper|sleep)$/.test(kind)) return;
            var tries = 0;
            var tick = setInterval(function () {
                var homeNav = document.getElementById('nav-home');
                var ready = homeNav && typeof window.switchTab === 'function' &&
                            typeof window.openTrackerSheet === 'function' && localStorage.getItem('tosil_startDate');
                if (!ready) { if (++tries > 24) clearInterval(tick); return; }
                clearInterval(tick);
                history.replaceState(null, '', location.pathname);   // 주소는 깔끔하게 (새로 고침해도 또 안 열리게)
                window.switchTab('home', homeNav);
                if (localStorage.getItem('user_role') === 'senior') return;
                setTimeout(function () { window.openTrackerSheet(kind); }, 400);
            }, 250);
            return;
        }
        /* ⚠️ 큐레이터(젖병·이유식·놀이·카시트·유모차)는 별도 페이지라
              거기서는 결제창을 열 수가 없다. script.js 가 없기 때문이다.
              그쪽 잠긴 화면에서 '플러스 보러 가기' 를 누르면
              ?go=plus 를 달고 앱으로 돌아온다. 여기서 받아준다. */
        if (go === 'plus') {
            setTimeout(function () {
                if (typeof window.openPlus === 'function') window.openPlus('curator');
                else if (typeof window.showPaywall === 'function') window.showPaywall();
            }, 1200);
            return;
        }
        /* 빌드 318 — 육퇴 알림 '오늘 질문' 을 누르면 그 질문 창 (?go=qa&d=쪽 · functions bedtimeReminder).
              할머니 · 시터 폰, 엄마 · 아빠를 아직 안 고른 폰은 홈만 연다 */
        if (go === 'qa') {
            var qd = parseInt(new URLSearchParams(location.search).get('d') || '', 10);
            var qTries = 0;
            var qTick = setInterval(function () {
                var homeNav = document.getElementById('nav-home');
                var ready = homeNav && typeof window.switchTab === 'function' && typeof window.openQaSheet === 'function' && window.QA;
                if (!ready) { if (++qTries > 40) clearInterval(qTick); return; }
                clearInterval(qTick);
                history.replaceState(null, '', location.pathname);
                window.switchTab('home', homeNav);
                var r = localStorage.getItem('user_role');
                if (r !== 'mom' && r !== 'dad') return;
                setTimeout(function () { window.openQaSheet(qd >= 1 && qd <= 2000 ? qd : 0); }, 500);
            }, 250);
            return;
        }
        /* 우리의 문답에서 '짝꿍 초대하기' 를 누르면 ?go=invite 로 돌아온다 (문답 화면엔 카카오 공유가 없다) */
        if (go === 'invite') {
            setTimeout(function () {
                var nm = document.getElementById('invite-baby-name');
                if (nm) nm.innerText = localStorage.getItem('tosil_babyName') || '우리 아기';
                var sheet = document.getElementById('invite-bottom-sheet');
                if (sheet) sheet.style.display = 'flex';
            }, 1500);
            return;
        }

        var map = { toolbox: 'nav-toolbox', home: 'nav-home', info: 'nav-info',
                    memorybox: 'nav-memorybox', photo: 'nav-memorybox', baton: 'nav-toolbox' };
        var navId = map[go];
        if (!navId) return;
        /* ⚠️ 탭 이름 대신 go 값을 그대로 넘겼다. 'photo' · 'baton' 은 탭 이름이 아니라서
              홈 화면 아이콘을 길게 눌러 '사진 담기' · '바통터치' 로 들어오면 빈 화면이 떴다. */
        var tab = navId.replace('nav-', '');
        var run = function () {
            var el = document.getElementById(navId);
            if (el && typeof window.switchTab === 'function') {
                window.switchTab(tab, el);
                history.replaceState(null, '', location.pathname);   // 주소는 깔끔하게
                if (go === 'baton') setTimeout(function () {
                    if (typeof window.switchTool === 'function') window.switchTool('baton');
                    else if (typeof window.directGoToolbox === 'function') window.directGoToolbox('baton');
                }, 300);
                // 사진 고르는 창은 손으로 눌러야만 열린다 (바로가기로는 못 연다). 자리만 알려준다.
                if (go === 'photo') setTimeout(function () {
                    if (typeof window.showToast === 'function') window.showToast('맨 위 오늘 칸에서 사진을 담아 주세요');
                }, 700);
                return true;
            }
            return false;
        };
        var n = 0;
        var t = setInterval(function () { if (run() || ++n > 20) clearInterval(t); }, 250);
    } catch (e) {}
})();

async function saveBatonToFirebase(records) {
    /* 부탁 단위로 합쳐서 올린다 (baton.js) — 예전엔 통째로 덮어써서 둘이 같이 만지면 한쪽 것이 지워졌다 */
    if (window.BatonSync) return window.BatonSync.save(records);
    /* ⚠️ 예전엔 setDoc / db 를 전역으로 찾았는데, 이 앱은 window.setDoc 에 담아둔다.
          그래서 조건이 늘 false 가 되어 서버 저장을 통째로 건너뛰었다.
          내 폰 localStorage 만 바뀌고 짝꿍 폰은 그대로였다.
          아빠가 '해결완료' 를 눌러도 엄마 화면에서 안 사라진 이유다. */
    const _db     = window.db     || (typeof db     !== 'undefined' ? db     : null);
    const _setDoc = window.setDoc || (typeof setDoc !== 'undefined' ? setDoc : null);
    const _doc    = window.doc    || (typeof doc    !== 'undefined' ? doc    : null);

    /* ⚠️ 서버 저장이 안 되더라도 내 화면은 반드시 갱신한다.
          예전엔 syncCode 가 없으면 여기서 return 해버려서
          localStorage 저장도, 화면 다시 그리기도 안 됐다. */
    const syncCode = window.getSyncCode ? window.getSyncCode() : null;

    if (_db && _setDoc && _doc && syncCode) {
        try {
            await _setDoc(_doc(_db, "baton_" + syncCode, "status"), { records });
        } catch (e) {
            console.warn('[바통터치] 서버 저장 실패', e);
        }
    } else {
        console.warn('[바통터치] 서버 저장 건너뜀', {
            db: !!_db, setDoc: !!_setDoc, doc: !!_doc, syncCode: syncCode || '없음'
        });
    }

    localStorage.setItem('tosil_baton_records', JSON.stringify(records));
    if (typeof renderBatonTasks === 'function') renderBatonTasks();
    if (typeof window.renderHomeBatonList === 'function') window.renderHomeBatonList();
    if (typeof window.refreshHomeFix === 'function') window.refreshHomeFix();
}

async function addQuickBaton(text) {
    const rewardSelect = document.getElementById('baton-reward');
    const customInput = document.getElementById('baton-reward-custom');
    let reward = "없음";
    if (rewardSelect) {
        if (rewardSelect.value === 'custom' && customInput && customInput.value.trim() !== '') {
            reward = "✨ " + customInput.value.trim();
        } else if (rewardSelect.value !== 'custom') {
            reward = rewardSelect.value;
        }
    }
    await createBatonTask(text, reward);
}

async function addCustomBaton() {
    const input = document.getElementById('baton-text');
    const rewardSelect = document.getElementById('baton-reward');
    const customInput = document.getElementById('baton-reward-custom');
    if (!input || !input.value.trim()) return showToast("부탁할 내용을 적어 주세요");
    
    let reward = "없음";
    if (rewardSelect) {
        if (rewardSelect.value === 'custom' && customInput && customInput.value.trim() !== '') {
            reward = "✨ " + customInput.value.trim();
        } else if (rewardSelect.value !== 'custom') {
            reward = rewardSelect.value;
        }
    }
    await createBatonTask(input.value.trim(), reward);
    
    input.value = '';
    if(rewardSelect) {
        rewardSelect.value = "없음";
        if(customInput) customInput.style.display = 'none';
    }
}

// 💌 바통터치 생성 (토스트 적용 + 🔔 푸시알림 발송)
async function createBatonTask(text, reward) {
    let records = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
    
    /* '퇴근 완료, 이제 내가 볼게요' 는 부탁이 아니라 알림 (빌드 331) — 받은 쪽은 '고마워요' 하나.
       알림은 하나면 된다. 내가 앞서 보낸 것은 새 것으로 바꾼다 */
    const take = /이제 내가 볼게요/.test(text);
    if (take) {
        const me0 = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid : (localStorage.getItem('firebase_uid') || '');
        records = records.filter(r => !(window.batonIsTake(r) && (!r.by || r.by === me0)));
    } else {
        const isDuplicate = records.some(r => r.text === text);
        if (isDuplicate) return showToast("같은 부탁을 이미 보냈어요");
    }

    const now = new Date(), timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        // 누가 보냈는지 남긴다. 이게 없으면 내가 보낸 걸 내가 접수하게 된다.
    const myUid  = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid
                 : (localStorage.getItem('firebase_uid') || '');
    const myRole = localStorage.getItem('user_role') === 'dad' ? '아빠' : '엄마';

    records.unshift({
        id: "baton_" + now.getTime(),
        text, reward, time: timeStr, status: "requested",
        by: myUid, byRole: myRole,
        ...(take ? { kind: 'take' } : {})
    });
    await saveBatonToFirebase(records);
    showToast(take ? "짝꿍 폰에 알렸어요" : "부탁을 보냈어요");

    // 아빠한테 진짜 푸시 알림 쏘기!
    const syncCode = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
    if (syncCode && window.functions && window.httpsCallable) {
        const sendFamilyPush = window.httpsCallable(window.functions, 'sendFamilyPush');
        const roleWord = window.myRoleWord();
        sendFamilyPush({
            syncCode: syncCode,
            /* ⚠️ 내가 보낸 알림이 내 폰에 되돌아오면 안 된다.
                  '내가 부탁해놓고 내가 부탁받는' 꼴이 된다.
                  서버(sendFamilyPush)가 이 uid 는 빼고 보낸다. */
            excludeUid: window.myUid(),
            excludeToken: window.myPushToken(),
            /* \u26a0\ufe0f "[OOO]님이 OOO을 요청합니다" 는 업무 알림 말투다.
                  부부 사이에 쓰는 말이 아니다. 이름을 앞세우지 않는다. */
            title: take ? "\uD83D\uDE4C " + roleWord + "가 이제 아기 본대요" : "\uD83D\uDE4F " + roleWord + "가 부탁할 게 있대요",
            body: text,
            // 알림을 누르면 바통터치로 (제목에 '바통' 이 없어서 sw.js 가 짐작을 못 했다)
            link: "index.html?go=toolbox"
        }).catch(e => console.error("푸시 발송 에러", e));
    }
}

async function acceptBaton(id) {
    let records = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
    const idx = records.findIndex(r => r.id === id);
    if (idx === -1) return;
    records[idx].status = "accepted";
    await saveBatonToFirebase(records);
}

// 💌 바통터치 취소 (모달 적용)
async function cancelBaton(id) {
    /* ⚠️ 받은 사람이 '어려워요' 를 눌러도 "이 부탁을 취소하시겠습니까?" · "부탁을 취소했어요" 가 떴고,
          부탁한 사람은 아무 소식 없이 부탁이 사라졌다. 장볼 거를 보냈는데 아무도 안 사 오는 일이 생긴다.
          받은 사람이 내려놓으면 부탁한 사람 폰에 알린다. */
    const all = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
    const rec = all.find(r => r.id === id);
    if (!rec) return;
    const mine = !rec.by || rec.by === window.myUid();
    const ask = mine ? "보낸 부탁을 지울까요?" : "지금은 어렵다고 알릴까요?";
    showConfirm(ask, async function() {
        let records = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
        records = records.filter(r => r.id !== id);
        await saveBatonToFirebase(records);
        if (mine) return showToast("부탁을 지웠어요");
        showToast((rec.byRole || "짝꿍") + "에게 알렸어요");
        const syncCode = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
        if (syncCode && window.functions && window.httpsCallable) {
            const isShop = rec.kind === 'shop';
            window.httpsCallable(window.functions, 'sendFamilyPush')({
                syncCode: syncCode,
                excludeUid: window.myUid(),
                excludeToken: window.myPushToken(),
                title: isShop ? "🛒 " + window.myRoleWord() + "가 오늘은 장 보기 어렵대요"
                              : "🙏 " + window.myRoleWord() + "가 지금은 어렵대요",
                body: String(rec.text || "").replace(/^🛒\s*장보기\s*—\s*/, "").slice(0, 60),
                link: "index.html?go=baton",
                skipRoles: ['viewer']
            }).catch(e => console.warn("푸시 발송 에러", e));
        }
    }, mine ? "🤔" : "🙏", mine ? "지우기" : "알리기", "#A3958A");
}
window.createBatonTask = createBatonTask;
window.completeBaton = completeBaton;
window.cancelBaton = cancelBaton;

/* 바통 — 언제 보냈는지 · 알림인지 (빌드 331)
   ⚠️ 어제 보낸 부탁도 '17:50' 만 떠서 오늘 것처럼 보였다. 보낸 날이 오늘이 아니면 '어제 17:50' · '12.27 17:50'
   ⚠️ '퇴근 완료, 이제 내가 볼게요' 를 받은 쪽에 '기다리고 있어요 · [어려워요] [제가 할게요]' 가 떴다 — 부탁이 아니라 알림이다.
      새 앱은 kind 'take' 를 달고, 옛 앱이 보낸 것은 글로 알아본다. 하루 지난 알림은 내린다 */
window.batonBorn = function (r) { const m = /(\d{12,})/.exec(String((r && r.id) || '')); return m ? Number(m[1]) : (Number(r && r.at) || 0); };
window.batonWhen = function (r) {
    const t = window.batonBorn(r);
    if (!t) return String((r && r.time) || '');
    const d = new Date(t), now = new Date();
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 86400000);
    const clock = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (diff <= 0) return clock;
    if (diff === 1) return '어제 ' + clock;
    return (d.getMonth() + 1) + '.' + String(d.getDate()).padStart(2, '0') + ' ' + clock;
};
window.batonIsTake = function (r) { return !!r && (r.kind === 'take' || /이제 내가 볼게요/.test(String(r.text || ''))); };
window.batonStale = function (r) { return window.batonIsTake(r) && Date.now() - window.batonBorn(r) > 86400000; };

/* 알림을 받은 쪽 — '고마워요' 를 누르면 내리고 보낸 쪽에 알린다 */
async function thankBaton(id) {
    const all = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
    const rec = all.find(r => r.id === id);
    if (!rec) return;
    await saveBatonToFirebase(all.filter(r => r.id !== id));
    showToast("고맙다고 전했어요");
    const syncCode = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
    if (syncCode && window.functions && window.httpsCallable) {
        window.httpsCallable(window.functions, 'sendFamilyPush')({
            syncCode: syncCode,
            excludeUid: window.myUid(),
            excludeToken: window.myPushToken(),
            title: "\uD83D\uDC9B " + window.myRoleWord() + "가 고맙대요",
            body: String(rec.text || "").slice(0, 60),
            link: "index.html?go=baton",
            skipRoles: ['viewer']
        }).catch(e => console.warn("푸시 발송 에러", e));
    }
}
window.thankBaton = thankBaton;

// ==========================================
// 💌 1. 툴박스용 바통터치 미션 보드 렌더링 (1줄 짤림 방지 + 이모지 완전 삭제)
// ==========================================
function renderBatonTasks() {
    const container = document.getElementById('baton-list-container');
    if (!container) return;
    let records = (JSON.parse(localStorage.getItem('tosil_baton_records')) || []).filter(r => r && !window.batonStale(r));
    
    if (records.length === 0) {
        container.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: center; min-height: 110px; text-align: center; padding: 20px; background: var(--bg-sub); border-radius: 16px; border: 1px dashed var(--border);">
                <div style="font-size: 14px; font-weight: 800; color: var(--text-s); line-height: 1.5;">지금 기다리는 부탁이 없어요</div>
            </div>`;
        return;
    }

    /* ⚠️ 여기만 '요청중 · 미션접수 · 처리중 · 해결완료' 였다 (홈의 받은 부탁 카드는 이미 사람 말로 바뀌었다).
          그리고 내가 보낸 부탁에도 '미션접수' 가 떠서 내 부탁을 내가 받을 수 있었다.
          내가 보낸 건 '보냈어요 · 취소' 만, 받은 건 '제가 할게요 → 다 했어요' 로. */
    const myId = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid : (localStorage.getItem('firebase_uid') || '');
    const chip = (txt, bg, fg, bd) => `<span style="background:${bg} !important; color:${fg} !important; font-size:11.5px; font-weight:900; padding:4px 8px; border-radius:6px; border:1px solid ${bd} !important; white-space:nowrap; display:inline-block; flex-shrink:0;">${txt}</span>`;
    let html = '';
    records.forEach(r => {
        let statusHtml = '';
        let actionBtn = '';
        const mine = !!(r.by && myId && r.by === myId);
        const take = window.batonIsTake(r);
        const sid = /^[\w-]+$/.test(String(r.id || '')) ? r.id : '';
        
        // 🚨 테마 간섭 회피용 RGB 코드 + 이모지 삭제
        if (take) {
            statusHtml = mine ? chip('알렸어요', 'rgb(247, 243, 237)', 'rgb(122, 111, 104)', 'rgb(237, 230, 222)')
                              : chip(window.escapeHTML(String(r.byRole || '짝꿍')) + '가 맡았어요', 'rgb(242, 240, 252)', 'rgb(127, 119, 221)', 'rgb(221, 217, 247)');
            if (!mine) actionBtn = `<button onclick="thankBaton('${sid}')" style="padding:14px; background:rgb(127, 119, 221) !important; color:#FFF !important; border:none; border-radius:12px; font-size:13.5px; font-weight:900; cursor:pointer; flex-shrink:0; white-space:nowrap; box-shadow:0 4px 12px rgba(127,119,221,0.3);">고마워요</button>`;
        } else if (r.status === 'requested') {
            statusHtml = mine ? chip('보냈어요', 'rgb(247, 243, 237)', 'rgb(122, 111, 104)', 'rgb(237, 230, 222)')
                              : chip('기다리고 있어요', 'rgb(255, 240, 241)', 'rgb(214, 74, 90)', 'rgb(255, 227, 227)');
            if (!mine) actionBtn = `<button onclick="acceptBaton('${sid}')" style="padding:14px; background:rgb(127, 119, 221) !important; color:#FFF !important; border:none; border-radius:12px; font-size:13.5px; font-weight:900; cursor:pointer; flex-shrink:0; white-space:nowrap; box-shadow:0 4px 12px rgba(127,119,221,0.3);">제가 할게요</button>`;
        } else if (r.status === 'accepted') {
            statusHtml = chip(mine ? '맡아 줬어요' : '제가 맡았어요', 'rgb(242, 240, 252)', 'rgb(127, 119, 221)', 'rgb(221, 217, 247)');
            if (!mine) actionBtn = `<button onclick="completeBaton('${sid}')" style="padding:14px; background:rgb(160, 119, 34) !important; color:#FFF !important; border:none; border-radius:12px; font-size:13.5px; font-weight:900; cursor:pointer; flex-shrink:0; white-space:nowrap; box-shadow:0 4px 12px rgba(160,119,34,0.28);">다 했어요</button>`;
        }

        // 받은 알림엔 '어려워요' 가 없다 (부탁이 아니다)
        let cancelBtn = (take && !mine) ? '' : `<button onclick="cancelBaton('${sid}')" style="padding:14px; background:var(--bg-sub) !important; color:rgb(139, 149, 161) !important; border:none; border-radius:12px; font-size:13.5px; font-weight:800; cursor:pointer; flex-shrink:0; white-space:nowrap;${actionBtn ? ' margin-right:8px;' : ''}">${mine ? '취소' : '어려워요'}</button>`;
        
        // 보상 텍스트에서 이모지 제거 (✨, 🎁 등 제거)
        let cleanReward = r.reward ? r.reward.replace(/[✨🎁]/g, '').trim() : '';
        /* ⚠️ 보상 칸이 짧다고 보고 폭을 안 막았다 — 띄어쓰기 없는 긴 글(주소 등)이면 오른쪽 단추 밑으로 삐져나갔다. 칸 폭 안에서 줄을 바꾼다.
              보상 · 시각은 짝꿍 폰이 적은 글자라 바꿔 넣는다 (safesync.js 가 받을 때 한 번 닦지만, 그리는 곳도 막는다)
              '보상:' → '약속 ·' — 끝낼 때 '약속한 …, 꼭 받으세요' 와 같은 말 (빌드 331) */
        let rewardHtml = (cleanReward && cleanReward !== "없음") ? `<div style="display:inline-block; max-width:100%; box-sizing:border-box; overflow-wrap:anywhere; margin-top:8px; background:rgb(255, 249, 230) !important; color:rgb(183, 129, 3) !important; font-size:11.5px; font-weight:800; padding:5px 10px; border-radius:8px; border:1px solid rgb(255, 229, 143) !important;">약속 · ${window.escapeHTML(cleanReward)}</div>` : '';

        // 🚨 글자 잘림 방지 (word-break:keep-all, line-height 조절)
        html += `
        <div class="timeline-item" style="background:#FFFFFF; border:1px solid var(--border); padding:16px; border-radius:16px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.01); margin-bottom:8px;">
            <div style="display:flex; align-items:center; gap:12px; flex:1; min-width:0;">
                <div style="flex:1; min-width:0;">
                    <div style="font-size:15px; font-weight:900; color:var(--text-m); margin-bottom:6px; line-height:1.4; word-break:keep-all;">${window.escapeHTML(String(r.text || ''))}</div>
                    <div style="display:flex; align-items:center; gap:6px; font-size:12px; color:var(--text-s); font-weight:600;">
                        ${statusHtml} <span style="margin-left:2px; white-space:nowrap;">${window.escapeHTML(window.batonWhen(r))}</span>
                    </div>
                    ${rewardHtml}
                </div>
            </div>
            <div style="margin-left:12px; display:flex; align-items:center; flex-shrink:0;">
                ${cancelBtn}
                ${actionBtn}
            </div>
        </div>`;
    });
    container.innerHTML = html;
}

window.addQuickBaton = addQuickBaton;
window.addCustomBaton = addCustomBaton;
window.acceptBaton = acceptBaton;
window.completeBaton = completeBaton;
window.cancelBaton = cancelBaton;

// ==========================================
// 🍽️ 8. 이유식 알레르기 체크리스트 엔진
// ==========================================
function renderFoodChecklist() {
    const container = document.getElementById('food-list-container');
    if (!container) return;
    
    let savedFoods = {};
    try { savedFoods = JSON.parse(localStorage.getItem('tosil_food_test')) || {}; } catch (e) { savedFoods = {}; }

    let passedCount = 0;
    let totalCount = 0;
    let html = '';
    
    foodCategories.forEach(cat => {
        html += `<div><div style="font-size:14px; font-weight:800; color:var(--text-m); margin-bottom:10px;">${cat.name}</div><div style="display:flex; flex-wrap:wrap; gap:8px;">`;
        cat.items.forEach(item => {
            totalCount++;
            const status = savedFoods[item] || 0; 
            let btnStyle = "background:#F7F3ED; color:var(--text-s); border:1px solid var(--border);";
            let icon = "⬜ ";
            
            if (status === 1) {
                btnStyle = "background:#FAF4E6; color:#B98A2E; border:1px solid #B98A2E; font-weight:800;";
                icon = "✅ ";
                passedCount++;
            } else if (status === 2) {
                btnStyle = "background:#FFF0F1; color:#D32F2F; border:1px solid #D32F2F; font-weight:800;";
                icon = "🚨 ";
            }

            html += `<button onclick="toggleFoodStatus('${item}')" style="padding:10px 14px; border-radius:12px; font-size:13.5px; cursor:pointer; transition:all 0.2s; ${btnStyle}">${icon}${item}</button>`;
        });
        html += `</div></div>`;
    });

    container.innerHTML = html;
    
    const countEl = document.getElementById('food-passed-count');
    if(countEl) {
        countEl.innerText = passedCount;
        if(countEl.nextElementSibling) countEl.nextElementSibling.innerText = `/${totalCount}`;
    }
}

function toggleFoodStatus(itemName) {
    let savedFoods = JSON.parse(localStorage.getItem('tosil_food_test')) || {};
    let currentStatus = savedFoods[itemName] || 0;
    currentStatus = (currentStatus + 1) % 3;
    savedFoods[itemName] = currentStatus;
    localStorage.setItem('tosil_food_test', JSON.stringify(savedFoods));
    renderFoodChecklist(); 
}

// ==========================================
// 💌 [바통터치] 실시간 감시 엔진 - 오프라인 방어막 추가!
// ==========================================
let batonUnsubscribe = null;
function startBatonRealtimeSync() {
    if (window.BatonSync) return window.BatonSync.listen();   // 서버 것으로 통째로 바꾸지 않고 합친다 (baton.js)
    const syncCode = window.getSyncCode(); if (!syncCode) return;
    const docRef = typeof doc !== 'undefined' && typeof window.db !== 'undefined' ? doc(window.db, "baton_" + syncCode, "status") : null;
    
    if(!docRef) return; 

    if (batonUnsubscribe) batonUnsubscribe();
    if(typeof window.onSnapshot !== 'function') return;

    batonUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (!docSnap.exists()) return;
        const serverData = docSnap.data().records || [];

        /* ⚠️ 예전엔 '서버는 비었는데 내 폰엔 남아있으면' 갱신을 건너뛰었다.
              그런데 그게 바로 짝꿍이 미션을 끝냈을 때의 모습이다.
              끝난 부탁이 내 화면에서 영영 안 사라진 이유. 서버가 정답이다. */
        localStorage.setItem('tosil_baton_records', JSON.stringify(serverData));

        /* ⚠️ 예전엔 툴박스만 다시 그리고 홈은 안 그렸다.
              그래서 알림을 눌러 들어와도 홈은 '지금은 쉬셔도 돼요' 였고,
              새로고침을 해야 부탁이 보였다. 보이는 곳을 전부 다시 그린다. */
        if (typeof renderBatonTasks === 'function') renderBatonTasks();
        if (typeof window.renderHomeBatonList === 'function') window.renderHomeBatonList();
        if (typeof window.refreshHomeFix === 'function') window.refreshHomeFix();
    }, (error) => {
        console.warn("바통터치 실시간 연동 에러 (오프라인 모드)", error);
    }));
}
window.startBatonRealtimeSync = startBatonRealtimeSync;

// ==========================================
// 🚀 런타임 구동 및 실시간 동기화 마스터 마운트
// ==========================================
window.addEventListener('load', () => {    
    // 1. 기본 데이터 및 UI 로드
    loadAllExternalData();    
    renderBabyInfo();    
    loadBabyPhoto();    
    if (typeof window.renderCubes === 'function') window.renderCubes();   // cube.js
    renderBatonTasks();
    updateLedgerUI();
    updateHomeDashboard();
    initDarkMode();
    renderFoodChecklist();    
    if (typeof renderMilestones === 'function') renderMilestones();
    
    // 2. 툴박스 패널 초기화
    const toolboxTab = document.getElementById('tab-toolbox');
    if(toolboxTab) {
        toolboxTab.querySelectorAll('.panel-block').forEach(p => {    
            if(!p.classList.contains('active')) p.style.display = 'none';    
        });
    }
    
    // 3. 버튼 햅틱 및 심부름 버튼 이벤트 바인딩
    document.querySelectorAll('.sym-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const cb = this.previousElementSibling;
            setTimeout(() => {
                if (cb && cb.checked) {
                    this.style.background = 'rgba(127, 119, 221, 0.15)'; this.style.border = '1px solid #7F77DD'; this.style.color = '#7F77DD';
                } else {
                    this.style.background = ''; this.style.border = ''; this.style.color = '';
                }
            }, 10);
        });
    });

    // 🚨 4. 여기서 무차별적으로 실행되던 실시간 동기화(startFeverRealtimeSync 등)를 싹 다 지웠습니다!
    // -> 이제 방이 완전히 생성되고 안전해진 뒤에만 자동으로 켜집니다.
    
    // 5. 상단 연동 배지 최신화
    if (typeof updateSyncBadge === 'function') {
        updateSyncBadge();    
    }
});

// ==========================================
// 👨‍👩‍👧 가족 실시간 연동 모달 컨트롤
// ==========================================
function openFamilySyncModal() {
    const m = document.getElementById('family-sync-modal'); 
    if(m) m.style.display = 'flex';
}

function closeFamilySyncModalForce() {
    const m = document.getElementById('family-sync-modal'); 
    if(m) m.style.display = 'none';
}

function closeFamilySyncModal(e) {
    if (e.target.id === 'family-sync-modal') {
        closeFamilySyncModalForce();
    }
}

window.openFamilySyncModal = openFamilySyncModal;
window.closeFamilySyncModalForce = closeFamilySyncModalForce;
window.closeFamilySyncModal = closeFamilySyncModal;

// ==========================================
// 🔗 상단 연동 상태 배지 업데이트 (감성 200% 패치 🤍)
// ==========================================
window.updateSyncBadge = function() {
    const syncCode = localStorage.getItem('family_sync_code'); 
    const badgeBtn = document.getElementById('sync-badge-btn');
    const badgeText = document.getElementById('sync-status-text');
    const badgeIcon = document.getElementById('sync-status-icon');

    if (!badgeBtn || !badgeText) return; 

    if (syncCode) {
        // ✅ [클라우드 방 활성화 상태]
        badgeBtn.style.background = "#F0EEFB";
        badgeBtn.style.color = "#6A61CE";
        badgeText.innerText = "안심 보관 중"; 
        if(badgeIcon) badgeIcon.innerHTML = '<svg width="15" height="15" aria-hidden="true" style="display:block;"><use href="#bn-cloud"/></svg>';   // ⚠️ 예전 ☁️
        
        badgeBtn.style.pointerEvents = "none"; 
    } else {
        // ❌ [방 없음 상태]
        badgeBtn.style.background = "#FFF0F1";
        badgeBtn.style.color = "#D32F2F";
        badgeText.innerText = "가족 초대하기"; 
        if(badgeIcon) badgeIcon.innerHTML = '<svg width="15" height="15" aria-hidden="true" style="display:block;"><use href="#bn-mail"/></svg>';    // ⚠️ 예전 💌
        
        badgeBtn.style.pointerEvents = "auto"; 
    }
};

// ==========================================
// 💰 [가계부 리스너] 파이어베이스 연동 연결고리 - 오프라인 방어막 추가!
// ==========================================
let ledgerUnsubscribe = null;
function startLedgerRealtimeSync() {
    if (window.Ledger) return window.Ledger.listen();     // 받을 때도 합친다 (ledgersync.js)
    const syncCode = window.getSyncCode(); if (!syncCode) return;
    // 다둥이 — 가계부 수신 경로 분리
    const docRef = typeof doc !== 'undefined' && typeof window.db !== 'undefined' ? doc(window.db, "ledger_" + syncCode + window.currentBabySuffix, "status") : null;
    if(!docRef) return; 

    if (ledgerUnsubscribe) ledgerUnsubscribe();
    if(typeof window.onSnapshot !== 'function') return;

    ledgerUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const serverData = docSnap.data();
            const localData = JSON.parse(localStorage.getItem('tosil_ledger_data')) || {};
            
            // 서버에 내역이 없는데 로컬엔 내역이 있다면 덮어쓰지 않음!
            if ((serverData.history && serverData.history.length > 0) || !localData.history || localData.history.length === 0) {
                 localStorage.setItem('tosil_ledger_data', JSON.stringify(serverData));
            }
        }
        if (typeof updateLedgerUI === 'function') updateLedgerUI();
        if (typeof updateHomeDashboard === 'function') updateHomeDashboard();
    }, (error) => {
        console.warn("가계부 실시간 연동 에러 (오프라인 모드)", error);
   }));
}
window.startLedgerRealtimeSync = startLedgerRealtimeSync;

// ==========================================
// 💡 스마트 홈 배너 엔진 (알람 끄기 + 예쁜 ✕ 버튼 장착)
// ==========================================
window.dismissSmartBanner = function(bannerType) {
    // 오늘 날짜를 기억해서 내일 00시가 되면 다시 뜨게 만듭니다!
    localStorage.setItem('tosil_dismiss_banner_' + bannerType, new Date().toDateString());
    window.updateSmartBanner();
    window.showToast("오늘은 이 알림을 다시 띄우지 않을게요");
};

function updateSmartBanner() {
    /* ⚠️ 이 배너를 담던 #smart-banner-container 는 홈에서 빠졌다. 지금은 아무것도 그리지 않는다.
          받은 부탁 → '바통터치 · 받은 부탁' (renderHomeBatonList) · 예방접종 → home-vaccine-card · 도약기 → 사진 카드 배지.
          다시 살릴 거면 예방접종 카드는 플레이 앱에서 숨겨야 한다 (playlite). */
    const container = document.getElementById('smart-banner-container');
    if(!container) return;

    // 돌봄 도우미 모드에서는 맞춤 알림을 띄우지 않는다
    if (localStorage.getItem('user_role') === 'senior') {
        container.style.display = 'none';
        return;
    }

    container.style.setProperty('border', 'none', 'important');
    container.style.setProperty('background', 'transparent', 'important');
    container.style.setProperty('box-shadow', 'none', 'important');

    const babyName = localStorage.getItem('tosil_babyName') || '우리 아기';
    const todayStr = new Date().toDateString();
    const isDismissed = (type) => localStorage.getItem('tosil_dismiss_banner_' + type) === todayStr;

    // 카드 한 장을 찍어내는 틀. 왼쪽 세로선 하나로만 성격을 구분한다.
    const card = (opt) => `
        <div onclick="${opt.action}" style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:22px 20px 20px 22px; margin-bottom:12px; cursor:pointer; position:relative; overflow:hidden; box-shadow:0 4px 14px rgba(0,0,0,0.03);">
            <div style="position:absolute; top:0; left:0; width:3px; height:100%; background:${opt.accent};"></div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <div style="font-size:11px; font-weight:800; color:var(--text-sub); letter-spacing:2px;">${opt.label}</div>
                <div onclick="event.stopPropagation(); window.dismissSmartBanner('${opt.key}');" style="font-size:12px; font-weight:600; color:var(--text-sub); padding:2px 6px;">닫기</div>
            </div>
            <div class="serif-display" style="font-size:19px; font-weight:700; line-height:1.5; color:var(--text-title); margin-bottom:10px; word-break:keep-all;">${opt.head}</div>
            <div style="font-size:13.5px; font-weight:500; color:var(--text-s); line-height:1.6; word-break:keep-all;">${opt.body}</div>
            ${opt.cta ? `<div style="font-size:12.5px; font-weight:700; color:${opt.accent}; margin-top:14px;">${opt.cta} ›</div>` : ''}
        </div>`;

    let cards = [];

    // 1. 짝꿍이 보낸 부탁 — 가장 급한 것이라 맨 위
    /* ⚠️ 내가 보낸 부탁에도 'SOS 짝꿍이 손을 내밀었어요 · 미션 받으러 가기' 가 떴다.
          장볼 거를 남편에게 보낸 엄마 홈 맨 위에 자기가 보낸 장보기가 'SOS' 로 올라왔다.
          받은 것만, 누가 보냈는지 사람 말로. */
    const batonRecords = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
    const myBatonUid = (typeof window.myUid === 'function') ? window.myUid() : (localStorage.getItem('firebase_uid') || '');
    const urgentBaton = batonRecords.find(r => r.status === 'requested' && (!r.by || r.by !== myBatonUid));
    if (urgentBaton && !isDismissed('baton')) {
        const who = (urgentBaton.byRole === '아빠' || urgentBaton.byRole === '엄마') ? urgentBaton.byRole + '가' : '짝꿍이';
        const isShop = urgentBaton.kind === 'shop' && Array.isArray(urgentBaton.items) && urgentBaton.items.length;
        const esc = (t) => (typeof window.escapeHTML === 'function' ? window.escapeHTML(String(t || '')) : String(t || ''));
        cards.push(card({
            key: 'baton',
            accent: '#7F77DD',
            label: isShop ? '장보기' : '부탁',
            head: isShop ? who + ' 장 볼 거를 보냈어요' : who + ' 부탁을 보냈어요',
            body: isShop
                ? esc(urgentBaton.items.slice(0, 3).map(x => String(x).replace(/\s*\(.*\)\s*$/, '')).join(' · ') + (urgentBaton.items.length > 3 ? ' 외 ' + (urgentBaton.items.length - 3) + '가지' : ''))
                : '"' + esc(urgentBaton.text) + '"',
            cta: '바통터치에서 보기',
            action: "switchTab('toolbox', document.getElementById('nav-toolbox')); setTimeout(() =&gt; switchTool('baton'), 50);"
        }));
    }

    try {
        const savedBaby = localStorage.getItem('tosil_baby');
        if (savedBaby) {
            const data = JSON.parse(savedBaby);
            const diffDays = Math.ceil((new Date() - new Date(data.birth)) / (1000 * 60 * 60 * 24));
            const weekAge = Math.floor(diffDays / 7);
            const monthAge = Math.floor(diffDays / 30.436875);

            // 2. 도약기 — 부모의 자책을 덜어주는 정보
            /* ⚠️ 끝 주 앞뒤 한 주만 봐서 책과 달랐고(playdata.js 머리말), 어느 날이든 '한가운데예요' 였다.
                  '아기가 자라느라 그런 거예요' 는 열 · 아픔을 덮을 수 있는 단정이라 뺐다. 몇 번째인지 · 언제까지인지를 말한다.
                  나이는 태어난 날(이른둥이는 예정일)부터 — 홈 딱지 · 설명 창과 같은 셈 (leapDays) */
            const la = (typeof window.leapAt === 'function' && typeof window.leapDays === 'function') ? window.leapAt(window.leapDays()) : null;
            if (typeof wwList !== 'undefined') {
                const curWW = la && la.cur;
                if (curWW && !isDismissed('wonderweek')) {
                    const who = (typeof window.babyCall === 'function') ? window.babyCall('가') : babyName + '가';
                    cards.push(card({
                        key: 'wonderweek',
                        accent: '#EF9F27',
                        label: '도약기',
                        head: who + ' ' + curWW.n + '번째 도약기를 지나고 있어요',
                        body: '보채고 잠을 설치기 쉬운 때로 꼽혀요. 책에선 ' + window.leapWeek(curWW.e) + ' 무렵까지, 앞으로 ' + (la.left >= 14 ? Math.round(la.left / 7) + '주' : la.left + '일') + '쯤이에요.',
                        cta: '도약기 자세히 보기',
                        action: "switchTab('toolbox', document.getElementById('nav-toolbox')); setTimeout(() =&gt; switchTool('growth'), 50);"
                    }));
                }
            }

            // 3. 예방접종 — 놓칠까 봐 늘 불안한 것
            if (typeof vaccineData !== 'undefined') {
                const curVac = vaccineData.find(v => monthAge === v.maxMonth);
                if (curVac && !isDismissed('vaccine')) {
                    cards.push(card({
                        key: 'vaccine',
                        accent: '#5DCAA5',
                        label: '이번 달 접종',
                        head: '접종할 때가 됐어요',
                        body: curVac.desc,
                        cta: '접종 일정 확인',
                        action: "switchTab('toolbox', document.getElementById('nav-toolbox')); setTimeout(() =&gt; switchTool('growth'), 50);"
                    }));
                }
            }
        }
    } catch(e) {}

    // 큐브 재고 알림은 냉장고 얘기라 홈에서 빼고 툴박스에서만 다룬다

    if (cards.length > 0) {
        container.innerHTML = cards.join('');
        container.style.display = 'block';
    } else {
        container.innerHTML = '';
        container.style.display = 'none';
    }
}
window.updateSmartBanner = updateSmartBanner; // 명시적 등록

// ==========================================
// 👨‍⚕️ 소아과 진료 브리핑 리포트 엔진 (영유아 검진 + 아플 때 통합 지원)
// ==========================================
window.openPediatricianReport = function() {
    let records = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    
    // 🚨 기존 "기록 없으면 튕겨내는 로직" 완전 삭제! 건강해도 검진용으로 쓸 수 있게 엽니다.
    
    let weight = localStorage.getItem('tosil_latest_weight') || '';
    let height = localStorage.getItem('tosil_latest_height') || ''; // 키 데이터도 가져옴
    
    let recordHtml = '';
    if (records.length === 0) {
        recordHtml = `
            <div style="background: #FAF4E6; border: 1px dashed #B98A2E; border-radius: 12px; padding: 20px; text-align: center;">
                <div style="font-size: 14px; font-weight: 800; color: #B98A2E; margin-bottom: 4px;">최근에 적은 열 · 해열제 기록이 없어요</div>
                <div style="font-size: 12px; font-weight: 600; color: #A07722;">영유아 검진 · 예방접종 때도 이 한 장을 보여 드리면 돼요</div>
            </div>
        `;
    } else {
        recordHtml = '<div class="box-sub" style="max-height: 200px; overflow-y: auto; padding:16px; border-radius:12px; border:1px solid var(--border); display:flex; flex-direction:column; gap:12px;">';
        records.slice(0, 10).forEach(r => {
            let pillText = '<span style="color:#A3958A; font-weight:700;">약 안 먹음</span>';
            if (r.type === 'red') pillText = '<span style="color:#FF4B2B; font-weight:900;"><span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#E0524F; margin-right:6px; vertical-align:1px;"></span>아세트 (빨강)</span>';
            else if (r.type === 'blue') pillText = '<span style="color:#7F77DD; font-weight:900;"><span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#4E7BD9; margin-right:6px; vertical-align:1px;"></span>이부/덱시 (파랑)</span>';
            
            let tempStyle = r.temp >= 38.0 ? 'color:#E32636; font-weight:900; font-size:16px;' : 'color:var(--text-m); font-weight:800; font-size:15px;';
            
            recordHtml += `
                <div style="border-bottom:1px dashed var(--border); padding-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                        <span style="color:var(--text-s); font-weight:800; font-size:13px;">⏱️ ${r.time}</span>
                        <span style="${tempStyle}">${r.temp}℃</span>
                    </div>
                    <div style="font-size:13px;">${pillText}</div>
                </div>
            `;
        });
        recordHtml += '</div>';
    }

    const body = document.getElementById('modal-dynamic-body');
    if(!body) return;

    /* ⚠️ '의사 선생님께 보여드릴 자료를 선택하세요 · 최근 발열 및 투약 기록이 없습니다 · A4 종합 건강 리포트 발급' —
          앱의 다른 말과 달리 딱딱한 안내문 말투였고, 칸마다 그림 글자가 붙어 있었다. 고를 것도 없는데 '선택하세요' 였다 */
    body.innerHTML = `
        <div style="text-align: center; margin-bottom: 24px;">
            <h3 style="margin: 0 0 8px 0; font-size: 18px; font-weight: 900; color: var(--text-m);">소아과 진료 브리핑</h3>
            <p style="margin: 0; font-size: 13px; font-weight: 600; color: var(--text-s); line-height: 1.5; word-break: keep-all;">
                진료실에서 선생님께 보여 드리기 좋게 한 장으로 모아요
            </p>
        </div>
        
        <!-- 🚨 병원 체중계 앞에서 바로 적을 수 있는 실시간 입력칸! -->
        <div style="background: var(--bg-sub); border-radius: 16px; padding: 16px; margin-bottom: 20px; border: 1px solid var(--border);">
            <div style="font-size: 12px; font-weight: 800; color: var(--text-m); margin-bottom: 12px;">오늘 병원에서 잰 키 · 몸무게 <span style="font-weight: 600; color: var(--text-sub);">(안 적어도 돼요)</span></div>
            <div style="display: flex; gap: 10px;">
                <div style="flex: 1; display: flex; align-items: center; background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px; padding: 0 12px;">
                    <span style="font-size: 12px; color: var(--text-s); font-weight: 700; width: 40px;">몸무게</span>
                    <input type="number" id="report-weight-input" value="${window.escapeHTML(String(weight))}" placeholder="0.0" step="0.1" style="flex: 1; width: 100%; border: none; outline: none; background: transparent; padding: 12px 0; font-size: 15px; font-weight: 900; color: var(--text-m); text-align: right;">
                    <span style="font-size: 13px; font-weight: 800; color: var(--text-m); margin-left: 4px;">kg</span>
                </div>
                <div style="flex: 1; display: flex; align-items: center; background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px; padding: 0 12px;">
                    <span style="font-size: 12px; color: var(--text-s); font-weight: 700; width: 30px;">키</span>
                    <input type="number" id="report-height-input" value="${window.escapeHTML(String(height))}" placeholder="0.0" step="0.1" style="flex: 1; width: 100%; border: none; outline: none; background: transparent; padding: 12px 0; font-size: 15px; font-weight: 900; color: var(--text-m); text-align: right;">
                    <span style="font-size: 13px; font-weight: 800; color: var(--text-m); margin-left: 4px;">cm</span>
                </div>
            </div>
        </div>

        <div class="box-main" style="border: 1px solid var(--border); border-radius: 16px; padding: 18px 20px; margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
            <div style="font-size: 13px; font-weight: 800; color: var(--text-s); margin-bottom: 12px;">최근 열 · 해열제 기록</div>
            ${recordHtml}
        </div>

        <div style="display: flex; flex-direction: column; gap: 10px;">
            <button onclick="window.downloadPediatricianPDF()" style="width: 100%; padding: 16px; border-radius: 16px; background: linear-gradient(135deg, #7F77DD 0%, #6A61CE 100%); color: #FFF; font-weight: 900; font-size: 15px; border: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 6px 16px rgba(124, 58, 237, 0.25);">
                <div style="display:flex; align-items:center; gap:8px;">
                    A4 한 장으로 받기
                </div>
                ${(() => {
                    // ⚠️ 'PREMIUM' 이었다. 무료로도 한 장은 받을 수 있는데 그 말이 없었다 (downloadPediatricianPDF)
                    if (window.isPremiumUser && window.isPremiumUser()) return '';
                    const first = localStorage.getItem('tosil_trial_report') !== 'used';
                    return '<span style="background: rgba(255,255,255,0.22); color: #FFF; padding: 4px 8px; border-radius: 8px; font-size: 10px; font-weight: 800; white-space: nowrap;">' + (first ? '처음 한 장 무료' : 'PLUS') + '</span>';
                })()}
            </button>
            
            <button onclick="window.copySymptomMemo()" style="width: 100%; padding: 16px; border-radius: 16px; background: var(--bg-sub); color: #7A6F68; font-weight: 800; font-size: 14.5px; border: 1px solid var(--border); cursor: pointer;">
                글로 요약만 복사하기
            </button>
        </div>
        <div style="height: 20px; width: 100%;"></div>
    `;

    const modalWrap = document.getElementById('premium-modal');
    if(modalWrap) modalWrap.style.display = 'flex';
};

// 무료용 텍스트 복사 (건강할 때도 복사되도록 방어막 해제)
window.copySymptomMemo = function() {
    let records = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    const wInput = document.getElementById('report-weight-input');
    const hInput = document.getElementById('report-height-input');
    let weight = wInput && wInput.value ? wInput.value : (localStorage.getItem('tosil_latest_weight') || '미입력');
    let height = hInput && hInput.value ? hInput.value : (localStorage.getItem('tosil_latest_height') || '미입력');
    
    // 몸무게 저장 동기화
    if(wInput && wInput.value) localStorage.setItem('tosil_latest_weight', wInput.value);
    if(hInput && hInput.value) localStorage.setItem('tosil_latest_height', hInput.value);

    let text = `[영유아 브리핑]\n- 체중: ${weight}kg\n- 키: ${height}cm\n`;
    
    if(records.length > 0) {
        let latest = records[0];
        let pillName = latest.type === 'red' ? '아세트아미노펜' : '이부프로펜';
        let symp = (latest.symptoms && latest.symptoms.length > 0) ? window.feverSym(latest.symptoms) : '특이증상 없음';
        text += `- 최근 체온: ${latest.temp}도\n- 복용: ${pillName}\n- 증상: ${symp}`;
    } else {
        text += `- 최근 발열 및 특이사항 없음 (건강함)`;
    }
    
    navigator.clipboard.writeText(text).then(() => {
        window.showToast("진료 메모를 복사했어요. 진료실에서 보여 주세요");
    });
};

// ==========================================
// 📱 원터치 육아 트래커 엔진 (바텀시트 + 대시보드 완벽 통합본)
// ==========================================
window.trackerState = { type: '', subType: '', status: '', dateOffset: 0 }; // dateOffset — 어제 / 오늘
window.editingTrackerId = null;

// 어제/오늘 토글 스위치 엔진
window.setTrackerDateOffset = function(offset) {
    window.trackerState.dateOffset = offset;
    
    const btnToday = document.getElementById('btn-date-today');
    const btnYest = document.getElementById('btn-date-yest');
    
    if(!btnToday || !btnYest) return;
    
    // 📱 진동 피드백
    if (navigator.vibrate) navigator.vibrate(10);
    
    //  스위치 UI 변경
    if (offset === 0) {
        btnToday.style.background = '#FFF';
        btnToday.style.color = '#4A413C';
        btnToday.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        btnToday.style.fontWeight = '900';
        
        btnYest.style.background = 'transparent';
        btnYest.style.color = '#A3958A';
        btnYest.style.boxShadow = 'none';
        btnYest.style.fontWeight = '800';
    } else {
        btnYest.style.background = '#FFF';
        btnYest.style.color = '#4A413C';
        btnYest.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        btnYest.style.fontWeight = '900';
        
        btnToday.style.background = 'transparent';
        btnToday.style.color = '#A3958A';
        btnToday.style.boxShadow = 'none';
        btnToday.style.fontWeight = '800';
    }
};

// ==========================================
// 📱 원터치 육아 트래커 엔진 (타이머 & 투약 랜덤 팁 패치)
// ==========================================
window.openTrackerSheet = function(type, editId = null, preSelect = null) {
    window.editingTrackerId = (typeof editId === 'string') ? editId : null;
    window.trackerState.type = type; 
    window.trackerState.subType = ''; 
    window.trackerState.status = '';
    
    // 타이머 켤 때마다 초기화
    if(window.breastTimerInterval) clearInterval(window.breastTimerInterval);
    window.breastIsRunning = false;

    const overlay = document.getElementById('tracker-sheet-overlay');
    const content = document.getElementById('tracker-sheet-content');
    const title = document.getElementById('tracker-sheet-title');
    const body = document.getElementById('tracker-sheet-body');
    const saveBtn = document.getElementById('btn-tracker-save');
    if (!overlay || !content) return;

    content.style.backgroundColor = 'var(--bg-card)';
    if(title) title.style.color = 'var(--text-m)';
    if(saveBtn) { saveBtn.style.backgroundColor = 'var(--primary)'; saveBtn.style.color = '#FFF'; saveBtn.style.border = 'none'; }

    /* ⚠️ 85vh 로 묶여 있어서 작은 폰(갤럭시 S23 · 아이폰 SE · 사파리)에선 먹은 양 · 모유 시간 칸이 창 아래에 숨었다.
          보이는 화면(dvh)에서 위로 72px 만 남기고 다 쓴다. dvh 를 모르는 옛 브라우저는 85vh 그대로 */
    content.style.maxHeight = '85vh';
    content.style.maxHeight = 'calc(100dvh - 72px)';
    content.style.display = 'flex';
    content.style.flexDirection = 'column';
    body.style.overflowY = 'auto';
    body.style.flex = '1';
    body.style.paddingBottom = '12px'; 

    overlay.style.display = 'block'; 
    setTimeout(() => { content.style.transform = 'translateY(0)'; }, 10);

    const now = new Date();
    const currentTimeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    let targetTime = currentTimeStr;
    
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    let displayDateStr = `${year}-${month}-${day}`;

    let pastDateBadgeHtml = '';

    if (window.editingTrackerId) {
        let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
        let recordToEdit = records.find(r => r.id === window.editingTrackerId);
        if (recordToEdit) {
            targetTime = recordToEdit.time;
            const recDate = new Date(recordToEdit.timestamp);
            const eYear = recDate.getFullYear();
            const eMonth = String(recDate.getMonth() + 1).padStart(2, '0');
            const eDay = String(recDate.getDate()).padStart(2, '0');
            displayDateStr = `${eYear}-${eMonth}-${eDay}`;
            
            pastDateBadgeHtml = `
                <div style="display:flex; justify-content:center; margin-bottom:16px;">
                    <div style="background:#F7F3ED; color:#7A6F68; font-size:12px; font-weight:800; padding:6px 16px; border-radius:20px; border:1px solid #EDE6DE;">
                        🗓️ ${recDate.getMonth() + 1}월 ${recDate.getDate()}일 기록 수정 중
                    </div>
                </div>
            `;
        }
    }

    // 안드로이드에서 날짜가 하루 밀리는 걸 막는다. 연도는 빼고 월 · 일 · 시 · 분을 한 줄에 둔다
    let selectedD = new Date(displayDateStr);
    let todayD = new Date();
    let isToday = selectedD.toDateString() === todayD.toDateString();
    let initialDateText = isToday ? '오늘' : String(selectedD.getMonth()+1).padStart(2,'0') + '.' + String(selectedD.getDate()).padStart(2,'0');
    let initialDateColor = isToday ? '#7F77DD' : 'var(--text-m)';

    // 날짜와 시간을 바퀴 네 개(월 · 일 · 시 · 분)로 고른다
    const baseTimeInputHtml = `
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="font-size:12.5px; font-weight:800; color:var(--text-s); margin-bottom:12px;">언제였나요 <span style="font-weight:600; color:var(--text-sub);">· 위아래로 밀어서 바꿔요</span></div>
            <style>
                .drum-picker::-webkit-scrollbar { display: none; }
                .drum-picker { -ms-overflow-style: none; scrollbar-width: none; }
                /* 💡 비활성 숫자는 작고 연하게, 선택된 숫자는 크고 진하게 확실한 대비 주기 */
                .drum-item { height: 44px; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; color: #C4B5A9; transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1); box-sizing: border-box; }
                .drum-item.active { font-size: 24px; font-weight: 900; color: var(--text-m); }
                /* ⚠️ 바퀴 하나가 36px 띠였다. 손가락이 그 띠를 조금만 벗어나도(월 · 일 글자 · 빈칸) 아무것도 안 움직였다.
                      '스크롤이 잘 안 된다' 는 말의 원인. 이제 바퀴 네 개가 상자를 4등분해서 어디를 쓸어도 그 자리 바퀴가 돈다.
                      글자(월 · 일 · :)와 가운데 선은 바퀴 위에 얹기만 한다(손가락이 통과한다). */
                .tw-cell { flex: 1; min-width: 0; position: relative; height: 100%; }
                .tw-cell .drum-picker { height: 100%; width: 100%; overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain; }
                .tw-unit { position: absolute; top: 50%; right: 8px; transform: translateY(-50%); font-size: 14px; font-weight: 800; color: var(--text-m); pointer-events: none; }
                .tw-date .drum-item { justify-content: flex-end; padding-right: 28px; }
                .tw-hour .drum-item { justify-content: flex-end; padding-right: 14px; }
                .tw-min .drum-item { justify-content: flex-start; padding-left: 14px; }
            </style>
            
            <div style="display:flex; justify-content:center; align-items:center; height: 140px; position:relative; overflow:hidden; background:var(--bg-sub); border-radius:20px; box-shadow:inset 0 2px 6px rgba(0,0,0,0.02);">
                
                <!-- 선택 영역 파란색 하이라이트 박스 -->
                <div style="position:absolute; top:50%; left:12px; right:12px; height:44px; transform:translateY(-50%); background:rgba(127, 119, 221, 0.08); border-radius:12px; pointer-events:none; border: 1px solid rgba(127, 119, 221, 0.15);"></div>

                <!-- 바퀴 넷이 4등분: 월 · 일 | 시 : 분 -->
                <div style="display: flex; width: 100%; height: 100%; z-index: 1; position: relative;">
                    <div class="tw-cell tw-date"><div id="picker-month" class="drum-picker"></div><span class="tw-unit">월</span></div>
                    <div class="tw-cell tw-date"><div id="picker-day" class="drum-picker"></div><span class="tw-unit">일</span></div>
                    <div class="tw-cell tw-hour"><div id="picker-hour" class="drum-picker"></div></div>
                    <div class="tw-cell tw-min"><div id="picker-minute" class="drum-picker"></div></div>
                    <!-- 가운데 선 · 시:분 사이 쌍점 (손가락은 통과) -->
                    <div style="position:absolute; left:50%; top:50%; width:2px; height:24px; transform:translate(-50%,-50%); background:var(--border); border-radius:1px; opacity:0.6; pointer-events:none;"></div>
                    <div style="position:absolute; left:75%; top:50%; transform:translate(-50%,-55%); font-size:22px; font-weight:900; color:var(--text-m); pointer-events:none;">:</div>
                </div>
            </div>
            
            <!-- 백그라운드 데이터 저장용 -->
            <input type="hidden" id="v-tracker-year" value="${new Date(displayDateStr).getFullYear()}">
            <input type="hidden" id="v-tracker-custom-date" value="${displayDateStr}">
            <input type="hidden" id="v-tracker-time" value="${targetTime}">
        </div>
    `;

    if (type === 'feed') {
        title.innerHTML = '맘마 기록하기';
        
        // 수유를 누르고 시작했으면 스와이프(드럼)를 아예 숨기고 깔끔하게 띄웁니다!
        /* ⚠️ 모유 타이머는 '양쪽 12분' 처럼 합계만 남았다. 왼쪽 몇 분 · 오른쪽 몇 분을 따로 보거나
              먹이다가 쪽을 바꿀 길이 없었다 (빌드 235 · 중간 점검 — 다른 앱에서 넘어온 엄마가 제일 먼저 견주는 곳).
              이제 두 칸이 따로 잰다. 지금 먹이는 쪽 칸의 시계가 돌고, 반대쪽 칸을 누르면 그쪽으로 바뀐다.
              '양쪽 다' 로 시작하면 처음엔 합계만 잰다 — 한 쪽을 누르면 그때부터 따로 (그 앞 시간은 누른 쪽 몫).
              시계는 1초마다 breastPaint 가 고친다 (창이 닫히면 멈춘다) */
        if (localStorage.getItem('tosil_breast_start')) {
            const startMs = parseInt(localStorage.getItem('tosil_breast_start'));
            const startD = new Date(startMs);
            const startStr = `${String(startD.getHours()).padStart(2,'0')}:${String(startD.getMinutes()).padStart(2,'0')}`;
            const sideBtn = (s, word) => `
                <button type="button" id="nt-side-${s}" onclick="window.breastSwitch('${s}')" aria-pressed="false" style="flex:1; padding:16px 8px 14px; border-radius:18px; border:2px solid var(--border); background:var(--bg-sub); cursor:pointer; font-family:inherit; transition:0.15s;">
                    <div class="nt-word" style="font-size:14px; font-weight:800; color:var(--text-s);">${word}</div>
                    <div id="nt-${s}" style="font-size:26px; font-weight:900; color:var(--text-m); font-variant-numeric:tabular-nums; margin-top:4px; letter-spacing:0.5px;">0:00</div>
                </button>`;

            body.innerHTML = `
                <div style="text-align:center; margin:4px 0 18px;">
                    <div style="display:flex; justify-content:center; margin-bottom:6px; animation: pulseSOS 1.5s infinite;">${bnIco('breast', 44)}</div>
                    <div style="font-size:13px; font-weight:800; color:var(--text-s);">${startStr}에 시작 · 모유 먹이는 중</div>
                    <div id="nt-total" style="font-size:46px; font-weight:900; color:var(--text-m); letter-spacing:1px; font-variant-numeric:tabular-nums; line-height:1.2; margin-top:4px;">0:00</div>
                </div>
                <div style="display:flex; gap:10px;">${sideBtn('L', '왼쪽')}${sideBtn('R', '오른쪽')}</div>
                <div id="nt-hint" style="text-align:center; font-size:12.5px; font-weight:700; color:var(--text-sub, #A3958A); margin:12px 0 20px; line-height:1.5; word-break:keep-all;"></div>
                <button type="button" class="btn-main" onclick="window.stopBreastTimer()" style="width:100%; margin:0; padding:16px; background:var(--btn-main, #4A413C) !important; color:#FFFFFF !important; border:none !important; border-radius:16px; font-size:16px; font-weight:900; cursor:pointer;">
                    방금 다 먹였어요
                </button>
                <button type="button" onclick="window.cancelBreastTimer()" style="width:100%; margin-top:8px; padding:14px; background:transparent; color:#A3958A; border:none; border-radius:16px; font-size:14px; font-weight:800; cursor:pointer;">
                    기록 취소
                </button>
            `;
            if (saveBtn) saveBtn.style.display = 'none'; // 기본 저장 버튼 강제 숨김
            if (typeof window.breastPaint === 'function') window.breastPaint();
            return; 
        }

        let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
        
        let feedRecords = records.filter(r => r.type === 'feed' && r.subType !== '모유' && r.subType !== '이유식' && r.amount > 0);
        let uniqueAmounts = [];
        for (let r of feedRecords) {
            if (!uniqueAmounts.includes(r.amount)) uniqueAmounts.push(r.amount);
            if (uniqueAmounts.length >= 2) break;
        }

        let quickButtonsHtml = '';
        if (uniqueAmounts.length > 0) {
            uniqueAmounts.forEach(amt => {
                // 🚨 파란색 ➔ 보라색으로 변경 완료!
                quickButtonsHtml += `<button type="button" class="quick-btn active" onclick="window.setFeedAmount(${amt})" style="flex-shrink: 0; padding: 10px 14px; background: rgba(127, 119, 221, 0.15); color: var(--primary); border: none; border-radius: 12px; font-weight: 900; font-size: 13.5px; cursor: pointer;">${amt}ml</button>`;
            });
        }
        /* ⚠️ 젖병 기록이 하나도 없으면 '🍼 160ml' 단추가 대신 떴다. 막 태어난 아기(한 번에 60ml 안팎)의 첫 기록에도 160 이었다.
              이 단추는 '우리 집이 늘 먹이던 양' 이다. 그 집 기록이 생기기 전에는 숫자를 내밀지 않는다 */

        let foodRecords = records.filter(r => r.type === 'feed' && r.subType === '이유식' && r.amount > 0);
        let recentFoodAmount = foodRecords.length > 0 ? foodRecords[0].amount : 60;
        let foodQuickHtml = foodRecords.length > 0
            ? `<button type="button" class="quick-btn active" onclick="window.adjustFoodAmount(${recentFoodAmount} - parseInt(document.getElementById('v-food-amount').value||0))" style="flex-shrink: 0; padding: 10px 14px; background: #FAF4E6; color: #B98A2E; border: none; border-radius: 12px; font-weight: 900; font-size: 13.5px; cursor: pointer;">늘 먹던 ${recentFoodAmount}g</button>`
            : '';

        let milkHtml = `
            <div id="milk-input-area" style="margin-top: 10px;">
                <div style="display: flex; gap: 8px; margin-bottom: 24px;">
                    <button class="btn-main" onclick="window.selectTrackerBtn(this, 'feed')" style="flex: 1; display: flex; align-items: center; justify-content: center; background: var(--bg-sub); color: #A3958A; border: none; margin:0; transition:0.2s; padding: 16px 0; border-radius: 16px; font-weight: 700; font-size: 14.5px;">${bnIco('bottle', 18, 1)}분유/유축</button>
                    <button class="btn-main" onclick="window.selectTrackerBtn(this, 'feed')" style="flex: 1; display: flex; align-items: center; justify-content: center; background: var(--bg-sub); color: #A3958A; border: none; margin:0; transition:0.2s; padding: 16px 0; border-radius: 16px; font-weight: 700; font-size: 14.5px;">${bnIco('breast', 18, 1)}모유 직수</button>
                </div>

                <div id="feed-ml-area" style="text-align: center; margin-bottom: 20px;">
                    <!-- 젖병에 든 것 — 유축한 모유를 먹여도 전부 '분유' 로 남았다 (유축 칸은 장부 · 저장 단추에는 있었는데 고를 곳이 없었다) -->
                    <div id="bottle-kind" role="group" aria-label="젖병에 든 것" style="display: inline-flex; gap: 4px; padding: 3px; background: var(--bg-sub); border-radius: 12px; margin-bottom: 10px;">
                        <button type="button" data-bk="분유" aria-pressed="true" onclick="window.pickBottleKind('분유')" style="border: none; font-family: inherit; cursor: pointer; padding: 6px 18px; border-radius: 9px; font-size: 13px; font-weight: 900; background: rgba(127, 119, 221, 0.15); color: var(--primary);">분유</button>
                        <button type="button" data-bk="유축" aria-pressed="false" onclick="window.pickBottleKind('유축')" style="border: none; font-family: inherit; cursor: pointer; padding: 6px 18px; border-radius: 9px; font-size: 13px; font-weight: 700; background: transparent; color: #A3958A;">유축</button>
                    </div>
                    <div style="display: flex; justify-content: center; align-items: baseline; gap: 4px; margin-bottom: 16px;">
                        <input type="number" id="v-feed-amount" placeholder="${uniqueAmounts[0] || 0}" class="feed-amt-input" style="font-size: 46px; font-weight: 900; color: var(--text-m); border: none; outline: none; background: transparent; text-align: center; width: 130px; padding: 0; margin: 0; transition: 0.3s;">
                        <span style="font-size: 17px; font-weight: 800; color: var(--text-s);">ml</span>
                    </div>
                    <div style="display: flex; justify-content: center; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none;">
                        ${quickButtonsHtml}
                        ${quickButtonsHtml ? '<div style="width: 1px; background: var(--border); margin: 0 4px;"></div>' : ''}
                        <!-- ⚠️ '+10 · -10' 순서였다. 빼기가 왼쪽 · 더하기가 오른쪽 (이유식 칸도 같게) -->
                        <button type="button" onclick="window.adjustFeedAmount(-10)" style="flex-shrink: 0; padding: 10px 14px; background: var(--bg-sub); color: var(--text-m); border: none; border-radius: 12px; font-weight: 900; font-size: 13.5px; cursor: pointer;">−10</button>
                        <button type="button" onclick="window.adjustFeedAmount(10)" style="flex-shrink: 0; padding: 10px 14px; background: var(--bg-sub); color: var(--text-m); border: none; border-radius: 12px; font-weight: 900; font-size: 13.5px; cursor: pointer;">+10</button>
                    </div>
                </div>

                <!-- 🚨 모유 직수 (백그라운드 타이머 연동) -->
                <div id="feed-breast-area" style="display: none; margin-bottom: 20px;">
                    <div style="font-size: 13px; font-weight: 800; color: var(--text-s); margin-bottom: 12px; text-align:center;">어느 쪽으로 먹였나요</div>
                    <div style="display: flex; justify-content: center; gap: 8px; margin-bottom: 24px;">
                        <button class="btn-main" onclick="window.selectTrackerBtn(this, 'breast_left')" style="flex:1; display: flex; align-items: center; justify-content: center; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border: none; border-radius: 14px; margin:0; transition:0.2s; font-size: 14.5px; font-weight:700;">왼쪽 (L)</button>
                        <button class="btn-main" onclick="window.selectTrackerBtn(this, 'breast_right')" style="flex:1; display: flex; align-items: center; justify-content: center; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border: none; border-radius: 14px; margin:0; transition:0.2s; font-size: 14.5px; font-weight:700;">오른쪽 (R)</button>
                        <button class="btn-main" onclick="window.selectTrackerBtn(this, 'breast_both')" style="flex:1; display: flex; align-items: center; justify-content: center; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border: none; border-radius: 14px; margin:0; transition:0.2s; font-size: 14.5px; font-weight:700;">양쪽 다</button>
                    </div>
                    
                    <div style="background: var(--bg-card); border-radius: 20px; padding: 24px 20px; text-align: center; border: 1px solid var(--border); box-shadow: 0 4px 16px rgba(0,0,0,0.03);">
                        <div style="font-size: 13px; font-weight: 800; color: var(--text-s); margin-bottom: 8px;">몇 분 먹였나요</div>
                        
                        <div style="display: flex; justify-content: center; align-items: baseline; gap: 4px; margin-bottom: 24px; height: 55px;">
                            <input type="number" id="v-breast-amount" placeholder="0" style="font-size: 46px; font-weight: 900; color: var(--text-m); border: none; outline: none; background: transparent; text-align: center; width: 100px; padding: 0; margin: 0; transition: 0.3s;">
                            <span id="v-breast-unit" style="font-size: 17px; font-weight: 800; color: var(--text-s);">분</span>
                        </div>

                        <button onclick="window.startBreastTimer()" style="width: 100%; padding: 16px; background: #F6F2EC; color: #7A6F68; border: none; border-radius: 14px; font-size: 15px; font-weight: 800; cursor: pointer; transition: 0.2s;">
                            ▶ 방금 수유 시작했어요
                        </button>
                    </div>
                </div>
            </div>`;

        let foodHtml = `
            <div id="food-input-area" style="display: none; text-align: center; margin-bottom: 20px;">
                <div style="font-size: 13px; font-weight: 800; color: var(--text-s); margin-bottom: 8px;">먹은 이유식 양 (g)</div>
                <div style="display: flex; justify-content: center; align-items: baseline; gap: 4px; margin-bottom: 16px;">
                    <input type="number" id="v-food-amount" placeholder="${recentFoodAmount}" style="font-size: 46px; font-weight: 900; color: var(--text-m); border: none; outline: none; background: transparent; text-align: center; width: 130px; padding: 0; margin: 0; transition: 0.3s;">
                    <span style="font-size: 17px; font-weight: 800; color: var(--text-s);">g</span>
                </div>
                <div style="display: flex; justify-content: center; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none;">
                    ${foodQuickHtml}
                    <!-- ⚠️ 이 단추만 민트 · 분홍이었고(분유 칸은 미색), '늘 먹던' 단추가 없는 첫 이유식 때는 왼쪽에 가는 줄만 홀로 섰다 -->
                    ${foodQuickHtml ? '<div style="width: 1px; background: var(--border); margin: 0 4px;"></div>' : ''}
                    <button type="button" onclick="window.adjustFoodAmount(-10)" style="flex-shrink: 0; padding: 10px 14px; background: var(--bg-sub); color: var(--text-m); border: none; border-radius: 12px; font-weight: 900; font-size: 13.5px; cursor: pointer;">−10</button>
                    <button type="button" onclick="window.adjustFoodAmount(10)" style="flex-shrink: 0; padding: 10px 14px; background: var(--bg-sub); color: var(--text-m); border: none; border-radius: 12px; font-weight: 900; font-size: 13.5px; cursor: pointer;">+10</button>
                </div>
            </div>`;

        body.innerHTML = baseTimeInputHtml + `
            <div style="display: flex; align-items: center; justify-content: center; background: var(--bg-sub); border-radius: 18px; padding: 4px; margin-bottom: 24px; border: none; box-sizing: border-box; height: 54px;">
                <button id="tab-btn-milk" class="btn-main" onclick="window.toggleMammaTab('milk')" style="flex: 1; height: 46px; display: flex; align-items: center; justify-content: center; margin: 0; background: rgba(127, 119, 221, 0.15); color: var(--primary); border: none; border-radius: 14px; font-size: 15px; font-weight: 900; cursor: pointer; box-shadow: none; transition: 0.2s;">${bnIco('bottle', 18, 1)}수유</button>
                <button id="tab-btn-food" class="btn-main" onclick="window.toggleMammaTab('food')" style="flex: 1; height: 46px; display: flex; align-items: center; justify-content: center; margin: 0; background: transparent; color: #A3958A; border: none; border-radius: 14px; font-size: 15px; font-weight: 700; cursor: pointer; transition: 0.2s;">${bnIco('spoon', 18, 1)}이유식</button>
            </div>
            ${milkHtml}
            ${foodHtml}
        `;
        if(saveBtn) saveBtn.style.display = 'block';
    }
    else if (type === 'diaper') {
        title.innerHTML = '기저귀 기록하기';
        body.innerHTML = baseTimeInputHtml + `
            <div style="display: flex; gap: 8px; margin-bottom: 24px;">
                <button class="btn-main" onclick="window.selectTrackerBtn(this, 'diaper_pee')" style="flex: 1; background: var(--bg-sub); color: #A3958A; border: none; box-shadow: none; margin:0; transition:0.2s; padding:16px 0; border-radius:16px; font-weight:700; font-size: 14.5px;">${bnIco('drop', 18, 1)}소변</button>
                <button class="btn-main" onclick="window.selectTrackerBtn(this, 'diaper_poop')" style="flex: 1; background: var(--bg-sub); color: #A3958A; border: none; box-shadow: none; margin:0; transition:0.2s; padding:16px 0; border-radius:16px; font-weight:700; font-size: 14.5px;">${bnIco('poop', 18, 1)}대변</button>
                <button class="btn-main" onclick="window.selectTrackerBtn(this, 'diaper_both')" style="flex: 1; background: var(--bg-sub); color: #A3958A; border: none; box-shadow: none; margin:0; transition:0.2s; padding:16px 0; border-radius:16px; font-weight:700; font-size: 14.5px;">${bnIco('both', 18, 1)}둘 다</button>
            </div>
            
            <div id="diaper-status-area" style="display:none; margin-bottom:10px;">
                <div style="font-size: 13px; font-weight: 800; color: var(--text-s); margin-bottom: 12px; text-align:left;">어떤 색깔인가요?</div>
                <!-- ⚠️ 고른 버튼을 1.05배로 키우고 그림자를 퍼뜨렸더니, 시트가 좌우를 잘라내서
                     맨 끝 칸(황금·갈색)이 잘려 보였다. 여백으로 막아봤지만 부족했다.
                     칸은 3칸 격자로 고정하고, 고른 티는 '키우기' 가 아니라 '테두리' 로 낸다. -->
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding-bottom: 12px;">
                    <button onclick="window.selectTrackerBtn(this, 'status_golden')" style="flex:1; min-width:30%; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border-radius: 14px; font-weight: 700; font-size: 14px; border: none; cursor:pointer; transition:0.2s;">황금</button>
                    <button onclick="window.selectTrackerBtn(this, 'status_green')" style="flex:1; min-width:30%; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border-radius: 14px; font-weight: 700; font-size: 14px; border: none; cursor:pointer; transition:0.2s;">녹색</button>
                    <button onclick="window.selectTrackerBtn(this, 'status_brown')" style="flex:1; min-width:30%; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border-radius: 14px; font-weight: 700; font-size: 14px; border: none; cursor:pointer; transition:0.2s;">갈색</button>
                    <button onclick="window.selectTrackerBtn(this, 'status_white')" style="flex:1; min-width:30%; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border-radius: 14px; font-weight: 700; font-size: 14px; border: none; cursor:pointer; transition:0.2s;">흰/회색</button>
                    <button onclick="window.selectTrackerBtn(this, 'status_red')" style="flex:1; min-width:30%; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border-radius: 14px; font-weight: 700; font-size: 14px; border: none; cursor:pointer; transition:0.2s;">붉은색</button>
                    <button onclick="window.selectTrackerBtn(this, 'status_black')" style="flex:1; min-width:30%; padding: 14px 0; background: var(--bg-sub); color: #A3958A; border-radius: 14px; font-weight: 700; font-size: 14px; border: none; cursor:pointer; transition:0.2s;">검은색</button>
                </div>
                <div id="poop-warning-msg" style="font-size:11px; color:var(--text-s); text-align:left; font-weight:700; transition:0.3s; padding:0;"></div>
            </div>
        `;
        if(saveBtn) saveBtn.style.display = 'block';
    }
    else if (type === 'sleep') {
        let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
        let activeStartTime = localStorage.getItem('tosil_sleep_start');
        let activeSleepType = localStorage.getItem('tosil_sleep_type');

        title.innerHTML = window.editingTrackerId ? '수면 기록 수정' : '수면 기록하기';
        
        let sleepStartD = displayDateStr;
        let sleepStartT = targetTime;
        let sleepEndD = displayDateStr;
        let sleepEndT = currentTimeStr;
        let activeSubType = ''; 
        window.trackerState.isSleeping = false; 
        window.trackerState.timerRunning = false;   // 이미 재고 있는 잠을 연 것 (할 일은 '방금 깼어요')
        window.trackerState.showWake = !!window.editingTrackerId;   // 새로 적을 땐 깬 시간을 처음엔 접어 둔다

        if (window.editingTrackerId) {
            let r = records.find(x => x.id === window.editingTrackerId);
            if (r) {
                const sDate = new Date(r.timestamp);
                sleepStartD = window.getSafeDateStr(sDate.getTime());
                /* ⚠️ 'time' 칸이 없는 잠 기록을 고치면 잠든 시각 칸이 비었고, 그대로 저장하면 시각이 사라진 기록이 됐다.
                      시각 칸은 09:30 꼴만 받으니 아니면 시각(timestamp)에서 만든다 */
                sleepStartT = (typeof r.time === 'string' && /^\d{2}:\d{2}$/.test(r.time)) ? r.time
                    : `${String(sDate.getHours()).padStart(2,'0')}:${String(sDate.getMinutes()).padStart(2,'0')}`;
                activeSubType = r.subType || ''; 
                
                if (r.amount === 0) {
                    window.trackerState.isSleeping = true;
                    window.trackerState.timerRunning = true;
                } else {
                    const eDate = new Date(r.endTs ? Number(r.endTs) : r.timestamp + (r.amount * 60000));
                    sleepEndD = window.getSafeDateStr(eDate.getTime());   // ⚠️ 시작 날짜를 넣어서 밤을 넘긴 잠은 고칠 수가 없었다
                    sleepEndT = `${String(eDate.getHours()).padStart(2,'0')}:${String(eDate.getMinutes()).padStart(2,'0')}`;
                }
            }
        } 
        else if (activeStartTime) {
            window.trackerState.isSleeping = true;
            window.trackerState.timerRunning = true;
            const sDate = new Date(parseInt(activeStartTime));
            sleepStartD = window.getSafeDateStr(sDate.getTime());   // ⚠️ toISOString 은 UTC 날짜 — 새벽 0~9시에 재운 잠이 '어제' 로 잡혀 24시간짜리 잠이 됐다
            sleepStartT = `${String(sDate.getHours()).padStart(2,'0')}:${String(sDate.getMinutes()).padStart(2,'0')}`;
            activeSubType = activeSleepType || '낮잠';
        }
        
        window.trackerState.subType = activeSubType; 

        body.innerHTML = `
            <div style="display: flex; gap: 8px; margin-bottom: 24px;" id="sleep-type-buttons">
                <button class="btn-main" onclick="window.selectTrackerBtn(this, 'sleep_day')" style="flex: 1; background: var(--bg-sub); color: #A3958A; border: none; box-shadow: none; margin:0; padding:16px 0; font-size:15px; font-weight:700; transition:0.2s; border-radius:16px;">${bnIco('sun', 18, 1)}낮잠</button>
                <button class="btn-main" onclick="window.selectTrackerBtn(this, 'sleep_night')" style="flex: 1; background: var(--bg-sub); color: #A3958A; border: none; box-shadow: none; margin:0; padding:16px 0; font-size:15px; font-weight:700; transition:0.2s; border-radius:16px;">${bnIco('moon', 18, 1)}밤잠</button>
            </div>

            <!-- 🚨 수면 시간 박스: 테두리 삭제 & 둥글기 증가 -->
            <div style="background: var(--bg-card); padding: 24px 20px; border-radius: 24px; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.03);">
                <!-- 잠든 시간 -->
                <div style="margin-bottom: 24px;">
                    <div style="text-align: center; font-size: 14px; font-weight: 800; color: #A3958A; margin-bottom: 12px;">잠든 시간</div>
                    <div style="display: flex; gap: 8px; width: 100%;">
                        <input type="date" id="v-sleep-start-date" value="${sleepStartD}" onchange="window.calcSleepRange()" style="flex: 1.2; box-sizing: border-box; padding: 14px 8px; border-radius: 12px; border: none; background: var(--bg-sub); font-size: 15px; font-weight: 800; color: var(--text-m); outline: none; text-align: center;">
                        <input type="time" id="v-sleep-start-time" value="${sleepStartT}" onchange="window.calcSleepRange()" style="flex: 1; box-sizing: border-box; padding: 14px 8px; border-radius: 12px; border: none; background: var(--bg-sub); font-size: 16px; font-weight: 900; color: var(--text-m); outline: none; text-align: center;">
                    </div>
                </div>
                
                <!-- 일어난 시간 -->
                <div id="sleep-end-area" style="display: none; border-top: 1px dashed var(--border); padding-top: 24px;">
                    <div style="text-align: center; font-size: 14px; font-weight: 800; color: #A3958A; margin-bottom: 12px;">일어난 시간</div>
                    <div style="display: flex; gap: 8px; width: 100%;">
                        <input type="date" id="v-sleep-end-date" value="${sleepEndD}" onchange="window.calcSleepRange()" style="flex: 1.2; box-sizing: border-box; padding: 14px 8px; border-radius: 12px; border: none; background: var(--bg-sub); font-size: 15px; font-weight: 800; color: var(--text-m); outline: none; text-align: center;">
                        <input type="time" id="v-sleep-end-time" value="${sleepEndT}" onchange="window.calcSleepRange()" style="flex: 1; box-sizing: border-box; padding: 14px 8px; border-radius: 12px; border: none; background: var(--bg-sub); font-size: 16px; font-weight: 900; color: var(--text-m); outline: none; text-align: center;">
                    </div>
                </div>
            </div>

            <!-- 총 수면 시간 표시 -->
            <div style="text-align: center; margin-bottom: 24px;">
                <div id="v-sleep-total-text" style="display:inline-flex; justify-content:center; align-items:center; background:#F2F0FC; color:#7F77DD; padding:12px 24px; border-radius:100px; font-size:16px; font-weight:900; letter-spacing:-0.5px; transition:0.3s;">계산 중...</div>
            </div>

            ${window.getBabyProfiles().length > 1 ? `
                <div style="margin-bottom: 20px; display:flex; align-items:center; justify-content:center; gap:8px; background:var(--bg-sub); padding:14px; border-radius:16px; border: none;">
                    <input type="checkbox" id="sync-twins-check" style="transform:scale(1.3); cursor:pointer;">
                    <label for="sync-twins-check" style="font-size:14px; font-weight:800; color:var(--text-m); cursor:pointer;">👶👶 다른 아기도 똑같이 (동시 기록)</label>
                </div>
            ` : ''}

            <!-- 하단 컨트롤 박스 -->
            <div id="sleep-control-box" style="display: flex; gap: 10px; margin-bottom: 0;">
            </div>

            <!-- 재우기 소리 (sleepsound.js) — 이 창을 닫고 소리 고르기 창을 연다. 지난 기록을 고칠 때는 안 보인다 -->
            ${!window.editingTrackerId && typeof window.openSleepSounds === 'function' ? `
            <button type="button" id="sleep-sound-row" onclick="window.openSleepSounds()" style="width:100%; margin-top:12px; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:13px 16px; border-radius:14px; border:none; background:#F4F2FC; cursor:pointer; font-family:inherit;">
                <span style="font-size:14px; font-weight:800; color:#4F47A5;">${bnIco('note', 16, 1)}재우기 소리</span>
                <span style="font-size:12px; font-weight:700; color:#7F77DD; white-space:nowrap;">백색소음 · 비 · 배 속 · 오르골 ›</span>
            </button>` : ''}
            
            <input type="hidden" id="v-sleep-amount" value="0">
        `;
        
        if(saveBtn) saveBtn.style.display = 'block';

        setTimeout(() => {
            const sleepBtns = document.querySelectorAll('#sleep-type-buttons .btn-main');
            if (activeSubType) {
                sleepBtns.forEach(btn => {
                    if (btn.innerText.includes(activeSubType)) window.selectTrackerBtn(btn, activeSubType === '낮잠' ? 'sleep_day' : 'sleep_night');
                });
            }

            window.toggleIsSleeping(window.trackerState.isSleeping);
            
            if(window.sleepModalLiveTimer) clearInterval(window.sleepModalLiveTimer);
            window.sleepModalLiveTimer = setInterval(() => {
                if(window.trackerState.isSleeping) window.calcSleepRange();
            }, 60000); 
        }, 10);
    }
    else if (type === 'med') {
        /* ⚠️ 예전 안내는 홈에 없는 '[데일리 루틴]' · '[스마트 해열]' 을 가리켰다 (지금 이름은 '매일 챙기기' · 툴박스 '해열제').
              앞의 💡 도 뺐다 */
        const medTips = [
            "영양제는 홈 화면 <b>매일 챙기기</b>에서 눌러 두면 더 편해요",
            "해열제는 툴박스 <b>해열제</b>에서 다음에 먹일 수 있는 시각까지 볼 수 있어요",
            "항생제는 마음대로 끊지 말고 처방받은 대로 끝까지 먹여 주세요"
        ];
        const randomTip = medTips[Math.floor(Math.random() * medTips.length)];

        title.innerHTML = '약 기록하기';
        body.innerHTML = baseTimeInputHtml + `
            <div style="background: var(--bg-card); padding: 24px 20px; border-radius: 24px; border: none; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.03);">
                <label style="font-size: 14px; font-weight: 900; color: var(--text-m); display: block; margin-bottom: 16px; text-align:center;">어떤 약/영양제를 먹이셨나요?</label>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 20px;">
                    <button class="btn-main" onclick="window.selectTrackerBtn(this, 'med_fever')" style="padding:16px 10px; background:var(--bg-sub); color:#A3958A; border:none; font-size:14.5px; font-weight:700; border-radius:16px; margin:0; transition:0.2s;">해열제</button>
                    <button class="btn-main" onclick="window.selectTrackerBtn(this, 'med_cold')" style="padding:16px 10px; background:var(--bg-sub); color:#A3958A; border:none; font-size:14.5px; font-weight:700; border-radius:16px; margin:0; transition:0.2s;">감기약</button>
                    <button class="btn-main" onclick="window.selectTrackerBtn(this, 'med_anti')" style="padding:16px 10px; background:var(--bg-sub); color:#A3958A; border:none; font-size:14.5px; font-weight:700; border-radius:16px; margin:0; transition:0.2s;">항생제</button>
                    <button class="btn-main" onclick="window.selectTrackerBtn(this, 'med_oint')" style="padding:16px 10px; background:var(--bg-sub); color:#A3958A; border:none; font-size:14.5px; font-weight:700; border-radius:16px; margin:0; transition:0.2s;">연고류</button>
                </div>

                <div style="font-size: 12px; color: var(--text-s); margin-bottom: 8px; font-weight:700; text-align:left;">찾는 약이 없다면 직접 적어 주세요</div>
                <input type="text" id="v-med-custom" placeholder="직접 입력 (예: 코미시럽 3ml 등)" oninput="window.clearMedButtons()" style="width: 100%; box-sizing: border-box; padding: 16px; border-radius: 16px; border: none; background: var(--bg-sub); font-size: 15px; font-weight: 800; color: var(--text-m); outline: none; transition: 0.2s;">
            </div>
            
            <div style="font-size: 12px; color: var(--text-s); text-align: left; word-break: keep-all; line-height: 1.5; background: var(--bg-sub); padding: 16px; border-radius: 16px; border: none;">
                ${randomTip}
            </div>
        `;
        if(saveBtn) saveBtn.style.display = 'block';
    }

    // 제목 줄 '지우기' — 고치는 창에서만
    const delBtn = document.getElementById('btn-tracker-delete');
    if (delBtn) delBtn.style.display = window.editingTrackerId ? 'block' : 'none';

    if (window.editingTrackerId) {
        title.innerHTML = title.innerHTML.replace('기록하기', '수정하기');
        if(saveBtn) saveBtn.innerText = '수정 완료';
        let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
        let recordToEdit = records.find(r => r.id === window.editingTrackerId);
        
        if (recordToEdit) {
            setTimeout(() => {
                const timeInput = document.getElementById('v-tracker-time');
                // 'time' 칸이 없는 기록이면 시각(timestamp)에서 만든다 (없으면 칸에 'undefined' 가 들어갔다)
                const t0 = new Date(Number(recordToEdit.timestamp));
                if(timeInput) timeInput.value = (typeof recordToEdit.time === 'string' && /^\d{1,2}:\d{2}/.test(recordToEdit.time))
                    ? recordToEdit.time
                    : String(t0.getHours()).padStart(2, '0') + ':' + String(t0.getMinutes()).padStart(2, '0');

                const buttons = document.querySelectorAll('#tracker-sheet-body .btn-main');
                buttons.forEach(btn => {
                    const btnText = btn.innerText.replace(/[^가-힣+]/g, ''); 
                    if (btnText === recordToEdit.subType || recordToEdit.subType.includes(btnText)) {
                        let cat = '';
                        if (recordToEdit.type === 'feed' && recordToEdit.subType === '모유') cat = 'feed';
                        else if (recordToEdit.type === 'feed') cat = 'feed';
                        else if (recordToEdit.type === 'diaper' && recordToEdit.subType === '소변') cat = 'diaper_pee';
                        else if (recordToEdit.type === 'diaper' && recordToEdit.subType === '대변') cat = 'diaper_poop';
                        else if (recordToEdit.type === 'diaper' && recordToEdit.subType === '소변+대변') cat = 'diaper_both';
                        else if (recordToEdit.type === 'med') {
                            if (btn.innerText.includes('해열제')) cat = 'med_fever';
                            if (btn.innerText.includes('감기약')) cat = 'med_cold';
                            if (btn.innerText.includes('항생제')) cat = 'med_anti';
                            if (btn.innerText.includes('연고')) cat = 'med_oint';
                        }
                        if(cat) window.selectTrackerBtn(btn, cat);
                    }
                });

                if (recordToEdit.type === 'feed' || recordToEdit.type === 'babyfood') {
                    /* ⚠️ 'tab-food' · 'tab-milk' 라는 칸은 이제 없다 (예전 라디오 버튼).
                          없는 칸에 .checked 를 넣다가 에러가 나서 그 아래가 통째로 멈췄다.
                          그래서 이유식을 고치려 해도 분유 화면이 떴고(탭 글씨만 이유식),
                          양도 안 채워졌고, 숨은 이유식 칸이 비어 있으니
                          저장을 누르면 '양을 입력해주세요' 만 떴다. 분유·모유 수정도 같이 멈춰 있었다. */
                    if (recordToEdit.subType === '이유식') {
                        window.toggleMammaTab('food');                       // 이유식 칸을 연다 (subType 도 이유식)
                        const fa = document.getElementById('v-food-amount');
                        if (fa) fa.value = recordToEdit.amount;
                    } else {
                        window.toggleMammaTab('milk');
                        const isBreast = recordToEdit.subType === '모유';
                        const feedBtns = document.querySelectorAll('#milk-input-area button[onclick*="\'feed\'"]');
                        let pick = null;
                        for (let i = 0; i < feedBtns.length; i++) {
                            if ((feedBtns[i].innerText || '').indexOf(isBreast ? '모유' : '분유') > -1) { pick = feedBtns[i]; break; }
                        }
                        if (pick) window.selectTrackerBtn(pick, 'feed');     // 분유/모유 칸을 열고 표시
                        if (isBreast) {
                            const ba = document.getElementById('v-breast-amount');
                            if (ba) ba.value = recordToEdit.amount;
                            if (recordToEdit.status === '왼쪽') window.selectTrackerBtn(document.querySelector("button[onclick*='breast_left']"), 'breast_left');
                            if (recordToEdit.status === '오른쪽') window.selectTrackerBtn(document.querySelector("button[onclick*='breast_right']"), 'breast_right');
                            if (recordToEdit.status === '양쪽') window.selectTrackerBtn(document.querySelector("button[onclick*='breast_both']"), 'breast_both');
                        } else {
                            window.trackerState.subType = recordToEdit.subType || '분유';   // 분유 · 유축 그대로
                            if (typeof window.paintBottleKind === 'function') window.paintBottleKind();
                            const amtInput = document.getElementById('v-feed-amount');
                            if (amtInput) amtInput.value = recordToEdit.amount;
                        }
                    }
                }
                
                if (recordToEdit.type === 'med') {
                    const customInput = document.getElementById('v-med-custom');
                    if(customInput && !['해열제', '감기약', '항생제', '연고류'].includes(recordToEdit.subType)) {
                        customInput.value = recordToEdit.subType;
                    }
                }

                if (recordToEdit.type === 'sleep') {
                    const sleepAmtInput = document.getElementById('v-sleep-amount');
                    const hoursInput = document.getElementById('v-sleep-hours');
                    const minsInput = document.getElementById('v-sleep-mins');

                    if (sleepAmtInput) sleepAmtInput.value = recordToEdit.amount;
                    if (hoursInput) hoursInput.value = Math.floor(recordToEdit.amount / 60);
                    if (minsInput) minsInput.value = recordToEdit.amount % 60;
                    
                    const endInput = document.getElementById('v-sleep-end-time');
                    if (endInput && recordToEdit.amount > 0) {
                        const d = new Date(recordToEdit.timestamp + (recordToEdit.amount * 60000));
                        endInput.value = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
                    }
                }

                if (recordToEdit.type === 'diaper' && recordToEdit.status) {
                    const colorBtns = document.querySelectorAll('#diaper-status-area button');
                    colorBtns.forEach(cBtn => {
                        if (recordToEdit.status.includes(cBtn.innerText.split('/')[0])) { 
                            let cat = '';
                            if(cBtn.innerText === '황금') cat = 'status_golden';
                            if(cBtn.innerText === '녹색') cat = 'status_green';
                            if(cBtn.innerText === '갈색') cat = 'status_brown';
                            if(cBtn.innerText === '흰/회색') cat = 'status_white';
                            if(cBtn.innerText === '붉은색') cat = 'status_red';
                            if(cBtn.innerText === '검은색') cat = 'status_black';
                            if(cat) window.selectTrackerBtn(cBtn, cat);
                        }
                    });
                }
            }, 50);
        }
    } else {
        if(saveBtn) saveBtn.innerText = '저장하기';
    }

    // 🚀 [스와이프 엔진 교체] 못생긴 달력 팝업창을 삭제하고 4륜 구동 스크롤 엔진 적용!
    setTimeout(() => {
        let initialTargetTime = currentTimeStr;
        let initialDateStr = displayDateStr; // 기본 날짜

        if (window.editingTrackerId) {
            let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
            let recordToEdit = records.find(r => r.id === window.editingTrackerId);
            if (recordToEdit) {
                const eDate = new Date(recordToEdit.timestamp);
                /* ⚠️ 'time' 칸이 없는 기록(옛 기록 · 다른 데서 온 기록)을 고치려고 열면 time.split 에서 멈춰 바퀴가 안 돌았다.
                      없으면 시각(timestamp)에서 만든다 */
                initialTargetTime = (typeof recordToEdit.time === 'string' && /^\d{1,2}:\d{2}/.test(recordToEdit.time))
                    ? recordToEdit.time
                    : String(eDate.getHours()).padStart(2, '0') + ':' + String(eDate.getMinutes()).padStart(2, '0');
                initialDateStr = `${eDate.getFullYear()}-${String(eDate.getMonth()+1).padStart(2,'0')}-${String(eDate.getDate()).padStart(2,'0')}`;
            }
        }
        
        if (type === 'diaper' && preSelect && !window.editingTrackerId) {
            const diaperBtns = document.querySelectorAll('#tracker-sheet-body .btn-main');
            diaperBtns.forEach(btn => {
                if (btn.innerText.includes(preSelect)) {
                    let cat = '';
                    if (preSelect === '소변') cat = 'diaper_pee';
                    if (preSelect === '대변') cat = 'diaper_poop';
                    if (preSelect === '둘 다') cat = 'diaper_both';
                    if (cat) window.selectTrackerBtn(btn, cat);
                }
            });
        }

        // 💡 4개의 드럼(월/일/시/분) 자동 계산 렌더링 로직
        const yearInput = document.getElementById('v-tracker-year');
        const dateInput = document.getElementById('v-tracker-custom-date');
        const timeInput = document.getElementById('v-tracker-time');
        
        if (!yearInput || !dateInput || !timeInput) return; // 기존 모드(2륜)일 땐 패스
        
        let currentDate = new Date(initialDateStr);
        let currentMonth = currentDate.getMonth() + 1;
        let currentDay = currentDate.getDate();
        let [currentHour, currentMinute] = initialTargetTime.split(':').map(Number);
        
        function getDaysInMonth(year, month) {
            return new Date(year, month, 0).getDate();
        }
        /* 날짜 바퀴를 하루 앞뒤로 — 시 바퀴가 자정을 넘을 때 (timewheel.js 의 wraps) */
        function shiftDrumDay(n) {
            const mEl = document.getElementById('picker-month'), dEl = document.getElementById('picker-day');
            if (!mEl || !dEl || !mEl.__wheel || !dEl.__wheel) return;
            const nd = new Date(parseInt(yearInput.value), mEl.__wheel.value - 1, dEl.__wheel.value + n);
            yearInput.value = nd.getFullYear();
            mEl.__wheel.set(nd.getMonth() + 1);
            buildDrum('picker-day', 1, getDaysInMonth(nd.getFullYear(), nd.getMonth() + 1), nd.getDate());
        }

        function buildDrum(id, min, max, current) {
            const el = document.getElementById(id);
            if(!el) return;

            /* ⚠️ 브라우저 스크롤 + 자석(scroll-snap)으로 돌리던 바퀴가 아이폰에서 잘 안 돌았다 (아이폰 쓰는 분 문의).
                  이제 손가락을 직접 따라가는 바퀴(timewheel.js)를 쓴다. 칸에는 예전처럼 .drum-item / .active / data-val 이 붙어서
                  아래 updateHiddenValues 는 그대로 읽는다. timewheel.js 가 없을 때(옛 저장본)만 아래 옛 바퀴로 돈다. */
            if (window.TimeWheel) {
                if (el.__wheel) { el.__wheel.setRange(min, max, current); return; }
                el.__wheel = window.TimeWheel(el, {
                    min: min, max: max, value: current, row: 44,
                    itemClass: 'drum-item', activeClass: 'active',
                    onChange: (v, info) => {
                        /* ⚠️ 밤 0:10 에 '어젯밤 11:50 맘마' 를 남기려고 시 바퀴를 00 → 23 으로 돌리면 날짜는 오늘 그대로라 '오늘 밤 11:50' 이 됐다.
                              시 바퀴가 자정을 넘으면 날짜도 하루 (수면 바퀴와 같은 셈) */
                        if (id === 'picker-hour' && info && info.wraps) shiftDrumDay(info.wraps);
                        if (id === 'picker-month') {
                            // 2월 28일 · 30일 — 달이 바뀌면 '일' 바퀴의 끝도 바뀐다
                            const maxDays = getDaysInMonth(parseInt(yearInput.value), v);
                            const dayEl = document.getElementById('picker-day');
                            let selectedDay = dayEl && dayEl.__wheel ? dayEl.__wheel.value : 1;
                            if (selectedDay > maxDays) selectedDay = maxDays;
                            buildDrum('picker-day', 1, maxDays, selectedDay);
                        }
                        updateHiddenValues();
                    }
                });
                return;
            }

            // ✨ 핵심 패치: 숫자를 31세트 반복해서 물리적으로 끝이 없게 만듭니다!
            const REPEAT = 31; 
            const CENTER = 15; 
            const count = max - min + 1; // 갯수 (예: 60분은 60개)

            // 화면 렉을 없애기 위해 글자를 하나씩 붙이지 않고 배열에 담아서 한 번에 렌더링
            let htmlArray = ['<div style="height:48px; scroll-snap-align: center; flex-shrink:0; pointer-events:none;"></div>'];

            for(let loop = 0; loop < REPEAT; loop++) {
                for(let i=min; i<=max; i++) {
                    let val = String(i).padStart(2, '0');
                    // 정중앙 세트에만 초기 active 컬러 칠하기
                    let activeClass = (loop === CENTER && i === current) ? 'active' : '';
                    htmlArray.push(`<div class="drum-item ${activeClass}" data-val="${val}" style="scroll-snap-align: center; flex-shrink:0;">${val}</div>`);
                }
            }
            htmlArray.push('<div style="height:48px; scroll-snap-align: center; flex-shrink:0; pointer-events:none;"></div>');
            el.innerHTML = htmlArray.join('');

            const items = el.querySelectorAll('.drum-item');

            // 🌟 스크롤을 시작하자마자 정중앙(15번째 세트)으로 스르륵 순간이동
            const targetIndex = (current - min) + (count * CENTER);
            el.style.scrollBehavior = 'auto'; // 순간이동을 위해 애니메이션 끄기
            el.scrollTop = targetIndex * 44;

            setTimeout(() => { el.style.scrollBehavior = 'smooth'; }, 50); // 위치 잡은 후 부드러움 ON

            /* ⚠️ 달을 바꾸면 '일' 바퀴를 다시 만드는데, 그때마다 스크롤 감지가 하나씩 더 붙었다.
                  옛 감지는 옛 칸 수(31일)로 계산해서 바퀴를 엉뚱한 자리로 튕기기도 했다. 붙이기 전에 옛 것을 뗀다. */
            if (el.__drumScroll) el.removeEventListener('scroll', el.__drumScroll);
            // 위 · 아래 칸을 누르면 그 숫자로 굴러간다
            if (!el.__drumTap) {
                el.__drumTap = true;
                el.addEventListener('click', (e) => {
                    const it = e.target.closest('.drum-item');
                    if (!it) return;
                    const list = Array.prototype.indexOf.call(el.querySelectorAll('.drum-item'), it);
                    if (list < 0) return;
                    el.style.scrollBehavior = 'smooth';
                    el.scrollTop = list * 44;
                });
            }

            // 스크롤 감지 및 무한 휠 마술
            el.__drumScroll = () => {
                clearTimeout(el.isScrolling);
                el.isScrolling = setTimeout(() => {
                    let index = Math.round(el.scrollTop / 44);

                    // 💡 [무한 스와이프의 핵심] 너무 끝(위/아래)으로 밀었으면 유저 몰래 다시 정중앙으로 스크롤을 워프시킵니다!
                    if (index < count * 5 || index > count * 25) {
                        el.style.scrollBehavior = 'auto'; // 눈치채지 못하게 애니메이션 끄기
                        const centerIndex = (index % count) + (count * CENTER);
                        el.scrollTop = centerIndex * 44;
                        index = centerIndex; // 인덱스도 보정
                        setTimeout(() => { el.style.scrollBehavior = 'smooth'; }, 50);
                    }

                    items.forEach(i => i.classList.remove('active'));
                    if(items[index]) {
                        items[index].classList.add('active');
                        updateHiddenValues();
                        
                        // 달을 바꾸면 그달의 마지막 날(28 · 30 · 31일)까지만 보이게
                        if(id === 'picker-month') {
                            let newMonth = parseInt(items[index].dataset.val);
                            let newYear = parseInt(yearInput.value);
                            let maxDays = getDaysInMonth(newYear, newMonth);
                            
                            let currentDayElem = document.querySelector('#picker-day .active');
                            let selectedDay = currentDayElem ? parseInt(currentDayElem.dataset.val) : 1;
                            if(selectedDay > maxDays) selectedDay = maxDays;
                            
                            buildDrum('picker-day', 1, maxDays, selectedDay);
                        }
                    }
                }, 80);
            };
            el.addEventListener('scroll', el.__drumScroll, { passive: true });
        }
        
        // 4개 바퀴 장착!
        buildDrum('picker-month', 1, 12, currentMonth);
        buildDrum('picker-day', 1, getDaysInMonth(currentDate.getFullYear(), currentMonth), currentDay);
        buildDrum('picker-hour', 0, 23, currentHour);
        buildDrum('picker-minute', 0, 59, currentMinute);
        
        // 저장하기용 히든 데이터 업데이트
        function updateHiddenValues() {
            // 바퀴가 멈출 숫자를 먼저 본다 (굴러가는 중에는 화면 글자가 아직 옛 숫자다)
            const pick = (id, def) => {
                const el = document.getElementById(id);
                if (el && el.__wheel && el.__wheel.value !== undefined) return String(el.__wheel.value).padStart(2, '0');
                return ((document.querySelector('#' + id + ' .active') || {}).dataset || {}).val || def;
            };
            const m = pick('picker-month', "01");
            const d = pick('picker-day', "01");
            const h = pick('picker-hour', "00");
            const min = pick('picker-minute', "00");
            
            dateInput.value = `${yearInput.value}-${m}-${d}`;
            timeInput.value = `${h}:${min}`;
            
            // "오늘" 텍스트 업데이트 (옵션)
            const textElem = document.getElementById('display-date-text');
            if(textElem) {
                const today = new Date();
                const selDate = new Date(`${yearInput.value}-${m}-${d}`);
                const isToday = selDate.toDateString() === today.toDateString();
                textElem.innerText = isToday ? '오늘' : `${m}.${d}`;
                textElem.style.color = isToday ? '#7F77DD' : 'var(--text-m)';
            }
        }
    }, 80);
};

// ==========================================
// 💡 [이유식 패치] 토글 버튼 누를 때 화면 바뀌게 해주는 엔진 (보라색 테마 완벽 통일 💜)
// ==========================================
window.toggleMammaTab = function(type) {
    const milkArea = document.getElementById('milk-input-area');
    const foodArea = document.getElementById('food-input-area');
    
    const btnMilk = document.getElementById('tab-btn-milk');
    const btnFood = document.getElementById('tab-btn-food');
    
    if (navigator.vibrate) navigator.vibrate(10); // 가벼운 진동

    if(type === 'food') {
        // UI 변경
        if (milkArea) milkArea.style.display = 'none';
        if (foodArea) foodArea.style.display = 'block';
        window.trackerState.subType = '이유식'; 
        
        // 🚨 버튼 색깔 스위칭 (보라색으로 통일!)
        if (btnFood && btnMilk) {
            btnFood.style.setProperty('background', 'rgba(127, 119, 221, 0.15)', 'important');
            btnFood.style.setProperty('color', 'var(--primary)', 'important');
            btnFood.style.setProperty('font-weight', '900', 'important');
            btnFood.style.setProperty('box-shadow', 'none', 'important');
            btnFood.removeAttribute('data-theme-src'); 
            
            btnMilk.style.setProperty('background', 'transparent', 'important');
            btnMilk.style.setProperty('color', '#A3958A', 'important');
            btnMilk.style.setProperty('font-weight', '700', 'important');
            btnMilk.style.setProperty('box-shadow', 'none', 'important');
            btnMilk.removeAttribute('data-theme-src'); 
        }
    } else {
        // UI 변경
        if (milkArea) milkArea.style.display = 'block';
        if (foodArea) foodArea.style.display = 'none';
        window.trackerState.subType = ''; 
        const feedBtns = document.querySelectorAll('#milk-input-area .btn-main');
        if(feedBtns.length > 0) window.selectTrackerBtn(feedBtns[0], 'feed'); 
        
        // 🚨 버튼 색깔 스위칭 (보라색으로 통일!)
        if (btnFood && btnMilk) {
            btnMilk.style.setProperty('background', 'rgba(127, 119, 221, 0.15)', 'important');
            btnMilk.style.setProperty('color', 'var(--primary)', 'important');
            btnMilk.style.setProperty('font-weight', '900', 'important');
            btnMilk.style.setProperty('box-shadow', 'none', 'important');
            btnMilk.removeAttribute('data-theme-src'); 
            
            btnFood.style.setProperty('background', 'transparent', 'important');
            btnFood.style.setProperty('color', '#A3958A', 'important');
            btnFood.style.setProperty('font-weight', '700', 'important');
            btnFood.style.setProperty('box-shadow', 'none', 'important');
            btnFood.removeAttribute('data-theme-src'); 
        }
    }
};

/* 분유 · 모유 직수 · 이유식 · 대변을 누르면 그 밑에 칸(먹은 양 · 방향과 시간 · 색)이 새로 열린다.
   키 작은 폰에선 그 칸이 창 아래에 숨어서, 누르고도 아무 일이 없는 것처럼 보였다.
   누른 뒤 열린 칸이 창 밖으로 넘치면 넘친 만큼만 창 속을 내린다 (다 보이면 그대로 · 칸 머리는 안 넘긴다) */
window.revealTrackerArea = function (el) {
    const body = document.getElementById('tracker-sheet-body');
    if (!body || !el || !el.isConnected || el.offsetParent === null) return;
    const b = body.getBoundingClientRect(), r = el.getBoundingClientRect();
    const below = r.bottom - b.bottom + 8;
    if (below <= 0) return;
    const dy = Math.min(below, Math.max(0, r.top - b.top - 8));
    if (dy > 0) body.scrollBy({ top: dy, behavior: 'smooth' });
};
document.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('#tracker-sheet-body button') : null;
    if (!btn) return;
    const on = btn.getAttribute('onclick') || '';
    let area = null;
    if (btn.id === 'tab-btn-food') area = document.getElementById('food-input-area');
    else if (btn.id === 'tab-btn-milk' || btn.closest('#milk-input-area')) area = document.getElementById('milk-input-area');
    else if (btn.closest('#diaper-status-area') || /diaper_(poop|both)/.test(on)) area = document.getElementById('diaper-status-area');
    else if (/showSleepWake/.test(on)) area = document.getElementById('sleep-end-area');
    if (area) setTimeout(() => window.revealTrackerArea(area), 40);
}, true);   // 먼저 듣는다 — '깬 시간 적기' 단추는 누르자마자 자기 자리를 새로 그려서 나중엔 어디 있던 단추인지 모른다

/* 젖병에 든 것 — 분유 · 유축. '분유/유축' 칸일 때만 바꾼다 (모유 직수 · 이유식이면 그대로) */
window.pickBottleKind = function (kind) {
    const st = window.trackerState || {};
    if ((kind !== '분유' && kind !== '유축') || st.subType === '모유' || st.subType === '이유식') return;
    st.subType = kind;
    window.paintBottleKind();
};
/* 기록 그림 — index.html 의 <symbol id="bn-…"> 을 부른다
   (bottle 젖병 · spoon 이유식 · breast 모유 · drop 소변 · poop 대변 · both 둘 다 · sun 낮잠 · moon 밤잠 · note 재우기 소리 · pill 약).
   inl 이면 글자 옆 작은 그림 — 선 색이 버튼 글자색을 따른다 (고른 칸은 보라, 안 고른 칸은 회갈색).
   ⚠️ 기록 창 칸 · 기록 목록이 🍼 💩 💧 ☀️ 🌙 이모지였다. 홈 버튼(그림)을 누르면 이모지 창이 떠서 결이 갈렸다 */
function bnIco(id, s, inl) {
    return '<svg class="bn-ico' + (inl ? ' bn-in' : '') + '" width="' + s + '" height="' + s + '" aria-hidden="true"><use href="#bn-' + id + '"/></svg>';
}

window.paintBottleKind = function () {
    const box = document.getElementById('bottle-kind');
    if (!box) return;
    const cur = (window.trackerState && window.trackerState.subType) === '유축' ? '유축' : '분유';
    box.querySelectorAll('button[data-bk]').forEach(b => {
        const on = b.getAttribute('data-bk') === cur;
        b.style.setProperty('background', on ? 'rgba(127, 119, 221, 0.15)' : 'transparent', 'important');
        b.style.setProperty('color', on ? 'var(--primary)' : '#A3958A', 'important');
        b.style.setProperty('font-weight', on ? '900' : '700', 'important');
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.removeAttribute('data-theme-src');
    });
};

// ==========================================
// 💡 트래커 버튼 컬러 통일 엔진 (모든 탭 보라색 💜 - 대변도 예외 없음!)
// ==========================================
window.selectTrackerBtn = function(btn, category) {
    const siblings = btn.parentElement.children;

    // 1. 모든 버튼 초기화 (회색으로 끄기)
    for(let i=0; i<siblings.length; i++) {
        siblings[i].style.setProperty('background', 'var(--bg-sub)', 'important');
        siblings[i].style.setProperty('color', 'var(--text-sub)', 'important');
        siblings[i].style.setProperty('border', 'none', 'important');
        siblings[i].style.setProperty('font-weight', '700', 'important');
        siblings[i].style.setProperty('transform', 'scale(1)', 'important');
        siblings[i].style.setProperty('box-shadow', 'none', 'important');
        siblings[i].style.setProperty('opacity', '1', 'important'); 
        siblings[i].style.setProperty('filter', 'grayscale(0%)', 'important'); 
        siblings[i].removeAttribute('data-theme-src'); 
    }

    // 2. 기본 활성화 색상 셋팅 (무조건 보라색 💜)
    let activeBg = 'rgba(127, 119, 221, 0.15)'; // 연보라 배경
    let activeColor = 'var(--primary)'; // 진보라 글씨
    let activeBorder = 'none';

    // 3. 예외 케이스 (아래쪽의 똥 색깔 선택 버튼들만 고유 색상 유지)
    if (category.includes('status_')) {
        for(let i=0; i<siblings.length; i++) {
            siblings[i].style.setProperty('opacity', '0.35', 'important');
            siblings[i].style.setProperty('filter', 'grayscale(100%)', 'important');
        }
        btn.style.setProperty('transform', 'none', 'important');          // 커지면 시트 밖으로 나가 잘린다
        btn.style.setProperty('box-shadow', 'inset 0 0 0 2px rgba(0,0,0,0.22)', 'important');
        btn.style.setProperty('box-sizing', 'border-box', 'important');   // 테두리가 생겨도 칸이 안 커지게
        btn.style.setProperty('opacity', '1', 'important');
        btn.style.setProperty('filter', 'grayscale(0%)', 'important');
        activeBorder = '2px solid var(--text-m)';

        let warningTxt = ''; let warningColor = ''; let warningBg = '';
        const isSolidFood = (localStorage.getItem('tosil_feedingStage') || '').includes('이유식');
        // ⚠️ 🟢 · 🚨 이모지였다 — 해열제 기록과 같은 색 점 (괜찮음 초록 · 바로 소아과 빨강)
        const DOT_OK = '<span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:#5A9E6F; margin-right:6px; vertical-align:1px;"></span>';
        const DOT_BAD = '<span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:#E0524F; margin-right:6px; vertical-align:1px;"></span>';

        if (category === 'status_golden') { 
            activeBg = '#D2A340'; activeColor = '#000'; window.trackerState.status = '황금색'; 
            warningTxt = DOT_OK + '흔히 보는 색이에요<br>평소와 다르거나 걱정되면 소아과에 물어보세요.'; warningColor = 'var(--success)'; warningBg = 'rgba(185, 138, 46, 0.1)';
        } else if (category === 'status_green') { 
            activeBg = '#4ADE80'; activeColor = '#FFF'; window.trackerState.status = '녹색'; 
            warningTxt = DOT_OK + '흔히 보는 색이에요<br>담즙 · 철분 든 분유 · 초록 채소 때문에 초록빛이 돌 수 있어요.'; warningColor = 'var(--success)'; warningBg = 'rgba(185, 138, 46, 0.1)';
        } else if (category === 'status_brown') { 
            activeBg = '#B45309'; activeColor = '#FFF'; window.trackerState.status = '갈색'; 
            /* ⚠️ 이유식 전 갈색 변에 '⚠️ 수분 부족 / 변비 의심' 이 빨갛게 떴다. 갈색은 흔한 색이다 (분유면 더). */
            if (isSolidFood) { warningTxt = '🟢 이유식을 먹으면 흔히 보는 색이에요'; warningColor = 'var(--success)'; warningBg = 'rgba(185, 138, 46, 0.1)'; }
            else { warningTxt = DOT_OK + '흔히 보는 색이에요<br>변이 딱딱하거나 아기가 힘들어하면 소아과에 물어보세요.'; warningColor = 'var(--success)'; warningBg = 'rgba(185, 138, 46, 0.1)'; }
        } else if (category === 'status_white') { 
            activeBg = 'var(--bg-sub)'; activeColor = 'var(--text-m)'; window.trackerState.status = '흰/회색';
            warningTxt = DOT_BAD + '흰색 · 회색 변은 바로 소아과에 보여 주세요<br>미루면 안 되는 색이에요. 기저귀를 사진으로 찍어 가세요.'; warningColor = 'var(--danger)'; warningBg = 'rgba(240, 68, 82, 0.1)';
        } else if (category === 'status_red') { 
            activeBg = 'var(--danger)'; activeColor = '#FFF'; window.trackerState.status = '붉은색';
            warningTxt = DOT_BAD + '피가 섞인 것 같으면 소아과에 보여 주세요<br>기저귀를 사진으로 찍어 두세요.'; warningColor = 'var(--danger)'; warningBg = 'rgba(240, 68, 82, 0.1)';
        } else if (category === 'status_black') { 
            activeBg = '#1F2937'; activeColor = '#FFF'; window.trackerState.status = '검은색';
            warningTxt = DOT_BAD + '까만 변이 계속되면 소아과에 보여 주세요<br>태어나고 처음 며칠은 태변이라 까매요.'; warningColor = 'var(--danger)'; warningBg = 'rgba(240, 68, 82, 0.1)';
        }
        const warningArea = document.getElementById('poop-warning-msg');
        if(warningArea) {
            warningArea.innerHTML = warningTxt; warningArea.style.color = warningColor;
            warningArea.style.background = warningBg; warningArea.style.padding = '10px 14px';
            warningArea.style.borderRadius = '12px'; warningArea.style.marginTop = '16px';
        }
    }

    // 4. 최종 색상 강제 입히기 (소변, 대변, 둘다 예외 없이 모두 보라색으로 덮어쓰기!)
    btn.style.setProperty('background', activeBg, 'important');
    btn.style.setProperty('color', activeColor, 'important');
    btn.style.setProperty('border', activeBorder, 'important');
    btn.style.setProperty('font-weight', '900', 'important');
    btn.removeAttribute('data-theme-src'); // 번역기 개입 차단

    // 5. 트래커 상태값 업데이트 로직
    if (category === 'breast_both') window.trackerState.status = '양쪽';
    else if (category === 'breast_left') window.trackerState.status = '왼쪽';
    else if (category === 'breast_right') window.trackerState.status = '오른쪽';
    else if (category.includes('med_')) {
        window.trackerState.subType = btn.innerText.replace(/^[^가-힣A-Za-z0-9]+/, '').trim();   // ⚠️ 예전엔 '🌡️ 해열제' 처럼 이모지까지 저장했다
        const customInput = document.getElementById('v-med-custom');
        if(customInput) customInput.value = '';
    } else if (category === 'feed') {
        const rawText = btn.innerText.replace(/[^가-힣]/g, '');
        const prevSub = window.trackerState.subType;
        if (rawText.includes('모유')) window.trackerState.subType = '모유';
        else if (rawText.includes('분유')) window.trackerState.subType = prevSub === '유축' ? '유축' : '분유';   // '분유/유축' 칸 — 유축으로 골라 뒀으면 그대로
        else if (rawText.includes('유축')) window.trackerState.subType = '유축';
        else window.trackerState.subType = rawText;
        if (typeof window.paintBottleKind === 'function') window.paintBottleKind();

        const mlArea = document.getElementById('feed-ml-area');
        const breastArea = document.getElementById('feed-breast-area');
        if (window.trackerState.subType === '모유') {
            if(mlArea) mlArea.style.display = 'none';
            if(breastArea) breastArea.style.display = 'block';
        } else {
            if(mlArea) mlArea.style.display = 'block';
            if(breastArea) breastArea.style.display = 'none';
            window.trackerState.status = '';
        }
    } else if (category === 'diaper_pee') {
        window.trackerState.subType = '소변';
        const statusArea = document.getElementById('diaper-status-area');
        if(statusArea) statusArea.style.display = 'none';
    } else if (category === 'diaper_poop') {
        window.trackerState.subType = '대변';
        const statusArea = document.getElementById('diaper-status-area');
        if(statusArea) statusArea.style.display = 'block';
    } else if (category === 'diaper_both') {
        window.trackerState.subType = '소변+대변';
        const statusArea = document.getElementById('diaper-status-area');
        if(statusArea) statusArea.style.display = 'block';
    } else if (category === 'sleep_day') window.trackerState.subType = '낮잠';
    else if (category === 'sleep_night') window.trackerState.subType = '밤잠';
};

window.clearMedButtons = function() {
    document.querySelectorAll('button[onclick*="med_"]').forEach(btn => {
        btn.style.setProperty('background', 'var(--bg-sub)', 'important');
        btn.style.setProperty('color', 'var(--text-sub)', 'important');
        btn.style.setProperty('border', 'none', 'important');
        btn.style.setProperty('font-weight', '700', 'important');
        btn.removeAttribute('data-theme-src'); 
    });
    window.trackerState.subType = ''; 
};

// 💡 [이유식 패치] 이유식 용량 미세 조절 버튼 (+10, -10)
window.adjustFoodAmount = function(change) {
    const inputEl = document.getElementById('v-food-amount');
    if(inputEl) {
        let currentVal = parseInt(inputEl.value) || 0;
        let newVal = currentVal + change;
        if(newVal < 0) newVal = 0; 
        
        inputEl.value = newVal;
        
        if (navigator.vibrate) navigator.vibrate(15);
        inputEl.style.transform = 'scale(1.1)';
        setTimeout(() => { inputEl.style.transform = 'scale(1)'; }, 150);
    }
};

window.closeTrackerSheet = function() {
    const overlay = document.getElementById('tracker-sheet-overlay');
    const content = document.getElementById('tracker-sheet-content');
    if (!overlay || !content) return;
    content.style.transform = 'translateY(100%)';
    setTimeout(() => { overlay.style.display = 'none'; }, 300);
    if(window.sleepInterval) clearInterval(window.sleepInterval);
};

window.startSleepTimer = function(sleepType) {
    localStorage.setItem('tosil_sleep_start', new Date().getTime());
    localStorage.setItem('tosil_sleep_type', sleepType || '낮잠'); 
    
    // ✨ 타이머를 켰으니 시트를 닫고 홈 화면 배너를 띄웁니다!
    window.closeTrackerSheet(); 
    if (typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    window.showToast("잠든 시각을 남겼어요");
};

window.stopSleepTimer = function() {
    const start = localStorage.getItem('tosil_sleep_start');
    if(!start) return;
    const end = new Date().getTime();
    const durationMins = Math.floor((end - parseInt(start)) / 60000);
    const sleepType = localStorage.getItem('tosil_sleep_type') || '낮잠'; 
    
  const startTime = parseInt(start);
    const startDate = new Date(startTime);
    const timeStr = `${String(startDate.getHours()).padStart(2,'0')}:${String(startDate.getMinutes()).padStart(2,'0')}`;
    let record = { id: 'trk_'+end, time: timeStr, timestamp: startTime, endTs: end, type: 'sleep', subType: sleepType, amount: durationMins };
    
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    records.unshift(record);
    records.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));   // ⚠️ 지난 시각으로 남긴 기록이 맨 앞에 오면 '마지막 수유' 가 틀렸다
    if(records.length > 1500) records.pop();   // 100개면 닷새치였다 (주간 통계 · 육퇴 시계 · 편지가 모자랐다)
    localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
    
    localStorage.removeItem('tosil_sleep_start');
    localStorage.removeItem('tosil_sleep_type'); 
    window.closeTrackerSheet();
    window.updateTrackerDashboard();
};

window.saveTrackerRecord = function() {
    if(!window.trackerState.type) return;

    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    let timeStr = "";
    let timestamp = new Date().getTime();
    const timeInputEl = document.getElementById('v-tracker-time');
    
    if (window.editingTrackerId) {
        const originalRecord = records.find(r => r.id === window.editingTrackerId);
        if (originalRecord) timestamp = originalRecord.timestamp; 
    }

    if (timeInputEl && timeInputEl.value) {
        timeStr = timeInputEl.value; 
        const [hours, minutes] = timeStr.split(':');
        
        let finalDate = new Date(); // 기본값: 현재(오늘)

        if (window.editingTrackerId) {
            // 수정 모드일 때는 오프셋 무시하고 기존 원본 기록의 날짜를 그대로 유지
            const originalRecord = records.find(r => r.id === window.editingTrackerId);
            if(originalRecord) finalDate = new Date(originalRecord.timestamp);
        } else {
            // 🌟 신규 기록일 땐 사용자가 선택한 어제/오늘(-1 or 0) 오프셋을 적용!
            finalDate.setDate(finalDate.getDate() + (window.trackerState.dateOffset || 0));
        }

        finalDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        timestamp = finalDate.getTime();

    } else {
        const now = new Date();
        now.setDate(now.getDate() + (window.trackerState.dateOffset || 0)); // 빈칸일 때도 오프셋 방어
        timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        timestamp = now.getTime();
    }

    let recordId = window.editingTrackerId ? window.editingTrackerId : 'trk_'+new Date().getTime();
    let record = { id: recordId, time: timeStr, timestamp: timestamp, type: window.trackerState.type };

    if (window.trackerState.type === 'feed') {
        if(!window.trackerState.subType) return alert('분유 · 모유 · 유축 중 하나를 골라 주세요');
        const amt = document.getElementById('v-feed-amount').value;
        if(!amt) return alert('먹은 양(ml)을 적어 주세요');
        record.subType = window.trackerState.subType;
        record.amount = parseInt(amt);
    } 
    else if (window.trackerState.type === 'diaper') {
        if(!window.trackerState.subType) return alert('소변인지 대변인지 골라 주세요');
        record.subType = window.trackerState.subType;
        record.status = (window.trackerState.subType === '소변') ? '' : (window.trackerState.status || '');
    }
    else if (window.trackerState.type === 'sleep') {
        const amt = document.getElementById('v-sleep-amount');
        if(!amt || !amt.value) return alert('잔 시간(분)을 적어 주세요');
        record.amount = parseInt(amt.value);
        if (window.editingTrackerId) {
            const originalRecord = records.find(r => r.id === window.editingTrackerId);
            if (originalRecord) record.subType = originalRecord.subType; 
        } else {
            record.subType = '낮잠'; 
        }
    }

    if (window.editingTrackerId) {
        const idx = records.findIndex(r => r.id === window.editingTrackerId);
        if(idx !== -1) records[idx] = record;
    } else {
        records.push(record);
    }
    
    records.sort((a, b) => b.timestamp - a.timestamp);
    if(records.length > 1500) records.pop();   // 100개면 닷새치였다 (주간 통계 · 육퇴 시계 · 편지가 모자랐다)
    localStorage.setItem('tosil_tracker_records', JSON.stringify(records));

    // 저장한 뒤에 — 수유량 정체기를 넘겼는지 본다
    if (typeof window.checkFeedPlateauBreakthrough === 'function') {
        window.checkFeedPlateauBreakthrough();
    }

    window.editingTrackerId = null; 
    window.closeTrackerSheet();
    window.updateTrackerDashboard(); 
};

window.editTrackerRecord = function(id) {
    // 🚨 스와이프 열려있던 뚜껑 강제로 원상복구
    const swipeContents = document.querySelectorAll('.swipe-content');
    swipeContents.forEach(el => { el.style.transform = 'translateX(0)'; });
    if(window.swipeState) window.swipeState.activeEl = null;

    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    let record = records.find(r => r.id === id);
    if (!record) return;
    
    // 현재 열려있는 통계/기록 창(z-index 99999)을 닫아줍니다!
    if (typeof window.closeStatsSheet === 'function') {
        window.closeStatsSheet();
    }
    
    // 🚨 창이 닫히는 애니메이션 시간(0.3초)을 기다렸다가 수정 창을 예쁘게 띄웁니다!
    setTimeout(() => {
        window.openTrackerSheet(record.type, id); 
    }, 300);
};

/* 고치는 창 제목 줄의 '지우기' — 창을 닫고 목록에서 지울 때와 같은 '지울까요?' 를 묻는다 */
window.deleteFromTrackerSheet = function () {
    const id = window.editingTrackerId;
    if (!id) return;
    window.closeTrackerSheet();
    setTimeout(() => window.deleteTrackerRecord(id), 320);
};

window.deleteTrackerRecord = function(id) {
    // 🚨 버튼 누르자마자 스와이프 열려있던 뚜껑 강제로 원상복구
    const swipeContents = document.querySelectorAll('.swipe-content');
    swipeContents.forEach(el => { el.style.transform = 'translateX(0)'; });
    if(window.swipeState) window.swipeState.activeEl = null;

    window.showConfirm("이 기록을 지울까요?", async function() {
        let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
        records = records.filter(r => r.id !== id);
        try { if (window.Topping) window.Topping.forgetTrk(id); } catch (e) {}   // 토핑 이유식이면 이유식 달력에서도 지운다
        
        if (typeof saveTrackerToFirebase === 'function') {
            await saveTrackerToFirebase(records);
            if(typeof window.flushOfflineQueue === 'function') window.flushOfflineQueue(); 
        } else {
            localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
            window.updateTrackerDashboard();
        }
        
        window.showToast("기록을 지웠어요");
    }, "🗑️", "삭제", "#D32F2F");
};

// 2. 전체 삭제 ('기록 · 통계' 창 맨 아래) — '삭제' 라고 적어야 눌린다
/* ⚠️ 같은 이름의 함수가 아래쪽에 한 벌 더 있었고 그쪽이 이겼다. 거기서 없는 함수(flushTrackerSync)를 불러서
      기록은 지워졌는데 '모두 지웠어요' 도 안 뜨고 오류가 났다. 하나로 합쳤다.
   ⚠️ 가족과 같이 쓰면 지운 기록은 묘비가 되어 가족 모두의 폰에서 사라진다. 묻는 말에 그걸 적는다. */
window.resetTrackerRecords = function() {
    const shared = !!localStorage.getItem('family_sync_code');
    const msg = shared
        ? "기록을 모두 지울까요?\n가족 모두의 폰에서도 지워지고, 되돌릴 수 없어요"
        : "기록을 모두 지울까요?\n지우면 되돌릴 수 없어요";
    showConfirm(msg, async function() {
        localStorage.removeItem('tosil_sleep_start');   // 재고 있던 잠도 멈춘다
        localStorage.removeItem('tosil_sleep_type');
        if (typeof window.saveTrackerToFirebase === 'function') {
            await window.saveTrackerToFirebase([]);
            if (typeof window.flushOfflineQueue === 'function') window.flushOfflineQueue();
        } else {
            localStorage.removeItem('tosil_tracker_records');
            window.updateTrackerDashboard();
        }
        showToast("기록을 모두 지웠어요");
    }, "⚠️", "전체 삭제", "#D32F2F", "삭제");
};

window.isHistoryView = false;

// 📊 기록·통계 바텀시트 열기
window.toggleTrackerHistory = function() {
    const records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    if (records.length === 0) {
        window.showToast("아직 기록이 없어요. 위에서 첫 기록을 남겨 보세요");
        return;
    }

    const overlay = document.getElementById('stats-sheet-overlay');
    const content = document.getElementById('stats-sheet-content');
    if (!overlay || !content) {   // 시트가 없으면 예전 방식으로 폴백
        window.isHistoryView = !window.isHistoryView;
        window.updateTrackerDashboard();
        return;
    }

    window.isHistoryView = true;
    window.__histFilter = 'all';                       // 종류별로 보기는 열 때마다 '전체' 로 시작
    overlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';          // 뒤쪽 스크롤 잠금
    setTimeout(() => { content.style.transform = 'translateY(0)'; }, 10);

    window.updateTrackerDashboard();                   // 내용 채우기
    // 목록이 창과 함께 스크롤한다 — 다시 열면 맨 위부터 (창이 숨어 있을 땐 0 을 넣어도 안 먹어서 연 뒤에)
    const sheetBody = document.getElementById('stats-sheet-body');
    if (sheetBody) sheetBody.scrollTop = 0;
};

// 📊 기록 · 통계 — 종류별로 보기 (전체 · 수유 · 잠 · 기저귀 · 약)
window.setHistFilter = function(k) {
    window.__histFilter = k || 'all';
    window.updateTrackerDashboard();
    const body = document.getElementById('stats-sheet-body'), top = document.getElementById('hist-top');
    if (body && top) {
        const y = top.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
        if (body.scrollTop > y) body.scrollTop = y;
    }
};

// 📊 바텀시트 닫기
window.closeStatsSheet = function() {
    const overlay = document.getElementById('stats-sheet-overlay');
    const content = document.getElementById('stats-sheet-content');
    window.isHistoryView = false;
    document.body.style.overflow = '';
    if (!overlay || !content) { window.updateTrackerDashboard(); return; }

    content.style.transform = 'translateY(100%)';
    setTimeout(() => {
        overlay.style.display = 'none';
        window.updateTrackerDashboard();                // 홈 대시보드 원상복구
    }, 300);
};

// ==========================================
// 📈 [신규] 기록 탭: 주간 통계 탭 전환 및 차트 렌더링 엔진
// ==========================================
window.trackerHistoryTab = 'daily'; // 기본 탭은 '일간 내역'

window.setTrackerHistoryTab = function(tabName) {
    window.trackerHistoryTab = tabName;

    // 🎨 선택된 탭 강조
    const d = document.getElementById('stats-tab-daily');
    const w = document.getElementById('stats-tab-weekly');
    if (d && w) {
        const on  = { background: 'var(--bg-card)', color: 'var(--text-title)' };
        const off = { background: 'transparent',    color: 'var(--text-sub)'   };
        Object.assign(d.style, tabName === 'daily'  ? on : off);
        Object.assign(w.style, tabName === 'weekly' ? on : off);
    }

    window.updateTrackerDashboard();
};

let trackerStatsChartObj = null;

window.drawTrackerStatsChart = function(records) {
    const canvas = document.getElementById('trackerStatsChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (trackerStatsChartObj) trackerStatsChartObj.destroy();

    // 최근 7일 라벨 및 데이터 추출
    const labels = [];
    const feedData = [];
    const sleepData = [];

    for (let i = 6; i >= 0; i--) {
        let d = new Date();
        d.setDate(d.getDate() - i);
        labels.push(`${d.getMonth() + 1}/${d.getDate()}`);
        
        let dailyFeed = 0;
        let dailySleepMins = 0;

        records.forEach(r => {
            let rd = new Date(r.timestamp);
            if (rd.getDate() === d.getDate() && rd.getMonth() === d.getMonth() && rd.getFullYear() === d.getFullYear()) {
                // 분유/유축 수유량 (ml) 합산
                if (r.type === 'feed' && r.subType !== '이유식' && r.subType !== '모유') dailyFeed += (parseInt(r.amount) || 0);
                // 수면 시간 (분) 합산
                if (r.type === 'sleep') dailySleepMins += (parseInt(r.amount) || 0);
            }
        });
        feedData.push(dailyFeed);
        sleepData.push(+(dailySleepMins / 60).toFixed(1)); // 시간 단위로 변환
    }

    trackerStatsChartObj = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    type: 'line',
                    label: '수면 (시간)',
                    data: sleepData,
                    borderColor: '#7F77DD',
                    backgroundColor: '#7F77DD',
                    yAxisID: 'ySleep',
                    tension: 0.4,
                    borderWidth: 3,
                    pointRadius: 4
                },
                {
                    type: 'bar',
                    label: '분유/유축 (ml)',
                    data: feedData,
                    backgroundColor: 'rgba(127, 119, 221, 0.8)',
                    borderRadius: 6,
                    yAxisID: 'yFeed'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { display: false } },
                yFeed: { type: 'linear', position: 'left', title: { display: true, text: '수유량(ml)', font: { size: 10 } } },
                ySleep: { type: 'linear', position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: '수면(시간)', font: { size: 10 } }, min: 0 }
            },
            plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } }
        }
    });
};

/* 😪 졸릴 때 알림 스위치 — 창 안에서는 눌러서 바꿔 두기만 하고, '저장하기' 에서 적는다 (텀 칸과 같게) */
function paintSleepySetting(on) {
    const row = document.getElementById('set-sleepy-row'), knob = document.getElementById('set-sleepy-knob');
    if (!row || !knob) return;
    row.setAttribute('aria-checked', on ? 'true' : 'false');
    row.setAttribute('data-on', on ? '1' : '0');
    knob.style.background = on ? '#7F77DD' : 'var(--border)';
    if (knob.firstElementChild) knob.firstElementChild.style.left = on ? '22px' : '3px';
}
window.toggleSleepySetting = function () {
    const row = document.getElementById('set-sleepy-row');
    paintSleepySetting(!(row && row.getAttribute('data-on') === '1'));
};
/* 🌱 바꿀 때 알림 스위치 (nextstep.js) — 졸릴 때 스위치와 같은 모양 · 같은 방식 */
function paintNextSetting(on) {
    const row = document.getElementById('set-next-row'), knob = document.getElementById('set-next-knob');
    if (!row || !knob) return;
    row.setAttribute('aria-checked', on ? 'true' : 'false');
    row.setAttribute('data-on', on ? '1' : '0');
    knob.style.background = on ? '#7F77DD' : 'var(--border)';
    if (knob.firstElementChild) knob.firstElementChild.style.left = on ? '22px' : '3px';
    const pv = document.getElementById('set-next-preview');      // 끄면 '다음 알림' 줄도 숨긴다
    if (pv) pv.style.display = (on && pv.textContent) ? 'block' : 'none';
}
window.toggleNextSetting = function () {
    const row = document.getElementById('set-next-row');
    paintNextSetting(!(row && row.getAttribute('data-on') === '1'));
};

/* 알림 간격 고르는 칸 — 숨은 칸(시간)에 값을 넣는다. 예전에 손으로 적은 값(5시간 · 1시간 15분 등)도 칸으로 하나 더 세운다 */
function paintIntervalChips(boxId, inputId, hours) {
    const box = document.getElementById(boxId), inp = document.getElementById(inputId);
    if (!box || !inp) return;
    const cur = parseFloat(inp.value);
    const list = hours.slice();
    if (!isNaN(cur) && cur >= 0 && list.indexOf(cur) === -1) list.push(cur);
    list.sort((a, b) => a - b);
    const label = h => {
        if (h === 0) return '끔';
        const whole = Math.floor(h), m = Math.round((h - whole) * 60);
        if (!whole) return m + '분';
        return whole + '시간' + (m === 30 ? ' 반' : (m ? ' ' + m + '분' : ''));
    };
    const paint = () => {
        const v = parseFloat(inp.value);
        box.querySelectorAll('button').forEach(b => {
            const on = parseFloat(b.getAttribute('data-h')) === v;
            b.setAttribute('aria-checked', on ? 'true' : 'false');
            b.style.background = on ? '#F0EEFB' : 'var(--bg-card)';
            b.style.borderColor = on ? '#7F77DD' : 'var(--border)';
            b.style.color = on ? '#6B63C9' : 'var(--text-m)';
        });
    };
    box.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px;';
    box.innerHTML = list.map(h => `<button type="button" role="radio" data-h="${h}" style="padding:9px 13px; border-radius:12px; border:1.5px solid var(--border); background:var(--bg-card); color:var(--text-m); font-family:inherit; font-size:13.5px; font-weight:800; cursor:pointer;">${label(h)}</button>`).join('');
    box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { inp.value = b.getAttribute('data-h'); paint(); }));
    paint();
}
window.openTrackerSettings = function() {
    const feedMins = localStorage.getItem('tosil_feed_interval') || 180;
    const diaperMins = localStorage.getItem('tosil_diaper_interval') || 180;
    /* ⚠️ 2.5시간(150분)으로 정해도 창을 다시 열면 2 로 보였고, 그대로 저장하면 2시간이 됐다. 소수점까지 보여 준다 */
    document.getElementById('set-feed-interval').value = parseFloat((feedMins / 60).toFixed(2));
    document.getElementById('set-diaper-interval').value = parseFloat((diaperMins / 60).toFixed(2));
    paintIntervalChips('set-feed-chips', 'set-feed-interval', [0, 1.5, 2, 2.5, 3, 3.5, 4]);
    paintIntervalChips('set-diaper-chips', 'set-diaper-interval', [0, 2, 3, 4]);
    paintSleepySetting(localStorage.getItem('tosil_sleepy_push') !== 'off');
    /* 다음에 올 '바꿀 때 알림' 하나 — '12월 25일 · 빨대컵으로 물을 줘 볼 때예요' (이미 때가 됐으면 '곧') */
    const pv = document.getElementById('set-next-preview');
    /* 이 폰에서 눌러 본 것 · 서버가 이미 보낸 것은 빼고 (nextstep.js). 서버 장부를 한 번 읽고 나서 다시 그린다 */
    const nextLine = function (n) {
        if (!pv) return;
        pv.textContent = (n && typeof window.nextStepWhen === 'function') ? '다음 알림 · ' + window.nextStepWhen(n) + ' · ' + String(n.t).replace(/^\S+\s+/, '') : '';
        const r = document.getElementById('set-next-row');
        paintNextSetting(!!(r && r.getAttribute('data-on') === '1'));
    };
    if (pv) {
        try { nextLine(typeof window.nextStepUpcoming === 'function' ? window.nextStepUpcoming()[0] || null : null); } catch (e) { nextLine(null); }
        if (typeof window.nextStepPeek === 'function') window.nextStepPeek().then(nextLine).catch(function () {});
    }
    paintNextSetting(localStorage.getItem('tosil_next_push') !== 'off');
    document.getElementById('tracker-settings-modal').style.display = 'flex';
};
window.closeTrackerSettingsForce = function() { document.getElementById('tracker-settings-modal').style.display = 'none'; };
window.closeTrackerSettings = function(e) { if(e.target.id === 'tracker-settings-modal') window.closeTrackerSettingsForce(); };

window.saveTrackerSettings = function() {
    /* 0 을 넣으면 '|| 3' 때문에 3시간이 됐다. 0 은 '알림 끔' 으로 받는다. */
    const num = function (id) { const v = parseFloat(document.getElementById(id).value); return (isNaN(v) || v < 0) ? 3 : v; };
    const fHour = num('set-feed-interval');
    const dHour = num('set-diaper-interval');
    localStorage.setItem('tosil_feed_interval', fHour * 60);
    localStorage.setItem('tosil_diaper_interval', dHour * 60);
    const sleepyRow = document.getElementById('set-sleepy-row');
    if (sleepyRow) localStorage.setItem('tosil_sleepy_push', sleepyRow.getAttribute('data-on') === '1' ? 'on' : 'off');
    const nextRow = document.getElementById('set-next-row');
    if (nextRow) localStorage.setItem('tosil_next_push', nextRow.getAttribute('data-on') === '1' ? 'on' : 'off');
    window.closeTrackerSettingsForce();
    window.updateTrackerDashboard();
    window.showToast("알림 설정을 저장했어요");
    if (typeof window.refreshCareAlarm === "function") window.refreshCareAlarm(true);
    if (typeof window.refreshNextStep === "function") window.refreshNextStep(true);
};
// ==========================================
// 👑 [엄마 모드 고도화] 초직관적 하이엔드 트래커 대시보드 (수면 엇갈림 완벽 자가치유 패치)
// ==========================================
// 💤 수면 기록 하나의 시작~종료 구간을 구한다 (구버전 기록 호환)
window.getSleepRange = function(r) {
    const start = Number(r.timestamp);
    const end = r.endTs ? Number(r.endTs) : start + (Number(r.amount) || 0) * 60000;
    return { start: start, end: end };
};

// 💤 [start~end] 구간 중 [rangeStart~rangeEnd] 안에 들어가는 분(minute)만 센다
window.minsInRange = function(start, end, rangeStart, rangeEnd) {
    const s = Math.max(start, rangeStart);
    const e = Math.min(end, rangeEnd);
    return Math.max(0, Math.floor((e - s) / 60000));
};

window.updateTrackerDashboard = function() {
    // 📊 히스토리 뷰면 바텀시트 안에, 아니면 홈 화면에 그린다
    const sheetBody = document.getElementById('stats-sheet-body');
    const container = (window.isHistoryView && sheetBody)
        ? sheetBody
        : document.getElementById('tracker-stats-container');
    if(!container) return;

    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    const now = new Date();
    const nowTime = now.getTime(); 
    
    const getStatusColor = (status) => {
        if(!status) return 'var(--text-m)';
        if(status.includes('황금')) return '#B98A2E';
        if(status.includes('녹색') || status.includes('녹변')) return '#22C55E';
        if(status.includes('갈색')) return '#B45309';
        if(status.includes('흰') || status.includes('회색')) return '#9CA3AF';
        if(status.includes('붉은') || status.includes('혈변')) return '#EF4444';
        if(status.includes('검은')) return '#374151';
        return 'var(--text-m)';
    };

   // --- 히스토리 뷰 (펼쳐보기) 렌더링 시작 ---
    if (window.isHistoryView) {
        if(records.length === 0) {
            container.innerHTML = `
                <div style="padding:40px 20px; text-align:center; background:var(--bg-sub); border-radius:16px; border:1px dashed var(--border);">
                    <div style="font-size:32px; margin-bottom:12px;">🐣</div>
                    <div style="font-size:14.5px; font-weight:800; color:var(--text-m); margin-bottom:6px;">아직 기록된 일과가 없어요</div>
                    <div style="font-size:12.5px; color:var(--text-s); line-height:1.5; word-break:keep-all;">오늘도 육아 출근 완료<br>우리 아기의 첫 맘마 기록을 남겨볼까요?</div>
                </div>
                <button class="btn-main" onclick="window.closeStatsSheet()" style="width:100%; margin-top:12px; padding:14px; font-size:14px; background:#F7F3ED !important; color:#7A6F68 !important; border:1px solid #EDE6DE !important; border-radius:14px; box-shadow:none !important;">닫기 ›</button>
            `;
        } else {
            const oneWeekAgo = nowTime - (7 * 24 * 60 * 60 * 1000);
            let weekFeedAmt = 0, weekSleepMins = 0, weekDiaperCount = 0, activeDays = new Set();
            
            records.forEach(r => {
                if(r.timestamp >= oneWeekAgo) {
                    activeDays.add(new Date(r.timestamp).toDateString());
                    if (r.type === 'feed' && r.subType !== '이유식' && r.subType !== '모유') weekFeedAmt += (parseInt(r.amount) || 0);
                    if (r.type === 'sleep') weekSleepMins += (parseInt(r.amount) || 0);
                    if (r.type === 'diaper') weekDiaperCount++;
                }
            });

            const dayDiv = activeDays.size > 0 ? activeDays.size : 1;
            let avgFeed = Math.round(weekFeedAmt / dayDiv);
            let avgSleepMins = Math.round(weekSleepMins / dayDiv);
            let avgDiaper = Math.round(weekDiaperCount / dayDiv);
            let avgToday = false;
            /* ⚠️ 168시간 안의 기록을 기록한 날 수로 나눴다. 반나절뿐인 오늘과 이레 전이 하루씩으로 세어져
                  평균이 늘 낮게 나왔다 (매일 1,080ml 먹는 집이 1,003ml). 어제까지 이레로 센다 (statweek.js — 막대와 같은 셈).
                  어제까지 기록한 날이 없으면(쓰기 시작한 첫날) 오늘 숫자를 '오늘' 로 적는다 */
            const weekAvg = (typeof window.statWeekAvg === 'function') ? window.statWeekAvg(records, nowTime) : undefined;
            if (weekAvg) {
                avgFeed = Math.round(weekAvg.ml); avgSleepMins = Math.round(weekAvg.sleep); avgDiaper = Math.round(weekAvg.diaper);
            } else if (weekAvg === null) {
                const t = window.statWeekDays(records, nowTime).pop();
                avgToday = true; avgFeed = t.ml; avgSleepMins = t.night + t.nap; avgDiaper = t.diaper;
            }
            /* ⚠️ 쓰기 시작한 지 이틀째인데도 '지난 7일 평균' 이라고 적혔다. 어제까지 이레 중 기록한 날이 일곱이 안 되면 그 날 수를 말한다 */
            const avgTitle = avgToday ? '오늘' : (weekAvg && weekAvg.days < 7 ? `기록한 ${weekAvg.days}일 평균` : '지난 7일 평균');
            const avgSleepH = Math.floor(avgSleepMins / 60);
            const avgSleepM = avgSleepMins % 60;
            const U = (u, mr) => `<span style="font-size:11px; margin-left:2px;${mr ? ' margin-right:2px;' : ''}">${u}</span>`;
            /* ⚠️ '하루 수유량' 칸이 분유 · 유축 ml 만 셌다. 모유만 먹이는 집은 날마다 적어도 '기록 없음' 이었다.
                  ml 가 있으면 ml 아래에 횟수(와 모유 분), 없으면 횟수를 크게 · 모유 분을 아래에.
                  이유식은 칸 아래 한 줄로 — 먹은 날로만 나눈다 (막 시작한 주에 이레로 나누면 반도 안 된다) */
            const fsrc = weekAvg || (avgToday ? window.statWeekDays(records, nowTime).pop() : null);
            const rnd = (v) => Math.round(Number(v) || 0);
            const feedTile = (() => {
                const per = avgToday ? '' : '하루 ';
                const ml = rnd(avgFeed), n = fsrc ? rnd(fsrc.feeds) : 0, br = fsrc ? rnd(fsrc.breast) : 0;
                if (ml > 0) return { label: per + '수유량', value: ml.toLocaleString('ko-KR') + U('ml'), sub: [n ? n + '번' : '', br ? '모유 ' + br + '분' : ''].filter(Boolean).join(' · ') };
                if (n > 0) return { label: per + '수유', value: n + U('번'), sub: br ? '모유 ' + br + '분' : '' };
                return { label: per + '수유량', value: '<span style="font-size:12px; color:#C4B5A9;">기록 없음</span>', sub: '' };
            })();
            const foodLine = (() => {
                if (!fsrc) return '';
                const g = rnd(fsrc.food), k = Math.round((Number(fsrc.foods) || 0) * 10) / 10;
                if (!(g > 0) && !(k > 0)) return '';
                const amt = [g > 0 ? g.toLocaleString('ko-KR') + 'g' : '', k > 0 ? k + '번' : ''].filter(Boolean).join(' · ');
                if (avgToday || !weekAvg) return '이유식 · 오늘 ' + amt;
                return '이유식 · 먹은 날 하루 ' + amt + (weekAvg.foodDays < weekAvg.days ? ` <span style="color:#A3958A; font-weight:700;">(${weekAvg.days}일 중 ${weekAvg.foodDays}일)</span>` : '');
            })();

            /* 맘마 · 잠 · 기저귀를 고르면 그 종류의 지난 7일 막대가 평균 칸 자리에 뜬다 (statweek.js) */
            const weekCard = ((window.__histFilter || 'all') !== 'all' && typeof window.statWeekCard === 'function')
                ? window.statWeekCard(window.__histFilter, records, nowTime) : '';
            let historyHtml = weekCard || `
                <div style="background: #FAF7F2; padding: 16px; border-radius: 16px; border: 1px solid #EDE6DE; margin-bottom: 16px;">
                    <div style="font-size: 13px; font-weight: 900; color: #7F77DD; margin-bottom: 12px; display:flex; align-items:center; gap:6px;">
                        ${avgTitle}
                    </div>
                    <!-- ⚠️ 칸 이름이 '평균 수유량 825ml' 였다. 한 번에 먹는 양으로 읽혀서 '하루' 라고 적는다 (기록한 날 수로 나눈 하루 평균) -->
                    <div style="display: flex; justify-content: space-between; text-align: center; gap: 8px;">
                        <div style="flex:1; background:#FFF; padding:10px 4px; border-radius:12px; border:1px solid #F7F3ED; box-shadow:0 2px 4px rgba(0,0,0,0.02);">
                            <div style="font-size:11px; color:#A3958A; font-weight:800; margin-bottom:4px;">${feedTile.label}</div>
                            <div style="font-size:14px; font-weight:900; color:#5A4D44;">${feedTile.value}</div>
                            ${feedTile.sub ? `<div style="font-size:10.5px; color:#A3958A; font-weight:700; margin-top:3px; white-space:nowrap;">${feedTile.sub}</div>` : ''}
                        </div>
                        <div style="flex:1; background:#FFF; padding:10px 4px; border-radius:12px; border:1px solid #F7F3ED; box-shadow:0 2px 4px rgba(0,0,0,0.02);">
                            <div style="font-size:11px; color:#A3958A; font-weight:800; margin-bottom:4px;">${avgToday ? '기저귀' : '하루 기저귀'}</div>
                            <div style="font-size:14px; font-weight:900; color:#5A4D44;">${Number(avgDiaper) ? avgDiaper + U('번') : '<span style="font-size:12px; color:#C4B5A9;">기록 없음</span>'}</div>
                        </div>
                        <div style="flex:1; background:#FFF; padding:10px 4px; border-radius:12px; border:1px solid #F7F3ED; box-shadow:0 2px 4px rgba(0,0,0,0.02);">
                            <div style="font-size:11px; color:#A3958A; font-weight:800; margin-bottom:4px;">${avgToday ? '수면' : '하루 수면'}</div>
                            <div style="font-size:14px; font-weight:900; color:#5A4D44;">${avgSleepMins > 0 ? (avgSleepH ? avgSleepH + U('시간', avgSleepM) : '') + (avgSleepM ? avgSleepM + U('분') : '') : '<span style="font-size:12px; color:#C4B5A9;">기록 없음</span>'}</div>
                        </div>
                    </div>
                    ${foodLine ? `<div style="margin-top:10px; padding-top:10px; border-top:1px dashed #EDE6DE; font-size:12px; font-weight:800; color:#7A6F68;">${foodLine}</div>` : ''}
                </div>
            `;

            /* 종류별로 보기 — '마지막 대변이 언제였지' · '수유 간격이 어떻게 되지' 를 긴 목록을 훑지 않고 본다.
               날짜 칸의 하루 합계는 종류와 상관없이 그대로 둔다. */
            const F = window.__histFilter || 'all';
            // '맘마' 는 앱 전체에서 쓰는 이름 (홈 · 기록 단추 · 주간 카드) — 수유와 이유식을 같이 담는다
            // 순서는 홈 기록 단추와 같이 맘마 · 기저귀 · 잠
            const FILTERS = [['all', '전체'], ['feed', '맘마'], ['diaper', '기저귀'], ['sleep', '잠']]
                .concat(records.some(r => r.type === 'med') ? [['med', '약']] : []);
            /* 목록은 창 하나로 스크롤한다 (예전엔 목록만 200~320px 창 안에서 따로 움직였다 — 기록이 두세 줄씩만 보였다).
               내려가도 거르는 칸은 맨 위에 붙어 있다. hist-top 은 거르는 칸이 원래 있던 자리 (setHistFilter 가 쓴다) */
            historyHtml += '<div id="hist-top" style="height:0;"></div>' +
                '<div id="hist-filters" style="display:flex; gap:6px; margin:-6px 0 4px; padding:6px 0; overflow-x:auto; -webkit-overflow-scrolling:touch; position:sticky; top:0; z-index:3; background-color:var(--bg-card);">' +
                FILTERS.map(([k, label]) => {
                    const on = (F === k);
                    return `<button type="button" onclick="window.setHistFilter('${k}')" style="flex-shrink:0; padding:8px 15px; border-radius:20px; border:1px solid ${on ? '#4A413C' : 'var(--border)'}; background-color:${on ? '#4A413C' : 'var(--bg-card)'}; color:${on ? '#FFF' : 'var(--text-s)'}; font-size:13px; font-weight:800; cursor:pointer; font-family:inherit;">${label}</button>`;
                }).join('') + '</div>';

            // 수유만 볼 때 — 앞 수유와의 간격 (이유식은 빼고 분유 · 모유 · 유축끼리, 하루가 넘게 벌어진 건 안 적는다)
            const gapOf = {};
            const fmtMin = (m) => { m = Math.round(m); const h = Math.floor(m / 60), mm = m % 60; return h ? (h + '시간' + (mm ? ' ' + mm + '분' : '')) : (mm + '분'); };
            let insight = '';
            if (F === 'feed') {
                const milk = records.filter(r => r.type === 'feed' && r.subType !== '이유식').sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
                for (let i = 0; i < milk.length - 1; i++) {
                    const g = (Number(milk[i].timestamp) - Number(milk[i + 1].timestamp)) / 60000;
                    if (g > 0 && g < 24 * 60) gapOf[milk[i].id] = g;
                }
                const day = milk.filter(r => Number(r.timestamp) >= nowTime - 86400000);
                const gaps = day.map(r => gapOf[r.id]).filter(Boolean);
                if (day.length) insight = `지난 24시간 수유 ${day.length}번` + (gaps.length ? ` · 평균 간격 ${fmtMin(gaps.reduce((a, b) => a + b, 0) / gaps.length)}` : '');
            } else if (F === 'diaper') {
                const day = records.filter(r => r.type === 'diaper' && Number(r.timestamp) >= nowTime - 86400000);
                const poo = day.filter(r => r.subType !== '소변').length;
                if (day.length) insight = `지난 24시간 기저귀 ${day.length}번` + (poo ? ` · 대변 ${poo}번` : '');
            }
            // 한 줄 요약이 있으면 '왼쪽으로 밀면' 안내 자리에 둔다 (창 높이가 그대로라 목록이 안 줄어든다)
            if (insight) historyHtml += `<div id="hist-insight" style="font-size:13px; font-weight:800; color:var(--text-m); background:var(--bg-sub); padding:10px 12px; border-radius:12px; margin-bottom:12px; text-align:center;">${insight}</div>`;

            let grouped = {};
            records.forEach(r => {
                const d = new Date(r.timestamp);
                const dateKey = `${d.getMonth()+1}월 ${d.getDate()}일`;
                if(!grouped[dateKey]) grouped[dateKey] = [];
                grouped[dateKey].push(r);
            });
            
            historyHtml += `
                ${insight ? '' : `<div style="background:var(--bg-sub); color:var(--text-s); font-size:12px; font-weight:800; padding:10px; border-radius:12px; margin-bottom:12px; text-align:center; border: 1px dashed var(--border);">
                    기록을 <span style="color:var(--text-m);">왼쪽으로 밀면</span> 고치거나 지울 수 있어요
                </div>`}
                <div id="hist-list" style="position:relative;">
            `;

            let shownAny = false;
            // 날짜 칸 옆 생후일수 — 홈의 D+228일 과 같은 셈 (태어난 날이 D-Day). 태어나기 전 날짜에는 안 붙인다
            const birth0 = (() => {
                const v = localStorage.getItem('tosil_startDate');
                if (!v || typeof window.parseLocalDate !== 'function') return null;
                const d = window.parseLocalDate(v);
                if (!d || isNaN(d.getTime())) return null;
                d.setHours(0, 0, 0, 0);
                return d.getTime();
            })();
           // 아래 트래커 카드들과 동일하게 둥글고 하얀 예쁜 카드로 렌더링!
            for(let date in grouped) {
                const shown = (F === 'all') ? grouped[date] : grouped[date].filter(r => r.type === F);
                if (!shown.length) continue;                   // 그날 그 종류가 없으면 날짜 칸도 안 그린다
                shownAny = true;
                const dayStart = new Date(Number(grouped[date][0].timestamp)).setHours(0, 0, 0, 0);
                const dNum = (birth0 != null) ? Math.round((dayStart - birth0) / 86400000) : -1;
                // data-hday — 위 막대를 누르면 이 자리로 온다 (statweek.js). 날짜 칸은 sticky 라 칸 대신 앞에 둔 표식으로 잰다
                historyHtml += `
                    <div data-hday="${dayStart}" style="height:0;"></div>
                    <div style="position: sticky; top: var(--hist-sticky, -1px); z-index: 10; background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px 10px 16px; margin-bottom: 8px; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
                        <div style="font-size: 14px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;">${date}${dNum >= 0 ? `<span data-dplus style="font-size: 12px; font-weight: 800; color: var(--text-s); margin-left: 6px;">· ${dNum === 0 ? '태어난 날' : 'D+' + dNum}</span>` : ''}</div>
                        ${window.getDailySummaryHtml(grouped[date], { dayStart: dayStart, all: records })}
                    </div>
                `;
                
                shown.forEach(r => {
                    /* 홈 기록하기 버튼과 같은 그림 (index.html 의 bn-…) — 예전엔 🍼 💩 💧 🌙 이모지 */
                    let icon = '✨';
                    if (r.type === 'feed') icon = bnIco(r.subType === '이유식' ? 'spoon' : String(r.subType || '').indexOf('모유') > -1 ? 'breast' : 'bottle', 24);
                    else if (r.type === 'sleep') icon = bnIco(r.subType === '밤잠' ? 'moon' : 'sun', 24);
                    else if (r.type === 'diaper') icon = bnIco(r.subType === '소변' ? 'drop' : r.subType === '대변' ? 'poop' : 'both', 24);
                    else if (r.type === 'med') icon = bnIco('pill', 24);

                    let txt = '';
                    let subLine = '';   // 둘째 줄 (토핑 이유식 재료)
                    /* ⚠️ time("14:10") 칸이 없는 기록이 하나라도 있으면 아래 split 에서 멈췄고, 안전망이 오류를 삼켜서
                          '기록 · 통계' 창이 제목만 남은 빈 창이 됐다. 시각은 timestamp 로 채운다. */
                    const hhmmOf = (ts) => { const d = new Date(Number(ts)); return isNaN(d.getTime()) ? '' : String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'); };
                    let displayTime = r.time || hhmmOf(r.timestamp); 
                    
                    if(r.type === 'feed') {
                        if (r.subType === '모유') txt = (Number(r.left) > 0 && Number(r.right) > 0)
                            ? `모유 (왼 ${Number(r.left)} · 오 ${Number(r.right)}) ${r.amount}분`      // 타이머로 왼쪽 · 오른쪽을 따로 잰 것 (빌드 235)
                            : `모유 (${r.status}) ${r.amount}분`;
                        /* ⚠️ 이유식도 'ml' 로 적혀 있었다 (이유식은 g).
                              토핑이면 재료는 아랫줄에 '소고기 20g' 처럼 (같은 줄에 붙이면 '40g 소고기 20' 이 한 덩어리로 읽혔다) */
                        else if (r.subType === '이유식') {
                            txt = `이유식 ${r.amount}g`;
                            if (Array.isArray(r.parts) && r.parts.length) subLine = r.parts.map(p => String(p.n).replace(/[<>&"']/g, '') + ' ' + (parseInt(p.g) || 0) + 'g').join(' · ');
                        }
                        else txt = `${r.subType} ${r.amount}ml`;
                    }
                    else if(r.type === 'diaper') {
                        /* '소변+대변' 이 더하기 기호째 그대로 적혔다 — 오늘 하루 칸과 같게 '소변 · 대변' */
                        const dw = (r.subType === '소변+대변' || r.subType === '둘 다') ? '소변 · 대변' : (r.subType || '기저귀');
                        if (r.status) {
                            const sColor = getStatusColor(r.status);
                            txt = `${dw} / <span style="color:${sColor}; font-weight:900;">${r.status}</span>`;
                        } else {
                            txt = `${dw}`;
                        }
                    }
                    else if(r.type === 'sleep') {
                        if (r.amount === 0) {
                            txt = `<span style="color:#7F77DD">${r.subType || '낮잠'} (자는 중)</span>`;
                        } else {
                            let h = Math.floor(r.amount / 60);
                            let m = r.amount % 60;
                            let durText = h > 0 ? (m ? `${h}시간 ${m}분` : `${h}시간`) : `${m}분`;   // '낮잠 1시간 0분' 이 아니라 '1시간'
                            txt = `${r.subType || '낮잠'} <span style="color:#7F77DD;">${durText}</span>`;
                            // timestamp 가 글자로 들어 있으면 '+' 가 이어 붙이기가 된다 — 숫자로 바꿔서 더한다
                            let dEnd = new Date(Number(r.timestamp) + (Number(r.amount) * 60000));
                            let endStr = `${String(dEnd.getHours()).padStart(2,'0')}:${String(dEnd.getMinutes()).padStart(2,'0')}`;
                            displayTime = `${r.time || hhmmOf(r.timestamp)} ~ ${endStr}`; 
                        }
                    }
                    // 투약 기록 텍스트 추가!
                    else if(r.type === 'med') {
                        txt = `<span style="color:#A07722">${String(r.subType || '').replace(/^[^가-힣A-Za-z0-9]+/, '')}</span>`;   // 옛 기록의 '🌡️ ' 를 뗀다
                    }
                    
                    historyHtml += `
                        <div class="swipe-list-item" data-kind="${r.type === 'med' ? 'med' : 'rec'}" style="position:relative; margin-bottom:8px; border-radius:12px; background:var(--bg-card); border:1px solid #EDE6DE; overflow:hidden;">
                            
                            <!-- div를 button으로 교체! (iOS 터치 씹힘 해결) -->
                            <div style="position:absolute; top:0; right:0; height:100%; display:flex; z-index:1;">
                                <button type="button" onclick="window.editTrackerRecord('${r.id}')" style="background:#F0EEFB; color:#7F77DD; width:65px; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; font-weight:800; font-size:12px; cursor:pointer; border:none; padding:0; outline:none; pointer-events:auto;">
                                    <svg class="bn-ico" width="20" height="20" aria-hidden="true" style="margin-bottom:3px; color:#7F77DD;"><use href="#bn-pencil"/></svg>수정
                                </button>
                                <button type="button" onclick="window.deleteTrackerRecord('${r.id}')" style="background:#FFF0F1; color:#D32F2F; width:65px; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; font-weight:800; font-size:12px; cursor:pointer; border:none; padding:0; outline:none; pointer-events:auto;">
                                    <svg class="bn-ico" width="20" height="20" aria-hidden="true" style="margin-bottom:3px; color:#D32F2F;"><use href="#bn-trash"/></svg>삭제
                                </button>
                            </div>
                            
                            <!-- transform:translateZ(0) 추가 (iOS 화면 렌더링 버그 방어) -->
                            <div class="swipe-content" data-id="${r.id}" style="position:relative; z-index:2; background:var(--bg-card); display:flex; justify-content:space-between; align-items:center; padding:14px 4px; transition:transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1); transform:translateZ(0);"
                                 ontouchstart="window.handleSwipeStart(event)" 
                                 ontouchmove="window.handleSwipeMove(event)" 
                                 ontouchend="window.handleSwipeEnd(event, this)">
                                
                                <div style="width: 50px; font-size:13px; font-weight:800; color:#A3958A; text-align:left; flex-shrink:0; padding-left:4px;">
                                    ${String(displayTime || '').split(' ~ ')[0]} 
                                </div>
                                
                                <div style="display:flex; gap:12px; align-items:center; flex:1; min-width:0;">
                                    <div style="font-size:18px; flex-shrink:0; background:var(--bg-sub); width:36px; height:36px; display:flex; align-items:center; justify-content:center; border-radius:10px;">${icon}</div>
                                    <div style="min-width:0;">
                                        <div style="font-weight:900; color:var(--text-m); font-size:14px; margin-bottom:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${txt}</div>
                                        ${subLine ? `<div style="color:#A3958A; font-weight:700; font-size:12px; line-height:1.45; word-break:keep-all;">${subLine}</div>` : ''}
                                        ${gapOf[r.id] ? `<div style="color:#A3958A; font-weight:700; font-size:11.5px;">수유 간격 ${fmtMin(gapOf[r.id])}</div>` : ''}
                                        ${displayTime.includes('~') ? `<div style="color:#C4B5A9; font-weight:700; font-size:11.5px;">${displayTime}</div>` : ''}
                                    </div>
                                </div>
                                
                                <div style="color:#D1D6DB; font-size:18px; padding-right:8px; opacity:0.6; pointer-events:none; flex-shrink:0;">‹</div>
                            </div>
                        </div>
                    `;
                });
            }
            if (!shownAny) historyHtml += `<div style="padding:28px 12px; text-align:center; font-size:13px; font-weight:700; color:var(--text-s);">이 종류는 아직 기록이 없어요</div>`;
            historyHtml += '</div>';

            historyHtml += `
                <div style="display:flex; gap:8px; margin-top:16px;">
                    <button class="btn-main" onclick="window.closeStatsSheet()" style="flex:1; margin:0; font-size:14px; padding:14px; border-radius:12px; box-shadow:none !important;">닫기</button>
                    <button onclick="window.resetTrackerRecords()" style="background:transparent; border:none; color:#C4B5A9; font-size:12px; font-weight:700; padding:12px 8px; cursor:pointer; text-decoration:underline; text-underline-offset:3px; flex-shrink:0;">전체 삭제</button>
                </div>
            `;
            container.innerHTML = historyHtml;
            // 날짜 칸은 맨 위에 붙은 거르는 칸 바로 밑에 붙는다 (같이 맨 위에 붙으면 날짜 칸이 거르는 칸을 덮었다)
            const hf = document.getElementById('hist-filters');
            if (hf && container === sheetBody) sheetBody.style.setProperty('--hist-sticky', (hf.offsetHeight - 1) + 'px');
        }
        container.style.display = 'block';
        return;
    }

    // 끝나지 않은 잠 기록을 스스로 정리한다
    const activeSleepRecords = records.filter(r => r.type === 'sleep' && r.amount === 0);
    let sleepStartTime = localStorage.getItem('tosil_sleep_start');
    
    if (activeSleepRecords.length > 0) {
        if (!sleepStartTime) {
            sleepStartTime = activeSleepRecords[0].timestamp.toString();
            localStorage.setItem('tosil_sleep_start', sleepStartTime);
            localStorage.setItem('tosil_sleep_type', activeSleepRecords[0].subType || '낮잠');
        }
        records = records.filter(r => !(r.type === 'sleep' && r.amount === 0));
        localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
    }

    const lastCompletedSleep = records.find(r => r.type === 'sleep' && r.amount > 0); 
    if (sleepStartTime && lastCompletedSleep) {
        const sleepEndTime = lastCompletedSleep.timestamp + (lastCompletedSleep.amount * 60000);
        if (sleepEndTime >= parseInt(sleepStartTime)) {
            localStorage.removeItem('tosil_sleep_start');
            localStorage.removeItem('tosil_sleep_type');
            sleepStartTime = null; 
        }
    }

    const isSleeping = !!sleepStartTime; 
    const isAwake = !isSleeping;
    
    let wakeTimeHtml = "";
    
    // 💡 [배너] 현재 상태(깨시/수면중) 렌더링
    if (isAwake) {
        if (lastCompletedSleep) {
            const sleepEndTime = Number(lastCompletedSleep.timestamp) + (lastCompletedSleep.amount * 60000);
            const awakeMins = Math.max(0, Math.floor((nowTime - sleepEndTime) / 60000));
            const hours = Math.floor(awakeMins / 60);
            const mins = awakeMins % 60;
            
            wakeTimeHtml = `<div style="background:var(--bg-card); padding:14px 18px; border-radius:16px; margin-bottom:14px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.02);">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:20px;">⏰</span>
                    <div>
                        <div style="font-size:11px; font-weight:800; color:#A3958A; margin-bottom:2px;">기상 후 경과 시간</div>
                        <div style="font-size:15px; font-weight:900; color:#7F77DD;">${hours}시간 ${mins}분째 깨어있어요</div>
                    </div>
                </div>
               <div style="font-size:11.5px; font-weight:700; color:#A3958A; background:var(--bg-sub); padding:6px 10px; border-radius:10px;">깨어 있어요</div>
            </div>`;
        }
    } else {
        const currentSleepStart = Number(sleepStartTime);
        const sleepMins = Math.max(0, Math.floor((nowTime - currentSleepStart) / 60000));
        const hours = Math.floor(sleepMins / 60);
        const mins = sleepMins % 60;
        
        const currentSleepType = localStorage.getItem('tosil_sleep_type') || '낮잠';
        // ⚠️ 🌙 · ☀️ 이모지였다 — 달 · 해 그림 (기록 창 · 홈 버튼과 같은 그림)
        const sleepIcon = bnIco(currentSleepType === '밤잠' ? 'moon' : 'sun', 22);

        wakeTimeHtml = `<div class="sleep-banner-box" style="background:linear-gradient(135deg, #F3F0FF, #EDE9FE); padding:14px 18px; border-radius:16px; margin-bottom:14px; border:1px solid #D8C6FE; display:flex; justify-content:space-between; align-items:center;">
            <div style="display:flex; align-items:center; gap:10px;">
                ${sleepIcon}
                <div class="sleep-banner-text2" style="font-size:15px; font-weight:900; color:#6C31F6;">${hours}시간 ${mins}분째 자는 중</div>
            </div>
        </div>`;
    }

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 86400000;

    const todayRecords = records.filter(r => {
        if (r.type === 'sleep') {
            const sr = window.getSleepRange(r);
            return sr.end > todayStart && sr.start < todayEnd;   // 오늘과 겹치기만 하면 포함
        }
        return r.timestamp >= todayStart && r.timestamp < todayEnd;
    });
    
    // 하루의 띠 — 24시간을 하나의 띠로. 밤은 어둡게, 잠은 채워서.
    let sleepBlocks = "";
    let feedDots = "";
    let foodDots = "";
    let diaperDots = "";
    let sleepCount = 0;
    let longestSleep = 0;
    let longestStart = null;
    let longestEnd = null;
    let sleepsStartedToday = 0;
    let longestIsNow = false;

    const timeOverlapMap = {};
    todayRecords.forEach(r => {
        const d = new Date(r.timestamp);
        const startPercent = ((d.getHours() * 60) + d.getMinutes()) / 1440 * 100;
        const timeKey = `${d.getHours()}:${d.getMinutes()}`;
        if (!timeOverlapMap[timeKey]) timeOverlapMap[timeKey] = 0;
        const offsetPx = timeOverlapMap[timeKey] * 5;
        timeOverlapMap[timeKey]++;

        if (r.type === "sleep") {
            const sr = window.getSleepRange(r);
            const s = Math.max(sr.start, todayStart);
            const e = Math.min(sr.end, todayEnd);
            if (e > s) {
                /* ⚠️ 띠는 오늘 안쪽만 그리지만, 설명은 실제 잠으로 말한다.
                      어젯밤 8시 40분부터 잔 잠을 '새벽 12시에 잠들어 … 6시간 30분' 으로 잘라 말했다. */
                const full = Math.floor((sr.end - sr.start) / 60000);
                sleepCount++;
                if (sr.start >= todayStart) sleepsStartedToday++;
                if (full > longestSleep) { longestSleep = full; longestStart = sr.start; longestEnd = sr.end; }
                const left = (s - todayStart) / 86400000 * 100;
                const width = Math.max((e - s) / 86400000 * 100, 0.9);
                sleepBlocks += `<span style="position:absolute; left:${left}%; width:${width}%; height:100%; background-color:#7F77DD !important; border-radius:7px; -webkit-print-color-adjust:exact; print-color-adjust:exact;"></span>`;
            }
        } else if (r.type === "feed") {
            /* ⚠️ 이유식 점(빈 동그라미)이 맘마 줄에 섞여 있는데 줄 끝 숫자는 수유만 셌다 — 점 일곱 개에 '4번'.
                  이유식은 제 줄에 따로 찍고 따로 센다 */
            const dot = `<span style="position:absolute; left:calc(${startPercent}% + ${offsetPx}px); top:50%; width:7px; height:7px; margin:-3.5px 0 0 -3.5px; ${r.subType === '이유식' ? 'background-color:transparent !important; border:2px solid #EF9F27; box-sizing:border-box;' : 'background-color:#EF9F27 !important;'} border-radius:50%; -webkit-print-color-adjust:exact; print-color-adjust:exact;"></span>`;
            if (r.subType === '이유식') foodDots += dot; else feedDots += dot;
        } else if (r.type === "diaper") {
            diaperDots += `<span style="position:absolute; left:calc(${startPercent}% + ${offsetPx}px); top:50%; width:7px; height:7px; margin:-3.5px 0 0 -3.5px; background-color:#5DCAA5 !important; border-radius:50%; -webkit-print-color-adjust:exact; print-color-adjust:exact;"></span>`;
        }
        // 투약/비타민(med)은 띠에 표시하지 않는다
    });

    // 지금 자는 중인 잠도 띠에 그린다
    if (isSleeping) {
        const as = Math.max(Number(sleepStartTime), todayStart);
        const ae = Math.min(nowTime, todayEnd);
        if (ae > as) {
            const full = Math.floor((nowTime - Number(sleepStartTime)) / 60000);
            sleepCount++;
            if (Number(sleepStartTime) >= todayStart) sleepsStartedToday++;
            if (full > longestSleep) { longestSleep = full; longestStart = Number(sleepStartTime); longestEnd = nowTime; longestIsNow = true; }
            const left = (as - todayStart) / 86400000 * 100;
            const width = Math.max((ae - as) / 86400000 * 100, 0.9);
            sleepBlocks += `<span style="position:absolute; left:${left}%; width:${width}%; height:100%; background-color:#7F77DD !important; border-radius:7px; opacity:0.75;"></span>`;
        }
    }

    let ribbonCaption = "";
    if (sleepCount > 0) {
        const lh = Math.floor(longestSleep / 60);
        const lm = longestSleep % 60;
        const longTxt = lh > 0 ? (lm ? `${lh}시간 ${lm}분` : `${lh}시간`) : `${lm}분`;   // '9시간 0분' 이 나왔다
        const clock = (ms) => {
            const d = new Date(ms);
            const h = d.getHours();
            const period = h < 5 ? "새벽" : (h < 12 ? "아침" : (h < 18 ? "낮" : "밤"));
            let hh = h % 12; if (hh === 0) hh = 12;
            return `${period} ${hh}시` + (d.getMinutes() ? `\u00A0${d.getMinutes()}분` : "");   // '1시 / 20분' 으로 줄이 갈리지 않게
        };
        const rel = (ms) => {          // 오늘 전이면 '어젯밤 · 어제'
            const t = clock(ms);
            if (ms >= todayStart) return t;
            return t.indexOf('밤') === 0 ? '어젯' + t : '어제 ' + t;
        };
        /* ⚠️ '어젯밤 9시 10분에 잠들어 새벽 1시 20분에 깼어요. 오늘은 1번 잠들었고, 가장 길게 잔 건 4시간 10분이에요' 라고 떴다.
              오늘 잔 1번(낮잠 1시간 10분)이 4시간 10분인 것처럼 읽힌다. 4시간 10분은 어젯밤 잠이다.
              오늘 몇 번 잠들었는지를 먼저 말하고, 가장 길게 잔 잠은 그 잠의 시각을 붙여 따로 말한다 */
        const cntTxt = sleepsStartedToday > 0 ? `오늘은 ${sleepsStartedToday}번 잠들었어요. ` : '';
        let longLine = '';
        if (longestStart !== null && longestEnd !== null && longestSleep > 0) {
            // '아침 9시 40분부터 10시 50분까지' — 깬 때가 같은 때(아침 · 낮 · 밤)면 앞말을 한 번만
            const from = rel(longestStart), end = clock(longestEnd), p = end.split(' ')[0];
            const till = from.split(' ')[0] === p ? end.slice(p.length + 1) : end;
            longLine = longestIsNow
                ? `${rel(longestStart)}에 잠들어 지금 ${longTxt}째 자는 중이에요.`
                : `가장 길게 잔 건 ${from}부터 ${till}까지, ${longTxt}이에요.`;
        } else if (isSleeping) {
            longLine = '지금 자는 중이에요.';   // 방금 재우기 시작했다 ('가장 길게 잔 건 0분' 이 되지 않게)
        }
        ribbonCaption = `<div id="today-sleep-caption" style="font-size:12.5px; font-weight:500; color:var(--text-sub); margin-top:14px; letter-spacing:-0.2px; line-height:1.6;">${(cntTxt + longLine).trim()}</div>`;
    } else {
        ribbonCaption = `<div style="font-size:12.5px; font-weight:500; color:var(--text-sub); margin-top:14px;">아직 오늘 잠든 기록이 없어요.</div>`;
    }

    /* ==========================================================
       오늘 하루 (예전 '하루의 띠')
       ⚠️ 띠 하나에 잠 · 맘마 · 기저귀가 겹치고, 밤 시간까지 같은 보라로 칠해져서
          '몇 시에 뭘 했는지' 를 읽을 수가 없었다. 색 설명도 숨겨져 있었다.
          → 줄을 세 개로 나누고(잠 · 맘마 · 기저귀), 줄 이름과 색 설명을 보이게,
            지금 시각에 선을 긋고, 아래에 시각이 적힌 '오늘 시간표' 를 둔다.
       ========================================================== */
    const nowPct = Math.min(100, Math.max(0, (nowTime - todayStart) / 86400000 * 100));
    const pad2 = (n) => String(n).padStart(2, '0');
    const hhmm = (ms) => { const d = new Date(ms); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
    const grid = [25, 50, 75].map(p => `<span style="position:absolute; left:${p}%; top:0; bottom:0; width:1px; background-color:rgba(74,65,60,0.08) !important;"></span>`).join('');
    const nowLine = `<span style="position:absolute; left:${nowPct}%; top:-3px; bottom:-3px; width:2px; margin-left:-1px; background-color:#4A413C !important; border-radius:2px; opacity:0.75;"></span>`;
    const lane = (label, h, inner, key) => `
        <div style="display:flex; align-items:center; gap:8px; margin-top:7px;">
            <span style="width:34px; flex-shrink:0; font-size:11.5px; font-weight:700; color:var(--text-s); white-space:nowrap; letter-spacing:-0.5px;">${label}</span>
            <div style="flex:1; position:relative; height:${h}px; background-color:var(--bg-sub) !important; border-radius:8px; -webkit-print-color-adjust:exact; print-color-adjust:exact;">${grid}${inner}${nowLine}</div>
            <span style="width:62px; flex-shrink:0; text-align:right; font-size:12.5px; font-weight:800; color:var(--text-m);">%%${key}%%</span>
        </div>`;
    const dotKey = (c, ring) => `<span style="display:inline-block; width:8px; height:8px; border-radius:50%; ${ring ? 'border:2px solid ' + c + '; box-sizing:border-box;' : 'background-color:' + c + ' !important;'}"></span>`;
    /* ⚠️ 범례에 '이유식' 이 늘 있었다. 이유식은 아직 먼 백일 아기 화면에도. 시작한 뒤에만 (먹는 단계 · 이유식 기록 중 하나라도) */
    const showFoodKey = /이유식|유아식/.test(localStorage.getItem('tosil_feedingStage') || '') ||
        records.some(r => r && r.type === 'feed' && r.subType === '이유식');

    /* 오늘 시간표 — 최근 것부터 여섯 개 */
    const timeline = todayRecords.filter(r => r.type === 'feed' || r.type === 'diaper' || r.type === 'sleep')
        .map(r => {
            if (r.type === 'sleep') {
                const sr = window.getSleepRange(r);
                if (!(sr.end > sr.start)) return null;
                return { id: r.id, t: sr.end, html: `<b>${hhmm(sr.start)}–${hhmm(sr.end)}</b> ${r.subType === '밤잠' ? '밤잠' : '잠'}` };
            }
            if (r.type === 'feed') {
                const unit = r.subType === '모유' ? '분' : (r.subType === '이유식' ? 'g' : 'ml');
                return { id: r.id, t: r.timestamp, html: `<b>${hhmm(r.timestamp)}</b> ${r.subType || '맘마'}${r.amount ? ' ' + r.amount + unit : ''}` };
            }
            /* ⚠️ '대변' 을 여기서만 '응가' 로 바꿔 적었다. 옆 칸은 '소변' 이고, 기록 창 · 기록 목록은 '대변' 이라 한 줄에 말이 섞였다 */
            return { id: r.id, t: r.timestamp, html: `<b>${hhmm(r.timestamp)}</b> ${(r.subType === '소변+대변' || r.subType === '둘 다') ? '소변 · 대변' : (r.subType || '기저귀')}` };
        }).filter(Boolean).sort((x, y) => y.t - x.t).slice(0, 6);
    /* ⚠️ 시간표 칸은 글자뿐이었다. 방금 적은 양이 틀렸으면 '기록 · 통계' 를 열고 목록을 밀어서 고쳐야 했다.
          칸을 누르면 바로 그 기록을 고치는 창 (editTrackerRecord — 목록에서 고칠 때와 같은 창).
          id 에 이상한 글자가 있으면 누를 수 없는 글자 칸으로 둔다 (onclick 안에 들어가니까) */
    const chipStyle = 'font-size:12px; font-weight:500; color:var(--text-s); background:var(--bg-sub); padding:5px 9px; border-radius:9px;';
    const timeListHtml = timeline.length
        ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:14px;">${timeline.map(x =>
              /^[A-Za-z0-9_\-.:]+$/.test(String(x.id || ''))
                  ? `<button type="button" class="tl-chip" onclick="window.editTrackerRecord('${x.id}')" aria-label="${window.escapeHTML(x.html.replace(/<[^>]+>/g, ''))} 고치기" style="${chipStyle} border:none; font-family:inherit; line-height:inherit; cursor:pointer;">${x.html}</button>`
                  : `<span style="${chipStyle}">${x.html}</span>`).join('')}</div>`
        : '';

    let timelineHtml = `<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:18px 16px 16px; margin-bottom:14px; box-shadow:0 4px 12px rgba(0,0,0,0.02);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:14px; font-weight:800; color:var(--text-m);">오늘 하루</span>
            <span onclick="if(window.openSleepMap) window.openSleepMap()" style="font-size:12px; font-weight:700; color:#7F77DD; cursor:pointer;">일주일 잠 보기 ›</span>
        </div>
        <div style="display:flex; gap:12px; flex-wrap:wrap; font-size:11px; font-weight:600; color:var(--text-sub); margin-bottom:4px;">
            <span style="display:flex; align-items:center; gap:4px;">${dotKey('#EF9F27')}맘마</span>
            ${showFoodKey ? `<span style="display:flex; align-items:center; gap:4px;">${dotKey('#EF9F27', true)}이유식</span>` : ''}
            <span style="display:flex; align-items:center; gap:4px;">${dotKey('#5DCAA5')}기저귀</span>
            <span style="display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:8px; border-radius:3px; background-color:#7F77DD !important;"></span>잠</span>
            <span style="display:flex; align-items:center; gap:4px; margin-left:auto;"><span style="display:inline-block; width:2px; height:10px; background-color:#4A413C !important; opacity:0.75;"></span>지금 ${hhmm(nowTime)}</span>
        </div>
        <!-- 줄 순서는 바로 위 기록 단추와 같이 맘마 · 기저귀 · 잠 (예전 잠 · 맘마 · 기저귀) -->
        ${lane('맘마', 16, feedDots, 'FEED')}
        ${foodDots ? lane('이유식', 16, foodDots, 'FOOD') : ''}
        ${lane('기저귀', 16, diaperDots, 'DIAPER')}
        ${lane('잠', 20, sleepBlocks, 'SLEEP')}
        <div style="display:flex; justify-content:space-between; font-size:10.5px; font-weight:500; color:var(--text-sub); margin-top:6px; padding:0 70px 0 42px;"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>
        %%AMOUNTS%%
        ${timeListHtml}
        ${ribbonCaption}
    </div>`;

    // 📈 오늘 통계 바 
    let todayFormulaAmt = 0; let todayBreastMins = 0; let todayFoodAmt = 0; 
    let todayPumpAmt = 0;   // 젖병 양(todayFormulaAmt) 중 유축한 모유
    let todaySleepMins = 0; let todayDiaperCount = 0;
    
    todayRecords.forEach(r => {
        if(r.type === 'feed') { 
            /* ⚠️ amount 가 글자('150')로 들어온 기록이 하나라도 있으면 0 + '150' + '150' 이 되어
                  '오늘 먹은 양 · 분유 0150150ml' 가 찍힌다. 아래 통계 쪽처럼 숫자로 바꿔서 더한다. */
            const amt = parseInt(r.amount) || 0;
            if (r.subType === '모유') todayBreastMins += amt; 
            else if (r.subType === '이유식') todayFoodAmt += amt;
            else { todayFormulaAmt += amt; if (r.subType === '유축') todayPumpAmt += amt; }
        }
        if(r.type === 'sleep') {
            const sr = window.getSleepRange(r);
            todaySleepMins += window.minsInRange(sr.start, sr.end, todayStart, todayEnd);
        }
        if(r.type === 'diaper') todayDiaperCount++;
    });

    // 지금 자는 중이면 진행분도 오늘 누적에 더한다
    if (isSleeping) {
        todaySleepMins += window.minsInRange(Number(sleepStartTime), nowTime, todayStart, todayEnd);
    }

    // 상단 카드에서 쓸 수 있게 값 노출
    window._todaySleepMins = todaySleepMins;
    window._activeSleepStart = isSleeping ? Number(sleepStartTime) : null;
    window._lastWakeTime = (!isSleeping && lastCompletedSleep) ? window.getSleepRange(lastCompletedSleep).end : null;

    const feedInterval = (function (v) { v = parseInt(v, 10); return isNaN(v) ? 180 : v; })(localStorage.getItem('tosil_feed_interval'));   // 0 = 끔
    
    const savedDate = localStorage.getItem('tosil_startDate');
    let babyDays = 100; // 기본값
    if (savedDate) babyDays = Math.floor((nowTime - window.parseLocalDate(savedDate).getTime()) / (1000 * 60 * 60 * 24));
    if (savedDate && window.BabyAge && window.BabyAge.on()) babyDays -= window.BabyAge.early();   // 이른둥이는 교정 나이로 (적게 먹는 때가 더 길다)
    
    const minFormula = babyDays <= 30 ? 10 : (babyDays <= 100 ? 20 : 40);
    const minBreast = babyDays <= 30 ? 2 : (babyDays <= 100 ? 3 : 5);

    /* ⚠️ 이유식도 '수유' 로 쳐서, 이유식을 먹이면 수유 시계가 0으로 돌아갔다 (분유 시각이 이유식 시각에 묻혔다).
          그래서 수유(모유 · 분유 · 유축)와 이유식을 따로 든다.
       ⚠️ 그런데 알림까지 수유로만 세니, 이유식을 먹이고 1시간 반 뒤에 '맘마 먹은 지 4시간 넘었어요' 가 떴다.
          방금 먹은 아기에게 맘마 알림이다. 알림과 큰 숫자는 '마지막으로 먹은 때' (이유식 포함 · latestMeal) 로 센다.
          시각은 맘마 칸 아래에 이유식 · 분유를 줄을 나눠 적어서 둘이 섞이지 않게 한다.
          같은 규칙: carealarm.js (폰 알림) · 도우미 홈 '지금 ○○' · pushcheck.js (다음 맘마 안내) */
    const latestFeed = records.find(r => {
        if (r.type !== 'feed' || r.subType === '이유식') return false;
        const amt = parseInt(r.amount) || 0;
        if (r.subType === '모유') return amt >= minBreast;
        else return amt >= minFormula;
    });
    const latestFood = records.find(r => r.type === 'feed' && r.subType === '이유식');
    const latestMeal = (latestFood && (!latestFeed || Number(latestFood.timestamp) > Number(latestFeed.timestamp))) ? latestFood : latestFeed;

    const latestDiaper = records.find(r => r.type === 'diaper');
    // 🚨 투약 최신 기록 찾기
    const latestMed = records.find(r => r.type === 'med');

    let diffFeedMins = latestMeal ? Math.floor((nowTime - latestMeal.timestamp) / 60000) : 0;

    let briefBg = "var(--bg-card)";
    let briefColor = "var(--text-m)";
    let briefBorder = "var(--border)";
    let briefing = "";               // 알림이 있을 때만 띠로 보인다
    let isFeedAlert = false;

    /* 예전에 여기 있던 '꿀잠 요정 · 빵빵하게 · 클리어' 문구는 화면에 한 번도 안 나가는 죽은 글이라 지웠다 */

    let briefBadge = `<div style="font-size:11px; font-weight:800; color:var(--primary); background:var(--bg-sub); padding:4px 8px; border-radius:8px;">실시간 연동</div>`;

    /* ⚠️ 며칠 동안 기록을 안 하면 '맘마 먹은 지 204시간 경과!' 가 빨갛게 떴다.
          그건 아기 상태가 아니라 기록이 없는 것이다. 놀라게만 하고 할 일은 없다.
          12시간 안쪽일 때만 알린다. */
    /* ⚠️ 아기가 자는 중인데도 '수유한 지 3시간 넘었어요' 가 빨간 경고로 떴다. 자는 아기를 깨워 먹이라는 말처럼 읽힌다.
          자는 동안에는 띠를 띄우지 않는다. 색도 경고색(빨강) 대신 맘마 버튼과 같은 보라로 둔다.
          ✕ 를 누르면 그 기록에 대해서는 다시 띄우지 않는다 (예전에는 화면이 다시 그려질 때마다 돌아왔다). */
    const briefKey = (kind, rec) => kind + ':' + (rec && (rec.id || rec.timestamp));
    const briefHidden = (kind, rec) => { try { return localStorage.getItem('tosil_brief_hide') === briefKey(kind, rec); } catch (e) { return false; } };
    const briefClose = (kind, rec) => `try{localStorage.setItem('tosil_brief_hide','${briefKey(kind, rec)}')}catch(e){}this.parentElement.parentElement.style.display='none'`;
    if (!isSleeping && feedInterval > 0 && latestMeal && diffFeedMins >= feedInterval && diffFeedMins <= 12 * 60 && !briefHidden('feed', latestMeal)) {
        isFeedAlert = true;
        briefBg = "#F3F1FC"; briefColor = "#4F47A5"; briefBorder = "#E4E0F7";
        briefing = `🍼 맘마 먹은 지 ${Math.floor(diffFeedMins/60)}시간 넘었어요`;
        briefBadge = `
            <div style="display:flex; align-items:center; gap:10px;">
                <div onclick="window.openTrackerSheet('feed')" style="font-size:12px; font-weight:800; color:#fff; background:#7F77DD; padding:6px 14px; border-radius:8px; cursor:pointer;">기록하기</div>
                <div onclick="${briefClose('feed', latestMeal)}" aria-label="닫기" style="font-size:16px; color:#9C95E0; cursor:pointer; font-weight:bold;">✕</div>
            </div>
        `;
    }
        /* 기저귀 텀 — 설정 창에 저장만 되고 어디서도 쓰이지 않았다 */
        const diaperInterval = (function (v) { v = parseInt(v, 10); return isNaN(v) ? 180 : v; })(localStorage.getItem('tosil_diaper_interval'));
        const diffDiaperMins = latestDiaper ? Math.floor((nowTime - latestDiaper.timestamp) / 60000) : 0;
        if (!isFeedAlert && !isSleeping && diaperInterval > 0 && latestDiaper && diffDiaperMins >= diaperInterval && diffDiaperMins <= 12 * 60 && !briefHidden('diaper', latestDiaper)) {
            isFeedAlert = true;      // 같은 띠를 쓴다
            briefBg = "#FFF9E6"; briefColor = "#8A6D00"; briefBorder = "#F5E1A4";
            briefing = `🧷 기저귀 확인한 지 ${Math.floor(diffDiaperMins/60)}시간 넘었어요`;
            briefBadge = `<div style="display:flex; align-items:center; gap:10px;"><div onclick="window.openTrackerSheet('diaper')" style="font-size:12px; font-weight:800; color:#fff; background:#B98A2E; padding:6px 14px; border-radius:8px; cursor:pointer;">기록하기</div><div onclick="${briefClose('diaper', latestDiaper)}" aria-label="닫기" style="font-size:16px; color:#B98A2E; cursor:pointer; font-weight:bold;">✕</div></div>`;
        }


    let briefingBarHtml = "";
    if (isFeedAlert) {
        briefingBarHtml = `
        <div style="background:${briefBg}; border:1px solid ${briefBorder}; border-radius:16px; padding:14px 18px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.02);">
            <div style="font-size:13.5px; font-weight:900; color:${briefColor};">${briefing}</div>
            ${briefBadge}
        </div>
        `;
    }

    // 값이 0일 때는 연한 회색으로 죽여서 시각적 피로도 감소!
    /* 색은 '오늘 하루' 카드의 줄 색과 맞춘다 (잠 보라 · 기저귀 초록). 기저귀 횟수를 빨강(경고색)으로 칠할 이유가 없다 */
    let sleepColor = todaySleepMins === 0 ? '#C4B5A9' : '#7F77DD';
    let diaperColor = todayDiaperCount === 0 ? '#C4B5A9' : '#2F9E7E';

    let feedDisp = '';
    if (todayFormulaAmt === 0 && todayBreastMins === 0 && todayFoodAmt === 0) {
        feedDisp = `<div style="font-size:16px; font-weight:900; color:#C4B5A9; text-align:center;">0ml</div>`;
    } else {
        feedDisp = `<div style="display:flex; flex-direction:column; gap:4px; font-size:12.5px; font-weight:900; line-height:1.2; text-align:left; color:#7F77DD;">`;
        if (todayFormulaAmt > 0) feedDisp += `<div><span style="opacity:0.6; font-size:11px; margin-right:4px;">분유</span>${todayFormulaAmt}ml</div>`;
        if (todayBreastMins > 0) feedDisp += `<div><span style="opacity:0.6; font-size:11px; margin-right:4px;">모유</span>${todayBreastMins}분</div>`;
        if (todayFoodAmt > 0) feedDisp += `<div><span style="opacity:0.6; font-size:11px; margin-right:4px;">이유식</span>${todayFoodAmt}g</div>`;
        feedDisp += `</div>`;
    }

    /* ⚠️ '오늘 하루' 카드 아래에 같은 숫자를 칸 세 개로 또 보여줬다 (총 식사량 · 수면 · 기저귀). 카드 줄 끝으로 옮기고 칸은 없앴다 */
    const feedCountToday = todayRecords.filter(r => r.type === 'feed' && r.subType !== '이유식').length;
    const foodCountToday = todayRecords.filter(r => r.type === 'feed' && r.subType === '이유식').length;
    const amountBits = [];
    if (todayFormulaAmt - todayPumpAmt > 0) amountBits.push(`분유 ${todayFormulaAmt - todayPumpAmt}ml`);
    if (todayPumpAmt > 0) amountBits.push(`유축 ${todayPumpAmt}ml`);
    if (todayBreastMins > 0) amountBits.push(`모유 ${todayBreastMins}분`);
    if (todayFoodAmt > 0) amountBits.push(`이유식 ${todayFoodAmt}g`);
    /* '평소 이 시간까지' — 지난 7일, 날마다 지금과 같은 시각까지 먹은 양의 가운데 값 (statweek.js statSoFar).
       ⚠️ '오늘 먹은 양 · 분유 730ml' 만 있으면 많이 먹은 날인지 적게 먹은 날인지 알 수 없었다.
          오늘 칸과 같은 종류만, 같은 순서로. 또래 · 권장량이 아니라 우리 아기 평소와만 */
    let usualHtml = '';
    const so = (amountBits.length && typeof window.statSoFar === 'function') ? window.statSoFar(records, nowTime) : null;
    if (so) {
        const r10 = (v) => Math.round(v / 10) * 10, r5 = (v) => Math.round(v / 5) * 5;
        const ub = [];
        if (so.formula >= 10 || todayFormulaAmt - todayPumpAmt > 0) ub.push(`분유 ${r10(so.formula)}ml`);
        if (so.pump >= 10 || todayPumpAmt > 0) ub.push(`유축 ${r10(so.pump)}ml`);
        if (so.breast >= 5 || todayBreastMins > 0) ub.push(`모유 ${r5(so.breast)}분`);
        if (so.food >= 10 || todayFoodAmt > 0) ub.push(`이유식 ${r10(so.food)}g`);
        if (ub.length && (so.formula >= 10 || so.pump >= 10 || so.breast >= 5 || so.food >= 10))
            usualHtml = `<div style="font-size:11.5px; font-weight:600; color:var(--text-sub); margin-top:4px;">평소 이 시간까지 · ${ub.join(' · ')}</div>`;
    }
    timelineHtml = timelineHtml
        .replace('%%SLEEP%%', todaySleepMins ? (Math.floor(todaySleepMins / 60) ? Math.floor(todaySleepMins / 60) + '시간 ' : '') + (todaySleepMins % 60 ? (todaySleepMins % 60) + '분' : '') : '<span style="color:var(--text-sub); font-weight:600;">없음</span>')
        .replace('%%FEED%%', feedCountToday ? feedCountToday + '번' : '<span style="color:var(--text-sub); font-weight:600;">없음</span>')
        .replace('%%FOOD%%', foodCountToday + '번')
        .replace('%%DIAPER%%', todayDiaperCount ? todayDiaperCount + '번' : '<span style="color:var(--text-sub); font-weight:600;">없음</span>')
        .replace('%%AMOUNTS%%', amountBits.length ? `<div style="font-size:12px; font-weight:700; color:var(--text-s); margin-top:12px;">오늘 먹은 양 · ${amountBits.join(' · ')}</div>` + usualHtml : '');
    let statsHtml = '';

   container.innerHTML = briefingBarHtml + timelineHtml + statsHtml;
    container.style.display = '';

  const getRelativeTime = (latestRecord) => {
        if (!latestRecord) return '기록 없음';
        const m = Math.floor((nowTime - latestRecord.timestamp) / 60000);
        
        // 💡 텍스트 색상을 var(--text-m)으로 깔끔하게 통일!
        if (m < 1) return `<span style="color:var(--text-m); font-weight:900;">방금 전</span>`;
        if (m < 60) return `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${m}</span>분 전`;

        /* ⚠️ 하루가 넘어가도 '204시간 28분 전' 이라고 적혔다. 사람은 그렇게 안 센다. */
        if (m >= 1440) {
            const dd = Math.floor(m / 1440);
            const hh = Math.floor((m % 1440) / 60);
            return `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${dd}</span>일` +
                   (hh ? ` <span style="font-size:16px; font-weight:900; color:var(--text-m);">${hh}</span>시간` : '') + ' 전';
        }

        const hours = Math.floor(m / 60);
        const mins = m % 60;
        if (mins === 0) return `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${hours}</span>시간 전`;
        return `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${hours}</span>시간 <span style="font-size:16px; font-weight:900; color:var(--text-m);">${mins}</span>분 전`;
    };

    let sleepBtnText = '기록 없음';
    if (isSleeping) {
        sleepBtnText = '자는 중';   // ⚠️ 예전엔 '자는중' 뒤에 💤 이모지
    } else if (lastCompletedSleep && lastCompletedSleep.amount > 0) {
        let h = Math.floor(lastCompletedSleep.amount / 60);
        let m = lastCompletedSleep.amount % 60;
        // 💡 수면 텍스트도 보라색을 빼고 var(--text-m)으로 통일!
        if (h > 0 && m > 0) sleepBtnText = `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${h}</span>시간 <span style="font-size:16px; font-weight:900; color:var(--text-m);">${m}</span>분 잠`;
        else if (h > 0) sleepBtnText = `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${h}</span>시간 잠`;
        else sleepBtnText = `<span style="font-size:16px; font-weight:900; color:var(--text-m);">${m}</span>분 잠`;
    }

 // 💡 맘마, 수면, 기저귀 텍스트 업데이트 로직
    setTimeout(() => {
        const feedBtnSub = document.getElementById('btn-sub-feed');
        const sleepBtnSub = document.getElementById('btn-sub-sleep');
        const diaperBtnSub = document.getElementById('btn-sub-diaper');
        const medBtnSub = document.getElementById('btn-sub-med');

        // 🚨 수유 중이면 홈 화면 트래커에 '수유 중 🤱' 표시!
        if (localStorage.getItem('tosil_breast_start')) {
            const nowSide = typeof window.breastLog === 'function' ? ((window.breastLog().slice(-1)[0] || [])[0] || '') : '';
            const sideWord = nowSide === 'L' ? ' · 왼쪽' : nowSide === 'R' ? ' · 오른쪽' : '';
            if(feedBtnSub) feedBtnSub.innerHTML = '<span style="color:#7F77DD; font-weight: 900; animation: pulseSOS 1.5s infinite;">수유 중' + sideWord + '</span>';
        } else {
            if (feedBtnSub) {
                /* 큰 숫자는 마지막으로 먹은 때부터 (이유식 포함 — 위 latestMeal).
                   ⚠️ 예전엔 큰 숫자는 분유, 아래 줄은 '이유식 17:35' 라서 '맘마 4시간 전 · 이유식 17:35' 처럼 서로 어긋나 보였다.
                   이유식이 마지막이면 아래에 '이유식 17:35' 와 '분유 15:05' 를 줄을 나눠 적는다 */
                const hhmm = (ts) => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
                /* ⚠️ '이유식' 은 세 글자, '분유' 는 두 글자라 가운데 맞춤으로 두 줄을 쓰면 시각이 위아래로 어긋났다.
                      '분 유' 처럼 벌려서 '이유식' 과 폭을 같게 한다 (서류의 '성  명' 처럼 균등 배분).
                      빈칸 하나는 한글 한 글자보다 좁아서 그대로는 안 맞는다. 짧은 이름은 글자 사이에 빈칸을 넣고(분 유),
                      이름 칸 폭(가장 긴 이름)에 맞춰 양끝 맞춤으로 그 빈칸을 늘린다. 한글은 빈칸이 없으면 양끝 맞춤이 안 벌어진다 */
                const milkFresh = latestFeed && (nowTime - latestFeed.timestamp) < 12 * 3600000;
                const milkName = String((latestFeed && latestFeed.subType) || '수유').replace(/[<>&"']/g, '');
                const longest = (rows) => Math.max.apply(null, rows.map(r => r[0].length));
                const times = (rows) => '<div style="margin-top:2px;"><div style="display:inline-grid; grid-template-columns:auto auto; column-gap:4px; row-gap:1px; ' +
                    'font-size:11px; font-weight:700; color:var(--text-sub); font-variant-numeric:tabular-nums; line-height:1.45;">' +
                    rows.map(r => '<span style="text-align:justify; text-align-last:justify;">' + (r[0].length < longest(rows) ? r[0].split('').join(' ') : r[0]) + '</span>' +
                                  '<span style="text-align:left;">' + r[1] + '</span>').join('') + '</div></div>';
                if (latestMeal && latestMeal === latestFood) {
                    const rows = [['이유식', hhmm(latestFood.timestamp)]];
                    if (milkFresh) rows.push([milkName, hhmm(latestFeed.timestamp)]);
                    feedBtnSub.innerHTML = getRelativeTime(latestFood) + times(rows);
                } else feedBtnSub.innerHTML = getRelativeTime(latestFeed);
            }
        }
        
        if(sleepBtnSub) sleepBtnSub.innerHTML = sleepBtnText;
        if(diaperBtnSub) diaperBtnSub.innerHTML = getRelativeTime(latestDiaper);
        if(medBtnSub) medBtnSub.innerHTML = getRelativeTime(latestMed);

        // 🍼 트래커 값이 채워진 직후 상단 상태 카드에도 복사
        if (typeof window.updateNowStatusCard === 'function') window.updateNowStatusCard();
    }, 50);

    if(typeof window.renderDadQuests === 'function') window.renderDadQuests();
    if(typeof window.updateDadBriefing === 'function') window.updateDadBriefing();
    if(typeof window.updateSeniorBriefing === 'function') window.updateSeniorBriefing();
};


// ==========================================
// 🍼 [NEW] 홈 최상단 "지금 우리 아기" 카드 채우기
// ==========================================
window.updateNowStatusCard = function() {
    const feedEl = document.getElementById('now-feed');
    if (!feedEl) return;

    // 트래커 버튼이 이미 계산해둔 값을 그대로 재활용
    const srcFeed   = document.getElementById('btn-sub-feed');
    const srcDiaper = document.getElementById('btn-sub-diaper');

    // 1. 수유: 기존 방식 유지 (HTML 태그 그대로 복사해서 숫자 큼)
    if (srcFeed) feedEl.innerHTML = srcFeed.innerHTML || '기록 없음';

    // 2. 🚨 기저귀: innerText ➔ innerHTML로 변경! (숫자 커지는 효과 유지)
    const dEl = document.getElementById('now-diaper');
    if (dEl && srcDiaper) dEl.innerHTML = srcDiaper.innerHTML || '기록 없음'; 

    // 3. 🚨 수면: 숫자만 16px로 키워주는 통일된 포맷 함수로 교체!
    const fmtMin = (m) => {
        // 하루가 넘으면 '107시간 4분' 이 아니라 '4일 11시간'
        if (m >= 1440) {
            let d = Math.floor(m / 1440);
            let h = Math.floor((m % 1440) / 60);
            return `<span style="font-size:16px; font-weight:900;">${d}</span>일` +
                   (h ? ` <span style="font-size:16px; font-weight:900;">${h}</span>시간` : '');
        }
        let h = Math.floor(m / 60);
        let mins = m % 60;
        if (h > 0 && mins > 0) return `<span style="font-size:16px; font-weight:900;">${h}</span>시간 <span style="font-size:16px; font-weight:900;">${mins}</span>분`;
        if (h > 0) return `<span style="font-size:16px; font-weight:900;">${h}</span>시간`;
        return `<span style="font-size:16px; font-weight:900;">${mins}</span>분`;
    };

    const sleepLabelEl = document.getElementById('now-sleep-label');
    const sleepStateEl = document.getElementById('now-sleep-state');
    
    if (sleepLabelEl && sleepStateEl) {
        if (window._activeSleepStart) {
            sleepLabelEl.innerText = '자는 중';   // 위 칸에 이미 잠 아이콘이 있다. 글자 앞 이모지는 겹쳐 보였다
            sleepStateEl.innerHTML = fmtMin(Math.max(0, Math.floor((Date.now() - window._activeSleepStart) / 60000)));
            sleepStateEl.style.color = '#7F77DD';
        } else if (window._lastWakeTime) {
            sleepLabelEl.innerText = '깬 지';
            /* ⚠️ 깬 시각을 지금보다 뒤로 적으면 '깬 지 -26분' 이 나왔다 */
            const awakeMin = Math.floor((Date.now() - window._lastWakeTime) / 60000);
            sleepStateEl.innerHTML = awakeMin < 1 ? '<span style="font-size:16px; font-weight:900;">방금</span>' : fmtMin(awakeMin);
            sleepStateEl.style.color = 'var(--text-m)';
        } else {
            sleepLabelEl.innerText = '수면';
            sleepStateEl.innerHTML = '기록 없음';
            sleepStateEl.style.color = '#A3958A';
        }
    }

   if (typeof window.hideEmptyCards === 'function') window.hideEmptyCards();
};

// ==========================================
// 💌 부부 소통: 육아문답 작성 상태 감지 엔진 (버튼 찌그러짐 완벽 해결본)
// ==========================================
window.updateDiaryCard = function() {
    const card = document.getElementById('home-diary-card');
    if(!card) return;

    // 🚨 외부 CSS 방해를 막기 위해 카드 자체를 위아래로 쌓이는 블록 형태로 강제 초기화!
    card.style.display = 'block';

    const todayStr = new Date().toISOString().split('T')[0];
    const lastWrittenDate = localStorage.getItem('diary_last_written');
    const isWrittenToday = (lastWrittenDate === todayStr);

    if (isWrittenToday) {
        card.innerHTML = `
            <!-- 상단: 제목 & 내 답변 보기 -->
            <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 12px; cursor: pointer;" onclick="window.location.href='diary.html'">
                <div style="flex: 1; min-width: 0; text-align: left;">
                    <h3 class="diary-card-title" style="margin: 0 0 6px 0;"><span style="font-size: 1.3rem;">💌</span> 육아 문답</h3>
                    <p class="diary-card-desc" style="margin: 0; color: #D32F2F; font-weight: 800;">오늘 문답 작성 완료 🤍</p>
                </div>
                <!-- 🚨 flex-shrink: 0 와 white-space: nowrap 으로 버튼 구출! -->
                <div class="diary-card-btn" style="flex-shrink: 0; white-space: nowrap; margin: 0; background: #FFF0F1; color: #D32F2F; border: none;">내 답변 보기 ›</div>
            </div>
            
            <!-- 하단: 찌르기 영역 -->
            <div style="margin-top: 16px; padding-top: 14px; border-top: 1px dashed rgba(240, 68, 82, 0.2); display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 10px;">
                <div style="font-size: 12.5px; font-weight: 800; color: #D32F2F; opacity: 0.85; line-height: 1.4; word-break: keep-all; text-align: left;">
                    오늘 하루 어땠어?<br>대답 기다릴게 💌
                </div>
                <!-- 🚨 여기도 버튼 찌그러짐 방지! -->
                <button onclick="window.pokePartner(); event.stopPropagation();" style="flex-shrink: 0; white-space: nowrap; background: #FEE500; color: #4A413C; border: none; padding: 10px 14px; border-radius: 10px; font-size: 12px; font-weight: 900; cursor: pointer; box-shadow: 0 2px 8px rgba(254, 229, 0, 0.2);">
                    👉 찌르기
                </button>
            </div>
        `;
    } else {
        card.innerHTML = `
            <!-- 미작성 상태 -->
            <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 12px; cursor: pointer;" onclick="window.location.href='diary.html'">
                <div style="flex: 1; min-width: 0; text-align: left;">
                    <h3 class="diary-card-title" style="margin: 0 0 6px 0;"><span style="font-size: 1.3rem;">💌</span> 육아 문답</h3>
                    <p class="diary-card-desc" style="margin: 0;">하루 한 줄, 오늘 우리 아기와의 기억</p>
                </div>
                <!-- 🚨 flex-shrink: 0 와 white-space: nowrap 으로 버튼 구출! -->
                <div class="diary-card-btn" style="flex-shrink: 0; white-space: nowrap; margin: 0; border: 1px solid #FFE4E1; box-shadow: 0 2px 6px rgba(216, 112, 147, 0.1);">기록하기 ›</div>
            </div>
        `;
    }
};

window.pokePartner = function() {
    const text = "[배냇함] 오늘 하루도 정말 고생 많았어 🤍 육아 문답에 내 마음을 남겨뒀으니 얼른 와서 확인해봐";
    const url = "https://happy-baby0303.github.io/"; 
    if (navigator.share) {
        navigator.share({ title: '배냇함의 따뜻한 초대', text: text, url: url }).catch(() => {});
    } else {
        prompt("아래 텍스트를 복사해서 카톡으로 보내주세요", text + " " + url);
    }
};

document.addEventListener("DOMContentLoaded", () => {
    if(typeof window.updateDiaryCard === 'function') window.updateDiaryCard();
});
setInterval(() => {
    if(typeof window.updateDiaryCard === 'function') window.updateDiaryCard();
}, 5000);

// ==========================================
// 🌤️ [감성 엔진] 시간대별 인사말 & 새벽 이스터에그 통합판
// ==========================================
window.applyTimeBasedGreeting = function(babyName) {
    /* ⚠️ 시간대마다 '활기찬 오후네요 🌤️ · 커피 한 잔의 여유를' 같은 인사로 카드 제목을 바꿨다.
          꾸민 말이라 어색했고, '서준는' 처럼 조사도 틀렸다. 카드가 무엇인지 알려 주는 제목 하나로 둔다. */
    const el = document.getElementById('ai-time-greeting');
    if (!el) return;
    const call = (typeof window.babyCall === 'function') ? window.babyCall('') : (babyName || '우리 아기');
    el.innerText = '지금 ' + call;
};

// ==========================================
// 🚀 앱 자동화 엔진 (새로고침 및 실시간 갱신)
// ==========================================
// 1. 앱 켜지자마자 대시보드 강제 렌더링 (새로고침 시 빈 화면 방지)
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if(window.updateTrackerDashboard) window.updateTrackerDashboard();
        
        // 앱이 켜질 때 체크리스트를 그린다
        if(window.renderRoutineChecklist) window.renderRoutineChecklist(); 
        
    }, 100);
});

// 2. 1분(60,000ms)마다 깨시 타이머 자동 갱신
setInterval(() => {
    // 히스토리(통계) 창을 보고 있지 않을 때만 배경에서 알아서 UI 업데이트
    if(!window.isHistoryView && window.updateTrackerDashboard) {
        window.updateTrackerDashboard();
    }
}, 60000);

// ==========================================
// 💊 데일리 케어 (좌측 정렬 디자인 + 커스텀 설정)
// ==========================================

window.getSafeDateStr = function(ts) {
    const d = ts ? new Date(ts) : new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

// 🚨 오늘 날짜만 뽑는 전용 함수
window.getSafeTodayStr = function() { return window.getSafeDateStr(); };

// ==========================================
// 💊 데일리 루틴 렌더링 엔진 (파란색 깜빡임 근본 원인 제거 완료!)
// ==========================================
window.renderRoutineChecklist = function() {
    const container = document.getElementById('routine-checklist-container');
    if(!container) return;

    const todayStr = window.getSafeDateStr(); 
    let savedDate = localStorage.getItem('tosil_routine_date');
    let routineData = JSON.parse(localStorage.getItem('tosil_routine_data')) || { probiotics: false, vitaminD: false, nail: false };
    let routineNames = JSON.parse(localStorage.getItem('tosil_routine_names')) || ['유산균', '비타민D', '손톱'];

    if (savedDate !== todayStr) {
        routineData = { probiotics: false, vitaminD: false, nail: false };
        localStorage.setItem('tosil_routine_data', JSON.stringify(routineData));
        localStorage.setItem('tosil_routine_date', todayStr);
    }

    /* 할머니 · 시터가 '오늘 약·영양제' 를 먹였다고 누른 것 — 엄마 · 아빠는 여기서 본다 (빌드 253 · 전엔 보여 주는 곳이 없었다) */
    let helperLine = '';
    if (routineData.senior_care && routineData.senior_care_at) {
        const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const at = new Date(Number(routineData.senior_care_at));
        const who = String(routineData.senior_care_by || '').trim() || '도우미';
        const c = who.charCodeAt(who.length - 1), jong = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
        const what = (typeof window.isPlayLite === 'function' && window.isPlayLite()) ? '영양제' : '약·영양제';
        helperLine = '<div style="margin-top: 12px; font-size: 12.5px; font-weight: 800; color: var(--text-sub); line-height: 1.5; word-break: keep-all;">' +
            bnIco('pill', 16, 1) + esc(who) + (jong ? '이 ' : '가 ') + String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0') + '에 ' + what + '를 먹였어요</div>';
    }

    const createBtn = (id, label) => {
        const isChecked = routineData[id];
        
        // #7F77DD(파란색) 하드코딩 삭제! 처음부터 var(--primary)로 렌더링!
        const bg = isChecked ? 'var(--primary)' : 'var(--bg-sub)';
        const color = isChecked ? '#FFFFFF' : 'var(--text-s)';
        const border = isChecked ? '1px solid var(--primary)' : '1px solid var(--border)';
        const shadow = isChecked ? '0 4px 10px rgba(127, 119, 221, 0.25)' : 'none'; // 그림자도 보라색 톤으로 고정

        // theme.js가 건드리지 못하게(또는 건드릴 필요 없게) 깔끔하게 세팅
        return `<button onclick="window.toggleRoutine('${id}')" style="flex:1; padding:16px 0; border-radius:14px; background:${bg} !important; color:${color} !important; font-size:13.5px; font-weight:800; border:${border} !important; box-shadow:${shadow} !important; cursor:pointer; transition:all 0.1s ease-in-out; outline:none; margin:0; word-break:keep-all;">${label}</button>`;
    };

    container.innerHTML = `
        <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 20px; padding: 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.02);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                <div style="font-size: 14px; font-weight: 800; color: var(--text-m); letter-spacing: -0.3px;">매일 챙기기</div>
                <button class="hide-on-senior" onclick="window.openRoutineSettings()" style="background: var(--bg-sub); color: #A3958A; border: none; padding: 6px 12px; border-radius: 8px; font-size: 11.5px; font-weight: 800; cursor: pointer; transition: 0.2s;"><svg width="12" height="12" aria-hidden="true" style="display:inline-block; vertical-align:-0.15em; margin-right:4px;"><use href="#bn-pencil"/></svg>편집</button>
            </div>
            <div style="display: flex; gap: 8px; justify-content: center;">
                ${createBtn('probiotics', routineNames[0])}
                ${createBtn('vitaminD', routineNames[1])}
                ${createBtn('nail', routineNames[2])}
            </div>
            ${helperLine}
        </div>
    `;
};

// ⚙️ 데일리 케어 설정창(모달) 열고 닫고 저장하기 로직
window.openRoutineSettings = function() {
    let names = JSON.parse(localStorage.getItem('tosil_routine_names')) || ['유산균', '비타민D', '손톱'];
    document.getElementById('set-routine-1').value = names[0];
    document.getElementById('set-routine-2').value = names[1];
    document.getElementById('set-routine-3').value = names[2];
    document.getElementById('routine-settings-modal').style.display = 'flex';
};

window.closeRoutineSettingsForce = function() {
    document.getElementById('routine-settings-modal').style.display = 'none';
};

window.closeRoutineSettings = function(e) {
    if(e.target.id === 'routine-settings-modal') window.closeRoutineSettingsForce();
};

// 루틴 설정 저장 함수 수정
window.saveRoutineSettings = function() {
    const n1 = document.getElementById('set-routine-1').value || '항목1';
    const n2 = document.getElementById('set-routine-2').value || '항목2';
    const n3 = document.getElementById('set-routine-3').value || '항목3';
    const newNames = [n1, n2, n3];
    localStorage.setItem('tosil_routine_names', JSON.stringify(newNames));
    
    let routineData = JSON.parse(localStorage.getItem('tosil_routine_data')) || {};
    if (typeof db !== 'undefined' && typeof setDoc === 'function') {
        const syncCode = window.getSyncCode(); if (!syncCode) return;
        const todayStr = window.getSafeDateStr(); // 🚨 getSafeDateStr() 로 교체
        setDoc(doc(db, "routine_" + syncCode + window.currentBabySuffix, "status"), { 
            data: routineData, 
            date: todayStr,
            names: newNames 
        }).catch(e=>{});
    }
    window.closeRoutineSettingsForce();
    window.renderRoutineChecklist();
};

// 체크버튼 누를 때 파이어베이스로 이름도 같이 보내도록 업데이트
window.toggleRoutine = async function(id) {
    let routineData = JSON.parse(localStorage.getItem('tosil_routine_data')) || {};
    routineData[id] = !routineData[id]; 
    
    let routineNames = JSON.parse(localStorage.getItem('tosil_routine_names')) || ['유산균', '비타민D', '손톱'];
    localStorage.setItem('tosil_routine_data', JSON.stringify(routineData));
    if (typeof window.renderRoutineChecklist === 'function') window.renderRoutineChecklist();

    if (typeof db !== 'undefined' && typeof setDoc === 'function') {
        const syncCode = window.getSyncCode(); if (!syncCode) return;
        const todayStr = window.getSafeDateStr(); // 🚨 getSafeDateStr() 로 교체
        try { 
            await setDoc(doc(db, "routine_" + syncCode + window.currentBabySuffix, "status"), { 
                data: routineData, 
                date: todayStr,
                names: routineNames 
            }); 
        } catch(e) {}
    }
};
/* ==========================================================
   🧩 트래커 합치기 — '가끔 저장이 안 돼요' CS 의 뿌리
   ----------------------------------------------------------
   ⚠️ 기록 전체를 문서 하나에 통째로 덮어쓴다 (setDoc).
      엄마 폰과 아빠 폰이 비슷한 때에 저장하면 나중에 쓴 쪽 배열만 남고,
      먼저 쓴 쪽의 새 기록이 사라졌다.
   ⚠️ 서버 사본을 받을 때 '서버에 없는 내 기록' 은 기록 시각이 서버 저장 시각보다
      뒤일 때만 살렸다. 그런데 기록 시각은 '먹인 시각' 이다.
      30분 전 수유를 지금 적으면(흔한 일이다) 그 기록은 버려졌다.
   ⚠️ 서버가 '받았다' 할 때까지 기다렸다. 신호가 약하면 '저장 중' 에서 멈췄다.

   그래서 규칙을 바꾼다.
     · 합칠 때는 '서버 ∪ 이 폰' — 한쪽에만 있으면 채운다
     · 지운 기록은 묘비(Grave)로 알린다 — 묘비가 있으면 어느 폰에서도 안 되살린다
     · 같은 기록이 양쪽에서 다르면 '더 나중에 고친 쪽' 이 이긴다 (기록마다 mt = 고친 시각)
       — 짝꿍 폰에 남아 있던 옛 사본이 내가 방금 고친 걸 덮어도 되살아난다
     · 합친 결과가 서버와 다르면 다시 올린다 (짝꿍이 덮어쓴 걸 되돌린다)
     · 서버는 기다리지 않는다 — 이 폰에 먼저 남기고 화면은 바로 닫힌다
   ========================================================== */
/* ⚠️ 100 이었다. 하루 스무 개쯤 남기면 닷새치라 기록 · 통계 창은 닷새만 보였고,
      주간 카드의 '지난주' 숫자는 거의 비어서 이번 주와 견줄 수가 없었다.
      저장하는 곳(1500)은 예전에 늘렸는데 여기(합치기)서 다시 100 으로 잘렸다.
      500 이면 3주 남짓이다. 저장마다 통째로 올리는 크기도 100KB 안쪽이고, 창 그리기도 빠르다 */
const TRK_MAX = 500;
// 지운 기록 목록은 한 번만 읽는다 (기록 100개마다 저장소를 다시 읽으면 느리다)
function trkGrave() { return (window.Grave && typeof window.Grave.peek === 'function') ? window.Grave.peek('trk') : {}; }
// 고친 시각(mt)을 뺀 내용 — '내용이 바뀌었나' 를 볼 때 쓴다
function trkSig(r) {
    if (!r) return '';
    const c = {};
    Object.keys(r).forEach(k => { if (k !== 'mt') c[k] = r[k]; });
    return JSON.stringify(c);
}
function trkNorm(list, gone) {
    gone = gone || trkGrave();
    const out = (list || []).filter(r => r && r.id && !gone[r.id]);
    // 두 폰이 늘 같은 순서로 자르게 — 시각이 같으면 id 로
    out.sort((a, b) => ((Number(b.timestamp) || 0) - (Number(a.timestamp) || 0)) || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0)));
    return out.length > TRK_MAX ? out.slice(0, TRK_MAX) : out;
}
window.mergeTrackerRecords = function (localArr, serverArr) {
    const gone = trkGrave();
    const map = new Map();
    (serverArr || []).forEach(r => { if (r && r.id && !gone[r.id]) map.set(r.id, r); });
    (localArr || []).forEach(r => {
        if (!r || !r.id || gone[r.id]) return;
        const s = map.get(r.id);
        // 서버에 없으면 채우고, 둘 다 있으면 더 나중에 고친 쪽
        if (!s || (Number(r.mt) || 0) > (Number(s.mt) || 0)) map.set(r.id, r);
    });
    return trkNorm(Array.from(map.values()), gone);
};

// ==========================================
// 🚀 [CS 방어 1&4번] 불사조 오프라인 큐 & 1인 유저 자동 백업 엔진
// ==========================================
window.saveTrackerToFirebase = async function(records) {
    records = Array.isArray(records) ? records : [];

    // 0. 이 폰에서 지운 기록 → 묘비 (짝꿍 폰에서도 안 되살아나게)
    let prevLocal = [];
    try { prevLocal = JSON.parse(localStorage.getItem('tosil_tracker_records')) || []; } catch (e) {}
    const nowIds = {};
    records.forEach(r => { if (r && r.id) nowIds[r.id] = 1; });
    // (100개가 넘어 잘려 나간 가장 옛 기록은 지운 게 아니다 — 두 폰이 똑같이 자르니 묘비가 필요 없다)
    const oldestKept = records.reduce((m, r) => Math.min(m, Number(r && r.timestamp) || Infinity), Infinity);
    const nearFull = records.length >= TRK_MAX - 1;
    if (window.Grave) prevLocal.forEach(r => {
        if (!r || !r.id || nowIds[r.id]) return;
        if (nearFull && (Number(r.timestamp) || 0) <= oldestKept) return;
        window.Grave.add('trk', r.id);
    });

    // 1. 이번에 새로 쓰거나 고친 기록 → 고친 시각(mt)을 붙인다 (바로 전 이 폰 사본과 비교)
    const prevSig = {};
    prevLocal.forEach(r => { if (r && r.id) prevSig[r.id] = trkSig(r); });
    const editedAt = Date.now();
    records = records.map(r => {
        if (!r || !r.id) return r;
        if (prevSig[r.id] === trkSig(r)) return r;
        const c = Object.assign({}, r);
        c.mt = editedAt;
        return c;
    });

    // 2. 마지막으로 본 서버 사본과 합친다 (짝꿍이 방금 넣은 걸 내가 덮어쓰지 않게)
    records = window.mergeTrackerRecords(records, window._trkServerArr || []);

   
    // 3. 내 폰(로컬)에 먼저 저장해서 화면은 0.1초 만에 바뀌게 (체감속도 유지)
    localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
    if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();

    // 네트워크가 꺼져있으면 '오프라인 큐'에 깃발만 꽂아두고 스무스하게 종료!
    if (!navigator.onLine) {
        localStorage.setItem('tosil_offline_queue_tracker', 'true');
        console.warn("오프라인 상태입니다. 기기에만 임시 저장 후 통신 재개 시 동기화합니다.");
        return;
    }

    // 2. 서버로 전송
    if (typeof db !== 'undefined' && typeof setDoc === 'function') {
        let syncCode = localStorage.getItem("family_sync_code");
        
     // 1인 유저는 로컬에만 저장하고 서버 전송은 패스합니다.
    if (!syncCode) return;

        // 서버에 마지막으로 올린 것과 내용이 같으면 다시 안 올린다
        let stamp = "";
        try { stamp = JSON.stringify(records); } catch (e) {}
        if (stamp && window._lastTrackerStamp === stamp) return;

        // 트래커에도 다둥이 꼬리표(currentBabySuffix) 부착 완료!
        // ⚠️ 기다리지 않는다. 신호가 약하면 '저장 중… 💾' 에서 멈춰서 저장이 안 된 줄 알았다.
        const payload = { records: records, updatedAt: Date.now(), deleted: (window.Grave ? window.Grave.list('trk') : {}) };
        setDoc(doc(db, "tracker_" + syncCode + window.currentBabySuffix, "status"), payload)
            .then(function () {
                window._lastTrackerStamp = stamp;                // 성공했을 때만 도장을 찍는다
                localStorage.removeItem('tosil_offline_queue_tracker');
            })
            .catch(function (e) {
                window._lastTrackerStamp = null;                 // 실패하면 다음에 다시 시도한다
                console.error("트래커 클라우드 저장 실패", e);
                localStorage.setItem('tosil_offline_queue_tracker', 'true');
            });
    }
};

/// 🛠️ [패치 3-1] 무적 락(Lock) 변수 생성 및 오프라인 큐 발사 로직
window.isFlushingOfflineData = false; // 보내는 중 잠금

window.flushOfflineQueue = async function() {
    if (!navigator.onLine) return; // 여전히 오프라인이면 패스
    
    // 🚨 무적 모드 ON: 내가 업로드하는 동안 서버에서 내려오는 옛날 데이터 씹기!
    window.isFlushingOfflineData = true;
    let isRecovered = false;

    // 1. 트래커 복구
    if (localStorage.getItem('tosil_offline_queue_tracker') === 'true') {
        const records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
        if (typeof window.saveTrackerToFirebase === 'function') {
            await window.saveTrackerToFirebase(records);
            isRecovered = true;
        }
    }

    // 2. 성장 기록 복구 — ⚠️ 예전엔 둘째를 보고 있어도 첫째 칸(growth_가족코드)에 통째로 올렸다.
    //    보고 있는 아기의 칸에, 서버 것과 합쳐서 올린다 (growthsync.js)
    if (localStorage.getItem('tosil_offline_queue_growth') === 'true' && window.GrowthSync) {
        try { if (await window.GrowthSync.sync()) isRecovered = true; } catch (e) { console.warn(e); }
    }
    
    if (isRecovered && typeof window.showToast === 'function') {
        window.showToast("인터넷이 끊겼을 때 남긴 기록도 올려 두었어요");
    }

    // 🚨 업로드가 완전히 끝나고 2초 뒤에 무적 모드 해제! (레이스 컨디션 완벽 차단)
    setTimeout(() => {
        window.isFlushingOfflineData = false;
    }, 2000);
};

// 폰이 와이파이나 LTE를 다시 잡는 순간(online) 숨겨진 백업을 쏴줍니다!
window.addEventListener('online', window.flushOfflineQueue);

// 앱을 처음 켤 때도 오프라인에 묶여있던 짐이 있는지 한 번 검사
document.addEventListener("DOMContentLoaded", () => {
    // 내 폰의 과거 데이터가 서버 최신 데이터를 덮어씌우는 참사 방지 (2초 -> 8초 대기)
    setTimeout(window.flushOfflineQueue, 8000);
});

// ==========================================
// 4️⃣    트래커 기존 함수들을 '연동형'으로 업그레이드
// ==========================================
window.stopSleepTimer = async function() {
    const start = localStorage.getItem('tosil_sleep_start');
    if(!start) return;
    const end = new Date().getTime();
    const durationMins = Math.floor((end - parseInt(start)) / 60000);
    const sleepType = localStorage.getItem('tosil_sleep_type') || '낮잠'; 
    
 const startTime = parseInt(start);
    const startDate = new Date(startTime);
    const timeStr = `${String(startDate.getHours()).padStart(2,'0')}:${String(startDate.getMinutes()).padStart(2,'0')}`;
    let record = { id: 'trk_'+end, time: timeStr, timestamp: startTime, endTs: end, type: 'sleep', subType: sleepType, amount: durationMins };
    
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    records.unshift(record);
    records.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));   // ⚠️ 지난 시각으로 남긴 기록이 맨 앞에 오면 '마지막 수유' 가 틀렸다
    if(records.length > 1500) records.pop();   // 100개면 닷새치였다 (주간 통계 · 육퇴 시계 · 편지가 모자랐다)
    
    // ✨ 클라우드(파이어베이스) 연동 및 화면 자동 갱신
    if (typeof saveTrackerToFirebase === 'function') {
        await saveTrackerToFirebase(records);
    } else {
        localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
        if (typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    }
    
    localStorage.removeItem('tosil_sleep_start');
    localStorage.removeItem('tosil_sleep_type'); 
    window.closeTrackerSheet();
    window.showToast(`${durationMins}분 동안 자고 일어났어요`);
};

// 수면 강제 종료 버그 (무한수면) 킬스위치!
window.saveTrackerRecord = async function() {
    if(!window.trackerState.type) return;

    const saveBtn = document.getElementById('btn-tracker-save');
    const saveLabel = saveBtn ? saveBtn.innerText : '';
    if (saveBtn) {
        if (saveBtn.disabled) return;
        saveBtn.disabled = true;
        saveBtn.innerText = '저장 중...';
        saveBtn.style.opacity = '0.5';
    }

    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    let timeStr = "";
    let timestamp = new Date().getTime();
    
    if (window.trackerState.type === 'sleep') {
        const sDate = document.getElementById('v-sleep-start-date').value;
        const sTime = document.getElementById('v-sleep-start-time').value;
        timeStr = sTime;
        timestamp = new Date(`${sDate}T${sTime}:00`).getTime();
        /* 잠든 날짜 · 시각 칸이 비어 있으면 시각이 null 인 잠이 저장됐다 (홈 · 통계에서 사라지고 셈이 틀어진다) */
        if (!sDate || !sTime || !isFinite(timestamp)) {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.innerText = saveLabel || '저장하기'; saveBtn.style.opacity = '1'; }
            return window.showToast('잠든 시간을 넣어 주세요');
        }
    } else {
        const timeInputEl = document.getElementById('v-tracker-time');
        const customDateInput = document.getElementById('v-tracker-custom-date');
        let finalDate = customDateInput && customDateInput.value ? new Date(customDateInput.value) : new Date();
        
        if (timeInputEl && timeInputEl.value) {
            timeStr = timeInputEl.value; 
            const [hours, minutes] = timeStr.split(':');
            finalDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
            timestamp = finalDate.getTime();
        } else {
            timeStr = `${String(finalDate.getHours()).padStart(2,'0')}:${String(finalDate.getMinutes()).padStart(2,'0')}`;
            timestamp = finalDate.getTime();
        }
    }

    let recordId = window.editingTrackerId ? window.editingTrackerId : 'trk_'+new Date().getTime();
    let record = { id: recordId, time: timeStr, timestamp: timestamp, type: window.trackerState.type };

    if (window.trackerState.type === 'feed' || window.trackerState.type === 'babyfood') {
        if (window.trackerState.subType === '이유식') {
            const foodAmt = document.getElementById('v-food-amount').value;
            if(!foodAmt) {
                if(saveBtn) { saveBtn.disabled = false; saveBtn.innerText = saveLabel || '저장하기'; saveBtn.style.opacity = '1'; }
                return window.showToast('먹은 이유식 양을 적어 주세요');
            }
            record.type = 'feed'; 
            record.subType = '이유식';
            record.amount = parseInt(foodAmt);
            record.status = ''; 
            /* 토핑 이유식이면 재료마다 먹은 양을 같이 남긴다 (toppingtrack.js 가 채워 둔다. 죽 이유식은 그대로) */
            if (Array.isArray(window.__pendingFoodParts) && window.__pendingFoodParts.length) {
                record.parts = window.__pendingFoodParts;
                record.style = 'topping';
            }
            window.__lastFoodRecord = record;
        } 
        else {
            if(!window.trackerState.subType) {
                if(saveBtn) { saveBtn.disabled = false; saveBtn.innerText = saveLabel || '저장하기'; saveBtn.style.opacity = '1'; }
                return window.showToast('분유 · 모유 · 유축 중 하나를 골라 주세요');
            }
            if (window.trackerState.subType === '모유') {
                const bAmt = document.getElementById('v-breast-amount').value;
                if(!bAmt) { if(saveBtn){ saveBtn.disabled=false; saveBtn.innerText=saveLabel || '저장하기'; saveBtn.style.opacity='1'; } return window.showToast('수유한 시간(분)을 적어 주세요'); }
                if(!window.trackerState.status) { if(saveBtn){ saveBtn.disabled=false; saveBtn.innerText=saveLabel || '저장하기'; saveBtn.style.opacity='1'; } return window.showToast('왼쪽 · 오른쪽 · 양쪽 중 하나를 골라 주세요'); }
                
                record.type = 'feed';
                record.subType = '모유';
                record.amount = parseInt(bAmt);
                record.status = window.trackerState.status; 
                /* 타이머로 잰 왼쪽 · 오른쪽 분 — 분 · 쪽은 그대로 두고 시각만 고치면 남긴다 (빌드 235) */
                if (window.editingTrackerId) {
                    const orig = records.find(r => r.id === window.editingTrackerId);
                    if (orig && orig.subType === '모유' && Number(orig.amount) === record.amount && orig.status === record.status && orig.left != null && orig.right != null) {
                        record.left = orig.left; record.right = orig.right;
                    }
                }
            } else {
                const amt = document.getElementById('v-feed-amount').value;
                if(!amt) { if(saveBtn){ saveBtn.disabled=false; saveBtn.innerText=saveLabel || '저장하기'; saveBtn.style.opacity='1'; } return window.showToast('먹은 양(ml)을 적어 주세요'); }
                record.type = 'feed';
                record.subType = window.trackerState.subType; 
                record.amount = parseInt(amt);
                record.status = '';
            }
        }
    } 
    else if (window.trackerState.type === 'diaper') {
        if(!window.trackerState.subType) { if(saveBtn){ saveBtn.disabled=false; saveBtn.innerText=saveLabel || '저장하기'; saveBtn.style.opacity='1'; } return window.showToast('소변인지 대변인지 골라 주세요'); }
        record.subType = window.trackerState.subType;
        record.status = (window.trackerState.subType === '소변') ? '' : (window.trackerState.status || '');
    }
    // ✨ 신규: 투약(약/비타민) 저장 로직
    else if (window.trackerState.type === 'med') {
        let medName = document.getElementById('v-med-custom').value.trim();
        if (!medName) medName = window.trackerState.subType;
        if (!medName) {
            if(saveBtn){ saveBtn.disabled=false; saveBtn.innerText=saveLabel || '저장하기'; saveBtn.style.opacity='1'; }
            return window.showToast('어떤 약인지 고르거나 적어 주세요');
        }
        record.subType = medName;
        record.amount = 0; // 약은 용량보다 시간이 중요하므로 amount는 0 고정
        record.status = '';
    }
    // 수면 저장 로직 - 킬스위치 가동!
    else if (window.trackerState.type === 'sleep') {
        if (!window.trackerState.subType) {
            if(saveBtn) { saveBtn.disabled = false; saveBtn.innerText = saveLabel || '저장하기'; saveBtn.style.opacity = '1'; }
            return window.showToast('낮잠인지 밤잠인지 골라 주세요');
        }

        const amt = document.getElementById('v-sleep-amount');
        let sleepAmount = 0;
        if (amt && amt.value !== '') sleepAmount = parseInt(amt.value);
        
        if (sleepAmount < 0) {
            if(saveBtn){ saveBtn.disabled=false; saveBtn.innerText=saveLabel || '저장하기'; saveBtn.style.opacity='1'; }
            return window.showToast('깬 시간이 잠든 시간보다 앞서 있어요. 시간을 다시 봐 주세요');
        }

        // 💡 무한수면 킬스위치!
        if (window.trackerState.isSleeping) {
            /* ⚠️ '어제/오늘' 토글이 어제로 남아 있으면, 오늘 낮잠 '자는 중' 이 어제 날짜로 들어가 '자는 중 20시간' 이 떴다.
               재우는 중인데 시작이 12시간보다 전이면 날짜가 잘못 잡힌 것이다. 오늘로 바로잡는다.
               5분 단위 시각이 지금보다 조금 앞서면(지금 14:03 인데 14:05) 지금으로 맞춘다. */
            const nowTs = Date.now();
            if (timestamp > nowTs + 60000) {
                timestamp = (timestamp - nowTs < 3 * 3600000) ? nowTs : timestamp - 86400000;
                record.timestamp = timestamp;
            } else if (nowTs - timestamp > 12 * 3600000 && timestamp + 86400000 <= nowTs + 10 * 60000) {
                timestamp += 86400000;
                record.timestamp = timestamp;
                if (typeof window.showToast === 'function') window.showToast('어제 날짜로 잡혀 있어서 오늘로 바꿨어요');
            }
            if (record.time) { const _d = new Date(timestamp); record.time = String(_d.getHours()).padStart(2, '0') + ':' + String(_d.getMinutes()).padStart(2, '0'); }
            record.amount = 0; 
            localStorage.setItem('tosil_sleep_start', timestamp.toString());
            localStorage.setItem('tosil_sleep_type', window.trackerState.subType);
        } 
       else {
            record.amount = sleepAmount;
            record.endTs = timestamp + (sleepAmount * 60000);
            localStorage.removeItem('tosil_sleep_start');
            localStorage.removeItem('tosil_sleep_type');
        }
        
        record.subType = window.trackerState.subType; 

        // 찌꺼기 덮어쓰기 로직
        if (window.trackerState.isSleeping && sleepAmount === 0) {
            const existingSleepIdx = records.findIndex(r => r.type === 'sleep' && r.amount === 0 && r.id !== window.editingTrackerId);
            if (existingSleepIdx !== -1) {
                record.id = records[existingSleepIdx].id;
                if (!window.editingTrackerId) window.editingTrackerId = record.id; 
            }
        }
    }

    if (window.editingTrackerId) {
        const idx = records.findIndex(r => r.id === window.editingTrackerId);
        if(idx !== -1) records[idx] = record;
    } else {
        records.push(record);
    }
    
    records.sort((a, b) => b.timestamp - a.timestamp);
    if(records.length > 1500) records.pop();   // 100개면 닷새치였다 (주간 통계 · 육퇴 시계 · 편지가 모자랐다)
    
    if (typeof saveTrackerToFirebase === 'function') {
        await saveTrackerToFirebase(records);
    } else {
        localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
        if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    }

    if (window.checkReceiptVisibility) window.checkReceiptVisibility();

    window.editingTrackerId = null; 
    window.closeTrackerSheet();

    // ==============================================================
    // 🚨 다둥이 패치: 쌍둥이 동시 기록 엔진 가동!
    // ==============================================================
    const syncTwinsCheck = document.getElementById('sync-twins-check');
    if (syncTwinsCheck && syncTwinsCheck.checked) {
        const profiles = window.getBabyProfiles();
        const otherBabies = profiles.filter(p => p.id !== window.currentBabySuffix);
        
        otherBabies.forEach(baby => {
            const otherKey = 'tosil_tracker_records' + baby.id;
            let otherRecords = JSON.parse(originalGetItem.call(localStorage, otherKey)) || [];
            
            let twinRecord = JSON.parse(JSON.stringify(record)); 
            twinRecord.id = record.id + '_twin_' + baby.id;
            
            otherRecords.push(twinRecord);
            otherRecords.sort((a, b) => b.timestamp - a.timestamp);
            if(otherRecords.length > 1500) otherRecords.pop();
            
            originalSetItem.call(localStorage, otherKey, JSON.stringify(otherRecords));
            
            if (typeof db !== 'undefined' && typeof setDoc === 'function') {
                const syncCode = window.getSyncCode(); if (!syncCode) return;
                if (syncCode) setDoc(doc(db, "tracker_" + syncCode + baby.id, "status"), { records: otherRecords }).catch(e=>{});
            }
        });
    }

    /* ⚠️ 🥄 💊 💧 💩 🌙 🍼 이모지를 앞에 붙였다 — 글자만 (소변 · 대변은 이모지 대신 말로 가른다) */
    if (record.type === 'feed' && record.subType === '이유식') {
        window.showToast("이유식 기록을 남겼어요");
    } else if (record.type === 'med') {
        window.showToast(`${window.escapeHTML(String(record.subType || '약').replace(/^[^가-힣A-Za-z0-9]+/, ''))} 기록을 남겼어요`);
    } else {
        const kindTxt = record.type === 'diaper' ? (record.subType === '소변' ? '소변 기저귀' : record.subType === '대변' ? '대변 기저귀' : '기저귀')
            : record.type === 'sleep' ? '잠' : record.type === 'feed' ? (record.subType === '유축' ? '유축' : '맘마') : '';
        window.showToast(kindTxt ? kindTxt + ' 기록을 남겼어요' : '기록을 남겼어요');
    }

    if (saveBtn) {
        setTimeout(() => {
            saveBtn.disabled = false;
            saveBtn.innerText = '저장하기';
            saveBtn.style.opacity = '1';
        }, 500);
    }
    
    // 스마트 팝업 검사기
    if (typeof window.checkAndShowInviteNudge === 'function') window.checkAndShowInviteNudge();
};

// ==========================================
// 6️⃣ 파이어베이스 실시간 수신 리스너 (트래커 스마트 병합 & 설정 연동 & 비타민)
// ==========================================
let trackerUnsubscribe = null;
let routineUnsubscribe = null;
let settingsUnsubscribe = null; // 🌟 아기 설정값 연동 리스너 추가

window.startTrackerRealtimeSync = function() {
    const syncCode = window.getSyncCode(); if (!syncCode) return;
    
    // 수신할 때도 다둥이 꼬리표(currentBabySuffix) 확인 완료!
    const docRef = typeof doc !== 'undefined' && typeof window.db !== 'undefined' ? doc(window.db, "tracker_" + syncCode + window.currentBabySuffix, "status") : null;
    if(!docRef) return; 
    
    if (trackerUnsubscribe) trackerUnsubscribe();
    if(typeof window.onSnapshot !== 'function') return;

    trackerUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (window.isFlushingOfflineData) return; 

      if (docSnap.exists()) {
            const data = docSnap.data() || {};
            const serverData = data.records || [];
            // 짝꿍 폰이 지운 기록 (묘비) 을 먼저 받는다
            if (window.Grave && data.deleted) window.Grave.merge('trk', data.deleted);

            // 서버가 가진 것을 기억한다 — 다음 저장 때 여기에 합쳐서 올린다
            window._trkServerArr = serverData;

            const localData = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];

            /* ⚠️ 예전: '서버에 없는 내 기록' 은 기록 시각이 서버 저장 시각보다 뒤일 때만 살렸다.
                  30분 전 수유를 지금 적으면 버려졌다. 이제 서버 ∪ 이 폰 (지운 건 묘비로 뺀다). */
            const mergedArray = window.mergeTrackerRecords(localData, serverData);
            localStorage.setItem('tosil_tracker_records', JSON.stringify(mergedArray));

            // 합친 게 서버와 다르면 (짝꿍이 내 기록 없이 덮어썼거나, 아직 못 올린 게 있으면) 다시 올린다
            if (JSON.stringify(mergedArray) !== JSON.stringify(trkNorm(serverData))) {
                window._lastTrackerStamp = null;
                clearTimeout(window._trkRepushTimer);
                window._trkRepushTimer = setTimeout(function () {
                    let cur = [];
                    try { cur = JSON.parse(localStorage.getItem('tosil_tracker_records')) || []; } catch (e) {}
                    window.saveTrackerToFirebase(cur);
                }, 1500);
            }
        }
       if (typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
        if (typeof window.checkReceiptVisibility === 'function') window.checkReceiptVisibility();
        if (window.isHistoryView && typeof window.toggleTrackerHistory === 'function') {
            window.isHistoryView = false;
            window.toggleTrackerHistory();
        }
    }, (error) => {
        console.warn("트래커 실시간 연동 에러 (오프라인 모드로 전환됨)", error);
    }));
};

// 비타민 연동 
window.startRoutineRealtimeSync = function() {
    const syncCode = window.getSyncCode(); if (!syncCode) return;
    const docRef = typeof doc !== 'undefined' && typeof window.db !== 'undefined' ? doc(window.db, "routine_" + syncCode + window.currentBabySuffix, "status") : null;
    if(!docRef) return; 
    if (routineUnsubscribe) routineUnsubscribe();
    if(typeof window.onSnapshot !== 'function') return;

    routineUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const dbData = docSnap.data();
            const todayStr = window.getSafeTodayStr();
            if (dbData.date === todayStr) {
                localStorage.setItem('tosil_routine_data', JSON.stringify(dbData.data || {}));
                localStorage.setItem('tosil_routine_date', todayStr);
            }
            if (dbData.names) {
                localStorage.setItem('tosil_routine_names', JSON.stringify(dbData.names));
            }
        }
        if (typeof renderRoutineChecklist === 'function') renderRoutineChecklist();
   }));
};

// 아빠 폰에도 아기 이름, 생일이 실시간으로 동기화되게 만드는 엔진!
window.startSettingsRealtimeSync = function() {
    const syncCode = localStorage.getItem("family_sync_code");
    if (!syncCode || typeof doc === 'undefined' || typeof window.db === 'undefined' || typeof window.onSnapshot !== 'function') return;
    
    // 다둥이 — 아기 설정 수신 경로 분리
    const docRef = doc(window.db, "settings_" + syncCode + window.currentBabySuffix, "info");
    if (settingsUnsubscribe) settingsUnsubscribe();

    settingsUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.babyName) localStorage.setItem('tosil_babyName', data.babyName);
            if (data.startDate) localStorage.setItem('tosil_startDate', data.startDate);
            if (data.feedingStage) localStorage.setItem('tosil_feedingStage', data.feedingStage);
            
            if (typeof window.renderBabyInfo === 'function') window.renderBabyInfo();
            if (typeof window.updateDadBriefing === 'function') window.updateDadBriefing();
        }
    }));
};

// 내 폰에서 아기 정보를 바꿨을 때 서버로 보내는 함수
//   targetId: 아기 꼬리표 (없으면 지금 보는 아기) · skipFamily: 가족방 문서는 건드리지 않는다 (온보딩이 따로 적는다)
/* ⚠️ 정의만 있고 부르는 곳이 없었다. 정보 수정에서 이름 · 생일을 고쳐도 이 폰에만 남고 짝꿍 폰은 옛날 그대로였다.
      짝꿍 폰은 startSettingsRealtimeSync 로 이 칸(settings_/info)을 듣고 있다. */
window.syncBabySettingsToFirebase = function(targetId, skipFamily) {
    const syncCode = localStorage.getItem("family_sync_code");
    if (!syncCode || syncCode.includes('unlinked') || !window.db || typeof window.setDoc !== 'function' || typeof window.doc !== 'function') return Promise.resolve();
    const sfx = (typeof targetId === 'string') ? targetId : (window.currentBabySuffix || '');
    const raw = (k) => originalGetItem.call(localStorage, k + sfx);
    const settings = {
        babyName: raw('tosil_babyName') || '우리아기',
        startDate: raw('tosil_startDate') || '',
        feedingStage: raw('tosil_feedingStage') || '모유/분유'
    };
    // 다둥이 — 아기 설정 경로 분리
    const jobs = [window.setDoc(window.doc(window.db, "settings_" + syncCode + sfx, "info"), settings)];
    // 첫째는 가족방 문서에도 — 새 폰에서 가족방을 되찾을 때 familyhome.js 가 여기서 이름 · 생일을 받는다
    if (!sfx && !skipFamily && typeof window.updateDoc === 'function') {
        jobs.push(window.updateDoc(window.doc(window.db, "families", syncCode), { babyName: settings.babyName, babyBirth: settings.startDate }));
    }
    // 연결이 없으면 서버 답을 기다리지 않는다 (파이어베이스가 이 폰에 줄 세워 뒀다가 보낸다)
    return Promise.race([
        Promise.all(jobs.map(p => Promise.resolve(p).catch(e => console.warn('[아기 정보] 올리기 실패', e && e.code)))),
        new Promise(r => setTimeout(r, 1500))
    ]);
};

// ==========================================
// 🚀 [최종 통합] 모든 실시간 감시 엔진 일괄 가동 스위치 (에러 폭격 차단 패치)
// ==========================================
window.initRealtimeSync = () => {
    const code = localStorage.getItem("family_sync_code");
    
    // 코드가 없거나, 연동이 끊겨서 unlinked 상태면 감시 기능을 아예 안 켭니다! (에러 차단)
    if (!code || code.includes("unlinked")) return; 

    if (typeof startFeverRealtimeSync === 'function') startFeverRealtimeSync();
    if (typeof startCubeRealtimeSync === 'function') startCubeRealtimeSync();
    if (typeof startBatonRealtimeSync === 'function') startBatonRealtimeSync();
    if (typeof startLedgerRealtimeSync === 'function') startLedgerRealtimeSync();
    if (window.OpenSync) window.OpenSync.listen();       // 언제깠지 (예전엔 이 폰에만)
    if (window.GrowthSync) window.GrowthSync.listen();   // 키 · 몸무게 (예전엔 올리기만 하고 받지 않았다)
    if (window.Hotdeal) window.Hotdeal.listen();         // 핫딜 산 값 (예전엔 이 폰에만)
    if (window.Formula) window.Formula.listen();         // 분유 갈아타기 계획 (밤에 타는 짝꿍도 오늘 비율을)
    
    if (typeof startTrackerRealtimeSync === 'function') startTrackerRealtimeSync();
    if (typeof startRoutineRealtimeSync === 'function') startRoutineRealtimeSync();
    if (typeof startCommunityRealtimeSync === 'function') startCommunityRealtimeSync();
    if (typeof startCommentRealtimeSync === 'function') startCommentRealtimeSync();
    if (typeof startSettingsRealtimeSync === 'function') startSettingsRealtimeSync();
    if (typeof startNightDutyRealtimeSync === 'function') startNightDutyRealtimeSync();
};

// ==========================================
// 🚨 영유아 응급처치(열경련/CPR/기도폐쇄) 모달 제어
// ==========================================
window.openEmergencyModal = function(type) {
    const header = document.getElementById('em-header');
    const content = document.getElementById('em-content');
    
    if (type === 'seizure') {
        header.innerHTML = `
            <div style="font-size: 19px; font-weight: 900; color: #A07722; margin-bottom: 6px; margin-top: 10px;">${bnIco('thermo', 20, 1)}영아 열성경련(열경기)</div>
            <div style="font-size: 13.5px; font-weight: 700; color: var(--text-s);">아기가 눈이 돌아가고 몸이 뻣뻣해질 때</div>
        `;
        content.innerHTML = `
            <!-- 가독성 높인 다크/라이트 호환 배너 -->
            <div style="background:var(--bg-card); color:var(--text-m); padding:16px; border-radius:14px; font-weight:900; font-size:14.5px; text-align:center; margin-bottom:16px; border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
                당황하지 말고 <span style="color:#A07722;">경련 시작 시간</span>을 재세요
            </div>
            
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid #A07722; margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">1</span>고개를 돌리고 옷을 느슨하게</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">토사물이 기도를 막지 않게 <b>고개를 옆으로</b> 돌리고, 목 주변 단추나 지퍼를 풀어 호흡을 편하게 해주세요.</div>
            </div>

            <div class="box-tint-red" style="padding: 16px; border-radius: 16px; border-left: 4px solid var(--danger); margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--danger); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">2</span>억지로 열 내리기 절대 금지</div>
                <div style="font-size: 13.5px; color: var(--danger); line-height: 1.5; word-break: keep-all;">경련 중 <b>옷을 억지로 벗기거나 물수건으로 닦지 마세요.</b> 해열제를 입에 물리면 <b>질식 위험</b>이 큽니다. 주무르기도 금지</div>
            </div>
            
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid #A07722; margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">3</span>여유가 있다면 영상 촬영</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">보호자가 2명 이상이라면 <b>경련 양상을 동영상으로</b> 찍어두세요. 응급실 진료 시 가장 확실한 단서가 됩니다.</div>
            </div>
            
            <div class="box-tint-yellow" style="padding: 14px; border-radius: 16px; text-align:center; margin-bottom: 16px; margin-top:16px;">
                <div style="font-size: 13.5px; font-weight: 800; color: #B45309; line-height: 1.55; word-break:keep-all;">
                    <b>이럴 땐 바로 119</b><br>
                    · 경련이 <b>5분 넘게</b> 이어질 때<br>
                    · 멈춘 뒤에도 의식이 안 돌아올 때<br>
                    · 숨쉬기 힘들어하거나 입술이 파래질 때<br>
                    · <b>처음 겪는 경련</b>이거나 대처가 불안할 때
                </div>
            </div>
            
            <a href="tel:119" style="display:block; text-align:center; background:var(--danger); color:#FFF; padding:16px; border-radius:14px; font-size:16px; font-weight:900; text-decoration:none; box-shadow:0 4px 12px rgba(240,68,82,0.2);"><svg class="bn-ico bn-in" width="19" height="19" aria-hidden="true" style="color:#FFFFFF;"><use href="#bn-call"/></svg>119 즉시 전화걸기</a>
        `;
    }

    // 💥 기도폐쇄 (하임리히)
    else if (type === 'heimlich') {
        header.innerHTML = `
            <div style="font-size: 19px; font-weight: 900; color: var(--danger); margin-bottom: 6px; margin-top: 10px;">영아 기도폐쇄 (1세 미만)</div>
            <div style="font-size: 13.5px; font-weight: 700; color: var(--text-s);">사탕/장난감 삼켜 숨을 쉬지 못할 때 즉시 실시</div>
        `;
        content.innerHTML = `
            <!-- ⚠️ 글씨만 있고 누를 수가 없었다. 급한 사람이 화면을 보며 번호를 누르게 하면 안 된다.
                 그리고 119는 전화로 방법을 불러준다. 그게 우리 글보다 정확하다. -->
            <a href="tel:119" style="display:block; text-decoration:none; background:var(--danger); color:#FFF; padding:15px 12px; border-radius:12px; font-weight:900; font-size:15px; text-align:center; margin-bottom:16px; box-shadow: 0 4px 12px rgba(240,68,82,0.3); animation: pulseSOS 1.5s infinite;">
                <svg class="bn-ico bn-in" width="18" height="18" aria-hidden="true" style="color:#FFFFFF;"><use href="#bn-call"/></svg>먼저 119에 전화하세요 (눌러서 걸기)
                <div style="font-size:12px; font-weight:700; margin-top:5px; opacity:0.95;">스피커폰을 켜면 전화로 방법을 알려 줘요</div>
            </a>
            
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid var(--danger); margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">1</span>등 두드리기 5회</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">아기 얼굴을 <b>아래로 향하게</b> 허벅지 위에 엎드려 눕힌 후, 손바닥 밑부분으로 양쪽 날개뼈 사이를 <b>강하게 5회</b> 두드려요.</div>
            </div>
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid var(--danger); margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">2</span>가슴 압박 5회</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">아기를 <b>하늘을 보게</b> 돌려 눕히고, 양 젖꼭지 이은 선 정중앙의 <b>바로 아래</b>를 두 손가락으로 <b>5회 강하게</b> 누릅니다.</div>
            </div>
            
            <div class="box-tint-red" style="padding: 14px; border-radius: 16px; text-align:center; margin-bottom: 16px;">
                <div style="font-size: 13.5px; font-weight: 800; color: var(--danger);">이물질이 나오거나 119가 올 때까지 무한 반복<br><small>(※ 1세 미만은 간 파열 위험으로 배 밀어내기 금지)</small></div>
            </div>

            <a href="https://www.youtube.com/results?search_query=영아+기도폐쇄+소방청" target="_blank" style="display:flex; align-items:center; justify-content:center; gap:8px; background:#4A413C; color:#FFF; padding:14px; border-radius:12px; font-weight:900; font-size:14px; text-decoration:none;">
                <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 1.8 L12 7 L3.5 12.2 Z" fill="currentColor"/></svg> 1분 영상으로 정확한 자세 보기
            </a>
        `;
    } 
    // 🫀 심폐소생술 (CPR)
    else if (type === 'cpr') {
        header.innerHTML = `
            <div style="font-size: 19px; font-weight: 900; color: var(--primary); margin-bottom: 6px; margin-top: 10px;">영아 심폐소생술 (1세 미만)</div>
            <div style="font-size: 13.5px; font-weight: 700; color: var(--text-s);">의식과 호흡이 없을 때 즉시 실시</div>
        `;
        content.innerHTML = `
            <a href="tel:119" style="display:block; text-decoration:none; background:var(--danger); color:#FFF; padding:15px 12px; border-radius:12px; font-weight:900; font-size:15px; text-align:center; margin-bottom:16px; box-shadow: 0 4px 12px rgba(240,68,82,0.3); animation: pulseSOS 1.5s infinite;">
                <svg class="bn-ico bn-in" width="18" height="18" aria-hidden="true" style="color:#FFFFFF;"><use href="#bn-call"/></svg>먼저 119에 전화하세요 (눌러서 걸기)
                <div style="font-size:12px; font-weight:700; margin-top:5px; opacity:0.95;">스피커폰을 켜면 전화로 방법을 알려 줘요</div>
            </a>
            
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid var(--primary); margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">1</span>의식 확인 (발바닥 때리기)</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">단단하고 평평한 바닥에 눕히고, 아기 <b>발바닥</b>을 때리며 반응 확인. 반응이 없으면 주변에 자동제세동기(AED)를 요청하세요.</div>
            </div>
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid var(--primary); margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">2</span>가슴 압박 30회</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">양 젖꼭지를 이은 선 정중앙의 <b>바로 아래</b>를 두 손가락으로 <b>4cm 깊이로, 1초에 2번 속도</b>로 30회 누릅니다.</div>
            </div>
            <div class="box-sub" style="padding: 16px; border-radius: 16px; border-left: 4px solid var(--primary); margin-bottom: 16px;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 6px;"><span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; margin-right:7px; vertical-align:1px;">3</span>인공호흡 2회</div>
                <div style="font-size: 13.5px; color: var(--text-s); line-height: 1.5; word-break: keep-all;">아기의 <b>입과 코를 한 번에 내 입으로 덮고</b> 가슴이 살짝 부풀어 오를 정도로 1초씩 2회 숨을 불어넣어요.</div>
            </div>

            <a href="https://www.youtube.com/results?search_query=영아+심폐소생술+소방청" target="_blank" style="display:flex; align-items:center; justify-content:center; gap:8px; background:#4A413C; color:#FFF; padding:14px; border-radius:12px; font-weight:900; font-size:14px; text-decoration:none;">
                <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 1.8 L12 7 L3.5 12.2 Z" fill="currentColor"/></svg> 1분 영상으로 정확한 자세 보기
            </a>
        `;
    }
    
    document.getElementById('emergency-modal').style.display = 'flex';
}

window.closeEmergencyModalForce = function() { document.getElementById('emergency-modal').style.display = 'none'; };
window.closeEmergencyModal = function(e) { if(e.target.id === 'emergency-modal') window.closeEmergencyModalForce(); };

// ==========================================
// 🧾 영수증 띄우기 (중복 닫기 버튼 삭제 + 초강력 다이어트 💯)
// ==========================================
window.openReceiptModal = function(dayKey) {
    /* 짝꿍 폰에서 '오늘 하루' 알림을 누르면 그날 영수증을 연다 (daysend.js · ?go=receipt&d=날짜).
       다음 날 아침에 눌러도 그날 것이 나와야 한다. 날짜가 없으면 오늘. */
    const now = new Date();
    const picked = (typeof dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayKey)) ? window.parseLocalDate(dayKey) : null;
    const isToday = !picked || picked.toDateString() === now.toDateString();
    const today = isToday ? now : new Date(picked.getFullYear(), picked.getMonth(), picked.getDate(), 23, 59);
    
    // 영수증 발행일시 
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const hh = String(today.getHours()).padStart(2, '0');
    const min = String(today.getMinutes()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd} ${hh}:${min}`;
    const orderNo = Math.floor(Math.random() * 8999) + 1000; // 랜덤 주문번호
    
    // 이름은 글자 그대로 (짝꿍 폰에서 동기화돼 온 이름에 < 가 있어도 화면이 안 깨지게)
    const babyName = window.escapeHTML(localStorage.getItem('tosil_babyName') || '우리아기');
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];

    let totalMilk = 0; let totalFood = 0;
    let totalPoop = 0; let totalPee = 0;
    let totalSleepMins = 0;

    let breastCount = 0, breastMins = 0;
    const endOfToday = startOfToday + 86400000;
    records.forEach(record => {
        const ts = Number(record.timestamp) || 0;
        /* ⚠️ 잠을 '시작한 날' 로 셌다. 영수증은 육퇴 직후에 보는데
              그때 오늘 밤잠은 아직 진행 중이고, 어젯밤 잠은 어제 몫이라 빠졌다 → 낮잠만 찍혔다.
              편지(emotion.js)와 같은 기준 — 잠은 '깬 날' 에 센다. 어젯밤 잠 + 오늘 낮잠. */
        if (record.type === 'sleep') {
            /* 홈의 '총 수면시간' 과 같은 셈 — 오늘 0시~24시 안에 든 잠만 더한다.
               (어젯밤 잠은 자정 뒤 부분만, 지금 자는 잠은 지금까지) 두 화면 숫자가 달라지면 안 된다. */
            const sr = window.getSleepRange ? window.getSleepRange(record)
                     : { start: ts, end: record.endTs ? Number(record.endTs) : ts + (Number(record.amount) || 0) * 60000 };
            if (sr.end - sr.start <= 20 * 3600000) totalSleepMins += window.minsInRange(sr.start, sr.end, startOfToday, endOfToday);
            return;
        }
        if (ts >= startOfToday && ts < endOfToday) {
            if (record.type === 'feed') {
                // ⚠️ 모유는 amount 에 '분' 이 들어간다. 분유 ml 에 더하면 20분 + 120ml = 140ml 가 됐다.
                if (record.subType === '이유식') totalFood += parseInt(record.amount) || 0;
                else if (record.subType === '모유') { breastCount += 1; breastMins += parseInt(record.amount) || 0; }
                else totalMilk += parseInt(record.amount) || 0;
            } 
            else if (record.type === 'diaper') {
                if (record.subType === '소변') totalPee += 1;
                else if (record.subType === '대변') totalPoop += 1;
                else if (record.subType === '둘 다' || record.subType === '소변+대변') { totalPee += 1; totalPoop += 1; }
            }
        }
    });

    // 지금 자는 중이면 진행분도 (홈 통계와 같게)
    const sleepingSince = Number(localStorage.getItem('tosil_sleep_start')) || 0;
    if (sleepingSince && isToday) totalSleepMins += window.minsInRange(sleepingSince, Date.now(), startOfToday, endOfToday);

    let sleepH = Math.floor(totalSleepMins / 60);
    let sleepM = totalSleepMins % 60;
    let sleepStr = sleepH > 0 ? `${sleepH}H ${sleepM}M` : `${sleepM}M`;

    let isEmpty = (totalMilk === 0 && totalFood === 0 && totalPoop === 0 && totalPee === 0 && totalSleepMins === 0 && breastCount === 0);

    const contentDiv = document.getElementById('receipt-content');
    
    contentDiv.style.cssText = `
        background: #F4F4F0 !important; 
        padding: 0 !important;
        box-shadow: 0 20px 40px rgba(0,0,0,0.2) !important;
        font-family: 'Courier New', Courier, monospace !important;
        color: #111 !important;
        width: 100% !important;
        overflow: hidden !important;
        box-sizing: border-box !important;
        border: none !important;
        border-radius: 8px !important;
        position: relative;
        text-transform: uppercase;
    `;

    const customStyle = `
        <style>
            #receipt-content::-webkit-scrollbar { width: 4px; }
            #receipt-content::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 4px; }
            
            .rcpt-wrap {
                padding: 20px 18px 18px;
                background: #F4F4F0;
                position: relative;
                text-shadow: 0.5px 0.5px 0px rgba(0,0,0,0.3);
            }
            .rcpt-dash { border-top: 1.5px dashed #333; margin: 9px 0; opacity: 0.6; }
            .rcpt-bold-line { border-top: 2px solid #111; margin: 9px 0; opacity: 0.9; }
            
            .rcpt-item { display: flex; align-items: flex-end; margin-bottom: 1px; font-size: 13px; font-weight: 900; color: #111; }
            .rcpt-item .dots { flex-grow: 1; border-bottom: 1.5px dotted #666; margin: 0 8px; position: relative; top: -4px; opacity: 0.5; }
            .rcpt-ko { font-size: 11px; color: #555; font-family: 'Pretendard', sans-serif; font-weight: 600; text-transform: none; margin-bottom: 6px; letter-spacing: -0.3px; }
            
            .barcode-strip { width: 100%; height: 30px; background: repeating-linear-gradient(90deg, #111 0, #111 2px, transparent 2px, transparent 4px, #111 4px, #111 5px, transparent 5px, transparent 8px, #111 8px, #111 12px, transparent 12px, transparent 15px, #111 15px, #111 16px, transparent 16px, transparent 19px, #111 19px, #111 22px); margin: 0 auto; mix-blend-mode: multiply; opacity: 0.85; }
        </style>
    `;

    const makeItem = (en, ko, val) => `
        <div class="rcpt-item"><span>${en}</span><div class="dots"></div><span>${val}</span></div>
        <div class="rcpt-ko">${ko}</div>
    `;

    let html = customStyle + `
        <div class="rcpt-wrap">
            <div onclick="window.closeReceiptModal()" data-html2canvas-ignore="true" style="position: absolute; top: 10px; right: 14px; font-size: 24px; color: #111; font-family: sans-serif; font-weight: 300; cursor: pointer; z-index: 10; padding: 4px;">✕</div>

            <!-- 헤더 (⚠️ 'TOSIL CAFE' 는 옛 이름이었다. 저장해서 나누는 그림이라 배냇함으로) -->
            <div style="text-align: center; margin-bottom: 10px;">
                <div style="font-weight: 900; font-size: 23px; letter-spacing: 2px; margin-bottom: 3px;">BAENAET CAFE</div>
                <div style="font-size: 10.5px; font-weight: 700; letter-spacing: 1px; color: #444;">BABY CARE ROASTERS</div>
                <div style="font-size: 10px; font-weight: 700; letter-spacing: 1px; color: #666; margin-top: 1px;">HOME SWEET HOME, KOREA</div>
                <div style="font-size: 10px; font-weight: 800; color: #7F77DD; margin-top: 3px; font-family: 'Pretendard', sans-serif; text-transform: none;">WI-FI: LOVE1004*#</div>
            </div>

            <div class="rcpt-dash"></div>

            <!-- 주문 정보 -->
            <div style="font-size: 11px; font-weight: 800; line-height: 1.5; margin-bottom: 4px; color: #222;">
                <div style="display:flex; justify-content:space-between;"><span>ORDER #${orderNo}</span><span>${dateStr}</span></div>
                <div style="display:flex; justify-content:space-between;"><span>CUST.</span><span>${babyName} [V.I.P]</span></div>
                <div style="display:flex; justify-content:space-between;"><span>SRVR.</span><span>MOM & DAD</span></div>
            </div>

            <div class="rcpt-dash"></div>

            <!-- 내역 타이틀 -->
            <div style="font-size: 12px; font-weight: 900; margin-bottom: 9px; text-align: center; letter-spacing: 2px;">
                [ ORDER DETAILS ]
            </div>

            <!-- 아이템 리스트 -->
            ${totalMilk > 0 ? makeItem('Formula Latte', '라떼 (분유·유축)', `${totalMilk} ml`) : ''}
            ${breastCount > 0 ? makeItem("Mom's Signature", '엄마표 모유', breastMins > 0 ? `${breastMins} MIN` : `${breastCount} EA`) : ''}
            ${totalFood > 0 ? makeItem("Chef's Puree", '오마카세 (이유식)', `${totalFood} g`) : ''}
            ${totalPoop > 0 ? makeItem('Golden Drop', '황금 응가', `${totalPoop} EA`) : ''}
            ${totalPee > 0 ? makeItem('Water Drop', '쉬야', `${totalPee} EA`) : ''}
            ${totalSleepMins > 0 ? makeItem('Sweet Dream', '꿀잠 충전소', sleepStr) : ''}
            
            ${isEmpty ? `<div style="text-align:center; font-size:12px; padding: 12px 0; color:#555; font-family:'Pretendard',sans-serif; text-transform:none;">오늘 영업 내역이 없습니다</div>` : ''}

            <div class="rcpt-dash"></div>

            <!-- 결제 금액부 -->
            <div style="font-size: 12px; font-weight: 800; margin-bottom: 2px; color: #111;">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>SUBTOTAL</span><span>ENDLESS</span></div>
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>TAX (CUTENESS)</span><span>100%</span></div>
            </div>
            
            <div class="rcpt-bold-line"></div>

            <!-- 하단 간격 축소 -->
            <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 12px;">
                <span style="font-size: 18px; font-weight: 900; color: #000;">TOTAL</span>
                <span style="font-size: 22px; font-weight: 900; letter-spacing: -1px; color: #000;">∞ LOVE</span>
            </div>

            <!-- 하단 푸터 (바코드)
                 ⚠️ 와이파이 · 카드 · 바코드 숫자는 모든 집에 같은 1004(천사).
                    아기 생일처럼 집마다 다른 숫자는 넣지 않는다 — 날짜와 같이 찍혀서 나누면 생일이 드러난다. -->
            <div style="text-align: center; font-size: 11px; font-weight: 800; margin-bottom: 10px; line-height: 1.45; color: #444;">
                <div>PAID BY: PARENTS SOUL</div>
                <div>CARD: ****-****-****-1004</div>
                <div>AUTH CODE: 77777777</div>
            </div>

            ${(() => {
                /* ⚠️ 바코드를 줄무늬 그라데이션으로 그렸더니 '이미지 저장' 그림에서만 통째로 빠졌다 (저장 도구가 못 그린다).
                      막대를 하나씩 놓는다. 화면 · 저장 그림이 같다. */
                const seq = [2,1,1,3,1,2,2,1,3,1,1,2,1,3,2,1,1,2,3,1,2,1,1,3,1,2,2,1,1,3,2,1,3,1,1,2,1,1,3,2,1,2,1,3,1,1,2,2,1,3,1,2,1,1,2,3,1,1,2,1,2,1,3,1];
                return '<div style="display:flex; height:30px; opacity:0.85;">' +
                    seq.map((w, i) => `<span style="flex:${w} 0 0; ${i % 2 ? '' : 'background:#111;'}"></span>`).join('') + '</div>';
            })()}
            <div style="text-align: center; font-size: 10px; margin-top: 7px; letter-spacing: 5px; font-weight: 900; color: #111;">
                1004-BAENAET-BABY
            </div>
            
            <!-- 🚨 여기에 있던 쓸데없는 까만색 닫기 버튼 삭제 완료! -->
        </div>
    `;

    contentDiv.innerHTML = html;
    document.getElementById('receipt-modal').style.display = 'flex';
    window.fitReceipt();
    setTimeout(window.fitReceipt, 300);   // 글꼴이 늦게 뜨면 길이가 바뀐다
};

/* ⚠️ 항목이 늘면 영수증이 화면보다 길어져 안에서 스크롤해야 했다. 화면을 캡처하면 아래가 잘려 안 예뻤다.
      이제 화면 높이에 맞춰 영수증 전체를 살짝 줄여 한 장에 담는다.
      '이미지 저장' 은 줄이지 않은 원래 크기로 찍는다 (downloadReceipt). */
window.fitReceipt = function() {
    const modal = document.getElementById('receipt-modal');
    const c = document.getElementById('receipt-content');
    if (!modal || !c || modal.style.display === 'none') return;
    modal.style.paddingTop = 'max(16px, env(safe-area-inset-top, 0px))';
    modal.style.paddingBottom = 'max(16px, env(safe-area-inset-bottom, 0px))';
    c.style.zoom = '';
    const box = c.parentNode;
    const buttons = box && box.lastElementChild !== c ? box.lastElementChild : null;
    const ms = getComputedStyle(modal);
    const avail = modal.clientHeight - parseFloat(ms.paddingTop) - parseFloat(ms.paddingBottom)
                - (buttons ? buttons.offsetHeight + 16 : 0) - 4;
    const natural = c.offsetHeight;
    if (natural > avail && avail > 0) c.style.zoom = String(Math.max(0.6, Math.floor((avail / natural) * 1000) / 1000));
};
window.addEventListener('resize', () => { if (typeof window.fitReceipt === 'function') window.fitReceipt(); });

// 닫기 버튼 유지
window.closeReceiptModal = function() {
    document.getElementById('receipt-modal').style.display = 'none';
}

// ==========================================
// 🧾 영수증 이미지 저장 (모바일 철통 방어 패치)
// ==========================================
window.downloadReceipt = function() {
    const target = document.getElementById('receipt-content'); 

    if (!target) {
        return alert("저장할 영수증을 찾지 못했어요.");
    }
    
    // 🚨 1번 원인 방어: 라이브러리가 로드되지 않았을 때
    if (typeof html2canvas === 'undefined') {
        return alert("그림 만들 준비가 아직 안 됐어요. 잠시 뒤 다시 해 주세요.");
    }

    // 캡처하는 동안 저장 버튼 임시 숨김 (버튼까지 사진에 찍히는 것 방지)
    const btn = document.querySelector('#receipt-modal button[onclick*="downloadReceipt"]');
    if (btn) btn.style.visibility = 'hidden';

    /* 화면에서는 한 장에 담으려고 줄여 보일 수 있다 (fitReceipt). 저장은 원래 크기 그대로, 끝까지 다 찍는다.
       화면 밖에 사본을 하나 놓고 그걸 찍는다 (화면이 깜빡이지 않게). */
    const shot = target.cloneNode(true);
    shot.removeAttribute('id');
    shot.style.zoom = '';
    shot.style.position = 'fixed';
    shot.style.left = '-10000px';
    shot.style.top = '0';
    shot.style.width = (target.parentNode ? target.parentNode.clientWidth : 340) + 'px';
    shot.style.maxHeight = 'none';
    document.body.appendChild(shot);

    html2canvas(shot, {
        scale: 2, // 화질 2배 뻥튀기 (고화질)
        backgroundColor: '#ffffff',
        useCORS: true // 🚨 카카오 프사 같은 외부 이미지 깨짐 방지
    }).then(canvas => {
        shot.remove();
        if (btn) btn.style.visibility = ''; // 버튼 원상복구

        // 🚨 2번 원인 방어: 모바일에서 다운로드 강제 실행 꼼수
        const dataUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.download = "우리아기_하루_영수증.png";
        link.href = dataUrl;
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        if (typeof window.showToast === 'function') {
            window.showToast("영수증을 앨범에 저장했어요");
        } else {
            alert("영수증을 앨범에 저장했어요");
        }
    }).catch(err => {
        shot.remove();
        if (btn) btn.style.visibility = '';
        console.error("영수증 캡처 에러:", err);
        alert("저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
    });
};

// ==========================================
// 👁️ 영수증 버튼 숨기기/보여주기 검사관 (가로형 다이어트 원페이지 패치!)
// ==========================================
window.checkReceiptVisibility = function() {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];

    const todayRecordsCount = records.filter(record => record.timestamp >= startOfToday).length;

    const receiptBtn = document.getElementById('receipt-banner-btn');
    if (!receiptBtn) return;

    // 🚨 뚱뚱했던 세로형 영수증을 날씬한 가로형 띠 배너로 다이어트! (스크롤 원천 차단)
    receiptBtn.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; width:100%;">
            <div style="display:flex; align-items:center; gap:14px;">
                <div style="font-size: 26px;">🧾</div>
                <div style="text-align:left;">
                    <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 2px;">오늘의 육아 영수증 발급</div>
                    <div style="font-size: 11.5px; font-weight: 600; color: var(--text-s);">오늘 하루도 정말 고생 많으셨어요</div>
                </div>
            </div>
            <div style="color:var(--text-sub); font-size:15px; font-weight:900; padding-right:4px;">›</div>
        </div>
    `;
    
    // 버튼 자체의 레이아웃을 가로 배열로 강제 조정 및 패딩 축소
    receiptBtn.style.display = 'flex';
    receiptBtn.style.flexDirection = 'row';
    receiptBtn.style.alignItems = 'center';
    receiptBtn.style.justifyContent = 'center';
    receiptBtn.style.padding = '18px 20px';
    receiptBtn.style.borderRadius = '20px';
    receiptBtn.style.background = 'var(--bg-card)';
    receiptBtn.style.border = '1px solid var(--border)';
    receiptBtn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.03)';

    // 조건: 기록이 3개 이상 '이면서(AND)' 저녁 8시가 넘었을 때만 노출!
    if (todayRecordsCount >= 3 && today.getHours() >= 20) {
        receiptBtn.style.display = 'flex'; // 보여주기
    } else {
        receiptBtn.style.display = 'none'; // 숨기기
    }
};

// 앱이 켜질 때 & 기록이 저장/삭제될 때마다 검사 (🚨 절대 지우면 안 되는 스위치!)
window.addEventListener('load', function() {
    window.checkReceiptVisibility();
});


// 🚨 커스텀 확인창 띄우기 함수 (타이핑 안전장치 + z-index 최상단 방어막 포함!)
window.showConfirm = function(message, onConfirm, icon = '🚨', confirmText = '확인', confirmColor = 'var(--primary)', requireKeyword = null) {
    const modal = document.getElementById('custom-confirm-modal');
    const msgEl = document.getElementById('confirm-message');
    const iconEl = document.getElementById('confirm-icon');
    const btnOk = document.getElementById('btn-confirm-ok');
    const btnCancel = document.getElementById('btn-confirm-cancel');
    const inputArea = document.getElementById('confirm-input-area');
    const inputEl = document.getElementById('confirm-keyword-input');
    
    if(!modal) return;
    
    // 어떤 모달창이 떠 있든 무조건 그 위로 덮어버리도록 z-index를 '999999'로 강제 고정!
    modal.style.zIndex = '999999';
    
    msgEl.innerHTML = message.replace(/\n/g, '<br>');
    /* 맨 위 그림. ⚠️ 예전엔 넘겨받은 이모지를 그대로 넣었고, 기본값이 🚨 사이렌이라
          사진 한 장 지울 때도, 기록 날짜를 물을 때도 사이렌이 떴다.
          무엇에 대한 물음인지 보여 주는 그림으로 바꾼다. 표에 없는 건 빨간 단추(지우기)면 휴지통, 아니면 묻는 말풍선 */
    const CONFIRM_ICO = { '🔗': 'link', '💬': 'qa', '📸': 'photo', '🧺': 'photo', '✍️': 'pencil', '📖': 'book', '💌': 'mail',
        '🔄': 'renew', '🕒': 'cal', '⏰': 'moon', '🎙️': 'tape', '🕯️': 'seal', '📄': 'receipt', '👋': 'door', '🙏': 'ask',
        '🗑️': 'trash', '✂️': 'trash', '🧹': 'trash', '🤔': 'trash' };
    const isRed = String(confirmColor || '').toUpperCase() === '#D32F2F';
    const ico = !icon ? '' : (CONFIRM_ICO[icon] || (isRed ? 'trash' : 'ask'));
    iconEl.innerHTML = ico ? '<svg width="46" height="46" aria-hidden="true" style="display:block; margin:0 auto; color:#5B4636;"><use href="#bn-' + ico + '"/></svg>' : '';
    iconEl.style.display = ico ? '' : 'none';
    btnOk.innerText = confirmText;
    btnOk.style.background = confirmColor;
    
    // 안전 키워드가 필요할 때
    if (requireKeyword) {
        inputArea.style.display = 'block';
        inputEl.value = '';
        btnOk.style.opacity = '0.3';
        btnOk.style.pointerEvents = 'none'; // 입력 전엔 클릭 금지
        /* ⚠️ 안내 글이 늘 '삭제' 라고 적혀 있었다 ('탈퇴' · '해제' 를 받을 때도). 받을 말을 그대로 적는다.
              한글은 글자를 조합하는 동안 keyup 이 안 오는 폰이 있어서 input 으로도 본다 */
        const hint = document.getElementById('confirm-keyword-hint');
        if (hint) hint.textContent = "아래 칸에 '" + requireKeyword + "'라고 적어 주세요";
        inputEl.placeholder = requireKeyword;
        inputEl.onkeyup = inputEl.oninput = function() {
            if (String(this.value || '').trim() === requireKeyword) {
                btnOk.style.opacity = '1';
                btnOk.style.pointerEvents = 'auto'; // 똑같이 쳐야만 활성화
            } else {
                btnOk.style.opacity = '0.3';
                btnOk.style.pointerEvents = 'none';
            }
        };
    } else {
        inputArea.style.display = 'none';
        btnOk.style.opacity = '1';
        btnOk.style.pointerEvents = 'auto';
    }
    
    modal.style.display = 'flex';
    
    btnOk.onclick = function() {
        modal.style.display = 'none';
        if(typeof onConfirm === 'function') onConfirm();
    };
    
    btnCancel.onclick = function() {
        modal.style.display = 'none';
    };
};

/* ==========================================
   앱 안에서 묻기 — 브라우저 기본 창(prompt · confirm) 자리
   ==========================================
   ⚠️ prompt() · confirm() 은 시스템 창이다. 아이폰에서는 창 맨 위에 사이트 주소(happy-baby0303.github.io)가
      찍히고, 회색 창이라 다른 앱이 끼어든 것처럼 보였다. '[확인] 고기 · [취소] 채소' 처럼
      확인 · 취소 단추에 다른 뜻을 얹어 읽게 한 곳도 있었다. 앱의 다른 창과 같은 모양으로 묻는다 (큐레이터는 curatorui.js).
   쓰는 법
     const name = await window.askText({ title: '새 아기 이름', placeholder: '이름 또는 태명', yes: '추가하기' });
         → 적은 글 (닫으면 null). chips: [{ value, label }] 를 주면 { text, chip } 로 돌려준다 (하나는 꼭 골라야 한다)
     const v = await window.askChoice({ title, sub, options: [{ label, value }, { label, value, danger: true }], no: '닫기' });
         → 고른 value (닫으면 null)
   뒤로가기는 backbutton.js 의 ask-sheet 칸이 닫는다 (__askCancel). */
(function () {
    let resolver = null;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const lines = (s) => esc(s).replace(/\n/g, '<br>');
    const BTN = 'width:100%; padding:15px; border-radius:14px; border:none; font-size:14.5px; font-weight:800; cursor:pointer; font-family:inherit;';

    function finish(v) {
        const w = document.getElementById('ask-sheet');
        if (w) w.remove();
        const r = resolver; resolver = null;
        if (r) r(v === undefined ? null : v);
    }
    window.__askCancel = function () { finish(null); };

    function open(inner) {
        if (resolver) finish(null);                       // 앞에 열린 건 닫힌 걸로
        const old = document.getElementById('ask-sheet'); if (old) old.remove();
        const w = document.createElement('div');
        w.id = 'ask-sheet';
        // ⚠️ background: var(--bg-card) 로 적으면 공통 카드 규칙(테두리 · 누르면 줄어듦)에 걸린다 — background-color
        w.setAttribute('style', 'position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:1000000; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; padding:20px; box-sizing:border-box;');
        w.innerHTML = '<div role="dialog" aria-modal="true" style="width:100%; max-width:340px; max-height:100%; overflow-y:auto; background-color:var(--bg-card); border-radius:22px; padding:24px 20px 16px; box-sizing:border-box; box-shadow:0 10px 30px rgba(0,0,0,0.15);">' + inner + '</div>';
        w.addEventListener('click', (e) => { if (e.target === w) finish(null); });
        document.body.appendChild(w);
        return { w: w, p: new Promise((res) => { resolver = res; }) };
    }
    const head = (o) =>
        '<div style="font-size:16.5px; font-weight:900; color:var(--text-m); line-height:1.45; word-break:keep-all;">' + lines(o.title) + '</div>' +
        (o.sub ? '<div style="font-size:12.5px; font-weight:600; color:var(--text-s); line-height:1.6; margin-top:6px; word-break:keep-all;">' + lines(o.sub) + '</div>' : '');

    window.askChoice = function (o) {
        o = o || {};
        const opts = Array.isArray(o.options) ? o.options : [];
        const r = open(head(o) +
            '<div style="display:flex; flex-direction:column; gap:8px; margin-top:18px;">' +
                opts.map((x, i) => '<button type="button" data-i="' + i + '" style="' + BTN +
                    (x.danger ? ' background:#FFF0F1; color:#D32F2F;' : (i === 0 ? ' background:#4A413C; color:#FFF;' : ' background:var(--bg-sub); color:var(--text-m);')) +
                    '">' + esc(x.label) + '</button>').join('') +
                '<button type="button" data-no="1" style="' + BTN + ' background:transparent; color:var(--text-s); padding:12px;">' + esc(o.no || '닫기') + '</button>' +
            '</div>');
        r.w.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => finish(opts[Number(b.getAttribute('data-i'))].value); });
        r.w.querySelector('[data-no]').onclick = () => finish(null);
        return r.p;
    };

    window.askText = function (o) {
        o = o || {};
        const chips = Array.isArray(o.chips) ? o.chips : [];
        let chip = (o.chip != null) ? String(o.chip) : null;
        const r = open(head(o) +
            '<input id="ask-text-input" type="text"' + (o.numeric ? ' inputmode="numeric"' : '') + ' maxlength="' + (Number(o.max) || 20) + '" autocomplete="off" placeholder="' + esc(o.placeholder || '') + '" value="' + esc(o.value || '') + '" ' +
                'style="width:100%; box-sizing:border-box; margin-top:14px; padding:14px 16px; border-radius:14px; border:1px solid var(--border); background:#FBF8F3; color:var(--text-m); font-size:16px; font-weight:800; font-family:inherit; outline:none;">' +
            (chips.length ? '<div data-chips="1" style="display:flex; gap:8px; margin-top:10px; border-radius:14px;">' + chips.map((c) =>
                '<button type="button" data-chip="' + esc(c.value) + '" style="flex:1; padding:12px 6px; border-radius:12px; font-size:13px; font-weight:800; cursor:pointer; font-family:inherit; white-space:nowrap;">' + esc(c.label) + '</button>').join('') + '</div>' : '') +
            '<div style="display:flex; gap:10px; margin-top:16px;">' +
                '<button type="button" data-no="1" style="' + BTN + ' flex:1; background:var(--bg-sub); color:var(--text-s);">' + esc(o.no || '닫기') + '</button>' +
                '<button type="button" data-yes="1" style="' + BTN + ' flex:1; background:#4A413C; color:#FFF;">' + esc(o.yes || '확인') + '</button>' +
            '</div>');
        const w = r.w, input = w.querySelector('#ask-text-input');
        const paint = () => w.querySelectorAll('[data-chip]').forEach((b) => {
            const on = b.getAttribute('data-chip') === chip;
            b.style.background = on ? '#F0EEFB' : 'var(--bg-sub)';
            b.style.color = on ? '#7F77DD' : 'var(--text-s)';
            b.style.border = on ? '1px solid #7F77DD' : '1px solid transparent';
        });
        w.querySelectorAll('[data-chip]').forEach((b) => { b.onclick = () => { chip = b.getAttribute('data-chip'); paint(); }; });
        paint();
        const ok = () => {
            const v = String(input.value || '').trim();
            if (!v) { input.style.borderColor = '#D32F2F'; try { input.focus(); } catch (e) {} return; }
            if (chips.length && chip == null) {                // 둘 중 하나는 골라야 한다
                const box = w.querySelector('[data-chips]');
                if (box && box.animate) box.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 });
                w.querySelectorAll('[data-chip]').forEach((b) => { b.style.border = '1px solid #D32F2F'; });
                return;
            }
            finish(chips.length ? { text: v, chip: chip } : v);
        };
        w.querySelector('[data-yes]').onclick = ok;
        w.querySelector('[data-no]').onclick = () => finish(null);
        input.addEventListener('input', () => { input.style.borderColor = ''; });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) ok(); });
        setTimeout(() => { try { input.focus(); } catch (e) {} }, 80);
        return r.p;
    };
})();

// (트래커 전체 삭제는 위쪽 resetTrackerRecords 한 곳에 있다)

// ⚙️ (설정 탭) 기록 데이터 초기화 버튼
window.clearAllData = function() {
    showConfirm("기록을 모두 지울까요?<br>지우면 되돌릴 수 없어요", function() {
        window.wipeAllRecordsSafely(); // 🚨 무식한 clear() 대신 정밀 타격 엔진 가동
        window.updateTrackerDashboard(); 
        showToast("기록을 모두 지웠어요");
        setTimeout(() => location.reload(), 1000);
    }, "🚨", "초기화", "#D32F2F");
};

// ❌ 알람 끄기 함수
window.dismissTrackerAlarm = function(type) {
    localStorage.setItem('tosil_dismiss_alarm_' + type, new Date().getTime());
    window.updateTrackerDashboard();
};

// ==========================================
// 💡 수면시간 자동 계산 엔진 (반드시 다른 함수들 바깥 빈 공간에 넣으세요!)
// ==========================================
window.calcSleepToNow = function() {
    // 이제 별도의 수면 시작시간칸 대신, 시트 맨 위의 기록 시간(v-tracker-time)을 사용합니다!
    const startInput = document.getElementById('v-tracker-time');
    const amountInput = document.getElementById('v-sleep-amount');
    if(!startInput || !amountInput) return;

    const [sHour, sMin] = startInput.value.split(':').map(Number);
    const now = new Date();
    let startObj = new Date();
    startObj.setHours(sHour, sMin, 0, 0);

    // 어젯밤에 잤을 경우 날짜 보정
    if (startObj > now) {
        startObj.setDate(startObj.getDate() - 1);
    }

    const diffMins = Math.floor((now - startObj) / 60000);
    
    if (diffMins < 0) {
        return window.showToast("시작 시간을 다시 확인해 주세요");
    }

    amountInput.value = diffMins;
    
    amountInput.style.transform = 'scale(1.2)';
    amountInput.style.color = '#7F77DD';
    setTimeout(() => { 
        amountInput.style.transform = 'scale(1)'; 
        amountInput.style.color = 'var(--text-m)';
    }, 300);

    window.showToast(`${diffMins}분 잔 걸로 적었어요`);
};

// ==========================================
// 🚀 [온보딩 & 정보수정 엔진] 다둥이 추가 시 로그인 팝업 스킵 패치 완료!
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    // 🚨 프록시를 뚫고 진짜 로그인 데이터를 강제로 긁어옵니다.
    const savedKakaoId = originalGetItem.call(localStorage, 'kakao_id') || originalGetItem.call(localStorage, 'firebase_uid');
    const savedName = localStorage.getItem('tosil_babyName');
    const savedDate = localStorage.getItem('tosil_startDate');
    
    // 1. 로그인도 했고, 아기 정보도 다 있으면 프리패스 (메인 화면)
    // 임신 중(stage.js)이면 생일이 아직 없다. 예정일만으로도 온보딩을 끝난 걸로 본다
    const pregStage = /^(pregnant|paused|prep)$/.test(localStorage.getItem('tosil_stage') || '');   // 준비 단계도 생일 없이 통과
    if (savedKakaoId && savedName && (savedDate || pregStage)) {
        const overlay = document.getElementById('onboarding-overlay');
        if(overlay) overlay.style.display = 'none';
        
        if(typeof window.renderBabyInfo === 'function') window.renderBabyInfo();
    } 
    // 2. 뭔가 하나라도 빠져있으면 온보딩 모달창 띄우기
    else {
        const overlay = document.getElementById('onboarding-overlay');
        if(overlay) overlay.style.display = 'flex';
        
        const step0 = document.getElementById('onboarding-step-0');
        const step1 = document.getElementById('onboarding-step-1');
        const step2 = document.getElementById('onboarding-step-2');
        const step3 = document.getElementById('onboarding-step-3');

        if(step0) step0.style.display = 'none';
        if(step1) step1.style.display = 'none';
        if(step2) step2.style.display = 'none';
        if(step3) step3.style.display = 'none';

        const profiles = window.getBabyProfiles();

        // 2-1. [새로운 Step 0] 완전 처음인 유저 (로그인 X, 아기도 없음) -> 강제 로그인!
        if (!savedKakaoId && profiles.length <= 1 && !savedName) {
            window.showForcedLoginStep();
        } 
        // 2-2. 로그인은 했는데 첫째 이름조차 없으면? -> 1단계 (이름 입력)
        //      초대 링크로 들어온 폰이면 이름을 묻지 않는다 — 가족방에 들어가면 받아 온다
        else if (!savedName) {
            if (localStorage.getItem('pending_invite_code') && typeof window.showJoinScreen === 'function') window.showJoinScreen('loading');
            else if(step1) step1.style.display = 'flex';
        }
        // 2-3. 🚨 다둥이 추가 중인 상황! (이름은 방금 지어줘서 있는데 생일이 없음) -> 로그인 무시하고 무조건 2단계(생일 입력) 직행!
        else {
            const greetingName = document.getElementById('ob-greeting-name');
            /* 받침 있는 이름은 '서준이의' (data.js nameCall · 성까지 쓴 이름은 '김서준의') — '서준의 생일은' 이었다 */
            const escN = (window.nameCall ? window.nameCall(savedName, '') : String(savedName)).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
            if(greetingName) greetingName.innerHTML = `<span style="color:#7F77DD;">${escN}</span>의 생일은<br>언제인가요?`;
            /* 둘째를 넣는 중이면 '이전'(비어 있는 이름 칸으로 간다) 대신 '그만두기'.
               ⚠️ 돌아갈 길이 없었다. 앱을 껐다 켜도 이 화면이 다시 떠서, 생일을 넣기 전엔 첫째 기록을 못 봤다 */
            const back = step2 && step2.querySelector('.ob-back');
            if (back && window.currentBabySuffix) {
                back.textContent = '그만두기';
                back.setAttribute('onclick', 'window.cancelAddBaby()');
            }
            if(step2) step2.style.display = 'flex';
        }
    }
});

/* 둘째 넣기 그만두기 — 방금 만든 아기 칸을 지우고 첫째로 돌아간다 (생일을 넣기 전이라 기록이 없다) */
window.cancelAddBaby = function () {
    const sfx = window.currentBabySuffix || '';
    if (!sfx) return;
    try {
        // 담긴 게 하나라도 있으면 (생일만 빠진 아기) 지우지 않고 첫째로만 돌아간다
        const filled = ['tosil_tracker_records', 'tosil_day_photos', 'tosil_day_voices', 'tosil_day_notes', 'tosil_sealed',
            'tosil_growth_records', 'tosil_letters', 'tosil_first_words', 'tosil_milestone_dates', 'tosil_baby_photo'].some(function (k) {
            const raw = Storage.prototype.getItem.call(localStorage, k + sfx);
            if (!raw) return false;
            try { const v = JSON.parse(raw); return Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object' ? Object.keys(v).length > 0 : !!v); }
            catch (e) { return true; }
        });
        if (!filled) {
            const list = window.getBabyProfiles().filter(p => (p.id || '') !== sfx);
            Storage.prototype.setItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(list));
            BABY_SPECIFIC_KEYS.forEach(function (k) { Storage.prototype.removeItem.call(localStorage, k + sfx); });
            Storage.prototype.removeItem.call(localStorage, 'tosil_babyName' + sfx);
        }
        Storage.prototype.setItem.call(localStorage, 'tosil_active_baby_suffix', '');
    } catch (e) {}
    window.currentBabySuffix = '';
    location.reload();
};

// 로그인 전용 시작 화면(Step 0)을 화면에 예쁘게 그리는 함수
window.showForcedLoginStep = function() {
    // 기존 단계들 다 숨기기
    document.getElementById('onboarding-step-1').style.display = 'none';
    document.getElementById('onboarding-step-2').style.display = 'none';
    document.getElementById('onboarding-step-3').style.display = 'none';

    let step0 = document.getElementById('onboarding-step-0');
    if (!step0) {
        step0 = document.createElement('div');
        step0.id = 'onboarding-step-0';
        step0.style.cssText = 'display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%; animation: fadeIn 0.5s ease; text-align: center;';
        
        step0.innerHTML = `
            <div style="font-size: 60px; margin-bottom: 20px; animation: bounce 2s infinite;">🐥</div>
            <h2 style="font-size: 24px; font-weight: 900; color: #4A413C; margin: 0 0 12px 0; letter-spacing: -0.5px; line-height: 1.4;">
                우리 아기 배냇함<br>환영합니다
            </h2>
            <p style="font-size: 14.5px; font-weight: 600; color: #A3958A; line-height: 1.5; margin: 0 0 40px 0; word-break: keep-all;">
                소중한 육아 기록을 평생 안전하게 보관하고<br>
                가족들과 실시간으로 공유하세요 🤍
            </p>
            
            <button onclick="window.loginWithKakao()" style="width: 100%; max-width: 300px; padding: 16px; background: #FEE500; color: #4A413C; border: none; border-radius: 16px; font-size: 16px; font-weight: 900; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; box-shadow: 0 4px 12px rgba(254, 229, 0, 0.3); transition: transform 0.2s;" onmousedown="this.style.transform='scale(0.95)'" onmouseup="this.style.transform='scale(1)'">
                💬 카카오로 3초 만에 시작하기
            </button>
            
            <div style="font-size: 11px; font-weight: 600; color: #C4B5A9; margin-top: 20px;">
                시작 시 이용약관 및 개인정보처리방침에 동의하게 됩니다.
            </div>
        `;
        // 온보딩 컨테이너 안쪽에 붙여넣기
        const overlay = document.getElementById('onboarding-overlay');
        const innerCard = overlay.querySelector('div[style*="background: white"]');
        if(innerCard) innerCard.appendChild(step0);
    }
    step0.style.display = 'flex';
    window.paintInviteNote();
};

/* '꿈이네' · '하윤이네' — 받침이 있으면 '이네' */
window.babyHome = function (nm) {
    const s = String(nm || '').trim();
    if (!s) return '';
    const c = s.charCodeAt(s.length - 1);
    return s + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? '이네' : '네');
};
/* 초대 링크로 들어온 폰 — 로그인 전에는 가족방을 못 읽는다. 초대장에 실린 아기 이름(n) · 질문(qa) · 보낸 사람(w)으로 말한다.
   ⚠️ 빌드 323 — 시작 화면이 처음 온 사람과 똑같았다 ('우리 가족 육아 동지, 배냇함'). 초대 얘기는 맨 아래 작은 칸 하나라
      카톡에서 '엄마가 먼저 답했어요' 를 보고 누른 짝꿍에게 그 이야기가 이어지지 않았다 → 제목 · 부제부터 초대 이야기로 */
window.paintInviteNote = function () {
    const note = document.getElementById('ob-invite-note');
    if (!note) return;
    const T = document.getElementById('ob-hero-t'), S = document.getElementById('ob-hero-s');
    if (T && !T.hasAttribute('data-plain')) T.setAttribute('data-plain', T.innerHTML);
    if (S && !S.hasAttribute('data-plain')) S.setAttribute('data-plain', S.innerHTML);
    const code = localStorage.getItem('pending_invite_code');
    if (!code) {
        note.style.display = 'none';
        if (T) T.innerHTML = T.getAttribute('data-plain');
        if (S) S.innerHTML = S.getAttribute('data-plain');
        return;
    }
    const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const home = window.babyHome(localStorage.getItem('pending_invite_name'));
    const from = localStorage.getItem('pending_invite_from'), who = from === 'dad' ? '아빠' : from === 'mom' ? '엄마' : '';
    const helper = localStorage.getItem('pending_invite_helper') === '1', qa = !!localStorage.getItem('pending_invite_qa');
    if (T) T.innerHTML = (home ? esc(home) + ' 가족방에' : '가족방에') + '<br>초대받았어요';
    if (S) S.innerHTML = helper ? '맘마 먹고 자는 게 바로바로 보여요.<br>돌봐 주실 땐 버튼 하나로 남겨요.'
        : qa ? (who ? who + '가 ' : '') + '먼저 답한 질문이 기다려요.<br>내 답을 쓰면 서로의 답이 열려요.'
        : who ? who + '가 남기는 맘마 · 잠 기록이<br>내 폰에도 바로 떠요.'
        : '맘마 · 잠 기록이 두 폰에 같이 떠요.<br>문답은 둘 다 답해야 열려요.';
    note.innerHTML = '<svg class="bn-ico bn-in" width="17" height="17" aria-hidden="true"><use href="#bn-mail"/></svg>' +   // ⚠️ 예전엔 💌 이모지
        '카카오로 시작하면 바로 들어가요' + (helper ? '' : '<span>아기 이름 · 생일은 따로 안 적어도 돼요</span>');
    note.style.display = 'block';
};

/* 개인정보처리방침 — 앱 밖으로 나가지 않게 이 화면 위에 띄운다 */
window.openPrivacy = function () {
    if (document.getElementById('privacy-sheet')) return;
    const w = document.createElement('div');
    w.id = 'privacy-sheet';
    w.style.cssText = 'position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:10000003; background:var(--bg-main, #FAF7F2); display:flex; flex-direction:column;';
    w.innerHTML = '<div style="display:flex; align-items:center; justify-content:space-between; padding:calc(14px + env(safe-area-inset-top, 0px)) 18px 12px; border-bottom:1px solid var(--border, #EDE6DE);">' +
        '<div style="font-size:16px; font-weight:800; color:var(--text-m, #4A413C);">개인정보처리방침</div>' +
        '<div onclick="document.getElementById(\'privacy-sheet\').remove()" style="padding:8px 4px 8px 16px; font-size:14.5px; font-weight:800; color:#7F77DD; cursor:pointer;">닫기</div></div>' +
        '<iframe src="privacy.html" title="개인정보처리방침" style="flex:1; width:100%; border:0; background:#FAF7F2;"></iframe>';
    document.body.appendChild(w);
};

/* ---------- 초대 링크로 들어온 폰: 가족방에 들어가는 동안 · 들어왔을 때 · 못 들어갔을 때 ----------
   ⚠️ 온보딩 화면을 바로 닫고 들어가서, 그 사이 '아기를 등록해주세요' 빈 홈이 비쳤다.
   ⚠️ 초대 시간(30분)이 지나면 안내 한 줄만 뜨고 그대로 갇혔다 (다시 열어도 같은 초대로 또 실패했다).
   kind: 'loading' | 'done' | 'fail' */
window.showJoinScreen = function (kind, opts) {
    opts = opts || {};
    const ov = document.getElementById('onboarding-overlay');
    if (!ov) return;
    ov.style.display = 'flex';
    ['onboarding-step-0', 'onboarding-step-1', 'onboarding-step-2', 'onboarding-step-3'].forEach((id) => {
        const e = document.getElementById(id); if (e) e.style.display = 'none';
    });
    const ld = document.getElementById('onboarding-step-loading');
    let jf = document.getElementById('onboarding-step-join');
    const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    if (kind === 'fail') {
        if (ld) ld.style.display = 'none';
        if (!jf) {
            jf = document.createElement('div');
            jf.id = 'onboarding-step-join';
            jf.className = 'ob-step';
            (ld && ld.parentNode ? ld.parentNode : ov).appendChild(jf);
        }
        jf.style.display = 'flex';
        jf.innerHTML =
            '<div class="ob-body" style="display:flex; flex-direction:column; justify-content:center; text-align:center;">' +
                '<img src="./box.webp" alt="" width="120" height="94" style="display:block; width:120px; height:auto; margin:0 auto 24px; opacity:0.9;">' +
                '<div class="serif-display" style="font-size:23px; font-weight:700; color:var(--text-title, #3B322C); line-height:1.45; letter-spacing:-0.5px; word-break:keep-all;">' + esc(opts.title || '') + '</div>' +
                '<div style="font-size:14px; font-weight:600; color:var(--text-sub, #8A7F76); line-height:1.8; margin-top:14px; word-break:keep-all;">' + (opts.body || '') + '</div>' +
            '</div>' +
            '<div class="ob-foot">' +
                '<button class="ob-next" onclick="window.retryJoin()">다시 해 보기</button>' +
                '<div onclick="window.startOwnFamily()" style="text-align:center; padding:16px 0 4px; font-size:13.5px; font-weight:700; color:var(--text-sub, #8A7F76); cursor:pointer;">초대 없이 우리 아기 새로 등록할게요</div>' +
            '</div>';
        return;
    }
    if (jf) jf.style.display = 'none';
    if (ld) {
        ld.style.display = 'flex';
        const t = document.getElementById('loading-text');
        if (t) t.innerHTML = kind === 'done'
            ? '<span style="color:#7F77DD">' + esc(window.babyHome(opts.name || '우리 아기')) + '</span> 가족방에<br>들어왔어요'
            : '가족방에<br>들어가는 중이에요';
    }
};
window.hideJoinScreen = function () {
    const ov = document.getElementById('onboarding-overlay');
    const ld = document.getElementById('onboarding-step-loading');
    const jf = document.getElementById('onboarding-step-join');
    if (ld) ld.style.display = 'none';
    if (jf) jf.style.display = 'none';
    // 로그인 · 아기 정보가 다 있는 폰(설정에서 코드를 넣은 경우)만 화면을 닫는다. 아니면 온보딩이 이어진다
    if (ov && localStorage.getItem('tosil_babyName')) ov.style.display = 'none';
    else if (typeof window.showForcedLoginStep === 'function' && !localStorage.getItem('firebase_uid')) window.showForcedLoginStep();
    else { const s1 = document.getElementById('onboarding-step-1'); if (s1) s1.style.display = 'flex'; }
};
window.retryJoin = function () {
    const code = localStorage.getItem('pending_invite_code');
    if (code && typeof window.connectSyncCode === 'function') window.connectSyncCode(code);
    else window.startOwnFamily();
};
// 초대 대신 새로 시작 — 다시 열면 새 가족방을 만들고 아기 이름부터 묻는다
window.startOwnFamily = function () {
    localStorage.removeItem('pending_invite_code');
    localStorage.removeItem('pending_invite_name');
    localStorage.removeItem('pending_invite_helper');
    localStorage.removeItem('pending_invite_qa');
    localStorage.removeItem('pending_invite_from');
    location.reload();
};

// 🔄 다음/이전 단계 연결 (기존과 동일)
window.nextOnboardingStep = function(step) {
    const escName = (v) => String(v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    if (step === 2) {
        const name = document.getElementById('ob-name').value.trim();
        if (!name) return alert('아기 이름(태명)을 적어 주세요');
        
        document.getElementById('ob-greeting-name').innerHTML = `<span style="color:#7F77DD;">${escName(name)}</span>의 생일은<br>언제인가요?`;
        document.getElementById('onboarding-step-1').style.display = 'none';
        document.getElementById('onboarding-step-2').style.display = 'flex';
        document.getElementById('onboarding-step-3').style.display = 'none';
    } else if (step === 3) {
        const date = document.getElementById('ob-date').value;
        if (!date) return alert('생일(또는 예정일)을 골라 주세요');
        
        // '지금 서준이는 · 꿈이는' — 받침이 있으면 '이' 를 붙인다 (뒤의 '는' 은 화면에 있다)
        const name = document.getElementById('ob-name').value.trim() || localStorage.getItem('tosil_babyName') || '아기';
        const lc = name.charCodeAt(name.length - 1);
        const jong = lc >= 0xAC00 && lc <= 0xD7A3 && (lc - 0xAC00) % 28 !== 0;
        const nick = escName(name + (jong ? '이' : ''));

        /* ⚠️ '아직 태어나기 전이면 예정일을 골라 주세요' 라고 해 놓고, 예정일을 넣으면
              '지금 꿈이는 무엇을 먹나요?' 를 물었다. 배 속 아기에게는 묻지 않고 만날 날을 세어 준다. */
        const t0 = new Date(); t0.setHours(0, 0, 0, 0);
        const left = Math.round((window.parseLocalDate(date).setHours(0, 0, 0, 0) - t0.getTime()) / 86400000);
        const waiting = left > 0;
        const title = document.getElementById('ob-step3-title'), sub = document.getElementById('ob-step3-sub');
        const picks = document.getElementById('ob-feed-picks'), wait = document.getElementById('ob-wait-pick');
        if (title) title.innerHTML = waiting
            ? `<span style="color:#7F77DD;">${nick}</span>를 만날 날이<br>${left}일 남았어요`
            : `지금 <span id="ob-stage-name" style="color:#7F77DD;">${nick}</span>는<br>무엇을 먹나요?`;
        if (sub) sub.innerHTML = waiting
            ? '태어나면 맘마 · 기저귀 기록을 바로 쓸 수 있어요.<br>그 전엔 사진과 편지를 배냇함에 담아 두세요.'
            : '시기에 맞는 정보와 식단을 골라 드릴게요.';
        if (picks) picks.style.display = waiting ? 'none' : 'flex';
        if (wait) wait.style.display = waiting ? 'block' : 'none';
        
        document.getElementById('onboarding-step-2').style.display = 'none';
        document.getElementById('onboarding-step-3').style.display = 'flex';
    } else if (step === 1) {
        document.getElementById('onboarding-step-2').style.display = 'none';
        document.getElementById('onboarding-step-1').style.display = 'flex';
        document.getElementById('onboarding-step-3').style.display = 'none';
    }
};

// 🎉 온보딩 완료 및 로딩 마술 발동! (서버 동기화 패치 완료)
window.finishOnboarding = function(feedingStage) {
    /* ⚠️ 개인정보 보호법 제22조의2 — 만 14세 미만 아동의 개인정보는 법정대리인 동의가 필요하다.
          아기 이름·생일·사진·건강 기록이 전부 여기 해당한다. 체크를 안 하면 넘어가지 않는다. */
    const guardian = document.getElementById('ob-guardian');
    if (guardian && !guardian.checked) {
        if (typeof window.showToast === 'function') window.showToast('보호자(법정대리인) 확인에 체크해 주세요');
        // 어디에 체크하는지 칸을 짚어 준다
        const card = document.getElementById('ob-guardian-card');
        if (card) {
            card.classList.remove('need'); void card.offsetWidth; card.classList.add('need');
            try { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
        }
        try { guardian.focus(); } catch (e) {}
        return;
    }
    { const card = document.getElementById('ob-guardian-card'); if (card) card.classList.remove('need'); }
    { const t = document.getElementById('super-toast-msg'); if (t) t.remove(); }   // 안내가 다음 화면까지 남지 않게
    try { localStorage.setItem('tosil_guardian_consent', new Date().toISOString()); } catch (e) {}

    // 🚨 다둥이 추가 때는 2단계(생일)부터 시작하므로 ob-name 칸이 비어 있다.
    //    그대로 저장하면 이름이 빈 값이 되고, 새로고침 뒤 온보딩이 또 돈다.
    //    입력칸이 비었으면 이미 저장된 이름을 쓴다.
    const typed = document.getElementById('ob-name').value.trim();
    const name = typed || localStorage.getItem('tosil_babyName') || '우리 아기';
    const date = document.getElementById('ob-date').value;    
    // 1. 기존 화면(3단계)을 숨기고 비밀의 로딩 화면을 켭니다!
    document.getElementById('onboarding-step-3').style.display = 'none';
    document.getElementById('onboarding-step-loading').style.display = 'flex';
    
    const loadingText = document.getElementById('loading-text');

    /* ⚠️ 3.5초 동안 '생일 데이터 동기화 중 → 성장 구간 분석 중 → 세팅 완료 🎉' 가 지나갔다.
          분석하는 것도 없는데 분석한다고 했다. 하는 일(저장 · 가족방에 올리기)만 말하고 바로 넘어간다. */
    // 받침 있는 이름은 '서준이의 배냇함' (data.js nameCall) — '서준의 배냇함' 이었다
    const escN = (window.nameCall ? window.nameCall(name, '') : String(name)).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    loadingText.innerHTML = `<span style="color:#7F77DD">${escN}</span>의 배냇함을<br>만들고 있어요`;

    setTimeout(async () => {
               localStorage.setItem('tosil_babyName', name);
        localStorage.setItem('tosil_startDate', date);
        localStorage.setItem('tosil_feedingStage', feedingStage);
        localStorage.setItem('tosil_baby', JSON.stringify({name: name, birth: date, stage: feedingStage}));

        // 프로필 목록의 이름도 같이 맞춘다. 안 하면 목록에만 옛 이름이 남는다.
        try {
            const sfx = window.currentBabySuffix || '';
            const list = JSON.parse(Storage.prototype.getItem.call(localStorage, 'tosil_baby_profiles')) || [];
            const me = list.find(p => (p.id || '') === sfx);
            if (me && me.name !== name) {
                me.name = name;
                Storage.prototype.setItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(list));
            }
        } catch (e) {}

        /* 아기 설정 칸(settings_/info) — 짝꿍 폰은 이걸 듣고 이름 · 생일을 맞춘다.
           첫째면 가족방 문서(families)에도 같이 올린다 (새 폰에서 가족방을 되찾을 때 여기서 받는다).
           ⚠️ 예전엔 가족방 문서를 따로 await 했다. 파이어베이스는 연결이 없으면 그 약속을 끝내 안 지켜서
              '꿈이의 배냇함을 만들고 있어요' 에서 멈췄고, 둘째를 넣을 때는 가족방 문서를 둘째 이름 · 생일로 덮어썼다.
              이 함수는 1.5초까지만 기다리고 (못 보낸 건 폰에 줄 세워 뒀다가 보낸다), 첫째만 가족방 문서에 쓴다. */
        try { if (typeof window.syncBabySettingsToFirebase === 'function') await window.syncBabySettingsToFirebase(window.currentBabySuffix || ''); } catch (e) {}

        /* ⚠️ 새로고침 전에 이 화면을 먼저 닫아서, 새 화면이 뜰 때까지 머리글만 있는 빈 화면이 1 ~ 2초 보였다.
              새로고침이 이 화면을 걷어 가게 그대로 둔다 */
        location.reload();
    }, 900);
};

// ✏️ 메인화면에서 연필 눌러서 수정할 때 (기존 기능 그대로 유지)
window.promptBabyInfo = function() {
    document.getElementById('ob-name').value = localStorage.getItem('tosil_babyName') || '';
    document.getElementById('ob-date').value = localStorage.getItem('tosil_startDate') || '';
    
    // 강제 로그인 창(Step 0)이 있으면 숨김
    const step0 = document.getElementById('onboarding-step-0');
    if(step0) step0.style.display = 'none';
    
    document.getElementById('onboarding-step-1').style.display = 'flex';
    document.getElementById('onboarding-step-2').style.display = 'none';
    document.getElementById('onboarding-step-3').style.display = 'none';
    const loadingObj = document.getElementById('onboarding-step-loading');
    if(loadingObj) loadingObj.style.display = 'none';
    
    document.getElementById('onboarding-overlay').style.display = 'flex';
};

// ==========================================
// 🎣 [바이럴 엔진] 남편 강제 소환 (평생 1번만 등장 + 카카오 찐연동)
// ==========================================

// 1. 카카오톡 통신망 연결 (오프라인/에러 시 앱 죽음 방지 캡슐화)
try {
    if (typeof Kakao !== 'undefined' && !Kakao.isInitialized()) {
        Kakao.init('68bca10ddfe2ec67112b07eb9a08da2b'); 
    }
} catch (error) {
    console.warn("카카오 SDK 초기화 지연 (앱은 정상 작동합니다)", error);
}

// 🌟 삭제되었던 바텀시트 띄우기 함수 복구!
window.showInviteNudge = function() {
    // 💡 테스트용: 이 창을 계속 띄워보고 싶다면 아래 줄의 // 를 지우세요!
    // localStorage.removeItem('tosil_has_seen_invite');

    if (!localStorage.getItem('tosil_has_seen_invite')) {
        const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
        const nameEl = document.getElementById('invite-baby-name');
        if(nameEl) nameEl.innerText = babyName;

        // 앱 켜지고 1.5초 뒤에 기습적으로 스르륵 등장!
        setTimeout(() => {
            const sheet = document.getElementById('invite-bottom-sheet');
            if(sheet) sheet.style.display = 'flex';
        }, 1500);
    }
};

// 🌟 삭제되었던 '나중에 할게요' 닫기 기능 복구!
window.closeInviteSheet = function() {
    localStorage.setItem('tosil_has_seen_invite', 'true');
    const sheet = document.getElementById('invite-bottom-sheet');
    if(sheet) sheet.style.display = 'none';
};

// 🔐 초대창 열기 — 마스터용(배우자)과 뷰어용(시터) 역할을 매개변수로 받습니다.
window.openFamilyInvite = async function (role = 'master', label = '') {
    const code = localStorage.getItem('family_sync_code');
    if (!code || typeof window.setDoc !== 'function' || typeof window.doc !== 'function') return;

    /* 할머니 · 시터 초대는 도우미 자리(helperUntil)에 10분 연다 — 짝꿍 초대 자리를 덮어쓰지 않는다 (규칙 v4.4).
       남에게 넘길 시간을 안 주려고 짧게 · 한 명 들어오면 닫힌다.
       ⚠️ 한 자리를 같이 쓸 때는, 짝꿍 링크가 열려 있는 동안 할머니를 초대하면 짝꿍 링크가 죽었고
          안 쓴 할머니 · 시터 링크로 들어오면 엄마 · 아빠 자리로 들어갔다 (링크 주소도 같았다) */
    if (role === 'viewer') {
        try {
            await window.setDoc(window.doc(window.db, 'families', code), {
                helperUntil: Date.now() + 10 * 60 * 1000,
                helperLabel: label || ''   // 할머니 · 할아버지 · 시터 선생님 · 가족 (rolelock.js 가 들어온 사람에게 붙인다)
            }, { merge: true });
        } catch (e) { console.warn('초대창 열기 실패', e); }
        return;
    }

    /* 짝꿍 초대 — ⚠️ 30분이었다. 낮에 보낸 초대를 짝꿍이 퇴근하고 열면 '초대 시간이 지났어요' 가 떴다.
       짝꿍은 하루 열어 두고, 짝꿍이 들어오는 순간 닫는다 (connectSyncCode). 링크가 새도 짝꿍이 들어온 뒤엔 못 들어온다.
       하루짜리는 짝꿍이 아직 없을 때만 — 엄마 · 아빠가 이미 다 있는 집(코드 다시 보기 · 복사)은 예전처럼 30분. 모르면 30분 */
    let minutes = 30;
    if (typeof window.familyHasPartner === 'function') {
        try { if ((await window.familyHasPartner()) === false) minutes = 24 * 60; } catch (e) {}
    }
    const open = (m) => window.setDoc(window.doc(window.db, 'families', code), {
        inviteOpen: true,
        inviteRole: role, // 🚨 서버에 "이번 초대장은 마스터용이다" 라고 명시
        inviteLabel: '',
        inviteUntil: Date.now() + m * 60 * 1000
    }, { merge: true });

    // 홈 '짝꿍과 같이' 카드(partnercard.js)가 '언제까지 열려 있어요' 를 말한다
    const told = (m) => { if (typeof window.partnerInviteUntil === 'function') window.partnerInviteUntil(Date.now() + m * 60 * 1000); };
    try {
        await open(minutes);
        told(minutes);
    } catch (e) {
        // 서버 규칙이 긴 창을 막으면 예전처럼 30분으로라도 연다 (초대가 아예 안 열리는 것보다 낫다)
        if (minutes > 30) { try { await open(30); told(30); return; } catch (e2) { e = e2; } }
        console.warn('초대창 열기 실패', e);
    }
};

window.closeFamilyInvite = async function () {
    const code = localStorage.getItem('family_sync_code');
    if (!code || typeof window.setDoc !== 'function' || typeof window.doc !== 'function') return;
    try {
        await window.setDoc(window.doc(window.db, 'families', code), {
            inviteOpen: false,
            inviteUntil: 0
        }, { merge: true });
    } catch (e) {}
};

// 💬 카카오톡 초대장 보내기 (역할 선택)
window.sendKakaoInvite = function(role = 'master', label, qaDay) {
    /* 도우미 초대는 먼저 '누구인지' 를 묻는다. 할머니와 시터 선생님은 권한은 같아도 부르는 이름과 말투가 다르다 */
    if (role === 'viewer' && !label) {
        const pick = (l, icon, sub) => `<div onclick="document.getElementById('who-sheet').remove(); window.sendKakaoInvite('viewer', '${l}')" style="display:flex; align-items:center; gap:12px; padding:15px; border-radius:14px; border:1px solid var(--border); background:var(--bg-card); margin-top:8px; cursor:pointer;">
                <span style="font-size:24px;">${icon}</span><div style="flex:1; text-align:left;"><div style="font-size:15.5px; font-weight:800; color:var(--text-m);">${l}</div><div style="font-size:12px; font-weight:600; color:var(--text-sub); margin-top:2px;">${sub}</div></div></div>`;
        const w = document.createElement('div');
        w.id = 'who-sheet';
        w.style.cssText = 'position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100005; background:rgba(43,36,30,0.5); display:flex; align-items:flex-end; justify-content:center;';
        w.onclick = (e) => { if (e.target === w) w.remove(); };
        w.innerHTML = `<div style="width:100%; max-width:480px; background:var(--bg-card); border-radius:24px 24px 0 0; padding:24px 20px calc(24px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box;">
            <div style="font-size:18px; font-weight:900; color:var(--text-m);">누구를 초대할까요?</div>
            <div style="font-size:13px; font-weight:600; color:var(--text-sub); margin:6px 0 8px; line-height:1.6;">고르신 대로 초대장 말과 그분 화면의 이름이 달라져요.</div>
            ${pick('할머니', '👵', '손주 기록을 같이 보고, 돌봐 주실 때 남겨요')}${pick('할아버지', '👴', '손주 기록을 같이 보고, 돌봐 주실 때 남겨요')}
            ${pick('시터 선생님', '🧑‍🍼', '돌봄 기록과 근무 시간을 남겨요')}${pick('가족', '🏠', '이모 · 삼촌 같은 다른 가족')}
        </div>`;
        document.body.appendChild(w);
        return;
    }
    localStorage.setItem('tosil_has_seen_invite', 'true');
    
    // 🔐 초대장을 보내는 순간 10분짜리 합류 창을 '해당 역할'로 엽니다.
    if (typeof window.openFamilyInvite === 'function') window.openFamilyInvite(role, label);
    const sheet = document.getElementById('invite-bottom-sheet');
    if(sheet) sheet.style.display = 'none';
    
    const syncCode = localStorage.getItem('family_sync_code');
    if (!syncCode) return alert("가족 코드가 아직 없어요. 로그인한 뒤 다시 해 주세요.");
    // 짝꿍 초대장을 보낸 때와 그때 가족방에 있던 사람 — 홈 카드가 '보냈어요 · 들어왔어요' 를 가려낸다
    if (role === 'master' && typeof window.partnerInviteSent === 'function') window.partnerInviteSent();

    /* ⚠️ 짝꿍 초대장은 '기록, 같이 봐요' 뿐이었다. 다른 기록 앱을 쓰는 사람에겐 눌러 볼 까닭이 없다.
          내가 먼저 답한 문답이 있으면 그 질문을 싣는다 — 짝꿍이 답해야 내 답도 열린다 (partnercard.js)
          빌드 317: 문답 창에서 부르면 그 쪽(qaDay)을 싣고, 링크에 쪽 번호(qa)를 붙인다 — 받은 폰은 들어오자마자 그 질문이 열린다 */
    const copy = (role === 'master' && typeof window.partnerInviteCopy === 'function') ? window.partnerInviteCopy(qaDay) : null;
    // 아기 이름을 같이 싣는다 — 받은 사람의 시작 화면이 로그인 전에도 '꿈이 기록에 초대받았어요' 라고 말한다
    const inviteName = String(localStorage.getItem('tosil_babyName') || '').trim().slice(0, 20);
    const inviteUrl = `https://happy-baby0303.github.io/?code=${syncCode}` + (inviteName ? `&n=${encodeURIComponent(inviteName)}` : '')
        + (role === 'viewer' ? '&h=1' : '')   // 할머니 · 시터 링크 — 도우미 자리로 들어간다 (짝꿍 자리와 따로)
        + (copy && copy.day ? `&qa=${copy.day}` : '')
        // 빌드 323 — 보낸 사람 (엄마 m · 아빠 d). 받은 폰의 시작 화면 말 · '누구 폰인가요' 가 쓴다
        + (role === 'master' && /^(mom|dad)$/.test(localStorage.getItem('user_role') || '') ? `&w=${localStorage.getItem('user_role') === 'dad' ? 'd' : 'm'}` : '');
    const callBaby = (typeof window.babyCall === 'function') ? window.babyCall('') : (localStorage.getItem('tosil_babyName') || '우리 아기');
    const familyKind = label === '할머니' || label === '할아버지' || label === '가족';
    const titleText = role === 'master' ? (copy ? copy.title : `${callBaby} 기록, 같이 봐요`)
        : (familyKind ? `${label === '가족' ? '' : label + ', '}${callBaby} 기록 같이 봐요` : `${callBaby} 돌봄을 부탁드려요`);
    const descText = role === 'master'
        ? (copy ? copy.desc : `수유 · 잠 · 기저귀를 한 사람이 남기면 다른 사람 폰에도 바로 떠요. 눌러서 들어와 주세요.`)
        : (familyKind ? `맘마 먹고 자는 게 바로바로 보여요. 돌봐 주실 땐 버튼 하나로 남길 수 있어요. (10분 안에 눌러 주세요)`
                      : `맘마 · 기저귀 · 잠을 버튼 하나로 남길 수 있어요. 눌러서 들어와 주세요. (10분 안에)`);
    
    if (typeof Kakao !== 'undefined' && Kakao.isInitialized()) {
        Kakao.Share.sendDefault({
            objectType: 'feed',
            content: {
                title: titleText,
                description: descText,
                imageUrl: 'https://happy-baby0303.github.io/icon-512.png',   // 남의 아이콘(flaticon) 대신 배냇함 아이콘
                link: { mobileWebUrl: inviteUrl, webUrl: inviteUrl },
            },
            buttons: [{ title: '들어가기', link: { mobileWebUrl: inviteUrl, webUrl: inviteUrl } }],
        });
    } else {
        // 할머니 · 시터 초대장엔 코드를 따로 적지 않는다 — 코드를 손으로 넣으면 짝꿍 자리로 간다 (링크만 쓴다)
        const text = role === 'viewer' ? descText : `${descText} (초대코드: ${syncCode})`;
        if (navigator.share) {
            navigator.share({ title: titleText, text: text, url: inviteUrl }).catch(console.error);
        } else {
            prompt("아래 초대장을 복사해서 카톡으로 보내주세요", text + " " + inviteUrl);
        }
    }
};

/* 가족방에 엄마 · 아빠가 이미 둘 다 있나 (families/{코드}.members 에서 도우미는 빼고 센다)
   ⚠️ 초대 링크로 들어온 사람, 새 앱 · 새 폰에서 다시 로그인한 사람에게도 '짝꿍 초대하기' 창이 떴다.
      '봤다' 도장(tosil_has_seen_invite)은 폰 안에만 있어서, 새 앱에는 없다. */
window.familyHasPartner = async function () {
    const code = localStorage.getItem('family_sync_code');
    if (!code || !window.db || typeof window.getDoc !== 'function' || typeof window.doc !== 'function') return null;
    try {
        const snap = await window.getDoc(window.doc(window.db, 'families', code));
        const m = snap.exists() ? (snap.data() || {}).members : null;
        if (!m) return false;
        const ids = Array.isArray(m) ? m : Object.keys(m).filter((u) => m[u] !== 'viewer');
        return ids.length >= 2;
    } catch (e) { return null; }   // 모르면 띄우지 않는다 (다음에 다시 본다)
};

// 🌟 스마트 초대 방아쇠 (트래커 3번 이상 썼을 때만 조용히 등장)
window.checkAndShowInviteNudge = async function() {
    // 빌드 311: 짝꿍이 없는 집은 홈 '짝꿍과 같이' 카드(partnercard.js)가 첫 할 일로 맡는다. 기록 세 번 뒤 화면을 덮는 창은 그만 띄운다
    if (window.__partnerCardOn) return;
    if (localStorage.getItem('tosil_has_seen_invite')) return;
    if (localStorage.getItem('tosil_role_locked') === 'viewer' || localStorage.getItem('user_role') === 'senior') return;   // 도우미는 짝꿍을 초대하지 않는다
    
    const records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    if (records.length >= 3) {
        const has = await window.familyHasPartner();
        if (has === true) { localStorage.setItem('tosil_has_seen_invite', 'true'); return; }
        if (has !== false) return;
        const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
        const nameEl = document.getElementById('invite-baby-name');
        if(nameEl) nameEl.innerText = babyName;

        const sheet = document.getElementById('invite-bottom-sheet');
        if(sheet) sheet.style.display = 'flex';
        localStorage.setItem('tosil_has_seen_invite', 'true'); // 다시 안 뜨게 도장 쾅
    }
};

// ==========================================
// 👶 [홈 화면 통합 엔진] 아기 정보 & 맞춤형 큐레이션 & 시간대 인사말
// ==========================================
window.renderBabyInfo = function() {
    // 다둥이 — 상단 프로필 스위치 렌더링 (카드 외부 상단 밀착 패치)
    const profiles = window.getBabyProfiles();
    const heroSection = document.querySelector('.home-hero'); 
    
    let switchHtml = '';
    if (profiles.length > 1) {
        let btnHtml = '';
        profiles.forEach(p => {
            const isActive = window.currentBabySuffix === p.id;
            
            // 순서를 뒤집었습니다! 과거의 임시 장부(p.name)를 믿지 않고 무조건 '진짜 저장된 이름'부터 1순위로 긁어옵니다!
            const realName = originalGetItem.call(localStorage, 'tosil_babyName' + p.id) || p.name || '우리아기';
            
            // 감성 스타일: 선택된 건 진한 검정/파랑, 안 된 건 은은한 카드 스타일
            btnHtml += `<button onclick="window.switchBabyProfile('${p.id}')" style="padding:8px 16px; border-radius:20px; font-weight:900; font-size:14px; border:none; transition:0.2s; white-space:nowrap; cursor:pointer; ${isActive ? 'background:#4A413C; color:#FFF; box-shadow:0 4px 10px rgba(0,0,0,0.15);' : 'background:var(--bg-card); color:var(--text-s); border:1px solid var(--border);'}">${realName}</button>`;
        });
        
        switchHtml = `
            <div style="display:flex; gap:8px; overflow-x:auto; padding-bottom:2px; margin-bottom:0; scrollbar-width:none;">
                ${btnHtml}
            </div>
        `;
    }
    
    const existingSwitcher = document.getElementById('baby-profile-switcher');
    if (existingSwitcher) existingSwitcher.remove(); // 중복 생성 방지
    
    if (switchHtml && heroSection) {
        // heroSection의 바깥쪽 '바로 위(beforebegin)'에 꽂아서 카드 외부에 노출시킵니다!
        heroSection.insertAdjacentHTML('beforebegin', `<div id="baby-profile-switcher">${switchHtml}</div>`);
    }

    // --- 이하 기존 renderBabyInfo 코드 계속 유지 ---
    const savedName = localStorage.getItem('tosil_babyName');
    const savedDate = localStorage.getItem('tosil_startDate');
    const savedStage = localStorage.getItem('tosil_feedingStage');

    const nameEl = document.getElementById('res-baby-name');
    const ddayEl = document.getElementById('res-baby-dday');
    const msgEl = document.getElementById('daily-message');
    const missionNameEl = document.getElementById('mission-baby-name');

    // 1. 정보가 없을 때 (온보딩 전)
    if (!savedName || !savedDate) {
        if(nameEl) nameEl.innerText = "아기를 등록해주세요"; 
        if(ddayEl) ddayEl.innerText = "등록 전";
        if(typeof setDefaultMainAISensors === 'function') setDefaultMainAISensors();
        return;
    }

    // 2. 날짜 및 D-Day 계산
    const birthDate = window.parseLocalDate(savedDate); 
    birthDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = today.getTime() - birthDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const monthAge = Math.floor(diffDays / 30.436875);
    // 이른둥이 교정 나이 (preterm.js) — 원더윅스 · 큐레이터 한 줄은 예정일부터 센다. D+ 는 태어난 날 그대로
    const devDays = (window.BabyAge && window.BabyAge.on()) ? diffDays - window.BabyAge.early() : diffDays;
    const devMonthAge = Math.max(0, Math.floor(devDays / 30.436875));

    // 3. 이름 & D-Day 뿌리기 (뱃지 크기 밸런스 조정)
    /* ⚠️ 이름 줄이 '꿈이의 공간' 이었다. 부모가 하루에도 몇 번씩 세는 건 '몇 개월' 이다 (이유식 · 옷 치수 · 문화센터).
          이른둥이는 이름 옆에 '교정 N개월' 칩이 붙는데, 제때 태어난 아기는 개월 수를 볼 데가 없었다.
          개월은 달력으로 센다 (BabyAge.monthsBetween — 큐레이터들과 같은 셈). 31일생은 그달 마지막 날이 달 생일.
          태어나기 전에는 예전 그대로 */
    const ageLine = (function () {
        if (diffDays < 0) return '';
        if (diffDays === 0) return '태어난 날';
        if (diffDays < 7) return '태어난 첫 주';
        const mb = (window.BabyAge && window.BabyAge.monthsBetween) ? window.BabyAge.monthsBetween(birthDate, today) : monthAge;
        if (mb < 1) return '생후 ' + Math.floor(diffDays / 7) + '주';
        const last = new Date(birthDate.getFullYear(), birthDate.getMonth() + mb + 1, 0).getDate();
        const anniv = new Date(birthDate.getFullYear(), birthDate.getMonth() + mb, Math.min(birthDate.getDate(), last));
        const rest = Math.round((today.getTime() - anniv.getTime()) / 86400000);
        // ⚠️ 첫 생일에 '12개월 되는 날' 이라고 떴다. 돌은 돌이라고 부른다
        if (rest === 0 && mb > 0 && mb % 12 === 0) return ['첫돌', '두 돌', '세 돌', '네 돌', '다섯 돌'][mb / 12 - 1] || `${mb / 12}번째 생일`;
        return rest > 0 ? `${mb}개월 ${rest}일` : rest === 0 ? `${mb}개월 되는 날` : `${mb}개월`;
    })();
    if(nameEl) nameEl.innerText = ageLine ? `${savedName} · ${ageLine}` : `${savedName}의 공간`;
    if(missionNameEl) missionNameEl.innerText = savedName;
    if(document.getElementById('play-dday-badge')) document.getElementById('play-dday-badge').innerText = diffDays > 0 ? diffDays : 0;

    let ddayText = diffDays > 0 ? `D+${diffDays}일` : diffDays < 0 ? `D${diffDays}일` : `D-Day`;
    /* ⚠️ 백일(태어난 날 + 99일)에 홈 맨 위는 'D+99일', 바로 밑 기념일 카드는 '꿈이의 백일' 이었다.
          백일 · 오십일 같은 일수 기념일은 태어난 날을 1일로 센다 (anniversaries.js). D+ 는 태어난 날이 D-Day 라 하루 어긋난다.
          D+ 를 통째로 하루 올리면 돌(태어난 날 + 365일)이 D+366 이 되고, 배 속에서 세던 D-Day 와도 끊긴다.
          그래서 일수 기념일 당일에만 숫자 대신 '오늘 백일' 을 크게 띄운다 */
    if (diffDays > 0 && typeof window.anniversariesOn === 'function') {
        const tk = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const DAY_ANNIV = ['오십일', '백일', '이백일', '삼백일', '오백일', '천일'];
        const hit = (window.anniversariesOn(tk) || []).find(a => DAY_ANNIV.indexOf(a.label) > -1);
        if (hit) ddayText = `오늘 ${hit.label}`;
    }

    if(ddayEl) ddayEl.innerText = ddayText;

    // ✨ 뱃지 상태 동적 계산 (도약기 vs 평온기)
    /* ⚠️ 🚀 는 emoji.js 가 장식이라 지운다. 평온기는 '☀️ 원더윅스 평온기' 인데 도약기만 글자뿐이었다. 크는 때라 🌱
       ⚠️ 그 🌱 · ☀️ 도 이모지였다 — 새싹(잎) · 해 그림으로. 선 색은 글자를 따른다 (사진 위 흰 글자 · 빈 사진 칸의 회갈색) */
    /* ⚠️ 끝 주 앞뒤 한 주만 도약기로 쳐서, 책에서 보채기 시작하는 앞쪽 주에 '평온기' 가 떴다 (playdata.js 머리말).
          그리고 '평온기' 는 아기 상태를 단정하는 말이었다 — 열이 나 보채는 날에도 '평온기'.
          도약기 사이에는 책의 달력만 말한다: '다음 도약기 3주 뒤'. 열 번째가 지나면 딱지를 내린다 */
    const la = (typeof window.leapAt === 'function') ? window.leapAt(devDays) : null;
    const leap = !!(la && la.cur);
    const leapIn = (d) => d >= 14 ? Math.round(d / 7) + '주' : d + '일';
    const leapLabel = leap ? '도약기 · ' + leapIn(la.left) + ' 남음' : (la && la.nxt ? '다음 도약기 ' + leapIn(la.until) + ' 뒤' : '');

    const wwBadgeEl = document.getElementById('wonderweek-badge');
    if(wwBadgeEl) {
        /* ⚠️ 'The Wonder Weeks(원더윅스)' 는 해외에 등록된 상표다. 앱 안 이름은 '도약기' · '평온기' 로 (설명 창에 책 이름만 출처로 남긴다) */
        wwBadgeEl.innerHTML = bnIco(leap ? 'leaf' : 'sun', 13, 1) + leapLabel;
        /* ⚠️ 예정일을 넣은 배 속 아기(D-51)에게도 '원더윅스 평온기' 가 떴다. 태어난 뒤부터 센다 */
        wwBadgeEl.style.display = (diffDays < 0 || !leapLabel) ? 'none' : 'inline-block';
    }

    // 4. 시간대별 감성 인사말 띄우기
    if(typeof applyTimeBasedGreeting === 'function') applyTimeBasedGreeting(savedName);

    // 6. 하단 위젯 & 센서 가동
    if(typeof updateMainAISensors === 'function') updateMainAISensors(devMonthAge, monthAge); 

    // 7. 맞춤 알림 배너 갱신 (smart-banner-container 가 담당)
    if(typeof updateSmartBanner === 'function') updateSmartBanner();
};

// 🚨 온보딩 체크 후 renderBabyInfo 호출 (앱 맨 밑쪽에 있는 DOMContentLoaded 덮어쓰기)
document.addEventListener("DOMContentLoaded", () => {
    const savedName = localStorage.getItem('tosil_babyName');
    const savedDate = localStorage.getItem('tosil_startDate');
    
    if (savedName && savedDate) {
        document.getElementById('onboarding-overlay').style.display = 'none';
        renderBabyInfo(); // 여기서 하나로 통합된 엔진 실행
    } else {
        document.getElementById('onboarding-overlay').style.display = 'flex';
    }
});

// ✨ 햅틱 진동 모듈 (모바일 기기에서 '톡!' 하는 손맛)
document.addEventListener('DOMContentLoaded', () => {
    // 앱 내의 모든 버튼과 클릭 가능한 카드들을 찾음
    const allButtons = document.querySelectorAll('button, .ai-matrix-card, .sym-btn, select, input[type="checkbox"]');
    
    allButtons.forEach(btn => {
        // 모바일 터치 시작 시 미세 진동 (안드로이드 지원)
        btn.addEventListener('touchstart', () => {
            if (navigator.vibrate) {
                navigator.vibrate(10); // 10ms의 아주 짧고 경쾌한 진동
            }
        }, { passive: true });
    });
});

// 🍼 퐁당맘마 (하루 분유 얼마나 · 분유 갈아타기) — formula.js 로 옮겼다

// ==========================================
// 🗓️ [툴박스] 언제깠지 (개봉일 추적기) 모듈 + 편의성 마스터 패치
// ==========================================
window.currentOpenFilter = 'all'; // 현재 선택된 필터 탭 기억하기

window.setOpenFilter = function(filter) {
    window.currentOpenFilter = filter;
    renderOpenRecords();
};

/* 적기 · 지우기 · 새로 뜯음 · 기한 지난 것 비우기는 opened.js — 두 폰이 같이 보게 (예전엔 이 폰에만 있었다) */

// 5. [수정 패치] 언제깠지 화면 렌더링 (필터 + 리필버튼 + 대청소버튼 통합)
/* 언제깠지 칸에 들어가는 글은 사용자가 쓴 것이다 (짝꿍 폰에서도 온다 — opened.js) — 그대로 넣지 않는다 */
function openEsc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

window.renderOpenRecords = function() {
    const container = document.getElementById('open-list-container');
    if (!container) return;

    let records = JSON.parse(localStorage.getItem('tosil_open_records')) || [];
    
    const dateInput = document.getElementById('open-item-date');
   if (dateInput && !dateInput.value) {
        dateInput.value = window.getSafeTodayStr();
        dateInput.dataset.autoDay = dateInput.value;      // 앱이 채운 날 — 다음 날 다시 보면 오늘로 (opened.js)
    }

    /* ⚠️ 젖병·유모차 큐레이터의 '오늘 갈았어요' 가 이 목록에 기록을 넣는데 모양이 조금 달랐다.
          이모지·이름이 비면 'undefined' 가 찍혔고, 날짜가 비거나 '2026. 09. 17' 모양이면
          남은 날이 NaN 이 되거나 목록 전체가 멈췄다. 어떤 모양으로 들어와도 읽히게 편다.
          주기를 모르는 품목은 '주기 정보 없음' 으로 두고, 만료로 치지 않는다. */
    records = records.filter(r => r && typeof r === 'object').map(r => {
        const c = Object.assign({}, r);
        c.name = String(c.name || c.title || c.item || c.label || '이름 없는 물건');
        c.emoji = c.emoji || c.icon || '🧺';
        let od = c.openDate || c.date || c.changedAt || c.at;
        if (typeof od === 'number') {
            const d0 = new Date(od);
            od = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
        }
        const dm = String(od || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
        c.openDate = dm ? (dm[1] + '-' + dm[2].padStart(2, '0') + '-' + dm[3].padStart(2, '0')) : window.getSafeTodayStr();
        const lim = Number(c.limitDays != null ? c.limitDays : (c.cycleDays || c.days || c.limit));
        c.limitDays = (isFinite(lim) && lim > 0) ? lim : NaN;
        return c;
    });

    if (records.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:30px; background:var(--bg-sub); border-radius:16px; border:1px dashed var(--border);">
                <div style="color:#5B4636; opacity:0.5; margin-bottom:8px;"><svg width="34" height="34" aria-hidden="true"><use href="#bn-cal"/></svg></div>
                <div style="font-size:13.5px; font-weight:800; color:var(--text-s); line-height:1.6;">아직 적어 둔 게 없어요<br>분유나 연고를 뜯으면 여기에 남겨 두세요</div>
            </div>`;
        return;
    }

    const catGroupMap = {
        'formula': 'food', 'puree': 'food',
        'fever': 'med', 'rx_syrup': 'med', 'eye_drop': 'med',
        'tub_oint': 'skin', 'tube_oint': 'skin', 'cream': 'skin',
        'wipe': 'hygiene'
    };
    const catGroupNames = {
        'food': '수유 · 식품', 'med': '약 · 영양제', 'skin': '연고 · 스킨케어', 'hygiene': '위생용품',
        // ⚠️ 이 칸이 없어서 젖병·유모차 큐레이터가 넣은 품목의 칸 이름이 'undefined' 로 떴다
        'etc': '육아용품'
    };
    /* 종류별 그림 (index.html 의 bn-…). ⚠️ 예전엔 기록에 든 이모지(r.emoji)를 그대로 그렸다.
       젖병 큐레이터가 넣는 bottle_part 는 젖병, 직접 적은 것 · 모르는 종류는 상자 */
    const OPEN_ICO = { formula: 'can', puree: 'bowl', rx_syrup: 'syrup', fever: 'syrup', eye_drop: 'drop',
        tub_oint: 'jar', tube_oint: 'tube', cream: 'lotion', wipe: 'wipes', bottle_part: 'bottle' };

    let existingGroups = new Set();
    records.forEach(r => existingGroups.add(catGroupMap[r.type] || 'etc'));

    let html = `<div style="display:flex; gap:8px; overflow-x:auto; padding-bottom:12px; margin-bottom:12px; scrollbar-width:none; border-bottom:1px solid var(--border);">`;
    
    const isAllActive = window.currentOpenFilter === 'all';
    html += `<button onclick="window.setOpenFilter('all')" style="flex-shrink:0; padding:6px 14px; border-radius:20px; font-size:13px; font-weight:900; cursor:pointer; border:1px solid ${isAllActive ? '#7F77DD' : 'var(--border)'}; background:${isAllActive ? '#F0EEFB' : 'var(--bg-card)'}; color:${isAllActive ? '#7F77DD' : 'var(--text-s)'}; transition:all 0.2s;">전체 보기</button>`;
    
    Array.from(existingGroups).sort().forEach(group => {
        const isActive = window.currentOpenFilter === group;
        html += `<button onclick="window.setOpenFilter('${group}')" style="flex-shrink:0; padding:6px 14px; border-radius:20px; font-size:13px; font-weight:800; cursor:pointer; border:1px solid ${isActive ? '#7F77DD' : 'var(--border)'}; background:${isActive ? '#F0EEFB' : 'var(--bg-card)'}; color:${isActive ? '#7F77DD' : 'var(--text-s)'}; transition:all 0.2s;">${catGroupNames[group]}</button>`;
    });
    html += `</div>`;

    let filteredRecords = window.currentOpenFilter === 'all' ? records : records.filter(r => (catGroupMap[r.type] || 'etc') === window.currentOpenFilter);

    if (filteredRecords.length === 0) {
        html += `<div style="text-align:center; padding:20px; color:var(--text-s); font-size:13px; font-weight:700;">이 칸엔 적어 둔 게 없어요</div>`;
    }

    const today = new Date();
    today.setHours(0,0,0,0);
    
    filteredRecords.sort((a, b) => {
        const endA = new Date(a.openDate).getTime() + ((isFinite(a.limitDays) ? a.limitDays : 99999) * 24 * 60 * 60 * 1000);
        const endB = new Date(b.openDate).getTime() + ((isFinite(b.limitDays) ? b.limitDays : 99999) * 24 * 60 * 60 * 1000);
        return endA - endB;
    });

    let expiredCount = 0; // 🚨 만료 아이템 카운팅

    filteredRecords.forEach(r => {
        const openD = new Date(r.openDate);
        openD.setHours(0,0,0,0);
        
        const passedDays = Math.floor((today - openD) / (1000 * 60 * 60 * 24));
        const remainDays = isFinite(r.limitDays) ? r.limitDays - passedDays : Infinity;   // 주기를 모르면 만료로 치지 않는다

        let statusHtml = '';
        let borderColor = 'var(--border)';

        /* ⚠️ 예전엔 🚨 기한 만료 · ⚠️ D-3 · ✅ D-20 (여유) · 🗓️ 주기 정보 없음 — 색이 이미 말해 준다
              빌드 331 — '기한 지남' · 'D-16 · 여유' 만으로는 언제까지인지 몰랐다. 끝나는 날을 같이 적는다 (뜯은 날 + 기한 = 마지막 날) */
        const md = (d) => (d.getMonth() + 1) + '.' + String(d.getDate()).padStart(2, '0');
        const lim = Number(r.limitDays);
        const endD = (isFinite(lim) && lim > 0) ? new Date(openD.getFullYear(), openD.getMonth(), openD.getDate() + lim) : null;
        if (remainDays < 0) {
            statusHtml = `<span style="color:#D32F2F; font-weight:900; font-size:12.5px; white-space:nowrap;">${-remainDays}일 지났어요</span>`;
            borderColor = '#FCA5A5';
            expiredCount++; 
        } else if (remainDays <= 5) {
            statusHtml = `<span style="color:#E0702A; font-weight:800; font-size:12.5px; white-space:nowrap;">${remainDays === 0 ? '오늘까지' : (remainDays === 1 ? '내일까지' : remainDays + '일 남았어요')}</span>`;
            borderColor = '#FDBA74';
        } else {
            statusHtml = isFinite(remainDays)
                ? `<span style="color:var(--text-m); font-weight:800; font-size:12.5px; white-space:nowrap;">${remainDays}일 남았어요</span>`
                : `<span style="color:var(--text-sub); font-weight:800; font-size:12.5px; white-space:nowrap;">기한 모름</span>`;
        }
        const part = r.type === 'bottle_part';
        /* 짝꿍 폰에서 온 id 가 따옴표를 품으면 단추가 깨진다 — 보통 id 모양일 때만 단추를 단다 */
        const sid = /^[\w-]+$/.test(String(r.id || '')) ? r.id : '';
        const btns = sid ? `
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    <button onclick="window.renewOpenRecord('${sid}')" style="background:#F0EEFB; border:1px solid #D5D1F4; border-radius:10px; height:34px; padding:0 10px; color:#6A61CE; cursor:pointer; font-size:12.5px; font-weight:800; font-family:inherit; white-space:nowrap;">${part ? '새로 바꿈' : '새로 뜯음'}</button>
                    <button onclick="window.deleteOpenRecord('${sid}')" style="background:#F7F3ED; border:none; border-radius:10px; height:34px; padding:0 10px; color:#7A6F68; cursor:pointer; font-size:12.5px; font-weight:800; font-family:inherit; white-space:nowrap;">다 씀</button>
                </div>` : '';

               // 뱃지 줄을 아래 단으로 내린다.
        // 이름·버튼과 같은 줄에 두면 138px 안에서 싸우다 잘린다.
        // 아래로 내리면 카드 폭을 전부 쓴다. 사고로 접히는 게 아니라 처음부터 두 단이다.
        html += `
        <div style="padding:14px 16px; background:#FFFFFF; border:1px solid ${borderColor}; border-radius:16px; margin-bottom:8px; box-shadow:0 2px 6px rgba(0,0,0,0.02);">

            <div style="display:flex; align-items:center; gap:12px;">
                <div style="color:#5B4636; background:var(--bg-sub); width:40px; height:40px; border-radius:12px; display:flex; align-items:center; justify-content:center; flex-shrink:0;"><svg width="26" height="26" aria-hidden="true"><use href="#bn-${OPEN_ICO[r.type] || 'parcel'}"/></svg></div>

                <div style="flex:1; min-width:0; font-size:15px; font-weight:900; color:var(--text-m); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${openEsc(r.name || r.title || r.item || '이름 없는 물건')}</div>
${btns}
            </div>

            <div style="display:flex; align-items:center; gap:8px; margin-top:10px; padding-left:2px; font-size:11.5px; white-space:nowrap;">
                <span style="flex-shrink:0; display:inline-flex; align-items:center;">${statusHtml}</span>
                <span style="color:var(--text-s); font-weight:600; min-width:0; overflow:hidden; text-overflow:ellipsis;">${md(openD)} ${part ? '교체' : '뜯음'}${endD ? ' → ' + md(endD) + '까지' : ''}${r.by === 'mom' ? ' · 엄마' : (r.by === 'dad' ? ' · 아빠' : '')}</span>
            </div>

        </div>`;
    });

    if (expiredCount > 0) {
        html += `
        <button onclick="window.clearExpiredRecords()" style="width:100%; padding:14px; margin-top:12px; background:#FFF0F1; color:#D32F2F; border:1px dashed #D32F2F; border-radius:14px; font-size:13.5px; font-weight:900; cursor:pointer; display:flex; justify-content:center; align-items:center; gap:6px;">
            기한 지난 ${expiredCount}개 한 번에 비우기
        </button>`;
    }

    container.innerHTML = html;
};
window.renderOpenRecords = renderOpenRecords;

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(renderOpenRecords, 300);
});

// ==========================================
// 💡 언제깠지 - 동적 말풍선 가이드 엔진
// ==========================================
window.updateOpenItemGuide = function() {
    const val = document.getElementById('open-item-type').value;
    const guideEl = document.getElementById('open-item-guide');
    
    const guides = {
        /* 빌드 331 — 통에 적힌 기간이 먼저. 앱이 잡는 날수는 그게 없을 때 */
        'formula': '습기에 약해요. 기한은 <strong>3주(21일)</strong>로 잡아요. 통에 적힌 개봉 후 기간이 다르면 그걸 따라요.',
        /* ⚠️ 예전엔 '시럽약' 하나로 묶어 말은 '처방 1주 · 병 1달' 인데 기한은 둘 다 30일로 셌다 */
        /* ⚠️ '항생제 시럽은 냉장 보관해요' 는 틀린 말이었다. 클래리스로마이신 · 아지스로마이신 시럽은 실온 (냉장하면 써진다).
              대한약사회: 포장에 냉장 보관이 적힌 약 말고는 대부분 실온 */
        'rx_syrup': '처방받은 기간만 먹이고 남으면 버려요 (기한 <strong>7일</strong>). 냉장고엔 약 봉투에 ‘냉장’이라고 적힌 약만 넣어요. 냉장하면 써지는 항생제 시럽도 있어요.',
        'fever': '사서 연 시럽 병은 <strong>1달(30일) 안에</strong> 쓰는 게 좋아요.',
        'tub_oint': '약국에서 덜어 준 둥근 통 연고는 <strong>1달(30일) 안에</strong> 써요.',
        'tube_oint': '튜브형 연고(비판텐 등)는 연 뒤 <strong>6개월(180일)</strong>까지 써요.',
        'eye_drop': '세균이 들어가기 쉬워요. 열고 나서 <strong>1달(30일) 안에</strong> 다 써요.',
        'cream': '통에 <strong>6M · 12M</strong>처럼 적힌 게 열고 나서 쓰는 기간이에요. 안 보이면 <strong>6개월</strong>로 잡아요.',
        /* 2일 → 1일 — 질병관리청 국가건강정보포털: 냉장 보관한 이유식은 24시간 이내 · 먹고 남은 건 다시 쓰지 않는다 */
        'puree': '덜어서 먹이고 남은 건 바로 냉장해 <strong>하루 안에</strong> 먹여요 (질병관리청 기준). 아기 숟가락이 닿은 건 남기지 말고 버려요.',
        'wipe': '열어 두면 마르고 오염되기 쉬워요. 포장에 적힌 개봉 후 기간을 먼저 보고, 없으면 <strong>1달</strong>로 잡아요.'
    };

    if(guideEl && guides[val]) {
        guideEl.innerHTML = guides[val];
        
        // 🚨 핵심 패치: 단어 단위 줄바꿈 및 위아래 여백 강제 고정!
        guideEl.style.wordBreak = 'keep-all';
        guideEl.style.lineHeight = '1.5';
        guideEl.style.padding = '14px 16px'; 
        
        // 위험한 안약이나 퓨레는 빨간색 경고창으로 띄워주기!
        if(val === 'eye_drop' || val === 'puree') {
            guideEl.style.color = '#D32F2F';
            guideEl.style.background = '#FFF0F1';
        } else {
            guideEl.style.color = '#7F77DD';
            guideEl.style.background = '#F0EEFB';
        }
    }
};

// 앱 로딩 시 말풍선 한번 띄워두기
document.addEventListener("DOMContentLoaded", () => {
    if(typeof window.updateOpenItemGuide === 'function') window.updateOpenItemGuide();
});

// ==========================================
// 🎮 짝꿍 육아 레벨링 시스템 (부부 공용 + 레벨업 보상)
// ==========================================

// 1. 레벨별 요구 경험치, 공용 칭호, 그리고 🎁[레벨업 보상] 추가!
const mateLevelData = [
    { level: 1, reqExp: 0, title: "초보 배냇함 🐣", reward: null },
    { level: 2, reqExp: 100, title: "기저귀 교환 요정 🧚", reward: null },
    { level: 3, reqExp: 300, title: "분유 타기 장인 🍼", reward: "☕ 달콤한 커피 타임 (배우자 결제)" },
    { level: 4, reqExp: 600, title: "트림 유도 마스터 🌬️", reward: null },
    { level: 5, reqExp: 1000, title: "수면 의식 지배자 🌙", reward: "💆 시원한 전신 마사지 30분권" },
    { level: 6, reqExp: 1500, title: "이유식 마스터셰프 👨‍🍳", reward: null },
    { level: 7, reqExp: 2200, title: "인간 놀이기구 🎢", reward: "🎮 나만의 힐링/자유시간 2시간" },
    { level: 8, reqExp: 3000, title: "가족의 든든한 방패 🛡️", reward: null },
    { level: 9, reqExp: 4200, title: "육아의 신 👼", reward: "🍗 오늘 저녁은 내가 원하는 배달 음식" },
    { level: 10, reqExp: 6000, title: "전설의 빛과 소금 ✨ (MAX)", reward: "🎫 묻지도 따지지도 않는 소원권 한 장" }
];

function updateMateLevelUI() {
    let currentExp = parseInt(localStorage.getItem('tosil_partner_exp')) || parseInt(localStorage.getItem('tosil_dad_exp')) || 0;

    let currentLevelObj = mateLevelData[0];
    let nextLevelObj = null;

    // 현재 경험치로 내 레벨 찾기
    for (let i = 0; i < mateLevelData.length; i++) {
        if (currentExp >= mateLevelData[i].reqExp) {
            currentLevelObj = mateLevelData[i];
            nextLevelObj = mateLevelData[i + 1] || null;
        } else { break; }
    }

    let levelBadge = document.getElementById('dad-level-badge');
    let levelTitle = document.getElementById('dad-level-title');
    let expText = document.getElementById('dad-exp-text');
    let expBar = document.getElementById('dad-exp-bar');

    if(levelBadge) {
        levelBadge.innerText = `Lv.${currentLevelObj.level}`;
        levelTitle.innerText = currentLevelObj.title;

        if (nextLevelObj) {
            let levelExp = currentExp - currentLevelObj.reqExp;
            let reqLevelExp = nextLevelObj.reqExp - currentLevelObj.reqExp;
            let percentExp = Math.floor((levelExp / reqLevelExp) * 100);

            expText.innerText = `${currentExp} / ${nextLevelObj.reqExp} EXP`;
            expBar.style.width = `${percentExp}%`;
        } else {
            expText.innerText = `${currentExp} (MAX)`;
            expBar.style.width = `100%`;
        }
    }
}

function gainMateExp(amount) {
    let currentExp = parseInt(localStorage.getItem('tosil_partner_exp')) || parseInt(localStorage.getItem('tosil_dad_exp')) || 0;
    
    // 🌟 경험치 오르기 전의 '원래 레벨' 계산
    let oldLevel = 1;
    for (let i = 0; i < mateLevelData.length; i++) {
        if (currentExp >= mateLevelData[i].reqExp) oldLevel = mateLevelData[i].level;
    }

    // 경험치 추가!
    currentExp += amount;
    localStorage.setItem('tosil_partner_exp', currentExp);
    localStorage.setItem('tosil_dad_exp', currentExp); // 혹시 모를 호환성 유지
    updateMateLevelUI();

    // 🌟 경험치 오른 후의 '새로운 레벨' 계산
    let newLevel = 1;
    let newReward = null;
    for (let i = 0; i < mateLevelData.length; i++) {
        if (currentExp >= mateLevelData[i].reqExp) {
            newLevel = mateLevelData[i].level;
            if (mateLevelData[i].reward) newReward = mateLevelData[i].reward;
        }
    }

    /* ⚠️ 레벨 · 경험치 화면은 숨겼다 (index.html '아빠 레벨 & 경험치 바 — 숨김').
          그런데 이 자리에서 '🎊 레벨업 [Lv.2] 달성 🎊 · 🎁 특별 보상 언락' 을 띄우고 있었다.
          alert 가 토스트로 바뀌어 있어서, 바통을 다섯 번 끝내면 '끝냈어요' 토스트를 덮어썼다.
          보이는 게 없는 숫자는 조용히 쌓기만 한다. */
}

document.addEventListener("DOMContentLoaded", () => { updateMateLevelUI(); });

// ==========================================
// 💌 바통터치 완료 (차등 경험치 + 이스터에그 + 🔔 완료 푸시알림 발송)
// ==========================================
async function completeBaton(id) {
    let records = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
    const idx = records.findIndex(r => r.id === id);
    if (idx === -1) return;
    
    const taskText = records[idx].text || "";
    const reward = records[idx].reward; 
    records.splice(idx, 1); 
    await saveBatonToFirebase(records);

    let earnedExp = 20; 
    let expMsg = "(+20 EXP 획득)";

    if (taskText.includes("새벽 수유")) {
        earnedExp = 50; expMsg = "(난이도 극악 +50 EXP 획득🔥)";
    } else if (taskText.includes("아기 재우기")) {
        earnedExp = 40; expMsg = "(체력 소모 +40 EXP 획득💪)";
    } else if (taskText.includes("장보기")) {
        earnedExp = 30; expMsg = "(가족의 식량 보급 +30 EXP 획득🛒)";
    } else if (taskText.includes("기저귀")) {
        earnedExp = 15; expMsg = "(기본 소양 +15 EXP 획득💩)";
    }

    if (taskText.includes("커피") || taskText.includes("마사지") || taskText.includes("자유시간") || taskText.includes("쉬어")) {
        earnedExp = 100;
        expMsg = "(🎉 히든 퀘스트 달성 짝꿍 감동 보너스 +100 EXP 잭팟 🎊)";
    }

    if (reward && reward !== "없음") {
        showToast("끝냈어요. 약속한 " + reward + ", 꼭 받으세요");
    } else {
        showToast("끝냈어요. 고생했어요");
    }

    // 경험치 지급 쏴라!
    gainMateExp(earnedExp); 

    // 아내에게 해결 완료 푸시 알림 쏘기!
    const syncCode = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
    if (syncCode && window.functions && window.httpsCallable) {
        const sendFamilyPush = window.httpsCallable(window.functions, 'sendFamilyPush');
        sendFamilyPush({
            syncCode: syncCode,
            excludeUid: window.myUid(),
            excludeToken: window.myPushToken(),
            title: "\u2705 " + window.myRoleWord() + "가 부탁한 일을 끝냈어요",
            /* \u26a0\ufe0f 미션 제목을 이어붙이면 안 된다.
                  제목이 "새벽 수유 요청합니다" 같은 문장이라
                  "새벽 수유 요청합니다 \u00b7 끝났습니다" 가 되어 무슨 말인지 알 수 없다.
                  완료 알림은 완료만 말한다. */
            body: reward && reward !== "없음"
                ? ("약속한 " + reward + ", 잊지 않으셨죠?")
                : "고맙다고 한마디 해 주세요",
            link: "index.html?go=toolbox"
        }).catch(e => console.error("푸시 발송 에러", e));
    }
}

/* 💌 '주간 육아 리포트' 는 여는 버튼(#weekly-report-btn)이 화면에 없어 한 번도 안 열렸다. 지웠다.
   한 주 정리는 weekly.js (일요일 저녁 ~ 화요일 홈 카드 · 한 장으로 보기 · 짝꿍에게 알리기) 가 한다. */

// ==========================================
// ⚙️ [설정 탭] 전체 UI 렌더링 엔진 (버튼 색상 딜레이 완벽 제거 💜)
// ==========================================
window.renderSettingsTab = function() {
    const container = document.getElementById('tab-settings');
    if (!container) return;

    // 🌟 1. 로그인 상태 확인해서 프로필 화면 그리기
    /* ⚠️ 로그인했는지를 '이름이 있나' 로 봤다. 그래서 로그인할 때 이름 자리에 '육아동지' 를 박아 넣어야 했고,
          설정에 늘 '육아동지 님' 이 떴다. 로그인은 카카오 번호로 보고,
          이름은 카카오 이름 → 없으면 '꿈이 아빠' 처럼 부른다 (kakaoname.js) */
    const loggedIn = !!(localStorage.getItem('kakao_id') || localStorage.getItem('kakao_nickname'));
    // 계정 번호 — 문의할 때 · 관리자 명단(Firestore admins)에 넣을 때 쓴다. 이 폰에 로그인한 사람 것만 보인다
    const myAccountId = String(localStorage.getItem('firebase_uid') || localStorage.getItem('kakao_id') || '').replace(/[&<>"'`]/g, '');
    const savedNickname = window.escapeHTML(typeof window.myDisplayName === 'function'
        ? window.myDisplayName() : (localStorage.getItem('kakao_nickname') || ''));
    const savedProfileImg = /^https:\/\//.test(localStorage.getItem('kakao_profile_image') || '')
        ? localStorage.getItem('kakao_profile_image') : '';
    let profileHtml = '';

    if (loggedIn) {
        const imgTag = savedProfileImg 
            ? `<img src="${window.escapeHTML(savedProfileImg)}" referrerpolicy="no-referrer" onerror="this.parentNode.innerHTML=bnIco('person',30)" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">` 
            : bnIco('person', 30);   // ⚠️ 예전엔 👤 이모지
            
        profileHtml = `
            <div style="display: flex; align-items: center; gap: 16px; background: var(--bg-card); padding: 20px; border-radius: 16px; border: 1px solid var(--border); margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                <div style="width: 56px; height: 56px; border-radius: 50%; background: #F7F3ED; display: flex; align-items: center; justify-content: center; font-size: 24px; overflow: hidden; border: 1px solid #EDE6DE; flex-shrink: 0;">
                    ${imgTag}
                </div>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-size: 11.5px; font-weight: 800; color: #7F77DD; margin-bottom: 4px; white-space: nowrap; letter-spacing: -0.5px;">카카오로 로그인했어요</div>
                    <div style="font-size: 16px; font-weight: 900; color: var(--text-m); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${savedNickname} <span style="font-size: 13.5px; font-weight: 600; color: var(--text-s);">님</span></div>
                </div>
            </div>
        `;
    } else {
        profileHtml = `
            <div style="background: var(--bg-card); padding: 24px 20px; border-radius: 16px; border: 1px solid var(--border); margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); text-align: center; box-sizing: border-box; width: 100%;">
                <div style="width: 56px; height: 56px; border-radius: 50%; background: #F7F3ED; display: flex; align-items: center; justify-content: center; font-size: 24px; margin: 0 auto 12px auto;">${bnIco('person', 30)}</div>
                <div style="font-size: 12px; font-weight: 800; color: #A3958A; margin-bottom: 4px;">내 정보 안전하게 보관하기</div>
                <div style="font-size: 15.5px; font-weight: 900; color: var(--text-m); margin-bottom: 16px;">로그인이 필요해요</div>
                <button onclick="window.loginWithKakao()" style="width: 100%; padding: 14px; border-radius: 12px; background: #FEE500; color: #4A413C; font-size: 14.5px; font-weight: 900; border: none; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; box-shadow: 0 2px 6px rgba(254,229,0,0.2);">
                    카카오로 시작하기
                </button>
            </div>
        `;
    }

  // 🌟 2. 가족 연동 섹션 (🚨 여기서 파란색 번쩍임 근본 제거 완료!)
    const syncCode = localStorage.getItem('family_sync_code');
    let syncHtml = '';

   /* 돌봄 화면(시터 · 할머니가 든 폰)에선 초대 단추 줄을 그리지 않는다 — 시터 폰에 '짝꿍 초대하기' 가 떴다 (빌드 254) */
   if (syncCode && localStorage.getItem('user_role') === 'senior') {
        syncHtml = '';
   } else if (syncCode) {
        syncHtml = `
            <!-- ⚠️ '안심 클라우드' 카드가 따로 있었다 (제목 · '연동 중' · 설명 두 줄 · 초대 단추 둘). '연동 중' 은 맨 위 '안심 보관 중' 과
                    같은 말이고, 가족이 카드 두 장으로 나뉘어 보였다 — 제목 · '연동 중' 은 빼고 가족 카드 한 장의 맨 윗줄로 (빌드 254 · settingscards.js)
                 ⚠️ 254 에서 설명 두 줄까지 뺐더니 설정에서 백업을 안심시키는 말이 사라졌고, 목록 밑으로 내려간 초대 단추가 덜 보였다.
                    두 줄은 구름 그림과 함께 남기고, 이 줄을 가족 카드 맨 위에 둔다 (빌드 255) -->
            <div id="settings-cloud-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 18px 20px; margin-bottom: 12px; box-sizing: border-box; width: 100%;">
                <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 14px;">
                    <span style="flex-shrink: 0; margin-top: 1px;">${bnIco('cloud', 20)}</span>
                    <div style="font-size: 13px; font-weight: 600; color: var(--text-s); line-height: 1.6; word-break: keep-all; letter-spacing: -0.2px;">폰을 바꿔도 기록은 그대로 남아요.<br>가족을 초대하면 같은 기록을 같이 봐요.</div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <button onclick="window.sendKakaoInvite('master')" style="width: 100%; padding: 13px; border-radius: 12px; background: #4A413C; color: #FFFFFF; font-size: 14px; font-weight: 800; border: none; cursor: pointer;">
                        ${({ mom: '아빠', dad: '엄마' })[localStorage.getItem('user_role')] || '짝꿍'} 초대하기
                    </button>
                    <button onclick="window.sendKakaoInvite('viewer')" style="width: 100%; padding: 13px; border-radius: 12px; background: #F6F2EC; color: #7A6F68; font-size: 14px; font-weight: 800; border: none; cursor: pointer;">
                        조부모 · 돌봄 선생님 초대하기
                    </button>
                </div>
            </div>
        `;
    } else {
        syncHtml = `
            <div id="st-together-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 20px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                <div style="font-size: 14.5px; font-weight: 900; color: var(--text-m); margin-bottom: 8px;">우리 아기 함께 키우기</div>
                <div style="font-size: 11.5px; color: var(--text-s); font-weight: 600; margin-bottom: 16px; line-height: 1.5; letter-spacing: -0.3px; word-break: keep-all;">혼자 하는 육아는 너무 힘들어요.<br>아빠, 할머니, 이모님을 초대해서 기록을 공유하세요</div>
                
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <button onclick="window.sendKakaoInvite()" style="width: 100%; padding: 14px; border-radius: 12px; background: #FEE500; color: #4A413C; font-size: 13.5px; font-weight: 900; border: none; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; letter-spacing: -0.5px; white-space: nowrap;">
                        카카오톡으로 초대장 보내기
                    </button>
                    <button onclick="window.openFamilySyncModal()" style="width: 100%; padding: 14px; border-radius: 12px; background: #FFFFFF; color: #7A6F68; font-size: 13px; font-weight: 800; border: 1px solid #EDE6DE; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; letter-spacing: -0.5px; white-space: nowrap;">
                        초대 코드 직접 입력 / 생성
                    </button>
                </div>
            </div>
        `;
    }

    const currentRole = localStorage.getItem('user_role') || 'mom';
    const roleLocked = localStorage.getItem('tosil_role_locked') === 'viewer';   // 서버가 정한 돌봄 도우미 폰 — 역할을 못 바꾼다 (rolelock.js)
    const pushDenied = ('Notification' in window) && Notification.permission === 'denied';
    // 밤 화면 (night.js) — 밝게 · 어둡게 · 밤에만
    const nightNow = typeof window.nightMode === 'function' ? window.nightMode() : 'off';
    const nightSub = nightNow === 'auto' ? '저녁 9시 ~ 아침 7시에만 어둡게' : nightNow === 'on' ? '늘 어둡게' : '새벽 수유 때 눈이 덜 부셔요';
    const nightBtn = (k, w) => `<button onclick="window.setNightMode('${k}')" style="padding: 6px 10px; border: none; border-radius: 8px; font-size: 13px; font-weight: 900; cursor: pointer; transition: 0.2s; white-space: nowrap; ${nightNow === k ? 'background:var(--bg-card); color:#7F77DD; box-shadow:0 2px 6px rgba(0,0,0,0.05);' : 'background:transparent; color:#A3958A;'}">${w}</button>`;

    // 🌟 3. 전체 화면 조립하기
    /* 묶음 일곱 — 우리 아기 · 가족 · 알림 · PLUS · 기록 보관 · 도움 · 계정.
       ⚠️ 예전엔 '앱 설정' 안에 아기 정보가 묻혀 있었고, '알림 · 가족 · 보관' 이라는 한 상자에
          알림 카드 넷과 돌봄 도우미 · 내려받기가 섞여 있었다. 가족 칸은 네 군데로 흩어져 있었고,
          '가족 연결 끊고 나가기' 는 초대 단추 바로 밑에 붙어 있었다.
       다른 파일들이 붙이는 카드(알림 · 돌봄 도우미 · PLUS · 내려받기 · 우리 가족)는 settingscards.js 가
       붙는 그 순간 제 묶음(#st-…)으로 옮긴다. 묶음 안이 비면 묶음째 숨긴다. */
    container.innerHTML = `
        <div style="padding: 24px 20px 40px 20px; max-width: 600px; margin: 0 auto; box-sizing: border-box; width: 100%;">
            <!-- 최상단 타이틀 -->
            <div style="font-size: 24px; font-weight: 900; color: var(--text-m); margin-bottom: 24px; letter-spacing: -0.5px;">설정</div>

            <!-- 나 — 로그아웃은 맨 아래 '계정' -->
            ${profileHtml}

            <div class="st-sec" data-sec="st-baby" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">우리 아기</div>
                <div id="st-baby">
            <div onclick="window.openBabyManagementModal()" style="display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--bg-card); padding: 18px 20px; border-radius: 16px; border: 1px solid var(--border); margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%; cursor: pointer;">
                <div style="min-width: 0;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">아기 정보 관리</div>
                    <div style="font-size: 12px; font-weight: 600; color: var(--text-s); margin-top: 3px;">이름 · 생일 · 예정일</div>
                </div>
                <div style="color: #A3958A; font-size: 12px;">›</div>
            </div>
                </div>
            </div>

            <div class="st-sec" data-sec="st-family" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">가족</div>
                <div id="st-family">
            ${syncHtml}
            <div id="st-role-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                <!-- 역할 설정 — ⚠️ 고른 칸 글씨가 엄마는 빨강(#D32F2F · 삭제 단추 색), 돌봄 화면은 금색이었다. 아빠처럼 연보라 하나로 -->
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 16px 12px 16px 20px;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m); margin-right: auto; white-space: nowrap; flex-shrink: 0;">내 역할</div>
                    ${roleLocked ? `
                    <div style="font-size: 13px; font-weight: 800; color: var(--text-s); padding: 6px 4px; flex-shrink: 0;">돌봄 도우미</div>` : `
                    <div style="display: flex; background: var(--bg-sub); border-radius: 10px; padding: 3px; border: 1px solid var(--border); flex-shrink: 0;">
                        <button onclick="window.changeUserRole('mom')" style="padding: 6px 10px; border: none; border-radius: 8px; font-size: 13px; font-weight: 900; cursor: pointer; transition: 0.2s; white-space: nowrap; ${currentRole === 'mom' ? 'background:var(--bg-card); color:#7F77DD; box-shadow:0 2px 6px rgba(0,0,0,0.05);' : 'background:transparent; color:#A3958A;'}">엄마</button>
                        <button onclick="window.changeUserRole('dad')" style="padding: 6px 10px; border: none; border-radius: 8px; font-size: 13px; font-weight: 900; cursor: pointer; transition: 0.2s; white-space: nowrap; ${currentRole === 'dad' ? 'background:var(--bg-card); color:#7F77DD; box-shadow:0 2px 6px rgba(0,0,0,0.05);' : 'background:transparent; color:#A3958A;'}">아빠</button>
                    </div>`}
                </div>
            </div>
            <!-- ⚠️ '내 역할' 에 '돌봄 화면' 이 엄마 · 아빠와 나란히 있었다. 역할이 아니라 이 폰을 도우미께 맡기는 일이라
                    엄마가 할머니 화면이 궁금해 눌렀다가 '나올 때 쓸 숫자 4자리' 창을 만났다. 따로 한 줄로, 무슨 일이 일어나는지 적는다 (빌드 254) -->
            ${roleLocked ? '' : `
            <div id="st-handover-row" ${currentRole === 'senior' ? '' : `onclick="window.changeUserRole('senior')"`} style="display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 18px 20px; margin-bottom: 12px; box-sizing: border-box; width: 100%;${currentRole === 'senior' ? '' : ' cursor: pointer;'}">
                <div style="min-width: 0;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">${currentRole === 'senior' ? '지금 돌봄 화면이에요' : '이 폰을 잠시 맡길 때'}</div>
                    <div style="font-size: 12px; font-weight: 600; color: var(--text-s); margin-top: 3px; line-height: 1.5; word-break: keep-all;">${currentRole === 'senior' ? '위에서 엄마나 아빠를 누르면 숫자 4자리를 묻고 돌아가요' : '할머니 · 시터께 이 폰을 맡기면 돌봄 화면으로 바뀌어요. 돌아올 땐 숫자 4자리를 물어봐요'}</div>
                </div>
                ${currentRole === 'senior' ? '' : '<div style="color: #A3958A; font-size: 12px; flex-shrink: 0;">›</div>'}
            </div>`}
                </div>
            </div>

            <div class="st-sec" data-sec="st-alarm" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">알림</div>
                <div id="st-alarm">
                ${pushDenied ? `
                <!-- ⚠️ 막혀 있을 때 세 칸이 '이 폰에서 알림이 막혀 있어요 · 눌러서 켜는 법 보기' 를 되풀이했다. 여기 한 번만 (빌드 254) -->
                <div id="st-alarm-blocked" onclick="window.__pushBlockedTap()" style="display: flex; align-items: center; gap: 12px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 16px 20px; margin-bottom: 12px; cursor: pointer; box-sizing: border-box; width: 100%;">
                    ${bnIco('bell', 26)}
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 14.5px; font-weight: 900; color: #B07A22;">이 폰에서 알림이 막혀 있어요</div>
                        <div style="font-size: 12px; font-weight: 600; color: var(--text-sub); margin-top: 2px; word-break: keep-all;">폰 설정에서 풀어야 아래 알림이 와요</div>
                    </div>
                    <div style="font-size: 12.5px; font-weight: 800; color: #B07A22; flex-shrink: 0;">켜는 법 ›</div>
                </div>` : ''}
                </div>
            </div>

            <!-- 화면 — 밤 화면 (빌드 236 · night.js). 다크모드 코드는 있었는데 켜는 길이 없었다 -->
            <div class="st-sec" data-sec="st-screen" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">화면</div>
                <div id="st-screen">
            <div id="st-night-card" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 16px 12px 16px 20px;">
                    <div style="min-width: 0; margin-right: auto;">
                        <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m); white-space: nowrap;">밤 화면</div>
                        <div style="font-size: 12px; font-weight: 600; color: var(--text-s); margin-top: 3px; word-break: keep-all;">${nightSub}</div>
                    </div>
                    <div style="display: flex; background: var(--bg-sub); border-radius: 10px; padding: 3px; border: 1px solid var(--border); flex-shrink: 0;">
                        ${nightBtn('off', '밝게')}${nightBtn('on', '어둡게')}${nightBtn('auto', '밤에만')}
                    </div>
                </div>
            </div>
                </div>
            </div>

            <!-- PLUS — 무료 개방 중엔 plusfree.js 의 칸이, 아니면 이 띠가 -->
            <div class="st-sec" data-sec="st-plus" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">PLUS</div>
                <div id="st-plus">
            ${(typeof window.isFreeOpen === 'function' && window.isFreeOpen()) ? '' : `
            <div id="st-plus-banner" onclick="window.showPaywall()" style="background: linear-gradient(135deg, #4A403A 0%, #3B322C 100%); border-radius: 16px; padding: 20px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.15); box-sizing: border-box; width: 100%; transition: 0.2s;">
                <div>
                    <div style="font-size: 13px; font-weight: 900; color: #A9A2EA; margin-bottom: 6px;">배냇함 PLUS</div>
                    <div style="font-size: 16px; font-weight: 900; color: #FFFFFF; line-height: 1.4; letter-spacing: -0.5px;">사진 · 목소리 무제한,<br>포토북과 이달의 배냇함까지</div>
                </div>
                <div style="width: 36px; height: 36px; background: rgba(255,255,255,0.1); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #FFFFFF; font-size: 18px; font-weight: 700;">›</div>
            </div>`}
                </div>
            </div>

            <!-- 기록 보관 — 내려받기(export.js) · 소아과 리포트(플레이 앱에선 숨긴다)
                 ⚠️ '기록 데이터 초기화' 는 뺐다 (부르는 코드가 없었고, 같이 쓰는 기록이라 짝꿍 것까지 지워진다). -->
            <div class="st-sec" data-sec="st-keep" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">기록 보관</div>
                <div id="st-keep">
            <div id="st-report-card" class="pl-hide" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                
                <!-- 🚨 gap 추가 & 텍스트 한 줄 고정 (white-space: nowrap) -->
                <div onclick="window.openPediatricianReport()" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; cursor: pointer; gap: 12px;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">소아과 진료 브리핑</div>
                    <div style="background: rgba(185,138,46,0.12); color: #B98A2E; padding: 4px 8px; border-radius: 6px; font-size: 10px; font-weight: 900; flex-shrink: 0; white-space: nowrap;">PLUS</div>
                </div>
            </div>

                </div>
            </div>

            <!-- 도움 · 약관 -->
            <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">도움 · 약관</div>
            <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                <div id="feedback-row" onclick="window.openFeedback && window.openFeedback()" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; border-bottom: 1px solid var(--border); cursor: pointer;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">의견 보내기</div>
                    <div style="color: #A3958A; font-size: 12px;">›</div>
                </div>
                <div onclick="window.open('https://www.instagram.com/baenaetham_official', '_blank')" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; border-bottom: 1px solid var(--border); cursor: pointer;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">인스타그램 DM 문의하기</div>
                    <div style="color: #A3958A; font-size: 12px;">›</div>
                </div>
                <div onclick="window.open('https://blog.naver.com/radiant_ly', '_blank')" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; border-bottom: 1px solid var(--border); cursor: pointer;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">배냇함 블로그 가기</div>
                    <div style="color: #A3958A; font-size: 12px;">›</div>
                </div>
                <div onclick="location.href='privacy.html'" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; border-bottom: 1px solid var(--border); cursor: pointer;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">개인정보 처리방침 및 약관</div>
                    <div style="color: #A3958A; font-size: 12px;">›</div>
                </div>
                <!-- ⚠️ '현재 버전 (터치)' · 'v1.0.0 최신' 이었다. (터치) 는 숨은 관리자 문을 두드려 보라는 말이 되고,
                        '최신' 은 확인도 안 하고 적은 말이다. -->
                <div onclick="window.handleSecretAdminClick()" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; cursor: default; -webkit-tap-highlight-color: transparent;">
                    <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">앱 버전</div>
                    <div style="font-size: 13.5px; font-weight: 800; color: var(--text-s);">${window.appBuildLabel ? window.appBuildLabel() : '1.0.0'}</div>
                </div>
            </div>

            ${(loggedIn || syncCode) ? `
            <div class="st-sec" data-sec="st-account" style="margin-bottom: 20px;">
                <div style="font-size: 13.5px; font-weight: 900; color: var(--text-s); margin-bottom: 12px;">계정</div>
                <div id="st-account">
                    <div style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box; width: 100%;">
                        ${loggedIn ? `
                        <div onclick="window.logoutKakao()" style="display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; cursor: pointer;${syncCode ? ' border-bottom: 1px solid var(--border);' : ''}">
                            <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">로그아웃</div>
                            <div style="color: #A3958A; font-size: 12px;">›</div>
                        </div>` : ''}
                        ${syncCode ? `
                        <div onclick="window.safeUnlinkFamilySync()" style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 20px; cursor: pointer;">
                            <div style="min-width: 0;">
                                <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m);">가족 연결 끊고 나가기</div>
                                <div style="font-size: 12px; font-weight: 600; color: var(--text-s); margin-top: 3px;">이 폰만 가족방에서 나가요. 누르면 한 번 더 물어봐요</div>
                            </div>
                            <div style="color: #A3958A; font-size: 12px;">›</div>
                        </div>` : ''}
                    </div>
                </div>
            </div>` : ''}

            <!-- 회원 탈퇴 — 계정 맨 끝, 작게.
                 ⚠️ '이름이 있나' 로 보여 줬는데, 이름은 로그인 전에도 '꿈이 엄마' 처럼 지어 부른다 (kakaoname.js) — 로그인 전에도 탈퇴 단추가 떴다 -->
            ${loggedIn ? `
                <div style="text-align: center; margin: 4px 0 40px;">
                    <button onclick="window.unlinkKakao()" style="background: none; border: none; color: #A3958A; font-size: 12px; font-weight: 700; text-decoration: underline; cursor: pointer;">
                        회원 탈퇴 (카카오 연결 끊기 및 데이터 삭제)
                    </button>
                    <!-- ⚠️ 계정 묶음 맨 위에 긴 영문 · 숫자 '계정 번호' 줄이 있었다. 문의할 때만 쓰는 것이라 여기 작게 (빌드 254) -->
                    ${myAccountId ? `<div onclick="window.copyMyAccountId()" style="margin-top: 12px; font-size: 11.5px; font-weight: 600; color: #A3958A; line-height: 1.5; cursor: pointer; word-break: break-all;">계정 번호 ${myAccountId} · 복사</div>` : ''}
                </div>
            ` : ''}

            <!-- ⚠️ 'Made with ♥ for our baby' 였다. 남의 앱 틀에서 흔히 보는 영어 꼬리말이라 우리 말로 -->
            <div style="text-align: center; color: var(--text-s); font-size: 11.5px; font-weight: 700; margin-bottom: 40px;">
                우리 아기를 위해 만들었어요
            </div>
        </div>
    `;
};

// ==========================================
// 🌟 역할 변경 기능 함수 (돌봄 도우미 모드)
// ==========================================
window.changeUserRole = function(role) {
    // 서버가 나를 viewer(돌봄 도우미)로 못 박아 뒀으면 스스로 못 푼다.
    // 이게 없으면 시터가 설정에서 '엄마'를 눌러 사생활을 다 본다.
    // 화면에서 가리는 건 잠금이 아니다. 서버가 정한 것만 잠금이다.
    if (localStorage.getItem('tosil_role_locked') === 'viewer' && role !== 'senior') {
        return window.showToast("돌봄 도우미 계정은 역할을 바꿀 수 없어요");
    }

    /* ⚠️ 여기서 '돌봄 화면' 을 PLUS 로 막고 있었다 (무료 개방이 끝나면 결제 안내가 떴다).
          설정의 PLUS 약속(plusfree.js)과 sitterplus.js 는 '돌봄 화면은 계속 무료' 라고 적어 두었다. 막지 않는다. */

    localStorage.setItem('user_role', role); 
    /* ⚠️ 설정을 먼저 다시 그리고 나서 화면 표시(mode-senior)를 바꿨다. 그래서 도우미 화면에서 엄마로 돌아오면
          '엄마 아빠 번호' 카드가 안 그려지고, 도우미로 갈 때는 남았다. 표시를 먼저 바꾸고 설정은 맨 끝에 그린다. */
    
    document.body.classList.remove('mode-dad', 'mode-senior');
    
    if (role === 'dad') {
        document.body.classList.add('mode-dad');
        window.showToast("아빠로 바꿨어요. 알림에 '아빠가' 로 이름이 붙어요");
    } else if (role === 'senior') {
        document.body.classList.add('mode-senior');
        // 🚨 워딩 교체: 조부모 -> 돌봄 도우미 안심 모드
        window.showToast("돌봄 화면으로 바꿨어요. 돌봄에 필요한 것만 크게 보여요");
        if(typeof window.switchTab === 'function') window.switchTab('home', document.getElementById('nav-home'));
    } else {
        window.showToast("엄마로 바꿨어요. 알림에 '엄마가' 로 이름이 붙어요");
    }

    window.applyCaregiverRestrictions(); // 사생활 차단 엔진 가동
    if(typeof window.renderSettingsTab === 'function') window.renderSettingsTab();   // 표시를 바꾼 뒤에 다시 그린다
    if(typeof window.renderHomeBatonList === 'function') window.renderHomeBatonList();

    if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    if(typeof window.renderDadQuests === 'function') window.renderDadQuests();
    if(typeof window.updateDadBriefing === 'function') window.updateDadBriefing();
    if(typeof window.renderHomeBatonList === 'function') window.renderHomeBatonList();
};

// ==========================================
// ⚡ 기저귀 퀵버튼 (시트 바로 열기) 엔진
// ==========================================
window.saveQuickBoth = function() {
    window.openTrackerSheet('diaper', null, '둘 다');
};

window.saveQuickPee = function() {
    window.openTrackerSheet('diaper', null, '소변');
};

window.saveQuickPoop = function() {
    window.openTrackerSheet('diaper', null, '대변');
};

// 지금 누른 게 '대변'인지 '둘 다'인지 기억해두는 메모장
window.currentPoopType = '대변'; 

window.openPoopAI = function(type) {
    window.currentPoopType = type; // 누른 버튼 종류 기억하기
    
    // 파트너님이 원래 만들어두신 AI 판독기 여는 함수 그대로 실행!
    if(typeof showPoopAI === 'function') {
        showPoopAI(); 
    }
};

// ==========================================
// 🔗 부부 연동 해지 기능 (좀비 코드 완벽 파기 패치)
// ==========================================
window.unlinkFamilySync = function() {
    window.showConfirm(
        "가족 연결을 끊을까요?<br><span style='font-size:12px; color:#A3958A; font-weight:600;'>끊으면 서로 기록이 더는 오가지 않아요. 다시 이으려면 초대를 새로 받아야 해요.</span>",
        async function() {
            /* ⚠️ 이 폰에서 코드만 지웠다. 서버 가족 명단(families)에는 그대로 남아서
                  · 나간 사람 폰으로 수유 · 바통 같은 가족 알림이 계속 갔고
                  · 새 폰이나 앱을 새로 깔면 '내 가족방 기억하기'(familyhome.js)가 그 방으로 다시 데려갔다 — 아직 그 방 사람이라서
                  (예전 '카카오 백업 지우기' 는 옛 문법이라 한 번도 돌지 않았다)
               명단에서 내 칸을 빼고, 내 문서(users)에 적어 둔 방도 지운다.
               돌봄 도우미도 스스로 나갈 수 있게 보안 규칙에 '(C) 나 혼자 나가기' 가 있어야 한다. */
            const code = localStorage.getItem("family_sync_code");
            const uid = (window.auth && window.auth.currentUser && window.auth.currentUser.uid) || localStorage.getItem('firebase_uid') || '';
            if (code && uid && window.db && window.doc && window.getDoc && window.updateDoc) {
                try {
                    const ref = window.doc(window.db, 'families', code);
                    const snap = await window.getDoc(ref);
                    const m = snap && snap.exists() ? (snap.data() || {}).members : null;
                    if (Array.isArray(m)) {
                        if (m.indexOf(uid) >= 0) await window.updateDoc(ref, { members: m.filter(x => x !== uid) });
                    } else if (m && Object.prototype.hasOwnProperty.call(m, uid)) {
                        const next = Object.assign({}, m);
                        delete next[uid];
                        await window.updateDoc(ref, { members: next });
                    }
                } catch (e) { console.warn("[가족 나가기] 명단에서 빼지 못했어요", e); }
                try {
                    const kid = localStorage.getItem('kakao_id') || uid;
                    if (window.setDoc) await window.setDoc(window.doc(window.db, 'users', String(kid)), { firebase_uid: uid, family_code: '' }, { merge: true });
                } catch (e) { console.warn("[가족 나가기] 내 문서 정리 실패", e); }
            }
            localStorage.removeItem("family_sync_code");
            localStorage.removeItem("tosil_home_saved");
            
            window.showToast("가족 연결을 끊었어요");
            
            // 3. 1초 뒤에 앱을 새로고침해서 완전 초기화된 상태로 만듦
            setTimeout(() => {
                location.reload();
            }, 1000);
        },
        "🔗", "연결 끊기", "#D32F2F", "해제"
    );
};
// ==========================================
// 🛡️ [가족 연동 해제 안전장치] 실수 방지용 3중 자물쇠
// ==========================================
/* ⚠️ 브라우저 기본 입력창(prompt)으로 '해제' 를 받은 뒤, 앱 창으로 '정말 해지할까요' 를 한 번 더 물었다.
      이제 앱 창 하나에서 '해제' 를 적어야 '연결 끊기' 가 눌린다 (unlinkFamilySync). */
window.safeUnlinkFamilySync = function() {
    if (typeof window.unlinkFamilySync === 'function') return window.unlinkFamilySync();
    localStorage.removeItem('family_sync_code');
    window.showToast("가족 연결을 끊었어요");
    window.renderSettingsTab();
};

// ==========================================
// 💡 수면시간 양방향 자동 계산 엔진 (시작~종료 <-> 시간/분)
// ==========================================

// 1. [시간 박스]를 건드렸을 때 -> [시간/분]을 알아서 쪼개서 계산
window.calcSleepFromTimes = function() {
    const startInput = document.getElementById('v-tracker-time');
    const endInput = document.getElementById('v-sleep-end-time');
    const amountInput = document.getElementById('v-sleep-amount');
    const hoursInput = document.getElementById('v-sleep-hours');
    const minsInput = document.getElementById('v-sleep-mins');

    if(!startInput || !endInput || !amountInput || !hoursInput || !minsInput) return;

    const [sH, sM] = startInput.value.split(':').map(Number);
    const [eH, eM] = endInput.value.split(':').map(Number);

    let startMins = sH * 60 + sM;
    let endMins = eH * 60 + eM;

    // 밤을 새서 종료 시간이 시작 시간보다 작다면 하루(1440분) 더해줌
    if (endMins < startMins) {
        endMins += 24 * 60; 
    }

    const diffMins = endMins - startMins;
    
    // 숨겨진 원본 분(min) 저장 & 시각적 분할
    amountInput.value = diffMins; 
    hoursInput.value = Math.floor(diffMins / 60);
    minsInput.value = diffMins % 60;
};

// 2. [시간 / 분 박스]를 직접 타이핑했을 때 -> [종료 시간]을 알아서 계산
window.calcEndTimeFromAmount = function() {
    const startInput = document.getElementById('v-tracker-time');
    const endInput = document.getElementById('v-sleep-end-time');
    const amountInput = document.getElementById('v-sleep-amount');
    const hoursInput = document.getElementById('v-sleep-hours');
    const minsInput = document.getElementById('v-sleep-mins');

    if(!startInput || !endInput || !amountInput || !hoursInput || !minsInput) return;

    const h = parseInt(hoursInput.value) || 0;
    const m = parseInt(minsInput.value) || 0;
    const totalMins = (h * 60) + m;
    
    // 숨겨진 원본 분(min) 저장
    amountInput.value = totalMins;

    const [sH, sM] = startInput.value.split(':').map(Number);
    let startMins = sH * 60 + sM;
    let endMins = startMins + totalMins;

    const eH = Math.floor(endMins / 60) % 24; 
    const eM = endMins % 60;

    endInput.value = `${String(eH).padStart(2,'0')}:${String(eM).padStart(2,'0')}`; 
};

// 3. [⏰ 방금 깼어요!] 버튼을 눌렀을 때
window.calcSleepToNow = function() {
    const endInput = document.getElementById('v-sleep-end-time');
    const hoursInput = document.getElementById('v-sleep-hours');
    const minsInput = document.getElementById('v-sleep-mins');
    if(!endInput) return;

    // 1. 종료 시간 박스에 '현재 시간' 세팅
    const now = new Date();
    endInput.value = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    
    // 2. 알아서 계산 돌려버리기!
    window.calcSleepFromTimes();
    
    // 3. 시각적 효과 (글씨 커졌다가 돌아옴)
    if(hoursInput) {
        hoursInput.style.transform = 'scale(1.2)';
        hoursInput.style.color = '#7F77DD';
        setTimeout(() => { hoursInput.style.transform = 'scale(1)'; hoursInput.style.color = 'var(--text-m)'; }, 300);
    }
    if(minsInput) {
        minsInput.style.transform = 'scale(1.2)';
        minsInput.style.color = '#7F77DD';
        setTimeout(() => { minsInput.style.transform = 'scale(1)'; minsInput.style.color = 'var(--text-m)'; }, 300);
    }

    window.showToast(`깬 시간을 지금으로 맞췄어요`);
};

// ==========================================
// 🍼 수유 퀵버튼 (타이핑 제로) 자동 입력 엔진 (보라색 애니메이션 💜)
// ==========================================

// 1. 고정 용량 셋팅 (예: 160ml)
window.setFeedAmount = function(amount) {
    const inputEl = document.getElementById('v-feed-amount');
    if(inputEl) {
        inputEl.value = amount;
        
        if (navigator.vibrate) navigator.vibrate(20); 
        
        // 🚨 시각적 피드백 색상 파란색 ➔ 보라색으로 변경!
        inputEl.style.transform = 'scale(1.2)';
        inputEl.style.color = 'var(--primary)';
        setTimeout(() => { 
            inputEl.style.transform = 'scale(1)'; 
            inputEl.style.color = 'var(--text-m)';
        }, 200);
    }
};

// 2. 미세 조절 (+10, -10)
window.adjustFeedAmount = function(change) {
    const inputEl = document.getElementById('v-feed-amount');
    if(inputEl) {
        /* ⚠️ 칸이 비어 있으면 흐린 글씨로 지난번 양(예: 160)이 보이는데, +10 을 누르면 170 이 아니라 10 이 됐다.
              비어 있을 땐 보이는 그 숫자에서 시작한다 */
        let currentVal = parseInt(inputEl.value) || parseInt(inputEl.placeholder) || 0;
        let newVal = currentVal + change;
        if(newVal < 0) newVal = 0; // 마이너스로 떨어지지 않게 방어
        
        inputEl.value = newVal;
        
        if (navigator.vibrate) navigator.vibrate(15);
        
        // 살짝 띠용~ 하는 효과
        inputEl.style.transform = 'scale(1.1)';
        setTimeout(() => { inputEl.style.transform = 'scale(1)'; }, 150);
    }
};

// ==========================================
// 🚀 [통합본] 온보딩 + 아빠 모드 + 경험치 + 브리핑 엔진
// ==========================================

// 1. 엄마/아빠 역할 선택 온보딩 팝업
window.showRoleOnboarding = function() {
    if(localStorage.getItem('user_role')) return;

    const overlay = document.createElement('div');
    overlay.id = 'role-onboarding-overlay';
    /* ⚠️ 9999 라서 첫 담기(99990) · 알림 묻는 창 아래에 깔렸다. 처음 깐 사람은 역할을 고르기 전에 스무 살 편지를 썼고,
          아빠가 쓴 편지가 '엄마가 쓰는 편지' 로 봉인됐다. 역할이 먼저다 (첫 담기는 이 창이 닫힐 때까지 기다린다 · firstfill.js).
          온보딩 화면(9999999)보다는 아래 — 로그인 전에는 안 보인다. */
    overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.6); z-index:100004; display:flex; align-items:center; justify-content:center; padding:20px; backdrop-filter:blur(5px);';

    overlay.innerHTML = `
        <div style="background:var(--bg-card, #fff); width:100%; max-width:340px; border-radius:24px; padding:30px 22px 22px; text-align:center; box-shadow:0 15px 35px rgba(0,0,0,0.12); animation: popIn 0.3s ease;">
            <div class="serif-display" style="font-size:22px; font-weight:700; color:var(--text-m, #4A413C); margin-bottom:8px;">이 폰은 누구 폰인가요?</div>
            <div style="font-size:13.5px; font-weight:600; color:var(--text-s, #A3958A); margin-bottom:22px; line-height:1.7;">알림과 문답에 '엄마가 · 아빠가'로 이름이 붙어요.<br>나중에 설정에서 바꿀 수 있어요.</div>
            <div style="display:flex; gap:10px;">
                <button data-r="mom" onclick="window.selectRoleOnboarding('mom')" style="flex:1; padding:20px 8px 16px; background:var(--bg-sub, #FBF8F3); border:1px solid var(--border, #EDE6DE); border-radius:16px; cursor:pointer; font-family:inherit; transition:opacity .2s, border-color .2s;">
                    <svg width="40" height="40" aria-hidden="true" style="display:block; margin:0 auto 6px; color:#5B4636;"><use href="#bn-mom"/></svg>
                    <div style="font-size:16px; font-weight:800; color:var(--text-m, #4A413C);">엄마</div>
                    <div class="ro-cap" style="font-size:11.5px; font-weight:700; color:var(--text-sub, #A3958A); margin-top:4px; min-height:15px;"></div>
                </button>
                <button data-r="dad" onclick="window.selectRoleOnboarding('dad')" style="flex:1; padding:20px 8px 16px; background:var(--bg-sub, #FBF8F3); border:1px solid var(--border, #EDE6DE); border-radius:16px; cursor:pointer; font-family:inherit; transition:opacity .2s, border-color .2s;">
                    <svg width="40" height="40" aria-hidden="true" style="display:block; margin:0 auto 6px; color:#5B4636;"><use href="#bn-dad"/></svg>
                    <div style="font-size:16px; font-weight:800; color:var(--text-m, #4A413C);">아빠</div>
                    <div class="ro-cap" style="font-size:11.5px; font-weight:700; color:var(--text-sub, #A3958A); margin-top:4px; min-height:15px;"></div>
                </button>
            </div>
            <div id="role-ob-foot" style="font-size:12px; font-weight:600; color:var(--text-sub, #A3958A); margin-top:16px; line-height:1.6;">할머니 · 시터 분은 엄마·아빠가 보낸<br>초대 링크로 들어오면 돼요.</div>
        </div>
        <style>
            @keyframes popIn { 0% { transform: scale(0.96); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        </style>
    `;
    document.body.appendChild(overlay);
    /* 빌드 323 — 가족방에 이미 있는 엄마 · 아빠 자리를 알려 준다.
       ⚠️ 엄마가 보낸 초대로 들어온 아빠가 '엄마' 를 누를 수 있었다. 그러면 문답 답이 같은 칸(엄마 답)에 들어가 서로 덮어쓰고,
          초대장에 실려 온 질문은 '이미 답했다' 로 보고 안 열렸다.
          초대장의 보낸 사람(tosil_join_from)을 먼저 쓰고, 가족 보관함(devices)에 적힌 다른 폰의 역할로 맞춘다 (rolelock.js) */
    const from0 = localStorage.getItem('tosil_join_from') || '';
    if (from0 === 'mom' || from0 === 'dad') window.__markTakenRole(from0, true);
    if (localStorage.getItem('firebase_uid') && localStorage.getItem('family_sync_code') && typeof window.__otherParentRole === 'function') {
        window.__otherParentRole().then((r) => { if (r) window.__markTakenRole(r, false); }).catch(() => {});
    }
};
window.__markTakenRole = function (r, invited) {
    const ov = document.getElementById('role-onboarding-overlay');
    if (!ov || ov.getAttribute('data-asking')) return;
    ov.setAttribute('data-taken', r);
    const word = r === 'dad' ? '아빠' : '엄마';
    ov.querySelectorAll('button[data-r]').forEach((b) => {
        const cap = b.querySelector('.ro-cap');
        if (b.getAttribute('data-r') === r) {
            if (cap) cap.textContent = invited ? '초대장을 보낸 분' : '이미 들어와 있어요';
            b.style.opacity = '0.62';
        } else {
            if (cap) cap.textContent = '';
            b.style.opacity = '1';
            b.style.borderColor = '#7F77DD';
        }
    });
    const foot = document.getElementById('role-ob-foot');
    if (foot && localStorage.getItem('tosil_joined_at')) foot.innerHTML = word + '가 보낸 초대장으로 들어왔어요.';
};

window.selectRoleOnboarding = function(role, sure) {
    // 서버가 돌봄 도우미로 정한 폰이면 엄마 · 아빠를 고를 수 없다
    if (localStorage.getItem('tosil_role_locked') === 'viewer') role = 'senior';
    /* 빌드 323 — 가족방에 이미 있는 자리를 골랐다 → 한 번 묻는다 (같은 사람의 두 번째 폰일 수도 있다) */
    const ov0 = document.getElementById('role-onboarding-overlay');
    if (!sure && ov0 && (role === 'mom' || role === 'dad') && ov0.getAttribute('data-taken') === role) {
        const word = role === 'dad' ? '아빠' : '엄마', other = role === 'dad' ? 'mom' : 'dad', oword = role === 'dad' ? '엄마' : '아빠';
        const card = ov0.firstElementChild;
        ov0.setAttribute('data-asking', '1');
        if (card) card.innerHTML =
            '<div class="serif-display" style="font-size:21px; font-weight:700; color:var(--text-m, #4A413C); line-height:1.45; margin-bottom:10px; word-break:keep-all;">' + word + '는 가족방에<br>이미 있어요</div>' +
            '<div style="font-size:13.5px; font-weight:600; color:var(--text-sub, #8A7F76); line-height:1.7; margin-bottom:20px; word-break:keep-all;">' +
                '둘 다 ' + word + '로 고르면 문답 답이 한 칸에 겹쳐서 서로의 답을 덮어써요. 이 폰이 ' + oword + ' 폰이면 ' + oword + '를 골라 주세요.</div>' +
            '<button onclick="window.selectRoleOnboarding(\'' + other + '\')" style="display:block; width:100%; padding:16px; border:none; border-radius:14px; background:#4A413C; color:#FFFFFF; font-family:inherit; font-size:15.5px; font-weight:900; cursor:pointer;">' + oword + ' 폰이에요</button>' +
            '<button onclick="window.selectRoleOnboarding(\'' + role + '\', true)" style="display:block; width:100%; margin-top:8px; padding:13px; border:none; background:none; font-family:inherit; font-size:13.5px; font-weight:800; color:var(--text-sub, #8A7F76); cursor:pointer;">' + word + ' 폰이 맞아요</button>';
        return;
    }
    localStorage.setItem('user_role', role);
    const overlay = document.getElementById('role-onboarding-overlay');
    if(overlay) overlay.remove();
    
    /* ⚠️ 처음 고르는 순간엔 바로 '첫 담기' 화면이 뜬다. 그 위에 '엄마로 시작할게요' 알림이 2초쯤 떠서
          '첫 담기 시작하기' 단추를 가렸다. 첫 담기가 뜰 때는 알림을 띄우지 않는다 (화면이 바뀌는 게 알림이다) */
    const quiet = typeof window.firstFillPending === 'function' && window.firstFillPending();
    if (role === 'dad') {
        document.body.classList.add('mode-dad');
        if (!quiet) window.showToast("아빠로 시작할게요");
    } else {
        document.body.classList.remove('mode-dad');
        if (!quiet) window.showToast("엄마로 시작할게요");
    }
    
    if(typeof window.renderSettingsTab === 'function') window.renderSettingsTab();
    if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    if(typeof window.renderDadQuests === 'function') window.renderDadQuests();
    // 빌드 317 — 초대받아 들어온 폰: 역할을 고르면 초대장에 실려 온 질문을 바로 연다 (partnercard.js)
    if (typeof window.refreshPartnerCard === 'function') setTimeout(window.refreshPartnerCard, 600);
};
setTimeout(window.showRoleOnboarding, 500);

// 2. 통합 경험치(EXP) 엔진
window.getMateLevelInfo = function() {
    let totalExp = parseInt(localStorage.getItem('tosil_mate_exp') || '0');
    let level = Math.floor(totalExp / 100) + 1;
    let currentLevelExp = totalExp % 100; 
    let percent = currentLevelExp; 

    // 하드코딩된 헥스코드를 모두 CSS 변수로 교체 (깜빡임 차단)
    let title = "👶 신입 육아 요원"; let color = "var(--text-sub)";
    if (level >= 10) { title = "👑 육아의 신"; color = "var(--accent)"; }
    else if (level >= 7) { title = "💎 베테랑 요원"; color = "var(--primary)"; }
    else if (level >= 4) { title = "⚔️ 정예 요원"; color = "var(--primary)"; }
    else if (level >= 2) { title = "🛡️ 일병 아빠"; color = "var(--accent)"; }

    return { totalExp, level, currentLevelExp, percent, title, color };
};

window.updateMateExp = function(amount) {
    let currentExp = parseInt(localStorage.getItem('tosil_mate_exp') || '0');
    currentExp += amount;
    if (currentExp < 0) currentExp = 0; 
    localStorage.setItem('tosil_mate_exp', currentExp);
    
    if(typeof window.renderDadQuests === 'function') window.renderDadQuests();
    if(typeof window.updateDadBriefing === 'function') window.updateDadBriefing();
};

// 3. 아빠 모드: 메인 대시보드 렌더링 (비상사태 DEFCON 패치 + 모바일 1줄 UI 완벽 대응)
window.renderDadQuests = function() {
    const role = localStorage.getItem('user_role');
    const container = document.getElementById('dad-quest-container');
    if(!container) return;

    if (role !== 'dad') {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'block';

    let isCollapsed = localStorage.getItem('tosil_dad_dashboard_collapsed') === 'true';
    const levelInfo = window.getMateLevelInfo();

    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    let feverRecords = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    
    const now = new Date().getTime();
    const startOfToday = new Date().setHours(0,0,0,0);
    let todayEvents = 0; 
    let lastFeed = null; let lastDiaper = null; let lastSleep = null;

    const todayFever = feverRecords.find(r => r.timestamp >= startOfToday && r.temp >= 37.5);
    
    const savedDateForDad = localStorage.getItem('tosil_startDate');
    let dadBabyDays = 100;
    if (savedDateForDad) dadBabyDays = Math.floor((now - window.parseLocalDate(savedDateForDad).getTime()) / (1000 * 60 * 60 * 24));
    if (savedDateForDad && window.BabyAge && window.BabyAge.on()) dadBabyDays -= window.BabyAge.early();
    const minFormulaDad = dadBabyDays <= 30 ? 10 : (dadBabyDays <= 100 ? 20 : 40);
    const minBreastDad = dadBabyDays <= 30 ? 2 : (dadBabyDays <= 100 ? 3 : 5);
    
    records.forEach(r => {
        if(r.timestamp >= startOfToday) todayEvents++;
        
        if(!lastFeed && r.type === 'feed') {
            if (r.subType === '이유식') lastFeed = r;
            else {
                const amt = parseInt(r.amount) || 0;
                if (r.subType === '모유' && amt >= minBreastDad) lastFeed = r;
                else if (r.subType !== '모유' && amt >= minFormulaDad) lastFeed = r;
            }
        }
        if(!lastDiaper && r.type === 'diaper') lastDiaper = r;
        if(!lastSleep && r.type === 'sleep') lastSleep = r;
    });

    let momHpText = ""; let momHpColor = "";
    
    if (todayFever) {
        /* ⚠️ '🚨 멘탈 붕괴 직전 (아기가 아파요 칼퇴 요망)' · '지침 😮‍💨 (따뜻한 말 한마디 필수)' 였다.
              제목이 '오늘 이것만 해도 충분해요' 인데 상태만 말하고 할 일을 말하지 않았다. */
        momHpText = "아기가 열이 나요. 오늘은 일찍 들어가서 밤을 같이 봐 주세요"; momHpColor = "var(--danger, #EF4444)";
    } else if (todayEvents >= 15) { 
        momHpText = "오늘 기록이 많았어요. 들어가면 30분이라도 혼자 쉴 시간을 드려 주세요"; momHpColor = "var(--danger, #EF4444)"; 
    } else if (todayEvents >= 8) { 
        momHpText = "바쁜 하루였어요. 들어가서 수고했다고 한마디 해 주세요"; momHpColor = "var(--accent, #B98A2E)"; 
    } else { 
        momHpText = "들어가면 한 번은 육아를 바꿔 맡아 주세요"; momHpColor = "var(--success, #B98A2E)"; 
    }

    const isHeroToday = localStorage.getItem('tosil_hero_mode_date') === new Date().toDateString();

    // 평상시 바탕/경고톤 역시 CSS 변수로 강제 고정하여 theme.js의 개입을 원천 차단!
    const boardBg = todayFever ? 'rgba(239, 68, 68, 0.05)' : 'var(--bg-card)';
    const boardShadow = todayFever ? '0 4px 16px rgba(239,68,68,0.12)' : '0 2px 8px rgba(0,0,0,0.04)';
    const boardBorder = todayFever ? '1px solid var(--danger, #EF4444)' : '1px solid var(--border)';
    const txtMain = todayFever ? 'var(--danger, #EF4444)' : 'var(--text-m)';
    const txtSub  = todayFever ? 'var(--danger, #EF4444)' : 'var(--text-s)';

    let html = `
        <div style="background: ${boardBg}; border: ${boardBorder}; border-radius: 20px; padding: 20px; color: ${txtMain}; box-shadow: ${boardShadow}; position: relative; margin-bottom: 16px; transition: 0.3s;">
            
            <div onclick="window.toggleDadDashboard()" style="display: flex; justify-content: space-between; align-items: center; gap: 12px; cursor: pointer; position: relative; z-index: 2;">
                <div style="flex: 1; min-width: 0; text-align: left;">
                    <div style="font-size: 12px; color: ${txtSub}; font-weight: 800; margin-bottom: 6px;">${todayFever ? '🚨 비상사태 발령' : '👨‍🍼 아빠 작전 상황판'}</div>
                    <div style="font-size: 16px; font-weight: 900; color: ${txtMain}; line-height: 1.3; word-break: keep-all; letter-spacing: -0.5px;">
                         Lv.${levelInfo.level} <span style="color: ${todayFever ? 'var(--danger, #EF4444)' : levelInfo.color};">${levelInfo.title}</span>
                    </div>
                </div>
                
                <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                    <div style="font-size: 12px; font-weight: 900; color: var(--accent, #B98A2E); background: rgba(185, 138, 46, 0.15); border: 1px solid rgba(185, 138, 46, 0.2); padding: 6px 10px; border-radius: 12px; white-space: nowrap;">
                        ${levelInfo.totalExp} EXP
                    </div>
                    <div style="width: 28px; height: 28px; background: var(--bg-sub); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; color: ${txtSub}; transform: rotate(${isCollapsed ? '180deg' : '0deg'}); transition: transform 0.3s;">
                        ▲
                    </div>
                </div>
            </div>
    `;

    if (!isCollapsed) {
        html += `
            <div style="margin-top: 16px; margin-bottom: 24px;">
                 <div style="background: var(--bg-sub); height: 10px; border-radius: 5px; overflow: hidden;">
                    <div style="width: ${levelInfo.percent}%; height: 100%; background: ${todayFever ? 'var(--danger, #EF4444)' : levelInfo.color}; border-radius: 5px; transition: width 0.5s;"></div>
                </div>
                <div style="text-align: right; font-size: 11px; color: ${txtSub}; margin-top: 6px;">다음 승급까지 ${100 - levelInfo.currentLevelExp} EXP</div>
            </div>
            
            ${todayFever ? `
                <div style="background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 12px; margin-bottom: 16px; font-size: 13px; font-weight: 800; color: #FECACA; text-align: center; animation: pulseSOS 1.5s infinite;">
                    현재 아기 체온 ${todayFever.temp}℃ 집에 갈 때 해열제 사갈지 꼭 물어보세요
                </div>
            ` : ''}

            <div style="background: var(--bg-main); border-radius: 16px; padding: 16px; margin-bottom: 20px; border: 1px solid var(--border);">
                <div style="font-size: 12px; font-weight: 800; color: ${txtSub}; margin-bottom: 6px;">💬 오늘 이것만 해도 충분해요</div>
                <div style="font-size: 14px; font-weight: 800; color: ${momHpColor}; line-height:1.5; word-break:keep-all;">${momHpText}</div>
            </div>
            ${isHeroToday ? `
                <div style="text-align:center; padding:16px; background:rgba(185, 138, 46, 0.15); border-radius:16px; border:1px solid rgba(185, 138, 46, 0.3);">
                    <div style="font-size:24px; margin-bottom:4px;">👨‍🍼</div>
                    <div style="font-size:14px; font-weight:900; color:var(--accent, #B98A2E);">오늘의 메인 육아 참전 완료</div>
                </div>
            ` : `
                <button onclick="window.activateHeroMode()" style="width:100%; padding:16px 10px; border-radius:16px; background:${todayFever ? 'var(--danger, #EF4444)' : 'var(--primary, #7F77DD)'}; color:var(--bg-main, #fff); font-size:14.5px; font-weight:900; border:none; cursor:pointer; box-shadow:0 4px 15px rgba(${todayFever ? '239,68,68' : '127,119,221'},0.4); display:flex; align-items:center; justify-content:center; gap:6px; letter-spacing:-0.5px; white-space:nowrap;">
                    <span>👨‍🍼</span> ${todayFever ? '긴급 투입 당장 퇴근하겠습니다' : '퇴근 완료 이제 내가 전담할게'}
                </button>
            `}
        `;
    }
    html += `</div>`;
    container.innerHTML = html;
};

window.toggleDadDashboard = function() {
    let isCollapsed = localStorage.getItem('tosil_dad_dashboard_collapsed') === 'true';
    localStorage.setItem('tosil_dad_dashboard_collapsed', !isCollapsed);
    window.renderDadQuests();
};

window.activateHeroMode = function() {
    localStorage.setItem('tosil_hero_mode_date', new Date().toDateString());
    if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
    if (typeof window.showToast === 'function') window.showToast("오늘은 아빠가 맡을게요. 엄마는 쉬어요");
    
    window.updateMateExp(50);
    window.renderDadQuests();
    if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
};

// 👨‍👩‍👦 아빠 모드: 상단 브리핑 (니치 카피라이팅 + 미션 완료 상태 유지)
window.updateDadBriefing = function() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    let todayFormulaAmt = 0; let todayBreastMins = 0; let todayFoodAmt = 0; 
    let todayFeedCount = 0; let todayDiaperCount = 0; let todaySleepCount = 0;
    let todayPumpAmt = 0;   // 젖병 양 중 유축한 모유
    
    let lastFeed = null; let lastDiaper = null; let lastSleep = null;

    records.forEach(r => {
        if(r.timestamp >= startOfToday) {
            if(r.type === 'feed' || r.type === '수유') {
                let amt = parseInt(String(r.amount || '0').replace(/[^0-9]/g, ''));
                if (r.subType === '모유') todayBreastMins += amt;
                else if (r.subType === '이유식') todayFoodAmt += amt;
                else { todayFormulaAmt += amt; if (r.subType === '유축') todayPumpAmt += amt; }
                
                todayFeedCount++;
                
                // 🍼 [월령 맞춤형] 아빠 1순위 미션 생후 일수 계산
                const briefDate = localStorage.getItem('tosil_startDate');
                let briefDays = 100;
                if (briefDate) briefDays = Math.floor((now.getTime() - window.parseLocalDate(briefDate).getTime()) / (1000 * 60 * 60 * 24));
                if (briefDate && window.BabyAge && window.BabyAge.on()) briefDays -= window.BabyAge.early();
                const minF = briefDays <= 30 ? 10 : (briefDays <= 100 ? 20 : 40);
                const minB = briefDays <= 30 ? 2 : (briefDays <= 100 ? 3 : 5);

                // 아빠 모드 — 1순위 미션 브리핑 월령 맞춤형!
                if(!lastFeed || r.timestamp > lastFeed.timestamp) {
                    if (r.subType === '이유식') lastFeed = r;
                    else if (r.subType === '모유' && amt >= minB) lastFeed = r;
                    else if (r.subType !== '모유' && amt >= minF) lastFeed = r;
                }
            } else if (r.type === 'diaper' || r.type === '기저귀') {
                todayDiaperCount++;
                if(!lastDiaper || r.timestamp > lastDiaper.timestamp) lastDiaper = r;
            } else if (r.type === 'sleep' || r.type === '수면') {
                todaySleepCount++;
                if(!lastSleep || r.timestamp > lastSleep.timestamp) lastSleep = r;
            }
        }
    });

    const feedEl = document.getElementById('dad-brief-feed');
    const diaperEl = document.getElementById('dad-brief-diaper');
    const sleepEl = document.getElementById('dad-brief-sleep');
    
    if(feedEl) {
        let texts = [];
        if(todayFormulaAmt - todayPumpAmt > 0) texts.push(`분유 ${todayFormulaAmt - todayPumpAmt}ml`);
        if(todayPumpAmt > 0) texts.push(`유축 ${todayPumpAmt}ml`);
        if(todayFoodAmt > 0) texts.push(`이유식 ${todayFoodAmt}g`);
        if(todayBreastMins > 0) texts.push(`모유 ${todayBreastMins}분`);
        
        if(texts.length === 0) {
            feedEl.innerText = '0 ml';
        } else if(texts.length === 1) {
            feedEl.innerText = texts[0];
        } else {
            // 여러 개일 땐 좁은 폰 화면에서 안 깨지게 작은 폰트로 세로 정렬
            feedEl.innerHTML = `<div style="font-size:11.5px; line-height:1.3; margin-top:2px;">${texts.join('<br>')}</div>`;
        }
    }
    
    if(diaperEl) diaperEl.innerText = todayDiaperCount > 0 ? `${todayDiaperCount} 회` : '0 회';
    if(sleepEl) sleepEl.innerText = todaySleepCount > 0 ? `${todaySleepCount} 번` : '0 번';

    const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
    const nameEl = document.getElementById('dad-brief-name');
    if(nameEl) nameEl.innerText = babyName;

    // ==========================================
    // 💡 1. 초압축 카피라이팅: 아내 HP 편
    // ==========================================
    let hpBg = "var(--success, #B98A2E)"; 
    let hpMsg = "가서 아기랑 30분만 놀아주면 충분해요 🌿";
    const totalLabor = todayFeedCount + todayDiaperCount; 
    if (totalLabor >= 12 || todayDiaperCount >= 7) {
        hpBg = "var(--danger, #D32F2F)"; 
        hpMsg = "오늘 많이 바빴어요. 1시간만 봐주면 충분 🛋️"; 
    } else if (totalLabor >= 8 || todayFeedCount >= 5) {
        hpBg = "var(--accent, #B98A2E)"; 
        hpMsg = "평범하게 바쁜 하루. 커피 한 잔 어때요 ☕"; 
    }

    // ==========================================
    // 💡 2. 초압축 카피라이팅: 1순위 미션 편 (감성 & 1줄 강제 고정)
    // ==========================================
    let missionBg = "var(--primary, #7F77DD)"; 
    let missionMsg = "";
    
    let sleepStartTime = localStorage.getItem('tosil_sleep_start');
    
    if (sleepStartTime && lastSleep && lastSleep.amount > 0) {
        const sleepEndTime = lastSleep.timestamp + (lastSleep.amount * 60000);
        if (sleepEndTime > parseInt(sleepStartTime)) {
            localStorage.removeItem('tosil_sleep_start');
            localStorage.removeItem('tosil_sleep_type');
            sleepStartTime = null;
        }
    }
    const isSleeping = sleepStartTime || (lastSleep && lastSleep.amount === 0);

    if (isSleeping) {
        missionBg = "var(--primary, #7F77DD)"; 
        missionMsg = "쉿 아기 꿀잠 중, 까치발 입장 "; 
    } else {
        const nowTime = now.getTime();
        let feedDiffMins = lastFeed ? Math.floor((nowTime - lastFeed.timestamp) / 60000) : 0;
        let diaperDiffMins = lastDiaper ? Math.floor((nowTime - lastDiaper.timestamp) / 60000) : 0;
        const feedInterval = (function (v) { v = parseInt(v, 10); return isNaN(v) ? 180 : v; })(localStorage.getItem('tosil_feed_interval'));   // 0 = 끔

        if (feedInterval > 0 && lastFeed && feedDiffMins >= feedInterval - 30) {
            missionBg = "var(--primary, #7F77DD)"; 
            missionMsg = "옷 벗기 전, 젖병부터 세팅하기 "; 
        } else if (lastDiaper && diaperDiffMins >= 180) {
            missionBg = "var(--danger, #D32F2F)"; 
            missionMsg = "현관문 열자마자 기저귀 갈아주기 "; 
        } else {
            missionBg = "var(--accent, #B98A2E)"; 
            
            // 🔥 감성 한 스푼 넣은 초압축 1줄 평화 미션!
            const fallbackMissions = [
                "아내를 위해 밀린 설거지 돕기 ", 
                "고생한 아내 푹 쉬게 해주기 ", 
                "센스있게 집안 쓰레기통 비우기 " 
            ];
            const dayIndex = new Date().getDate() % fallbackMissions.length;
            missionMsg = fallbackMissions[dayIndex];
        }
    }

    // ==========================================
    // 💡 3. 미션 완료 상태 체크 (새로고침 방어 로직)
    // ==========================================
    let isCleared = false;
    try {
        const clearedData = JSON.parse(localStorage.getItem('tosil_cleared_mission'));
        if (clearedData && clearedData.text === missionMsg && (Date.now() - clearedData.timestamp < 7200000)) {
            isCleared = true;
        }
    } catch(e) {}

    const msgEl = document.getElementById('dad-brief-msg'); 
    
    if(msgEl) {
        const parentDiv = msgEl.parentElement;
        parentDiv.style.background = "var(--bg-card)";
        parentDiv.style.border = "1px solid var(--border)";
        parentDiv.style.borderRadius = "20px";
        parentDiv.style.padding = "20px";
        parentDiv.style.flexDirection = "column"; 
        parentDiv.style.alignItems = "stretch"; 
        parentDiv.style.gap = "0"; 
        parentDiv.style.boxShadow = "0 4px 16px rgba(0,0,0,0.03)"; 

        const actionButtonHtml = isCleared 
            ? `<button disabled style="background: var(--bg-sub); border: 1px solid var(--border); color: var(--text-s); padding: 10px 16px; border-radius: 12px; font-size: 13px; font-weight: 900; cursor: not-allowed; flex-shrink: 0;">완수</button>`
            : `<button onclick="window.completeTopMission(this, '${missionMsg.replace(/'/g, "\\'")}')" style="background: var(--text-m); color: var(--bg-main); border: none; padding: 10px 16px; border-radius: 12px; font-size: 13px; font-weight: 900; cursor: pointer; flex-shrink: 0; box-shadow: 0 4px 10px rgba(0,0,0,0.1); transition: 0.2s;">완료하기</button>`;

        parentDiv.innerHTML = `
            <!-- 아내 상태 영역 -->
            <div style="padding-bottom: 16px; border-bottom: 1px solid var(--border);">
                <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
                    <div style="width: 8px; height: 8px; border-radius: 50%; background: ${hpBg};"></div>
                    <div style="font-size: 12px; font-weight: 800; color: var(--text-s);">아내 상태</div>
                </div>
                <div style="font-size: 14px; font-weight: 800; color: var(--text-m); line-height: 1.5; word-break: keep-all; padding-left: 14px;">
                    ${hpMsg}
                </div>
            </div>
            
            <!-- 1순위 미션 영역 -->
            <div style="padding-top: 16px; display: flex; justify-content: space-between; align-items: flex-end; gap: 12px;">
                <div style="flex: 1; min-width: 0;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
                        <div style="width: 8px; height: 8px; border-radius: 50%; background: ${missionBg};"></div>
                        <div style="font-size: 12px; font-weight: 800; color: var(--text-s);">지금 하면 좋은 것</div>
                    </div>
                    <div style="font-size: 14px; font-weight: 800; color: var(--text-m); line-height: 1.5; word-break: keep-all; padding-left: 14px;">
                        ${missionMsg}
                    </div>
                </div>
                <div style="flex-shrink: 0;">
                    ${actionButtonHtml}
                </div>
            </div>
            
            <!-- 🚨 다음번 갱신을 위해 투명한 닻(hook)을 다시 심어줍니다! -->
            <span id="dad-brief-msg" style="display:none;"></span>
        `;
    }
}; // 🚨 여기가 window.updateDadBriefing 함수를 끝내는 진짜 괄호입니다 절대 지워지면 안 됩니다


// ==========================================
// 💌 2. 아빠 모드: 홈 화면용 바통터치 리스트 렌더링 (1줄 짤림 방지 + 이모지 완전 삭제)
// ==========================================
window.renderHomeBatonList = function() {
    const container = document.getElementById('home-dad-baton-list');
    if (!container) return;
    
    let records = JSON.parse(localStorage.getItem('tosil_baton_records')) || [];
       // 홈은 "짝이 나에게 부탁한 것"만 보여준다.
    // 내가 보낸 건 툴박스 미션보드에서 확인·취소하면 된다.
    const myUid = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid
                : (localStorage.getItem('firebase_uid') || '');

    let activeRecords = records.filter(r =>
        (r.status === 'requested' || r.status === 'accepted') &&
        (!r.by || r.by !== myUid) &&    // by 가 없는 옛날 기록은 그대로 보여준다
        !window.batonStale(r)           // 하루 지난 '이제 내가 볼게요' 는 내린다 (빌드 331)
    );

    /* 이 칸은 아빠 화면에만 있었다(엄마가 부탁하고 아빠가 받는 모양). 이제 아빠도 '아내한테 장볼 거' 를 보낸다.
       엄마 폰도 받은 부탁이 있을 때만 이 칸을 연다 (없으면 엄마 홈에는 안 보인다). */
    const block = container.closest('.show-on-dad-block');
    if (block) {
        const senior = document.body.classList.contains('mode-senior') || localStorage.getItem('user_role') === 'senior';
        if (activeRecords.length && !senior) block.style.setProperty('display', 'block', 'important');
        else block.style.removeProperty('display');
    }

    if (activeRecords.length === 0) {
        container.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 34px 20px; background: var(--bg-card); border-radius: 20px; border: 1px solid var(--border); box-shadow: 0 4px 16px rgba(0,0,0,0.04); text-align: center;">
                <div style="font-size: 30px; margin-bottom: 10px;">\u2615</div>
                <div style="font-size: 14.5px; font-weight: 800; color: var(--text-m); margin-bottom: 5px;">지금은 쉬셔도 돼요</div>
                <div style="font-size: 12.5px; font-weight: 600; color: var(--text-s); line-height: 1.7;">부탁이 오면 여기에 떠요</div>
            </div>`;
        return;
    }

    /* ⚠️ 여기가 '부탁이 도착한 순간' 의 얼굴이다.
          빈 카드는 곱게 만들어놓고 정작 부탁이 오면 옛 화면으로 돌아가 있었다.
          부탁이 온 순간이 이 기능의 전부인데 거기가 제일 안 예뻤다.

          말투도 바꾼다.
            요청중 / 미션접수 / 거절 / 해결완료   ← 회사에서 쓰는 말
            기다리고 있어요 / 제가 갈게요 ...      ← 부부 사이의 말

          ⚠️ 색은 rgb() 로 적는다. theme.js 가 #hex 를 찾아 갈아끼우기 때문에
             hex 로 쓰면 이 카드만 다른 색으로 덧칠된다. */

    var PURPLE = 'rgb(127, 119, 221)';
    var CREAM  = 'rgb(251, 248, 243)';

    /* 장보기 부탁(이유식 큐레이터에서 보낸 것)은 마트에서 그대로 보게 한 줄씩 — 메모(기름 적은 부위 …)까지 */
    function bodyOf(r) {
        var esc = window.escapeHTML;
        if (r.kind === 'shop' && Array.isArray(r.items) && r.items.length) {
            return '\uD83D\uDED2 장 볼 거 ' + r.items.length + '가지' +
                '<div style="margin-top:8px; font-size:14px; font-weight:700; line-height:1.75; color:var(--text-s); letter-spacing:-0.2px;">' +
                r.items.map(function (it) { return '· ' + esc(String(it)); }).join('<br>') + '</div>';
        }
        return esc(String(r.text || ''));
    }

    let html = '';
    activeRecords.forEach(r => {

        var waiting = (r.status === 'requested');
        var take = window.batonIsTake(r);          // '이제 내가 볼게요' — 부탁이 아니라 알림 (빌드 331)
        var sid = /^[\w-]+$/.test(String(r.id || '')) ? r.id : '';
        var who = (r.byRole === '아빠' || r.byRole === '엄마') ? r.byRole + '가 ' : '';
        var when = '<b style="color:' + PURPLE + ' !important;">' + window.escapeHTML(window.batonWhen(r)) + '</b>';   // 어제 보낸 것은 '어제 17:50'

        // 머리말 — 지금 이 부탁이 어떤 상태인지를 사람 말로
        var head = take ? '\uD83D\uDE4C ' + who + when + '에 보낸 소식'
            : waiting ? '\uD83D\uDC8C ' + who + when + '에 보낸 부탁'
            : '\uD83E\uDD1D 제가 맡았어요';

        // 약속한 것
        var cleanReward = r.reward ? r.reward.replace(/[\u2728\uD83C\uDF81]/g, '').trim() : '';
        var rewardHtml = (cleanReward && cleanReward !== '없음')
            ? '<div style="margin-top:12px; padding:10px 12px; background:' + CREAM + ' !important; ' +
                  'border-radius:12px; font-size:12.5px; font-weight:700; ' +
                  'color:rgb(160, 119, 34) !important; word-break:keep-all;">' +
                  '\uD83E\uDD1E 끝내면 약속한 것 · ' + window.escapeHTML(cleanReward) + '</div>'
            : '';

        // 버튼 — 눌렀을 때 무슨 일이 일어나는지를 그대로 적는다
        var mainBtn = take
            ? '<button onclick="thankBaton(\'' + sid + '\')" ' +
                  'style="flex:1; padding:15px; background:' + PURPLE + ' !important; color:#FFF !important; ' +
                  'border:none; border-radius:14px; font-size:14px; font-weight:800; cursor:pointer; ' +
                  'box-shadow:0 4px 14px rgba(127,119,221,0.32);">고마워요</button>'
            : waiting
            ? '<button onclick="acceptBaton(\'' + sid + '\')" ' +
                  'style="flex:1; padding:15px; background:' + PURPLE + ' !important; color:#FFF !important; ' +
                  'border:none; border-radius:14px; font-size:14px; font-weight:800; cursor:pointer; ' +
                  'box-shadow:0 4px 14px rgba(127,119,221,0.32);">제가 갈게요</button>'
            : '<button onclick="completeBaton(\'' + sid + '\'); if(window.updateDadBriefing) window.updateDadBriefing();" ' +
                  'style="flex:1; padding:15px; background:rgb(160, 119, 34) !important; color:#FFF !important; ' +
                  'border:none; border-radius:14px; font-size:14px; font-weight:800; cursor:pointer; ' +
                  'box-shadow:0 4px 14px rgba(160,119,34,0.28);">다 했어요</button>';

        // 거절은 '거절' 이라고 적지 않는다. 못 하는 날도 있는 거다.
        var subBtn = (waiting && !take)
            ? '<button onclick="cancelBaton(\'' + sid + '\')" ' +
                  'style="padding:15px 16px; background:transparent; color:rgb(163, 149, 138) !important; ' +
                  'border:1px solid var(--border) !important; border-radius:14px; ' +
                  'font-size:13px; font-weight:700; cursor:pointer; flex-shrink:0; ' +
                  'word-break:keep-all;">지금은 어려워요</button>'
            : '';

        html +=
        '<div style="background:var(--bg-card); border:1px solid var(--border) !important; ' +
             'border-radius:20px; padding:18px 18px 16px; margin-bottom:12px; ' +
             'box-shadow:0 4px 16px rgba(120,100,80,0.06);">' +   /* ⚠️ 여기 data-theme-src="" 가 붙어 있었다. theme.js 가 그걸 '원래 모양 = 빈칸' 으로 읽고 카드 모양(바탕 · 여백 · 둥근 모서리)을 통째로 지웠다. 받은 부탁이 맨 글자로만 떴다 */

            '<div style="font-size:12px; font-weight:700; color:rgb(163, 149, 138) !important; ' +
                 'margin-bottom:10px; letter-spacing:-0.2px;">' + head + '</div>' +

            '<div style="font-size:17px; font-weight:800; color:var(--text-m); ' +
                 'line-height:1.5; word-break:keep-all; letter-spacing:-0.4px;">' + bodyOf(r) + '</div>' +

            rewardHtml +

            '<div style="display:flex; gap:8px; margin-top:16px;">' + subBtn + mainBtn + '</div>' +
        '</div>';
    });
    container.innerHTML = html;
};

// 6. 앱 초기 구동 시 역할/모드 자동 세팅 및 UI 동기화
window.addEventListener('DOMContentLoaded', () => {
    const savedRole = localStorage.getItem('user_role') || 'mom';
    
    if (savedRole === 'dad') {
        document.body.classList.add('mode-dad');
    } else {
        document.body.classList.remove('mode-dad');
    }
    
    // 약간의 딜레이를 주어 안전하게 데이터 렌더링
    setTimeout(() => {
        if(typeof window.updateDadBriefing === 'function') window.updateDadBriefing();
        if(typeof window.renderHomeBatonList === 'function') window.renderHomeBatonList();
        if(typeof window.renderDadQuests === 'function') window.renderDadQuests();
    }, 300); 
});


// 🎉 [아이디어 3] 미션 완료 시 화면에 이모지 폭죽을 터뜨리는 특수효과
window.shootConfetti = function() {
    const emojis = ['🎉', '💖', '✨', '👏', '🚀'];
    for(let i=0; i<20; i++) {
        let el = document.createElement('div');
        el.innerText = emojis[Math.floor(Math.random()*emojis.length)];
        el.style.position = 'fixed';
        // 아빠 브리핑 카드 근처(상단 중앙)에서 터지도록 위치 설정
        el.style.left = '50%'; 
        el.style.top = '30%'; 
        el.style.fontSize = (Math.random() * 20 + 15) + 'px';
        el.style.pointerEvents = 'none';
        el.style.zIndex = '9999';
        el.style.transition = 'all 1s cubic-bezier(0.25, 1, 0.5, 1)'; // 부드럽게 퍼지는 물리효과
        el.style.transform = `translate(-50%, -50%) scale(0) rotate(0deg)`;
        el.style.opacity = '1';
        document.body.appendChild(el);

        setTimeout(() => {
            const angle = Math.random() * Math.PI * 2;
            const distance = Math.random() * 150 + 50; // 퍼지는 거리
            const tx = Math.cos(angle) * distance;
            const ty = Math.sin(angle) * distance;
            const rot = Math.random() * 360 - 180;
            el.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(1.2) rotate(${rot}deg)`;
            el.style.opacity = '0';
        }, 10);

        setTimeout(() => el.remove(), 1000);
    }
};

// 🎯 [완료 상태 기억 엔진] 1순위 미션 완료 버튼 눌렀을 때 실행되는 함수
window.completeTopMission = function(btnElement, missionText) {
    // 1. 폭죽 발사!
    window.shootConfetti();
    
    // 2. 버튼 상태 변경
    btnElement.style.background = "#B98A2E"; // 초록색으로 변경
    btnElement.style.border = "none";
    btnElement.style.color = "#FFFFFF";
    btnElement.innerText = "완수";
    btnElement.style.transform = "scale(1.1)";
    btnElement.disabled = true; // 중복 클릭 방지
    btnElement.style.cursor = "not-allowed";
    
    setTimeout(() => {
        btnElement.style.transform = "scale(1)";
    }, 200);

    if (navigator.vibrate) navigator.vibrate(50);
    window.showToast("끝냈어요. 고생했어요");

    // ✨ 핵심 패치: 방금 완료한 미션의 내용과 시간을 브라우저에 콱 박아둡니다.
    localStorage.setItem('tosil_cleared_mission', JSON.stringify({
        text: missionText,
        timestamp: Date.now()
    }));
};

// 💡 [아이디어 1] 아내가 기록했을 때 아빠 화면 숫자가 '번쩍' 하며 업데이트되는 효과
window.highlightUpdatedStat = function(elementId, newValue) {
    const el = document.getElementById(elementId);
    if (!el || el.innerText === newValue) return; // 값이 같으면 무시
    
    el.innerText = newValue;
    // 형광펜 칠하듯 파란색으로 번쩍였다가 원래 색으로 돌아옴
    el.style.transition = "color 0.3s, transform 0.3s";
    el.style.color = "#7F77DD"; 
    el.style.transform = "scale(1.2)";
    
    setTimeout(() => {
        el.style.color = "#FFFFFF"; // 다크모드 기본 글씨색으로 복구
        el.style.transform = "scale(1)";
    }, 400);
};

// ==========================================
// 📥 엑셀(CSV) 내보내기 엔진 (한글 깨짐 방지 완벽 패치)
// ==========================================
window.exportToExcel = function() {
    // 1. 내 폰에 저장된 트래커, 해열제, 성장 기록 다 불러오기
    const trackers = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    const fevers = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    const growths = JSON.parse(localStorage.getItem('tosil_growth_records')) || [];

    if (trackers.length === 0 && fevers.length === 0 && growths.length === 0) {
        return window.showToast("아직 내보낼 기록이 없어요. 먼저 기록을 남겨 주세요");
    }

    // 2. 엑셀 파일(CSV) 헤더 만들기
    // 💡 \uFEFF 는 엑셀에서 한글이 깨지지 않게 해주는 마법의 코드(BOM)입니다.
    let csvContent = "\uFEFF"; 
    csvContent += "날짜,시간,분류,상세,수치/상태\n";

    // 3. 트래커 데이터 줄 세우기
    trackers.forEach(t => {
        const d = new Date(t.timestamp);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        
        let category = t.type === 'feed' ? '수유' : (t.type === 'sleep' ? '수면' : '기저귀');
        let detail = t.subType || '';
        let value = t.amount ? t.amount : '';
        if (t.type === 'feed' && t.subType === '이유식') value += ' ml/g';
        else if (t.type === 'feed') value += ' ml/분';
        else if (t.type === 'sleep') value += ' 분';
        else if (t.type === 'diaper' && t.status) value = t.status;

        // 쉼표(,)가 있으면 엑셀 칸이 밀리므로 제거
        detail = String(detail).replace(/,/g, '');
        value = String(value).replace(/,/g, '');

        csvContent += `${dateStr},${t.time},${category},${detail},${value}\n`;
    });

    // 4. 해열제 데이터 줄 세우기
    fevers.forEach(f => {
        const d = new Date(f.timestamp);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        let pillName = f.type === 'red' ? '아세트아미노펜(빨강)' : '이부프로펜(파랑)';
        let detail = f.symptoms && f.symptoms.length > 0 ? window.feverSym(f.symptoms).replace(/, /g, '/') : '증상없음';
        
        csvContent += `${dateStr},${f.time},해열제,${pillName} (${detail}),${f.temp}도\n`;
    });

    // 5. 성장 기록 줄 세우기
    growths.forEach(g => {
        let hText = g.height > 0 ? `키 ${g.height}cm` : '';
        let wText = g.weight > 0 ? `몸무게 ${g.weight}kg` : '';
        let val = [hText, wText].filter(Boolean).join(' / ');
        
        csvContent += `${g.date},기록없음,성장기록,생후 ${g.month}개월,${val}\n`;
    });

    // 6. 브라우저에서 파일로 만들어서 다운로드 실행!
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    
    // 파일 이름에 오늘 날짜 찍어주기
    const today = new Date();
    const todayStr = `${today.getFullYear()}${String(today.getMonth()+1).padStart(2,'0')}${String(today.getDate()).padStart(2,'0')}`;
    
    link.setAttribute("href", url);
    link.setAttribute("download", `배냇함_데이터백업_${todayStr}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.showToast("엑셀 파일로 저장했어요");
};

// ==========================================
// 💎 [니치 UX] 아이폰 다이얼 패드 강제 호출 엔진
// ==========================================
const keypadObserver = new MutationObserver(() => {
    // 앱 화면에 떠 있는 모든 숫자 입력칸을 찾아서
    document.querySelectorAll('input[type="number"], input[inputmode="numeric"]').forEach(input => {
        
        // 소수점이 필요한 체온/체중 입력칸은 decimal 유지
        if (['v-weight', 'v-temp', 'calc-weight', 'v-height', 'v-weight-growth'].includes(input.id)) {
            if(input.getAttribute('inputmode') !== 'decimal') {
                input.setAttribute('inputmode', 'decimal');
                input.removeAttribute('pattern');
            }
        } else {
            // 나머지(수유량, 수면시간 등)는 무조건 크고 쾌적한 다이얼 패드(pattern="[0-9]*") 강제 호출!
            if(input.getAttribute('pattern') !== '[0-9]*') {
                input.setAttribute('inputmode', 'numeric');
                input.setAttribute('pattern', '[0-9]*');
            }
        }
    });
});

// 앱 전체의 화면 변화(바텀시트가 열리는 등)를 감지해서 자동으로 속성 주입
keypadObserver.observe(document.body, { childList: true, subtree: true });

// 🏥 병원 예약(진료 접수)용 증상 요약 복사 함수
window.copySymptomMemo = function() {
    let records = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    let weight = localStorage.getItem('tosil_latest_weight') || '미입력';
    
    if(records.length === 0) return window.showToast('복사할 진료 기록이 아직 없어요');
    
    let latest = records[0];
    let pillName = latest.type === 'red' ? '아세트아미노펜(빨강)' : '이부프로펜(파랑)';
    let symp = (latest.symptoms && latest.symptoms.length > 0) ? window.feverSym(latest.symptoms) : '특이증상 없음';
    
    let text = `[증상요약]\n- 최근 체온: ${latest.temp}도\n- 복용 약: ${pillName}\n- 몸무게: ${weight}kg\n- 동반 증상: ${symp}`;
    
    navigator.clipboard.writeText(text).then(() => {
        window.showToast("진료 접수용 메모를 복사했어요<br>예약 앱이나 문자에 붙여 넣으세요");
    });
};

// ==========================================
// ⏰ [초정밀 패치] 무한 스와이프 휠(드럼 피커) 엔진 (iOS/안드로이드 완벽 호환)
// ==========================================
window.initDrumPicker = function(timeStr) {
    const hourContainer = document.getElementById('picker-hour');
    const minContainer = document.getElementById('picker-minute');
    if(!hourContainer || !minContainer) return;

    const itemHeight = 44; 
    // 🚨 핵심 방어: 140(전체) - 44(아이템) / 2 = 48px. 이 수학이 맞아야 자석처럼 정확히 꽂힙니다!
    const paddingHeight = 48; 

    // 세트 수를 넉넉하게 30번 반복시켜 물리적으로 절대 끝에 닿지 않게 만듭니다.
    const REPEAT_COUNT = 30; 
    const CENTER_INDEX = 15; 

    const generateInfiniteItems = (max) => {
        let html = `<div style="height:${paddingHeight}px; flex-shrink:0; pointer-events:none;"></div>`;
        for(let loop = 0; loop < REPEAT_COUNT; loop++) {
            for(let i=0; i<=max; i++) {
                let val = String(i).padStart(2, '0');
                // 부드러움을 위해 display:flex 강제 주입
                html += `<div class="drum-item" data-val="${val}" style="height:${itemHeight}px; line-height:${itemHeight}px; font-size:20px; font-weight:700; color:#C4B5A9; scroll-snap-align:center; flex-shrink:0; display:flex; align-items:center; justify-content:center; transition: font-size 0.1s, color 0.1s;">${val}</div>`;
            }
        }
        html += `<div style="height:${paddingHeight}px; flex-shrink:0; pointer-events:none;"></div>`;
        return html;
    };

    hourContainer.innerHTML = generateInfiniteItems(23);
    minContainer.innerHTML = generateInfiniteItems(59);

    // 이전 인덱스를 기억해서 딱 2개(이전 꺼, 새 거)만 색상을 바꿔 렉을 없앱니다 (O(1) 속도)
    let lastHIdx = -1;
    let lastMIdx = -1;

    // 🚨 스크롤 할 때마다 딜레이 없이 즉각 반응하는 UI 업데이트 함수
    const updateUI = () => {
        let hRawIdx = Math.round(hourContainer.scrollTop / itemHeight);
        let mRawIdx = Math.round(minContainer.scrollTop / itemHeight);

        if(hRawIdx < 0) hRawIdx = 0;
        if(mRawIdx < 0) mRawIdx = 0;

        // 시(Hour) 업데이트
        if (hRawIdx !== lastHIdx) {
            if (lastHIdx >= 0) {
                const oldEl = hourContainer.children[lastHIdx + 1]; // +1은 상단 패딩 div 때문
                if (oldEl) { oldEl.style.fontSize = '20px'; oldEl.style.fontWeight = '700'; oldEl.style.color = '#C4B5A9'; }
            }
            const newEl = hourContainer.children[hRawIdx + 1];
            if (newEl) { newEl.style.fontSize = '26px'; newEl.style.fontWeight = '900'; newEl.style.color = '#7F77DD'; }
            lastHIdx = hRawIdx;
        }

        // 분(Minute) 업데이트
        if (mRawIdx !== lastMIdx) {
            if (lastMIdx >= 0) {
                const oldEl = minContainer.children[lastMIdx + 1];
                if (oldEl) { oldEl.style.fontSize = '20px'; oldEl.style.fontWeight = '700'; oldEl.style.color = '#C4B5A9'; }
            }
            const newEl = minContainer.children[mRawIdx + 1];
            if (newEl) { newEl.style.fontSize = '26px'; newEl.style.fontWeight = '900'; newEl.style.color = '#7F77DD'; }
            lastMIdx = mRawIdx;
        }

        // 백그라운드 데이터는 조용히 업데이트
        const hVal = String(hRawIdx % 24).padStart(2, '0');
        const mVal = String(mRawIdx % 60).padStart(2, '0');
        const hiddenEl = document.getElementById('v-tracker-time');
        if (hiddenEl && hiddenEl.value !== `${hVal}:${mVal}`) {
            hiddenEl.value = `${hVal}:${mVal}`;
            if (hiddenEl.onchange) hiddenEl.onchange(); 
        }
    };

    // passive: true 를 주어 모바일에서 브라우저 스크롤 엔진이 버벅이지 않게 강제 최적화
    hourContainer.addEventListener('scroll', updateUI, { passive: true });
    minContainer.addEventListener('scroll', updateUI, { passive: true });

    // 🌟 핵심: 유저가 스크롤을 "완전히 멈췄을 때만" 티 안 나게 중앙 세트로 텔레포트 시킴
    let scrollTimeout;
    const onScrollStop = () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            const hRawIdx = Math.round(hourContainer.scrollTop / itemHeight);
            if (hRawIdx < 24 * 5 || hRawIdx > 24 * 25) { // 너무 끝으로 가면 중앙으로 이동
                hourContainer.style.scrollBehavior = 'auto'; // 순간이동을 위해 애니메이션 끄기
                hourContainer.scrollTop = ((hRawIdx % 24) + (24 * CENTER_INDEX)) * itemHeight;
            }
            const mRawIdx = Math.round(minContainer.scrollTop / itemHeight);
            if (mRawIdx < 60 * 5 || mRawIdx > 60 * 25) {
                minContainer.style.scrollBehavior = 'auto';
                minContainer.scrollTop = ((mRawIdx % 60) + (60 * CENTER_INDEX)) * itemHeight;
            }
        }, 300); // 휠이 멈추고 0.3초 뒤에 몰래 점프
    };

    hourContainer.addEventListener('scroll', onScrollStop, { passive: true });
    minContainer.addEventListener('scroll', onScrollStop, { passive: true });

    // 🌟 최초 로딩 시 현재 시간에 맞추기
    const [initH, initM] = timeStr.split(':').map(Number);
    hourContainer.style.scrollBehavior = 'auto';
    minContainer.style.scrollBehavior = 'auto';

    // UI가 화면에 완전히 그려질 시간을 10ms 벌어준 뒤에 스크롤을 꽂아넣습니다.
    setTimeout(() => {
        hourContainer.scrollTop = (initH + (24 * CENTER_INDEX)) * itemHeight;
        minContainer.scrollTop = (initM + (60 * CENTER_INDEX)) * itemHeight;
        updateUI(); // 색상 강제 입히기
        
        // 셋팅이 끝나면 다시 스크롤 부드럽게 원상복구
        setTimeout(() => {
            hourContainer.style.scrollBehavior = 'smooth';
            minContainer.style.scrollBehavior = 'smooth';
        }, 50);
    }, 10);
};


window.closeWriteModal = function() {
    document.getElementById('writeOverlay').classList.remove('show');
    document.getElementById('writeModal').classList.remove('show');
    document.body.style.overflow = 'auto'; 

    setTimeout(() => {
        if(document.getElementById('writeTitle')) document.getElementById('writeTitle').value = '';
        if(document.getElementById('writeContent')) document.getElementById('writeContent').value = '';
        if(document.getElementById('writeCategory')) document.getElementById('writeCategory').value = '';
        if(document.getElementById('writeAnonymous')) document.getElementById('writeAnonymous').checked = false;
        
        window.attachedImages = []; 
        if(typeof window.renderPreviewImages === 'function') window.renderPreviewImages();
    }, 300);
};

window.showComingSoon = function(feature) {
    if (navigator.vibrate) navigator.vibrate([10, 30, 10]); // 경쾌한 진동
    window.showToast(`🚀 <b>${feature}</b> 기능은 열심히 준비 중이에요<br>조금만 기다려주세요 🤍`);
};

// ==========================================
// 🍞 무적의 토스트 알람 마스터 (글자 잘림 완벽 해결!)
// ==========================================
/* ⚠️ 앱 안에 alert() 가 39곳 남아 있었다.
      안드로이드에서 이걸 띄우면 이렇게 보인다.

          ┌─ happy-baby.web.app 내용: ───┐
          │        먹은 양(ml)을 입력해주세요!  │
          │                        [확인] │
          └───────────────────────────┘

      도메인 주소가 그대로 뜨고, 화면이 멈추고, 반드시 눌러야 사라진다.
      돈 받는 앱에서 이게 뜨면 만들다 만 것처럼 보인다.
      우리는 예쁜 토스트를 이미 갖고 있으면서 안 쓰고 있었다.

      39곳을 하나씩 고치면 빠뜨린다. 창구에서 한 번에 돌린다.
      확인해보니 39곳 전부 alert 뒤에 return 이거나 그 줄이 끝이라
      '멈춰 세우는' 성질이 사라져도 뒤탈이 없다.

      ⚠️ confirm() 은 건드리지 않는다. 예/아니오 답을 받아서
         그 값으로 갈라지기 때문에, 안 멈추면 로직이 깨진다. */
/* ⚠️ 수유량 칸의 '160' 은 입력값이 아니라 안내 글자(placeholder)다.
      그런데 46px 굵은 글씨라 이미 적어놓은 값처럼 보였다.
      그대로 저장을 누르면 "먹은 양을 입력해주세요" 가 떠서
      "160 이라고 적혀 있는데 왜?" 가 된다.
      안내 글자는 안내 글자처럼 보이게 연하게 깔아둔다. */
/* ⚠️ 양 칸은 130px 로 넓게 잡아 둬서 '150' 과 'ml' 사이가 한 뼘씩 떨어져 보였다 (가운데 정렬이라 빈칸이 양옆에).
      숫자 길이만큼만 칸을 잡는다. 못 쓰는 브라우저(예전 사파리)는 지금처럼 130px 그대로 */
(function () {
    var st = document.createElement('style');
    st.textContent =
        '.feed-amt-input::placeholder{color:var(--text-sub);opacity:.42;font-weight:700;}' +
        '.feed-amt-input::-webkit-input-placeholder{color:var(--text-sub);opacity:.42;font-weight:700;}' +
        '@supports (field-sizing: content){#v-feed-amount,#v-breast-amount,#v-food-amount{field-sizing:content;width:auto !important;min-width:1ch;}}';
    if (document.head) document.head.appendChild(st);
    else document.addEventListener('DOMContentLoaded', function () { document.head.appendChild(st); });
})();

window.alert = function (message) {
    if (typeof window.showToast === 'function') window.showToast(String(message));
    else console.log(String(message));
};

/* opts.top — 위쪽에 띄운다. 수유 · 기저귀 · 졸릴 때처럼 폰 알림 대신 뜨는 말은 위에서 내려온다 (폰 알림 자리).
   ⚠️ 앱을 열자마자 '🍼 슬슬 맘마 시간이에요' 가 아래쪽에 떠서, 홈 '지금 우리 아기' 의 맘마 · 기저귀 · 잠 숫자를 3초 넘게 가렸다.
      앱을 여는 건 그 숫자를 보려고다 */
window.showToast = function(message, opts) {
    const oldToast = document.getElementById('super-toast-msg');
    if (oldToast) oldToast.remove();

    const toast = document.createElement('div');
    toast.id = 'super-toast-msg';
    toast.innerHTML = message;
    
    toast.style.cssText = `
        position: fixed;
        bottom: -50px; 
        left: 50%;
        transform: translateX(-50%);
        background: #31333f; /* ⚠️ 위쪽에 뜰 때 뒤의 '원더윅스' 글씨가 말풍선에 비쳐 보였다. 바탕은 비치지 않게 */
        color: #ffffff;
        padding: 14px 24px;
        border-radius: 20px;
        font-size: 14px;
        font-weight: 800;
        box-shadow: 0 8px 24px rgba(0,0,0,0.2);
        /* ⚠️ 아래에서 올라오는 창(교정 나이 · 임신 기록 · 온보딩 위에 뜨는 창, 10000001)보다 아래라서
              '동의에 체크해 주세요' · '날짜를 다시 확인해 주세요' 같은 안내가 창 뒤에 숨었다. 안내는 늘 맨 위에 */
        z-index: 10000010;
        opacity: 0;
        transition: opacity 0.3s ease, bottom 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        
        /* 🚨 글자 잘림 방지 마법 */
        width: 85%; 
        max-width: 400px;
        white-space: pre-wrap; /* 줄바꿈 허용 */
        word-break: keep-all; /* 단어 단위로 예쁘게 줄바꿈 */
        line-height: 1.5; /* 줄 간격 여유 */
        text-align: center;
        pointer-events: none;
    `;
    document.body.appendChild(toast);

    /* ⚠️ 아래에서 올라온 창의 버튼(알려 주세요 · 저장하기)을 말풍선이 3초 넘게 가렸다 (처음 기록 직후 '알림 켤까요?' 에서).
          말풍선 자리에 떠 있는 창의 버튼이 있으면 화면 위쪽에 띄운다. 홈의 보통 화면에서는 그대로 아래. */
    let atTop = !!(opts && opts.top);
    if (!atTop) try {
        const y = window.innerHeight - 124;
        for (const fx of [0.3, 0.5, 0.7]) {
            const el = document.elementFromPoint(window.innerWidth * fx, y);
            const act = el && el.closest ? el.closest('button, a, input, textarea, select, [onclick]') : null;
            if (!act) continue;
            for (let n = act; n && n !== document.body; n = n.parentElement) {
                if (getComputedStyle(n).position === 'fixed') { atTop = !(n.matches && n.matches('nav, .bottom-nav')); break; }
            }
            if (atTop) break;
        }
    } catch (e) {}
    if (atTop) {
        toast.style.bottom = 'auto';
        toast.style.top = 'calc(env(safe-area-inset-top, 0px) + 72px)';
        toast.style.transition = 'opacity 0.3s ease';
    }

    setTimeout(() => {
        toast.style.opacity = '1';
        if (!atTop) toast.style.bottom = '100px'; 
    }, 10);

    // 글이 기니까 읽을 시간을 위해 2.5초 -> 3.5초로 연장
    setTimeout(() => {
        toast.style.opacity = '0';
        if (!atTop) toast.style.bottom = '-50px';
        setTimeout(() => { toast.remove(); }, 300);
    }, 3500); 
};

// ==========================================
// 📸 맘수다 갤러리 (사진 첨부 및 미리보기) 압축 엔진 
// ==========================================
window.attachedImages = []; 

window.triggerImageUpload = function() {
    let fileInput = document.getElementById('commImageInput');
    if (!fileInput) {
        fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.id = 'commImageInput';
        fileInput.accept = 'image/*';
        fileInput.multiple = true; 
        fileInput.style.display = 'none';
        fileInput.onchange = window.handleImageSelection;
        document.body.appendChild(fileInput);
    }
    fileInput.click();
};

window.handleImageSelection = function(event) {
    const files = event.target.files;
    if (files.length === 0) return;
    
    if (window.attachedImages.length + files.length > 5) {
        return window.showToast('⚠️ 사진은 최대 5장까지만 첨부할 수 있어요');
    }

    // 🚨 사진이 서버로 날아가는 동안 유저가 기다릴 수 있게 알림 띄우기!
    window.showToast('⏳ 사진을 서버에 안전하게 업로드 중입니다...'); 

    Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = async function() {  // 🚨 async 필수!
                const canvas = document.createElement('canvas');
                const maxSize = 800; 
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > maxSize) { height *= maxSize / width; width = maxSize; }
                } else {
                    if (height > maxSize) { width *= maxSize / height; height = maxSize; }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.5);
                
                // 🚀 [마스터 패치] 글자 뭉치(Base64) 대신, Storage에 올리고 URL 받아오기!
if (window.storage && window.uploadString && window.getDownloadURL) {
    try {
        // 🚨 로그인 검증 (안 되어있으면 칼같이 차단!)
        const uid = ((window.auth && window.auth.currentUser) || {}).uid;
        if (!uid) {
            window.showToast("🔐 사진 첨부는 로그인 후 이용할 수 있어요");
            return;
        }

        // 중복 안 되게 랜덤 파일명 생성
        const fileName = `mamsuda/${uid}/${Date.now()}_${Math.random().toString(36).slice(2,7)}.jpg`;
        const imgRef = window.storageRef(window.storage, fileName);
        
        await window.uploadString(imgRef, dataUrl, 'data_url'); // 창고에 업로드 슛!
        const downloadUrl = await window.getDownloadURL(imgRef); // 인터넷 주소 따오기
        
        window.attachedImages.push(downloadUrl); // 진짜 인터넷 URL을 꽂아넣음!
        window.renderPreviewImages(); 
    } catch(err) {
        console.error("업로드 에러:", err);
        window.showToast("사진을 붙이지 못했어요. 잠시 뒤 다시 해 주세요.");
    }
                } else {
                    // 서버 연결 실패 시 오프라인 백업 (기존 로직)
                    window.attachedImages.push(dataUrl); 
                    window.renderPreviewImages(); 
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
    event.target.value = ''; 
};

window.renderPreviewImages = function() {
    let previewArea = document.getElementById('commPreviewArea');
    if (!previewArea) {
        const textarea = document.getElementById('writeContent');
        if(!textarea) return;
        previewArea = document.createElement('div');
        previewArea.id = 'commPreviewArea';
        previewArea.style.display = 'flex';
        previewArea.style.gap = '10px';
        previewArea.style.padding = '0 20px 20px';
        previewArea.style.overflowX = 'auto';
        textarea.parentNode.appendChild(previewArea);
    }

    if (window.attachedImages.length === 0) {
        previewArea.style.display = 'none';
        return;
    }

    previewArea.style.display = 'flex';
    let html = '';
    window.attachedImages.forEach((imgSrc, index) => {
        html += `
            <div style="position:relative; width: 70px; height: 70px; border-radius: 12px; overflow: hidden; flex-shrink: 0; border: 1px solid #EDE6DE;">
                <img src="${imgSrc}" style="width: 100%; height: 100%; object-fit: cover;">
                <button onclick="window.removeAttachedImage(${index})" style="position: absolute; top: 4px; right: 4px; background: rgba(0,0,0,0.6); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; font-size: 10px; cursor: pointer;">✕</button>
            </div>
        `;
    });
    previewArea.innerHTML = html;
};

window.removeAttachedImage = function(index) {
    window.attachedImages.splice(index, 1);
    window.renderPreviewImages();
};

// ==========================================
// 🚀 맘수다 글쓰기 & 커뮤니티 마스터 엔진 
// ==========================================
window.currentCommCategory = 'all'; 
window.currentCommSort = 'latest'; 

window.switchCommTab = function(btn, categoryId) {
    document.querySelectorAll('.category-chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (navigator.vibrate) navigator.vibrate(10);
    window.currentCommCategory = categoryId;
    window.renderCommunityFeed(); 
};

window.setCommSort = function(sortType) {
    window.currentCommSort = sortType;
    if (navigator.vibrate) navigator.vibrate(10);
    window.renderCommunityFeed();
};

window.submitPost = function(btnElement) {  
    // 🚨 1. 누르는 순간 버튼 비활성화 & 로딩 UI 변환 (따닥 방어막 가동!)
    if (btnElement) {
        if (btnElement.disabled) return; // 이미 처리 중이면 막아버림 (중복 등록 방지)
        btnElement.disabled = true;
        btnElement.innerText = '⏳ 저장중...';
        btnElement.style.opacity = '0.6';
        btnElement.style.cursor = 'not-allowed';
    }

    // 💡 에러 나서 튕길 때 버튼을 다시 살려주는 복구 함수
    const resetBtn = () => {
        if (btnElement) {
            btnElement.disabled = false;
            btnElement.innerText = window.editingPostId ? '수정 완료' : '등록'; 
            btnElement.style.opacity = '1';
            btnElement.style.cursor = 'pointer';
        }
    };

    const catEl = document.getElementById('writeCategory');
    const titleEl = document.getElementById('writeTitle');
    const contentEl = document.getElementById('writeContent');
    const anonEl = document.getElementById('writeAnonymous');

    if (!catEl || !titleEl || !contentEl) {
        alert('글쓰기 화면을 찾을 수 없습니다. 새로고침 후 다시 시도해주세요.');
        resetBtn(); // 에러 시 버튼 복구
        return;
    }

    const category = catEl.value;
    // 🚨 해킹 방어막 적용 완료!
    const title = window.escapeHTML(titleEl.value);
    const content = window.escapeHTML(contentEl.value);
    const isAnonymous = anonEl ? anonEl.checked : false;

    // 빈칸 검증 시에도 버튼을 꼭 살려줘야 유저가 다시 누를 수 있습니다.
    if (!category) { resetBtn(); return window.showToast('⚠️ 게시판 카테고리를 선택해주세요'); }
    if (!title.trim()) { resetBtn(); return window.showToast('⚠️ 게시글 제목을 입력해주세요'); }
    if (!content.trim()) { resetBtn(); return window.showToast('⚠️ 내용을 입력해주세요'); }

    let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    const myName = window.communityNick('배냇함');
    const authorName = isAnonymous ? '익명마미' : myName;
    const authorIcon = window.getCurrentUserProfileIcon(isAnonymous);

    let targetPost = null; // 파이어베이스 저장을 위해 선언

    if (window.editingPostId) {
        // 👉 [기존 글 수정]
        const postIdx = posts.findIndex(p => p.id === window.editingPostId);
        if (postIdx > -1) {
            posts[postIdx].category = category;
            posts[postIdx].title = title;
            posts[postIdx].content = content;
            posts[postIdx].images = window.attachedImages ? [...window.attachedImages] : [];
            posts[postIdx].authorName = authorName; 
            posts[postIdx].authorIcon = authorIcon;
            
            targetPost = posts[postIdx]; // 저장할 대상 지정
        }
        window.showToast('📝 게시글이 성공적으로 수정되었습니다');
    } else {
        // 👉 [new! 새로운 글 등록]
        const timestamp = new Date().getTime();
        const newPost = {
            id: 'post_' + timestamp,
            category: category,
            title: title,
            content: content,
            images: window.attachedImages ? [...window.attachedImages] : [], 
            authorName: authorName,
            authorIcon: authorIcon,
            timestamp: timestamp,
            likes: 0,
            comments: 0
        };
        posts.unshift(newPost);
        targetPost = newPost; // 저장할 대상 지정
        
        // 최신 글 50개만 남기고 옛날 글은 날려서 로컬 용량 확보!
        if (posts.length > 50) {
            posts = posts.slice(0, 50);
        }
        
        window.showToast('🎉 게시글이 성공적으로 등록되었습니다');
    }
    
    try {
        localStorage.setItem('tosil_community_posts', JSON.stringify(posts));
    } catch (e) {
        console.error(e);
        resetBtn();
        return window.showToast('⚠️ 용량이 꽉 찼습니다 기기의 캐시를 비우거나 사진 갯수를 줄여주세요.');
    }

    // 통짜 배열 저장이 아닌 '개별 글 ID'로 파이어베이스에 각각 독립 저장!
    if (typeof window.db !== 'undefined' && typeof window.setDoc === 'function' && targetPost) {
        window.setDoc(window.doc(window.db, "community_posts", targetPost.id), targetPost, { merge: true })
            .catch(e => console.error("커뮤니티 글쓰기 파이어베이스 연동 에러:", e));
    }

    // 폼 초기화
    catEl.value = ''; titleEl.value = ''; contentEl.value = '';
    if(anonEl) anonEl.checked = false;
    
    window.attachedImages = []; 
    window.renderPreviewImages();
    localStorage.removeItem('tosil_post_draft');
    
    window.editingPostId = null; 

    // 🚨 저장이 무사히 끝나면 0.5초 뒤에 창을 닫습니다.
    setTimeout(() => {
        resetBtn(); // 버튼 원상복구
        window.closeWriteModal();
        window.renderCommunityFeed(); 

        if ((document.getElementById('postDetailPage') || document.createElement('i')).classList.contains('active')) {
            window.openPostDetail(window.currentActivePostId);
        }
    }, 500);
};

// ==========================================
// 📄 상세 페이지 및 댓글 기능
// ==========================================
window.currentActivePostId = null; 

window.openPostDetail = function(postId) {
    window.currentActivePostId = postId; 
    const detailPage = document.getElementById('postDetailPage');
    if(!detailPage) return;
    
    const posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    const post = posts.find(p => p.id === postId);
    if (!post) return window.showToast('⚠️ 삭제되었거나 찾을 수 없는 게시글입니다.');

    const headerTitle = document.getElementById('detail-header-title');
    if (headerTitle) {
        let catName = '☕ 일상수다';
        if (post.category === 'qna') catName = '💡 육아질문';
        else if (post.category === 'market') catName = '🥕 나눔/중고';
        else if (post.category === 'hotdeal') catName = '🛒 알뜰정보';
        headerTitle.innerText = catName;
    }

    const diffMins = Math.floor((new Date().getTime() - post.timestamp) / 60000);
    let timeStr = '방금 전';
    if (diffMins >= 1440) timeStr = `${Math.floor(diffMins/1440)}일 전`;
    else if (diffMins >= 60) timeStr = `${Math.floor(diffMins/60)}시간 전`;
    else if (diffMins > 0) timeStr = `${diffMins}분 전`;

    let imageHtml = '';
    if (post.images && post.images.length > 0) {
        let swipeItems = post.images.map(img => `<div class="swipe-item" style="width: 100%; flex-shrink: 0; scroll-snap-align: start;"><img src="${img}" style="width: 100%; height: 300px; object-fit: cover; border-radius: 12px; border: 1px solid rgba(0,0,0,0.05);"></div>`).join('');
        imageHtml = `<div class="image-swipe-wrapper" style="display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 8px; margin-bottom: 24px; border-radius: 12px; scrollbar-width: none;">${swipeItems}</div>`;
    }

  const postContentArea = detailPage.querySelector('div[style*="padding: 24px 20px"]');
    if(postContentArea) {
        postContentArea.innerHTML = `
            <!-- 👤 상단 영역 (작성자 정보 & 스크랩) -->
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="width: 40px; height: 40px; background: #FFF4E6; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px;">${post.authorIcon || '🧸'}</div>
                    <div>
                        <div style="font-size: 15px; font-weight: 800; color: var(--text-title);">${window.escapeHTML(post.authorName)}</div>
                        <div style="font-size: 13px; color: var(--text-sub);">${post.region ? post.region + ' · ' : ''}${timeStr}</div>
                    </div>
                </div>
                
                <div onclick="window.toggleScrap('${post.id}', this, event)" style="cursor: pointer; display: flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 800; padding: 6px 10px; border-radius: 8px; transition: 0.2s; color: ${post.isScrapped ? 'var(--brand-primary)' : 'var(--text-sub)'}; background: ${post.isScrapped ? 'var(--brand-light)' : 'var(--bg-main)'}; border: 1px solid ${post.isScrapped ? 'var(--brand-primary)' : 'var(--border)'};">
                    ${post.isScrapped ? '📌 스크랩됨' : '🔖 스크랩'}
                </div>
            </div>
            
            <!-- 📝 본문 제목 및 내용 -->
<h2 style="font-size: 22px; font-weight: 800; color: var(--text-title); margin: 0 0 16px 0; line-height: 1.4;">${window.escapeHTML(post.title)}</h2>
<p style="font-size: 16px; color: var(--text-body); line-height: 1.6; margin: 0 0 24px 0; word-break: keep-all;">
    ${window.escapeHTML(post.content).replace(/\n/g, '<br>')}
</p>
${imageHtml}
            
            <!-- 🚨 좋아요/댓글 (게시글 본문 제일 바닥에 좌측 밀착, 최신순/인기순 중복 텍스트 삭제 완료!) -->
            <div style="display: flex; align-items: center; gap: 16px; margin-top: 40px;">
                <div class="like-btn" onclick="window.toggleRealLike('${post.id}', this, event)" style="display: flex; align-items: center; gap: 6px; cursor: pointer; color: var(--text-sub);">
                    <span class="heart-icon" style="color: ${post.liked ? '#FF5A5F' : 'var(--text-sub)'}; font-size: 17px; transition: 0.2s;">${post.liked ? '❤️' : '🤍'}</span> 
                    <span style="font-size: 14px; font-weight: 700;">좋아요 <span class="like-count">${post.likes || 0}</span></span>
                </div>
                
                <div style="display: flex; align-items: center; gap: 6px; color: var(--text-sub);">
                    <span style="font-size: 17px;">💬</span>
                    <span style="font-size: 14px; font-weight: 700;">댓글 <span id="detail-comment-count">${post.comments || 0}</span></span>
                </div>
            </div>
        `;
    }

    if(typeof window.renderComments === 'function') {
        window.renderComments(post.id, 'latest'); 
    }
    
    const commentInput = document.getElementById('newCommentInput');
    if(commentInput) commentInput.setAttribute('data-post-id', post.id);

    detailPage.classList.add('active'); 
    if (navigator.vibrate) navigator.vibrate(20);
};

window.sortComments = function(postId, sortType) {
    const latestBtn = document.getElementById('sort-latest');
    const popularBtn = document.getElementById('sort-popular');
    if(sortType === 'latest') {
        latestBtn.style.color = 'var(--text-title)';
        popularBtn.style.color = 'var(--text-sub)';
    } else {
        latestBtn.style.color = 'var(--text-sub)';
        popularBtn.style.color = 'var(--text-title)';
    }
    if(typeof window.renderComments === 'function') {
        window.renderComments(postId, sortType);
    }
};

window.closePostDetail = function() {
    const detailPage = document.getElementById('postDetailPage');
    if(detailPage) detailPage.classList.remove('active'); 
    const commentInput = document.getElementById('newCommentInput');
    if(commentInput) commentInput.value = '';
};

// ==========================================
// ❤️ 공감 팝핑(Popping) & 햅틱 애니메이션 엔진
// ==========================================
window.toggleRealLike = function(postId, btnEl, event) {
    if (!localStorage.getItem('kakao_id')) return window.showToast("🚨 로그인이 필요한 기능입니다.");
    if(event) event.stopPropagation();
    let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    let post = posts.find(p => p.id === postId);
    if(!post) return;

    post.liked = !post.liked;
    post.likes = post.liked ? (post.likes || 0) + 1 : Math.max(0, (post.likes || 0) - 1);
    localStorage.setItem('tosil_community_posts', JSON.stringify(posts));

    const heartIcon = btnEl.querySelector('.heart-icon');
    const countEl = btnEl.querySelector('.like-count');
    if(heartIcon && countEl) {
        heartIcon.innerText = post.liked ? '❤️' : '🤍';
        heartIcon.style.color = post.liked ? '#FF5A5F' : '#CBD5E1';
        countEl.innerText = post.likes;
        countEl.style.color = post.liked ? '#FF5A5F' : '#A3958A';
        
        // 💥 하트 팝핑 애니메이션 및 햅틱 진동
        if (post.liked) {
            if (navigator.vibrate) navigator.vibrate([15, 60, 15]);
            heartIcon.style.transform = 'scale(1.8)';
            setTimeout(() => { heartIcon.style.transform = 'scale(1)'; }, 250);
        } else {
            if (navigator.vibrate) navigator.vibrate(10);
            heartIcon.style.transform = 'scale(0.8)';
            setTimeout(() => { heartIcon.style.transform = 'scale(1)'; }, 200);
        }
    }
};

window.toggleScrap = function(postId, btnEl, event) {
    if (!localStorage.getItem('kakao_id')) return window.showToast("🚨 로그인이 필요한 기능입니다.");
    if(event) event.stopPropagation();
    let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    let post = posts.find(p => p.id === postId);
    if(!post) return;

    post.isScrapped = !post.isScrapped;
    localStorage.setItem('tosil_community_posts', JSON.stringify(posts));

    if(btnEl) {
        btnEl.innerHTML = post.isScrapped ? '📌 스크랩 됨' : '🔖 스크랩';
        btnEl.style.color = post.isScrapped ? 'var(--brand-primary)' : 'var(--text-sub)';
        btnEl.style.background = post.isScrapped ? 'var(--brand-light)' : 'var(--bg-main)';
    }
    window.showToast(post.isScrapped ? '📌 내 스크랩에 저장되었어요' : '🔖 스크랩이 해제되었습니다.');
};

// ==========================================
// 👑 파이어베이스 연동형 슈퍼 관리자 검증 및 옵션 창
// ==========================================
window.showPostOptions = async function() {
    const postId = window.currentActivePostId; 
    if (!postId) return;

    const posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    const post = posts.find(p => p.id === postId);
    if (!post) return;

    const myName = window.communityNick('배냇함');
    const isMyPost = (post.authorName === myName || post.authorName === '익명마미');

    let isMasterAdmin = false;
    try {
        if (typeof window.db !== 'undefined' && typeof window.getDoc === 'function') {
            const myUid = localStorage.getItem('firebase_uid') || 'MasterAdminKey';
            const adminSnap = await window.getDoc(window.doc(window.db, "admins", String(myUid)));
            if (adminSnap.exists() && adminSnap.data().allowed === true) isMasterAdmin = true;
        }
    } catch (e) { console.warn("관리자 권한 확인 에러", e); }

let existing = document.getElementById('post-action-sheet');
if(existing) existing.remove();

    let menuHtml = '';
    
    // 👑 1. 관리자 모드
    if (isMasterAdmin) {
        menuHtml = `
            <div style="padding: 0 0 16px 0; font-size: 13px; font-weight: 900; color: #7F77DD; text-align: center;">👑 배냇함 대표이사</div>
            <div onclick="window.editPost('${postId}')" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #5A4D44; border-bottom: 1px solid #F6F2EC; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">✏️</span> 글 강제 수정하기
            </div>
            <div onclick="window.deletePost('${postId}'); document.getElementById('post-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #D32F2F; border-bottom: 1px solid #F6F2EC; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🗑️</span> 글 강제 삭제하기
            </div>
            <div onclick="window.blockUser('${postId}', 'post')" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #5A4D44; cursor: pointer; display: flex; align-items: center; gap: 12px;">
    <span style="font-size: 20px;">🚫</span> 이 사용자 영구 차단
</div>
        `;
    } 
    // 🧍‍♂️ 2. 내 글
    else if (isMyPost) {
        menuHtml = `
            <div onclick="window.editPost('${postId}')" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #5A4D44; border-bottom: 1px solid #F6F2EC; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">✏️</span> 글 수정하기
            </div>
            <div onclick="window.deletePost('${postId}'); document.getElementById('post-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #D32F2F; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🗑️</span> 글 삭제하기
            </div>
        `;
    } 
   // 🧍‍♂️ 3. 남의 글
    else {
        menuHtml = `
            <div onclick="window.reportContent('post', '${postId}', '${post.authorId}'); document.getElementById('post-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #D32F2F; border-bottom: 1px solid #F6F2EC; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🚨</span> 이 글 신고하기
            </div>
            <div onclick="window.blockUser('${postId}', 'post'); document.getElementById('post-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #5A4D44; cursor: pointer; display: flex; align-items: center; gap: 12px;">
    <span style="font-size: 20px;">🚫</span> 이 사용자 차단하기
</div>
        `;
    }

    const sheetHtml = `
        <div id="post-action-sheet" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.4); z-index: 99999; display: flex; flex-direction: column; justify-content: flex-end; opacity: 0; transition: opacity 0.2s ease;" onclick="this.remove()">
            <div style="background: #ffffff; border-radius: 20px 20px 0 0; padding: 24px 20px 32px 20px; transform: translateY(100%); transition: transform 0.3s cubic-bezier(0.1, 1, 0.2, 1);" onclick="event.stopPropagation()">
                <div style="width: 40px; height: 4px; background: #EDE6DE; border-radius: 2px; margin: 0 auto 20px auto;"></div>
                ${menuHtml}
                <div onclick="document.getElementById('post-action-sheet').remove();" style="margin-top: 16px; padding: 16px 0; font-size: 16px; font-weight: 700; color: #A3958A; text-align: center; background: #F6F2EC; border-radius: 12px; cursor: pointer;">닫기</div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', sheetHtml);
    setTimeout(() => {
        const sheet = document.getElementById('post-action-sheet');
        if(sheet) { sheet.style.opacity = '1'; sheet.firstElementChild.style.transform = 'translateY(0)'; }
    }, 10);
};

window.editPost = function(postId) {
    window.showToast('🛠️ 글 수정 기능은 준비 중입니다');
    document.getElementById('post-action-sheet').remove();
};

// 7. 검색 및 모달 관리, My 활동 내역
window.doCommSearch = function() {
    const inputEl = document.getElementById('commSearchInput');
    const emptyState = document.getElementById('commSearchEmptyState');
    const resultArea = document.getElementById('commSearchResults');
    if(!inputEl || !emptyState || !resultArea) return;
    
    const keyword = inputEl.value.trim().toLowerCase();
    if(keyword === '') { emptyState.style.display = 'flex'; resultArea.innerHTML = ''; return; }
    
    let allPosts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    let filtered = allPosts.filter(p => (p.title && p.title.toLowerCase().includes(keyword)) || (p.content && p.content.toLowerCase().includes(keyword)));
    emptyState.style.display = 'none';
    
    if(filtered.length === 0) {
        resultArea.innerHTML = `<div style="text-align: center; padding: 40px 20px;"><div style="font-size: 15px; font-weight: 800; color: var(--text-sub);">'${keyword}'에 대한 검색 결과가 없어요.</div></div>`;
        return;
    }
    
    let html = '';
    filtered.forEach(post => {
        const diffMins = Math.floor((new Date().getTime() - post.timestamp) / 60000);
        let timeStr = '방금 전';
        if (diffMins >= 1440) timeStr = `${Math.floor(diffMins/1440)}일 전`;
        else if (diffMins >= 60) timeStr = `${Math.floor(diffMins/60)}시간 전`;
        else if (diffMins > 0) timeStr = `${diffMins}분 전`;

        let catName = '☕ 일상수다'; let catColor = '#7F77DD'; let catBg = '#F0EEFB';
        if (post.category === 'qna') { catName = '💡 육아질문'; catColor = 'var(--brand-primary)'; catBg = 'var(--brand-light)'; }
        else if (post.category === 'market') { catName = '🥕 나눔/중고'; catColor = '#B98A2E'; catBg = '#FAF4E6'; }
        else if (post.category === 'hotdeal') { catName = '🛒 알뜰정보'; catColor = '#FF823A'; catBg = '#FFF4ED'; }

        html += `
            <div class="feed-card" onclick="window.closeSearchAndOpenPost('${post.id}')" style="cursor: pointer; margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <span style="font-size: 11.5px; font-weight: 800; color: ${catColor}; background: ${catBg}; padding: 4px 10px; border-radius: 8px;">${catName}</span>
                    <span style="font-size: 12px; color: var(--text-sub); font-weight: 600;">${timeStr}</span>
                </div>
                <div style="font-size: 16px; font-weight: 800; color: var(--text-title); margin-bottom: 8px; line-height: 1.4; word-break: keep-all;">${window.escapeHTML(post.title)}</div>
<div style="font-size: 14px; color: var(--text-body); line-height: 1.5; margin-bottom: 16px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${window.escapeHTML(post.content)}</div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(0,0,0,0.05); padding-top: 12px;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <div style="width: 24px; height: 24px; background: #F6F2EC; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px;">${post.authorIcon || '👑'}</div>
<span style="font-size: 12px; font-weight: 700; color: var(--text-body);">${window.escapeHTML(post.authorName)}</span>
                    </div>
                    <div style="display: flex; gap: 10px; font-size: 12px; font-weight: 700; color: var(--text-sub);">
                        <span style="display: flex; align-items: center; gap: 4px;"><span style="color: ${post.liked ? '#FF5A5F' : '#CBD5E1'};">❤️</span> ${post.likes || 0}</span>
                        <span style="display: flex; align-items: center; gap: 4px;"><span style="color: var(--brand-primary);">💬</span> ${post.comments || 0}</span>
                    </div>
                </div>
            </div>
        `;
    });
    resultArea.innerHTML = html;
};

window.closeSearchAndOpenPost = function(postId) {
    document.getElementById('commSearchOverlay').classList.remove('active');
    setTimeout(() => { if(typeof window.openPostDetail === 'function') window.openPostDetail(postId); }, 150);
};

window.openMyActivity = function(type) {
    const overlay = document.getElementById('commActivityOverlay');
    const titleEl = document.getElementById('activity-title');
    const contentArea = overlay.querySelector('div:nth-child(2)'); 
    if(!overlay || !titleEl || !contentArea) return;

    if (type === 'posts') titleEl.innerText = '내가 쓴 글';
    else if (type === 'comments') titleEl.innerText = '댓글 단 글';
    else if (type === 'scraps') titleEl.innerText = '스크랩한 글';

    let allPosts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    let myNickname = window.communityNick('배냇함'); 

    let filtered = [];
    if (type === 'posts') filtered = allPosts.filter(p => p.authorName === myNickname);
    else if (type === 'comments') filtered = allPosts.filter(p => p.hasMyComment === true);
    else if (type === 'scraps') filtered = allPosts.filter(p => p.isScrapped === true);

    if (filtered.length === 0) {
        contentArea.style.padding = '20px'; contentArea.style.background = 'var(--bg-main)';
        contentArea.innerHTML = `
            <div style="font-size: 48px; margin-bottom: 16px;">📝</div>
            <div style="font-size: 16px; font-weight: 800; color: var(--text-title); margin-bottom: 8px;">아직 내역이 없어요!</div>
            <div style="font-size: 13.5px; color: var(--text-sub);">다양한 활동을 시작해보세요.</div>
        `;
    } else {
        contentArea.style.padding = '20px'; contentArea.style.background = 'var(--bg-main)'; contentArea.style.overflowY = 'auto'; contentArea.style.justifyContent = 'flex-start'; 
        let html = '<div style="width: 100%;">';
        filtered.forEach(post => {
            let catName = '☕ 일상수다'; let catColor = '#7F77DD'; let catBg = '#F0EEFB';
            if (post.category === 'qna') { catName = '💡 육아질문'; catColor = 'var(--brand-primary)'; catBg = 'var(--brand-light)'; }
            else if (post.category === 'market') { catName = '🥕 나눔/중고'; catColor = '#B98A2E'; catBg = '#FAF4E6'; }
            
            html += `
                <div class="feed-card" onclick="window.closeActivityAndOpenPost('${post.id}')" style="cursor: pointer; margin-bottom: 16px; background: var(--bg-card); padding: 16px; border-radius: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                        <span style="font-size: 11.5px; font-weight: 800; color: ${catColor}; background: ${catBg}; padding: 4px 10px; border-radius: 8px;">${catName}</span>
                    </div>
                    <div style="font-size: 16px; font-weight: 800; color: var(--text-title); margin-bottom: 8px; line-height: 1.4; word-break: keep-all;">${window.escapeHTML(post.title)}</div>
                    <div style="display: flex; gap: 10px; font-size: 12px; font-weight: 700; color: var(--text-sub);">
                        <span style="display: flex; align-items: center; gap: 4px;"><span style="color: #FF5A5F;">❤️</span> ${post.likes || 0}</span>
                        <span style="display: flex; align-items: center; gap: 4px;"><span style="color: var(--brand-primary);">💬</span> ${post.comments || 0}</span>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        contentArea.innerHTML = html;
    }
    overlay.classList.add('active');
};

window.closeActivityAndOpenPost = function(postId) {
    document.getElementById('commActivityOverlay').classList.remove('active');
    setTimeout(() => { if(typeof window.openPostDetail === 'function') window.openPostDetail(postId); }, 150);
};

// ==========================================
// 🔄 커뮤니티 게시글 & 댓글 실시간 독립 문서화 동기화 엔진
// ==========================================

let commUnsubscribe = null;
window.startCommunityRealtimeSync = function() {
    if (typeof window.renderCommunityFeed === 'function') {
        window.renderCommunityFeed();
    }

    /* ⚠️ 맘수다(커뮤니티) 탭은 아래 탭 줄에서 빠졌는데, 앱을 열 때마다 글 100개를 서버에서 읽어 왔다 (읽은 만큼 요금).
          탭이 다시 생기면(nav-community) 그때부터 읽는다 */
    if (!document.getElementById('nav-community')) return;
    // 🚨 수술 완료: 통짜 배열이 아니라 community_posts 폴더의 최신 글 100개 긁어오기
    if (typeof window.collection === 'undefined' || typeof window.db === 'undefined') return;
    
    const q = window.query(window.collection(window.db, "community_posts"), window.orderBy("timestamp", "desc"), window.limit(100));
    
    if (commUnsubscribe) commUnsubscribe();
    
    commUnsubscribe = window.onSnapshot(q, (snapshot) => {
        let serverPosts = [];
        snapshot.forEach((doc) => {
            serverPosts.push(doc.data());
        });
        
        localStorage.setItem('tosil_community_posts', JSON.stringify(serverPosts));
        window.renderCommunityFeed(); 
    });
};

let commentUnsubscribe = null;
window.startCommentRealtimeSync = function() {
    const inputField = document.getElementById('newCommentInput');
    if (!inputField) return;

    const currentPostId = inputField.getAttribute('data-post-id');
    if (!currentPostId || typeof window.collection === 'undefined' || typeof window.db === 'undefined') return;

    // 🚨 수술 완료: 댓글도 community_comments 폴더에서 해당 글(postId)에 달린 것만 긁어오기
    // (만약 query에 where 조건을 아직 안 쓰셨다면, 일단 전체를 가져와서 필터링하거나 아래처럼 쿼리 연동)
    const q = window.query(window.collection(window.db, "community_comments"), window.orderBy("timestamp", "asc"), window.limit(200));

    if (commentUnsubscribe) commentUnsubscribe();

    commentUnsubscribe = window.onSnapshot(q, (snapshot) => {
        let allComments = [];
        snapshot.forEach((doc) => {
            allComments.push(doc.data());
        });

        localStorage.setItem('tosil_community_comments', JSON.stringify(allComments));

        if ((document.getElementById('postDetailPage') || document.createElement('i')).classList.contains('active')) {
            if (currentPostId && typeof window.renderComments === 'function') {
                window.renderComments(currentPostId);
            }
        }
    });
};

// ==========================================
// 👤 맘수다 전용 마이페이지 (관리자 권한 자동 갱신 100% 패치)
// ==========================================

// 🚨 하단 탭 메뉴를 누를 때마다 무조건 권한을 재확인하도록 기본 내비게이션 엔진 가로채기!
const originalSwitchTab = window.switchTab;
window.switchTab = function(id, el) {
    if (typeof originalSwitchTab === 'function') {
        originalSwitchTab(id, el);
    }
    // 마이페이지 탭이 열리면 즉시 프로필과 직급을 갱신!
    if (id === 'mypage') {
        if (typeof window.updateMyPageProfile === 'function') window.updateMyPageProfile();
    }
};

window.openMyPage = function() {
    if (typeof window.switchTab === 'function') window.switchTab('mypage', null);
    
    const input = document.getElementById('comm-nickname-input');
    if(input) input.value = window.communityNick('배냇함');
    window.scrollTo(0, 0);
};

window.closeMyPage = function() {
    if (typeof window.switchTab === 'function') window.switchTab('home', document.getElementById('nav-home'));
};

// 🚨 파이어베이스 v8 호환 & 비동기 딜레이를 완벽히 해결한 권한 갱신 엔진
window.updateMyPageProfile = function() {
    let myNickname = localStorage.getItem('community_nickname') || '익명의 곰돌이';
    const nicknameInput = document.getElementById('comm-nickname-input');
    if (nicknameInput) nicknameInput.value = myNickname;

    const myKakaoId = localStorage.getItem('kakao_id');

    // UI 직급 텍스트 즉시 변경 함수
    const renderAdminUI = () => {
        const isMaster = localStorage.getItem('tosil_is_master') === 'true';
        const isSubAdmin = localStorage.getItem('tosil_is_subadmin') === 'true';
        
        let roleName = "🧸 일반 회원";
        if (isMaster) roleName = "👑 대표 계정";
        else if (isSubAdmin) roleName = "🌟 관리자";

        const userInfo = document.getElementById('mypage-user-info');
        if (userInfo) userInfo.innerText = `${roleName} · 배냇함과 함께하는 중!`;
        
        const profileCircle = document.getElementById('mypage-profile-icon');
        if(profileCircle && typeof window.getCurrentUserProfileIcon === 'function') {
            profileCircle.innerHTML = window.getCurrentUserProfileIcon(false);
            profileCircle.style.background = localStorage.getItem('community_profile_image') ? '#FFF' : '#FFF4E6';
        }
    };

    // 1. 로그인 안 되어 있으면 일반 회원
    if (!myKakaoId) {
        localStorage.removeItem('tosil_is_master');
        localStorage.removeItem('tosil_is_subadmin');
        renderAdminUI();
        return;
    } 
    
    // 2. 관리자 카카오 ID 면 서버를 기다리지 않는다
    const MASTER_IDS = ["4995493811"];
    if (MASTER_IDS.includes(String(myKakaoId).trim())) {
        localStorage.setItem('tosil_is_master', 'true');
        renderAdminUI();
        return;
    }

    // 3. 서버(Firebase)에서 직급 불러오기 (v8 문법)
    if (window.db) {
        window.db.collection("admins").doc(String(myKakaoId)).get()
        .then(doc => {
            if (doc.exists) {
                const role = doc.data().role;
                if (role === 'master_admin') {
                    localStorage.setItem('tosil_is_master', 'true');
                    localStorage.removeItem('tosil_is_subadmin');
                } else if (role === 'admin') {
                    localStorage.setItem('tosil_is_subadmin', 'true');
                    localStorage.removeItem('tosil_is_master');
                }
            } else {
                localStorage.removeItem('tosil_is_master');
                localStorage.removeItem('tosil_is_subadmin');
            }
            renderAdminUI(); // 서버에서 데이터 가져온 후 UI 한번 더 갱신!
        }).catch(() => { renderAdminUI(); });
    } else {
        renderAdminUI();
    }

    // 게시글, 댓글, 스크랩 숫자 반영
    const posts = JSON.parse(localStorage.getItem('tosil_community_posts') || '[]');
    const comments = JSON.parse(localStorage.getItem('tosil_community_comments') || '[]');
    if(document.getElementById('mypage-post-count')) document.getElementById('mypage-post-count').innerText = posts.filter(p => p.authorName === myNickname).length;
    if(document.getElementById('mypage-comment-count')) document.getElementById('mypage-comment-count').innerText = comments.filter(c => c.authorName === myNickname).length;
    if(document.getElementById('mypage-scrap-count')) document.getElementById('mypage-scrap-count').innerText = posts.filter(p => p.isScrapped === true).length;
};

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => { if (typeof window.updateMyPageProfile === 'function') window.updateMyPageProfile(); }, 500);
});

// ==========================================
// 닉네임 [변경] 버튼을 눌렀을 때 작동하는 함수
// ==========================================
window.changeNickname = function() {
    const input = document.getElementById('comm-nickname-input');
    if(!input) return;
    
    // 🚨 해킹 방어막 적용 완료!
    const newName = window.escapeHTML(input.value.trim());
    // 관리자 확인용 명령
    // 닉네임 칸에 #내아이디# 라고 치고 변경을 누르면, 화면에는 안 남고 경고창(Alert)으로만 내 카카오 ID를 띄워줍니다!
    if (newName === '#내아이디#') {
        const myId = localStorage.getItem('kakao_id');
        if (myId) {
            alert(`[관리자 전용] 이 계정의 카카오 고유 ID는 아래와 같습니다.\n\n${myId}\n\n이 숫자를 파이어베이스 admins에 등록하세요.`);
        } else {
            alert("카카오 로그인이 먼저 필요해요.");
        }
        input.value = ''; // 입력창 초기화
        return; // 닉네임이 실제로 바뀌지 않게 멈춤
    }

    if(!newName) return window.showToast("🚨 닉네임을 입력해주세요");
    if(newName.length > 10) return window.showToast("🚨 닉네임은 10자 이내로 예쁘게 지어주세요.");

    // 🚫 [철통 방어: 등급별 금칙어 시스템]
    const isMaster = localStorage.getItem('tosil_is_master') === 'true';
    const isSubAdmin = localStorage.getItem('tosil_is_subadmin') === 'true';

    // 관리자가 아니면 '배냇함', '대표', '운영진' 등 절대 사용 불가
    if (!isMaster && !isSubAdmin && (newName.includes('배냇함') || newName.includes('대표') || newName.includes('관리자') || newName.includes('운영자') || newName.includes('운영진') || newName.includes('admin') || newName.includes('master'))) {
        return window.showToast("🚨 해당 단어는 사칭 방지를 위해 사용할 수 없습니다.");
    }
    
    // 검증 통과! 닉네임 일괄 업데이트
    const oldName = localStorage.getItem('community_nickname');
    localStorage.setItem('community_nickname', newName);
    
    let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    posts.forEach(p => { if(p.authorName === oldName) p.authorName = newName; });
    localStorage.setItem('tosil_community_posts', JSON.stringify(posts));

    let comments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
    comments.forEach(c => { if(c.authorName === oldName) c.authorName = newName; });
    localStorage.setItem('tosil_community_comments', JSON.stringify(comments));

    window.showToast(`✨ [${newName}]님으로 닉네임이 변경되었습니다`);
    
    window.updateMyPageProfile(); 
    if(typeof window.renderCommunityFeed === 'function') window.renderCommunityFeed(); 
    
    // 🔥 [명부 동기화] 닉네임을 바꾸면 파이어베이스 users 폴더에도 즉시 내 이름 업데이트!
    if(typeof window.saveUserInfoToFirebase === 'function') window.saveUserInfoToFirebase(); 
};

// ==========================================
// 🛠️ 글 수정, 삭제, 차단, 친구초대 엔진
// ==========================================
window.editingPostId = null;

window.editPost = function(postId) {
    let existingSheet = document.getElementById('post-action-sheet');
    if(existingSheet) existingSheet.remove();

    let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    let post = posts.find(p => p.id === postId);
    if(!post) return;

    window.editingPostId = postId;
    
    // 데이터 불러오기
    document.getElementById('writeCategory').value = post.category;
    document.getElementById('writeTitle').value = post.title;
    document.getElementById('writeContent').value = post.content;
    const anonEl = document.getElementById('writeAnonymous');
    if(anonEl) anonEl.checked = (post.authorName === '익명마미');
    window.attachedImages = post.images ? [...post.images] : [];

    window.closePostDetail();
    setTimeout(() => {
        window.openWriteModal();
        window.renderPreviewImages();
    }, 300);
};

window.deletePost = function(postId) {
    window.showConfirm("이 게시글을 정말 삭제하시겠습니까?", function() {
        let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
        posts = posts.filter(p => p.id !== postId);
        localStorage.setItem('tosil_community_posts', JSON.stringify(posts));

        // 🚨 수술 완료: 통짜 배열 덮어쓰기가 아니라 해당 글 ID의 문서만 핀포인트로 삭제!
        if (typeof window.db !== 'undefined' && typeof window.deleteDoc === 'function') {
            window.deleteDoc(window.doc(window.db, "community_posts", postId))
                .catch(e => console.error("커뮤니티 글 삭제 파이어베이스 연동 에러:", e));
        }

        window.closePostDetail(); 
        window.showToast('🗑️ 게시글이 깔끔하게 삭제되었습니다.');
        window.renderCommunityFeed(); 
    }, "🗑️", "삭제", "#D32F2F");
};

// 🚫 차단 목록 보기
window.openBlockedUsers = function() {
    const listArea = document.getElementById('blockedUsersList');
    if(!listArea) return;
    
    let blockedUsers = JSON.parse(localStorage.getItem('tosil_blocked_users')) || [];
    
    if(blockedUsers.length === 0) {
        listArea.innerHTML = `
            <div style="text-align: center; padding-top: 100px;">
                <div style="font-size: 40px; margin-bottom: 16px;">🌿</div>
                <div style="font-size: 16px; font-weight: 800; color: var(--text-m); margin-bottom: 8px;">차단한 사용자가 없어요!</div>
                <div style="font-size: 13.5px; color: var(--text-s);">클린한 배냇함 커뮤니티입니다.</div>
            </div>`;
    } else {
        let html = '';
        blockedUsers.forEach(name => {
            html += `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 16px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; margin-bottom: 8px;">
                    <div style="font-size: 15px; font-weight: 800; color: var(--text-m);">👤 ${name}</div>
                    <button onclick="window.unblockUser('${name}')" style="background: #F7F3ED; color: #7A6F68; border: none; padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 800; cursor: pointer;">차단 해제</button>
                </div>
            `;
        });
        listArea.innerHTML = html;
    }
    document.getElementById('commBlockOverlay').classList.add('active');
};

window.unblockUser = function(name) {
    let blockedUsers = JSON.parse(localStorage.getItem('tosil_blocked_users')) || [];
    blockedUsers = blockedUsers.filter(u => u !== name);
    localStorage.setItem('tosil_blocked_users', JSON.stringify(blockedUsers));
    
    window.openBlockedUsers(); // 새로고침
    window.renderCommunityFeed(); // 피드 원상복구
    window.showToast(`✅ '${name}'님 차단이 해제되었습니다.`);
};

// 🎁 친구 초대
window.inviteMamsudaFriend = function() {
    const text = "동네 엄빠들과 육아 꿀팁 · 나눔 · 알뜰 정보까지, 맘수다에서 같이 이야기해요";
    const url = "https://happy-baby0303.github.io/"; 
    
    if (typeof Kakao !== 'undefined' && Kakao.isInitialized()) {
        Kakao.Share.sendDefault({
            objectType: 'feed',
            content: {
                title: '💬 맘수다 커뮤니티 초대장',
                description: text,
                imageUrl: 'https://happy-baby0303.github.io/icon-512.png',   // 남의 아이콘(flaticon) 대신 배냇함 아이콘
                link: { mobileWebUrl: url, webUrl: url },
            },
            buttons: [{ title: '맘수다 놀러가기', link: { mobileWebUrl: url, webUrl: url } }]
        });
    } else if (navigator.share) {
        navigator.share({ title: '배냇함 맘수다 초대', text: text, url: url }).catch(() => {});
    } else {
        prompt("아래 텍스트를 복사해서 친구에게 보내주세요!", text + " " + url);
    }
};


// ==========================================
// 🖼️ 전체화면 이미지 뷰어 엔진 (당근마켓 스타일)
// ==========================================
window.openImageViewer = function(src) {
    let viewer = document.getElementById('global-image-viewer');
    if (!viewer) {
        viewer = document.createElement('div');
        viewer.id = 'global-image-viewer';
        viewer.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.95); z-index:999999; display:none; justify-content:center; align-items:center; flex-direction:column; opacity:0; transition:opacity 0.2s;';
        viewer.innerHTML = `
            <div style="position:absolute; top:20px; left:20px; font-weight:900; color:#FFF; text-shadow:0 2px 4px rgba(0,0,0,0.5);">📷 상세 보기</div>
            <img id="global-image-viewer-img" style="max-width:100%; max-height:80vh; object-fit:contain; border-radius:12px; transform:scale(0.8); transition:transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);">
            <button onclick="window.closeImageViewer()" style="position:absolute; top:16px; right:16px; background:rgba(255,255,255,0.2); color:#FFF; border:none; width:36px; height:36px; border-radius:50%; font-size:16px; font-weight:900; cursor:pointer; backdrop-filter:blur(4px);">✕</button>
        `;
        viewer.onclick = function(e) { if(e.target.id === 'global-image-viewer') window.closeImageViewer(); };
        document.body.appendChild(viewer);
    }
    const imgEl = document.getElementById('global-image-viewer-img');
    imgEl.src = src;
    viewer.style.display = 'flex';
    setTimeout(() => { viewer.style.opacity = '1'; imgEl.style.transform = 'scale(1)'; }, 10);
};

window.closeImageViewer = function() {
    const viewer = document.getElementById('global-image-viewer');
    const imgEl = document.getElementById('global-image-viewer-img');
    if(viewer) {
        viewer.style.opacity = '0';
        imgEl.style.transform = 'scale(0.8)';
        setTimeout(() => { viewer.style.display = 'none'; }, 200);
    }
};

window.searchByTag = function(tag) {
    const searchInput = document.getElementById('commSearchInput');
    if (searchInput) {
        searchInput.value = tag.replace('#', '');
        document.getElementById('commSearchOverlay').classList.add('active');
        if(typeof window.doCommSearch === 'function') window.doCommSearch();
    }
};

// 🌟 알림 신청 누르면 파이어베이스 '대기 명단'에 저장하는 함수
window.applyCommunityWaitlist = function(btn) {
    // 1. 이미 신청했는지 확인 (로컬)
    if(localStorage.getItem('tosil_waitlist_done')) {
        return window.showToast('이미 신청하셨어요 조금만 기다려주세요 🤍');
    }

    // 2. 카카오 로그인 안 했으면 튕겨내기
    const myKakaoId = localStorage.getItem('kakao_id');
    const myNickname = localStorage.getItem('kakao_nickname') || '익명엄빠';
    
    if(!myKakaoId) {
        return window.showConfirm("알림을 받으시려면 먼저 로그인해주세요", function() {
            window.switchTab('settings');
        }, "💬", "로그인 하러가기", "#7F77DD");
    }

     // 로그인 세션이 없으면 보내봐야 규칙이 거부한다. 아예 안 보낸다.
    const liveUid = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid : null;
    if (!liveUid) {
        return window.showConfirm("알림을 받으시려면 먼저 로그인해주세요", function() {
            window.switchTab('settings');
        }, "💬", "로그인 하러가기", "#7F77DD");
    }

    // 3. 파이어베이스 [waitlist] 폴더에 카카오ID 저장!
    if (typeof db !== 'undefined' && typeof setDoc === 'function' && typeof doc === 'function') {
        setDoc(doc(db, "waitlist", String(myKakaoId)), {
            kakaoId: myKakaoId,
            firebase_uid: liveUid,
            nickname: myNickname,
            appliedAt: new Date().toISOString()
        }, {merge: true}).then(() => {
            // 성공하면 내 폰에도 완료 도장 쾅!
            localStorage.setItem('tosil_waitlist_done', 'true');
            window.showToast('🔔 알림 신청 완료 정식 오픈 시 가장 먼저 알려드릴게요 🤍');
            
            // 버튼 모양 바꾸기
            btn.innerText = "✅ 알림 신청 완료";
            btn.style.background = "#B98A2E";
            btn.style.boxShadow = "none";
          }).catch((e) => {
            console.error("대기명단 저장 에러:", e);
            window.showToast(
                (e && e.code === 'permission-denied')
                    ? "로그인이 만료된 것 같아요. 다시 로그인하고 시도해주세요."
                    : "앗, 일시적인 오류가 발생했어요. 다시 시도해주세요."
            );
        });
    } else {
        window.showToast("인터넷이 끊겨 있어요. 연결되면 다시 해 주세요.");
    }
};

// ==========================================
// 🎨 맘수다 공사중(티저) 렌더링 화면 (진짜 서버 카운트 적용 완료! 🚀)
// ==========================================
window.renderCommunityFeed = function() {
    const container = document.getElementById('community-feed');
    if(!container) return;

    // 이미 신청한 사람인지 확인해서 버튼 모양을 미리 바꿔둠
    const isApplied = localStorage.getItem('tosil_waitlist_done');
    const btnStyle = isApplied 
        ? "background: #B98A2E; box-shadow: none;" 
        : "background: #7F77DD; box-shadow: 0 8px 24px rgba(139, 92, 246, 0.3);";
    const btnText = isApplied ? "✅ 알림 신청 완료" : "🔔 정식 오픈 알림 받기";

    // 🌟 서버가 세어준 진짜 숫자 가져오기! (없으면 0)
    let globalNotices = {};
    try { globalNotices = JSON.parse(localStorage.getItem('tosil_global_notices')) || {}; } catch(e){}
    
    const realCount = globalNotices.waitlist_count || 0;
    // 기본 밑바닥 숫자(150) + 진짜 신청한 사람 수 = 절대 줄어들지 않는 진짜 누적 숫자!
    const totalCount = 150 + realCount;

    const html = `
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 70vh; padding: 0 20px; text-align: center; animation: fadeIn 0.5s ease-out;">
            
            <div style="font-size: 72px; margin-bottom: 24px; animation: bounce 2s infinite;">☕️</div>
            
            <h2 style="font-size: 22px; font-weight: 900; color: var(--text-title); margin: 0 0 12px 0; letter-spacing: -0.5px; line-height:1.4;">
                동네 엄빠들의 따뜻한 수다방<br>
                <span style="color: #7F77DD;">'맘수다'</span>가 곧 오픈합니다!
            </h2>
            
            <p style="font-size: 14.5px; font-weight: 600; color: var(--text-sub); line-height: 1.6; word-break: keep-all; margin: 0 0 32px 0;">
                더 쾌적하고 맘 편한 소통 공간을 만들기 위해<br>
                배냇함이 열심히 단장하고 있어요 🛠️<br>
                조금만 기다려주시면 짠! 하고 돌아올게요.
            </p>

            <!-- 🚨 가짜 숫자 대신 서버가 세어준 진짜 숫자로 교체! -->
            <div style="background: #F0EEFB; border: 1px solid #D8B4FE; border-radius: 20px; padding: 10px 18px; margin-bottom: 32px; display: inline-flex; align-items: center; gap: 8px;">
                <span style="font-size: 18px;">🔥</span>
                <span style="font-size: 13.5px; font-weight: 800; color: #6A61CE;">현재 <span style="font-size: 16px; font-weight: 900;">${totalCount}</span>명의 엄빠가 대기 중!</span>
            </div>

            <!-- 수집 함수 연결 -->
            <button onclick="window.applyCommunityWaitlist(this)" style="width: 100%; max-width: 300px; padding: 18px; color: #FFF; border: none; border-radius: 16px; font-size: 15px; font-weight: 900; cursor: pointer; transition: 0.2s; ${btnStyle}" onmousedown="this.style.transform='scale(0.95)'" onmouseup="this.style.transform='scale(1)'">
                ${btnText}
            </button>
            
        </div>
    `;

    container.innerHTML = html;
};

// ==========================================
// 👤 맘수다 프로필 프사 & 등급별 아이콘 자동화 엔진
// ==========================================

window.getCurrentUserProfileIcon = function(isAnonymous = false) {
    if (isAnonymous) return '☁️'; 

    const customImg = localStorage.getItem('community_profile_image');
    if (customImg) {
        return `<img src="${customImg}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
    }

    const isMaster = localStorage.getItem('tosil_is_master') === 'true';
    const isSubAdmin = localStorage.getItem('tosil_is_subadmin') === 'true';

    if (isMaster) return '👑'; // 최고 관리자
    if (isSubAdmin) return '🌟'; // 일반 관리자
    return '🧸'; // 일반 회원
};

window.triggerProfileImageUpload = function() {
    let fileInput = document.getElementById('profileImageInput');
    if (!fileInput) {
        fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.id = 'profileImageInput';
        fileInput.accept = 'image/*';
        fileInput.style.display = 'none';
        fileInput.onchange = window.handleProfileImageSelection;
        document.body.appendChild(fileInput);
    }
    fileInput.click();
};

window.handleProfileImageSelection = function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const maxSize = 150; 
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxSize) { height *= maxSize / width; width = maxSize; }
            } else {
                if (height > maxSize) { width *= maxSize / height; height = maxSize; }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            const dataUrl = canvas.toDataURL('image/jpeg', 0.5);
            localStorage.setItem('community_profile_image', dataUrl); 

            const profileCircle = document.getElementById('mypage-profile-icon');
            if(profileCircle) {
                profileCircle.innerHTML = window.getCurrentUserProfileIcon(false);
                profileCircle.style.background = '#FFF'; 
            }
            
            if(typeof window.renderCommunityFeed === 'function') window.renderCommunityFeed();
            window.showToast('📸 내 프로필 사진이 멋지게 변경되었습니다');
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
    event.target.value = ''; 
};

// ==========================================
// 👤 마이페이지 프로필 & 관리자 권한 연동 엔진 (파이어베이스 UID 기반 패치 완료)
// ==========================================
window.updateMyPageProfile = async function() {
    let myNickname = localStorage.getItem('community_nickname');
    if (!myNickname) {
        myNickname = "익명의 곰돌이"; 
        localStorage.setItem('community_nickname', myNickname);
    }
    const nicknameInput = document.getElementById('comm-nickname-input');
    if (nicknameInput) nicknameInput.value = myNickname;

    // 🔒 [보안 패치] 카카오 ID가 아니라, 파이어베이스 로그인된 유저의 진짜 UID 가져오기
    const user = window.auth ? window.auth.currentUser : null;
    const myUid = user ? user.uid : localStorage.getItem('firebase_uid');

    if (!myUid) {
        localStorage.removeItem('tosil_is_master');
        localStorage.removeItem('tosil_is_subadmin');
    } else {
        // 관리자 UID
        const MASTER_UIDS = ["7Xj1jGZcV4OdWsyQrtUkuGq0HqJ3"]; 
        const isHardcodedMaster = MASTER_UIDS.some(id => String(id).trim() === String(myUid).trim());

        if (isHardcodedMaster) {
            localStorage.setItem('tosil_is_master', 'true');
            localStorage.removeItem('tosil_is_subadmin');
        } else {
            // 🔥 [2순위 파이어베이스 admins 컬렉션 검증 로직] 🔥
            if (typeof window.db !== 'undefined' && typeof window.getDoc === 'function') {
                try {
                    const adminSnap = await window.getDoc(window.doc(window.db, "admins", myUid));
                    if (adminSnap.exists()) {
                        const role = adminSnap.data().role;
                        if (role === 'master_admin') {
                            localStorage.setItem('tosil_is_master', 'true');
                            localStorage.removeItem('tosil_is_subadmin');
                        } else if (role === 'admin') {
                            localStorage.setItem('tosil_is_subadmin', 'true');
                            localStorage.removeItem('tosil_is_master');
                        }
                    } else {
                        localStorage.removeItem('tosil_is_master');
                        localStorage.removeItem('tosil_is_subadmin');
                    }
                } catch (e) {
                    console.warn("관리자 검증 중 에러 발생 (오프라인 모드)");
                }
            }
        }
    }

    // 2. 권한별 직급 표시
    const isMaster = localStorage.getItem('tosil_is_master') === 'true';
    const isSubAdmin = localStorage.getItem('tosil_is_subadmin') === 'true';
    
    let roleName = "🧸 일반 회원";
    if (isMaster) roleName = "👑 대표 계정";
    else if (isSubAdmin) roleName = "🌟 관리자";

    const userInfo = document.getElementById('mypage-user-info');
    if (userInfo) userInfo.innerText = `${roleName} · 환영합니다!`;

    // 3. 내 활동 내역 카운트
    const posts = JSON.parse(localStorage.getItem('tosil_community_posts') || '[]');
    const comments = JSON.parse(localStorage.getItem('tosil_community_comments') || '[]');
    
    let myPostCount = posts.filter(p => p.authorName === myNickname).length;
    let myCommentCount = comments.filter(c => c.authorName === myNickname).length;
    let myScrapCount = posts.filter(p => p.isScrapped === true).length;

    if (document.getElementById('mypage-post-count')) document.getElementById('mypage-post-count').innerText = myPostCount;
    if (document.getElementById('mypage-comment-count')) document.getElementById('mypage-comment-count').innerText = myCommentCount;
    if (document.getElementById('mypage-scrap-count')) document.getElementById('mypage-scrap-count').innerText = myScrapCount;

    // 4. 프사 업데이트
    const profileCircle = document.getElementById('mypage-profile-icon');
    if(profileCircle && typeof window.getCurrentUserProfileIcon === 'function') {
        profileCircle.innerHTML = window.getCurrentUserProfileIcon(false);
        profileCircle.style.background = localStorage.getItem('community_profile_image') ? '#FFF' : '#FFF4E6';
    }
};

// ==========================================
// 📇 전체 유저 명부 & 얼리버드(500명) 자동 판독 엔진
// ==========================================
window.saveUserInfoToFirebase = async function() {
    const myKakaoId = localStorage.getItem('kakao_id');
    let myNickname = localStorage.getItem('community_nickname') || localStorage.getItem('kakao_nickname') || '익명의 곰돌이';

    // 🚨 1. 익명 유저는 혜택 대상에서 제외! (로그인을 해야만 혜택을 줌)
    if (!myKakaoId) return;

    if (typeof window.db !== 'undefined') {
        try {
            // v8 vs v9 호환성 처리
            const userRef = (typeof window.doc === 'function') 
                ? window.doc(window.db, "users", String(myKakaoId)) 
                : window.db.collection("users").doc(String(myKakaoId));

            const userSnap = await (typeof window.getDoc === 'function' ? window.getDoc(userRef) : userRef.get());
            const exists = typeof userSnap.exists === 'function' ? userSnap.exists() : userSnap.exists;

            // 케이스 A — 완전 처음 로그인한 신규 유저일 때 (DB에 기록이 없음)
            if (!exists) {
                
                // 관리자가 파이어베이스에서 이벤트 종료 스위치(founder_event_closed)를 켰는지 확인!
                let isEventClosed = false;
                const settingsRef = (typeof window.doc === 'function') ? window.doc(window.db, "app_settings", "global_notice") : window.db.collection("app_settings").doc("global_notice");
                const settingsSnap = await (typeof window.getDoc === 'function' ? window.getDoc(settingsRef) : settingsRef.get());
                
                const sExists = settingsSnap && (typeof settingsSnap.exists === 'function' ? settingsSnap.exists() : settingsSnap.exists);
                if (sExists) {
                    const sData = typeof settingsSnap.data === 'function' ? settingsSnap.data() : settingsSnap.data;
                    if (sData && sData.founder_event_closed === true) isEventClosed = true;
                }

// 👑 이벤트가 안 끝났으면 첫 1개월(30일) 무료(founder) 권한 부여!
                const isFounder = !isEventClosed;
                let founderUntil = null;
                if (isFounder) {
                    const until = new Date();
                    until.setMonth(until.getMonth() + 1); // 한 달
                    founderUntil = until.toISOString().split('T')[0];
                }

                // 🚨 파이어베이스 UID도 가져오기
                const myUid = localStorage.getItem('firebase_uid') || '';

                const newUserData = {
                    kakao_id: myKakaoId,
                    kakao_sub: myKakaoId,      // 🛡️ [미래 대비용 1] 카카오 고유 ID
                    firebase_uid: myUid,       // 🛡️ [미래 대비용 2] 파이어베이스 UID 매핑
                    nickname: myNickname,
                    joinedAt: new Date().toISOString(),
                    is_founder: isFounder,
                    founder_until: founderUntil,          
                    last_login: new Date().toISOString()
                };

                if (typeof window.setDoc === 'function') {
                    await window.setDoc(userRef, newUserData, { merge: true });
                } else {
                    await userRef.set(newUserData, { merge: true });
                }

                // 이벤트 당첨자라면 내 폰에도 황금 뱃지 부여
                if (isFounder) {
                    localStorage.setItem('tosil_is_founder', 'true');
                    localStorage.setItem('tosil_founder_until', founderUntil); // 마이페이지 날짜 표시용
                    
                    /* ⚠️ '🎉 축하합니다 선착순 얼리버드 당첨 · 2026-11-08까지 (1개월) 프리미엄 무료' 였다.
                          가입한 사람 모두 받는데 '당첨' 이라고 했고, 무료 개방 중에는 이미 12월까지 다 열려 있어서
                          '한 달 무료' 가 오히려 줄어든 것처럼 읽혔다. 무료 개방 중엔 말하지 않는다. */
                    const freeNow = typeof window.isFreeOpen === 'function' && window.isFreeOpen();
                    const fp = String(founderUntil).split('-');
                    if (!freeNow && fp.length === 3) setTimeout(() => {
                        window.showToast(`처음 오신 선물로 한 달 동안 PLUS를 열어 드려요<br>${Number(fp[1])}월 ${Number(fp[2])}일까지`);
                        if(typeof window.renderSettingsTab === 'function') window.renderSettingsTab();
                    }, 1500);
                }
            } 
            // 케이스 B — 이미 가입했던 유저일 때 (앱을 지웠다 다시 깔았거나 매일 접속 시)
            else {
                const userData = typeof userSnap.data === 'function' ? userSnap.data() : userSnap.data;
                
                // DB에 저장된 내 신분이 VIP면 폰에도 똑같이 복구해줌 (폰 바꿨을 때 혜택 유지)
                if (userData.is_founder) {
    const until = userData.founder_until;
    const stillValid = !until || new Date(until) >= new Date();
    if (stillValid) {
        localStorage.setItem('tosil_is_founder', 'true');
        if (until) localStorage.setItem('tosil_founder_until', until);
    } else {
        localStorage.removeItem('tosil_is_founder');
        localStorage.removeItem('tosil_founder_until');
    }
} else {
    localStorage.removeItem('tosil_is_founder');
    localStorage.removeItem('tosil_founder_until');
}

                // 최근 접속 시간만 업데이트
                if (typeof window.setDoc === 'function') {
                    await window.setDoc(userRef, { last_login: new Date().toISOString(), nickname: myNickname }, { merge: true });
                } else {
                    await userRef.set({ last_login: new Date().toISOString(), nickname: myNickname }, { merge: true });
                }
            }
        } catch (e) {
            console.warn("🚨 유저 정보 동기화 및 VIP 판독 실패:", e);
        }
    }
};

// 앱 로딩 직후(1.5초 뒤) 자동으로 명부 업데이트 및 VIP 검사 실행
setTimeout(() => { 
    if (typeof window.saveUserInfoToFirebase === 'function') {
        window.saveUserInfoToFirebase(); 
    }
}, 1500);

// (참고: 기존 changeNickname 함수 맨 마지막 줄인 window.updateMyPageProfile(); 밑에 
// window.saveUserInfoToFirebase(); 를 한 줄 추가해주시면 닉네임 바꿀 때마다 DB도 즉시 업데이트됩니다!)

// ==========================================
// 🔐 카카오 로그아웃 & 회원 탈퇴 엔진 (찐 카카오 서버 통신 추가!)
// ==========================================
window.logoutKakao = function() {
    window.showConfirm("로그아웃할까요?<br><span style='font-size:12.5px; font-weight:600; color:#A3958A;'>기록은 그대로예요. 다시 들어오면 이어서 써요</span>", async function() {
        // 🚨 1. 카카오 서버에서 진짜로 로그아웃 시키기!
        if (typeof Kakao !== 'undefined' && Kakao.Auth.getAccessToken()) {
            Kakao.Auth.logout(function() {
                console.log('카카오 서버 로그아웃 완료');
            });
        }

        // 2. 이 폰의 알림 주소를 이 계정에서 뺀다 (accountswitch.js) — 아래에서 카카오 번호 · 로그인을 지우기 전에
        /* ⚠️ 빼지 않아서, 로그아웃한 폰에 그 가족의 알림이 계속 왔다.
              같은 폰에서 다른 계정으로 들어가면 두 가족의 알림이 한 폰으로 왔다 */
        if (typeof window.forgetThisDeviceForPush === 'function') await window.forgetThisDeviceForPush();

        // 3. 내 폰(캐시)에 남은 정보 삭제 (기록은 남긴다 — 다시 들어오면 이어서 쓴다)
        localStorage.removeItem('kakao_nickname');
        localStorage.removeItem('kakao_id');
        localStorage.removeItem('kakao_profile_image');
        localStorage.removeItem('tosil_is_master');
        localStorage.removeItem('tosil_is_subadmin');

        /* ⚠️ 파이어베이스 로그인은 그대로 두었다. 다시 열리면 로그인 감지가 카카오 번호를 되살려서
              '로그아웃했어요' 뒤에도 계속 로그인된 채로 동기화됐다. 서버 로그인도 같이 끊는다. */
        try { if (window.auth && typeof window.auth.signOut === 'function') window.auth.signOut(); } catch (e) {}

        window.showToast("로그아웃했어요");
        setTimeout(() => location.reload(), 800);
    }, "👋", "로그아웃", "#A3958A");
};

// 💔 카카오 회원 탈퇴 (서버 데이터까지 완벽 파기)
/* ⚠️ 예전: 이 창 다음에 브라우저 기본 입력창(prompt)으로 '탈퇴' 를 한 번 더 받았고,
      가족이 있으면 기본 확인 창으로 '[확인] 전부 삭제합니다 / [취소] 짝꿍의 배냇함에는 남겨둡니다' 를 물었다.
      아이폰은 창 위에 사이트 주소가 찍혔고, '취소' 를 눌러야 남는다는 게 헷갈렸다.
      이제 '탈퇴' 는 이 창 안에서 적고, 사진 · 목소리는 단추 두 개 중에서 고른다.
   서버(deleteUserAccount): 가족방에 나 혼자면 방째 지우고, 가족이 남아 있으면 나만 빠진다 (같이 쓴 기록은 가족에게 남는다). */
window.unlinkKakao = function() {
    const family = !!localStorage.getItem('family_sync_code');
    const sub = family
        ? "내 계정이 지워지고 되돌릴 수 없어요.<br>가족과 같이 쓰던 기록은 가족에게 남아요."
        : "기록과 계정이 모두 지워지고, 되돌릴 수 없어요.";
    window.showConfirm("탈퇴할까요?<br><span style='font-size:12px; color:#A3958A;'>" + sub + "</span>", async function() {
        // 가족이 있으면, 내가 올린 사진 · 목소리까지 지울지 묻는다. 지우면 가족 배냇함에서도 사라진다.
        let purgeUploads = false;
        if (family && typeof window.askChoice === 'function') {
            const pick = await window.askChoice({
                title: '내가 올린 사진과 목소리는\n어떻게 할까요?',
                sub: '남겨 두면 가족이 배냇함에서 계속 볼 수 있어요',
                options: [
                    { label: '가족 배냇함에 남겨 두기', value: 'keep' },
                    { label: '모두 지우기', value: 'purge', danger: true }
                ],
                no: '탈퇴 그만두기'
            });
            if (!pick) return window.showToast("탈퇴를 그만뒀어요");
            purgeUploads = (pick === 'purge');
        }

        // 🚨 1. 서버에서 계정 · 명부 · 파일 지우기 (deleteUserAccount)
        /* ⚠️ 서버에서 못 지웠는데도(인터넷 끊김 · 서버 오류 — 서버는 오류를 { success: false } 로 답한다)
              이 폰만 비우고 '탈퇴했어요' 라고 했다. 계정은 서버에 그대로 남아 있었다.
              서버가 지웠다고 답할 때만 다음으로 간다. */
        if (!window.functions || !window.httpsCallable || navigator.onLine === false) {
            return window.showToast("인터넷이 끊겨 있어서 탈퇴가 안 됐어요. 연결되면 다시 해 주세요");
        }
        window.showToast("탈퇴하는 중이에요");
        try {
            const deleteUserAccount = window.httpsCallable(window.functions, 'deleteUserAccount');
            const myKakaoId = localStorage.getItem('kakao_id');
            const res = await deleteUserAccount({ kakaoId: myKakaoId, purgeUploads: purgeUploads });
            if (!res || !res.data || res.data.success !== true) throw new Error((res && res.data && res.data.error) || 'no success');
            console.log("✅ 서버 계정 삭제 완료");
        } catch(e) {
            console.error("서버 계정 삭제 실패:", e);
            return window.showToast("탈퇴가 안 됐어요. 잠시 뒤 다시 해 주세요");
        }

        // 2. 카카오 연결 끊기 요청
        if (typeof Kakao !== 'undefined' && Kakao.Auth.getAccessToken()) {
            Kakao.API.request({
                url: '/v1/user/unlink',
                success: function(res) { console.log('카카오 연결 끊기 성공'); },
                fail: function(err) { console.error('카카오 연결 끊기 실패'); }
            });
        }

        // 3. 이 폰의 파이어베이스 로그인도 끊는다
        /* ⚠️ 이 줄이 없었다. 새로고침하면 로그인 감지(onAuthStateChanged)가 남아 있던 로그인으로 카카오 번호를 되살려서,
              탈퇴한 뒤에도 로그인된 채로 열렸다 (로그아웃에서 고친 것과 같은 일) */
        try { if (window.auth && typeof window.auth.signOut === 'function') await window.auth.signOut(); } catch (e) {}

        // 4. 앱 로컬 데이터 완전 초기화
        //    이 계정 몫으로 이 폰에 보관해 둔 기록(계정 바꾸기)과 사진 칸도 지운다 (accountswitch.js)
        if (typeof window.dropAccountBackup === 'function') {
            try { await window.dropAccountBackup(localStorage.getItem('firebase_uid')); } catch (e) {}
        }
        if (typeof window.wipeAllRecordsSafely === 'function') {
            window.wipeAllRecordsSafely();
        } else {
            localStorage.clear();
        }

        window.showToast("탈퇴했어요. 그동안 함께해 주셔서 고마웠어요");
        setTimeout(() => location.reload(), 1500);
    }, "🚨", "탈퇴하기", "#D32F2F", "탈퇴");
};

// ==========================================
// 💾 글쓰기 임시저장(Draft) 방어막 엔진 (디바운스 패치 완료!)
// ==========================================

// 1. 임시저장 실행 & 알림 함수 (데이터를 실제로 저장하는 녀석)
window.savePostDraft = function(showToast = false) {
    const cat = (document.getElementById('writeCategory') || {}).value || '';
    const title = (document.getElementById('writeTitle') || {}).value || '';
    const content = (document.getElementById('writeContent') || {}).value || '';
    const images = window.attachedImages || [];
    
    // 내용이 단 한 글자라도 있으면 로컬에 저장
    if (title.trim() || content.trim() || images.length > 0) {
        localStorage.setItem('tosil_post_draft', JSON.stringify({ cat, title, content, images }));
        if (showToast && typeof window.showToast === 'function') {
            window.showToast("💾 작성 중인 글이 안전하게 임시저장 되었습니다.");
        }
    } else {
        localStorage.removeItem('tosil_post_draft');
    }
};

// 2. ⚡ [디바운스 적용] 글씨 입력할 때마다 렉 걸리지 않게 조절해주는 엔진
let draftTimer; // 타이머를 기억할 변수

window.savePostDraftDebounced = function(showToast = false) {
    clearTimeout(draftTimer); // 글씨를 막 치고 있으면 이전 타이머를 취소시킴
    
    // 타자를 멈추고 1초(1000ms)가 지나면 그때 딱 1번만 진짜 저장 함수(savePostDraft) 실행!
    draftTimer = setTimeout(() => {
        window.savePostDraft(showToast);
    }, 1000); 
};

// 화면 켜질 때 입력창에 디바운스 엔진 달아주기
document.addEventListener("DOMContentLoaded", () => {
    const titleInput = document.getElementById('writeTitle');
    const contentInput = document.getElementById('writeContent');
    
    if (titleInput) titleInput.addEventListener('input', () => window.savePostDraftDebounced(false));
    if (contentInput) contentInput.addEventListener('input', () => window.savePostDraftDebounced(false));
});

// 3. 모달 열기 (불러오기 타이밍 꼬임 해결 & 로그인 검증)
window.openWriteModal = function() {
    if (!localStorage.getItem('kakao_id')) {
        return window.showConfirm("안전하고 클린한 커뮤니티를 위해<br>로그인한 유저만 글을 쓸 수 있어요!<br><span style='font-size:12px; color:#A3958A; font-weight:600;'>카카오로 3초 만에 시작해볼까요?</span>", function() {
            if (typeof window.switchTab === 'function') window.switchTab('settings');
        }, "💬", "로그인 하러가기", "#7F77DD");
    }

    const executeOpenModal = () => {
        document.getElementById('writeOverlay').classList.add('show');
        document.getElementById('writeModal').classList.add('show');
        document.body.style.overflow = 'hidden'; 
    };

    const draftStr = localStorage.getItem('tosil_post_draft');
    if (draftStr && !window.editingPostId) { 
        const draft = JSON.parse(draftStr);
        if (draft.title || draft.content || (draft.images && draft.images.length > 0)) {
            if (confirm("작성 중이던 글이 있습니다.\n이어서 작성하시겠습니까?")) {
                if(document.getElementById('writeCategory')) document.getElementById('writeCategory').value = draft.cat || '';
                if(document.getElementById('writeTitle')) document.getElementById('writeTitle').value = draft.title || '';
                if(document.getElementById('writeContent')) document.getElementById('writeContent').value = draft.content || '';
                window.attachedImages = draft.images || [];
                if(typeof window.renderPreviewImages === 'function') window.renderPreviewImages();
                
                executeOpenModal(); 
                if(typeof window.showToast === 'function') window.showToast("✨ 임시저장된 글을 불러왔습니다");
            } else {
                localStorage.removeItem('tosil_post_draft');
                executeOpenModal();
            }
            return;
        }
    }
    executeOpenModal();
};

// 4. 모달 닫기 (저장 및 알림)
window.closeWriteModal = function() {
    if (!window.editingPostId) {
        const title = (document.getElementById('writeTitle') || {}).value || '';
        const content = (document.getElementById('writeContent') || {}).value || '';
        const images = window.attachedImages || [];
        
        if (title.trim() || content.trim() || images.length > 0) {
            if (typeof window.savePostDraft === 'function') window.savePostDraft(true); // 알림 ON
        } else {
            if (typeof window.savePostDraft === 'function') window.savePostDraft(false); // 알림 OFF
        }
    }

    document.getElementById('writeOverlay').classList.remove('show');
    document.getElementById('writeModal').classList.remove('show');
    document.body.style.overflow = 'auto'; 

    setTimeout(() => {
        if(document.getElementById('writeTitle')) document.getElementById('writeTitle').value = '';
        if(document.getElementById('writeContent')) document.getElementById('writeContent').value = '';
        if(document.getElementById('writeCategory')) document.getElementById('writeCategory').value = '';
        if(document.getElementById('writeAnonymous')) document.getElementById('writeAnonymous').checked = false;
        
        window.attachedImages = []; 
        if(typeof window.renderPreviewImages === 'function') window.renderPreviewImages();
        window.editingPostId = null; 
    }, 300);
};

// ==========================================
// 👑 [Phase 2] 배냇함 비밀 조종석 (관제센터) 엔진 (복구 완료!)
// ==========================================
window.adminClickCount = 0;
window.adminClickTimer = null;

// 1. 다다닥! 5번 터치 감지 로직
/* 설정 '앱 버전' — 1.0.0 뒤에 언제 판인지 붙인다 (script.js?v=20261025-4 → 1.0.0 · 10.25)
   의견을 보낼 때 같이 가는 판과 같은 값이라, 받은 의견이 어느 판 이야기인지 맞춰 볼 수 있다 */
/* ⚠️ script.js 를 고친 날짜만 보여서, 다른 파일만 고쳐 올린 날에는 옛 날짜(11.6)가 그대로 떴다.
      index.html 의 판 번호(sw.js 의 baenaet-vN 과 같은 수)를 붙인다 — 받은 의견이 어느 판인지 정확히 맞춰 볼 수 있다. */
/* ⚠️ 플레이 앱에서도 '1.0.0' 이 떴다. 플레이 스토어엔 1.1.3 · 1.1.4 로 보여서 업데이트가 안 된 것처럼 보였다.
      앱이면 껍데기 버전을 쓴다 (native.js 가 1.1.4 부터 받아 둔다. 그 전 껍데기는 1.1.3). 웹 · 홈 화면 앱은 1.0.0 그대로 */
window.appVersionName = function () {
    if (window.__NATIVE_APP__ !== true) return '1.0.0';
    let v = '';
    try { v = localStorage.getItem('tosil_native_ver') || ''; } catch (e) {}
    return /^\d+(\.\d+){1,3}$/.test(v) ? v : '1.1.3';
};
window.appBuildLabel = function () {
    const b = document.querySelector('meta[name="baenaet-build"]');
    if (b && /^\d+$/.test(b.content || '')) return window.appVersionName() + ' (' + b.content + ')';
    const el = document.querySelector('script[src*="script.js?v="]');
    const m = el && /v=\d{4}(\d{2})(\d{2})/.exec(el.getAttribute('src') || '');
    return '1.0.0' + (m ? ' · ' + Number(m[1]) + '.' + Number(m[2]) : '');
};

// 설정 '계정 번호' 복사 — 문의할 때 · 관리자 명단(Firestore admins)에 넣을 때
window.copyMyAccountId = function () {
    const id = localStorage.getItem('firebase_uid') || localStorage.getItem('kakao_id') || '';
    if (!id) return;
    const done = () => { if (window.showToast) window.showToast('계정 번호를 복사했어요'); };
    const fallback = () => {
        try {
            const t = document.createElement('textarea');
            t.value = id; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed; top:0; left:0; opacity:0;';
            document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); done();
        } catch (e) { if (window.showToast) window.showToast('계정 번호: ' + id); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(id).then(done).catch(fallback);
    else fallback();
};

window.handleSecretAdminClick = function() {
    window.adminClickCount++;
    if (window.adminClickTimer) clearTimeout(window.adminClickTimer);
    
    window.adminClickTimer = setTimeout(() => { window.adminClickCount = 0; }, 2000);

    if (window.adminClickCount >= 5) {
        window.adminClickCount = 0; 
        const myUid = localStorage.getItem('firebase_uid') || '';
        const MASTER_UIDS = ["7Xj1jGZcV4OdWsyQrtUkuGq0HqJ3"]; // 관리자 UID
        
        let opened = false;
        const open = () => { if (opened) return; opened = true; if (navigator.vibrate) navigator.vibrate([50, 50, 100]); window.openAdminDashboard(); };
        // 저장된 표시가 아니라 실제 UID 가 관리자일 때만 연다
        if (MASTER_UIDS.includes(String(myUid).trim())) { open(); return; }
        /* ⚠️ 위 번호는 예전 로그인(파이어베이스 카카오 연동) 때 계정이다. 지금 로그인(kakaoCustomAuth)은 'kakao:카카오번호' 라
              같은 사람이어도 번호가 달라서 문이 안 열렸다 ("개발자 계정이 풀렸나"). 설정 '계정 번호' 를 admins 명단에 넣으면 된다.
              마지막엔 서버에 묻는다 — 의견함 서버는 명단에 문서만 있으면 관리자로 본다 (이 폰이 명단을 못 읽는 규칙이어도 · role 칸이 없어도) */
        const askServer = () => {
            if (!myUid || !window.functions || typeof window.httpsCallable !== 'function') return;
            window.httpsCallable(window.functions, 'feedbackInbox')({}).then((r) => { if (r && r.data && r.data.ok) open(); }).catch(() => {});
        };
        /* ⚠️ 서버(의견함 · 답장 · 새 의견 알림)는 Firestore admins 명단도 관리자로 보는데, 이 문은 위 계정 하나만 열렸다.
              명단에 넣은 계정은 관제센터에 들어올 길이 없었다. 명단에 있는지 서버에서 바로 읽어 확인한다 (저장된 표시는 믿지 않는다) */
        if (myUid && window.db && typeof window.getDoc === 'function' && typeof window.doc === 'function') {
            window.getDoc(window.doc(window.db, 'admins', String(myUid).trim())).then((snap) => {
                const role = snap && snap.exists() ? ((snap.data() || {}).role || '') : '';
                if (role === 'master_admin' || role === 'admin') open(); else askServer();
            }).catch(askServer);
        } else askServer();
        /* ⚠️ 관리자가 아니면 '👀 개발자 모드는 관리자만…' 토스트가 떴다.
              숨은 문이 있다고 알려 주는 말이라 아무 반응도 하지 않는다. */
    }
};

// 2. 관제센터 UI 렌더링
window.openAdminDashboard = function() {
    let dashboard = document.getElementById('admin-secret-dashboard');
    if (!dashboard) {
        dashboard = document.createElement('div');
        dashboard.id = 'admin-secret-dashboard';
        dashboard.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:9999999; display:flex; flex-direction:column; justify-content:flex-end; opacity:0; transition:opacity 0.3s; backdrop-filter:blur(10px);';
        document.body.appendChild(dashboard);
    }

    /* 빌드 320 — 맨 위 두 칸은 '총 누적 게시글 · 댓글' 이었다. 열지도 않은 맘수다를 이 폰에서만 센 숫자라 늘 0이었다.
       가입한 사람 · 최근 7일에 쓴 집으로 바꾼다 (opsstats.js 가 서버에서 받아 채운다) */
    dashboard.innerHTML = `
        <div style="background:#18181B; border-radius:24px 24px 0 0; padding:30px 20px 40px 20px; height:85vh; display:flex; flex-direction:column; transform:translateY(100%); transition:transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); border-top:1px solid rgba(255,255,255,0.1);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
                <div>
                    <div style="font-size:12px; font-weight:800; color:#7F77DD; margin-bottom:4px;">Tosil Admin System</div>
                    <div style="font-size:24px; font-weight:900; color:#FFFFFF;">👑 배냇함 관제센터</div>
                </div>
                <button onclick="window.closeAdminDashboard()" style="background:rgba(255,255,255,0.1); border:none; width:36px; height:36px; border-radius:50%; color:#FFF; font-size:16px; cursor:pointer;">✕</button>
            </div>

            <div style="display:flex; gap:10px; margin-bottom:24px;">
                <div onclick="window.openOpsStats && window.openOpsStats()" style="flex:1; background:rgba(255,255,255,0.1); border-radius:16px; padding:16px; text-align:center; cursor:pointer;">
                    <div style="font-size:12px; color:#B5A99E; margin-bottom:6px; font-weight:800;">가입한 사람</div>
                    <div id="adm-t-people" style="font-size:20px; font-weight:900; color:#FFF;">…</div>
                </div>
                <div onclick="window.openOpsStats && window.openOpsStats()" style="flex:1; background:rgba(255,255,255,0.1); border-radius:16px; padding:16px; text-align:center; cursor:pointer;">
                    <div style="font-size:12px; color:#B5A99E; margin-bottom:6px; font-weight:800;">최근 7일에 쓴 집</div>
                    <div id="adm-t-homes" style="font-size:20px; font-weight:900; color:#7F77DD;">…</div>
                </div>
            </div>

            <div style="font-size:14px; font-weight:800; color:#B5A99E; margin-bottom:12px;">운영 모듈 제어</div>
            
            <div style="display:flex; flex-direction:column; gap:12px; overflow-y:auto; padding-bottom:20px;">
                <!-- 숫자 보기 (opsstats.js · 빌드 320) -->
                <button onclick="window.openOpsStats && window.openOpsStats()" style="background:#27272A; border:1px solid #3F3F46; padding:18px; border-radius:16px; display:flex; align-items:center; gap:16px; text-align:left; cursor:pointer; transition:0.2s;">
                    <div style="font-size:24px;">📈</div>
                    <div>
                        <div style="font-size:15px; font-weight:900; color:#FFF; margin-bottom:4px;">숫자 보기</div>
                        <div style="font-size:12px; font-weight:600; color:#B5A99E;">가입부터 짝꿍 · 문답 · 일주일 뒤까지, 어디서 빠지는지 봅니다.</div>
                    </div>
                </button>
                <!-- 의견함 (feedback.js) -->
                <button onclick="window.openFeedbackInbox && window.openFeedbackInbox()" style="background:#27272A; border:1px solid #3F3F46; padding:18px; border-radius:16px; display:flex; align-items:center; gap:16px; text-align:left; cursor:pointer; transition:0.2s;">
                    <div style="font-size:24px;">📮</div>
                    <div>
                        <div style="font-size:15px; font-weight:900; color:#FFF; margin-bottom:4px;">의견함</div>
                        <div style="font-size:12px; font-weight:600; color:#B5A99E;">사용자가 보낸 의견을 읽고 답장합니다.</div>
                    </div>
                </button>
                <!-- 인스타 주말 카드 (studio/weekend.html) — 행사 목록에서 골라 카드 이미지 · 올릴 글을 만든다 -->
                <button onclick="location.href='studio/weekend.html'" style="background:#27272A; border:1px solid #3F3F46; padding:18px; border-radius:16px; display:flex; align-items:center; gap:16px; text-align:left; cursor:pointer; transition:0.2s;">
                    <div style="font-size:24px;">📸</div>
                    <div>
                        <div style="font-size:15px; font-weight:900; color:#FFF; margin-bottom:4px;">인스타 주말 카드 만들기</div>
                        <div style="font-size:12px; font-weight:600; color:#B5A99E;">이번 주말 행사를 골라 카드 이미지와 올릴 글을 만듭니다.</div>
                    </div>
                </button>
                <!-- 1. 공지사항 컨트롤 -->
                <button onclick="window.openNoticeController()" style="background:#27272A; border:1px solid #3F3F46; padding:18px; border-radius:16px; display:flex; align-items:center; gap:16px; text-align:left; cursor:pointer; transition:0.2s;">
                    <div style="font-size:24px;">📢</div>
                    <div>
                        <div style="font-size:15px; font-weight:900; color:#FFF; margin-bottom:4px;">실시간 공지사항 / 배너 관리</div>
                        <div style="font-size:12px; font-weight:600; color:#B5A99E;">앱 메인과 맘수다 탭의 공지를 실시간으로 변경합니다.</div>
                    </div>
                </button>

                <!-- (눌러도 '준비 중' 토스트만 뜨던 '신고 · 유저 관리' 와 '지도 관리' 버튼은 뺐다 — 만들 때 다시 넣는다) -->
            </div>
        </div>
    `;

    dashboard.style.display = 'flex';
    setTimeout(() => { dashboard.style.opacity = '1'; dashboard.firstElementChild.style.transform = 'translateY(0)'; }, 10);
    if (typeof window.opsStatsTiles === 'function') window.opsStatsTiles();
};

window.closeAdminDashboard = function() {
    const dashboard = document.getElementById('admin-secret-dashboard');
    if(dashboard) {
        dashboard.style.opacity = '0';
        dashboard.firstElementChild.style.transform = 'translateY(100%)';
        setTimeout(() => { dashboard.style.display = 'none'; }, 400);
    }
};

// ==========================================
// 📢 [Phase 2] 실시간 공지사항 연동 엔진 (v8 & v9 완벽 호환 유니버설 버전)
// ==========================================
window.appNotices = JSON.parse(localStorage.getItem('tosil_global_notices')) || { 
    main: { text: "", isActive: false }, 
    community: { text: "", isActive: false } 
};

// 1. 파이어베이스 실시간 수신 감지 (버전 자동 감지)
window.listenToNotices = function() {
    if (!window.db) return;
    
    // v8 방식 지원
    if (typeof window.db.collection === 'function') {
        window.db.collection('app_settings').doc('global_notice').onSnapshot((docSnap) => {
            if (docSnap.exists) {
                window.appNotices = docSnap.data();
                localStorage.setItem('tosil_global_notices', JSON.stringify(window.appNotices));
                window.applyNoticeToUI(); 
            }
        });
    } 
    // v9 방식 지원
    else if (typeof window.doc === 'function' && typeof window.onSnapshot === 'function') {
        const docRef = window.doc(window.db, "app_settings", "global_notice");
        window.onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
                window.appNotices = docSnap.data();
                localStorage.setItem('tosil_global_notices', JSON.stringify(window.appNotices));
                window.applyNoticeToUI(); 
            }
        });
    }
};

// 2. 화면에 배너 띄우기 / 숨기기 처리
window.applyNoticeToUI = function() {
    const mainWrapper = document.getElementById('home-main-banner-wrapper');
    const mainText = document.getElementById('home-main-banner-text');
    if (mainWrapper && mainText) {
        if (((window.appNotices || {}).main || {}).isActive && ((window.appNotices || {}).main || {}).text) {
            mainText.innerText = window.appNotices.main.text;
            mainWrapper.style.display = 'flex';
        } else {
            mainWrapper.style.display = 'none'; 
        }
    }
    
    const commWrapper = document.getElementById('community-notice-wrapper');
    const commText = document.getElementById('community-notice-text');
    if (commWrapper && commText) {
        if (((window.appNotices || {}).community || {}).isActive && ((window.appNotices || {}).community || {}).text) {
            commText.innerText = window.appNotices.community.text;
            commWrapper.style.display = 'flex';
        } else {
            commWrapper.style.display = 'none'; 
        }
    }
};

// 앱 켜지자마자 캐시로 즉시 그리기
document.addEventListener("DOMContentLoaded", () => {
    window.applyNoticeToUI();
});

// DB 연결 대기 후 리스너 부착
let noticeRetryTimer = setInterval(() => {
    if (window.db) {
        clearInterval(noticeRetryTimer);
        window.listenToNotices();
    }
}, 1000);

// ==========================================
// 🛠️ 관리자 전용 공지사항 컨트롤러 (ON/OFF 스위치)
// ==========================================
window.openNoticeController = function() {
    const mData = (window.appNotices || {}).main || { text: "", isActive: false };
    const cData = (window.appNotices || {}).community || { text: "", isActive: false };
    
    const mBtnStyle = mData.isActive ? "background:#7F77DD; color:#3B322C;" : "background:#3F3F46; color:#B5A99E;";
    const mBtnText = mData.isActive ? "ON (켜짐)" : "OFF (꺼짐)";
    
    const cBtnStyle = cData.isActive ? "background:#7F77DD; color:#3B322C;" : "background:#3F3F46; color:#B5A99E;";
    const cBtnText = cData.isActive ? "ON (켜짐)" : "OFF (꺼짐)";

    const controllerHtml = `
        <style>.admin-notice-input::placeholder { color: rgba(255,255,255,0.3) !important; font-weight:400; }</style>
        <div id="notice-controller-overlay" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:99999999; display:flex; flex-direction:column; justify-content:center; align-items:center; padding:20px; backdrop-filter:blur(5px); opacity:0; transition:opacity 0.3s;">
            <div style="background:#18181B; width:100%; max-width:400px; border-radius:24px; padding:24px; border:1px solid #3F3F46; transform:scale(0.9); transition:transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);">
                <div style="font-size:20px; font-weight:900; color:#FFF; margin-bottom:24px;">📢 배너 & 공지 제어기</div>
                
                <div style="margin-bottom:20px; background:#27272A; padding:16px; border-radius:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <div style="font-size:14px; font-weight:800; color:#7F77DD;">1. 홈 화면 메인 배너</div>
                        <button id="btn-toggle-main" data-active="${mData.isActive}" onclick="window.toggleAdminSwitch('main')" style="${mBtnStyle} border:none; padding:6px 14px; border-radius:10px; font-weight:900; font-size:12px; cursor:pointer; transition:0.2s; box-shadow:0 2px 4px rgba(0,0,0,0.2);">
                            ${mBtnText}
                        </button>
                    </div>
                    <input class="admin-notice-input" id="admin-input-main-notice" type="text" value="${mData.text}" placeholder="(여기에 띄울 글자를 직접 적어주세요)" style="width:100%; background:#18181B !important; border:1px solid #3F3F46 !important; color:#FFFFFF !important; padding:14px; border-radius:12px; font-size:14px; font-weight:800; box-sizing:border-box; outline:none;">
                </div>

                <div style="margin-bottom:24px; background:#27272A; padding:16px; border-radius:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <div style="font-size:14px; font-weight:800; color:#7F77DD;">2. 맘수다 상단 공지</div>
                        <button id="btn-toggle-comm" data-active="${cData.isActive}" onclick="window.toggleAdminSwitch('comm')" style="${cBtnStyle} border:none; padding:6px 14px; border-radius:10px; font-weight:900; font-size:12px; cursor:pointer; transition:0.2s; box-shadow:0 2px 4px rgba(0,0,0,0.2);">
                            ${cBtnText}
                        </button>
                    </div>
                    <input class="admin-notice-input" id="admin-input-comm-notice" type="text" value="${cData.text}" placeholder="(여기에 띄울 글자를 직접 적어주세요)" style="width:100%; background:#18181B !important; border:1px solid #3F3F46 !important; color:#FFFFFF !important; padding:14px; border-radius:12px; font-size:14px; font-weight:800; box-sizing:border-box; outline:none;">
                </div>

                <div style="display:flex; gap:12px;">
                    <button onclick="window.closeNoticeController()" style="flex:1; padding:14px; background:#3F3F46; color:#EDE6DE; border:none; border-radius:12px; font-weight:800; font-size:15px; cursor:pointer;">닫기</button>
                    <button onclick="window.saveNoticeToDB()" style="flex:1; padding:14px; background:#7F77DD; color:#3B322C; border:none; border-radius:12px; font-weight:900; font-size:15px; cursor:pointer;">저장 & 라이브 🚀</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', controllerHtml);
    setTimeout(() => {
        const overlay = document.getElementById('notice-controller-overlay');
        overlay.style.opacity = '1';
        overlay.firstElementChild.style.transform = 'scale(1)';
    }, 10);
};

window.toggleAdminSwitch = function(type) {
    const btn = document.getElementById('btn-toggle-' + type);
    if (!btn) return;
    const isActive = btn.getAttribute('data-active') === 'true';
    if (isActive) {
        btn.setAttribute('data-active', 'false');
        btn.innerText = 'OFF (꺼짐)';
        btn.style.background = '#3F3F46';
        btn.style.color = '#B5A99E';
    } else {
        btn.setAttribute('data-active', 'true');
        btn.innerText = 'ON (켜짐)';
        btn.style.background = '#7F77DD';
        btn.style.color = '#3B322C';
    }
};

window.closeNoticeController = function() {
    const overlay = document.getElementById('notice-controller-overlay');
    if(overlay) {
        overlay.style.opacity = '0';
        overlay.firstElementChild.style.transform = 'scale(0.9)';
        setTimeout(() => overlay.remove(), 300);
    }
};

window.saveNoticeToDB = async function() {
    // 1. DB가 준비될 때까지 안전하게 대기
    let retries = 0;
    while (!window.db && retries < 10) {
        await new Promise(resolve => setTimeout(resolve, 300));
        retries++;
    }

    if (!window.db) {
        return window.showToast("❌ DB 연결 실패 인터넷 상태를 확인해주세요.");
    }

    // 2. 입력값 가져오기
    const mainText = (document.getElementById('admin-input-main-notice') || { value: '' }).value.trim() || "";
    const mainActive = (document.getElementById('btn-toggle-main') || document.createElement('i')).getAttribute('data-active') === 'true';
    
    const commText = (document.getElementById('admin-input-comm-notice') || { value: '' }).value.trim() || "";
    const commActive = (document.getElementById('btn-toggle-comm') || document.createElement('i')).getAttribute('data-active') === 'true';

    if (mainActive && !mainText) return window.showToast("⚠️ 홈 배너에 띄울 내용이 비어있습니다.");
    if (commActive && !commText) return window.showToast("⚠️ 맘수다 공지에 띄울 내용이 비어있습니다.");

    const noticePayload = {
        main: { text: mainText, isActive: mainActive },
        community: { text: commText, isActive: commActive },
        updatedAt: new Date().toISOString()
    };

    // 3. 가장 확실한 파이어베이스 v9 표준 저장 방식 실행
    try {
        const docRef = window.doc(window.db, "app_settings", "global_notice");
        await window.setDoc(docRef, noticePayload, { merge: true });
        
        if (typeof window.closeNoticeController === 'function') {
            window.closeNoticeController();
        }
        window.showToast("✅ 공지사항 라이브 적용 완료");
    } catch (error) {
        console.error("공지 업데이트 에러:", error);
        window.showToast("❌ 공지 등록 중 오류 발생 (콘솔 확인)");
    }
};

// ==========================================
// 🚨 신고하기 함수 (v8 호환 방식)
// ==========================================
window.reportContent = async function(type, targetId, reportedUserId) {
    const myUid = localStorage.getItem('kakao_id');
    if (!myUid) return window.showToast("로그인이 필요해요");
    if (!window.db) return window.showToast("❌ DB 연결이 되지 않았습니다.");

    try {
        await window.db.collection("reports").add({
            reporterId: myUid,
            reportedUserId: reportedUserId,
            targetId: targetId,
            type: type, 
            reason: "사용자 신고 접수", 
            createdAt: new Date().toISOString(),
            status: "pending"
        });
        window.showToast('🚨 신고가 정상적으로 접수되었습니다.');
    } catch (error) {
        console.error("신고 처리 중 오류:", error);
        window.showToast("오류가 발생했습니다. 다시 시도해주세요.");
    }
};

// ==========================================
// 💬 댓글 점 3개 (Action Sheet) & 삭제 엔진
// ==========================================
window.showCommentOptions = async function(commentId, postId) {
    let comments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
    let comment = comments.find(c => c.id === commentId);
    if (!comment) return;

    const myName = window.communityNick('배냇함');
    const isMyComment = (comment.authorName === myName || comment.authorName === '익명마미');

    let isMasterAdmin = localStorage.getItem('tosil_is_master') === 'true';

    let existing = document.getElementById('comment-action-sheet');
    if(existing) existing.remove();

    let menuHtml = '';
    
    if (isMasterAdmin) {
        menuHtml = `
            <div style="padding: 0 0 16px 0; font-size: 13px; font-weight: 900; color: #7F77DD; text-align: center;">👑 배냇함 대표이사</div>
            <div onclick="window.deleteComment('${commentId}', '${postId}'); document.getElementById('comment-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #D32F2F; border-bottom: 1px solid #F6F2EC; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🗑️</span> 댓글 강제 삭제
            </div>
            <div onclick="window.blockUser('${commentId}', 'comment')" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #5A4D44; cursor: pointer; display: flex; align-items: center; gap: 12px;">
    <span style="font-size: 20px;">🚫</span> 이 사용자 영구 차단
</div>
        `;
    } else if (isMyComment) {
        menuHtml = `
            <div onclick="window.deleteComment('${commentId}', '${postId}'); document.getElementById('comment-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #D32F2F; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🗑️</span> 댓글 삭제하기
            </div>
        `;
    } else {
        menuHtml = `
            <div onclick="window.showToast('🚨 댓글 신고가 접수되었습니다.'); document.getElementById('comment-action-sheet').remove();" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #D32F2F; border-bottom: 1px solid #F6F2EC; cursor: pointer; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🚨</span> 이 댓글 신고하기
            </div>
            <div onclick="window.blockUser('${commentId}', 'comment')" style="padding: 16px 0; font-size: 16px; font-weight: 700; color: #5A4D44; cursor: pointer; display: flex; align-items: center; gap: 12px;">
    <span style="font-size: 20px;">🚫</span> 이 사용자 영구 차단
</div>
        `;
    }

    const sheetHtml = `
        <div id="comment-action-sheet" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.4); z-index: 99999; display: flex; flex-direction: column; justify-content: flex-end; opacity: 0; transition: opacity 0.2s ease;" onclick="this.remove()">
            <div style="background: #ffffff; border-radius: 20px 20px 0 0; padding: 24px 20px 32px 20px; transform: translateY(100%); transition: transform 0.3s cubic-bezier(0.1, 1, 0.2, 1);" onclick="event.stopPropagation()">
                <div style="width: 40px; height: 4px; background: #EDE6DE; border-radius: 2px; margin: 0 auto 20px auto;"></div>
                ${menuHtml}
                <div onclick="document.getElementById('comment-action-sheet').remove();" style="margin-top: 16px; padding: 16px 0; font-size: 16px; font-weight: 700; color: #A3958A; text-align: center; background: #F6F2EC; border-radius: 12px; cursor: pointer;">닫기</div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', sheetHtml);
    setTimeout(() => {
        const sheet = document.getElementById('comment-action-sheet');
        if(sheet) { sheet.style.opacity = '1'; sheet.firstElementChild.style.transform = 'translateY(0)'; }
    }, 10);
};

// 🗑️ 댓글 삭제 기능
window.deleteComment = function(commentId, postId) {
    window.showConfirm("이 댓글을 정말 삭제하시겠습니까?", function() {
        let comments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
        comments = comments.filter(c => c.id !== commentId);
        localStorage.setItem('tosil_community_comments', JSON.stringify(comments));

        let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
        let postIdx = posts.findIndex(p => p.id === postId);
        if(postIdx > -1) {
            posts[postIdx].comments = Math.max(0, (posts[postIdx].comments || 0) - 1);
            localStorage.setItem('tosil_community_posts', JSON.stringify(posts));
            
            const commentCountEl = document.getElementById('detail-comment-count');
            if(commentCountEl) commentCountEl.innerText = posts[postIdx].comments;
        }

        if (typeof window.db !== 'undefined' && typeof window.setDoc === 'function') {
            window.setDoc(window.doc(window.db, "community", "comments"), { records: comments }).catch(e=>{});
            window.setDoc(window.doc(window.db, "community", "posts"), { records: posts }).catch(e=>{}); 
        }

        window.renderComments(postId); 
        window.showToast('🗑️ 댓글이 삭제되었습니다.');
    }, "🗑️", "삭제", "#D32F2F");
};

// ==========================================
// 🚫 글로벌 차단 시스템 (메뉴판 겹침 버그 완벽 해결 버전)
// ==========================================
window.blockUser = function(id, type) {
    let targetName = '이 사용자';
    
    // ID를 통해 안전한 곳에서 진짜 닉네임을 찾아옵니다
    if (type === 'post') {
        const posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
        const p = posts.find(x => x.id === id);
        if (p) targetName = p.authorName;
    } else if (type === 'comment') {
        const comments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
        const c = comments.find(x => x.id === id);
        if (c) targetName = c.authorName;
    }

    if (!targetName || targetName === '배냇함') {
        return window.showToast("🚨 최고 관리자는 차단할 수 없습니다.");
    }
    
    (document.getElementById('post-action-sheet') || document.createElement('i')).remove();
    (document.getElementById('comment-action-sheet') || document.createElement('i')).remove();
    
    window.showConfirm(`정말 <b>${targetName}</b>님을 차단하시겠습니까?<br>앞으로 이 사용자의 글과 댓글이 더 이상 보이지 않습니다.`, function() {
        let blockedUsers = JSON.parse(localStorage.getItem('tosil_blocked_users')) || [];
        if (!blockedUsers.includes(targetName)) {
            blockedUsers.push(targetName);
            localStorage.setItem('tosil_blocked_users', JSON.stringify(blockedUsers));
        }
        
        if (typeof window.closePostDetail === 'function') window.closePostDetail();
        if (typeof window.renderCommunityFeed === 'function') window.renderCommunityFeed();
        
        window.showToast(`🚫 '${targetName}'님이 차단되었습니다.`);
    }, "🚫", "차단하기", "#D32F2F");
};

// ==========================================
// 💬 [업그레이드] 인스타 감성 대댓글 숨기기/펼치기 엔진
// ==========================================
window.replyingToCommentId = null; // 대댓글 작성 시 부모 댓글 ID 기억

// 1. 답글 달기 버튼 눌렀을 때
window.prepareReply = function(commentId) {
    window.replyingToCommentId = commentId;
    
    // ID를 통해 안전하게 닉네임 찾기
    let comments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
    let c = comments.find(x => x.id === commentId);
    let targetName = c ? c.authorName : '익명';

    const inputField = document.getElementById('newCommentInput');
    if (inputField) {
        inputField.placeholder = `@${targetName} 님에게 답글 남기는 중...`;
        inputField.focus();
    }
};

// 2. 댓글 및 대댓글 등록 엔진 (알림 생성 포함)
window.addComment = function() { 
    if (!localStorage.getItem('kakao_id')) {
        return window.showConfirm("따뜻한 소통을 위해<br>로그인 후 댓글을 남겨주세요", function() {
            if (typeof window.closePostDetail === 'function') window.closePostDetail();
            if (typeof window.switchTab === 'function') window.switchTab('settings');
        }, "💬", "로그인 하러가기", "#7F77DD");
    }

    const inputField = document.getElementById('newCommentInput');
    if(!inputField) return;
    
    // 🚨 해킹 방어막 적용 완료!
    const commentText = window.escapeHTML(inputField.value.trim());
    const postId = inputField.getAttribute('data-post-id');

    if (!commentText) {
        window.showToast('⚠️ 댓글 내용을 입력해주세요');
        inputField.focus();
        return;
    }

    const myName = window.communityNick('배냇함');
    const myIcon = window.getCurrentUserProfileIcon(false);
    const timestamp = new Date().getTime();

    // 새 댓글(또는 대댓글) 객체 생성
    const newComment = {
        id: 'cmt_' + timestamp,
        postId: postId,
        parentId: window.replyingToCommentId, // 일반 댓글이면 null, 대댓글이면 부모 ID
        text: commentText,
        authorName: myName,
        authorIcon: myIcon,
        timestamp: timestamp,
        likes: 0, 
        liked: false
    };

    // 🛠️ [패치 2-2] addComment 함수 안쪽 (배열 push 부분)
    let comments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
    comments.push(newComment);

    // 댓글은 최신 100개까지만 로컬에 유지!
    if (comments.length > 100) {
        comments = comments.slice(comments.length - 100);
    }

    localStorage.setItem('tosil_community_comments', JSON.stringify(comments));

    let posts = JSON.parse(localStorage.getItem('tosil_community_posts')) || [];
    let postIdx = posts.findIndex(p => p.id === postId);
    if(postIdx > -1) {
        posts[postIdx].comments = (posts[postIdx].comments || 0) + 1;
        posts[postIdx].hasMyComment = true; 
        localStorage.setItem('tosil_community_posts', JSON.stringify(posts));
        
        // 🔔 [알림 생성] 내 글에 남이 댓글을 달았을 때
        if (posts[postIdx].authorName !== myName) {
            let notis = JSON.parse(localStorage.getItem('tosil_notifications')) || [];
            notis.unshift({
                id: 'noti_' + timestamp,
                type: 'comment',
                postId: postId,
                senderName: myName,
                postTitle: posts[postIdx].title,
                timestamp: timestamp,
                isRead: false
            });
            localStorage.setItem('tosil_notifications', JSON.stringify(notis));
        }

        const commentCountEl = document.getElementById('detail-comment-count');
        if(commentCountEl) commentCountEl.innerText = posts[postIdx].comments;
    }

    // 대댓글 상태 초기화
    window.replyingToCommentId = null;
    inputField.value = '';
    inputField.placeholder = "따뜻한 댓글을 남겨주세요...";
    if (navigator.vibrate) navigator.vibrate(20);

    window.renderComments(postId);
    window.showToast('💖 따뜻한 댓글이 등록되었습니다');

    // 파이어베이스 동기화
    /* 
      ========================================================
      💡 [나중에 맘수다 정식 오픈할 때 이 주석을 풀면 서버와 즉시 연동됩니다!]
      ========================================================
      if (typeof window.db !== 'undefined' && typeof window.setDoc === 'function') {
          window.setDoc(window.doc(window.db, "community", "comments"), { records: comments }).catch(e=>{});
          window.setDoc(window.doc(window.db, "community", "posts"), { records: posts }).catch(e=>{}); 
      }
    */
};

// 3. 인스타 감성 대댓글 숨기기/펼치기 렌더링 엔진
window.renderComments = function(postId) {
    const listContainer = document.getElementById('commentList');
    if(!listContainer) return;

    let allComments = JSON.parse(localStorage.getItem('tosil_community_comments')) || [];
    let postComments = allComments.filter(c => c.postId === postId); 
    let blockedUsers = JSON.parse(localStorage.getItem('tosil_blocked_users')) || [];
    postComments = postComments.filter(c => !blockedUsers.includes(c.authorName));

    if (postComments.length === 0) {
        listContainer.innerHTML = `<div style="text-align:center; padding: 40px 0; color: #A3958A; font-size: 13px; font-weight: 700;">첫 번째 댓글을 남겨주세요 ✨</div>`;
        return;
    }

    // 부모 댓글과 대댓글 분리
    let parentComments = postComments.filter(c => !c.parentId);
    let childComments = postComments.filter(c => c.parentId);

    parentComments.sort((a, b) => a.timestamp - b.timestamp); // 기본 최신순

    let html = '';
    
    // 개별 댓글 그리기 템플릿
    const buildCommentHtml = (c, isReply = false) => {
        const diffMins = Math.floor((new Date().getTime() - c.timestamp) / 60000);
        let timeStr = '방금 전';
        if (diffMins >= 1440) timeStr = `${Math.floor(diffMins/1440)}일 전`;
        else if (diffMins >= 60) timeStr = `${Math.floor(diffMins/60)}시간 전`;
        else if (diffMins > 0) timeStr = `${diffMins}분 전`;

        let likeColor = c.liked ? '#FF5A5F' : '#CBD5E1';
        let likeTextColor = c.liked ? '#FF5A5F' : '#A3958A';
        let likeIcon = c.liked ? '❤️' : '🤍';
        
        let replyStyle = isReply 
            ? "margin-left: 42px; padding: 12px 0; border-bottom: none; margin-top: 4px;" 
            : "padding: 16px 0; border-bottom: 1px solid #F6F2EC;";

        return `
            <div style="${replyStyle} animation: slideDownFade 0.3s ease forwards; display: flex; align-items: flex-start;">
                <div style="width: ${isReply ? '28px' : '32px'}; height: ${isReply ? '28px' : '32px'}; background: #FFF4E6; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: ${isReply ? '13px' : '15px'}; flex-shrink: 0; margin-right: 10px;">${c.authorIcon || '🧸'}</div>
                
                <div style="flex: 1; min-width: 0; padding-top: 2px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
                            <span style="font-size: 14px; font-weight: 800; color: #5A4D44;">${window.escapeHTML(c.authorName)}</span>
                            <span style="font-size: 12px; color: #A3958A;">${timeStr}</span>
                        </div>
                        <svg onclick="window.showCommentOptions('${c.id}', '${postId}')" style="cursor:pointer; padding: 4px; margin-right: -4px; flex-shrink: 0;" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A3958A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5"></circle><circle cx="12" cy="5" r="1.5"></circle><circle cx="12" cy="19" r="1.5"></circle></svg>
                    </div>

                    <div style="font-size: 15px; color: #7A6F68; line-height: 1.5; word-break: keep-all; padding-right: 4px; margin-bottom: 10px;">
    ${window.escapeHTML(c.text).replace(/\n/g, '<br>')}
</div>
                    
                    <div style="display: flex; gap: 16px; align-items: center; margin-top: 2px;">
                        <div onclick="window.toggleCommentLike('${c.id}', '${postId}', event)" style="display: inline-flex; align-items: center; gap: 4px; cursor: pointer;">
                            <span style="color: ${likeColor}; font-size: 13px; transition: 0.2s;">${likeIcon}</span>
                            <span style="color: ${likeTextColor}; font-size: 12px; font-weight: 600;">${c.likes || 0}</span>
                        </div>
                        ${!isReply ? `<div onclick="window.prepareReply('${c.id}')" style="font-size: 12px; font-weight: 700; color: #A3958A; cursor: pointer;">답글 달기</div>` : ''}
                    </div>
                </div>
            </div>
        `;
    };

    // 부모 그리기 -> 자식이 있으면 '답글 보기' 버튼 생성 -> 그 안에 자식들 숨겨두기
    parentComments.forEach(parent => {
        html += buildCommentHtml(parent, false);
        
        let replies = childComments.filter(child => child.parentId === parent.id);
        replies.sort((a, b) => a.timestamp - b.timestamp);

        if (replies.length > 0) {
            // 🚨 인스타 스타일 '답글 N개 보기' 토글 버튼 (찌꺼기 선 삭제, 화살표 추가)
            html += `
                <div id="reply-toggle-btn-${parent.id}" onclick="window.toggleReplies('${parent.id}')" style="margin-left: 42px; margin-top: 4px; margin-bottom: 12px; font-size: 13px; font-weight: 800; color: #7F77DD; cursor: pointer; display: inline-block;">
                    답글 ${replies.length}개 보기 ▾
                </div>
                
                <!-- 대댓글이 담길 숨겨진 박스 -->
                <div id="reply-box-${parent.id}" style="display: none; background: #FBF8F3; border-radius: 12px; padding: 4px 12px 12px 0; margin-left: 42px; margin-bottom: 12px;">
            `;
            
            // 박스 안에 대댓글들 채워 넣기
            replies.forEach(reply => {
                let replyHtml = buildCommentHtml(reply, true).replace('margin-left: 42px;', 'margin-left: 12px;'); 
                html += replyHtml;
            });
            
            html += `</div>`;
        }
    });

    listContainer.innerHTML = html;
};

// 4. 답글 열고 닫는 스위치 함수 (선 삭제, 화살표 추가)
window.toggleReplies = function(parentId) {
    const box = document.getElementById('reply-box-' + parentId);
    const btn = document.getElementById('reply-toggle-btn-' + parentId);
    
    if (box && btn) {
        if (box.style.display === 'none') {
            box.style.display = 'block';
            btn.innerText = '답글 숨기기 ▴';
            btn.style.color = '#A3958A';
        } else {
            box.style.display = 'none';
            // 안에 들어있는 대댓글 갯수 다시 계산해서 텍스트 복구
            const replyCount = box.querySelectorAll('div[style*="align-items: flex-start"]').length;
            btn.innerText = `답글 ${replyCount}개 보기 ▾`;
            btn.style.color = '#7F77DD';
        }
    }
};

// 4. 알림 센터 (종 모양) 렌더링 엔진
window.renderNotifications = function() {
    const listArea = document.querySelector('#commNotiOverlay div:nth-child(2)'); // 두번째 div가 리스트 영역
    if (!listArea) return;

    let notis = JSON.parse(localStorage.getItem('tosil_notifications')) || [];
    
    // 알림창 열면 '읽음' 처리
    const unreadCount = notis.filter(n => !n.isRead).length;
    notis = notis.map(n => ({...n, isRead: true}));
    localStorage.setItem('tosil_notifications', JSON.stringify(notis));
    window.updateNotiBadge(); // 빨간점 없애기

    if (notis.length === 0) {
        listArea.innerHTML = `
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%;">
                <div style="font-size: 48px; margin-bottom: 16px; filter: grayscale(100%) opacity(0.5);">📭</div>
                <div style="font-size: 15px; font-weight: 800; color: #A3958A;">아직 새로운 소식이 없어요</div>
            </div>
        `;
        return;
    }

    listArea.style.justifyContent = 'flex-start';
    listArea.style.background = '#FFFFFF';
    
    let html = '<div style="width: 100%;">';
    notis.forEach(n => {
        const diffMins = Math.floor((new Date().getTime() - n.timestamp) / 60000);
        let timeStr = '방금 전';
        if (diffMins >= 1440) timeStr = `${Math.floor(diffMins/1440)}일 전`;
        else if (diffMins >= 60) timeStr = `${Math.floor(diffMins/60)}시간 전`;
        else if (diffMins > 0) timeStr = `${diffMins}분 전`;

        html += `
            <div onclick="window.closeNotiAndOpenPost('${n.postId}')" style="padding: 16px 20px; border-bottom: 1px solid #F6F2EC; cursor: pointer; transition: 0.2s; background: #FFFFFF;" onmouseover="this.style.background='#FBF8F3'" onmouseout="this.style.background='#FFFFFF'">
                <div style="display: flex; gap: 12px; align-items: flex-start;">
                    <div style="font-size: 20px; flex-shrink: 0; margin-top: 2px;">💬</div>
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 14.5px; font-weight: 800; color: #4A413C; margin-bottom: 4px; line-height: 1.4;">
                            <span style="color: #7F77DD;">${n.senderName}</span>님이 내 게시글에 댓글을 남겼습니다.
                        </div>
                        <div style="font-size: 13px; color: #A3958A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 6px;">
                            "${n.postTitle}"
                        </div>
                        <div style="font-size: 11.5px; font-weight: 600; color: #C4B5A9;">${timeStr}</div>
                    </div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    listArea.innerHTML = html;
};

// 종 모양 알림창 열 때 데이터 그리기
document.addEventListener('DOMContentLoaded', () => {
    const notiBtn = document.querySelector('[onclick*="commNotiOverlay"]');
    if (notiBtn) {
        notiBtn.addEventListener('click', () => { window.renderNotifications(); });
    }
});

// 알림창에서 클릭하면 해당 글로 이동
window.closeNotiAndOpenPost = function(postId) {
    document.getElementById('commNotiOverlay').classList.remove('active');
    setTimeout(() => { if(typeof window.openPostDetail === 'function') window.openPostDetail(postId); }, 150);
};

// PWA 앱 아이콘 배지 조작 함수 (서버비 0원 푸시 대체재)
window.updateAppIconBadge = function(unreadCount) {
    if ('setAppBadge' in navigator) {
        if (unreadCount > 0) {
            navigator.setAppBadge(unreadCount).catch((e) => console.warn(e));
        } else {
            navigator.clearAppBadge().catch((e) => console.warn(e));
        }
    }
};

// 종 모양 배지(빨간 점) 끄고 켜는 함수
window.updateNotiBadge = function() {
    let notis = JSON.parse(localStorage.getItem('tosil_notifications')) || [];
    const unreadCount = notis.filter(n => !n.isRead).length;
    const badge = document.querySelector('[onclick*="commNotiOverlay"] span');
    if (badge) {
        badge.style.display = unreadCount > 0 ? 'block' : 'none';
    }
    // 앱 아이콘(바탕화면)에도 빨간 숫자 띄워주기!
    window.updateAppIconBadge(unreadCount);
};

// 앱 켜질 때 빨간 점 세팅
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(window.updateNotiBadge, 500);
});

// ==========================================
// 🚗 [Phase 2] 아빠 카톡으로 카카오내비 직행 쏘기 (에러 완벽 해결본)
// ==========================================
window.sendNaviToDad = function(placeName, address) {
    if (typeof Kakao === 'undefined' || !Kakao.isInitialized()) {
        return window.showToast("🚨 카카오톡 연동이 필요합니다.");
    }

    // 🚨 1. 주소는 빼고 장소 이름만 깔끔하게 인코딩해야 카카오맵이 정확히 찾습니다!
    const searchQuery = encodeURIComponent(placeName);
    const naviUrl = `https://map.kakao.com/link/search/${searchQuery}`;

    Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
            // 🚨 2. 타이틀에 장소 이름을 뽝! 박아서 절대 안 짤리게 만듭니다.
            title: `🚗 목적지: ${placeName}`,
            description: `여보 아기 짐 챙겨서 바로 출발하자 🤍 길 안내 켜놨어`,
            // 🚨 3. 무조건 뜨는 가볍고 귀여운 자동차 아이콘으로 고정!
            imageUrl: 'https://happy-baby0303.github.io/icon-512.png',   // 남의 아이콘(flaticon) 대신 
            link: { mobileWebUrl: naviUrl, webUrl: naviUrl },
        },
        buttons: [
            {
                title: '📍 카카오내비 시작하기',
                link: { mobileWebUrl: naviUrl, webUrl: naviUrl },
            }
        ],
    });
    
    if(navigator.vibrate) navigator.vibrate([20, 50, 20]);
    window.showToast("🚀 남편 카톡으로 내비게이션을 발사했습니다");
};

// ==========================================
// 💰 프리미엄 단일 롤링 배너 자동화 엔진 (터치 스와이프 완벽 적용)
// ==========================================
window.initPremiumBanner = function() {
    const track = document.querySelector('.banner-track');
    const dots = document.querySelectorAll('.banner-dot');
    const wrap = document.querySelector('.premium-banner-wrap');
    
    if (!track || dots.length === 0) return;

    let currentIndex = 0;
    let autoTimer;
    
    // 터치 위치를 기억할 변수들
    let startX = 0;
    let endX = 0;

    // 슬라이드 이동 및 하단 점(도트) 스타일 변경 함수
    const moveSlide = (index) => {
        track.style.transform = `translateX(-${index * 33.333}%)`;
        
        dots.forEach((dot, i) => {
            if (i === index) {
                dot.style.width = '14px';
                dot.style.background = 'var(--primary)';
                dot.style.borderRadius = '4px';
            } else {
                dot.style.width = '5px';
                dot.style.background = 'rgba(127,119,221,0.25)';
                dot.style.borderRadius = '50%';
            }
        });
    };

    // 3초마다 알아서 넘기는 타이머
    const startTimer = () => {
        if (autoTimer) clearInterval(autoTimer);
        autoTimer = setInterval(() => {
            currentIndex = (currentIndex + 1) % dots.length;
            moveSlide(currentIndex);
        }, 3000); 
    };

    const stopTimer = () => clearInterval(autoTimer);

    // ==========================================
    // 스와이프 (터치 드래그) 로직 추가
    // ==========================================
    const handleTouchStart = (e) => {
        stopTimer(); // 터치하는 순간 자동 롤링 정지
        startX = e.type.includes('mouse') ? e.pageX : e.touches[0].clientX;
    };

    const handleTouchMove = (e) => {
        if (!startX) return;
        endX = e.type.includes('mouse') ? e.pageX : e.touches[0].clientX;
    };

    const handleTouchEnd = () => {
        if (!startX || !endX) {
            startTimer(); // 드래그 안 하고 그냥 터치만 했으면 다시 타이머 시작
            return;
        }

        const diffX = startX - endX;
        const threshold = 40; // 40px 이상 움직이면 넘어감 (민감도)

        if (diffX > threshold) {
            // 왼쪽으로 스와이프 (다음 슬라이드)
            currentIndex = (currentIndex + 1) % dots.length;
        } else if (diffX < -threshold) {
            // 오른쪽으로 스와이프 (이전 슬라이드)
            currentIndex = (currentIndex - 1 + dots.length) % dots.length;
        }

        moveSlide(currentIndex);
        
        // 변수 초기화 및 타이머 재시작
        startX = 0;
        endX = 0;
        startTimer();
    };

    startTimer();

    // 모바일 터치 이벤트
    wrap.addEventListener('touchstart', handleTouchStart, { passive: true });
    wrap.addEventListener('touchmove', handleTouchMove, { passive: true });
    wrap.addEventListener('touchend', handleTouchEnd);

    // PC 마우스 드래그 이벤트 (테스트용)
    wrap.addEventListener('mousedown', handleTouchStart);
    wrap.addEventListener('mousemove', handleTouchMove);
    wrap.addEventListener('mouseup', handleTouchEnd);
    wrap.addEventListener('mouseleave', () => {
        if (startX) handleTouchEnd();
        startTimer();
    });
};

// 화면이 그려지고 나서 0.5초 뒤에 스무스하게 롤링 시작
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(window.initPremiumBanner, 500); 
});

// ==========================================
// 🍼 수유량 폭발 성장(뱃골 확장 / 정체기 탈출) 축하 엔진 (현실 버전)
// ==========================================
window.checkFeedPlateauBreakthrough = function() {
    const todayStr = window.getSafeTodayStr();
    
    const lastCelebratedDate = localStorage.getItem('tosil_plateau_celebrated_date');
    if (lastCelebratedDate === todayStr) return;

    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    
   const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = window.getSafeDateStr(yesterday.getTime());

    let todayFeedTotal = 0;
    let yesterdayFeedTotal = 0;

    const nowHour = new Date().getHours();
    const nowMin = new Date().getMinutes();
    const currentMinutesToday = nowHour * 60 + nowMin;

    /* ⚠️ 모유(분)와 이유식(g)까지 ml 로 더했다. 이유식 100g 먹은 날이면 '뱃골이 늘었어요 +100ml' 가 떴다.
          분유 · 유축(ml)만 센다. */
    records.forEach(r => {
        if (r.type === 'feed' && r.amount && r.subType !== '모유' && r.subType !== '이유식') {
            const rDate = new Date(r.timestamp);
            const rDateStr = window.getSafeDateStr(r.timestamp);
            const rMinutes = rDate.getHours() * 60 + rDate.getMinutes();

            if (rDateStr === todayStr) {
                todayFeedTotal += parseInt(r.amount);
            } else if (rDateStr === yesterdayStr) {
                if (rMinutes <= currentMinutesToday) {
                    yesterdayFeedTotal += parseInt(r.amount);
                }
            }
        }
    });

    // 어제 이 시간대보다 오늘 딱 '30ml 이상'만 더 먹어도 뱃골 확장으로 인정!
    // (안전장치: 오늘 총 수유량이 300ml 이상은 넘었을 때만 발동)
    if (yesterdayFeedTotal > 0 && todayFeedTotal >= 300 && todayFeedTotal >= yesterdayFeedTotal + 30) {
        
        localStorage.setItem('tosil_plateau_celebrated_date', todayStr);

        if (typeof window.shootConfetti === 'function') {
            window.shootConfetti();
        }

        if (navigator.vibrate) navigator.vibrate([50, 100, 50]);

        const diff = todayFeedTotal - yesterdayFeedTotal;
        window.showToast(`어제 이 시간보다 <b>${diff}ml</b> 더 먹었어요`);
    }
};

// ==========================================
// 🏅 [마일스톤] 첫 도감 데이터 & 엔진 로직
// ==========================================

// 1. 도감 마스터 데이터 (신생아 ~ 36개월 100가지 감동 순간)
const MILESTONE_DATA = [
    /* ⚠️ 빌드 327 — 열 칸씩 자른 개월 묶음이 발달 시기와 어긋난 칸들을 옮겼다 (아래 MS_STAGE_SIZES 가 묶음별 칸 수).
          첫 영유아 검진(1차는 생후 14~35일)이 7~9개월에, 낯가림(보통 6~8개월 시작 · CDC 9개월)이 1~3개월에,
          네발 기기(WHO 중앙값 8.5개월)가 4~6개월에, 처음 부른 '엄마'(CDC 12개월)가 7~9개월에 있었다.
          id 는 그대로다 — 찍어 둔 칸 · 사진 · 날짜는 안 바뀐다. 화면의 번호(01~100)만 순서를 따른다 */
    // 🌱 신생아기 (0~1개월)
    { id: 'm1', title: '배냇짓', desc: '잠결에 처음으로 빙긋 웃었어요' },
    { id: 'm2', title: '배꼽 떨어진 날', desc: '탯줄이 떨어지고 배꼽이 생겼어요' },
    { id: 'm3', title: '처음 눈 맞춘 날', desc: '엄마 아빠 얼굴을 한참 바라봤어요' },
    { id: 'm4', title: '첫 목욕', desc: '집에서 처음으로 목욕을 했어요' },
    { id: 'm5', title: '첫 손톱 깎기', desc: '작은 손톱을 처음 다듬어 줬어요' },
    { id: 'm6', title: '모빌 따라 보기', desc: '흔들리는 모빌을 눈으로 따라가요' },
    { id: 'm7', title: '보송한 새 피부', desc: '얇은 껍질이 벗겨지고 보송한 피부가 나왔어요' },
    { id: 'm8', title: '첫 외출', desc: '예방접종하러 처음 집 밖에 나갔어요' },
    { id: 'm39', title: '첫 영유아 검진', desc: '처음으로 영유아 건강검진을 받았어요' },
    { id: 'm10', title: '젖병 100ml 다 먹기', desc: '처음으로 100ml를 남김없이 먹었어요' },
    // 🐥 영아기 1 (1~3개월)
    { id: 'm9', title: '옹알이 시작', desc: '"아우, 우" 하고 소리를 내기 시작했어요' },
    { id: 'm11', title: '색깔 알아보기', desc: '알록달록한 모빌에 눈을 반짝여요' },
    { id: 'm12', title: '엎드려 고개 들기', desc: '엎드린 채로 고개를 번쩍 들었어요' },
    { id: 'm13', title: '소리 내어 웃기', desc: '처음으로 소리 내어 깔깔 웃었어요' },
    { id: 'm14', title: '손 빨기', desc: '자기 손을 발견하고 쪽쪽 빨아요' },
    { id: 'm15', title: '손싸개 벗은 날', desc: '두 손으로 이것저것 만져 보기 시작했어요' },
    { id: 'm16', title: '첫 통잠', desc: '밤새 깨지 않고 아침까지 잤어요' },
    { id: 'm17', title: '뒤집기 연습', desc: '몸을 비틀며 뒤집으려고 애써요' },
    { id: 'm18', title: '백일', desc: '건강하게 100일을 맞았어요' },
    { id: 'm19', title: '턱받이 시작', desc: '침이 많아져서 턱받이를 하기 시작했어요' },
    // 🐤 영아기 2 (4~6개월)
    { id: 'm21', title: '첫 뒤집기', desc: '혼자 힘으로 처음 뒤집었어요' },
    { id: 'm22', title: '되집기', desc: '엎드려 있다가 다시 바로 누웠어요' },
    { id: 'm23', title: '발가락 잡기', desc: '자기 발가락을 잡고 입으로 가져가요' },
    { id: 'm24', title: '첫니', desc: '잇몸에서 첫 이가 올라왔어요' },
    { id: 'm25', title: '이유식 첫 숟가락', desc: '처음으로 숟가락으로 미음을 먹었어요' },
    { id: 'm26', title: '빨대컵으로 마시기', desc: '빨대컵으로 물을 쪽 마셨어요' },
    { id: 'm27', title: '첫 간식', desc: '입에서 사르르 녹는 첫 간식을 먹어 봤어요' },
    { id: 'm28', title: '혼자 앉기', desc: '손을 짚지 않고 혼자 앉아 있어요' },
    { id: 'm29', title: '배밀이', desc: '배를 바닥에 대고 앞으로 나아가요' },
    { id: 'm40', title: '카시트에 잘 타기', desc: '울지 않고 카시트에 앉아 있었어요' },
    // 🐾 탐색기 (7~9개월)
    { id: 'm20', title: '낯가림 시작', desc: '엄마 아빠를 알아보고 낯선 사람을 가려요' },
    { id: 'm30', title: '네발 기기', desc: '손과 무릎으로 기어 다니기 시작했어요' },
    { id: 'm31', title: '잼잼 곤지곤지', desc: '손을 쥐었다 폈다 하며 따라 해요' },
    { id: 'm32', title: '짝짜꿍', desc: '두 손을 마주치며 박수를 쳐요' },
    { id: 'm33', title: '까꿍 놀이', desc: '얼굴을 가렸다 보여 주면 까르르 웃어요' },
    { id: 'm34', title: '잡고 서기', desc: '소파를 잡고 두 발로 일어섰어요' },
    { id: 'm35', title: '잡고 옆으로 걷기', desc: '가구를 잡고 옆으로 한 걸음씩 옮겨요' },
    { id: 'm38', title: '첫 감기', desc: '처음으로 열이 나고 아팠어요. 잘 이겨냈어요' },
    // 🚶 걸음마기 (10~12개월)
    { id: 'm41', title: '혼자 서기', desc: '아무것도 잡지 않고 잠깐 서 있었어요' },
    { id: 'm36', title: '처음 부른 "엄마"', desc: '엄마를 보며 "엄마"라고 불렀어요' },
    { id: 'm37', title: '처음 부른 "아빠"', desc: '아빠를 보며 "아빠"라고 불렀어요' },
    { id: 'm42', title: '첫걸음', desc: '스스로 첫발을 내디뎠어요' },
    { id: 'm43', title: '도리도리', desc: '고개를 저어 "싫어"를 표현해요' },
    { id: 'm44', title: '빠이빠이', desc: '헤어질 때 손을 흔들어 인사해요' },
    { id: 'm45', title: '첫돌', desc: '첫 생일을 맞았어요. 돌잡이로 무엇을 잡았나요?' },
    { id: 'm46', title: '유아식 시작', desc: '진밥과 반찬으로 밥을 먹기 시작했어요' },
    { id: 'm47', title: '우유 마시기 시작', desc: '분유 대신 우유를 마시기 시작했어요' },
    { id: 'm49', title: '숟가락 쥐기', desc: '숟가락을 쥐고 혼자 먹어 보려 해요' },
    { id: 'm50', title: '첫 뽀뽀', desc: '입술을 내밀어 뽀뽀해 줬어요' },
    // 🏃 활동기 (13~18개월)
    { id: 'm51', title: '첫 이발', desc: '처음으로 머리를 잘랐어요' },
    { id: 'm52', title: '첫 신발', desc: '신발을 신고 밖에서 걸어 봤어요' },
    { id: 'm48', title: '어금니', desc: '어금니가 나서 꼭꼭 씹어 먹어요' },
    { id: 'm53', title: '키즈카페 첫 나들이', desc: '키즈카페에서 신나게 놀았어요' },
    { id: 'm54', title: '동물 소리 흉내', desc: '"멍멍", "어흥" 하고 동물 소리를 따라 해요' },
    { id: 'm55', title: '첫 바다', desc: '처음으로 바다와 모래를 봤어요' },
    { id: 'm57', title: '컵으로 마시기', desc: '컵을 들고 흘리지 않고 마셔요' },
    { id: 'm59', title: '블록 쌓기', desc: '블록을 두세 개 쌓아 올렸어요' },
    { id: 'm60', title: '계단 오르기', desc: '손을 잡고 한 칸씩 계단을 올라요' },
    { id: 'm64', title: '첫 낙서', desc: '크레용으로 처음 선을 그었어요' },
    // 🎨 발달 폭발기 (19~24개월)
    { id: 'm56', title: '두 단어로 말하기', desc: '"엄마 맘마"처럼 두 단어를 이어 말해요' },
    { id: 'm58', title: '공 던지기', desc: '공을 앞으로 힘껏 던져요' },
    { id: 'm62', title: '양치와 친해진 날', desc: '칫솔질을 싫어하지 않게 됐어요' },
    { id: 'm63', title: '스티커 놀이', desc: '여기저기 스티커를 붙이며 놀아요' },
    { id: 'm65', title: '미끄럼틀 혼자 타기', desc: '혼자 계단을 올라 미끄럼틀을 탔어요' },
    { id: 'm66', title: '배변 연습 시작', desc: '아기 변기와 친해지기 시작했어요' },
    { id: 'm67', title: '변기에 첫 쉬', desc: '기저귀가 아닌 변기에 처음 쉬를 했어요' },
    { id: 'm68', title: '양말 신기', desc: '혼자 양말을 신어 보려고 애써요' },
    { id: 'm69', title: '첫 심부름', desc: '"아빠 갖다줘" 심부름을 해냈어요' },
    { id: 'm70', title: '친구 이름 부르기', desc: '친구 이름을 기억하고 불러요' },
    { id: 'm88', title: '첫 치과 검진', desc: '치과 의자에 앉아 입을 크게 벌렸어요' },
    // 🛴 엉아/누나 모드 (25~30개월)
    { id: 'm61', title: '두 발로 뛰기', desc: '두 발을 모아 콩콩 뛰었어요' },
    { id: 'm71', title: '세발자전거', desc: '페달을 밟아 앞으로 나아갔어요' },
    { id: 'm72', title: '첫 가위질', desc: '안전 가위로 종이를 잘라 봤어요' },
    { id: 'm75', title: '"왜?" 시작', desc: '무엇이든 "왜?"라고 묻기 시작했어요' },
    { id: 'm76', title: '노래하며 율동', desc: '노래에 맞춰 율동을 따라 해요' },
    { id: 'm77', title: '바지 혼자 입기', desc: '스스로 바지를 입었어요' },
    { id: 'm78', title: '첫 킥보드', desc: '한 발로 밀며 킥보드를 탔어요' },
    { id: 'm79', title: '우산 쓰기', desc: '비 오는 날 작은 우산을 들고 걸었어요' },
    { id: 'm80', title: '첫 젓가락질', desc: '연습용 젓가락으로 반찬을 집어 봤어요' },
    // 🌟 완성기 (31~36개월)
    { id: 'm73', title: '열까지 세기', desc: '하나부터 열까지 순서대로 세요' },
    { id: 'm74', title: '색깔 이름', desc: '빨강, 파랑, 노랑을 구별해요' },
    { id: 'm81', title: '낮잠 없이 보낸 날', desc: '처음으로 낮잠 없이 밤까지 놀았어요' },
    { id: 'm82', title: '혼자 손 씻기', desc: '발판에 올라 스스로 손을 씻어요' },
    { id: 'm83', title: '퍼즐 완성', desc: '조각을 맞춰 퍼즐을 완성했어요' },
    { id: 'm84', title: '역할 놀이', desc: '엄마 아빠 흉내를 내며 소꿉놀이를 해요' },
    { id: 'm85', title: '인형 돌보기', desc: '인형을 토닥토닥 재워 줘요' },
    { id: 'm86', title: '내 물건 챙기기', desc: '나갈 때 좋아하는 장난감을 챙겨요' },
    { id: 'm87', title: '첫 공연 관람', desc: '영화관이나 공연장에서 끝까지 봤어요' },
    { id: 'm89', title: '신발 혼자 신기', desc: '찍찍이를 붙여 혼자 신발을 신어요' },
    { id: 'm90', title: '마음을 말로', desc: '"화났어", "기분 좋아" 하고 마음을 말해요' },
    // 🎒 드디어 사회로! (스페셜 모먼트)
    { id: 'm91', title: '첫 소풍', desc: '도시락을 싸서 처음 소풍을 갔어요' },
    { id: 'm92', title: '마스크 혼자 쓰기', desc: '끈을 귀에 걸어 스스로 마스크를 써요' },
    { id: 'm93', title: '친구에게 양보', desc: '친구에게 장난감을 먼저 빌려줬어요' },
    { id: 'm94', title: '글자에 관심', desc: '간판과 책의 글자를 가리키며 물어봐요' },
    { id: 'm95', title: '이름 쓰기', desc: '자기 이름을 닮은 모양을 그려 봤어요' },
    { id: 'm96', title: '그네 혼자 타기', desc: '발을 굴러 혼자 그네를 타요' },
    { id: 'm97', title: '안마해 주기', desc: '작은 손으로 어깨를 주물러 줬어요' },
    { id: 'm98', title: '약 잘 먹기', desc: '쓴 약도 꿀꺽 잘 삼켰어요' },
    { id: 'm99', title: '첫 상장', desc: '어린이집에서 첫 상장을 받아 왔어요' },
    { id: 'm100', title: '어린이집 첫 등원', desc: '처음으로 어린이집에 갔어요' }
];

const TOTAL_MILESTONES = 100; // 최종 기획 목표치

// 2. 도감 진행도 업데이트 (중복 텍스트 픽스 & 새로고침 완벽 연동)
window.updateMilestoneCounter = function(isFromClick = false) {
    let achieved = [];
    try {
        achieved = JSON.parse(localStorage.getItem('tosil_milestones')) || [];
    } catch(e) { achieved = []; }
    
    let countText = `${achieved.length}/100`;
    
    // 메인 홈 화면 버튼 카운터 업데이트
    const homeCounterEl = document.getElementById('milestone-counter');
    if(homeCounterEl) {
        homeCounterEl.innerText = countText;
        homeCounterEl.style.display = 'inline-block'; 
        
        // 하얀색 찌꺼기 삭제! 배경에 맞는 진한 보라색으로 텍스트 색상 고정
        homeCounterEl.style.color = '#6A61CE'; 
        homeCounterEl.style.fontWeight = '900';
        
        // 🚨 도장을 찍었을 때만 쫀득하게 튀어오르는 애니메이션 발동!
        if (isFromClick) {
            homeCounterEl.style.transition = 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
            homeCounterEl.style.transform = 'scale(1.3)';
            homeCounterEl.style.color = '#B98A2E'; // 도장 찍을 땐 주황색으로 반짝
            setTimeout(() => {
                homeCounterEl.style.transform = 'scale(1)';
                homeCounterEl.style.color = '#6A61CE'; // 애니메이션 끝나면 다시 보라색 복구
            }, 300);
        }
    }
    
    // 바텀 시트 안쪽 카운터 업데이트
    const sheetCounterEl = document.getElementById('sheet-counter');
    if(sheetCounterEl) sheetCounterEl.innerText = `${achieved.length} / 100`;
};

// 2. 🚀 앱이 켜지자마자 무조건 숫자를 복구시키는 자동 실행 스위치!
document.addEventListener("DOMContentLoaded", () => {
    // HTML이 다 그려지고 난 뒤 0.1초 뒤에 내 폰에 저장된 도장 개수를 홈 화면에 뽝! 박아줍니다.
    setTimeout(() => {
        if(typeof window.updateMilestoneCounter === 'function') {
            window.updateMilestoneCounter(false); // 애니메이션 없이 숫자만 조용히 복구
        }
    }, 100);
});

// 3. 바텀 시트 열기 & 목록
/* ⚠️ 100칸이 한 줄로 (9천 px 넘게) 이어져 있었다. 아기마다 크는 순서가 다른데
      '첫걸음' 하나 찍으려면 손가락으로 한참 내려가며 찾아야 했다.
      → 맨 위 찾기 칸 (한두 글자 · 비슷한 말 · 초성 'ㄷㅈㄱ' 도) + 개월별로 접고 펴는 묶음.
        지금 개월 묶음은 '지금 여기' 를 달고 펼쳐 둔다. 순서와 상관없이 아무 칸이나 바로 찍는 건 그대로.
      줄 모양(.milestone-item · onclick · 맨 끝 도장 칸)은 그대로 — milestonebook.js 가 도장 앞에 액자를 끼운다. */
const MS_STAGES = [
    { range: '0~1개월',   name: '모든 게 처음인 한 달' },
    { range: '1~3개월',   name: '눈 맞추고 웃는 시기' },
    { range: '4~6개월',   name: '뒤집고 앉는 시기' },
    { range: '7~9개월',   name: '기고 잡고 서는 시기' },
    { range: '10~12개월', name: '첫걸음과 첫돌' },
    { range: '13~18개월', name: '걷고 말이 트이는 시기' },
    { range: '19~24개월', name: '뭐든 혼자 해 보는 시기' },
    { range: '25~30개월', name: '"왜?"가 많아지는 시기' },
    { range: '31~36개월', name: '마음을 말로 하는 시기' },
    { range: '사회로 한 걸음', name: '어린이집 · 친구 · 첫 소풍' }
];
/* 묶음마다 칸 수 — 개월에 맞게 칸을 옮기면서 열 칸씩이 아니게 됐다 (빌드 327 · 합 100) */
const MS_STAGE_SIZES = [10, 10, 10, 8, 11, 10, 11, 9, 11, 10];
const msStageStart = (si) => MS_STAGE_SIZES.slice(0, si).reduce((a, b) => a + b, 0);
const msStageItems = (si) => (si >= 0 && si < MS_STAGE_SIZES.length) ? MILESTONE_DATA.slice(msStageStart(si), msStageStart(si) + MS_STAGE_SIZES[si]) : [];
const msStageOfIndex = (at) => { let s = 0; for (let i = 0; i < MS_STAGE_SIZES.length; i++) { s += MS_STAGE_SIZES[i]; if (at < s) return i; } return -1; };

// 제목 · 설명에 없는 말로 찾을 때 (엄마들이 실제로 쓰는 말)
const MS_ALIAS = {
    '이': ['m24', 'm48'], '이빨': ['m24', 'm48', 'm62', 'm88'], '치아': ['m24', 'm48', 'm62', 'm88'], '이앓이': ['m24', 'm48'],
    '걷기': ['m35', 'm41', 'm42'], '걸음마': ['m35', 'm41', 'm42'],
    '기기': ['m29', 'm30'], '기어가기': ['m29', 'm30'], '포복': ['m29'],
    '목가누기': ['m12'], '엎드리기': ['m12', 'm29'], '터미타임': ['m12', 'm29'], '뒤집기': ['m22'],
    '웃음': ['m1', 'm13', 'm33'], '미소': ['m1', 'm13'],
    '수면': ['m16', 'm81'], '밤잠': ['m16'],
    '말하기': ['m9', 'm36', 'm37', 'm56', 'm90'], '단어': ['m36', 'm37', 'm56'],
    '접종': ['m8'], '예방접종': ['m8'], '주사': ['m8'], '병원': ['m8', 'm38', 'm39', 'm88'],
    '아픈': ['m38', 'm98'], '아파': ['m38', 'm98'], '열나': ['m38'],
    '기저귀': ['m66', 'm67'], '응가': ['m66', 'm67'], '대소변': ['m66', 'm67'],
    '미용실': ['m51'], '머리카락': ['m51'], '옷입기': ['m68', 'm77', 'm89'],
    '놀이터': ['m65', 'm96'], '박수': ['m32'], '손뼉': ['m32'],
    '그림': ['m64', 'm95'], '색칠': ['m64'], '숫자': ['m73'], '한글': ['m94', 'm95'],
    '유치원': ['m99', 'm100'], '수유': ['m10'], '분유': ['m10', 'm47'],
    '생일': ['m45'], '돌잔치': ['m45'], '감정': ['m90']
};

const msUI = window.__msUI || (window.__msUI = { q: '', open: null, pop: null });

function msEsc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// 지금 개월 수가 든 묶음 (모르면 -1)
function msStageNow() {
    const m = (typeof window.babyAgeMonths === 'function') ? window.babyAgeMonths() : null;
    if (m === null || m === undefined || isNaN(m)) return -1;
    if (m < 1) return 0;
    if (m <= 3) return 1;
    if (m <= 6) return 2;
    if (m <= 9) return 3;
    if (m <= 12) return 4;
    if (m <= 18) return 5;
    if (m <= 24) return 6;
    if (m <= 30) return 7;
    if (m <= 36) return 8;
    return 9;
}

function msAchieved() {
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem('tosil_milestones')) || []; } catch (e) { raw = []; }
    const ids = [], dates = {};
    raw.forEach(a => {
        if (typeof a === 'string') ids.push(a);
        else if (a && a.id) { ids.push(a.id); dates[a.id] = a.date; }
    });
    return { ids, dates };
}

/* ---------- 찾기 ----------
   한글은 치는 동안 '뒤' → '뒺' → '뒤지' → '뒤집' 처럼 글자가 바뀐다.
   마지막 글자는 '이 글자로 시작하는 말' 로 보고 (받침이 다음 글자로 넘어가는 중인 것도),
   홀자음은 그 자음으로 시작하는 글자 전부로 본다 — 그래서 'ㄷㅈㄱ' 으로도 '뒤집기' 가 나온다. */
const MS_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
// 받침 번호 → [남는 받침 번호, 다음 글자 첫소리]
const MS_JONG = { 1: [0, 'ㄱ'], 2: [0, 'ㄲ'], 3: [1, 'ㅅ'], 4: [0, 'ㄴ'], 5: [4, 'ㅈ'], 6: [4, 'ㅎ'], 7: [0, 'ㄷ'],
    8: [0, 'ㄹ'], 9: [8, 'ㄱ'], 10: [8, 'ㅁ'], 11: [8, 'ㅂ'], 12: [8, 'ㅅ'], 13: [8, 'ㅌ'], 14: [8, 'ㅍ'], 15: [8, 'ㅎ'],
    16: [0, 'ㅁ'], 17: [0, 'ㅂ'], 18: [17, 'ㅅ'], 19: [0, 'ㅅ'], 20: [0, 'ㅆ'], 21: [0, 'ㅇ'], 22: [0, 'ㅈ'],
    23: [0, 'ㅊ'], 24: [0, 'ㅋ'], 25: [0, 'ㅌ'], 26: [0, 'ㅍ'], 27: [0, 'ㅎ'] };

function msChoClass(ch) {
    const i = MS_CHO.indexOf(ch);
    if (i < 0) return null;
    const s = 0xAC00 + i * 588;
    return '[' + ch + String.fromCharCode(s) + '-' + String.fromCharCode(s + 587) + ']';
}

function msPattern(q) {
    const chars = Array.from(q);
    return chars.map((ch, i) => {
        const cho = msChoClass(ch);
        if (cho) return cho;
        const c = ch.charCodeAt(0);
        if (i === chars.length - 1 && c >= 0xAC00 && c <= 0xD7A3) {
            const jong = (c - 0xAC00) % 28;
            if (!jong) return '[' + ch + '-' + String.fromCharCode(c + 27) + ']';
            const sp = MS_JONG[jong];
            return '(?:' + ch + '|' + String.fromCharCode(c - jong + sp[0]) + '\\s*' + msChoClass(sp[1]) + ')';
        }
        return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('\\s*');
}

// id → { at, len } (제목에서 찾은 자리. 설명 · 비슷한 말로 찾았으면 at = -1)
function msSearch(raw) {
    const q = String(raw || '').replace(/\s+/g, '').toLowerCase();
    if (!q) return null;
    let re, head;
    try { const p = msPattern(q); re = new RegExp(p, 'i'); head = new RegExp('^' + p, 'i'); }
    catch (e) { return {}; }

    const extra = {};
    Object.keys(MS_ALIAS).forEach(k => { if (head.test(k)) MS_ALIAS[k].forEach(id => { extra[id] = 1; }); });
    // '6개월' · '6' 처럼 개월 수로 찾으면 그 개월 묶음
    const mm = q.match(/^(\d{1,2})[ㄱ-ㅎㅏ-ㅣ가-힣]{0,2}$/);
    if (mm) {
        const n = Number(mm[1]);
        const si = n < 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : n <= 12 ? 4 : n <= 18 ? 5 : n <= 24 ? 6 : n <= 30 ? 7 : n <= 36 ? 8 : -1;
        if (si > -1) msStageItems(si).forEach(it => { extra[it.id] = 1; });
    }

    const long = Array.from(q).length >= 2;          // 한 글자는 제목에서만 (설명까지 보면 거의 다 걸린다)
    const hits = {};
    MILESTONE_DATA.forEach(it => {
        const t = re.exec(it.title);
        if (t) hits[it.id] = { at: t.index, len: t[0].length };
        else if (extra[it.id] || (long && re.test(it.desc))) hits[it.id] = { at: -1, len: 0 };
    });
    return hits;
}

/* ---------- 한 줄 (모양은 예전 그대로) ---------- */
function msRowHTML(item, index, ach, hit) {
    const isDone = ach.ids.includes(item.id);
    const doneDate = String(ach.dates[item.id] || '기억해둘게요 🤍');
    const formattedNum = String(index + 1).padStart(2, '0');

    /* ⚠️ 해낸 칸만 분홍 · 빨강 그라데이션이라 앱의 다른 화면과 따로 놀았다. 종이색 + 금색으로 */
    const cardBg = isDone ? '#FCF8F1' : 'var(--bg-card)';
    const cardBorder = isDone ? '1px solid #E8D9BC' : '1px solid var(--border)';
    const numBg = isDone ? '#B98A2E' : 'var(--bg-sub)';
    const numColor = isDone ? '#FFFFFF' : '#A3958A';
    const pop = (msUI.pop === item.id) ? ' class="ms-pop"' : '';

    const stampHtml = isDone
        ? `<div${pop} style="width: 28px; height: 28px; border-radius: 50%; background: #4A413C; color: #FFF; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 900;">✓</div>`
        : `<div style="width: 28px; height: 28px; border-radius: 50%; border: 2px solid #EDE6DE; background: transparent; display: flex; align-items: center; justify-content: center;"></div>`;

    let displayDate = doneDate;
    if (doneDate.includes('기억해둘게요') || doneDate.includes('예전 기록')) {
        displayDate = '날짜 기록';
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(doneDate)) {
        const p = doneDate.split('-');
        displayDate = `${p[0]}. ${Number(p[1])}. ${Number(p[2])}.`;
    }

    // 찾은 글자에 살짝 금색 밑칠
    let title = msEsc(item.title);
    if (hit && hit.at > -1) {
        const t = item.title;
        title = msEsc(t.slice(0, hit.at)) + '<mark class="ms-hl">' + msEsc(t.substr(hit.at, hit.len)) + '</mark>' + msEsc(t.slice(hit.at + hit.len));
    }

    return `
            <div class="milestone-item ${isDone ? 'achieved' : ''}" onclick="window.toggleMilestone('${item.id}')" style="background: ${cardBg}; border: ${cardBorder}; padding: 15px 14px; margin-bottom: 10px; border-radius: 18px; display: flex; align-items: center; cursor: pointer; transition: all 0.2s ease;">
                <div style="width: 32px; height: 32px; background: ${numBg}; border-radius: 10px; font-size: 13px; font-weight: 900; color: ${numColor}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-right: 12px;">
                    ${formattedNum}
                </div>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; margin-right: 8px;">
                    <div style="font-size: 15px; font-weight: 900; color: var(--text-m); margin-bottom: 4px; letter-spacing: -0.3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</div>
                    <div style="font-size: 12.5px; font-weight: 600; color: var(--text-s); line-height: 1.35; margin-bottom: ${isDone ? '8px' : '0'}; word-break: keep-all;">${msEsc(item.desc)}</div>
                    ${isDone ? `<div onclick="event.stopPropagation(); window.editMilestoneDate && window.editMilestoneDate('${item.id}')" style="font-size: 11px; font-weight: 800; color: #8A6A2A; display: inline-flex; align-items: center; background: #FFFFFF; border: 1px solid rgba(185, 138, 46, 0.35); padding: 5px 8px; border-radius: 6px; cursor: pointer; align-self: flex-start; white-space: nowrap;">${bnIco('cal', 14, 1)}${displayDate} ▾</div>` : ``}
                </div>
                <!-- 우측: 도장 (milestonebook.js가 이 녀석 바로 앞에 빈 액자를 꽂아넣음) -->
                <div style="flex-shrink: 0; display: flex; align-items: center; justify-content: center; min-width: 28px;">
                    ${stampHtml}
                </div>
            </div>`;
}

/* ---------- 개월 묶음 머리 (모은 만큼 금색 고리) ---------- */
function msStageHead(st, si, done, total, open, isNow) {
    const R = 16, C = 2 * Math.PI * R;
    const ring = done >= total
        ? `<div style="width: 42px; height: 42px; border-radius: 50%; background: #B98A2E; color: #FFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 900; flex-shrink: 0;">✓</div>`
        : `<div style="position: relative; width: 42px; height: 42px; flex-shrink: 0;">
                <svg width="42" height="42" viewBox="0 0 42 42" style="display: block; transform: rotate(-90deg);">
                    <circle cx="21" cy="21" r="${R}" fill="none" stroke="#EDE6DE" stroke-width="4"></circle>
                    ${done ? `<circle cx="21" cy="21" r="${R}" fill="none" stroke="#B98A2E" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C * done / total).toFixed(2)} ${C.toFixed(2)}"></circle>` : ''}
                </svg>
                <span style="position: absolute; top: 0; right: 0; bottom: 0; left: 0; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 900; letter-spacing: -0.5px; color: ${done ? '#8A6A2A' : '#A3958A'};">${done}<span style="font-size: 9px; font-weight: 800; opacity: 0.75;">/${total}</span></span>
            </div>`;
    return `
        <div class="ms-stage" data-stage="${si}" role="button" aria-expanded="${open ? 'true' : 'false'}" onclick="window.msToggleStage(${si})" style="display: flex; align-items: center; gap: 12px; padding: 12px 14px 12px 12px; margin: 0 0 10px; border-radius: 18px; cursor: pointer; background: var(--bg-card); border: 1px solid ${isNow ? 'rgba(185, 138, 46, 0.5)' : 'var(--border)'};">
            ${ring}
            <div style="flex: 1; min-width: 0;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                    <span style="font-size: 16px; font-weight: 900; color: var(--text-m); letter-spacing: -0.4px;">${msEsc(st.range)}</span>
                    ${isNow ? `<span style="font-size: 10.5px; font-weight: 900; color: #8A6A2A; background: #F6EEDD; padding: 3px 8px; border-radius: 8px;">지금 여기</span>` : ''}
                </div>
                <div style="font-size: 12.5px; font-weight: 700; color: var(--text-sub); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${msEsc(st.name)}</div>
            </div>
            <svg width="20" height="20" viewBox="0 0 24 24" style="flex-shrink: 0; transition: transform .2s ease; transform: rotate(${open ? 180 : 0}deg);"><path d="M6 9l6 6 6-6" fill="none" stroke="#A3958A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path></svg>
        </div>`;
}

function msOpenList() {
    if (!Array.isArray(msUI.open)) {
        const now = msStageNow();
        msUI.open = [now >= 0 ? now : 0];
    }
    return msUI.open;
}

function msListHTML() {
    const ach = msAchieved();
    const q = String(msUI.q || '').trim();
    let html = '';

    if (!q) {
        const now = msStageNow();
        const open = msOpenList();
        html += `
    <button onclick="window.openPostcardPicker()" style="width: 100%; background: var(--bg-card); color: var(--text-m); border: 1px solid var(--border); padding: 13px; border-radius: 16px; font-size: 14px; font-weight: 800; margin-bottom: 16px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: 0.2s;">
        ${bnIco('mail', 17, 1)}사진 붙인 순간을 엽서로 만들기
    </button>
    <div id="milestone-capture-area" style="background: transparent; padding-bottom: 10px;">`;
        MS_STAGES.forEach((st, si) => {
            const items = msStageItems(si);
            if (!items.length) return;
            const done = items.filter(it => ach.ids.includes(it.id)).length;
            const isOpen = open.indexOf(si) > -1;
            html += msStageHead(st, si, done, items.length, isOpen, si === now && si < 9);
            if (isOpen) {
                html += '<div class="ms-stage-body" style="padding: 0 0 12px;">' +
                    items.map(it => msRowHTML(it, MILESTONE_DATA.indexOf(it), ach, null)).join('') + '</div>';
            }
        });
        return html + '</div>';
    }

    const hits = msSearch(q) || {};
    const n = Object.keys(hits).length;
    if (!n) {
        return `
    <div style="text-align: center; padding: 44px 16px 30px;">
        <div style="font-size: 15px; font-weight: 900; color: var(--text-m); margin-bottom: 8px;">찾는 순간이 도감에 없어요</div>
        <div style="font-size: 13px; font-weight: 600; color: var(--text-sub); line-height: 1.6; word-break: keep-all;">‘걸음’, ‘이’, ‘잠’처럼 짧게 찾아보세요</div>
    </div>`;
    }
    html += `<div style="font-size: 12.5px; font-weight: 800; color: var(--text-sub); margin: 0 4px 12px;">찾은 순간 ${n}개</div>
    <div id="milestone-capture-area" style="background: transparent; padding-bottom: 10px;">`;
    MS_STAGES.forEach((st, si) => {
        const items = msStageItems(si).filter(it => hits[it.id]);
        if (!items.length) return;
        html += `<div style="display: flex; align-items: baseline; gap: 7px; margin: 4px 4px 9px;">
            <span style="font-size: 13px; font-weight: 900; color: #8A6A2A;">${msEsc(st.range)}</span>
            <span style="font-size: 12px; font-weight: 700; color: var(--text-sub); min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${msEsc(st.name)}</span>
        </div>`;
        html += items.map(it => msRowHTML(it, MILESTONE_DATA.indexOf(it), ach, hits[it.id])).join('');
    });
    return html + '</div>';
}

function msRenderList() {
    const list = document.getElementById('ms-list');
    if (!list) return;
    list.innerHTML = msListHTML();
    msUI.pop = null;                                         // 도장 찍는 몸짓은 한 번만
    const clr = document.getElementById('ms-q-clear');
    if (clr) clr.style.display = String(msUI.q || '').trim() ? 'flex' : 'none';
    // 액자를 바로 끼운다 (기다리면 빈 줄이 먼저 보였다가 액자가 튀어나온다)
    if (typeof window.refreshMilestoneFrames === 'function') { try { window.refreshMilestoneFrames(); } catch (e) {} }
}

// 지금 개월 묶음이 아래에 숨어 있으면 그 머리가 맨 위에 오게
function msScrollTo(si, smooth) {
    const c = document.getElementById('milestone-list-container');
    const h = c && c.querySelector('.ms-stage[data-stage="' + si + '"]');
    if (!h) return;
    const head = document.getElementById('ms-head');
    const top = h.getBoundingClientRect().top - c.getBoundingClientRect().top;
    if (top > 0 && top < c.clientHeight * 0.42) return;      // 이미 잘 보인다
    const to = Math.max(0, c.scrollTop + top - (head ? head.offsetHeight : 0) - 2);
    if (smooth && c.scrollTo) c.scrollTo({ top: to, behavior: 'smooth' });
    else c.scrollTop = to;
}

window.msToggleStage = function (si) {
    const open = msOpenList();
    const i = open.indexOf(si);
    if (i > -1) open.splice(i, 1); else open.push(si);
    if (navigator.vibrate) navigator.vibrate(8);
    msRenderList();
    if (i < 0) msScrollTo(si, true);
};

function msEnsureShell(container) {
    if (!document.getElementById('ms-style')) {
        const st = document.createElement('style');
        st.id = 'ms-style';
        st.textContent =
            '#ms-q::placeholder { color: var(--text-sub); font-weight: 600; opacity: 1; }' +
            '#ms-q::-webkit-search-cancel-button { -webkit-appearance: none; display: none; }' +
            '.ms-stage { -webkit-tap-highlight-color: transparent; transition: transform .15s ease; }' +
            '.ms-stage:active { transform: scale(0.985); }' +
            'mark.ms-hl { background: rgba(185, 138, 46, 0.22); color: inherit; border-radius: 4px; padding: 0 1px; }' +
            '@keyframes msPop { 0% { transform: scale(0.3); } 60% { transform: scale(1.2); } 100% { transform: scale(1); } }' +
            '.ms-pop { animation: msPop .4s cubic-bezier(.2, .9, .3, 1.2); }';
        document.head.appendChild(st);
    }
    if (document.getElementById('ms-head')) return;

    container.innerHTML = `
    <div id="ms-head" style="position: sticky; top: 0; z-index: 3; background: var(--bg-main); padding: 0 0 12px;">
        <div style="display: flex; align-items: center; gap: 9px; height: 48px; padding: 0 6px 0 15px; background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px;">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="flex-shrink: 0;"><circle cx="11" cy="11" r="7" fill="none" stroke="#A3958A" stroke-width="2.4"></circle><path d="M20.5 20.5l-4.2-4.2" fill="none" stroke="#A3958A" stroke-width="2.4" stroke-linecap="round"></path></svg>
            <input id="ms-q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="첫 순간 찾기" placeholder="찾아보기 · 뒤집기, 첫니, 걸음마" style="flex: 1; min-width: 0; height: 100%; border: none; outline: none; padding: 0; font-size: 16px; font-weight: 700; font-family: inherit; -webkit-appearance: none; appearance: none;">
            <button id="ms-q-clear" type="button" aria-label="지우기" style="display: none; flex-shrink: 0; width: 34px; height: 34px; border: none; border-radius: 50%; background: transparent; align-items: center; justify-content: center; cursor: pointer; padding: 0;">
                <span style="width: 24px; height: 24px; border-radius: 50%; background: var(--bg-sub); color: var(--text-sub); font-size: 14px; line-height: 24px; text-align: center;">×</span>
            </button>
        </div>
    </div>
    <div id="ms-list"></div>`;

    const inp = document.getElementById('ms-q');
    const clr = document.getElementById('ms-q-clear');
    inp.addEventListener('input', () => {
        msUI.q = inp.value;
        msRenderList();
        container.scrollTop = 0;
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    clr.addEventListener('click', () => {
        inp.value = '';
        msUI.q = '';
        msRenderList();
        container.scrollTop = 0;
        msScrollTo(msStageNow());
        inp.focus();
    });
}

window.openMilestoneModal = function() {
    const sheet = document.getElementById('milestone-bottom-sheet');
    const container = document.getElementById('milestone-list-container');
    if (!sheet || !container) return;
    // 도장을 찍거나 날짜를 고쳐서 다시 그릴 때는 찾던 말 · 펼친 묶음 · 스크롤을 그대로 둔다
    const fresh = !sheet.classList.contains('show');
    if (fresh && navigator.vibrate) navigator.vibrate(15);

    const sheetContent = sheet.querySelector('.bottom-sheet-content');
    if (sheetContent) {
        sheetContent.style.background = 'var(--bg-main)';
        sheetContent.style.border = 'none';
        sheetContent.style.height = '85vh';      // 찾은 게 몇 줄뿐이어도 창 높이가 줄었다 늘었다 하지 않게
    }
    const sheetHeader = sheet.querySelector('.sheet-header');
    if (sheetHeader) {
        sheetHeader.style.background = 'var(--bg-main)';
        sheetHeader.style.borderBottom = 'none';
        sheetHeader.style.marginBottom = '14px';
    }
    const sheetHeaderTitle = sheet.querySelector('.sheet-header h3');
    if (sheetHeaderTitle) sheetHeaderTitle.style.color = 'var(--text-m)';

    msEnsureShell(container);
    if (fresh) {
        msUI.q = '';
        msUI.open = null;
        const inp = document.getElementById('ms-q');
        if (inp) inp.value = '';
    }
    msRenderList();
    sheet.classList.add('show');
    if (fresh) {
        container.scrollTop = 0;
        msScrollTo(msStageNow());
    }
};

// 4. 바텀 시트 닫기 (이 함수는 기존 그대로 유지)
window.closeMilestoneModal = function() {
    document.getElementById('milestone-bottom-sheet').classList.remove('show');
};

// 5. 도장 찍기 · 지우기
/* 백일 · 첫돌은 날짜가 정해진 날이다. 며칠 지나 찍어도 그날(태어난 날 + 99일 · 첫 생일)로 남긴다.
   ⚠️ 찍은 날(오늘)로 적혀서, 배냇함에 백일 카드와 '처음 해낸 일 · 백일' 이 다른 날 따로 나왔다.
      아직 그날이 안 왔으면 예전처럼 오늘로. 날짜 칸(📅)을 눌러 언제든 고칠 수 있다. */
const MS_FIXED_DAY = { m18: { days: 99, name: '백일' }, m45: { months: 12, name: '첫돌' } };
function msFixedDay(id) {
    const f = MS_FIXED_DAY[id];
    const s = localStorage.getItem('tosil_startDate');
    if (!f || !s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const b = window.parseLocalDate(s);
    let d;
    if (f.days) d = new Date(b.getFullYear(), b.getMonth(), b.getDate() + f.days);
    else {
        // 2월 29일생의 첫돌은 2월 28일 (anniversaries.js 와 같게)
        const last = new Date(b.getFullYear(), b.getMonth() + f.months + 1, 0).getDate();
        d = new Date(b.getFullYear(), b.getMonth() + f.months, Math.min(b.getDate(), last));
    }
    return d.getTime() <= Date.now() ? d : null;
}

/* 잘못 눌러 도장을 지우면 날짜까지 같이 사라졌다 (다시 찍으면 오늘 날짜).
   5초 동안 '되돌리기' — 지우기 전 날짜 · 자리 그대로 돌아온다. */
function msUndoBar(id, info) {
    const item = MILESTONE_DATA.find(m => m.id === id);
    const old = document.getElementById('ms-undo-bar');
    if (old) old.remove();
    clearTimeout(msUndoBar._t);

    const bar = document.createElement('div');
    bar.id = 'ms-undo-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('style', 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);width:88%;max-width:400px;box-sizing:border-box;' +
        'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 8px 8px 20px;border-radius:20px;' +
        'background:rgba(49,51,63,0.95);color:#FFFFFF;box-shadow:0 8px 24px rgba(0,0,0,0.2);z-index:10000010;opacity:0;transition:opacity .25s ease;');
    const line = document.createElement('span');
    line.setAttribute('style', 'min-width:0;flex:1;font-size:14px;font-weight:800;line-height:1.4;word-break:keep-all;');
    line.textContent = '‘' + (item ? item.title : '') + '’ 도장을 지웠어요';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '되돌리기';
    btn.setAttribute('style', 'flex-shrink:0;padding:10px 12px;border:none;border-radius:14px;background:transparent;color:#C9C3FF;font-size:14px;font-weight:900;cursor:pointer;font-family:inherit;');
    const hide = () => {
        clearTimeout(msUndoBar._t);
        bar.style.opacity = '0';
        setTimeout(() => { if (bar.parentNode) bar.parentNode.removeChild(bar); }, 260);
    };
    btn.onclick = (e) => {
        e.stopPropagation();
        hide();
        window.toggleMilestone(id, info);
    };
    bar.appendChild(line);
    bar.appendChild(btn);
    document.body.appendChild(bar);
    setTimeout(() => { bar.style.opacity = '1'; }, 10);
    msUndoBar._t = setTimeout(hide, 5000);
}

window.toggleMilestone = function(id, restore) {
    if (navigator.vibrate) navigator.vibrate([10, 30, 20]);

    let achievedData = [];
    try { achievedData = JSON.parse(localStorage.getItem('tosil_milestones')) || []; } catch (e) { achievedData = []; }

    // 구버전 배열(단순 ID만 있는 배열) 호환성 자동 업그레이드 처리
    let isStringArray = achievedData.length > 0 && typeof achievedData[0] === 'string';
    if (isStringArray) {
        achievedData = achievedData.map(oldId => ({ id: oldId, date: '예전 기록 🤍' }));
    }

    const idx = achievedData.findIndex(a => a.id === id);
    let removed = null, fixed = null;

    if (idx === -1) {
        if (restore && restore.entry && restore.entry.id === id) {
            // 되돌리기 — 지우기 전 그 날짜 · 그 자리 그대로
            achievedData.splice(Math.min(Math.max(0, restore.at | 0), achievedData.length), 0, restore.entry);
        } else {
            // 🌸 도장 쾅! (새로 달성)
            /* ⚠️ toISOString() 은 세계표준시라 한국보다 9시간 느리다.
                  새벽 0~9시에 도감을 찍으면 어제 날짜로 적혔다.
                  밤중에 처음 뒤집기를 본 날이 하루 전으로 기록되는 셈이다.
                  내 시계 기준으로 적는다. */
            fixed = msFixedDay(id);
            const _t = fixed || new Date();
            const todayStr = _t.getFullYear() + '. ' +
                             String(_t.getMonth() + 1).padStart(2, '0') + '. ' +
                             String(_t.getDate()).padStart(2, '0');
            achievedData.push({ id: id, date: todayStr });
            msUI.pop = id;
        }
    } else {
        // 🌫️ 도장 취소
        removed = { entry: achievedData[idx], at: idx };
        achievedData.splice(idx, 1);
    }

    localStorage.setItem('tosil_milestones', JSON.stringify(achievedData));

    // (선택) 이전 버전 날짜 저장소 호환 유지
    try {
        const msDates = JSON.parse(localStorage.getItem('tosil_milestone_dates')) || {};
        if (idx === -1) {
            if (restore && restore.msDate) msDates[id] = restore.msDate;
            else if (!msDates[id]) msDates[id] = Date.now();
        } else {
            if (removed) removed.msDate = msDates[id];
            delete msDates[id];
        }
        localStorage.setItem('tosil_milestone_dates', JSON.stringify(msDates));
    } catch (e) {}

    window.updateMilestoneCounter(true);

    // 도감이 열려 있을 때만 그 자리에서 다시 그린다 (닫은 뒤 '되돌리기' 를 눌렀을 때 도감이 다시 튀어나오지 않게)
    const sheet = document.getElementById('milestone-bottom-sheet');
    if (sheet && sheet.classList.contains('show')) window.openMilestoneModal();

    if (removed) { msUndoBar(id, removed); return; }
    if (restore || typeof window.showToast !== 'function') return;

    if (fixed) {
        window.showToast(`${MS_FIXED_DAY[id].name}인 ${fixed.getMonth() + 1}월 ${fixed.getDate()}일로 남겼어요`);
        return;
    }
    // 한 묶음을 다 채우면 한마디 (묶음마다 칸 수가 다르다 — MS_STAGE_SIZES)
    const at = MILESTONE_DATA.findIndex(m => m.id === id);
    const si = msStageOfIndex(at), st = MS_STAGES[si];
    const have = achievedData.map(a => a.id);
    const stItems = msStageItems(si);
    if (at > -1 && st && stItems.length && stItems.every(m => have.includes(m.id))) {
        window.showToast(`‘${st.range}’ ${stItems.length}칸을 다 모았어요`);
    }
};

// ==========================================
// 📸 [마스터피스] 도감 캡처 (순도 100% 몽글몽글 감성 엽서 디자인 💌) - 메모리 초과/오류 완벽 해결본
// ==========================================
window.__old_downloadMilestone_unused = function() {
    if (typeof html2canvas === 'undefined') {
        return alert("그림 만들 준비가 아직 안 됐어요. 잠시 뒤 다시 해 주세요.");
    }
    
    let achievedData = JSON.parse(localStorage.getItem('tosil_milestones')) || [];
    let achievedIds = [];
    let achievedDates = {};

    if (achievedData.length > 0) {
        if (typeof achievedData[0] === 'string') {
            achievedIds = achievedData;
        } else {
            achievedIds = achievedData.map(a => a.id);
            achievedData.forEach(a => achievedDates[a.id] = a.date);
        }
    }

    if (achievedIds.length === 0) {
        return window.showToast("아직 배냇함에 담긴 순간이 없어요. 첫 순간을 먼저 체크해 주세요");
    }

    // 🌟 가장 최근에 달성한 기적 추출
    const latestId = achievedIds[achievedIds.length - 1];
    const latestItem = MILESTONE_DATA.find(m => m.id === latestId);
    
    if (!latestItem) {
        return window.showToast("정보를 불러오지 못했어요. 체크를 풀고 다시 해 주세요.");
    }

    /* ⚠️ 여기도 같은 이유로 새벽엔 어제가 나왔다. */
    const _n = new Date();
    const latestDate = achievedDates[latestId] ||
        (_n.getFullYear() + '. ' + String(_n.getMonth() + 1).padStart(2, '0') +
         '. ' + String(_n.getDate()).padStart(2, '0'));

    const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
    const savedDate = localStorage.getItem('tosil_startDate');
    let ddayText = '';
    
    if (savedDate) {
        const diffDays = Math.ceil((new Date() - window.parseLocalDate(savedDate)) / (1000 * 60 * 60 * 24));
        if (diffDays > 0) ddayText = `생후 ${diffDays}일의 기록`;
    }

    // 렌더링 차단 방지: 화면 밖(-9999px)으로 날리지 않고 제자리에 두되, z-index로 맨 뒤로 숨깁니다!
    const exportDiv = document.createElement('div');
    exportDiv.style.cssText = `
        position: fixed; top: 0; left: 0; width: 1080px; height: 1440px; 
        background-color: #F8F6F4; 
        padding: 60px; box-sizing: border-box; font-family: 'Pretendard', sans-serif;
        display: flex; flex-direction: column; justify-content: center; align-items: center;
        z-index: -9999; pointer-events: none;
    `;

    // 브라우저를 죽이던 box-shadow 빛 번짐 효과를 지우고, 카드 바탕에 은은한 핑크 그라데이션 적용!
    let html = `
        <div style="width: 100%; height: 100%; background: linear-gradient(145deg, #FFFFFF 40%, #FFF0F2 100%); border-radius: 8px; box-shadow: 0 20px 60px rgba(163, 148, 137, 0.1); padding: 80px 60px; box-sizing: border-box; display: flex; flex-direction: column; position: relative; overflow: hidden;">
            
            <!-- 상단 감성 헤더 -->
            <div style="text-align: center; margin-bottom: auto; position: relative; z-index: 2;">
                <div style="font-family: sans-serif; font-size: 14px; font-weight: 600; color: #C4B5A9; letter-spacing: 8px; margin-bottom: 30px;">MY PRECIOUS BABY</div>
                <div style="font-size: 32px; font-weight: 400; color: #8C827A; margin-bottom: 16px; font-family: 'Gowun Batang', serif; letter-spacing: -1px;">${String(window.nameCall ? window.nameCall(babyName, '의') : babyName + '의').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))} 배냇함에 보관된</div>
                <div style="font-size: 34px; font-weight: 700; color: #E5989B; font-family: 'Gowun Batang', serif; letter-spacing: -1px;">${achievedIds.length === 1 ? '첫 ' : achievedIds.length}번째 기적</div>
            </div>

            <!-- 🌟 메인 타이포그래피 (오늘의 도감) -->
            <div style="text-align: center; margin: auto 0; position: relative; z-index: 2;">
                
                <div style="width: 1px; height: 60px; background-color: #E8E3DD; margin: 0 auto 40px auto;"></div>
                
                <h1 style="font-family: 'Gowun Batang', serif; font-size: 72px; font-weight: 700; color: #5A4D44; margin: 0 0 36px 0; word-break: keep-all; line-height: 1.3; letter-spacing: -3px;">
                    ${latestItem.title}
                </h1>
                
                <p style="font-size: 26px; font-weight: 400; color: #9A8F86; line-height: 1.7; word-break: keep-all; margin: 0; padding: 0 60px; font-family: 'Pretendard', sans-serif;">
                    ${latestItem.desc}
                </p>
                
                <div style="width: 1px; height: 60px; background-color: #E8E3DD; margin: 40px auto 0 auto;"></div>
            </div>

            <!-- 하단 날짜 및 로고 -->
            <div style="margin-top: auto; border-top: 1px solid #F0EBE6; padding-top: 40px; display: flex; justify-content: space-between; align-items: flex-end; position: relative; z-index: 2;">
                <div>
                    <div style="font-size: 16px; font-weight: 600; color: #C4B5A9; margin-bottom: 12px; letter-spacing: 2px;">DATE</div>
                    <div style="font-size: 26px; font-weight: 600; color: #7A6F68; letter-spacing: 0px; display: flex; align-items: center; gap: 12px;">
                        ${latestDate}
                        <span style="font-size: 20px; font-weight: 400; color: #E5989B; font-family: 'Gowun Batang', serif;">· ${ddayText}</span>
                    </div>
                </div>
                
                <div style="display: flex; flex-direction: column; align-items: flex-end;">
                    <div style="font-size: 14px; font-weight: 600; color: #C4B5A9; letter-spacing: 3px; margin-bottom: 12px;">기록의 완성</div>
                    <div style="font-size: 28px; font-weight: 700; color: #7A6F68; letter-spacing: -1px; font-family: 'Gowun Batang', serif;">
                        배냇함
                    </div>
                </div>
            </div>
            
        </div>
    `;

    exportDiv.innerHTML = html;
    document.body.appendChild(exportDiv);

    window.showToast(" 엽서를 굽고 있어요...");

    // 모바일 램(RAM) 초과(크래시) 방지를 위해 scale: 1 적용 (1080x1440은 이미 최고 화질입니다!)
    setTimeout(() => {
        html2canvas(exportDiv, { 
            scale: 1, 
            backgroundColor: '#F8F6F4', 
            useCORS: true 
        }).then(canvas => {
            const dataUrl = canvas.toDataURL("image/png");
            const link = document.createElement("a");
            link.download = `${babyName}_${latestItem.title}_추억엽서.png`;
            link.href = dataUrl;
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            exportDiv.remove();
            window.showToast("💌 앨범에 저장했어요");
        }).catch(err => {
            console.error("도감 캡처 에러:", err);
            exportDiv.remove();
            alert("저장하지 못했어요. 폰 저장 공간이 모자랄 수 있어요.");
        });
    }, 500); 
};

// ==========================================
// 🛡️ [CS 방어 2번] 오터치 방지 '스와이프(밀기) 액션' 물리 엔진
// ==========================================
window.swipeState = { startX: 0, startY: 0, activeEl: null, isScrolling: false };

window.handleSwipeStart = function(e) {
    // 이미 열려있는 다른 항목이 있다면 닫아주기
    if (window.swipeState.activeEl && window.swipeState.activeEl !== e.currentTarget) {
        window.swipeState.activeEl.style.transform = 'translateX(0)';
        window.swipeState.activeEl = null;
    }
    window.swipeState.startX = e.touches[0].clientX;
    window.swipeState.startY = e.touches[0].clientY;
    window.swipeState.isScrolling = false;
    e.currentTarget.style.transition = 'none'; // 드래그 중에는 부드러움 효과 끄기 (빠릿하게)
};

window.handleSwipeMove = function(e) {
    if (window.swipeState.isScrolling) return; // 상하 스크롤 중이면 가로 스와이프 무시
    
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - window.swipeState.startX;
    const diffY = currentY - window.swipeState.startY;

    // 스와이프 튕김 방지! 세로 움직임이 가로보다 크면서 '10px 이상' 움직였을 때만 취소
    if (Math.abs(diffY) > Math.abs(diffX) * 0.8 && Math.abs(diffY) > 10) {
        window.swipeState.isScrolling = true;
        return;
    }

    // 왼쪽으로 밀 때만 반응 (수정/삭제 버튼이 오른쪽에 있으므로)
    if (diffX < 0) {
        // 최대 130px(수정+삭제 버튼 넓이)까지만 밀리게 고무줄 저항감 추가
        let translateX = diffX;
        if(translateX < -130) translateX = -130 + (diffX + 130) * 0.2; 
        e.currentTarget.style.transform = `translateX(${translateX}px)`;
        
        // 가로로 밀 때는 브라우저 기본 스와이프 방지
        if(Math.abs(diffX) > 10 && e.cancelable) e.preventDefault(); 
    }
};

window.handleSwipeEnd = function(e, el) {
    if (window.swipeState.isScrolling) {
        el.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
        el.style.transform = 'translateX(0)';
        return;
    }
    
    const diffX = e.changedTouches[0].clientX - window.swipeState.startX;
    el.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
    
    // 절반(50px) 이상 밀었으면 확 열어버리기!
    if (diffX < -50) { 
        el.style.transform = 'translateX(-130px)'; // 버튼 두 개 영역 (65px + 65px)
        window.swipeState.activeEl = el;
        if(navigator.vibrate) navigator.vibrate(15); // 열릴 때 '툭' 하는 햅틱 손맛
    } else {
        el.style.transform = 'translateX(0)'; // 찔끔 밀면 다시 원상복구
        if(window.swipeState.activeEl === el) window.swipeState.activeEl = null;
    }
};

// 💡 화면의 다른 곳을 터치하면 열려있던 스와이프 메뉴를 스르륵 닫아줍니다.
document.addEventListener('touchstart', (e) => {
    if (window.swipeState.activeEl && !e.target.closest('.swipe-list-item')) {
        window.swipeState.activeEl.style.transform = 'translateX(0)';
        window.swipeState.activeEl = null;
    }
}, {passive: true});

// ==========================================
// 💡 수면시간 계산 엔진 (배지 디자인 파란색 완벽 통일!)
// ==========================================
window.calcSleepRange = function() {
    const totalText = document.getElementById('v-sleep-total-text');
    const amountHidden = document.getElementById('v-sleep-amount');
    
    const sDateVal = (document.getElementById('v-sleep-start-date') || {}).value;
    const sTimeVal = (document.getElementById('v-sleep-start-time') || {}).value;

    if (!sDateVal || !sTimeVal) return;

    const startObj = new Date(`${sDateVal}T${sTimeVal}:00`);

    // 1. "아직 자는 중" (타이머가 돌고 있는 상태)
    if (window.trackerState.isSleeping) {
        const now = new Date();
        let diffMins = Math.floor((now.getTime() - startObj.getTime()) / 60000);
        if (diffMins < 0) diffMins = 0; 
        
        const h = Math.floor(diffMins / 60);
        const m = diffMins % 60;
        
        /* ⚠️ '현재 0시간 40분째 수면 중' 처럼 0시간까지 적었다. 사람은 '40분째 자는 중' 이라고 말한다 */
        const big = (n) => `<span style="font-size:20px; margin:0 2px;">${n}</span>`;
        totalText.innerHTML = diffMins < 1 ? '방금 잠들었어요'
            : (h ? `${big(h)}시간` + (m ? ` ${big(m)}분` : '') : `${big(m)}분`) + '째 자는 중';
        totalText.style.background = "#F2F0FC";
        totalText.style.color = "#7F77DD";
        totalText.dataset.state = 'ok';      // 밤 화면 색 (night.js)
        window.paintSleepSoundRow(true);     // 재우는 중 — 재우기 소리가 쓸모 있다
        amountHidden.value = 0; // 서버에는 0으로 저장되어야 타이머로 인식함
        return;
    }

    // 2. "일어난 상태" (종료 시간이 입력된 상태)
    const eDateVal = (document.getElementById('v-sleep-end-date') || {}).value;
    const eTimeVal = (document.getElementById('v-sleep-end-time') || {}).value;

    if (!eDateVal || !eTimeVal) return;

    const endObj = new Date(`${eDateVal}T${eTimeVal}:00`);
    let diffMins = Math.floor((endObj.getTime() - startObj.getTime()) / 60000);

    if (diffMins < 0) {
        totalText.innerHTML = `<span style="color:#D32F2F; font-size:15px;">깬 시간이 잠든 시간보다 앞서요</span>`;
        totalText.style.background = "#FFF0F1";
        totalText.dataset.state = 'err';
        window.paintSleepSoundRow(false);
        amountHidden.value = -1; 
        return;
    }

    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    
    totalText.style.background = "#F2F0FC";
    totalText.style.color = "#7F77DD";
    totalText.dataset.state = 'ok';
    totalText.innerHTML = h ? `총 <span style="font-size:20px; margin:0 2px;">${h}</span>시간` + (m ? ` <span style="font-size:20px; margin:0 2px;">${m}</span>분` : '') + ' 잤어요'
                            : `총 <span style="font-size:20px; margin:0 2px;">${m}</span>분 잤어요`;
    
    amountHidden.value = diffMins; 
    window.paintSleepChoice(startObj, diffMins);
};

/* 깬 시간을 아직 안 적은 새 잠 — 할 일은 하나 ('방금 잠들었어요' = 저장 단추).
     · 막 연 창 (잠든 시간 = 지금, 깬 시간을 안 건드림): 깬 시간 칸 · 총 시간을 접고 '이미 깼으면 깬 시간 적기 ›' 만
     · 잠든 시간을 앞으로 돌렸으면: 깬 시간 칸이 열리고 저장 단추는 'N분 남기기',
       아직 자고 있으면 '아직 자요 · 20:30부터 재기' (예전 '자는 중으로 변경 (타이머 켜기)' 자리) */
window.paintSleepChoice = function (startObj, diffMins) {
    const st = window.trackerState || {};
    const endArea = document.getElementById('sleep-end-area');
    const controlBox = document.getElementById('sleep-control-box');
    const totalText = document.getElementById('v-sleep-total-text');
    if (!endArea || !controlBox || st.isSleeping) return;
    const nowish = Math.abs(Date.now() - startObj.getTime()) <= 5 * 60000;
    const fresh = diffMins === 0 && nowish && !window.editingTrackerId && !st.showWake;
    endArea.style.display = fresh ? 'none' : 'block';
    if (totalText && totalText.parentNode) totalText.parentNode.style.display = fresh ? 'none' : '';
    window.paintSleepSoundRow(fresh);
    const hm = `${String(startObj.getHours()).padStart(2, '0')}:${String(startObj.getMinutes()).padStart(2, '0')}`;
    const html = fresh
        ? `<button type="button" onclick="window.showSleepWake()" style="width:100%; background:none; color:#A3958A; padding:12px; border:none; font-size:13.5px; font-weight:800; cursor:pointer; font-family:inherit;">이미 깼으면 깬 시간 적기 ›</button>`
        : (diffMins > 0 && !window.editingTrackerId
            ? `<button type="button" onclick="window.toggleIsSleeping(true)" style="width:100%; background:#F7F3ED; color:#7A6F68; padding:15px; border-radius:14px; font-size:14px; font-weight:800; border:none; cursor:pointer; font-family:inherit;">아직 자요 · ${nowish ? '지금' : hm}부터 재기</button>`
            : '');
    if (controlBox.innerHTML !== html) controlBox.innerHTML = html;
};
/* 재우기 소리 줄 (sleepsound.js) — 재우는 중 · 지금 재울 때만.
   ⚠️ 다 잔 잠을 적을 때(깬 시간 바퀴까지 열린 창)는 키가 커서, 맨 아래 이 줄이 저장 단추 바로 위에서 반쯤 잘렸다
      ('밤잠 10시간 50분 남기기' 와 겹쳐 보였다 · 12/16 캡처). 그때는 쓸 일도 없다 */
window.paintSleepSoundRow = function (show) {
    const row = document.getElementById('sleep-sound-row');
    if (row) row.style.display = show ? 'flex' : 'none';
};
window.showSleepWake = function () {
    window.trackerState.showWake = true;
    window.calcSleepRange();
};

// ==========================================
// 버튼 하나로 켜고 끄는 토글
// ==========================================
window.toggleIsSleeping = function(forceState = null) {
    if (forceState !== null) {
        window.trackerState.isSleeping = forceState;
    } else {
        window.trackerState.isSleeping = !window.trackerState.isSleeping;
    }
    
    const endArea = document.getElementById('sleep-end-area');
    const controlBox = document.getElementById('sleep-control-box');
    
    if (window.trackerState.isSleeping) {
        // [자는 중일 때 화면] -> "방금 깼어요" 버튼 딱 1개만 보임!
        if(endArea) endArea.style.display = 'none'; // 일어난 시간 숨기기
        if(controlBox) {
            controlBox.innerHTML = `
                <button onclick="window.setWakeTimeNow()" style="width:100%; background:#F0EEFB; color:#7F77DD; padding:16px; border-radius:14px; font-size:15px; font-weight:900; border:none; cursor:pointer; transition:0.2s; box-shadow:0 2px 8px rgba(127, 119, 221,0.15);">
                    ⏰ 방금 깼어요
                </button>
            `;
        }
    } else {
        /* [깼을 때 화면] 깬 시간 칸 · 아래 단추는 calcSleepRange 가 정한다.
           ⚠️ 여기 늘 '💤 자는 중으로 변경 (타이머 켜기)' 가 있었다. 창을 막 열면 저장 단추도 '방금 잠들었어요'
              (= 타이머 켜기) 라서 같은 일을 하는 단추가 둘이었고, 깬 시간 칸에는 잠든 시간과 같은 시각 · '총 0시간 0분 수면' 이 떴다. */
        if(endArea) endArea.style.display = 'block';
        if(controlBox) controlBox.innerHTML = '';
    }
    window.calcSleepRange();
};

window.setWakeTimeNow = function() {
    // 1. 현재 시간으로 일어난 시간 셋팅 (한국시간 패치)
    let now = new Date();
    /* ⚠️ 잠든 바로 그 분에 '방금 깼어요' 를 누르면 깬 시간 = 잠든 시간(0분)이라, 창이 '새로 재우기' 모습으로 돌아가고
          저장 단추도 '방금 잠들었어요' 가 되어 눌러도 계속 자는 중이었다. 그 저장의 되돌리기도 '자는 중' 으로 돌렸다 (CS).
          빠른 기록 단추(sleep_end · Math.max(1, …))처럼 1분 잔 걸로 맞추고, 깬 시간 칸은 펼쳐 둔다 */
    const sDv = (document.getElementById('v-sleep-start-date') || {}).value, sTv = (document.getElementById('v-sleep-start-time') || {}).value;
    if (sDv && sTv) {
        const startMs = new Date(`${sDv}T${sTv}:00`).getTime();
        if (!isNaN(startMs) && now.getTime() - startMs < 60000) now = new Date(startMs + 60000);
    }
    window.trackerState.showWake = true;
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    
    const dStr = `${year}-${month}-${day}`;
    const tStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    
    const eDateInput = document.getElementById('v-sleep-end-date');
    const eTimeInput = document.getElementById('v-sleep-end-time');
    if(eDateInput) eDateInput.value = dStr;
    if(eTimeInput) eTimeInput.value = tStr;
    
    // 2. UI를 깬 상태로 강제 전환
    window.toggleIsSleeping(false);
    
    if (navigator.vibrate) navigator.vibrate(15);
    const totalText = document.getElementById('v-sleep-total-text');
    if(totalText) {
        totalText.style.transform = 'scale(1.1)';
        setTimeout(() => totalText.style.transform = 'scale(1)', 200);
    }
};

// ==========================================
// 💡 [일간 통계 요약 엔진 V5] 스크린샷 뚱뚱이 버그 완벽 다이어트 패치!
// ==========================================
/* opts = { dayStart, all } 를 주면 잠은 그날 0시~24시 안에 든 분만 센다 (홈 '오늘 하루' · 영수증과 같은 셈).
   ⚠️ 시작한 날로만 셌더니 홈은 '잠 7시간' 인데 기록 · 통계의 같은 날은 '수면 1시간 10분' 이었다
      (어젯밤 잠이 전부 전날 몫으로 갔다). 두 화면 숫자가 달라지면 안 된다. */
window.getDailySummaryHtml = function(dailyRecords, opts) {
    if (!dailyRecords || dailyRecords.length === 0) return '';

    let formulaAmt = 0;   
    let pumpAmt = 0;      // formulaAmt 중 유축한 모유
    let breastMins = 0;   
    let babyfoodAmt = 0;  
    let totalSleepMins = 0; 
    let pee = 0, poop = 0;

    dailyRecords.forEach(r => {
        if (r.type === 'feed' || r.type === 'babyfood') {
            const amt = parseInt(r.amount) || 0;
            if (r.subType === '이유식') babyfoodAmt += amt;
            else if (r.subType === '모유') breastMins += amt;
            else { formulaAmt += amt; if (r.subType === '유축') pumpAmt += amt; }
        } else if (r.type === 'sleep' && r.amount > 0) {
            if (!(opts && opts.all)) totalSleepMins += (parseInt(r.amount) || 0); 
        } else if (r.type === 'diaper') {
            if (r.subType === '소변') pee++;
            else if (r.subType === '대변') poop++;
            else if (r.subType === '둘 다' || r.subType === '소변+대변') { pee++; poop++; }
        }
    });

    if (opts && opts.all && window.getSleepRange && window.minsInRange) {
        const d0 = Number(opts.dayStart), d1 = d0 + 86400000;
        opts.all.forEach(r => {
            if (r.type !== 'sleep' || !(Number(r.amount) > 0)) return;
            const sr = window.getSleepRange(r);
            if (sr.end - sr.start <= 20 * 3600000) totalSleepMins += window.minsInRange(sr.start, sr.end, d0, d1);
        });
    }

    let summaryItems = [];
    
    /* 색은 '오늘 하루' 줄의 점과 맞춘다 (잠 보라 · 맘마 · 이유식 주황 · 기저귀 초록).
       ⚠️ 기저귀가 빨강이라 경고처럼 보였고, 분유는 잠과 같은 보라라 헷갈렸다 */
    if (formulaAmt - pumpAmt > 0) summaryItems.push(`<span style="color:#D9822B; font-weight:800;">분유 ${formulaAmt - pumpAmt}ml</span>`);
    if (pumpAmt > 0) summaryItems.push(`<span style="color:#D9822B; font-weight:800;">유축 ${pumpAmt}ml</span>`);
    if (breastMins > 0) summaryItems.push(`<span style="color:#D9822B; font-weight:800;">모유 ${breastMins}분</span>`);
    if (babyfoodAmt > 0) summaryItems.push(`<span style="color:#D9822B; font-weight:800;">이유식 ${babyfoodAmt}g</span>`);
    // 순서는 홈 기록 단추와 같이 맘마 · 기저귀 · 잠
    if (pee > 0 || poop > 0) summaryItems.push(`<span style="color:#2FA584; font-weight:800;">기저귀 ${pee+poop}번</span>`);
    if (totalSleepMins > 0) {
        let h = Math.floor(totalSleepMins / 60);
        let m = totalSleepMins % 60;
        let sleepText = h > 0 ? (m ? `수면 ${h}시간 ${m}분` : `수면 ${h}시간`) : `수면 ${m}분`;   // '7시간 0분' 이 아니라 '7시간'
        summaryItems.push(`<span style="color:#7F77DD; font-weight:800;">${sleepText}</span>`);
    }

    if (summaryItems.length === 0) return '';

    /* ⚠️ 한 줄로 옆으로 밀어 두어서, 이유식까지 있는 날은 끝(기저귀 3번)이 잘려 '기저귀 3' 으로 보였다.
          넘치면 다음 줄로 내린다. 칸마다 통째로 넘어가게(nowrap) 하고, 칸 사이는 띄우기만 한다 */
    return `
        <div style="font-size: 12.5px; display: flex; flex-wrap: wrap; gap: 3px 12px; padding: 2px 0 4px 0; align-items: center;">
            ${summaryItems.map(x => x.replace('<span style="', '<span style="white-space:nowrap; ')).join('')}
        </div>
    `;
};

// ==========================================
// ✈️ [하이엔드 감성] 우리가족 보딩패스 티켓 발행기
// ==========================================
window.showSyncCode = function() {
    const syncCode = localStorage.getItem('family_sync_code') || 'TS-XXXX';
    const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
    
    // 이미 열려있는 모달이 있다면 제거
    let existing = document.getElementById('sync-ticket-modal');
    if (existing) existing.remove();

    const modalHtml = `
        <div id="sync-ticket-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); z-index: 99999; display: flex; justify-content: center; align-items: center; padding: 20px; backdrop-filter: blur(4px);">
            <div style="width: 100%; max-width: 340px; display: flex; flex-direction: column; gap: 16px; animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
                
                <!-- ✈️ 보딩패스 티켓 본체 (캡처 영역) -->
                <div id="ticket-capture-area" style="background: linear-gradient(135deg, #7F77DD 0%, #6A61CE 100%); border-radius: 24px; padding: 24px; color: #FFF; box-shadow: 0 15px 35px rgba(127, 119, 221,0.3); position: relative; overflow: hidden; font-family: 'Pretendard', sans-serif;">
                    <!-- 배경 장식용 원 -->
                    <div style="position: absolute; right: -40px; top: -40px; width: 120px; height: 120px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
                    
                    <div style="font-size: 11px; font-weight: 800; letter-spacing: 2px; opacity: 0.8; margin-bottom: 4px;">배냇함 패밀리 패스</div>
                    <div style="font-size: 20px; font-weight: 900; margin-bottom: 20px;">✈️ ${babyName}네 가족 티켓</div>
                    
                    <div style="background: rgba(255,255,255,0.15); padding: 16px; border-radius: 16px; backdrop-filter: blur(4px); text-align: center; margin-bottom: 16px; border: 1px solid rgba(255,255,255,0.2);">
                        <div style="font-size: 11px; font-weight: 700; opacity: 0.8; margin-bottom: 4px;">FAMILY SYNC CODE</div>
                        <div style="font-size: 28px; font-weight: 900; letter-spacing: 3px; color: #FFF;">${syncCode}</div>
                    </div>

                    <div style="display: flex; justify-content: space-between; font-size: 11px; opacity: 0.7; font-weight: 600;">
                        <span>STATUS: LIVE SYNC</span>
                        <span>배냇함 🤍</span>
                    </div>
                </div>

                <!-- 🔘 하단 액션 버튼 -->
                <div style="display: flex; gap: 8px;">
                    <button onclick="window.copySyncCode('${syncCode}')" style="flex: 1; padding: 14px; background: var(--bg-card); color: var(--text-m); border: 1px solid var(--border); border-radius: 14px; font-size: 14px; font-weight: 800; cursor: pointer;">📋 코드 복사</button>
                    <button onclick="window.downloadSyncTicket()" style="flex: 1.5; padding: 14px; background: #7F77DD; color: #FFF; border: none; border-radius: 14px; font-size: 14px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 12px rgba(127, 119, 221,0.3);">📸 티켓 이미지 저장</button>
                </div>
                <button onclick="document.getElementById('sync-ticket-modal').remove()" style="width: 100%; padding: 10px; background: transparent; color: #A3958A; border: none; font-size: 13px; font-weight: 700; cursor: pointer;">닫기</button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
};

// 📋 클립보드 복사 (이건 기본적으로 배우자용(master)으로 열어줍니다)
window.copySyncCode = function(code) {
    if (typeof window.openFamilyInvite === 'function') window.openFamilyInvite('master');
    navigator.clipboard.writeText(code).then(() => {
        window.showToast("가족 코드를 복사했어요");
    });
};

// ==========================================
// 📸 티켓 앨범 저장 함수 (아이폰/갤럭시 완벽 호환 Web Share API 패치)
// ==========================================
window.downloadSyncTicket = function() {
    const target = document.getElementById('ticket-capture-area');
    if (!target || typeof html2canvas === 'undefined') return alert("지금은 저장할 수 없어요. 잠시 뒤 다시 해 주세요.");
    
    window.showToast("초대 티켓을 만드는 중이에요");
    
    html2canvas(target, { scale: 2, backgroundColor: null, useCORS: true }).then(canvas => {
        canvas.toBlob(function(blob) {
            const fileName = "우리아기_육아티켓.png";
            const file = new File([blob], fileName, { type: "image/png" });
            
            // 🚨 아이폰/최신 모바일 브라우저를 위한 네이티브 공유 및 저장 (Toss 방식)
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                navigator.share({
                    files: [file],
                    title: '배냇함 가족 티켓',
                    text: '우리 아기 육아 기록 같이 공유하자 🤍 아래 링크를 눌러줘'
                }).then(() => {
                    window.showToast("티켓을 만들었어요. 짝꿍에게 보내 보세요");
                }).catch((error) => {
                    console.log('공유 취소됨', error);
                });
            } else {
                // 구형 브라우저 및 PC를 위한 기존 폴백(Fallback)
                const link = document.createElement('a');
                link.download = fileName;
                link.href = canvas.toDataURL("image/png");
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.showToast("티켓을 저장했어요. 짝꿍에게 보내 보세요");
            }
        });
    }).catch(err => {
        console.error("티켓 캡처 에러:", err);
        alert("그림을 저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
    });
};

// ==========================================
// 💡 조부모/시터 특수 기능 엔진 (AI 자동 용량 추적 + 수면 100% 실시간 연동 패치)
// ==========================================

// 1. 트래커 6구 원터치 전송
window.quickSaveSenior = async function(actionType) {
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const timestamp = now.getTime();
    const recordId = 'trk_' + timestamp + '_' + Math.random().toString(36).substring(2, 5); // 🚨 ID 충돌 원천 방어

    let record = { id: recordId, time: timeStr, timestamp: timestamp };

    /* ⚠️ 우리 집 기록이 없으면 '분유 160ml · 이유식 80g · 잠 60분' 을 지어서 남겼다.
          잠은 저녁에 재워도 늘 '낮잠' 이었고, 엄마 폰에서 밤잠으로 재운 걸 여기서 깨우면 '낮잠' 으로 바뀌었다.
          모르는 숫자는 지어내지 않는다 — 한 번만 기록 창에서 고르게 하고, 다음부터 한 번에 남긴다 */
    const openSheet = (type, after) => {
        if (typeof window.openTrackerSheet !== 'function') return;
        window.openTrackerSheet(type);
        if (after) setTimeout(after, 350);
    };
    // 낮잠 · 밤잠 — 빠른 기록(quickrec.js) · 재우기 소리(sleepsound.js)와 같은 셈
    const sleepKind = (at) => {
        const mod = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
        const m = mod(at), n = { '낮잠': 0, '밤잠': 0 };
        records.forEach(r => {
            if (!r || r.type !== 'sleep' || !(r.subType in n) || at - Number(r.timestamp) > 14 * 864e5) return;
            const d = Math.abs(mod(Number(r.timestamp)) - m);
            if (Math.min(d, 1440 - d) <= 90) n[r.subType]++;
        });
        if (n['낮잠'] + n['밤잠'] >= 2 && n['낮잠'] !== n['밤잠']) return n['밤잠'] > n['낮잠'] ? '밤잠' : '낮잠';
        const h = new Date(at).getHours();
        return (h >= 19 || h < 6) ? '밤잠' : '낮잠';
    };
    const hm = (min) => min >= 60 ? `${Math.floor(min / 60)}시간${min % 60 ? ' ' + (min % 60) + '분' : ''}` : `${min}분`;

    if (actionType === 'formula') {
        let lastFormula = records.find(r => r.type === 'feed' && r.subType !== '모유' && r.subType !== '이유식' && Number(r.amount) > 0);
        if (!lastFormula) {
            window.showToast('얼마나 먹였는지 한 번만 적어 주세요. 다음부터는 바로 남겨요');
            return openSheet('feed');
        }
        let feedAmount = parseInt(lastFormula.amount);

        record.type = 'feed'; record.subType = '분유'; record.amount = feedAmount;
        window.showToast(`분유 ${feedAmount}ml 남겼어요`);
    } 
    else if (actionType === 'babyfood') {
        let lastFood = records.find(r => r.type === 'feed' && r.subType === '이유식' && Number(r.amount) > 0);
        if (!lastFood) {
            window.showToast('얼마나 먹였는지 한 번만 적어 주세요. 다음부터는 바로 남겨요');
            return openSheet('feed', () => { if (typeof window.toggleMammaTab === 'function') window.toggleMammaTab('food'); });
        }
        let foodAmount = parseInt(lastFood.amount);

        record.type = 'feed'; record.subType = '이유식'; record.amount = foodAmount;
        window.showToast(`이유식 ${foodAmount}g 남겼어요`);
    } 
    else if (actionType === 'pee') {
        record.type = 'diaper'; record.subType = '소변'; record.status = '';
        window.showToast("소변 기저귀 남겼어요");
    } 
    else if (actionType === 'poop') {
        record.type = 'diaper'; record.subType = '대변'; record.status = '';
        window.showToast("응가 기저귀 남겼어요");
    } 
    else if (actionType === 'sleep_start') {
        const kind = sleepKind(timestamp);
        localStorage.setItem('tosil_sleep_start', timestamp.toString());
        localStorage.setItem('tosil_sleep_type', kind);
        window.trackerState = window.trackerState || {};
        window.trackerState.isSleeping = true;
        
        record.type = 'sleep'; record.subType = kind; record.amount = 0; 
        if (navigator.vibrate) navigator.vibrate([30, 50, 30]);
        window.showToast(kind === '밤잠' ? "밤잠 들었다고 남겼어요" : "잠들었다고 남겼어요");
    } 
    else if (actionType === 'sleep_end') {
        const startStr = localStorage.getItem('tosil_sleep_start');
        const openIdx = records.findIndex(r => r.type === 'sleep' && r.amount === 0);
        let startTs = startStr ? parseInt(startStr, 10) : NaN;
        // 잠든 때를 이 폰이 모르면 하루 안에 남은 '자는 중' 기록에서 찾는다. 그래도 없으면 지어내지 않는다
        if (!(startTs > 0) && openIdx !== -1 && timestamp - Number(records[openIdx].timestamp) < 864e5) startTs = Number(records[openIdx].timestamp);
        if (!(startTs > 0) || startTs > timestamp) {
            window.showToast('언제 잠들었는지 골라 주세요');
            return openSheet('sleep', () => { if (typeof window.showSleepWake === 'function') window.showSleepWake(); });
        }
        const kind = localStorage.getItem('tosil_sleep_type') || (openIdx !== -1 && records[openIdx].subType) || sleepKind(startTs);
        const duration = Math.max(1, Math.floor((timestamp - startTs) / 60000));
        localStorage.removeItem('tosil_sleep_start');
        localStorage.removeItem('tosil_sleep_type');
        window.trackerState = window.trackerState || {};
        window.trackerState.isSleeping = false;

        if (openIdx !== -1) record.id = records[openIdx].id;

        record.type = 'sleep'; record.subType = kind === '밤잠' ? '밤잠' : '낮잠'; record.amount = duration;
        record.timestamp = startTs;
        record.endTs = timestamp;
        const sd = new Date(startTs);
        record.time = `${String(sd.getHours()).padStart(2,'0')}:${String(sd.getMinutes()).padStart(2,'0')}`;
        window.showToast(`${record.subType === '밤잠' ? '밤잠' : '낮잠'} ${hm(duration)} 자고 일어났다고 남겼어요`);
    }
    const idx = records.findIndex(r => r.id === record.id); 
    if(idx !== -1) records[idx] = record;
    else records.push(record);
    
    records.sort((a, b) => b.timestamp - a.timestamp);
    if(records.length > 1500) records.pop();   // 100개면 닷새치였다 (주간 통계 · 육퇴 시계 · 편지가 모자랐다)
    
    if (typeof window.saveTrackerToFirebase === 'function') {
        await window.saveTrackerToFirebase(records);
    } else {
        localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
        if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    }
    
    // 조부모 브리핑 즉시 갱신 트리거
    if(typeof window.updateSeniorBriefing === 'function') window.updateSeniorBriefing();
    
    if (actionType !== 'sleep_start' && navigator.vibrate) navigator.vibrate([30, 50, 30]);
};

// ⏰ 조부모 브리핑 시간 실시간 자동 갱신 루프 (1분마다 알아서 몇 시간 전 텍스트 갱신)
setInterval(() => {
    if (localStorage.getItem('user_role') === 'senior') {
        if (typeof window.updateSeniorBriefing === 'function') {
            window.updateSeniorBriefing();
        }
    }
}, 60000);

// 2. 조부모님 사진 전송 (압축 + Storage 우회 전송으로 용량 무제한 패치!)
window.handleSeniorPhotoUpload = async function(input) {
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    
    // 어르신들이 기다리지 않게 즉각적인 피드백
    window.showToast("사진을 예쁘게 다듬어서 보내는 중이에요…");

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = async function() {
            const canvas = document.createElement('canvas');
            const maxSize = 1080; // 카톡으로 보기 딱 좋은 최적의 해상도
            let width = img.width, height = img.height;

            if (width > height) {
                if (width > maxSize) { height *= maxSize / width; width = maxSize; }
            } else {
                if (height > maxSize) { width *= maxSize / height; height = maxSize; }
            }

            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // 화질 0.7로 압축 (용량은 1/10로 줄고 눈으로 보는 화질은 똑같음!)
            const dataUrl = canvas.toDataURL('image/jpeg', 0.7);

            if (window.storage && window.uploadString && window.getDownloadURL) {
                try {
                    const syncCode = window.getSyncCode() || 'GUEST';
                    // 사진 이름 충돌 안 나게 밀리초 + 랜덤 문자열 부여
                    const fileName = `senior_photos/${syncCode}/${Date.now()}_${Math.random().toString(36).substring(2,7)}.jpg`;
                    const imgRef = window.storageRef(window.storage, fileName);

                    // 1. 우리 파이어베이스 창고에 사진 슛!
                    await window.uploadString(imgRef, dataUrl, 'data_url');
                    // 2. 올려진 사진의 진짜 인터넷 주소 가져오기
                    const downloadUrl = await window.getDownloadURL(imgRef);

                    // 3. 카카오톡으로는 무거운 사진 파일 대신, 가벼운 주소만 보냄 (절대 안 뻗음!)
                    Kakao.Share.sendDefault({
                        objectType: 'feed',
                        content: {
                            title: '💌 우리 예쁜 아기 사진 도착',
                            description: '어르신(시터님)이 방금 찍어 보내신 사진이에요 🤍',
                            imageUrl: downloadUrl,
                            link: { mobileWebUrl: 'https://happy-baby0303.github.io/', webUrl: 'https://happy-baby0303.github.io/' },
                        },
                        buttons: [{ title: '앱 열고 확인하기', link: { mobileWebUrl: 'https://happy-baby0303.github.io/' } }]
                    });
                    
                    window.showToast("엄마 · 아빠에게 사진을 보냈어요");
                } catch(err) {
                    console.error(err);
                    window.showToast("인터넷이 불안정해서 보내지 못했어요. 잠시 뒤 다시 해 주세요.");
                }
            } else {
                window.showToast("연결이 잠깐 끊겼어요. 앱을 닫았다가 다시 열어 주세요.");
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
    input.value = ''; // 다음 사진을 위해 입력칸 비우기
};

// 3. 약/케어 체크 버튼 토글
window.toggleSeniorRoutine = async function() {
    const btn = document.getElementById('senior-routine-btn');
    if(!btn) return;
    let isChecked = btn.innerText.includes('먹였어요');
    isChecked = !isChecked;
    if (isChecked) {
        btn.innerText = '먹였어요'; btn.style.background = '#FAF4E6'; btn.style.color = '#B98A2E'; btn.style.border = '1px solid #B98A2E';
        if (navigator.vibrate) navigator.vibrate([20, 50, 20]);
        window.showToast("먹였다고 남겼어요");
    } else {
        btn.innerText = '먹였으면 눌러 주세요'; btn.style.background = '#F7F3ED'; btn.style.color = '#7A6F68'; btn.style.border = '1px solid #EDE6DE';
    }
    /* ⚠️ 날짜를 '2026. 12. 12.' 꼴(toLocaleDateString)로 올렸다. 엄마 · 아빠 폰은 '2026-12-12' 꼴만 오늘 것으로 받아서
          이 단추를 누른 뒤 앱을 연 엄마 · 아빠 폰엔 그날 '매일 챙기기' 체크도 안 보였다 (누가 다시 누를 때까지).
          엄마 · 아빠 화면엔 이 칸을 보여 주는 곳도 없었다 — '먹였다고 남겼어요' 가 아무에게도 안 갔다.
          날짜 꼴을 맞추고, 오늘 장부만 이어 쓴다. 누가 · 언제 눌렀는지도 같이 (엄마 · 아빠 '매일 챙기기' 카드에 뜬다 · 빌드 253) */
    const today = window.getSafeDateStr();
    let routineData = {};
    if (localStorage.getItem('tosil_routine_date') === today) { try { routineData = JSON.parse(localStorage.getItem('tosil_routine_data')) || {}; } catch (e) {} }
    ['probiotics', 'vitaminD', 'nail'].forEach(k => { routineData[k] = !!routineData[k]; });   // 세 칸은 늘 같이 — 서버의 어제 체크가 오늘로 넘어오지 않게
    routineData['senior_care'] = isChecked;
    routineData['senior_care_at'] = isChecked ? Date.now() : null;
    routineData['senior_care_by'] = isChecked ? (localStorage.getItem('tosil_helper_label') || '') : null;
    localStorage.setItem('tosil_routine_data', JSON.stringify(routineData));
    localStorage.setItem('tosil_routine_date', today);

    if (typeof window.db !== 'undefined' && typeof window.setDoc === 'function') {
        const syncCode = window.getSyncCode(); if (!syncCode) return;
        // 다둥이 — 시니어 루틴 경로 분리
        try { await window.setDoc(window.doc(window.db, "routine_" + syncCode + window.currentBabySuffix, "status"), { data: routineData, date: today }, { merge: true }); } catch(e) {}
    }
};

// 앱 로딩 시 체크 상태 복구
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        // 오늘 장부일 때만 — '매일 챙기기' 가 날짜를 넘기며 비우기 전에 그려도 어제 것이 안 보이게
        const routineData = localStorage.getItem('tosil_routine_date') === window.getSafeDateStr() ? (JSON.parse(localStorage.getItem('tosil_routine_data')) || {}) : {};
        if (routineData['senior_care']) {
            const btn = document.getElementById('senior-routine-btn');
            if(btn) { btn.innerText = '먹였어요'; btn.style.background = '#FAF4E6'; btn.style.color = '#B98A2E'; btn.style.border = '1px solid #B98A2E'; }
        }
    }, 500);
});

// ==========================================
// 키오스크 연습 — 프랜차이즈 매장의 실제 결제 흐름
// ==========================================
window.kioskCart = [];
window.kioskTotal = 0;
window.kioskCurrentMenu = null;
window.currentKioskTab = 'cafe';

// 📋 외계어(영어)가 섞인 매운맛 데이터베이스
const KIOSK_DB = {
    'cafe': [
        { name: '아메리카노 (Americano)', price: 2000, icon: '☕', hasOpt: true },
        { name: '카페라떼 (Cafe Latte)', price: 2500, icon: '🥛', hasOpt: true },
        { name: '바닐라 프라페 (Frappe)', price: 4500, icon: '🥤', hasOpt: true },
        { name: '달달 믹스커피', price: 1500, icon: '☕', hasOpt: false }
    ],
    'burger': [
        { name: '불고기버거 세트', price: 6500, icon: '🍔', hasOpt: false },
        { name: '새우버거 단품', price: 4000, icon: '🍔', hasOpt: false },
        { name: '치즈스틱', price: 2000, icon: '🧀', hasOpt: false },
        { name: '아이스크림', price: 1000, icon: '🍦', hasOpt: false }
    ],
    'food': [
        { name: '소머리 국밥', price: 9000, icon: '🍲', hasOpt: false },
        { name: '잔치 국수', price: 6000, icon: '🍜', hasOpt: false },
        { name: '돌솥 비빔밥', price: 8000, icon: '🍳', hasOpt: false },
        { name: '해물 파전', price: 12000, icon: '🍕', hasOpt: false }
    ]
};

window.openKioskPractice = function() {
    window.kioskCart = [];
    window.kioskTotal = 0;
    window.kioskUpdateCartUI();
    window.renderKioskBoard('cafe'); 
    window.kioskNextStep(0); 
    document.getElementById('kiosk-modal').style.display = 'flex';
};

window.renderKioskBoard = function(category) {
    window.currentKioskTab = category;
    const board = document.getElementById('kiosk-dynamic-board');
    if(!board) return;

    // 어르신들 헷갈리게 영어 메뉴명(BEVERAGE 등) 섞기
    let tabsHtml = `
        <div style="display:flex; gap:8px; margin-bottom:16px; border-bottom:1px solid #EDE6DE; padding-bottom:12px;">
            <button onclick="window.renderKioskBoard('cafe')" style="flex:1; padding:10px; border-radius:12px; font-weight:900; font-size:13px; cursor:pointer; transition:0.2s; border:none; ${category === 'cafe' ? 'background:#7F77DD; color:#FFF; box-shadow:0 4px 10px rgba(127, 119, 221,0.3);' : 'background:#F7F3ED; color:#A3958A;'}">☕ BEVERAGE (음료)</button>
            <button onclick="window.renderKioskBoard('burger')" style="flex:1; padding:10px; border-radius:12px; font-weight:900; font-size:13px; cursor:pointer; transition:0.2s; border:none; ${category === 'burger' ? 'background:#D32F2F; color:#FFF; box-shadow:0 4px 10px rgba(240,68,82,0.3);' : 'background:#F7F3ED; color:#A3958A;' }">🍔 패스트푸드</button>
            <button onclick="window.renderKioskBoard('food')" style="flex:1; padding:10px; border-radius:12px; font-weight:900; font-size:13px; cursor:pointer; transition:0.2s; border:none; ${category === 'food' ? 'background:#B98A2E; color:#FFF; box-shadow:0 4px 10px rgba(0,179,122,0.3);' : 'background:#F7F3ED; color:#A3958A;' }">🍲 일반식당</button>
        </div>
    `;

    let gridHtml = `<div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:12px; padding-bottom:20px;">`;
    KIOSK_DB[category].forEach(item => {
        const action = item.hasOpt 
            ? `window.kioskOpenOption('${item.name}', ${item.price}, '${item.icon}')` 
            : `window.kioskDirectAdd('${item.name}', ${item.price})`;

        gridHtml += `
            <div onclick="${action}" style="background:#FFF; border:1px solid #EDE6DE; border-radius:16px; padding:16px; text-align:center; cursor:pointer; box-shadow:0 2px 8px rgba(0,0,0,0.02); transition:transform 0.1s;" onmousedown="this.style.transform='scale(0.95)'" onmouseup="this.style.transform='scale(1)'" ontouchstart="this.style.transform='scale(0.95)'" ontouchend="this.style.transform='scale(1)'">
                <div style="font-size:36px; margin-bottom:8px;">${item.icon}</div>
                <div style="font-size:14px; font-weight:900; color:#4A413C; margin-bottom:4px; word-break:keep-all;">${item.name}</div>
                <div style="font-size:13px; font-weight:800; color:#7F77DD;">${item.price.toLocaleString()}원</div>
            </div>
        `;
    });
    gridHtml += `</div>`;

    board.innerHTML = tabsHtml + gridHtml;
};

window.kioskNextStep = function(step) {
    if (navigator.vibrate) navigator.vibrate(15); 
    for(let i=0; i<=7; i++) {
        const el = document.getElementById('kiosk-step-' + i);
        if(el) el.style.display = 'none';
    }
    const targetEl = document.getElementById('kiosk-step-' + step);
    if(targetEl) targetEl.style.display = 'flex';

    if (step === 6) {
        setTimeout(() => {
            window.kioskNextStep(7);
            if (navigator.vibrate) navigator.vibrate([50, 100, 50, 100]);
        }, 3000);
    }
};

// 🚨 결제 수단에 따라 스텝 6(투입/바코드 인식) 화면을 다르게 그리는 마법!
window.kioskProcessPayment = function(method) {
    const step6 = document.getElementById('kiosk-step-6');
    if (!step6) return;
    
    if(method === 'card') {
        step6.innerHTML = `
            <div style="font-size: 80px; margin-bottom: 20px; animation: slideUp 0.5s infinite alternate;">💳</div>
            <h2 style="font-size: 26px; font-weight: 900; margin-bottom: 16px; text-align: center; line-height: 1.4;">신용카드를 투입구에<br><span style="color: #D32F2F;">끝까지</span> 밀어 넣어주세요.</h2>
            <div style="font-size: 16px; font-weight: 700; color: #B5A99E; margin-bottom: 40px;">(결제가 완료될 때까지 카드를 빼지 마세요)</div>
            <div style="width: 50px; height: 50px; border: 5px solid rgba(255,255,255,0.2); border-top: 5px solid #7F77DD; border-radius: 50%; animation: spin 1s linear infinite;"></div>
        `;
    } else {
        step6.innerHTML = `
            <div style="font-size: 80px; margin-bottom: 20px; animation: pulseSOS 1s infinite;">📱</div>
            <h2 style="font-size: 26px; font-weight: 900; margin-bottom: 16px; text-align: center; line-height: 1.4;">스캐너에 바코드를<br><span style="color: #7F77DD;">가까이</span> 대주세요.</h2>
            <div style="font-size: 16px; font-weight: 700; color: #B5A99E; margin-bottom: 40px;">(화면이 밝아야 인식이 잘 됩니다)</div>
            <div style="width: 50px; height: 50px; border: 5px solid rgba(255,255,255,0.2); border-top: 5px solid #B98A2E; border-radius: 50%; animation: spin 1s linear infinite;"></div>
        `;
    }
    
    // 화면 바꿨으면 6단계로 이동!
    window.kioskNextStep(6);
};


window.kioskDirectAdd = function(name, price) {
    if (navigator.vibrate) navigator.vibrate(10);
    window.kioskAddToCart(name, price);
    window.showToast(`🛒 ${name} 담았어요`);
};

window.kioskOpenOption = function(name, price, icon) {
    if (navigator.vibrate) navigator.vibrate(10);
    window.kioskCurrentMenu = { name: name, basePrice: price, extraPrice: 0, finalName: name, temp:'', size:'', extraOpt:'' };
    
    document.getElementById('kiosk-opt-title').innerText = icon + ' ' + name;
    document.getElementById('kiosk-option-modal').style.display = 'flex';
    
    // 버튼 초기화
    document.querySelectorAll('.kiosk-opt-temp, .kiosk-opt-size, .kiosk-opt-extra').forEach(btn => {
        btn.style.border = '2px solid #EDE6DE'; btn.style.background = '#F7F3ED'; btn.style.color = '#7A6F68';
        btn.classList.remove('selected');
    });
    
    // 기본 선택 (HOT, R)
    let hotBtn = document.querySelectorAll('.kiosk-opt-temp')[0];
    hotBtn.style.border = '2px solid #D32F2F'; hotBtn.style.background = '#FFF0F1'; hotBtn.style.color = '#D32F2F'; hotBtn.classList.add('selected');
    window.kioskCurrentMenu.temp = 'HOT';
    
    let sizeBtn = document.querySelectorAll('.kiosk-opt-size')[0];
    sizeBtn.style.border = '2px solid #7F77DD'; sizeBtn.style.background = '#F2F0FC'; sizeBtn.style.color = '#7F77DD'; sizeBtn.classList.add('selected');
    window.kioskCurrentMenu.size = 'R';
};

window.kioskOptSelect = function(btn, type) {
    if (navigator.vibrate) navigator.vibrate(10);
    
    if(type === 'extra') {
        // 다중 선택 가능하게 토글 로직
        if(btn.classList.contains('selected')) {
            btn.style.border = '2px solid #EDE6DE'; btn.style.background = '#F7F3ED'; btn.style.color = '#7A6F68';
            btn.classList.remove('selected');
        } else {
            btn.style.border = '2px solid #7F77DD'; btn.style.background = '#F2F0FC'; btn.style.color = '#7F77DD';
            btn.classList.add('selected');
        }
        return; 
    }

    const siblings = document.querySelectorAll('.kiosk-opt-' + type);
    siblings.forEach(b => { b.style.border = '2px solid #EDE6DE'; b.style.background = '#F7F3ED'; b.style.color = '#7A6F68'; b.classList.remove('selected'); });
    
    if (type === 'temp') {
        btn.style.border = '2px solid #D32F2F'; btn.style.background = '#FFF0F1'; btn.style.color = '#D32F2F';
        window.kioskCurrentMenu.temp = btn.innerText.includes('ICE') ? 'ICE' : 'HOT';
    } else if (type === 'size') {
        btn.style.border = '2px solid #7F77DD'; btn.style.background = '#F2F0FC'; btn.style.color = '#7F77DD';
        window.kioskCurrentMenu.size = btn.innerText.includes('라지') ? 'L' : 'R';
    }
    btn.classList.add('selected');
};

window.kioskAddOptionToCart = function() {
    if (navigator.vibrate) navigator.vibrate(15);
    
    let finalPrice = window.kioskCurrentMenu.basePrice;
    let namePrefix = window.kioskCurrentMenu.temp === 'ICE' ? '아이스 ' : '따뜻한 ';
    if(window.kioskCurrentMenu.temp === 'ICE') finalPrice += 500;
    
    let sizeText = window.kioskCurrentMenu.size === 'L' ? '(L)' : '';
    if(window.kioskCurrentMenu.size === 'L') finalPrice += 1000;

    let extraTextArr = [];
    document.querySelectorAll('.kiosk-opt-extra.selected').forEach(b => {
        let t = b.innerText;
        if(t.includes('샷 추가')) { extraTextArr.push('샷추가'); finalPrice += 500; }
        if(t.includes('시럽 추가')) { extraTextArr.push('시럽추가'); finalPrice += 500; }
        if(t.includes('연하게')) { extraTextArr.push('연하게'); }
        if(t.includes('얼음 적게')) { extraTextArr.push('얼음적게'); }
    });

    let extraTag = extraTextArr.length > 0 ? `[${extraTextArr.join('/')}] ` : '';
    let finalName = `${extraTag}${namePrefix}${window.kioskCurrentMenu.name}${sizeText}`;

    window.kioskAddToCart(finalName, finalPrice);
    document.getElementById('kiosk-option-modal').style.display = 'none';
    window.showToast(`🛒 ${finalName} 담았어요`);
};

window.kioskAddToCart = function(name, price) {
    window.kioskCart.push({ name, price });
    window.kioskTotal += price;
    window.kioskUpdateCartUI();
};

window.kioskUpdateCartUI = function() {
    const cartList = document.getElementById('kiosk-cart-list');
    const totalEl = document.getElementById('kiosk-total-price');
    
    if (window.kioskCart.length === 0) {
        cartList.innerHTML = '<div style="text-align: center; color: #A3958A; margin-top: 20px;">선택한 메뉴가 없습니다.</div>';
        totalEl.innerText = '0원';
        return;
    }

    let html = '';
    window.kioskCart.forEach((item, index) => {
        html += `<div style="display: flex; justify-content: space-between; margin-bottom: 10px; align-items: center; border-bottom: 1px dashed #EDE6DE; padding-bottom: 8px;">
                    <div style="flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:12px;"><span style="background: #7F77DD; color: white; padding: 2px 6px; border-radius: 4px; font-size: 11px; margin-right: 6px;">${index+1}</span>${item.name}</div>
                    <span style="color: #4A413C; font-weight: 900; margin-left:8px; font-size:14px;">${item.price.toLocaleString()}원</span>
                 </div>`;
    });
    cartList.innerHTML = html;
    cartList.scrollTop = cartList.scrollHeight;
    totalEl.innerText = window.kioskTotal.toLocaleString() + '원';
};

window.kioskCheckoutProcess = function() {
    if (window.kioskCart.length === 0) return window.showToast('메뉴를 하나 이상 골라 주세요');
    window.kioskNextStep(3);
};

// ==========================================
// 👵 조부모님/시터 전용 하이엔드 상태 브리핑 보드 (실시간 자동 갱신 엔진)
// ==========================================
window.updateSeniorBriefing = function() {
    const board = document.getElementById('senior-status-board');
    if (!board) return;
    if (localStorage.getItem('user_role') !== 'senior') { board.style.display = 'none'; return; }
    board.style.display = 'block';

    /* 돌봄 도우미가 제일 먼저 보는 칸.
       ⚠️ 예전엔 '453시간 26분' 같은 숫자가 빨갛게 떴다. 오래 기록이 없던 것뿐인데 사고처럼 보였다.
          하루가 넘은 건 '오늘 기록이 없어요' 로 두고, 빨강은 쓰지 않는다.
          시각(14:10)을 같이 적는다. 할머니·시터는 '몇 분 전' 보다 시각이 편하다. */
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    const now = Date.now();
    const DAY_MS = 24 * 3600000;
    const name = localStorage.getItem('tosil_babyName') || '우리 아기';
    const pad = (n) => String(n).padStart(2, '0');
    const clock = (ts) => { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    const span = (m) => (m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분');
    const ago = (ts) => { const m = Math.floor((now - ts) / 60000); return m < 1 ? '방금' : span(m) + ' 전'; };
    const latest = (type, extra) => records
        .filter(r => r && r.type === type && Number(r.timestamp) <= now && (!extra || extra(r)))
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp))[0];
    const feedEvery = (function (v) { v = parseInt(v, 10); return isNaN(v) ? 180 : v; })(localStorage.getItem('tosil_feed_interval'));
    const NONE = '<span style="color:#9A8C80; font-weight:700;">오늘 기록이 없어요</span>';   // 연한 회색(#C4B5A9)은 어르신 눈에 안 읽혔다

    let feedMain = NONE, feedSub = '';
    /* 수유(모유 · 분유 · 유축)와 이유식은 줄을 나눠 적는다.
       큰 숫자와 '맘마 시간이에요' 는 마지막으로 먹은 때부터 (이유식 포함 — 엄마 · 아빠 홈 · 폰 알림과 같은 규칙).
       ⚠️ 예전엔 수유로만 봐서, 이유식을 먹이고 얼마 안 돼 '맘마 시간이에요' 가 붙었다 */
    const fd = latest('feed', r => r.subType !== '이유식');
    const fo = latest('feed', r => r.subType === '이유식');
    const fresh = (r) => !!r && now - r.timestamp < DAY_MS;
    const meal = [fd, fo].filter(fresh).sort((a, b) => Number(b.timestamp) - Number(a.timestamp))[0];
    if (meal) {
        feedMain = ago(meal.timestamp);
        if (feedEvery > 0 && now - meal.timestamp >= feedEvery * 60000)
            feedMain += ' <span style="font-size:12px; font-weight:800; color:#B98A2E;">· 맘마 시간이에요</span>';
        const milkLine = fresh(fd) ? clock(fd.timestamp) + ' · ' + esc(fd.subType || '맘마') + (fd.amount ? ' ' + esc(fd.amount + (fd.subType === '모유' ? '분' : 'ml')) : '') : '';
        const foodLine = fresh(fo) ? clock(fo.timestamp) + ' · 이유식' + (fo.amount ? ' ' + esc(fo.amount + 'g') : '') : '';
        // 이유식이 마지막이면 이유식 줄 위, 수유 줄 아래. 수유가 마지막이면 수유 줄만 (예전과 같다)
        feedSub = meal === fo ? [foodLine, milkLine].filter(Boolean).join('<br>') : milkLine;
    }

    let diaperMain = NONE, diaperSub = '';
    const dp = latest('diaper');
    if (dp && now - dp.timestamp < DAY_MS) {
        diaperMain = ago(dp.timestamp);
        diaperSub = clock(dp.timestamp) + (dp.subType ? ' · ' + esc(dp.subType) : '');
    }

    let sleepMain = NONE, sleepSub = '', sleeping = false;
    const ss = Number(localStorage.getItem('tosil_sleep_start')) || 0;
    if (ss) {
        sleeping = true;
        sleepMain = span(Math.max(0, Math.floor((now - ss) / 60000))) + '째 자는 중';
        sleepSub = clock(ss) + '에 잠들었어요';
    } else {
        const sl = latest('sleep', r => Number(r.amount) > 0);
        if (sl) {
            const wake = sl.endTs ? Number(sl.endTs) : Number(sl.timestamp) + Number(sl.amount) * 60000;
            if (now - wake < DAY_MS) {
                sleepMain = '깬 지 ' + ago(wake).replace(' 전', '');
                sleepSub = clock(wake) + '에 깼어요 · ' + span(Number(sl.amount)) + ' 잤어요';
                /* 다시 졸릴 때 — 꿈이 기록으로 짐작한 것 (sleepwindow.js). 할머니 · 시터가 제일 궁금해한다 */
                const sg = (typeof window.sleepyGuess === 'function') ? window.sleepyGuess(now) : null;
                if (sg) sleepSub += '<br><span style="color:' + (sg.state === 'late' ? '#9A6B12' : '#6A61CE') + '; font-weight:800;">' + esc(sg.short) + '</span>';
            }
        }
    }

    const row = (icon, label, main, sub, tone, last) =>
        '<div style="display:flex; align-items:center; gap:12px; padding:14px 2px;' + (last ? '' : ' border-bottom:1px solid var(--border);') + '">' +
            '<div style="width:42px; height:42px; border-radius:13px; background:var(--bg-sub); display:flex; align-items:center; justify-content:center; font-size:21px; flex-shrink:0;">' + icon + '</div>' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:12px; font-weight:800; color:var(--text-sub); margin-bottom:2px;">' + label + '</div>' +
                '<div style="font-size:16px; font-weight:900; color:' + (tone || 'var(--text-m)') + '; letter-spacing:-0.3px;">' + main + '</div>' +
                (sub ? '<div style="font-size:12px; font-weight:700; color:var(--text-sub); margin-top:2px;">' + sub + '</div>' : '') +
            '</div>' +
        '</div>';

    board.innerHTML =
        '<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:24px; padding:22px 20px 8px; box-shadow:0 4px 12px rgba(0,0,0,0.04); margin-bottom:16px;">' +
            '<div style="font-size:12px; font-weight:800; color:#B98A2E; margin-bottom:4px;">엄마·아빠 폰과 같이 보여요</div>' +
            '<div style="font-size:19px; font-weight:900; color:var(--text-m); letter-spacing:-0.5px; margin-bottom:4px;">지금 ' + esc((typeof window.babyCall === 'function') ? window.babyCall('') : name) + '</div>' +
            /* ⚠️ 칸 그림이 이모지(🍼 🧷 😴 🌞)였다. 엄마 · 아빠 홈 '지금 우리 아기' 와 같은 그림으로 (빌드 253) */
            row(bnIco('bottle', 28), '마지막 맘마', feedMain, feedSub) +
            row(bnIco('diaper', 28), '마지막 기저귀', diaperMain, diaperSub) +
            row(bnIco(sleeping ? 'moon' : 'sun', 28), '잠', sleepMain, sleepSub, sleeping ? '#6A61CE' : null, true) +
        '</div>';
};

// ==========================================
// 📌 [부모님 전달사항] 화면 안에서 바로 쓰는 인라인 편집 엔진
// ==========================================

// 1. 전달사항 화면에 예쁘게 렌더링하기
window.renderParentNotice = function() {
    const container = document.getElementById('senior-memo-container');
    if (!container) return;

    const savedNotice = localStorage.getItem('tosil_parent_notice') || '';
    /* ⚠️ 엄마 · 아빠가 쓴 말을 화면 코드(HTML)로 그대로 넣었다. '<b>' 처럼 꺾쇠로 시작하는 글자는 글자가 아니라 코드로 읽혔다 (빌드 253) */
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    
    // 만약 현재 편집 중인 상태가 아니라면 일반 텍스트로 그려줌
    if (!window.isEditingSeniorMemo) {
        if (savedNotice.trim() !== '') {
            container.innerHTML = `<div id="senior-memo-text" style="font-size: 17px; font-weight: 900; color: #4A413C; line-height: 1.5; word-break: break-all; overflow-wrap: break-word;">${esc(savedNotice).replace(/\n/g, '<br>')}</div>`;
        } else {
            container.innerHTML = `<div id="senior-memo-text" style="font-size: 17px; font-weight: 900; color: #A3958A; line-height: 1.5; word-break: break-all; overflow-wrap: break-word;">아직 남긴 말이 없어요</div>`;
        }
    }
};

// 2. [수정] ⇄ [저장] 토글 및 입력창 변신 마술
window.isEditingSeniorMemo = false;

window.toggleEditSeniorMemo = function() {
    // 도우미 화면에서는 읽기만. 고치는 건 엄마 · 아빠 설정의 '도우미께 남길 말' 에서
    if (localStorage.getItem('user_role') === 'senior') return window.showToast("엄마 아빠 폰에서 고칠 수 있어요");
    const container = document.getElementById('senior-memo-container');
    const btn = document.getElementById('senior-memo-edit-btn');
    if (!container || !btn) return;

    if (!window.isEditingSeniorMemo) {
        // 👉 [수정 모드로 진입] 텍스트를 입력할 수 있는 textarea로 싹 바꿔치기!
        window.isEditingSeniorMemo = true;
        const currentNotice = localStorage.getItem('tosil_parent_notice') || '';
        
        container.innerHTML = `
            <textarea id="senior-memo-textarea" placeholder="어르신들께 전달할 말씀을 적어주세요..." style="width: 100%; height: 90px; background: var(--bg-sub); border: 2px solid #7F77DD; border-radius: 12px; padding: 12px; font-size: 15px; font-weight: 800; color: var(--text-m); outline: none; resize: none; box-sizing: border-box; line-height: 1.4; word-break: break-all; overflow-wrap: break-word;">${currentNotice}</textarea>
        `;
        
        // 버튼을 파란색 '저장' 버튼으로 변경
        btn.innerText = '저장';
        btn.style.background = '#7F77DD';
        btn.style.color = '#FFF';

        // 입력창에 자동으로 커서 깜빡이게 포커스 주기
        const textarea = document.getElementById('senior-memo-textarea');
        if (textarea) {
            textarea.focus();
            textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        }

    } else {
        // 👉 [저장 모드 실행] 입력된 값을 가져와서 저장하고 다시 텍스트뷰로 복구!
        const textarea = document.getElementById('senior-memo-textarea');
        if (!textarea) return;

        const newNotice = textarea.value.trim();
        localStorage.setItem('tosil_parent_notice', newNotice);
        
        window.isEditingSeniorMemo = false;
        
        // 버튼을 원래대로 복구
        btn.innerText = '수정';
        btn.style.background = '#F6F2EC';
        btn.style.color = '#7A6F68';

        window.renderParentNotice();
        
        // 파이어베이스 클라우드 서버로 실시간 발사!
        window.saveParentNoticeToFirebase(newNotice);
        window.showToast("도우미께 남길 말을 저장했어요");
    }
};

// 3. 파이어베이스 클라우드 전송 함수
window.saveParentNoticeToFirebase = async function(text) {
    if (typeof db !== 'undefined' && typeof setDoc === 'function' && typeof doc === 'function') {
        const syncCode = window.getSyncCode(); if (!syncCode) return;
        try {
            // 다둥이 — 조부모 전달사항 경로 분리
            await setDoc(doc(db, "parentNotice_" + syncCode + window.currentBabySuffix, "status"), {  
    notice: text, 
    updatedAt: new Date().getTime()  
}, { merge: true });
        } catch (e) {
            console.warn("전달사항 서버 전송 실패:", e);
        }
    }
};

// 4. 파이어베이스 실시간 수신 리스너 (상대방이 수정하면 내 폰 카드 내용도 실시간 변경!)
let parentNoticeUnsubscribe = null;
window.startParentNoticeRealtimeSync = function() {
    const syncCode = window.getSyncCode(); if (!syncCode) return;
    // 다둥이 — 조부모 전달사항 수신 경로 분리
   const docRef = typeof doc !== 'undefined' && typeof window.db !== 'undefined' ? doc(window.db, "parentNotice_" + syncCode + window.currentBabySuffix, "status") : null;
    
    if (!docRef) return; 
    if (parentNoticeUnsubscribe) parentNoticeUnsubscribe();
    if (typeof window.onSnapshot !== 'function') return;

    parentNoticeUnsubscribe = window.addLiveListener(window.onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            // 내가 지금 편집 중이 아닐 때만 서버 데이터로 갱신 (입력 중 방해받지 않게)
            if (data.notice !== undefined && !window.isEditingSeniorMemo) {
                localStorage.setItem('tosil_parent_notice', data.notice);
                window.renderParentNotice();
            }
        }
    }, (error) => {
        console.warn("전달사항 실시간 연동 에러", error);
    }));
};

// 5. 앱 구동 시 자동 실행
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        window.renderParentNotice();
        if (typeof window.startParentNoticeRealtimeSync === 'function') {
            window.startParentNoticeRealtimeSync();
        }
    }, 200);
});

// ==========================================
// 🚀 앱 켤 때 역할(모드) 유지 엔진
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    const savedRole = localStorage.getItem('user_role') || 'mom';
    
    // 혹시 모를 찌꺼기 클래스 지우기
    document.body.classList.remove('mode-dad', 'mode-senior');
    
    if (savedRole === 'dad') {
        document.body.classList.add('mode-dad');
    } else if (savedRole === 'senior') {
        document.body.classList.add('mode-senior');
        
        // 앱 켤 때 시니어 모드면 무조건 홈 탭으로 강제 이동!
        setTimeout(() => {
            if(typeof window.switchTab === 'function') window.switchTab('home', document.getElementById('nav-home'));
        }, 100);
    }
});

// ==========================================
// 👶 아기 프로필 관리 모달 (프리미엄 페이월 연동 패치)
// ==========================================
window.openBabyManagementModal = function() {
    const profiles = window.getBabyProfiles();
    
    let existing = document.getElementById('baby-mgmt-modal');
    if (existing) existing.remove();

    let listHtml = '';
    profiles.forEach((p) => {
        const isCurrent = window.currentBabySuffix === p.id;
               // 🚨 프록시를 타면 첫째('' 꼬리표)가 지금 보는 아기 이름으로 바뀐다.
        //    전환 버튼(7283줄)과 같은 방식으로 원본에서 직접 읽는다.
        const babyName = originalGetItem.call(localStorage, 'tosil_babyName' + p.id) || p.name || '우리아기';
        const safeName = String(babyName).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        /* ⚠️ 아기가 하나뿐이어도, 첫째(지울 수 없는 칸)여도 빨간 '삭제' 단추가 늘 떠 있었다. 누르면 '지울 수 없어요' 만 나왔다.
              지울 수 있는 아기에만 단추를 단다. 이름은 단추 속 글자에 넣지 않는다 (이름에 ' 가 있으면 단추가 깨졌다) */
        const canDelete = !!p.id && profiles.length > 1;

        listHtml += `
            <div style="background: #FFFFFF; border: 1px solid #EDE6DE; border-radius: 12px; padding: 16px; margin-bottom: 12px;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
                    <span style="font-size: 15px; font-weight: 800; color: #4A413C;">${safeName}</span>
                    ${isCurrent ? '<span style="background: #F2F0FC; color: #7F77DD; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 12px;">현재 보는 중</span>' : ''}
                </div>
                <div style="display: flex; gap: 8px;">
                    <button onclick="window.editBabyProfile('${p.id}')" style="flex:1; background: #FFFFFF; color: #5A4D44; border: 1px solid #EDE6DE; padding: 10px; border-radius: 8px; font-size: 13px; font-weight: 700; cursor: pointer; transition: 0.2s;">정보 수정</button>
                    ${canDelete ? `<button onclick="window.deleteBabyProfile('${p.id}')" style="flex:1; background: #FFF0F1; color: #D32F2F; border: 1px solid #FFE3E8; padding: 10px; border-radius: 8px; font-size: 13px; font-weight: 700; cursor: pointer; transition: 0.2s;">삭제</button>` : ''}
                </div>
            </div>
        `;
    });

    const modalHtml = `
        <div id="baby-mgmt-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 99999; display: flex; justify-content: center; align-items: center; padding: 20px; backdrop-filter: blur(2px);">
            <div style="background: #FFFFFF; width: 100%; max-width: 320px; border-radius: 20px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); box-sizing: border-box;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <div style="font-size: 18px; font-weight: 800; color: #4A413C;">아기 정보 관리</div>
                    <button onclick="document.getElementById('baby-mgmt-modal').remove()" style="background: none; border: none; font-size: 20px; color: #A3958A; cursor: pointer; padding: 0;">✕</button>
                </div>
                <div style="max-height: 300px; overflow-y: auto; margin-bottom: 16px;">${listHtml}</div>
                <button onclick="document.getElementById('baby-mgmt-modal').remove(); window.addNewBabyProfile();" style="width: 100%; padding: 16px; background: #7F77DD; color: #FFF; border: none; border-radius: 12px; font-size: 14px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 12px rgba(127, 119, 221,0.2);">
                    <span style="font-size:18px; font-weight:700; line-height:1;">+</span> 새 아기 추가하기
                </button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
};

// ==========================================
// 🗑️ [복구됨] 아기 프로필 삭제 엔진
// ==========================================
window.deleteBabyProfile = function(targetId, babyName) {
    const profiles = window.getBabyProfiles();
    // 이름은 여기서 읽는다 (관리 창 단추에는 이제 이름을 안 넣는다) · 확인 창에 넣기 전에 글자로만 다룬다
    if (!babyName) {
        const hit = profiles.find(p => p.id === targetId);
        babyName = originalGetItem.call(localStorage, 'tosil_babyName' + targetId) || (hit && hit.name) || '우리아기';
    }
    babyName = String(babyName).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 방어막: 아기가 1명밖에 없으면 삭제 불가!
    if (profiles.length <= 1) {
        return window.showToast("아기 프로필은 하나는 남겨 둬야 해요");
    }

    // 🚨 첫째(접미사 없는 아기)는 원본 칸을 쓴다.
    //    지우면 그 칸이 주인 없이 떠돌면서 다른 아기 데이터와 섞인다.
    if (!targetId) {
        return window.showToast("첫 아이 프로필은 삭제할 수 없어요. 정보 수정으로 바꿔주세요.");
    }

    window.showConfirm(`<b>${babyName}</b> 프로필을 지울까요?<br><span style="font-size:12px; color:#D32F2F;">이 아기의 기록이 모두 지워지고, 되돌릴 수 없어요.</span>`, function() {
                // 프로필 배열에서 해당 아기 제거
        const newProfiles = profiles.filter(p => p.id !== targetId);
        
        // 프록시를 뚫고 진짜 로컬스토리지에 저장
        Storage.prototype.setItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(newProfiles));

        // 🚨 "모든 데이터가 영구히 삭제됩니다" 라고 약속했으면 진짜 지워야 한다.
        //    목록에서 이름만 빼면 사진·기록이 브라우저에 그대로 남는다.
        //    첫째(targetId === '')는 원본 칸이라 손대지 않는다.
        if (targetId) {
            BABY_SPECIFIC_KEYS.forEach(function(k) {
                Storage.prototype.removeItem.call(localStorage, k + targetId);
            });
            // 배냇함 모듈이 따로 쓰는 묘비도 정리
            ['tosil_grave_photo','tosil_grave_voice','tosil_grave_seal',
             'tosil_grave_note','tosil_grave_word','tosil_box_seen',
             'tosil_checklist_basic','tosil_bedtime_manual'].forEach(function(k) {
                Storage.prototype.removeItem.call(localStorage, k + targetId);
            });
        }
        
                // 서버 쪽도 정리한다. 안 하면 다음에 켤 때 동기화로 되살아난다.
        (async function () {
            const code = localStorage.getItem('family_sync_code');
            if (!code || !window.db || !window.deleteDoc || !window.doc) return;
            const prefixes = ['photos', 'voices', 'sealed', 'notes', 'words', 'milestones',
                              'tracker', 'fever', 'growth', 'cube', 'ledger', 'routine', 'settings'];
            const refs = prefixes.map(function (p) { return window.doc(window.db, p + '_' + code + targetId, 'status'); });
            /* ⚠️ 위는 'status' 문서만 지운다. 설정 폴더는 문서 이름이 달라서 그대로 남았다.
                  (info = 아기 설정 · baby_profile = 아기 사진)
                  편지함(letters_)은 해마다 문서가 하나씩 생긴다 (2026년에 시작). */
            ['info', 'baby_profile'].forEach(function (id) {
                refs.push(window.doc(window.db, 'settings_' + code + targetId, id));
            });
            /* 임신 · 준비 기록 (stage.js) 은 growth_ 칸의 'stage' 문서에 있다. 가족 소식 페이지도 닫는다 */
            refs.push(window.doc(window.db, 'growth_' + code + targetId, 'stage'));
            refs.push(window.doc(window.db, 'growth_' + code + targetId, 'babyage'));   // 이른둥이 예정일 (preterm.js)
            try {
                const nid = Storage.prototype.getItem.call(localStorage, 'tosil_news_id' + targetId);
                if (nid && window.setDoc) window.setDoc(window.doc(window.db, 'news', nid), { family: code, off: true, updatedAt: Date.now() }).catch(function () {});
            } catch (e) {}
            for (let y = 2026; y <= new Date().getFullYear(); y++) {
                refs.push(window.doc(window.db, 'letters_' + code + targetId, 'letters_' + y));
                refs.push(window.doc(window.db, 'letters_' + code + targetId, 'replies_' + y));
            }
            /* ⚠️ 하나씩 await 했다. 0.4초 뒤 새로고침되면서 뒤쪽 삭제는 보내지도 못했다.
                  한 번에 다 보낸다 (연결이 없으면 파이어베이스가 줄 세워 뒀다가 보낸다). */
            refs.forEach(function (r) { window.deleteDoc(r).catch(function () {}); });
        })();

        window.showToast(`${window.nameCall ? window.nameCall(babyName, '의') : babyName + '의'} 기록을 모두 지웠어요`);
        
        // 🚨 만약 방금 삭제한 아기가 '현재 보고 있던 아기'라면?
        if (window.currentBabySuffix === targetId) {
            // 남은 아기 중 첫 번째 아기 화면으로 자동 전환!
            window.switchBabyProfile(newProfiles[0].id);
        } else {
            // 다른 아기를 삭제한 거라면 모달창만 다시 렌더링
            document.getElementById('baby-mgmt-modal').remove();
            window.openBabyManagementModal();
        }
    }, "🗑️", "삭제하기", "#D32F2F");
};

// ✏️ [업데이트] 정보 수정 모달 열기 (일반식 추가 완료)
window.editBabyProfile = function(targetId) {
    /* ⚠️ 프록시를 타서, 둘째를 보는 중에 첫째(꼬리표 '')를 고치면 둘째 칸을 읽고 썼다 (둘째 이름 · 생일이 바뀌었다).
          원본 칸으로 직접 읽고 쓴다 (openBabyManagementModal 과 같은 방법). */
    const name = originalGetItem.call(localStorage, 'tosil_babyName' + targetId) || '';
    const date = originalGetItem.call(localStorage, 'tosil_startDate' + targetId) || '';
    const stage = originalGetItem.call(localStorage, 'tosil_feedingStage' + targetId) || '모유/분유';
    // 이른둥이 교정 나이 (preterm.js)
    const ptRow = (typeof window.pretermStatus === 'function' && typeof window.openPretermSheet === 'function')
        ? `<div onclick="window.openPretermSheet('${targetId}', document.getElementById('edit-date').value)" style="display:flex; align-items:center; gap:10px; padding:12px; margin-bottom:20px; border:1px solid var(--border); border-radius:10px; cursor:pointer; box-sizing:border-box;">
                    <div style="flex:1; min-width:0; text-align:left;">
                        <div style="font-size:13.5px; font-weight:800; color:var(--text-m);">일찍 태어났나요?</div>
                        <div id="edit-preterm-sub" data-sfx="${targetId}" style="font-size:12px; font-weight:600; color:var(--text-sub); margin-top:3px; line-height:1.5; word-break:keep-all;">${window.escapeHTML(window.pretermStatus(targetId, date))}</div>
                    </div>
                    <div style="color:#A3958A; font-size:14px; flex-shrink:0;">›</div>
                </div>`
        : '';

    /* ⚠️ 닫는 단추가 없었다. 열면 '저장하기' 를 눌러야만 나갈 수 있었다 (아이폰 홈 화면 앱은 뒤로가기도 없다).
          칸 이름도 없었다 — 날짜가 생일인지 예정일인지, 아래 칸이 무엇을 고르는 건지 몰랐다.
          예정일(아직 배 속)이면 '지금 먹는 것' · '일찍 태어났나요?' 는 묻지 않는다 (온보딩과 같은 기준) */
    const isFuture = v => { const d = window.parseLocalDate(v); if (!d) return false; const t = new Date(); t.setHours(0, 0, 0, 0); return d.getTime() > t.getTime(); };
    const dateLabel = v => isFuture(v) ? '출산 예정일' : '생일';
    const lab = (id, t) => `<div${id ? ` id="${id}"` : ''} style="font-size:12.5px; font-weight:800; color:var(--text-s); margin:0 0 6px;">${t}</div>`;
    const field = 'width:100%; padding:12px; border:1px solid var(--border); border-radius:10px; font-size:14px;';
    const editHtml = `
        <div id="edit-baby-modal" onclick="if (event.target === this) this.remove()" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.6); z-index:100000; display:flex; justify-content:center; align-items:center; padding:20px;">
            <div style="background:var(--bg-card); width:100%; max-width:340px; border-radius:24px; padding:24px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:18px;">
                    <div style="font-size:18px; font-weight:800; color:var(--text-m); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${window.escapeHTML(name || '아기')} 정보 수정</div>
                    <button onclick="document.getElementById('edit-baby-modal').remove()" aria-label="닫기" style="background:none; border:none; font-size:20px; color:#A3958A; cursor:pointer; padding:0; flex-shrink:0;">✕</button>
                </div>
                ${lab('', '이름')}
                <input type="text" id="edit-name" value="${window.escapeHTML(name)}" style="${field} margin-bottom:14px;" placeholder="이름 또는 태명">
                ${lab('edit-date-label', dateLabel(date))}
                <input type="date" id="edit-date" value="${window.escapeHTML(date)}" style="${field} margin-bottom:14px;">
                <div id="edit-stage-wrap" style="display:${isFuture(date) ? 'none' : 'block'};">
                ${lab('', '지금 먹는 것')}
                <select id="edit-stage" style="${field} margin-bottom:${ptRow ? '14px' : '20px'};">
                    <option value="모유/분유" ${stage === '모유/분유' ? 'selected' : ''}>모유/분유</option>
                    <option value="초기 이유식" ${stage === '초기 이유식' ? 'selected' : ''}>초기 이유식</option>
                    <option value="중후기 이유식" ${stage === '중후기 이유식' ? 'selected' : ''}>중/후기 이유식</option>
                    <!-- 유아식 / 일반식 -->
                    <option value="유아식/일반식" ${stage === '유아식/일반식' ? 'selected' : ''}>유아식/일반식</option>
                </select>
                </div>
                <div id="edit-preterm-wrap" style="display:${isFuture(date) ? 'none' : 'block'};">${ptRow}</div>
                <button id="edit-save-btn" onclick="window.saveBabyProfile('${targetId}')" style="width:100%; padding:14px; margin-top:${isFuture(date) ? '6px' : '0'}; background:#7F77DD; color:white; border:none; border-radius:12px; font-weight:900;">저장하기</button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', editHtml);
    const dEl = document.getElementById('edit-date');
    if (dEl) dEl.addEventListener('change', function () {
        const f = isFuture(this.value), lb = document.getElementById('edit-date-label');
        if (lb) lb.textContent = dateLabel(this.value);
        ['edit-stage-wrap', 'edit-preterm-wrap'].forEach(id => { const w = document.getElementById(id); if (w) w.style.display = f ? 'none' : 'block'; });
        const sb = document.getElementById('edit-save-btn'); if (sb) sb.style.marginTop = f ? '6px' : '0';
    });
};

// 💾 [신규] 정보 저장 로직
window.saveBabyProfile = async function(targetId) {
    const newName = document.getElementById('edit-name').value.trim();
    const newDate = document.getElementById('edit-date').value;
    const newStage = document.getElementById('edit-stage').value;
    if (!newName) return window.showToast("이름을 적어 주세요");
    if (!newDate) return window.showToast(document.getElementById('edit-date-label') ? document.getElementById('edit-date-label').textContent + "을 골라 주세요" : "날짜를 골라 주세요");

    originalSetItem.call(localStorage, 'tosil_babyName' + targetId, newName);
    originalSetItem.call(localStorage, 'tosil_startDate' + targetId, newDate);
    originalSetItem.call(localStorage, 'tosil_feedingStage' + targetId, newStage);
    originalSetItem.call(localStorage, 'tosil_baby' + targetId, JSON.stringify({ name: newName, birth: newDate, stage: newStage }));
    
    // 프로필 이름 리스트도 갱신
    let profiles = window.getBabyProfiles();
    profiles = profiles.map(p => (p.id || '') === targetId ? { ...p, name: newName } : p);
    originalSetItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(profiles));

    // 짝꿍 폰에도 (새로고침 전에 보내 둔다)
    const modal = document.getElementById('edit-baby-modal');
    if (modal) modal.style.pointerEvents = 'none';
    try { if (typeof window.syncBabySettingsToFirebase === 'function') await window.syncBabySettingsToFirebase(targetId); } catch (e) {}

    window.showToast("고쳤어요");
    if (modal) modal.remove();
    location.reload();
};

document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        // 🧹 바구니에 담긴 모든 실시간 통신을 한 방에 셧다운! (요금 방어)
        window.stopAllListeners();
        console.log("💤 앱이 숨겨져서 파이어베이스 서버 연결을 일시 차단합니다.");
    } else {
        const syncCode = localStorage.getItem("family_sync_code");
        if (syncCode && typeof window.initRealtimeSync === 'function') {
            window.initRealtimeSync();
            console.log("🚀 앱으로 돌아와서 파이어베이스 서버를 다시 연결했습니다");
        }
    }
});

// ==========================================
// 🤱 [신규] 모유 수유 라이브 스톱워치 엔진
// ==========================================
window.breastTimerInterval = null;
window.breastSeconds = 0;
window.breastIsRunning = false;

window.toggleBreastTimer = function() {
    const btn = document.getElementById('btn-breast-timer');
    const input = document.getElementById('v-breast-amount');
    const unit = document.getElementById('v-breast-unit');
    const display = document.getElementById('v-breast-display');
    if(!btn || !input || !display) return;

    if (window.breastIsRunning) {
        // ⏸ 정지 (다시 '분' 입력 모드로 원상복구)
        clearInterval(window.breastTimerInterval);
        window.breastIsRunning = false;
        
        btn.innerHTML = '▶ 타이머 이어서 시작';
        btn.style.background = '#F2F0FC';
        btn.style.color = '#7F77DD';
        if (navigator.vibrate) navigator.vibrate(10);
        
        // 🚨 핵심: 스톱워치에서 잰 '초'를 '분'으로 반올림해서 입력칸에 꽂아줍니다!
        input.value = Math.round(window.breastSeconds / 60);
        
        // 스톱워치 숨기고 입력칸 다시 보여주기
        display.style.display = 'none';
        input.style.display = 'inline-block';
        if(unit) unit.style.display = 'inline-block';

    } else {
        // ▶ 시작 (스톱워치 모드로 변신)
        window.breastIsRunning = true;
        btn.innerHTML = '타이머 정지';   // ⚠️ 예전엔 ⏸ (시작은 ▶ 세모 글자라 그대로)
        
        // 🚨 버튼 색상도 빨간색 대신 차분하고 세련된 다크톤으로 변경!
        btn.style.background = '#F6F2EC';
        btn.style.color = '#4A413C';
        if (navigator.vibrate) navigator.vibrate([10, 30, 10]);
        
        window.breastSeconds = (parseInt(input.value) || 0) * 60;
        
        // 입력칸 숨기고 스톱워치 보여주기
        input.style.display = 'none';
        if(unit) unit.style.display = 'none';
        display.style.display = 'inline-block';

        const updateDisplay = () => {
            const m = Math.floor(window.breastSeconds / 60);
            const s = window.breastSeconds % 60;
            display.innerText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        };
        
        updateDisplay();
        
        window.breastTimerInterval = setInterval(() => {
            window.breastSeconds++;
            updateDisplay();
            
            // 유저가 일시정지를 안 누르고 실수로 바로 '저장하기'를 누를 때를 대비
            input.value = Math.round(window.breastSeconds / 60);
        }, 1000);
    }
};

// 🚨 모달창 닫을 때 스톱워치 완벽 초기화 (킬스위치)
const originalCloseTrackerSheet = window.closeTrackerSheet;
window.closeTrackerSheet = function() {
    if(window.breastTimerInterval) clearInterval(window.breastTimerInterval);
    window.breastIsRunning = false;
    
    // UI 원상복구
    const btn = document.getElementById('btn-breast-timer');
    const input = document.getElementById('v-breast-amount');
    const unit = document.getElementById('v-breast-unit');
    const display = document.getElementById('v-breast-display');
    
    if (btn) {
        btn.innerHTML = '▶ 타이머 시작';
        btn.style.background = '#F2F0FC';
        btn.style.color = '#7F77DD';
    }
    if (input) input.style.display = 'inline-block';
    if (unit) unit.style.display = 'inline-block';
    if (display) display.style.display = 'none';
    
    // 기존에 있던 닫기 로직 마저 실행
    const overlay = document.getElementById('tracker-sheet-overlay');
    const content = document.getElementById('tracker-sheet-content');
    if (!overlay || !content) return;
    content.style.transform = 'translateY(100%)';
    setTimeout(() => { overlay.style.display = 'none'; }, 300);
    if(window.sleepInterval) clearInterval(window.sleepInterval);
};

// ==========================================
// 🤱 모유수유 수면 방식 엔진 (시작 시간만 로컬에 저장)
// ==========================================
/* 왼쪽 · 오른쪽 따로 재기 (빌드 235)
   tosil_breast_log = [[쪽, 그쪽을 먹이기 시작한 시각], …]   쪽: 'L' 왼쪽 · 'R' 오른쪽 · 'B' 아직 모름 ('양쪽 다' 로 시작)
   tosil_breast_start · tosil_breast_dir 는 예전 그대로 둔다 (다른 파일들이 '수유 중' 을 이걸로 본다) */
window.breastLog = function () {
    const start = parseInt(localStorage.getItem('tosil_breast_start'));
    if (!start) return [];
    let log = null;
    try { log = JSON.parse(localStorage.getItem('tosil_breast_log')); } catch (e) {}
    if (!Array.isArray(log) || !log.length || !Array.isArray(log[0])) {
        const dir = localStorage.getItem('tosil_breast_dir') || '양쪽';      // 업데이트 전에 시작한 타이머
        log = [[dir === '왼쪽' ? 'L' : dir === '오른쪽' ? 'R' : 'B', start]];
    }
    return log;
};
window.breastMs = function (log, end) {
    const ms = { L: 0, R: 0, B: 0 };
    log.forEach((p, i) => {
        const to = i + 1 < log.length ? log[i + 1][1] : end;
        if (p[0] in ms) ms[p[0]] += Math.max(0, to - p[1]);
    });
    return ms;
};
/* 끝낼 때 몇 분씩 — 합계는 예전과 같은 셈 (내림, 적어도 1분).
   쪽마다 내림한 뒤 남는 1분은 끝자리가 큰 쪽에 준다 → 왼 + 오 = 합계 */
window.breastSplit = function (end) {
    const log = window.breastLog();
    if (!log.length) return null;
    const total = Math.max(1, Math.floor((end - log[0][1]) / 60000));
    const ms = window.breastMs(log, end);
    if (log.some(p => p[0] === 'B') || (!ms.L && !ms.R)) return { total: total, status: localStorage.getItem('tosil_breast_dir') || '양쪽', split: false };
    let l = Math.floor(ms.L / 60000), r = Math.floor(ms.R / 60000);
    const rest = total - l - r;
    if (rest > 0) { if (ms.L / 60000 - l >= ms.R / 60000 - r) l += rest; else r += rest; }
    else if (rest < 0) { if (l >= r) l = Math.max(0, l + rest); else r = Math.max(0, r + rest); }
    return { total: total, left: l, right: r, status: l && r ? '양쪽' : l ? '왼쪽' : '오른쪽', split: true };
};
window.breastSwitch = function (side) {
    if (!localStorage.getItem('tosil_breast_start') || (side !== 'L' && side !== 'R')) return;
    const log = window.breastLog();
    const cur = log[log.length - 1][0];
    if (cur === side) return;
    if (cur === 'B') log[log.length - 1][0] = side;     // '양쪽 다' 로 시작 — 처음 누른 쪽을 처음부터 먹이던 쪽으로
    else log.push([side, Date.now()]);
    localStorage.setItem('tosil_breast_log', JSON.stringify(log));
    if (navigator.vibrate) navigator.vibrate(15);
    window.breastPaint();
    if (typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();   // 홈 '수유 중 · 오른쪽'
};
window.breastPaint = function () {
    clearInterval(window.__breastTick);
    const clock = (ms) => {
        const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = String(s % 60).padStart(2, '0');
        return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
    };
    const tick = () => {
        const tot = document.getElementById('nt-total');
        if (!tot || !localStorage.getItem('tosil_breast_start')) { clearInterval(window.__breastTick); return; }
        const now = Date.now(), log = window.breastLog(), ms = window.breastMs(log, now);
        const cur = log[log.length - 1][0];
        tot.textContent = clock(now - log[0][1]);
        ['L', 'R'].forEach(s => {
            const v = document.getElementById('nt-' + s), b = document.getElementById('nt-side-' + s);
            if (v) v.textContent = clock(ms[s]);
            const on = cur === s;
            if (b && b.getAttribute('aria-pressed') !== String(on)) {
                b.setAttribute('aria-pressed', String(on));
                b.style.borderColor = on ? '#7F77DD' : 'var(--border)';
                b.style.background = on ? '#F0EEFB' : 'var(--bg-sub)';
                const w = b.querySelector('.nt-word');
                if (w) w.style.color = on ? '#6A61CE' : 'var(--text-s)';
            }
        });
        const hint = document.getElementById('nt-hint');
        const say = cur === 'L' ? '왼쪽 시간을 재고 있어요 · 바꿀 때 오른쪽을 눌러 주세요'
                  : cur === 'R' ? '오른쪽 시간을 재고 있어요 · 바꿀 때 왼쪽을 눌러 주세요'
                  : '먹이는 쪽을 누르면 왼쪽 · 오른쪽을 따로 재요';
        if (hint && hint.textContent !== say) hint.textContent = say;
    };
    tick();
    window.__breastTick = setInterval(tick, 1000);
};

window.startBreastTimer = function() {
    if (!window.trackerState.status) return window.showToast('왼쪽 · 오른쪽 · 양쪽 중 먼저 골라 주세요');
    
    // 파이어베이스 통신 없이 기기 메모장에 시간만 쾅 찍습니다. (용량 소모 0)
    const startAt = new Date().getTime();
    const dir0 = window.trackerState.status;
    localStorage.setItem('tosil_breast_start', startAt.toString());
    localStorage.setItem('tosil_breast_dir', dir0);
    localStorage.setItem('tosil_breast_log', JSON.stringify([[dir0 === '왼쪽' ? 'L' : dir0 === '오른쪽' ? 'R' : 'B', startAt]]));
    /* ⚠️ 예전엔 시작하면 창을 닫았다. 시계가 도는지, 어느 쪽을 재는지는 맘마를 다시 눌러야 보였다.
          이제 창이 그대로 '먹이는 중' 화면으로 바뀐다 (쪽을 바로 바꿀 수 있게) */
    window.updateTrackerDashboard();
    window.openTrackerSheet('feed');
    window.showToast("수유 시작을 남겼어요<br>창을 닫아도 시간은 계속 재요");
};

window.stopBreastTimer = function() {
    const start = localStorage.getItem('tosil_breast_start');
    if(!start) return;
    
    // 종료 버튼을 누른 지금 시간 - 시작 시간 = 섭취 시간 자동 계산 (왼쪽 · 오른쪽을 따로 쟀으면 breastSplit 이 나눈다 · 빌드 235)
    const now = new Date();
    const sp = window.breastSplit(now.getTime()) ||
        { total: Math.max(1, Math.floor((now.getTime() - parseInt(start)) / 60000)), status: localStorage.getItem('tosil_breast_dir') || '양쪽', split: false };
    const durationMins = sp.total;
    const dir = sp.status;
    
    const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    let record = { id: 'trk_'+now.getTime(), time: timeStr, timestamp: now.getTime(), type: 'feed', subType: '모유', amount: durationMins, status: dir };
    if (sp.split) { record.left = sp.left; record.right = sp.right; }
    
    let records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    records.unshift(record);
    records.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));   // ⚠️ 지난 시각으로 남긴 기록이 맨 앞에 오면 '마지막 수유' 가 틀렸다
    if(records.length > 1500) records.pop();   // 100개면 닷새치였다 (주간 통계 · 육퇴 시계 · 편지가 모자랐다)
    
    if (typeof window.saveTrackerToFirebase === 'function') {
        window.saveTrackerToFirebase(records);
    } else {
        localStorage.setItem('tosil_tracker_records', JSON.stringify(records));
        if(typeof window.updateTrackerDashboard === 'function') window.updateTrackerDashboard();
    }
    
    localStorage.removeItem('tosil_breast_start');
    localStorage.removeItem('tosil_breast_dir'); 
    localStorage.removeItem('tosil_breast_log');
    clearInterval(window.__breastTick);
    window.closeTrackerSheet();
    window.showToast(sp.split && sp.left && sp.right ? `모유 수유 왼쪽 ${sp.left}분 · 오른쪽 ${sp.right}분 남겼어요` : `모유 수유 ${dir} ${durationMins}분 남겼어요`);
};

window.cancelBreastTimer = function() {
    localStorage.removeItem('tosil_breast_start');
    localStorage.removeItem('tosil_breast_dir');
    localStorage.removeItem('tosil_breast_log');
    clearInterval(window.__breastTick);
    window.closeTrackerSheet();
    window.updateTrackerDashboard();
    window.showToast("수유 기록을 취소했어요");
};

// ==========================================
// 👑 [배냇함 PLUS] 프리미엄 판독 및 동기화 엔진
// ==========================================

// 1. 로그인/동기화 시 families 문서에서 plan(요금제) 읽어와서 캐시 저장
window.syncPremiumStatus = async function() {
    const code = localStorage.getItem("family_sync_code");
    if (!code || typeof window.db === 'undefined' || typeof window.getDoc === 'undefined') return;
    try {
        const snap = await window.getDoc(window.doc(window.db, "families", code));
        const data = snap.exists() ? snap.data() : {};
const until = data.planUntil;
const valid = !until || new Date(until) >= new Date();
localStorage.setItem('tosil_plan_cache', valid ? (data.plan || 'free') : 'free');
if (until) localStorage.setItem('tosil_plan_until', until);
    } catch(e) { 
        console.warn("프리미엄 상태 서버 동기화 실패 (오프라인일 수 있음)"); 
    }
};

// 2. PLUS 인지 확인 (요금제 캐시 · 얼리버드 · 관리자)
window.isPremiumUser = function() {
    // 로컬스토리지 임의 조작 방지: firebase_uid가 없으면 무조건 컷
    const myUid = localStorage.getItem('firebase_uid');
    if (!myUid) return false;
    
    // 이 뒤의 진짜 방어는 Firestore Rules(서버)가 담당합니다.
    const isFounder = localStorage.getItem('tosil_is_founder') === 'true';
    const isPremium = localStorage.getItem('tosil_plan_cache') === 'premium';
    const isMaster = localStorage.getItem('tosil_is_master') === 'true';
    
    return isFounder || isPremium || isMaster;
};

// 3. 앱이 켜질 때 백그라운드에서 프리미엄 상태를 서버와 조용히 동기화
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        if(typeof window.syncPremiumStatus === 'function') window.syncPremiumStatus();
    }, 2000);
});

// ==========================================
// PLUS 안내 — 창은 하나 (premium.js 의 openUpsell)
// ==========================================
/* ⚠️ 여기에 PLUS 결제 화면(어두운 창)이 따로 있었다. 안내 시트(premium.js)와 목록이 달랐다.
      시트에 있는 '하루 사진 무제한 · 봉인 편지 · 가족 5명 · 소리 모아듣기' 가 여기엔 없었고,
      여기엔 '큐레이터 다섯 곳 전부 보기'(고르는 건 무료다) · '그날의 목소리 녹음'(10개까지 무료다) ·
      '소아과에 보여 줄 A4 리포트'(플레이 앱에서는 숨긴 기능이다)가 있었다.
      시트에서 '플러스 보러가기' 를 누르면 같은 PLUS 를 다른 말로 한 번 더 들었다.
      이제 premium.js 의 표 하나로 한 창에서 말한다. 예정 가격과 알림 신청도 그 창 아래에 있다. */
window.showPaywall = function() {
    if (typeof window.openUpsell === 'function') return window.openUpsell();
    if (typeof window.showToast === 'function') window.showToast('잠시 뒤 다시 눌러 주세요');
};

// 💡 3단 요금제 클릭 시 토글되는 애니메이션 엔진
/* ⚠️ 요금제 카드를 걷어내서 이제 부르는 곳이 없다.
      지우지 않고 남겨둔다 — 결제를 붙일 때 이 자리를 다시 쓴다.
      다만 카드가 없을 때 불리면 null 을 만져 터지므로 먼저 막는다. */
window.selectPlan = function(planId) {
    var target = document.getElementById('plan-' + planId);
    if (!target) return;
    if (navigator.vibrate) navigator.vibrate(10);
    
    // 1. 모든 카드 초기화
    document.querySelectorAll('.plan-card').forEach(c => {
        c.style.borderColor = 'rgba(255,255,255,0.1)';
        c.style.background = 'rgba(255,255,255,0.04)';
        c.style.borderWidth = '1px';
        const circle = c.querySelector('.check-circle');
        circle.innerHTML = '';
        circle.style.background = 'transparent';
        circle.style.borderColor = '#64748B';
    });
    
    // 2. 선택된 카드에 파란색 형광펜 칠하기
    target.style.borderColor = '#7F77DD';
    target.style.background = 'rgba(56,189,248,0.1)';
    target.style.borderWidth = '2px';
    const circle = target.querySelector('.check-circle');
    circle.innerHTML = '✓';
    circle.style.background = '#7F77DD';
    circle.style.borderColor = '#7F77DD';
};

// 5. PLUS 알림 신청 — 결제가 열리는 날, 신청한 분께 먼저 알린다
/* ⚠️ '이미 얼리버드 탑승을 완료하셨어요 🤍' · '탑승 처리 중... ⏳' 처럼 이 앱과 안 맞는 말이 섞여 있었다.
      부르는 곳은 PLUS 안내(premium.js openUpsell)의 아래 단추다. 끝나면 그 창을 닫는다. */
window.applyPremiumWaitlist = function(btn) {
    if(localStorage.getItem('tosil_premium_applied')) {
        return window.showToast('이미 신청하셨어요. 여는 날 먼저 알려 드릴게요');
    }
    const closePlus = () => { if (typeof window.closeUpsell === 'function') window.closeUpsell(); };

   // 저장 경로가 곧 권한이다. 캐시된 값이 아니라 '지금 로그인된' UID 를 쓴다.
    // 규칙이 request.auth.uid 와 문서 ID 를 대조하기 때문에,
    // 로컬 캐시가 한 세대라도 어긋나면 permission-denied 가 난다.
    const liveUid = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid : null;
   const myUid = liveUid;   // 캐시로는 시도하지 않는다. 어차피 규칙이 거부한다.
    if (liveUid) localStorage.setItem('firebase_uid', liveUid);
    const myNickname = localStorage.getItem('community_nickname') || localStorage.getItem('kakao_nickname') || '익명엄빠';

    if(!myUid) {
        // 로그인 창이 PLUS 안내 뒤로 숨지 않게 안내를 먼저 닫는다
        closePlus();
        return window.showConfirm("알림을 받으려면 먼저 로그인해 주세요", function() {
            if(typeof window.switchTab === 'function') window.switchTab('settings');
        }, "", "로그인하러 가기", "#7F77DD");
    }

    // 서버에 신청 기록 남기기 (문서 ID = 내 UID — Firestore 규칙과 같게)
    if (typeof db !== 'undefined' && typeof setDoc === 'function' && typeof doc === 'function') {
        if (btn) { btn.innerText = "신청하는 중…"; btn.disabled = true; }

        setDoc(doc(db, "waitlist_premium", String(myUid)), {
            uid: myUid,
            nickname: myNickname,
            appliedAt: new Date().toISOString()
        }, {merge: true}).then(() => {
            localStorage.setItem('tosil_premium_applied', 'true');
            if (btn) {
                btn.innerText = "신청했어요";
                btn.style.background = "var(--bg-sub)";
                btn.style.color = "var(--text-m)";
            }
            if (navigator.vibrate) navigator.vibrate([30, 50, 30]);
            /* ⚠️ 30일 무료를 약속하지 않는다. 결제가 아직 없어서 31일째에 못 받는다.
                  그러면 '무료 30일' 이 아니라 '무기한 무료' 가 된다. */
            window.showToast('신청했어요. 여는 날 먼저 알려 드릴게요');
            setTimeout(closePlus, 1200);
        }).catch((e) => {
            console.error("PLUS 알림 신청 실패:", e);
            if (btn) { btn.innerText = "열리면 제일 먼저 알려 주세요"; btn.disabled = false; }
            window.showToast(
                (e && e.code === 'permission-denied')
                    ? "신청이 안 됐어요. 다시 로그인한 뒤 눌러 주세요"
                    : "연결이 느려서 신청이 안 됐어요. 잠시 뒤 다시 눌러 주세요"
            );
        });
    } else {
        window.showToast("인터넷이 끊겨 있어요. 연결되면 다시 해 주세요.");
    }
};

// ==========================================
// PLUS 자리 — 아기 추가 (premium.js 가 한 겹 더 감싼다)
// ==========================================

// 1. 아기 추가
window.addNewBabyProfile = function() {
    const profiles = window.getBabyProfiles();
    
    // 무료 유저는 1명(배열길이 1) 이상 추가 불가능!
    if (profiles.length >= 1 && !window.isPremiumUser()) {
        if(navigator.vibrate) navigator.vibrate([20, 50, 20]);
        return window.openPlus('baby');
    }
    
    // VIP라도 최대 3명까지만
    if (profiles.length >= 3) return alert("아기는 3명까지 담을 수 있어요");
    
    /* ⚠️ 이름을 브라우저 기본 입력창(prompt)으로 받았다. 아이폰은 창 위에 사이트 주소가 찍혔다.
          앱 안의 입력창(askText)으로 받는다. */
    window.askText({ title: '새 아기 이름', sub: '아기마다 기록이 따로 쌓여요', placeholder: '이름 또는 태명', yes: '추가하기', max: 12 })
        .then(function (newName) { if (newName) addBabyNamed(profiles, newName); });
};

function addBabyNamed(profiles, newName) {
    const cleanName = String(newName).trim();
    if (!cleanName) return;
    const newId = '_' + (new Date().getTime()); // 고유 ID 생성
    
    profiles.push({ id: newId, name: cleanName });
    
    // 🚨 프록시 무시하고 원본 로컬스토리지에 저장하는 안전한 방법
    Storage.prototype.setItem.call(localStorage, 'tosil_baby_profiles', JSON.stringify(profiles));
    Storage.prototype.setItem.call(localStorage, 'tosil_babyName' + newId, cleanName);
    
       // 현재 보고 있는 아기를 방금 만든 아기로 세팅!
    // 🚨 프록시를 타면 저장 위치가 어긋날 수 있으니 원본으로 직접 쓴다.
    Storage.prototype.setItem.call(localStorage, 'tosil_active_baby_suffix', newId);

    // 새로고침 전에 미리 갈아끼워 둔다.
    window.currentBabySuffix = newId;

    // 🚨 화면 새로고침! (그러면 위의 온보딩 엔진이 작동해서 로그인 창 안 띄우고 바로 '생일 입력' 창으로 날아갑니다!)
    location.reload();
};

// ==========================================
// 마이페이지 설정 — 얼리버드 배지 (관리자에게는 숨긴다)
// ==========================================
const originalRenderSettingsTab = window.renderSettingsTab;
window.renderSettingsTab = function() {
    originalRenderSettingsTab(); // 원래 화면 먼저 그리고
    
    // 관리자에게는 배지와 VIP 배너를 숨긴다
    const isMaster = localStorage.getItem('tosil_is_master') === 'true';
    const isSubAdmin = localStorage.getItem('tosil_is_subadmin') === 'true';

    if (isMaster || isSubAdmin) {
        // 혹시 생성되어 있을 수 있는 얼리버드 배지 제거
        const existingRibbon = document.getElementById('vip-badge-ribbon');
        if (existingRibbon) existingRibbon.remove();

        // 설정 탭 안의 '배냇함 VIP' 배너도 숨긴다
        const container = document.getElementById('tab-settings');
        if (container) {
            const vipBanner = container.querySelector('div[style*="linear-gradient(135deg, #4A403A"]');
            if (vipBanner) vipBanner.style.display = 'none';
        }
        return;
    }
    
    /* ⚠️ 무료 개방 중엔 isPremiumUser() 가 모두에게 true 다(plusfree.js).
          그래서 얼리버드가 아닌 사람까지 날짜 빈 'FOUNDER MEMBER · 얼리버드 패스 · 까지' 를 달고 있었다.
          진짜 얼리버드이고 날짜가 있을 때만 단다. 무료 개방 중엔 PLUS 칸이 '무료 개방 중' 을 이미 말하므로 달지 않는다. */
    const freeNow = typeof window.isFreeOpen === 'function' && window.isFreeOpen();
    const fUntil = String(localStorage.getItem('tosil_founder_until') || '');
    const fParts = fUntil.split('-');
    if (!freeNow && localStorage.getItem('tosil_is_founder') === 'true' && fParts.length === 3) {
        const container = document.getElementById('tab-settings');
        const profileBox = container ? container.querySelector('div[style*="padding: 24px 20px 40px"]') : null;

        if (profileBox && !document.getElementById('vip-badge-ribbon')) {
            const badgeHtml = `
                <div id="vip-badge-ribbon" style="background: linear-gradient(135deg, #4A413C 0%, #5A4D44 100%); border-radius: 16px; padding: 16px 20px; margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 8px 24px rgba(0,0,0,0.15);">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="font-size: 28px;">💎</div>
                        <div>
                            <div style="font-size: 11.5px; font-weight: 800; color: #D2A340; margin-bottom: 2px;">얼리버드</div>
                            <div style="font-size: 14.5px; font-weight: 900; color: #FFF; letter-spacing: -0.5px;">PLUS 무료 · ${Number(fParts[1])}월 ${Number(fParts[2])}일까지</div>
                        </div>
                    </div>
                </div>
            `;
            const titleEl = profileBox.querySelector('div[style*="font-size: 24px"]');
            if (titleEl) titleEl.insertAdjacentHTML('afterend', badgeHtml);
        }
    }
};

// ==========================================
// 🛡️ [프리미엄] 돌봄 도우미 사생활 차단 보안 엔진
// ==========================================
window.applyCaregiverRestrictions = function() {
    const role = localStorage.getItem('user_role');
    
    // 차단할 프라이빗 요소들
    const navComm = document.getElementById('nav-community'); // 하단 맘수다 탭
    const diaryCard = document.getElementById('home-diary-card'); // 홈 화면 부부문답 카드
    const ledgerTool = document.getElementById('btn-tool-ledger'); // 툴박스 가계부 칩
    const ledgerPanel = document.getElementById('panel-ledger'); // 가계부 패널 본체

    if (role === 'senior') {
        // 도우미 모드: 프라이빗 영역 완벽 증발
        if(navComm) navComm.style.display = 'none';
        if(diaryCard) diaryCard.style.display = 'none';
        if(ledgerTool) ledgerTool.style.display = 'none';
        if(ledgerPanel) ledgerPanel.style.display = 'none';
    } else {
        // 부모 모드: 모든 기능 정상 오픈
        if(navComm) navComm.style.display = 'flex';
        if(diaryCard) diaryCard.style.display = 'flex';
        if(ledgerTool) ledgerTool.style.display = 'flex';
    }
};

// 앱 켜질 때 & 역할 바꿀 때 무조건 보안 검사 실행!
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(window.applyCaregiverRestrictions, 300);
});

/* ⚠️ 여기에 changeUserRole 이 한 번 더 있었다. 뒤에 있는 게 앞의 것을 덮어써서,
      앞의 것에 있던 '서버가 정한 돌봄 도우미는 역할을 못 바꾼다' 검사가 통째로 사라졌다.
      그래서 시터가 설정에서 '엄마' 를 누르면 넘어갔다. 하나(위쪽)만 남긴다. */

// ==========================================
// 소아과 제출용 A4 종합 리포트 — 부르는 곳이 없다 (지금은 아래 downloadPediatricianPDF 를 쓴다)
// ==========================================
window.downloadPediatricianReport = function() {
    if (!window.isPremiumUser()) {
        if(navigator.vibrate) navigator.vibrate([20, 50, 20]);
        return window.showPaywall();
    }

    let feverRecords = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    let trackerRecords = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    
    // 🚨 팝업창에서 막 입력한 키/몸무게 데이터를 실시간으로 가져옴!
    const wInput = document.getElementById('report-weight-input');
    const hInput = document.getElementById('report-height-input');
    let weight = wInput && wInput.value ? wInput.value : (localStorage.getItem('tosil_latest_weight') || '미입력');
    let height = hInput && hInput.value ? hInput.value : (localStorage.getItem('tosil_latest_height') || '미입력');
    
    // 입력값을 앱 전체에 즉시 동기화 (성장차트 등에서도 바로 반영됨)
    if(wInput && wInput.value) localStorage.setItem('tosil_latest_weight', wInput.value);
    if(hInput && hInput.value) localStorage.setItem('tosil_latest_height', hInput.value);
    
    window.showToast("📄 의료진 제출용 종합 활력 징후 리포트를 생성 중입니다...");

    const reportDiv = document.createElement('div');
    reportDiv.style.cssText = 'position:fixed; top:-9999px; left:-9999px; width:800px; min-height:1131px; background:#FFFFFF; padding:50px; box-sizing:border-box; color:#4A413C; font-family:"Pretendard", sans-serif; z-index:-1;';

    const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
    const today = new Date();
    const dateStr = `${today.getFullYear()}년 ${today.getMonth()+1}월 ${today.getDate()}일`;

    const savedDate = localStorage.getItem('tosil_startDate');
    let ageText = '생년월일 미입력';
    if(savedDate) {
        const diffDays = Math.floor((today - window.parseLocalDate(savedDate)) / (1000 * 60 * 60 * 24));
        const months = Math.floor(diffDays / 30);
        ageText = `생후 ${diffDays}일 (${months}개월)`;
        if (window.BabyAge && window.BabyAge.on()) { const g = window.BabyAge.ga(); ageText += ` · ${window.BabyAge.label()} (${g.w}주${g.d ? ' ' + g.d + '일' : ''}에 태어남)`; }
    }

    // 최근 24시간 Vital Signs 크롤링
    const oneDayAgo = today.getTime() - (24 * 60 * 60 * 1000);
    let totalFeed = 0, pee = 0, poop = 0, sleepMins = 0;
    
    trackerRecords.forEach(r => {
        if(r.timestamp >= oneDayAgo) {
            if(r.type === 'feed' && r.subType !== '모유' && r.subType !== '이유식') totalFeed += (parseInt(r.amount)||0);
            if(r.type === 'sleep') sleepMins += (parseInt(r.amount)||0);
            if(r.type === 'diaper') {
                if(r.subType === '소변') pee++;
                else if(r.subType === '대변') poop++;
                else { pee++; poop++; }
            }
        }
    });
    const sleepHours = Math.floor(sleepMins/60);
    const sleepM = sleepMins%60;

    // 🚨 열 기록이 없을 때 '영유아 검진 모드'로 디자인 자동 변신!
    let timelineHtml = '';
    if (feverRecords.length === 0) {
        timelineHtml = `
            <div style="background: #F0FDF4; border: 2px dashed #6EE7B7; border-radius: 16px; padding: 40px 30px; text-align: center; margin-top: 20px;">
                <div style="font-size: 36px; margin-bottom: 16px;">🌿</div>
                <div style="font-size: 22px; font-weight: 900; color: #A07722; margin-bottom: 10px;">현재 건강한 상태입니다. (최근 발열 없음)</div>
                <div style="font-size: 16px; font-weight: 700; color: #047857;">오늘 예방접종 및 영유아 검진을 진행하기 좋은 컨디션입니다.</div>
            </div>
        `;
    } else {
        feverRecords.slice(0, 15).forEach(r => {
            const isFever = r.temp >= 38.0;
            const tempColor = isFever ? '#E32636' : '#4A413C';
            
            let pillTag = '';
            if (r.type === 'red') pillTag = '<span style="background:#FFF0F1; color:#D32F2F; padding:6px 10px; border-radius:6px; font-size:13px; font-weight:800; margin-left:12px;"><span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#E0524F; margin-right:6px; vertical-align:1px;"></span>아세트아미노펜</span>';
            if (r.type === 'blue') pillTag = '<span style="background:#F2F0FC; color:#7F77DD; padding:6px 10px; border-radius:6px; font-size:13px; font-weight:800; margin-left:12px;"><span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#4E7BD9; margin-right:6px; vertical-align:1px;"></span>이부/덱시부프로펜</span>';
            
            const sympTag = r.symptoms && r.symptoms.length > 0 ? `<div style="color:#6B7684; font-size:14px; font-weight:700; margin-top:8px; background:#F6F2EC; display:inline-block; padding:4px 10px; border-radius:8px;">증상: ${window.feverSym(r.symptoms)}</div>` : '';

            timelineHtml += `
                <div style="border-left:4px solid #EDE6DE; padding:0 0 30px 24px; position:relative;">
                    <div style="position:absolute; left:-10px; top:0; width:16px; height:16px; border-radius:50%; background:${isFever ? '#E32636' : '#7F77DD'}; box-shadow:0 0 0 4px #FFF;"></div>
                    <div style="display:flex; align-items:center; margin-bottom:6px;">
                        <span style="font-size:16px; font-weight:800; color:#A3958A; width:90px;">${r.time}</span>
                        <span style="font-size:22px; font-weight:900; color:${tempColor};">${r.temp}℃</span>
                        ${pillTag}
                    </div>
                    ${sympTag}
                </div>
            `;
        });
    }

    // 🚨 A4 폼 조립 (키/몸무게 모두 표시)
    reportDiv.innerHTML = `
        <div style="border-bottom: 4px solid #4A413C; padding-bottom: 24px; margin-bottom: 40px; display:flex; justify-content:space-between; align-items:flex-end;">
            <div>
                <div style="font-size:36px; font-weight:900; letter-spacing:-1.5px; color:#4A413C;">소아과 진료 브리핑 차트</div>
                <div style="font-size:16px; font-weight:700; color:#A3958A; margin-top:8px;">배냇함 기록으로 만든 진료 참고용 요약</div>
            </div>
            <div style="text-align:right;">
                <div style="font-size:14px; font-weight:800; color:#7A6F68; margin-bottom:4px;">발급일자</div>
                <div style="font-size:18px; font-weight:900; color:#4A413C;">${dateStr}</div>
            </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:20px; margin-bottom:40px;">
            <div style="background:#FAF7F2; border:2px solid #EDE6DE; padding:24px; border-radius:20px;">
                <div style="font-size:14px; color:#A3958A; font-weight:800; margin-bottom:6px;">환아 정보</div>
                <div style="font-size:24px; font-weight:900; color:#5A4D44; margin-bottom:16px;">${babyName} <span style="font-size:15px; color:#7F77DD; margin-left:8px;">${ageText}</span></div>
                
                <div style="display:flex; gap: 24px;">
                    <div>
                        <div style="font-size:14px; color:#A3958A; font-weight:800; margin-bottom:6px;">오늘 체중</div>
                        <div style="font-size:24px; font-weight:900; color:#5A4D44;">${weight} <span style="font-size:16px; font-weight:700;">kg</span></div>
                    </div>
                    <div style="width: 1px; background: #EDE6DE;"></div>
                    <div>
                        <div style="font-size:14px; color:#A3958A; font-weight:800; margin-bottom:6px;">오늘 키(신장)</div>
                        <div style="font-size:24px; font-weight:900; color:#5A4D44;">${height} <span style="font-size:16px; font-weight:700;">cm</span></div>
                    </div>
                </div>
            </div>

            <div style="background:#F2F0FC; border:2px solid #D5D1F4; padding:24px; border-radius:20px;">
                <div style="font-size:14px; color:#7F77DD; font-weight:900; margin-bottom:16px;">🩺 최근 24시간 생활 징후 (Vital Signs)</div>
                <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:16px; font-weight:800; color:#4A413C;">
                    <span>🍼 총 수유량 (분유/유축)</span>
                    <span>${totalFeed} ml</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:16px; font-weight:800; color:#4A413C;">
                    <span>💩 대소변 횟수</span>
                    <span>총 ${pee+poop}회 (소${pee}/대${poop})</span>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:16px; font-weight:800; color:#4A413C;">
                    <span>💤 총 수면시간</span>
                    <span>${sleepHours}시간 ${sleepM}분</span>
                </div>
            </div>
        </div>

        <div style="font-size:22px; font-weight:900; color:#4A413C; margin-bottom:30px;">🌡️ 타임라인 (최근 체온 및 투약 내역)</div>
        <div style="padding-left:10px;">
            ${timelineHtml}
        </div>
        
        <div style="margin-top:60px; text-align:center; color:#C4B5A9; font-size:14px; font-weight:700; border-top:1px solid #F6F2EC; padding-top:20px;">
            본 리포트는 보호자의 앱 기록을 바탕으로 자동 추출되었으며, 의료진의 빠르고 정확한 진료를 돕기 위한 참고 자료입니다.<br>
            Powered by 배냇함 PLUS
        </div>
    `;

    document.body.appendChild(reportDiv);

    setTimeout(() => {
        if(typeof html2canvas === 'undefined') {
            reportDiv.remove();
            return alert("그림 만들 준비가 아직 안 됐어요. 잠시 뒤 다시 해 주세요.");
        }
        
            html2canvas(reportDiv, { scale: 2, backgroundColor: '#FFFFFF', useCORS: true }).then(canvas => {
            const dataUrl = canvas.toDataURL("image/png");
            const link = document.createElement("a");
            link.download = `${babyName}_소아과_종합리포트.png`;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            reportDiv.remove();
            
            document.getElementById('premium-modal').style.display = 'none';
            window.showToast("✅ 종합 리포트를 앨범에 저장했어요");
        }).catch(e => {
            console.error(e);
            reportDiv.remove();
            window.showToast("리포트를 만들지 못했어요. 잠시 뒤 다시 해 주세요.");
        });
    }, 800);
};

// ==========================================
// 지난달 성장 카드 — 홈 배너 자리(monthly-card-banner)가 index.html 에 없어서 지금은 안 뜬다
// ==========================================
window.downloadMonthlyGrowthCard = function() {
    // 무료는 한 번
    const used = localStorage.getItem('tosil_trial_card') === 'used';
    if (!window.isPremiumUser() && used) {
        if(navigator.vibrate) navigator.vibrate([20, 50, 20]);
        return window.showPaywall();
    }
    // 한 번 썼다고 적어 둔다
    if (!window.isPremiumUser()) localStorage.setItem('tosil_trial_card', 'used');

    window.showToast("지난달 성장 카드를 만드는 중이에요");

    const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
    const trackers = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    const milestones = JSON.parse(localStorage.getItem('tosil_milestones')) || [];

    // 이번 달 데이터 크롤링
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const monthNames = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];

    let totalFeedM = 0, totalSleepMins = 0;
    trackers.forEach(r => {
        const d = new Date(r.timestamp);
        if(d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
            if(r.type === 'feed' && r.subType !== '모유' && r.subType !== '이유식') totalFeedM += (parseInt(r.amount)||0);
            if(r.type === 'sleep') totalSleepMins += (parseInt(r.amount)||0);
        }
    });

    const avgSleepHours = Math.round((totalSleepMins / 30) / 60);

    // 인스타 정사각형 (1080x1080) 가상 도화지 제작
    const cardDiv = document.createElement('div');
    cardDiv.style.cssText = 'position:fixed; top:-9999px; left:-9999px; width:1080px; height:1080px; background:linear-gradient(135deg, #FFF5F5 0%, #F2F0FC 100%); padding:80px; box-sizing:border-box; font-family:"Pretendard", sans-serif; display:flex; flex-direction:column; justify-content:space-between; z-index:-1;';

    cardDiv.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
                <div style="font-size:20px; font-weight:800; color:#7F77DD; letter-spacing:2px; margin-bottom:8px;">MONTHLY REPORT</div>
                <div style="font-size:48px; font-weight:900; color:#4A413C; letter-spacing:-1px;">우리 아기 ${monthNames[currentMonth]} 기록</div>
            </div>
            <div style="background:#FFF; padding:12px 24px; border-radius:20px; font-size:20px; font-weight:900; color:#4A413C; box-shadow:0 8px 20px rgba(0,0,0,0.05);">
                🧸 ${babyName}
            </div>
        </div>

        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:24px;">
            <div style="background:#FFF; padding:36px; border-radius:28px; box-shadow:0 10px 30px rgba(0,0,0,0.04);">
                <div style="font-size:16px; font-weight:800; color:#A3958A; margin-bottom:8px;">🍼 총 수유량</div>
                <div style="font-size:42px; font-weight:900; color:#7F77DD;">${totalFeedM.toLocaleString()} <span style="font-size:22px;">ml</span></div>
            </div>
            <div style="background:#FFF; padding:36px; border-radius:28px; box-shadow:0 10px 30px rgba(0,0,0,0.04);">
                <div style="font-size:16px; font-weight:800; color:#A3958A; margin-bottom:8px;">💤 일 평균 수면</div>
                <div style="font-size:42px; font-weight:900; color:#7F77DD;">약 ${avgSleepHours} <span style="font-size:22px;">시간</span></div>
            </div>
            <div style="background:#FFF; padding:36px; border-radius:28px; box-shadow:0 10px 30px rgba(0,0,0,0.04);">
                <div style="font-size:16px; font-weight:800; color:#A3958A; margin-bottom:8px;">🏅 마일스톤 달성</div>
                <div style="font-size:42px; font-weight:900; color:#B98A2E;">${milestones.length} <span style="font-size:22px;">개 돌파</span></div>
            </div>
            <div style="background:#FFF; padding:36px; border-radius:28px; box-shadow:0 10px 30px rgba(0,0,0,0.04); display:flex; flex-direction:column; justify-content:center;">
                <div style="font-size:16px; font-weight:800; color:#A3958A; margin-bottom:4px;">함께 만든 추억</div>
                <div style="font-size:24px; font-weight:900; color:#4A413C;">매일이 감동인 순간들 🤍</div>
            </div>
        </div>

       ${window.isPremiumUser() ? '' : `
        <div style="text-align:center; padding:14px; background:rgba(255,255,255,0.6); border:1px dashed #D5D1F4; border-radius:16px; margin-bottom:16px; font-size:13px; font-weight:800; color:#7F77DD;">
            🔒 체험판으로 생성된 카드입니다 · 배냇함 PLUS
        </div>`}

        <div style="display:flex; justify-content:space-between; align-items:center; border-top:2px solid rgba(0,0,0,0.05); padding-top:24px; margin-top:20px;">
            <div style="font-size:18px; font-weight:800; color:#A3958A;">우리 가족 프라이빗 육아 기록실</div>
            <div style="font-size:24px; font-weight:900; color:#4A413C;">배냇함 PLUS</div>
        </div>
    `;

    document.body.appendChild(cardDiv);

    setTimeout(() => {
        html2canvas(cardDiv, { scale: 3, backgroundColor: null, useCORS: true }).then(canvas => {
            const dataUrl = canvas.toDataURL("image/png");
            const link = document.createElement("a");
            link.download = `${babyName}_${monthNames[currentMonth]}_성장카드.png`;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            cardDiv.remove();
            window.showToast("이달의 성장 카드를 저장했어요");
        }).catch(e => {
            cardDiv.remove();
            window.showToast("카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요");
        });
    }, 800);
};

// ==========================================
// 소아과 제출용 A4 리포트 (PLUS · 무료는 한 번)
// ==========================================
window.downloadPediatricianPDF = function() {
    // 무료는 한 번 — 그 한 장에는 '체험판' 표시가 붙는다
    const used = localStorage.getItem('tosil_trial_report') === 'used';
    if (!window.isPremiumUser() && used) {
        if(navigator.vibrate) navigator.vibrate([20, 50, 20]);
        return window.openPlus('report');
    }
    // 한 번 썼다고 적어 둔다
    if (!window.isPremiumUser()) localStorage.setItem('tosil_trial_report', 'used');

    if (typeof html2canvas === 'undefined') return window.showToast("그림 만들 준비 중이에요. 잠시 뒤 다시 눌러 주세요");

    const babyName = localStorage.getItem('tosil_babyName') || '우리아기';
    const birth = localStorage.getItem('tosil_startDate');
    const wInput = document.getElementById('report-weight-input');
  const hInput = document.getElementById('report-height-input');
  if (wInput && wInput.value) localStorage.setItem('tosil_latest_weight', wInput.value);
  if (hInput && hInput.value) localStorage.setItem('tosil_latest_height', hInput.value);
  const weight = (wInput && wInput.value) || localStorage.getItem('tosil_latest_weight') || '-';
   const height = (hInput && hInput.value) || localStorage.getItem('tosil_latest_height') || '-';
    const fevers = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    const growths = JSON.parse(localStorage.getItem('tosil_growth_records')) || [];
    const trackers = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];

    let ageText = '-', ageSub = '';
    if (birth) {
        const d = Math.floor((Date.now() - new Date(birth)) / 86400000);
        ageText = `생후 ${Math.floor(d / 30.44)}개월 (${d}일)`;
        // 이른둥이 — 의사 선생님은 교정 나이와 태어난 주수를 같이 본다 (월령 칸 아래 작은 줄)
        if (window.BabyAge && window.BabyAge.on()) { const g = window.BabyAge.ga(); ageSub = `${window.BabyAge.label()} · ${g.w}주${g.d ? ' ' + g.d + '일' : ''} 출생`; }
    }

    /* 최근 7일 생활 패턴
       ⚠️ 이유식(g)이 수유량(ml)에 더해졌고, 기록한 날이 사흘뿐이어도 7로 나눴다. 의사 선생님이 보는 숫자가 틀렸다.
          오늘(아직 안 끝난 날)은 빼고 지난 7일만 본다. 분유 · 유축(ml) / 모유(번) / 이유식(g)을 따로 세고,
          종류마다 '적은 날' 수로 나눈다. */
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const toDay = day0.getTime(), fromDay = toDay - 7 * 86400000;
    const lifeSum = { milk: 0, breast: 0, food: 0, sleep: 0, diaper: 0 };
    const lifeDays = { milk: {}, breast: {}, food: {}, sleep: {}, diaper: {}, any: {} };
    trackers.forEach(r => {
        const ts = Number(r.timestamp);
        if (!ts || ts < fromDay || ts >= toDay) return;
        const dk = window.getSafeDateStr(ts);
        const amt = parseInt(r.amount) || 0;
        lifeDays.any[dk] = 1;
        if (r.type === 'feed') {
            const k = r.subType === '모유' ? 'breast' : (r.subType === '이유식' ? 'food' : 'milk');
            lifeSum[k] += (k === 'breast') ? 1 : amt;
            lifeDays[k][dk] = 1;
        } else if (r.type === 'sleep' && amt > 0) { lifeSum.sleep += amt; lifeDays.sleep[dk] = 1; }
        else if (r.type === 'diaper') { lifeSum.diaper++; lifeDays.diaper[dk] = 1; }
    });
    const nDays = k => Object.keys(lifeDays[k]).length;
    const perDay = k => nDays(k) ? lifeSum[k] / nDays(k) : 0;
    const loggedDays = nDays('any');
    const sleepAvg = Math.round(perDay('sleep'));
    const lifeBoxes = [];
    if (nDays('milk')) lifeBoxes.push(['하루 분유·유축', Math.round(perDay('milk')) + 'ml', '#7F77DD']);
    if (nDays('breast')) lifeBoxes.push(['하루 모유', perDay('breast').toFixed(1) + '번', '#7F77DD']);
    if (nDays('food')) lifeBoxes.push(['하루 이유식', Math.round(perDay('food')) + 'g', '#B45309']);
    lifeBoxes.push(['하루 수면', nDays('sleep') ? Math.floor(sleepAvg / 60) + '시간 ' + (sleepAvg % 60) + '분' : '-', '#7F77DD']);
    lifeBoxes.push(['하루 기저귀', nDays('diaper') ? perDay('diaper').toFixed(1) + '번' : '-', '#D32F2F']);

    // 발열 기록 행
    let feverRows = fevers.length === 0
        ? `<tr><td colspan="4" style="padding:14px;text-align:center;color:#A3958A;">최근 발열·투약 기록 없음</td></tr>`
        : fevers.slice(0, 12).map(r => {
            const d = new Date(r.timestamp);
            const pill = r.type === 'red' ? '아세트아미노펜' : (r.type === 'blue' ? '이부프로펜' : '-');
            const sym = (r.symptoms && r.symptoms.length) ? r.symptoms.join(', ').replace(/[^가-힣, ]/g, '') : '-';
            return `<tr>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;">${d.getMonth()+1}/${d.getDate()} ${r.time}</td>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;font-weight:800;${r.temp>=38?'color:#D32F2F;':''}">${r.temp}℃</td>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;">${pill}</td>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;color:#7A6F68;">${sym}</td>
            </tr>`;
        }).join('');

    // 성장 기록 행
    let growthRows = growths.length === 0
        ? `<tr><td colspan="4" style="padding:14px;text-align:center;color:#A3958A;">성장 기록 없음</td></tr>`
        : growths.slice(-6).reverse().map(g => `<tr>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;">${g.date}</td>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;">${g.month}개월</td>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;">${g.height || '-'}${g.height?'cm':''}</td>
                <td style="padding:9px 8px;border-bottom:1px solid #EDE6DE;">${g.weight || '-'}${g.weight?'kg':''}</td>
            </tr>`).join('');

    const box = document.createElement('div');
    box.style.cssText = `position:fixed;top:-9999px;left:-9999px;width:794px;background:#FFF;padding:48px 44px;box-sizing:border-box;font-family:'Pretendard',sans-serif;color:#4A413C;`;
    box.innerHTML = `
        <div style="border-bottom:3px solid #4A413C;padding-bottom:18px;margin-bottom:26px;display:flex;justify-content:space-between;align-items:flex-end;">
            <div>
                <div style="font-size:12px;font-weight:800;color:#A3958A;letter-spacing:3px;margin-bottom:8px;">MEDICAL BRIEFING</div>
                <div style="font-size:27px;font-weight:900;">소아과 진료 참고 자료</div>
            </div>
            <div style="text-align:right;font-size:11px;color:#A3958A;font-weight:700;line-height:1.7;">
                작성일 ${window.getSafeDateStr(Date.now())}<br>배냇함
            </div>
        </div>

        <div style="display:flex;gap:10px;margin-bottom:26px;">
            ${[['이름',babyName],['월령',ageText,ageSub],['체중',weight!=='-'?weight+'kg':'-'],['키',height!=='-'?height+'cm':'-']].map(([k,v,sub])=>`
                <div style="flex:1;background:#FBF8F3;border:1px solid #EDE6DE;border-radius:12px;padding:15px;">
                    <div style="font-size:11px;font-weight:800;color:#A3958A;margin-bottom:7px;">${k}</div>
                    <div style="font-size:16px;font-weight:900;">${v}</div>${sub ? `
                    <div style="font-size:11.5px;font-weight:800;color:#7F77DD;margin-top:5px;">${sub}</div>` : ''}
                </div>`).join('')}
        </div>

        <div style="font-size:15px;font-weight:900;margin-bottom:11px;">🌡️ 발열 및 투약 이력</div>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:26px;">
            <tr style="background:#F6F2EC;">
                ${['일시','체온','투약','동반 증상'].map(h=>`<th style="padding:10px 8px;text-align:left;font-weight:800;">${h}</th>`).join('')}
            </tr>
            ${feverRows}
        </table>

        <div style="font-size:15px;font-weight:900;margin-bottom:11px;">📏 성장 계측 기록</div>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:26px;">
            <tr style="background:#F6F2EC;">
                ${['측정일','월령','키','몸무게'].map(h=>`<th style="padding:10px 8px;text-align:left;font-weight:800;">${h}</th>`).join('')}
            </tr>
            ${growthRows}
        </table>

        <div style="font-size:15px;font-weight:900;margin-bottom:11px;">🍼 최근 7일 생활 패턴 <span style="font-size:11.5px;font-weight:700;color:#A3958A;">${loggedDays === 0 ? '(기록 없음)' : (loggedDays < 7 ? '(기록한 ' + loggedDays + '일 평균)' : '(하루 평균)')}</span></div>
        <div style="display:flex;gap:10px;margin-bottom:30px;">
            ${lifeBoxes.map(([k,v,c])=>`
                <div style="flex:1;min-width:0;background:#FBF8F3;border:1px solid #EDE6DE;border-radius:12px;padding:15px 8px;text-align:center;">
                    <div style="font-size:11px;font-weight:800;color:#A3958A;margin-bottom:7px;">${k}</div>
                    <div style="font-size:17px;font-weight:900;color:${c};">${v}</div>
                </div>`).join('')}
        </div>

       ${window.isPremiumUser() ? '' : `
        <div style="text-align:center; padding:14px; background:#FFF9E6; border:1px dashed #B98A2E; border-radius:12px; margin-bottom:16px; font-size:12px; font-weight:800; color:#B45309;">
            🔒 체험판으로 생성된 리포트입니다 · 배냇함 PLUS
        </div>`}

        <div style="border-top:1px solid #EDE6DE;padding-top:16px;font-size:10.5px;color:#A3958A;line-height:1.6;">
            본 자료는 보호자가 배냇함 앱에 직접 기록한 내용을 정리한 참고용 문서이며, 의학적 진단을 대신하지 않습니다.
            실제 진단과 처방은 반드시 전문의의 판단에 따라주시기 바랍니다.
        </div>`;

    document.body.appendChild(box);
    window.showToast("리포트를 만드는 중이에요");

    setTimeout(() => {
        html2canvas(box, { scale: 2, backgroundColor: '#FFFFFF', useCORS: true }).then(canvas => {
            canvas.toBlob(blob => {
    const fileName = `${babyName}_소아과리포트.png`;
    const dataUrl = canvas.toDataURL('image/png');

    // 1. 먼저 다운로드 (안드로이드 갤러리 저장)
    const a = document.createElement('a');
    a.download = fileName;
    a.href = dataUrl;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);

    // 2. 공유는 별도 버튼으로 제공
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const file = new File([blob], fileName, { type: 'image/png' });
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });

    window.showConfirm(
        isIOS
          ? "진료 브리핑을 만들었어요<br><span style='font-size:12px;color:#A3958A;'>아이폰은 공유창에서 '이미지 저장'을 눌러 주세요.</span>"
          : "진료 브리핑을 갤러리에 저장했어요<br><span style='font-size:12px;color:#A3958A;'>카톡으로 바로 보낼까요?</span>",
        function() {
            if (canShare) navigator.share({ files: [file], title: '소아과 진료 참고 자료' }).catch(()=>{});
        },
        "📄", "공유하기", "#7F77DD"
    );
    box.remove();
});
        }).catch(e => { console.error(e); box.remove(); window.showToast("진료 브리핑을 만들지 못했어요. 잠시 뒤에 다시 해 주세요"); });
    }, 300);
};

// ==========================================
// 🌙 [아빠 전용] 야간 당번 시스템
// ==========================================
window.NIGHT_DUTY_KEY = 'tosil_night_duty';

// 1. 당번 시작 (아빠가 누름)
window.startNightDuty = async function() {
    const now = new Date();
    const duty = {
        startedAt: now.getTime(),
        by: localStorage.getItem('firebase_uid') || '',
        byName: localStorage.getItem('kakao_nickname') || '아빠',
        active: true
    };

    localStorage.setItem(window.NIGHT_DUTY_KEY, JSON.stringify(duty));

    const code = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
    if (code && window.db && window.setDoc) {
        try {
            await window.setDoc(window.doc(window.db, "nightduty_" + code, "status"), duty);
        } catch(e) { console.warn(e); }
    }

    if (navigator.vibrate) navigator.vibrate([50, 100, 50]);
    window.renderNightDuty();
    window.updateTrackerDashboard && window.updateTrackerDashboard();

    window.showToast("오늘 밤 당번을 시작했어요<br>엄마는 푹 자게 해 주세요");

    // 아내에게 카톡으로 알리기
    if (typeof Kakao !== 'undefined' && Kakao.isInitialized()) {
        setTimeout(() => {
            window.showConfirm(
                "아내분께 '오늘 밤은 내가 볼게'라고<br>알려드릴까요?",
                function() {
                    Kakao.Share.sendDefault({
                        objectType: 'text',
                        text: `🌙 오늘 밤은 내가 볼게.\n\n푹 자. 새벽에 깨지 마 🤍\n\n- 야간 당번 ${duty.byName}`,
                        link: { mobileWebUrl: 'https://happy-baby0303.github.io/?from=nightduty', webUrl: 'https://happy-baby0303.github.io/?from=nightduty' }
                    });
                }, "💌", "알리기", "#7F77DD"
            );
        }, 800);
    }
};

// 2. 당번 종료 + 리포트
window.endNightDuty = async function() {
    const raw = localStorage.getItem(window.NIGHT_DUTY_KEY);
    if (!raw) return;
    const duty = JSON.parse(raw);

    const mins = Math.floor((Date.now() - duty.startedAt) / 60000);
    const h = Math.floor(mins / 60), m = mins % 60;

    // 당번 시간 동안의 기록 집계
    const records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    let feedCnt = 0, diaperCnt = 0, feedMl = 0;
    records.forEach(r => {
        if (r.timestamp < duty.startedAt) return;
        if (r.type === 'feed') { feedCnt++; feedMl += parseInt(r.amount) || 0; }
        if (r.type === 'diaper') diaperCnt++;
    });

    localStorage.removeItem(window.NIGHT_DUTY_KEY);

    const code = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
    if (code && window.db && window.setDoc) {
        try {
            await window.setDoc(window.doc(window.db, "nightduty_" + code, "status"), { active: false });
        } catch(e) {}
    }

    // 경험치: 시간당 20 + 수유당 15 + 기저귀당 10
    const exp = Math.floor(mins / 60) * 20 + feedCnt * 15 + diaperCnt * 10;
    if (typeof window.updateMateExp === 'function') window.updateMateExp(exp);

    window.renderNightDuty();
    window.updateTrackerDashboard && window.updateTrackerDashboard();

    const body = document.getElementById('modal-dynamic-body');
    if (body) {
        body.innerHTML = `
            <div style="text-align:center; padding:8px 4px;">
                <div style="font-size:44px; margin-bottom:12px;">🌅</div>
                <div style="font-size:13px; font-weight:800; color:#7F77DD; margin-bottom:6px;">야간 당번 무사 종료</div>
                
                <!-- ✨ 이 부분이 '수고하셨습니다'에서 '통잠 수호'로 바뀝니다! -->
                <div style="font-size:24px; font-weight:900; color:var(--text-m); margin-bottom:6px; letter-spacing:-0.5px;">
                    아내의 통잠<br><span style="color:#6A61CE;">${h}시간 ${m}분</span> 수호 🛡️
                </div>
                <div style="font-size:13px; color:var(--text-s); font-weight:600; margin-bottom:24px;">진정한 육아 영웅이십니다</div>

                <div style="display:flex; gap:8px; margin-bottom:20px;">
                    <div style="flex:1; background:var(--bg-sub); border-radius:14px; padding:16px 8px;">
                        <div style="font-size:20px; margin-bottom:6px;">🍼</div>
                        <div style="font-size:11px; font-weight:800; color:var(--text-s); margin-bottom:4px;">대리 수유</div>
                        <div style="font-size:16px; font-weight:900; color:#7F77DD;">${feedCnt}회</div>
                    </div>
                    <div style="flex:1; background:var(--bg-sub); border-radius:14px; padding:16px 8px;">
                        <div style="font-size:20px; margin-bottom:6px;">💩</div>
                        <div style="font-size:11px; font-weight:800; color:var(--text-s); margin-bottom:4px;">코 보호</div>
                        <div style="font-size:16px; font-weight:900; color:#D32F2F;">${diaperCnt}회</div>
                    </div>
                    <div style="flex:1; background:var(--bg-sub); border-radius:14px; padding:16px 8px;">
                        <div style="font-size:20px; margin-bottom:6px;">⭐</div>
                        <div style="font-size:11px; font-weight:800; color:var(--text-s); margin-bottom:4px;">획득 EXP</div>
                        <div style="font-size:16px; font-weight:900; color:#B98A2E;">+${exp}</div>
                    </div>
                </div>

                <!-- ✨ 오글거리는 멘트 삭제 & 카카오톡 노란색 버튼으로 직관성 100% 복구! -->
                <button onclick="window.shareNightDuty(${h},${m},${feedCnt},${diaperCnt})" style="width:100%; padding:16px; border-radius:14px; background:#FEE500; color:#4A413C; font-weight:900; font-size:15px; border:none; cursor:pointer; margin-bottom:8px; box-shadow:0 4px 12px rgba(254, 229, 0, 0.2);">
                    💬 아내에게 새벽 근무 보고하기
                </button>
                <button onclick="closeFestivalModalForce()" style="width:100%; padding:14px; border-radius:14px; background:transparent; color:var(--text-s); font-weight:800; font-size:14px; border:none; cursor:pointer;">닫기</button>
            </div>`;
        
        const modal = document.getElementById('premium-modal');
        if (modal) modal.style.display = 'flex';
    }

    if (typeof window.shootConfetti === 'function') window.shootConfetti();
};

// 3. 아내에게 보고
window.shareNightDuty = function(h, m, feed, diaper) {
    if (typeof Kakao === 'undefined' || !Kakao.isInitialized()) return;
    Kakao.Share.sendDefault({
        objectType: 'text',
        text: `🌅 새벽 근무 보고\n\n근무 시간: ${h}시간 ${m}분\n수유 ${feed}회 / 기저귀 ${diaper}회\n\n잘 잤어? 오늘도 화이팅 🤍`,
        link: { mobileWebUrl: 'https://happy-baby0303.github.io/?from=nightduty', webUrl: 'https://happy-baby0303.github.io/?from=nightduty' }
    });
};

// 4. 홈 화면 렌더링
window.renderNightDuty = function() {
    const box = document.getElementById('night-duty-container');
    if (!box) return;

    const role = localStorage.getItem('user_role');
    const raw = localStorage.getItem(window.NIGHT_DUTY_KEY);
    const hour = new Date().getHours();
    const isNightTime = hour >= 19 || hour < 7;

    // 당번 중이면 역할 상관없이 모두에게 표시 (엄마도 봐야 안심)
    if (raw) {
        const duty = JSON.parse(raw);
        const mins = Math.floor((Date.now() - duty.startedAt) / 60000);
        const h = Math.floor(mins / 60), m = mins % 60;
        const isMine = duty.by === localStorage.getItem('firebase_uid');

        box.style.display = 'block';
        box.innerHTML = `
            <div style="background:linear-gradient(135deg,#4A403A,#3B322C); border-radius:20px; padding:20px; margin-bottom:20px; box-shadow:0 8px 20px rgba(15,23,42,0.2);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <svg class="bn-ico" width="30" height="30" aria-hidden="true" style="color:#FFF8EA;"><use href="#bn-moon"/></svg>
                        <div>
                            <div style="font-size:11.5px; font-weight:800; color:#A79FE8; margin-bottom:3px;">야간 당번 진행 중</div>
                            <div style="font-size:16px; font-weight:900; color:#FFF;">${duty.byName} · ${h}시간 ${m}분째</div>
                        </div>
                    </div>
                    <span style="background:rgba(96,165,250,0.15); color:#A79FE8; font-size:11px; font-weight:900; padding:6px 10px; border-radius:10px;">ON</span>
                </div>
                ${isMine
                    ? `<button onclick="window.endNightDuty()" style="width:100%; padding:14px; border-radius:14px; background:#7F77DD; color:#FFF; font-weight:900; font-size:14.5px; border:none; cursor:pointer;">☀️ 당번 종료 (근무 보고서 받기)</button>`
                    : `<div style="text-align:center; padding:12px; background:rgba(255,255,255,0.06); border-radius:12px; font-size:13px; font-weight:700; color:#B3A498;">오늘 밤은 걱정 말고 푹 주무세요 🤍</div>`}
            </div>`;
        return;
    }

    // 아빠 + 저녁 시간대에만 시작 버튼 노출
    if (role === 'dad' && isNightTime) {
        box.style.display = 'block';
        box.innerHTML = `
            <div onclick="window.startNightDuty()" style="background:linear-gradient(135deg,#4A403A,#3B322C); border-radius:20px; padding:20px; margin-bottom:20px; cursor:pointer; box-shadow:0 8px 20px rgba(15,23,42,0.2); display:flex; justify-content:space-between; align-items:center;">
                <div style="display:flex; align-items:center; gap:14px;">
                    <svg class="bn-ico" width="34" height="34" aria-hidden="true" style="color:#FFF8EA;"><use href="#bn-moon"/></svg>
                    <div>
                        <div style="font-size:11.5px; font-weight:800; color:#A79FE8; margin-bottom:4px;">오늘 밤, 아빠 차례</div>
                        <div style="font-size:16.5px; font-weight:900; color:#FFF; letter-spacing:-0.5px;">야간 당번 시작하기</div>
                        <div style="font-size:11.5px; font-weight:600; color:#B3A498; margin-top:4px;">아내를 통잠 재워주세요</div>
                    </div>
                </div>
                <span style="background:#7F77DD; color:#FFF; font-size:13px; font-weight:900; padding:10px 14px; border-radius:12px; white-space:nowrap;">시작</span>
            </div>`;
        return;
    }

    box.style.display = 'none';
};

// 5. 실시간 동기화 (부부 폰 연동)
let nightDutyUnsub = null;
window.startNightDutyRealtimeSync = function() {
    const code = window.getSyncCode ? window.getSyncCode() : localStorage.getItem('family_sync_code');
    if (!code || !window.db || typeof window.onSnapshot !== 'function') return;
    if (nightDutyUnsub) nightDutyUnsub();

    nightDutyUnsub = window.addLiveListener(window.onSnapshot(window.doc(window.db, "nightduty_" + code, "status"), (snap) => {
        if (snap.exists()) {
            const d = snap.data();
            if (d.active) localStorage.setItem(window.NIGHT_DUTY_KEY, JSON.stringify(d));
            else localStorage.removeItem(window.NIGHT_DUTY_KEY);
        }
        window.renderNightDuty();
    }, () => {}));
};

// 6. 1분마다 시간 갱신
setInterval(() => { if (localStorage.getItem(window.NIGHT_DUTY_KEY)) window.renderNightDuty(); }, 60000);
document.addEventListener('DOMContentLoaded', () => setTimeout(window.renderNightDuty, 300));

// ==========================================
// 👨‍🍼 [아빠 전용] 니치 기능 3종
// ==========================================

// ① 퇴근길 브리핑 — 집 가기 전 사갈 것
window.renderDadCommute = function() {
    const box = document.getElementById('dad-commute-container');
    if (!box) return;
    const hour = new Date().getHours();
    // 예전엔 '아빠 · 오후 4~10시' 에만 떴다. 이제 엄마든 아빠든 '밖에 있어요' 일 때 (duty.js)
    if (!document.body.classList.contains('state-away') || localStorage.getItem('user_role') === 'senior') {
        box.style.display = 'none'; return;
    }

    const startOfToday = new Date().setHours(0,0,0,0);
    const records = JSON.parse(localStorage.getItem('tosil_tracker_records')) || [];
    const fevers = JSON.parse(localStorage.getItem('tosil_fever_records')) || [];
    
    let todayEvents = 0;
    let todaySleepMins = 0;
    let poopCount = 0;
    
    records.forEach(r => { 
        if (r.timestamp >= startOfToday) {
            todayEvents++; 
            if (r.type === 'sleep') todaySleepMins += (parseInt(r.amount) || 0);
            if (r.type === 'diaper' && r.subType && r.subType.includes('대변')) poopCount++;
        }
    });

    const hasFever = fevers.some(r => r.timestamp >= startOfToday && r.temp >= 37.5);

    let items = [];

    // 🚨 1. 고열 체크 (가장 시급함)
    if (hasFever) {
        items.push({ icon:'🌡️', text:'오늘 열이 났어요', sub:'들어가기 전에 해열제가 집에 충분한지 확인해 주세요.' });
    }
    // 💩 2. 응가 폭탄 대기조
    else if (poopCount === 0) {
        items.push({ icon:'🧷', text:'오늘 아직 응가가 없어요', sub:'들어가면 기저귀부터 한번 봐 주세요.' });
    }
    // 💤 3. 수면 부족 및 식사 불가 체크
    if (todaySleepMins > 0 && todaySleepMins < 90) {
        items.push({ icon:'💤', text:`낮잠이 ${todaySleepMins}분뿐이었어요`, sub:'집에 있던 사람도 많이 지쳤을 거예요. 저녁부터 챙겨 주세요.' });
    }
    // 🍼 4. 일반적인 노동 강도 체크 (위 조건에 안 걸렸을 때만)
    else if (!hasFever && poopCount > 0) {
        if (todayEvents >= 12) {
            items.push({ icon:'🧺', text:`오늘 기록이 ${todayEvents}개나 돼요`, sub:'들어가면 아기부터 안아 주세요.' });
        } else if (todayEvents >= 8) {
            items.push({ icon:'☕', text:'꽤 바쁜 하루였어요', sub:'들어가서 "오늘 고생했어" 한마디 해 주세요.' });
        } else {
            items.push({ icon:'🌿', text:'오늘은 비교적 조용했어요', sub:'들어가서 아기랑 30분 놀아 주세요.' });
        }
    }

    box.style.display = 'block';
    box.innerHTML = `
        <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:20px; padding:20px; margin-bottom:20px; box-shadow:0 4px 12px rgba(0,0,0,0.02);">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:14px;">
                <span style="font-size:20px;">🚇</span>
                <div style="font-size:15px; font-weight:900; color:var(--text-m);">퇴근길에 보는 오늘</div>
            </div>
            ${items.map(i => `
                <div style="display:flex; align-items:center; gap:12px; padding:12px; background:var(--bg-sub); border-radius:14px; margin-bottom:8px;">
                    <span style="font-size:22px; flex-shrink:0;">${i.icon}</span>
                    <div style="min-width:0;">
                        <div style="font-size:13.5px; font-weight:900; color:var(--text-m); margin-bottom:3px;">${i.text}</div>
                        <div style="font-size:11.5px; font-weight:700; color:var(--text-s); word-break:keep-all; line-height:1.4;">${i.sub}</div>
                    </div>
                </div>`).join('')}
        </div>`;
};

// ③ 렌더링 훅
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => { if (window.renderDadCommute) window.renderDadCommute(); }, 400);
});
setInterval(() => { if (window.renderDadCommute) window.renderDadCommute(); }, 300000);

// ==========================================
// 📸 [월초 한정 노출] 지난달 성장 카드 홈 배너 엔진
// ==========================================
window.renderMonthlyCardBanner = function() {
    const box = document.getElementById('monthly-card-banner');
    if (!box) return;
    
    const day = new Date().getDate();
    const lastMonth = new Date(); lastMonth.setMonth(lastMonth.getMonth() - 1);
    const key = 'tosil_monthcard_' + lastMonth.getFullYear() + (lastMonth.getMonth() + 1);
    
    // 매월 1일~5일에만 노출 & 사용자가 이미 클릭했다면 숨김
    if (day > 5 || localStorage.getItem(key) === 'done') { 
        box.style.display = 'none'; 
        return; 
    }

    box.style.display = 'block';
    box.innerHTML = `
        <div onclick="localStorage.setItem('${key}','done'); window.downloadMonthlyGrowthCard(); this.parentElement.style.display='none';" style="background:linear-gradient(135deg,#4A403A,#3B322C); border-radius:20px; padding:20px; margin-bottom:20px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; box-shadow:0 8px 20px rgba(15,23,42,0.2);">
            <div>
                <div style="font-size:11.5px; font-weight:800; color:#D2A340; margin-bottom:5px;">${lastMonth.getMonth() + 1}월이 끝났어요</div>
                <div style="font-size:16.5px; font-weight:900; color:#FFF; letter-spacing:-0.5px;">지난달 성장 카드가 준비됐어요</div>
                <div style="font-size:11.5px; color:#B3A498; margin-top:4px;">한 장으로 보는 우리 아이의 한 달</div>
            </div>
            <span style="font-size:28px;">📸</span>
        </div>
    `;
};

// 🚨 렌더링 훅에 월간 배너 함수 끼워넣기 (기존 퇴근 브리핑 훅과 병합)
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => { 
        if (window.renderDadCommute) window.renderDadCommute(); 
        if (window.renderMonthlyCardBanner) window.renderMonthlyCardBanner(); // 이달의 카드 배너
    }, 400);
});

// ==========================================
// 🎨 빈 카드 자동 숨김 (내용 없으면 화면에서 제거)
// ==========================================
window.hideEmptyCards = function() {
    const rules = [
        // [숨길 요소, 안이 이 텍스트면 숨김]
        ['home-dad-baton-list',   '현재 대기 중인'],
        ['senior-briefing-box',   '아직'],
    ];

    rules.forEach(([id, keyword]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const box = el.closest('div[style*="margin-bottom"]') || el.parentElement;
        if (!box) return;
        box.style.display = el.innerText.includes(keyword) ? 'none' : '';
    });

    // 오늘 기록이 하나도 없으면 "오늘 요약" 카드 통째로 숨김
    const brief = document.getElementById('dad-brief-feed');
    if (brief) {
        const f = document.getElementById('dad-brief-feed').innerText;
        const d = document.getElementById('dad-brief-diaper').innerText;
        const s = document.getElementById('dad-brief-sleep').innerText;
       const allZero = f.startsWith('0') && d.startsWith('0') && s.startsWith('0');
        // 🚨 카드 전체가 아니라 "오늘 요약" 부분만 숨긴다 (아빠 상황판은 유지)
        const statRow = brief.closest('div[style*="display: flex"]');
        if (statRow) statRow.style.display = allZero ? 'none' : 'flex';
        const briefTitle = document.querySelector('.dad-hero-card h2');
        if (briefTitle) briefTitle.style.display = allZero ? 'none' : '';
    }
};

// ⚙️ 설정 탭 열기 (홈이 안 사라지는 문제 수정)
window.openSettingsTab = function() {
    document.querySelectorAll('.tab-content').forEach(c => {
        c.classList.remove('active');
        c.style.display = 'none';
    });
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const settings = document.getElementById('tab-settings');
    if (settings) {
        settings.classList.add('active');
        settings.style.display = 'block';
    }
    if (typeof window.renderSettingsTab === 'function') window.renderSettingsTab();
    window.scrollTo({ top: 0 });
};


/* ⚠️ 설정 '알림' 의 세 칸(육퇴 · 수유 기저귀 · 가족)이 같은 상태를 서로 다른 말로 적었다.
      폰에서 막아 둔 알림(denied)은 눌러도 켜지지 않고 켜는 법이 열리는데, 두 칸은 '눌러서 켜기' 라고 했다.
      말을 한 곳에 둔다 (remind.js · pushcheck.js 도 이걸 부른다).
      ⚠️ 막혀 있을 때 세 칸이 같은 두 줄('이 폰에서 알림이 막혀 있어요 · 눌러서 켜는 법 보기')을 되풀이했다.
      설정 '알림' 맨 위에 한 번만 적고(st-alarm-blocked), 칸에는 짧게 회색으로 (빌드 254) */
window.pushPermLine = function (p) {
    return p === 'denied'      ? '<span style="color: var(--text-sub); font-weight: 600;">막혀 있어서 지금은 안 와요</span>'
         : p === 'unsupported' ? '이 브라우저는 알림을 지원하지 않아요'
         :                       '이 폰 알림이 아직 꺼져 있어요 · 눌러서 켜기';
};
// 설정 '알림' 맨 위 '이 폰에서 알림이 막혀 있어요' — 칸을 누를 때와 같은 길 (어디서 열었는지에 맞는 켜는 법 · pushcheck.js)
window.__pushBlockedTap = function () {
    if (typeof window.openPushCheck === 'function') return window.openPushCheck();
    window.showToast(typeof window.pushDeniedHelp === 'function' ? window.pushDeniedHelp() : '폰 설정 → 애플리케이션 → 배냇함 → 알림을 켜 주세요');
};

// ==========================================
// 🔔 [바통터치 알림] 설정 탭 카드
//    브라우저 권한은 코드로 못 끈다.
//    대신 서버가 나에게 안 보내도록 표시해 둔다. 그게 진짜 끄기다.
// ==========================================
(function () {
    var OFF_KEY = 'tosil_baton_push_off';
    var PURPLE  = '#7F77DD';

    function perm() {
        if (!('Notification' in window)) return 'unsupported';
        return Notification.permission;              // granted | denied | default
    }
    function isOff() { return localStorage.getItem(OFF_KEY) === 'true'; }
    function isOn()  { return perm() === 'granted' && !isOff(); }

    // 서버에 "나한테 보내지 마세요 / 보내주세요" 를 적어둔다
    async function tellServer(on) {
        try {
            var id = localStorage.getItem('kakao_id');
            var uid = (window.auth && window.auth.currentUser) ? window.auth.currentUser.uid : null;
            if (!id || !uid || !window.db || !window.setDoc) return;
            await window.setDoc(window.doc(window.db, 'users', String(id)),
                { push_baton: !!on, firebase_uid: uid }, { merge: true });
        } catch (e) { console.warn('[알림] 설정 저장 실패', e); }
    }

    function inner() {
        var p = perm(), on = isOn();
        var sub =
            p === 'unsupported' ? '이 브라우저는 알림을 지원하지 않아요'
          : p === 'denied'      ? '<span style="color:#B07A22; font-weight:800;">' + window.pushPermLine(p) + '</span>'
          : on                 ? '부탁 · 교대 · 문답 소식이 오면 바로 알려 드려요'
                               : '지금은 꺼져 있어요';

        return bnIco('bell', 26) +   // ⚠️ 예전엔 🔔 이모지
            '<div style="flex:1; min-width:0;">' +
                /* ⚠️ '바통터치 알림' 이라고 적혀 있었는데, 끄면 서버가 이 사람에게
                      가족 알림을 전부 안 보낸다 (문답 답장 · 재촉 포함). 이름을 사실대로. */
                '<div style="font-size:15px; font-weight:900; color:var(--text-m);">가족 알림</div>' +
                '<div style="font-size:12px; font-weight:600; color:var(--text-sub); margin-top:2px; word-break:keep-all;">' + sub + '</div>' +
            '</div>' +
            '<div id="baton-push-toggle" style="width:46px; height:27px; border-radius:14px; flex-shrink:0; cursor:pointer; ' +
                'background:' + (on ? PURPLE : 'var(--border)') + '; position:relative; transition:0.2s;' +
                (p === 'denied' ? ' opacity:0.45;' : '') + '">' +
                '<div style="position:absolute; top:3px; ' + (on ? 'left:22px' : 'left:3px') + '; width:21px; height:21px; ' +
                    'border-radius:50%; background:#FFF; transition:0.2s; box-shadow:0 1px 3px rgba(0,0,0,0.2);"></div>' +
            '</div>';
    }

    async function tap(card) {
        var p = perm();

        if (p === 'unsupported') return window.showToast('이 브라우저는 알림을 지원하지 않아요');
        /* ⚠️ '주소창 왼쪽 자물쇠 → …' 라고 했는데, 앱(플레이 스토어 앱)에는 주소창이 없다.
              어디서 열었는지에 맞는 길을 알려 준다 (pushcheck.js) */
        if (p === 'denied') {
            if (typeof window.openPushCheck === 'function') return window.openPushCheck();
            return window.showToast(typeof window.pushDeniedHelp === 'function' ? window.pushDeniedHelp() : '폰 설정 → 애플리케이션 → 배냇함 → 알림을 켜 주세요');
        }

        if (isOn()) {
            localStorage.setItem(OFF_KEY, 'true');
            await tellServer(false);
            window.showToast('알림을 껐어요');
        } else {
            if (p !== 'granted') {
                var ok = typeof window.askPush === 'function' ? await window.askPush() : await window.requestPushPermission();
                if (!ok) {
                    card.innerHTML = inner();
                    return window.showToast(perm() === 'denied' && typeof window.pushDeniedHelp === 'function' ? window.pushDeniedHelp() : '알림을 켜지 못했어요');
                }
            }
            localStorage.setItem(OFF_KEY, 'false');
            await tellServer(true);
            window.showToast('가족 소식을 바로 알려 드릴게요');
        }
        card.innerHTML = inner();
    }
    // 다른 곳(알림 켜기 · 점검)에서 허용이 바뀌면 이 카드 글도 바로 바뀌게
    window.redrawPushPermissionCard = function () {
        var c = document.getElementById('push-permission-card');
        if (c) c.innerHTML = inner();
    };

    var _origin = window.renderSettingsTab;
    window.renderSettingsTab = function () {
        if (typeof _origin === 'function') _origin.apply(this, arguments);

        var container = document.getElementById('tab-settings');
        if (!container || document.getElementById('push-permission-card')) return;
        if (!('Notification' in window)) return;

        var card = document.createElement('div');
        card.id = 'push-permission-card';
        card.style.cssText = 'display:flex; align-items:center; gap:14px; background:var(--bg-card); padding:18px 20px; border-radius:16px; border:1px solid var(--border); margin-bottom:12px; box-sizing:border-box; width:100%; cursor:pointer;';
        card.innerHTML = inner();
        card.onclick = function () { tap(card); };

        container.prepend(card);
    };
})();

// ==========================================
// 🔗 앱 아이콘 길게 누르기 → 바로가기 처리
// ==========================================
(function () {
    function handleShortcut() {
        var go = new URLSearchParams(location.search).get('go');
        if (!go) return;

        // 주소창을 깨끗하게 (새로고침해도 또 실행되지 않게)
        try { history.replaceState({}, '', location.pathname); } catch (e) {}

        setTimeout(function () {
            if (go === 'photo') {
                if (typeof window.addDayPhoto === 'function') window.addDayPhoto();
            } else if (go === 'memorybox') {
                if (typeof window.goToMemoryBox === 'function') window.goToMemoryBox();
            } else if (go === 'baton') {
                if (typeof window.switchTab === 'function') window.switchTab('home');
                var btn = document.querySelector('[onclick*="baton"], [onclick*="Baton"]');
                if (btn) btn.click();
            }
        }, 1800);   // 앱이 다 뜬 뒤에
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', handleShortcut);
    else handleShortcut();
})();

/* ⚠️ 카카오 지도 SDK 를 <head> 에서 바로 불러서, 지도를 한 번도 안 여는 사람도 앱이 뜰 때마다 그걸 기다렸다.
      (자동 로딩은 문서를 쓰는 중에 파일을 더 받아 붙여서, 받는 동안 화면 그리기가 멈춘다)
      그리고 못 받으면(인터넷이 약하거나 막히면) 지도 칸이 하얗게 빈 채로 아무 말이 없었다.
      → 수유실 지도를 처음 열 때 받는다 (autoload=false + kakao.maps.load). 못 받으면 지도 칸에 안내와 '다시 불러오기'. */
window.loadKakaoMaps = function () {
    if (window.kakao && window.kakao.maps && window.kakao.maps.Map) return Promise.resolve();
    if (window.__kakaoMapsLoading) return window.__kakaoMapsLoading;
    const SDK = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=68bca10ddfe2ec67112b07eb9a08da2b&libraries=clusterer&autoload=false';
    const p = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = SDK; s.async = true;
        s.onload = () => {
            try { window.kakao.maps.load(() => resolve()); } catch (e) { reject(e); }
        };
        s.onerror = () => reject(new Error('kakao maps sdk'));
        document.head.appendChild(s);
        setTimeout(() => reject(new Error('kakao maps sdk timeout')), 15000);
    });
    window.__kakaoMapsLoading = p.catch((e) => { window.__kakaoMapsLoading = null; throw e; });
    return window.__kakaoMapsLoading;
};
window.showNursingMapFail = function () {
    const box = document.getElementById('nursing-map-container');
    if (!box) return;
    box.innerHTML =
        '<div class="map-fail" style="height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; ' +
            'gap:12px; padding:24px; text-align:center; background:var(--bg-sub); word-break:keep-all;">' +
            '<div style="font-size:15px; font-weight:900; color:var(--text-m);">지도를 불러오지 못했어요</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:var(--text-sub); line-height:1.6;">인터넷 연결을 확인하고 다시 불러와 주세요.<br>가까운 수유실은 목록으로도 찾을 수 있어요.</div>' +
            '<div style="display:flex; gap:8px; margin-top:4px;">' +
                '<button type="button" onclick="switchOutingSubTab(\'map\')" style="padding:11px 16px; border-radius:12px; border:none; ' +
                    'background:var(--primary); color:#FFF; font-size:13px; font-weight:800; cursor:pointer;">다시 불러오기</button>' +
                (typeof window.openNursingSheet === 'function'
                    ? '<button type="button" onclick="window.openNursingSheet()" style="padding:11px 16px; border-radius:12px; ' +
                      'border:1px solid var(--border); background:var(--bg-card); color:var(--text-m); font-size:13px; font-weight:800; cursor:pointer;">목록으로 찾기</button>'
                    : '') +
            '</div>' +
        '</div>';
};

// ==========================================
// 🍼 카카오맵 API 연동: 전국 수유실 렌더링 엔진 (클러스터러 적용)
// ==========================================
window.initNursingMap = async function() {
    const container = document.getElementById('nursing-map-container');
    if(!container) return;

    // 1. 지도 생성 — 이번 실행에서 잡은 내 위치가 있으면 거기서 시작 (없으면 서울시청에서 시작하고 바로 내 위치를 찾는다)
    // 위치는 이 폰의 이번 실행(sessionStorage)에만 둔다. 서버에 안 올린다 (개인정보처리방침과 같은 말).
    let lastPos = null;
    try { lastPos = JSON.parse(sessionStorage.getItem('tosil_last_pos')); } catch (e) {}
    const options = {
        center: lastPos ? new kakao.maps.LatLng(lastPos[0], lastPos[1]) : new kakao.maps.LatLng(37.566826, 126.978656),
        level: lastPos ? 5 : 11
    };
    const map = new kakao.maps.Map(container, options);
    window.nursingMapObj = map; // 전역 변수 저장 (리사이징을 위해)

    window.nursingLocate = function (quiet) {
        if (!navigator.geolocation) { if (!quiet) window.showToast('이 기기에서는 위치를 쓸 수 없어요'); return; }
        navigator.geolocation.getCurrentPosition(function (pos) {
            const lat = pos.coords.latitude, lng = pos.coords.longitude;
            try { sessionStorage.setItem('tosil_last_pos', JSON.stringify([lat, lng])); } catch (e) {}
            const ll = new kakao.maps.LatLng(lat, lng);
            map.setLevel(5);
            map.setCenter(ll);
            if (window.__meDot) window.__meDot.setMap(null);
            window.__meDot = new kakao.maps.CustomOverlay({
                position: ll, xAnchor: 0.5, yAnchor: 0.5, zIndex: 3,
                content: '<div style="width:16px; height:16px; border-radius:50%; background:#7F77DD; border:3px solid #FFF; box-shadow:0 0 0 6px rgba(127,119,221,0.22);"></div>'
            });
            window.__meDot.setMap(map);
        }, function () {
            if (!quiet) window.showToast('위치 권한을 허용하면 내 주변부터 보여드려요');
        }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60000 });
    };

    // 지도 위 '내 위치' 단추 — 한 번만 붙인다
    if (!document.getElementById('nursing-me-btn') && container.parentNode) {
        const b = document.createElement('div');
        b.id = 'nursing-me-btn';
        b.textContent = '내 위치로';
        b.setAttribute('style', 'display:inline-block; margin:0 0 8px; padding:9px 14px; border-radius:12px; background:var(--bg-card); ' +
            'border:1px solid var(--border); font-size:13px; font-weight:800; color:var(--text-m); cursor:pointer;');
        b.onclick = function () { window.nursingLocate(false); };
        container.parentNode.insertBefore(b, container);
    }

    // 지도 위 한 줄 — 이 자료에 무엇이 들었고 무엇이 없는지
    if (!document.getElementById('nursing-map-note') && container.parentNode) {
        const n = document.createElement('div');
        n.id = 'nursing-map-note';
        n.setAttribute('style', 'margin:0 0 10px; padding:10px 14px; border-radius:12px; background:var(--bg-sub); border:1px solid var(--border); ' +
            'font-size:12px; font-weight:600; color:var(--text-s); line-height:1.55; word-break:keep-all;');
        // 빌드 325 — 관광공사가 2026년 12월에 확인한 수유실을 같이 띄운다 (초록 핀)
        n.innerHTML = '<b style="color:#2E8B6B;">초록 핀</b>은 관광공사가 2026년 12월에 수유실을 확인한 곳이에요. 나머지는 2023년 공공데이터(박물관·공연장·관광지 위주)예요.<br>' +
            '<span data-nursing-official style="font-weight:800; color:#7F77DD; cursor:pointer;">백화점·역·관공서 수유실은 수유정보 알리미에서 ›</span>';
        container.parentNode.insertBefore(n, document.getElementById('nursing-me-btn') || container);
    }
    window.nursingLocate(true);
    window.nursingMapCenter = options.center;

    // 중심점이 바뀔 때마다 기억해두기 (나중에 탭 켰을 때 안 돌아가게)
    kakao.maps.event.addListener(map, 'center_changed', function() {
        window.nursingMapCenter = map.getCenter();
    });

    // 2. 마커 클러스터러 생성 (마커 수천 개가 겹칠 때 렉 안 걸리게 묶어줌)
    const clusterer = new kakao.maps.MarkerClusterer({
        map: map,
        averageCenter: true, 
        minLevel: 7,
        styles: [{
            width: '46px', height: '46px',
            background: 'rgba(240, 68, 82, 0.95)', // 🚨 수유실 색상(빨강/핑크 계열)으로 변경
            color: '#fff',
            textAlign: 'center',
            lineHeight: '46px',
            borderRadius: '23px',
            fontWeight: '900',
            fontSize: '14px',
            boxShadow: '0 4px 12px rgba(240, 68, 82, 0.3)',
            border: '2px solid #FFF'
        }]
    });

        // 3. 수유실 데이터 불러오기 (핫플 데이터가 아니라 1,102개 수유실 데이터!)
    try {
        // 목록 시트가 이미 받아뒀으면 그걸 쓴다. 800KB 를 두 번 받을 이유가 없다.
        let validData = window.__nursingCache;
        if (!validData) {
            window.showToast("수유실 지도를 불러오는 중이에요");
            if (typeof window.loadNursingData === 'function') validData = await window.loadNursingData();   // 2023년 + 관광공사 확인 (nursing.js)
            else { const response = await fetch('nursing.json'); validData = await response.json(); }
            window.__nursingCache = validData;
        }

        // 빌드 325 — 관광공사가 확인한 곳은 초록 핀 (그림을 못 만들면 기본 핀)
        let greenPin = null;
        try {
            const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="38" viewBox="0 0 28 38"><path d="M14 37C14 37 2 22.5 2 14a12 12 0 0 1 24 0c0 8.5-12 23-12 23z" fill="#2E8B6B" stroke="#FFFFFF" stroke-width="2"/><circle cx="14" cy="14" r="5" fill="#FFFFFF"/></svg>';
            greenPin = new kakao.maps.MarkerImage('data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg), new kakao.maps.Size(28, 38), { offset: new kakao.maps.Point(14, 37) });
        } catch (e) { greenPin = null; }

        const markers = validData.map(place => {
            const opt = { position: new kakao.maps.LatLng(place.lat, place.lng) };
            if (place.src === 'kto' && greenPin) { opt.image = greenPin; opt.zIndex = 2; }
            const marker = new kakao.maps.Marker(opt);
            
            kakao.maps.event.addListener(marker, 'click', function() {
                // nursing.json 에 있는 정보를 다 쓴다.
                // 부모가 지도를 여는 이유는 "지금 열었나" 와 "유모차 되나" 다.
                               // 시설만 남기고 '수유실' 중복과 카테고리는 뺀다.
                // 팝업은 "여기 뭐가 있나" 한 줄이면 충분하다.
                // 빌드 325 — 관광공사가 확인한 곳: 수유실 글(층 · 위치)과 유모차를 그대로 · 전화 문의가 된다
                if (place.src === 'kto') {
                    /* 나들이 목록에도 있는 곳(places_kto)이면 장소 창 아래 '아기 편의 시설 · 이용 안내 · 소개' 상자가 붙는다 (outingsmart.js) —
                       그 상자가 수유실 글을 이미 보여 주니 위 칸은 비운다 (같은 말 두 번 X). 없는 곳이면 위 칸에 수유실 글 · 유모차 */
                    const inList = hotplacesData.some(p => p && p.src === 'kto' && p.id === place.id);
                    const e2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/\s*\n\s*/g, ' · ');
                    const m2 = /^(\d{4})-(\d{2})/.exec(place.at || '');
                    const nurse = String(place.nursing || '');
                    const info2 = inList ? '' : (/^\s*수유실/.test(nurse) ? e2(nurse) : '<b>수유실</b> ' + e2(nurse || '있음')) +
                        (place.stroller ? '<br>' + (/^\s*유모차/.test(place.stroller) ? '' : '<b>유모차</b> ') + e2(place.stroller) : '') +
                        (place.etc ? '<br>' + e2(place.etc) : '') +
                        '<br><br>한국관광공사 무장애 여행 정보로 ' + (m2 ? m2[1] + '년 ' + Number(m2[2]) + '월에 ' : '') + '확인했어요.';
                    if (inList) window.__ktoOpen = place.id;
                    openFestivalModal(place.title, place.datetime || '운영시간 문의', place.review || '주소 정보 없음',
                        place.tel || '정보없음', info2, place.title, '', false);
                    return;
                }
                const facil = (place.tags || [])
                    .map(t => (t.t || t))
                    .filter(t => t.indexOf('수유실') === -1)
                    .join(' · ');

                // ⚠️ 줄바꿈(\n)은 화면에서 한 칸 띄우기로 뭉개져서 '무료 주차 2023년 …' 처럼 붙어 보였다
                //    '바뀌었을 수 있어요' 는 팝업 아래 ⓘ 줄(outingsmart.js)이 이미 말한다. 여기선 전화번호 얘기만.
                const info = '수유실이 있는 곳이에요.' +
                    (facil ? '<br>' + facil : '') +
                    '<br><br>2023년 공공데이터라 전화번호가 없어요. 아래 지도 앱에서 찾아 확인해 보세요.';

                openFestivalModal(
                    place.title || '수유실',
                    place.datetime || '운영시간 문의',
                    place.review || place.locText || '주소 정보 없음',
                    '정보없음',
                    info,
                    place.title || '수유실',
                    '',
                    false
                );

                // 전화번호가 없는 자료라 '번호 없음' 칸이 늘 비어 있었다. 그 자리에서 틀린 정보를 알려 받는다.
                window.__nursingPopupPlace = place;
                const mb = document.getElementById('modal-dynamic-body');
                const noTel = mb && mb.querySelector('button[disabled]');
                if (noTel && typeof window.reportNursing === 'function') {
                    noTel.outerHTML = '<button onclick="closeFestivalModalForce(); window.reportNursing(window.__nursingPopupPlace);" ' +
                        'style="flex: 1; padding: 14px 0; background: var(--bg-sub); color: var(--text-m); border-radius: 12px; font-weight: 800; font-size: 14.5px; border: 1px solid var(--border); cursor: pointer;">정보가 달라요</button>';
                }
            });
            return marker;
        });

        // 조건이 바뀌면 마커도 다시 그린다.
        // 목록에만 필터가 걸리고 지도엔 안 걸리면 두 화면이 다른 말을 하게 된다.
        window.__nursingClusterer = clusterer;
        window.__nursingAllMarkers = markers.map(function (m, i) {
            return { marker: m, place: validData[i] };
        });

        window.redrawNursingMarkers = function () {
            const c = window.__nursingClusterer;
            const all = window.__nursingAllMarkers || [];
            if (!c) return;

            const pass = (typeof window.passesPlaceFilter === 'function')
                ? window.passesPlaceFilter : function () { return true; };

            c.clear();
            c.addMarkers(all.filter(function (x) { return pass(x.place); })
                            .map(function (x) { return x.marker; }));
        };

        clusterer.addMarkers(markers);
        
        // 4. 내 위치로 이동 — 처음 열 때만.
        //    매번 날아가면 아까 보던 자리로 못 돌아온다.
        if (navigator.geolocation && !localStorage.getItem('tosil_map_located')) {
            navigator.geolocation.getCurrentPosition(function(position) {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                const locPosition = new kakao.maps.LatLng(lat, lon);
                map.setCenter(locPosition);
                map.setLevel(6); 
                window.nursingMapCenter = locPosition; // 위치 갱신
                try { localStorage.setItem('tosil_map_located', '1'); } catch(e) {}
            });
        }

    } catch(e) {
        console.error("맵 데이터 로드 에러:", e);
        window.showToast("수유실 정보를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.");
    }
};

/* ==========================================
   📅 기록 시트를 열 때마다 '오늘' 로
   ⚠️ '어제/오늘' 토글이 한 번 '어제' 로 바뀌면 다음 기록에도 그대로 남았다.
      어젯밤 수유를 적은 뒤 오늘 낮잠 '자는 중' 을 누르면 어제 날짜로 들어갔다.
   ========================================== */
(function () {
    var orig = window.openTrackerSheet;
    if (typeof orig !== 'function' || orig.__todayReset) return;
    var w = function () {
        if (window.trackerState) window.trackerState.dateOffset = 0;
        var out = orig.apply(this, arguments);
        try { if (!window.editingTrackerId && typeof window.setTrackerDateOffset === 'function') window.setTrackerDateOffset(0); } catch (e) {}
        return out;
    };
    w.__todayReset = true;
    window.openTrackerSheet = w;
})();
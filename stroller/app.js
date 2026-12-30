// ==========================================
// 🛒 배냇함 유모차 큐레이터 (stroller/app.js)
// ==========================================

let isFavViewMode = false;

// 아기 개월로 무게 기준을 고르고, 맨 위 뱃지에 나이를 적는다
function applyGlobalBabyProfile() {
    const birthStr = window.BabyAge ? window.BabyAge.key() : localStorage.getItem('tosil_startDate');   // 이른둥이는 교정 나이로 (shared/babyage.js)
    /* 맨 위 뱃지 — 배 속 아기는 '출산 준비', 한 달 전은 '신생아 맞춤', 생일이 없으면 숨김 (shared/curatorui.js) */
    if (window.paintAgeBadge) window.paintAgeBadge(false);
    if (!birthStr) return; 

    // 'YYYY-MM-DD' 를 그날 0시(한국 시각)로 읽는다 — new Date('2026-03-25') 는 UTC 라 하루 밀릴 수 있다
    const [y, m, d] = birthStr.split('-').map(Number);
    const birthDate = new Date(y, m - 1, d);
    const today = new Date();
    
    let months = (today.getFullYear() - birthDate.getFullYear()) * 12 + (today.getMonth() - birthDate.getMonth());
    
    // 그달 생일이 아직 안 지났으면 한 달 덜
    if (today.getDate() < birthDate.getDate()) {
        months--;
    }
    if (months < 0) months = 0;

    const banner = document.getElementById('auto-sync-banner');
    if (banner) banner.style.display = 'none';

    if (!window.paintAgeBadge) document.querySelectorAll('.dynamic-age-badge').forEach(b => {
        b.innerText = `${window.BabyAge ? window.BabyAge.pre('생후 ') : '생후 '}${months}개월 맞춤`;
    });

    /* 시기마다 고르는 기준이 다르다 — 정보 탭 '지금 이 아기에게 맞는 종류' (strollerguide.js) 와 같은 구간.
       ⚠️ 예전엔 7 ~ 12개월은 아무것도 안 골라서 목록이 데이터 순서(200만 원대 디럭스)부터 나왔고,
          돌이 지나면 '우량아' 로 골라서 13kg 디럭스가 '다 맞아요' 로 맨 위에 섰다. 가이드는 '무게가 제일 중요해져요' 라고 하는데. */
    let ageFilter = 'newborn';
    if (months >= 24) ageFilter = 'walker';
    else if (months >= 12) ageFilter = 'toddler';
    else if (months >= 7) ageFilter = 'sitter';
    window.__strollerAgeStage = ageFilter;

    /* 주소에 baby 가 있으면 (받은 링크 · 직접 고른 것) 그대로 둔다. 예전엔 나이로 덮어써서 '둘째 계획' 이 '신생아' 로 바뀌었다 */
    const matBaby = document.getElementById('mat-baby');
    if (matBaby && !new URLSearchParams(window.location.search).has('baby')) {
        matBaby.value = ageFilter;
    }
}

// 🚀 찜하기 (하트 토글)
function toggleFavorite(id) {
    let favorites = JSON.parse(localStorage.getItem('favStrollers')) || [];
    let isFav = false;

    if(favorites.includes(id)) {
        favorites = favorites.filter(fav => fav !== id);
        isFav = false;
    } else {
        favorites.push(id);
        isFav = true;
    }
    localStorage.setItem('favStrollers', JSON.stringify(favorites));

    if (isFavViewMode) {
        renderFavorites();
    } else {
        const btn = document.getElementById(`fav-btn-${id}`);
        if (btn) {
            btn.innerHTML = isFav ? '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜 해제' : '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>찜하기';
            btn.style.background = isFav ? '#FFF2F2' : '#F6F2EC';
            btn.style.color = isFav ? '#E32636' : '#7A6F68';
            btn.style.borderColor = isFav ? '#FCA5A5' : '#EDE6DE';
        }
    }
}

// 🚀 찜 보관함 화면 전환
/* ⚠️ 돌아올 때 조건 칸(.filter-section)을 display:flex 로 켜고 있었다. 원래는 block 이다.
      flex 가 되면 '유모차 종류 · 핵심 스펙 · 예산' 줄이 옆으로 한 줄에 붙어 화면 폭이 1040px 이 됐고,
      찜을 한 번 보고 오면 페이지가 옆으로 밀리고(가로 스크롤), 숫자 창 같은 아래 창도 옆으로 밀려 떴다.
      숨기기 전 값을 적어 두었다가 그대로 되돌린다. */
function favHide(el) {
    if (!el || el.dataset.favHidden) return;
    el.dataset.favHidden = '1';
    el.dataset.favPrev = el.style.display || '';
    el.style.display = 'none';
}
function favShow(el) {
    if (!el || !el.dataset.favHidden) return;
    el.style.display = el.dataset.favPrev || '';
    delete el.dataset.favHidden;
    delete el.dataset.favPrev;
}
function toggleFavView() {
    isFavViewMode = !isFavViewMode;
    const btn = document.getElementById('btn-show-fav');
    const matrixPanel = document.querySelector('.matrix-panel');
    const filterSection = document.querySelector('.filter-section');

    if (isFavViewMode) {
        btn.innerHTML = '← 유모차 목록으로 돌아가기';
        btn.style.background = '#F6F2EC';
        btn.style.color = '#7A6F68';
        btn.style.borderColor = '#DCD3C8';
        favHide(matrixPanel);
        favHide(filterSection);
        renderFavorites();
    } else {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜한 유모차 모아보기';   // 빨간 알약 → 흰 바탕 (이유식 · 젖병 · 장난감과 같게)
        btn.style.background = '#FFFFFF';
        btn.style.color = '#4A413C';
        btn.style.borderColor = '#EDE6DE';
        favShow(matrixPanel);
        favShow(filterSection);
        renderList(false);
    }
}

function renderFavorites() {
    const topArea = document.getElementById('result-top-area');
    const otherArea = document.getElementById('result-other-area');
    const topTitle = document.getElementById('result-top-title');
    const showMoreBtn = document.getElementById('show-more-btn');

    const favorites = JSON.parse(localStorage.getItem('favStrollers')) || [];

    topTitle.style.display = 'none';
    if(showMoreBtn) showMoreBtn.style.display = 'none';
    if(otherArea) otherArea.style.display = 'none';

    if (favorites.length === 0 || (!strollerData.some(item => favorites.includes(item.id || item.name)) && !favorites.some(n => (window.STROLLER_GONE_WHY || {})[n]))) {
        topArea.innerHTML = `<div class="premium-empty-state" style="justify-content:center; padding: 40px;"><div class="empty-icon"><svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true" style="display:block; margin:0 auto; color:#C9BFB4;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg></div><div class="empty-text" style="text-align:center;"><b>아직 찜한 유모차가 없어요</b><span>마음에 드는 유모차에서 찜하기를 눌러 보세요.</span></div></div>`;
        return;
    }

    let favItems = strollerData.filter(item => favorites.includes(item.id || item.name));
    /* 275: 목록에서 뺀 유모차(단종 · 자료 없음)를 찜해 두셨으면 조용히 사라지지 않게 알려 준다 */
    const goneWhy = window.STROLLER_GONE_WHY || {}, goneNext = window.STROLLER_NEXT || {};
    const goneFav = favorites.filter(n => goneWhy[n]);

    let htmlOutput = `<div style="font-size: 16px; font-weight: 800; color: #4A413C; margin-bottom: 16px;"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜한 유모차 ${favItems.length}개</div>`;
    if (goneFav.length) {
        /* 받침이 있으면 앞말 · 없으면 뒷말 (숫자 · 영문은 읽는 소리로 — 0 영 · 1 일 · 3 삼 · 6 육 · 7 칠 · 8 팔 · L · M · N · R) */
        const bat = (w) => { const t = String(w).replace(/\s*\([^)]*\)\s*$/, '').trim(), c = t.charCodeAt(t.length - 1);
            return (c >= 0xAC00 && c <= 0xD7A3) ? (c - 0xAC00) % 28 !== 0 : '013678LMNRlmnr'.indexOf(t.charAt(t.length - 1)) > -1; };
        htmlOutput += `<div class="stroller-gone-note">` + goneFav.map(n => `'${n}'${bat(n) ? '은' : '는'} ${goneWhy[n] === '단종' ? '단종돼서' : '제조사 사양을 찾을 수 없어서'} 목록에서 뺐어요.` +
            (goneNext[n] ? ` 후속 모델은 '${goneNext[n]}'${bat(goneNext[n]) ? '이에요' : '예요'}.` : '')).join('<br>') + `</div>`;
    }
    htmlOutput += favItems.map(item => generateCardHtml(item)).join('');
    topArea.innerHTML = htmlOutput;

    setTimeout(() => { document.querySelectorAll('.meter-fill, .v-bar-fill').forEach(el => { const height = el.getAttribute('data-height'); if(height) el.style.height = height; const width = el.getAttribute('data-width'); if(width) el.style.width = width; }); }, 50);
}

function runMatrixEngine(isUserAction = false) { renderList(isUserAction); }

function forceSwitchTab(cId, tabName) {
    const tabs = ['spec', 'fact', 'sim'];
    tabs.forEach(t => {
        const btn = document.getElementById(`btn-${cId}-${t}`);
        const content = document.getElementById(`content-${cId}-${t}`);
        if(btn && content) {
            if(t === tabName) { btn.classList.add('active'); content.style.display = 'block'; }
            else { btn.classList.remove('active'); content.style.display = 'none'; }
        }
    });
}

function renderVS() {
    const v1 = document.getElementById('vs-1').value, v2 = document.getElementById('vs-2').value, res = document.getElementById('vs-result');
    if (v1==="" || v2==="") { res.style.display='none'; return; }
    if (v1===v2) { res.innerHTML='<div style="color:#E32636; padding:12px; background:#FEECEF; border-radius:8px; text-align:center; font-weight:700;">서로 다른 모델을 선택해주세요.</div>'; res.style.display='block'; return; }

    const i1 = strollerData[v1], i2 = strollerData[v2];
    res.innerHTML = `
        <div style="overflow-x: auto; padding-bottom: 8px;">
            <table class="vs-table" style="width: 100%; min-width: 320px; border-collapse: collapse; text-align: center; font-size: 13.5px;">
                <tr style="background: #FAF7F2; border-bottom: 2px solid #EDE6DE;">
                    <th class="vs-label" style="padding:10px; width: 25%;">항목</th>
                    <th style="color:#7F77DD; font-weight:900; padding:10px; width: 37%;">${i1.name}</th>
                    <th style="color:#6B31F6; font-weight:900; padding:10px; width: 37%;">${i2.name}</th>
                </tr>
                <tr style="border-bottom: 1px solid #F7F3ED;"><td class="vs-label" style="padding:12px 4px; font-weight:800; color:#7A6F68;">참고 가격</td><td>${i1.price.toLocaleString()}원</td><td>${i2.price.toLocaleString()}원</td></tr>
                <tr style="border-bottom: 1px solid #F7F3ED;"><td class="vs-label" style="padding:12px 4px; font-weight:800; color:#7A6F68;">무게</td><td>${i1.specs.weight}kg</td><td>${i2.specs.weight}kg</td></tr>
                <tr style="border-bottom: 1px solid #F7F3ED;"><td class="vs-label" style="padding:12px 4px; font-weight:800; color:#7A6F68;">접은 크기</td><td>${Array.isArray(i1.foldedDims) ? i1.foldedDims.join('×') + 'cm' : '-'}</td><td>${Array.isArray(i2.foldedDims) ? i2.foldedDims.join('×') + 'cm' : '-'}</td></tr>
                <tr><td class="vs-label" style="padding:12px 4px; font-weight:800; color:#7A6F68;">두 아이</td><td>${String(i1.expand || '').includes('⭕') || /쌍둥이|웨건/.test(i1.type) ? '태워요' : '-'}</td><td>${String(i2.expand || '').includes('⭕') || /쌍둥이|웨건/.test(i2.type) ? '태워요' : '-'}</td></tr>
            </table>
        </div>
    `;
    res.style.display = 'block';
    res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function getVolume(dims) { return (dims[0] * dims[1] * dims[2]) / 1000; }

/* 278: 트렁크 — 차종별 추정 치수 대신. PLUS 로 잰 트렁크(깊이 · 폭 · 입구 높이)가 있으면 data.js trunkFit 으로,
        없으면 접은 크기만 말한다 ('들어가요 · 입구에 걸려요' 라고 하지 않는다) */
function strollerIsPlus() {
    try { if (typeof window.isPremiumUser === 'function') return !!window.isPremiumUser(); } catch (e) {}
    if (!localStorage.getItem('firebase_uid')) return false;
    return localStorage.getItem('tosil_is_founder') === 'true' || localStorage.getItem('tosil_plan_cache') === 'premium' || localStorage.getItem('tosil_is_master') === 'true';
}
function trunkMine() {
    return (strollerIsPlus() && typeof window.myTrunk === 'function') ? window.myTrunk() : null;
}
const TRUNK_GA = { d: '깊이가', w: '폭이', h: '입구 높이가' };
function trunkFrameNote(item) {
    /* 익스플로리 X · 에그 3 — 접은 크기가 시트를 뗀 프레임만 잰 값이다 (foldedNote) */
    return /(프레임|섀시)만/.test(String(item.foldedNote || '')) ? '<span class="trunk-sub">시트를 뗀 프레임 크기예요. 뗀 시트도 같이 실어야 해요.</span>' : '';
}
function trunkPlace(f) {
    return `<span class="nw">깊이 쪽 ${f.at.d}</span> · <span class="nw">폭 쪽 ${f.at.w}</span> · <span class="nw">높이 ${f.at.h}cm로</span> 넣으면`;
}
function trunkBox(item) {
    if (!Array.isArray(item.foldedDims) || item.foldedDims.length !== 3) {
        return `<div class="ktx-alert-box info"><div class="ktx-icon">📏</div><div><b>접은 크기 자료가 없어요</b><span class="trunk-sub">판매처에 접은 크기를 물어보고, 트렁크를 줄자로 재서 견줘 보세요.</span></div></div>`;
    }
    const dims = item.foldedDims;
    const mine = trunkMine();
    const f = mine ? window.trunkFit(dims, mine) : null;
    const frame = trunkFrameNote(item);
    if (f && f.kind === 'ok') return `<div class="ktx-alert-box pass"><div class="ktx-icon">🟢</div><div><b>잰 트렁크에 들어가요</b><br>${trunkPlace(f)} 세 방향 모두 ${window.trunkCm(f.min)}cm 이상 남아요.${frame}</div></div>`;
    if (f && f.kind === 'tight') return `<div class="ktx-alert-box warn"><div class="ktx-icon">⚠️</div><div><b>잰 트렁크에 빠듯해요</b><br>${trunkPlace(f)} ${window.TRUNK_SIDE[f.near[0]]} 여유가 ${window.trunkCm(f.left[f.near[0]])}cm밖에 안 돼요.${frame}</div></div>`;
    if (f) return `<div class="ktx-alert-box fail"><div class="ktx-icon">⚠️</div><div><b>잰 트렁크엔 안 들어가요</b><br>어느 방향으로 넣어도 ${TRUNK_GA[f.short[0]]} ${window.trunkCm(f.left[f.short[0]])}cm 모자라요.${frame}</div></div>`;
    const ask = strollerIsPlus()
        ? `<span class="trunk-btn" onclick="window.setTrunkSize && window.setTrunkSize()">트렁크 재서 넣기</span>`
        : `<span class="trunk-plus">잰 값으로 맞춰 보기는 PLUS에서</span>`;
    return `<div class="ktx-alert-box info"><div class="ktx-icon">📏</div><div><b>접으면 ${dims.join('×')}cm</b>${frame}<span class="trunk-sub">트렁크는 차마다 모양이 달라요. <span class="nw">깊이 · 폭 · 입구 높이</span>를 재서 넣으면 들어가는지 계산해 드려요.</span>${ask}</div></div>`;
}

/* 277: 카시트 끼우기 — 제조사 어댑터 목록에서 확인한 것만 (data.js seatfit).
   ⚠️ 예전엔 '싸이벡스/뉴나 규격' · '스토케 비세이프 규격' 두 칸에 손으로 적은 말을 그대로 띄웠다.
      '전용 어댑터(7.5만) 필요' 는 값의 출처가 없었고, 퀴드3 은 '안 맞아요' 인데 '따로 사는 것' 에 카시트 어댑터가 있었다.
   ⚠️ 같은 브랜드라도 모델마다 다르다 — 브랜드만 보고 '맞아요' 라고 하지 않는다.
      카시트 탭의 바구니 카시트 둘(클라우드 T · 이지고 모듈러 X1)은 목록에 이름이 있는지까지 본다. */
const SEATFIT_HOW = {
    adapter:  ['warn', '어댑터를 따로 사요'],
    included: ['good', '어댑터가 들어 있어요'],
    direct:   ['good', '어댑터 없이 끼워요'],
    strap:    ['good', '유모차 끈으로 묶어요'],
    none:     ['bad',  '카시트를 못 얹어요'],
    unknown:  ['none', '제조사 자료가 없어요']
};
const SEATFIT_SEATS = [['cs12', '싸이벡스 클라우드 T'], ['cs14', '이지고 모듈러 X1 (단종)']];   // 279: X1 은 스토케 단종 제품 목록에 있다
const SEATFIT_V = { y: ['good', '맞아요'], eu: ['warn', '유럽판만'], direct: ['good', '어댑터 없이'], n: ['bad', '목록에 없음'] };
function renderSeatFit(item) {
    const f = item.seatfit || { how: 'unknown' };
    const how = SEATFIT_HOW[f.how] || SEATFIT_HOW.unknown;
    const src = f.src ? `<div class="fact-src">확인한 곳 · ${f.src} <span class="nw">(2026년 12월)</span></div>` : '';
    const dot = t => (t && !/\.$/.test(t)) ? t + '.' : t;   // 메모는 문장이라 마침표로 끝낸다 (아래 안내 줄과 같게)
    let h = `<div class="seatfit-card"><span class="seatfit-badge ${how[0]}">${f.tag || how[1]}</span>`;
    if (f.how === 'unknown') {
        return h + `<div class="seatfit-text">제조사와 수입사 자료에서 카시트를 얹는 방법을 찾지 못했어요. 사기 전에 판매처에 두 제품 모델명을 대고 물어보세요.</div></div>`;
    }
    if (f.how === 'none') return h + `<div class="seatfit-text">${dot(f.note || '')}</div></div>` + src;
    h += `<div class="seatfit-k">맞는 카시트 브랜드</div>` + (f.fits && f.fits.length
        ? `<div class="seatfit-brands">${f.fits.join(' · ')}</div>`
        : `<div class="seatfit-brands none">제조사가 목록을 내지 않았어요</div>`);
    h += `<div class="seatfit-k">배냇함 카시트 목록의 바구니 카시트</div><div class="seatfit-rows">` + SEATFIT_SEATS.map(([id, nm]) => {
        const v = SEATFIT_V[f[id]] || ['none', '확인 못 함'];
        return `<div class="seatfit-row"><span>${nm}</span><b class="${v[0]}">${v[1]}</b></div>`;
    }).join('') + `</div>`;
    if (f.note) h += `<div class="seatfit-note">${dot(f.note)}</div>`;
    return h + `<div class="seatfit-tip">같은 브랜드라도 모델마다 달라요. 어댑터를 사기 전에 우리 카시트 모델명이 목록에 있는지 확인하세요.</div></div>` + src;
}

/* 277: 시트 사양(fact.seat)에서 — 몇 개월부터 · 등받이 몇 도까지 · 몇 kg까지 (제조사가 밝힌 것만) */
function seatInfo(item) {
    const s = String((item.fact && item.fact.seat) || '');
    const box = String(item.box || ''), extra = String(item.extra || '');
    const deg = s.match(/등받이[^·]*?(\d{2,3})\s*도/);       // '등받이 97~149도' → 149 · '등받이 170도까지' → 170
    const kg = s.match(/(\d{2}(?:\.\d)?)\s*kg/);              // 첫 값 — '15kg(36개월)까지 (유럽 기준 22kg)' 는 국내 기준 15
    const r = { from: null, via: '', inBox: false, alt: '', deg: deg ? +deg[1] : null, maxKg: kg ? +kg[1] : null };
    let m;
    if ((m = s.match(/신생아는\s*(뉴본팩|배시넷|캐리콧)\(따로\)/))) { r.from = 'pack'; r.via = m[1]; }
    else if ((m = s.match(/(배시넷|캐리콧)으로 신생아부터/))) { r.from = 'via'; r.via = m[1]; r.inBox = box.includes(m[1]); }
    else if ((m = s.match(/개월 전엔\s*(코쿤|배시넷|캐리콧)/)) && !box.includes(m[1])) { r.from = 'cocoon'; r.via = m[1]; }
    else if (/신생아부터/.test(s)) r.from = 0;
    else if ((m = s.match(/(\d{1,2})개월부터/))) { r.from = +m[1]; const a = extra.match(/배시넷|캐리콧|뉴본팩/); r.alt = a ? a[0] : ''; }
    return r;
}

function toggleOthers() {
    const otherArea = document.getElementById('result-other-area');
    const btn = document.getElementById('show-more-btn');
    // 조건 없이 볼 때는 나머지를 눌렀을 때 처음 그린다 (50종을 한 번에 그리면 느린 폰에서 버벅였다)
    if (!otherArea.innerHTML && window.__strollerRest && window.__strollerRest.length) {
        otherArea.innerHTML = window.__strollerRest.map(generateCardHtml).join('');
        setTimeout(() => { otherArea.querySelectorAll('.meter-fill, .v-bar-fill').forEach(el => { const height = el.getAttribute('data-height'); if(height) el.style.height = height; const width = el.getAttribute('data-width'); if(width) el.style.width = width; }); }, 50);
    }
    const n = otherArea.querySelectorAll('.stroller-card').length;
    if (otherArea.style.display === 'none') {
        otherArea.style.display = 'flex'; btn.innerText = '접기 ▴';
    } else {
        otherArea.style.display = 'none'; btn.innerText = window.__strollerRest ? `유모차 ${n}개 더 보기 ▾` : `나머지 ${n}개 더 보기 ▾`;
        btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

// 카드 한 장 그리기
/* '사진 보기' — 이 제품 사진을 네이버 이미지 검색에서 본다.
   ⚠️ 큐레이터에 사진이 없어서 이름만 보고는 무엇인지 몰랐다. 그렇다고 쇼핑몰 · 제조사 사진을 가져오면 저작권 문제다.
      사진은 앱에 올리지 않고, 사진이 있는 곳으로 보내기만 한다 (링크) */
function photoLinkHtml(q) {
    const url = 'https://search.naver.com/search.naver?where=image&query=' + encodeURIComponent(q);
    return `<a href="${url}" target="_blank" rel="noopener" class="photo-link" style="display:inline-flex; align-items:center; gap:5px; margin-top:10px; padding:7px 12px 7px 10px; border-radius:999px; background:#F2F0FC; color:#6A61CE; font-size:12.5px; font-weight:800; text-decoration:none; white-space:nowrap;">` +
        `<svg width="16" height="16" aria-hidden="true" style="display:block; color:#6A61CE;"><use href="../shared/bn.svg#bn-photo"/></svg>사진 보기</a>`;
}

function generateCardHtml(item) {
    const cId = item.originalIndex !== undefined ? item.originalIndex : Math.floor(Math.random() * 10000);
    const itemId = item.id || item.name; 

    const favorites = JSON.parse(localStorage.getItem('favStrollers')) || [];
    const isFav = favorites.includes(itemId);
    const heartIcon = isFav ? '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜 해제' : '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>찜하기';
    const heartColor = isFav ? '#FFF2F2' : '#F6F2EC';
    const heartText = isFav ? '#E32636' : '#7A6F68';
    const heartBorder = isFav ? '#FCA5A5' : '#EDE6DE';

    // 2. 무게 및 크기 시각화
    const weightPercent = Math.min((item.specs.weight / 15) * 100, 100);
    const weightColor = item.specs.weight > 10 ? '#E32636' : (item.specs.weight > 6.5 ? '#F59E0B' : '#7F77DD');
    const hasDims = Array.isArray(item.foldedDims) && item.foldedDims.length === 3;   // 275: 웨건 2종은 접은 크기를 못 찾았다 (null)
    /* 276: 기내 반입 — 손으로 매긴 '기내 ⭕ · ⚠️ · ❌' 대신 접은 크기로 계산한다 (data.js strollerCabin).
            국내 항공사 기내 기준은 모두 접은 세 변 합 115cm (아시아나 · 대한항공 · 제주항공 안내, 2026년 12월).
            ⭕ 였던 요요2 · 유모카는 목록에서 빠졌고, 남은 38종 중 115cm 안에 드는 것은 없다 (가장 작은 요요5 가 119cm) */
    const cab = window.strollerCabin(item);
    const carSel = document.getElementById('mat-car') ? document.getElementById('mat-car').value : 'all';
    const cabSub = (!cab.known || carSel === 'flight') ? ''   // 비행기를 고르면 탭 맨 위 칸이 같은 말을 한다
        : cab.ok ? '기내 기준(115cm) 안이에요. 대한항공 · 제주항공은 일자형으로 접히는 것만 받아요'
        : `기내 기준(115cm)보다 ${cab.over <= 20 ? cab.over + 'cm ' : ''}커요. 탑승구에서 맡겨요`;
    const cabinRow = `<div class="spec-row spec-row-wrap"><span class="spec-label">기내 반입</span>` +
        (!cab.known ? `<span class="cabin-chip none">접은 크기 자료 없음</span>`
            : `<span class="cabin-chip ${cab.ok ? 'ok' : cab.over <= 20 ? 'near' : 'over'}">세 변 합 ${cab.sum}cm</span>`) +
        (cabSub ? `<div class="spec-sub">${cabSub}</div>` : '') + `</div>`;

    const maxStrollerDim = hasDims ? Math.max(...item.foldedDims) : 0;
    let targetName = "20인치 기내용"; let targetDim = 55;
    if (maxStrollerDim > 70) { targetName = "28인치 캐리어"; targetDim = 75; }
    else if (maxStrollerDim > 55) { targetName = "24인치 캐리어"; targetDim = 65; }
    const maxGraphHeight = Math.max(maxStrollerDim, targetDim) + 10;
    const strollerHeightPct = (maxStrollerDim / maxGraphHeight) * 100;
    const carrierHeightPct = (targetDim / maxGraphHeight) * 100;
    /* 같은 길이면 '0cm 더 작음' 으로 나왔다 (55cm 휴대용 · 20인치 기내용) */
    const gap = maxStrollerDim - targetDim;
    /* 276: 가장 긴 변끼리 견주면서 '20인치 기내용보다 3cm 작아요' 라고 해서 기내에 들어가는 것처럼 읽혔다
            (요요5 는 52cm 로 짧지만 폭 · 두께가 커서 세 변 합 119cm — 기내 기준 115cm 를 넘는다) → '짧아요 · 길어요' */
    let diffDesc = gap > 0 ? `<div class="size-visual-desc warn">${targetName}보다 <b>${gap}cm 길어요</b></div>`
                 : gap < 0 ? `<div class="size-visual-desc">${targetName}보다 <b>${-gap}cm 짧아요</b></div>`
                 : `<div class="size-visual-desc">${targetName}${/용$/.test(targetName) ? '과' : '와'} <b>길이가 같아요</b></div>`;   // 기내용과 · 캐리어와
    const visualGraphHtml = !hasDims ? '' : `<div class="size-visual-box"><div class="size-visual-title">가장 긴 변 · 캐리어 높이와 견주면</div><div class="visual-chart"><div class="v-bar-group"><div class="v-bar-bg"><div class="v-bar-fill carrier-color" data-height="${carrierHeightPct}%" style="height:0%;"></div></div><div class="v-bar-label">🧳 ${targetName}<br><b>${targetDim}cm</b></div></div><div class="v-bar-group"><div class="v-bar-bg"><div class="v-bar-fill stroller-color" data-height="${strollerHeightPct}%" style="height:0%;"></div></div><div class="v-bar-label">🛒 이 모델<br><b>${maxStrollerDim}cm</b></div></div></div>${diffDesc}</div>`;

    // 3. 고른 조건에 맞는지 — 카드 위 한 줄
    /* ⚠️ 조건을 골라도 맞는지 안 맞는지가 세 번째 탭 '카시트 호환' 안에 있었다. 누르기 전엔 안 보였다. */
    let verdictHtml = '';
    if (!isFavViewMode && item.matchRate !== null) {
        /* 아무것도 안 고르고 나이로만 골랐으면 '고르신 조건에' 라고 하지 않는다 */
        const reportTitle = item.ageOnly
            ? (item.matchRate === 100 ? '지금 시기에 잘 맞아요' : (item.matchRate >= 80 ? '지금 시기에 무난해요' : (item.matchRate >= 50 ? '지금 시기엔 아쉬워요' : '지금 시기엔 안 맞아요')))
            : (item.matchRate === 100 ? '고르신 조건에 다 맞아요' : (item.matchRate >= 80 ? '조건에 잘 맞아요' : (item.matchRate >= 50 ? '일부만 맞아요' : '조건에 안 맞아요')));
        const titleColor = item.matchRate >= 80 ? '#7F77DD' : (item.matchRate >= 50 ? '#B45309' : '#E32636');
        const why = item.matchRate === 100 ? '' : (item.matchReasons || []).join(' · ');
        verdictHtml = `<div class="stroller-verdict"><b style="color: ${titleColor};">${reportTitle}</b>${why ? ' · ' + why : ''}</div>`;
    }

    // 4. 고른 조건 — 트렁크 · 비행기
    /* 276: 'KTX · 저가 항공 좌석 발밑에 들어가요 (두께 25cm 이하)' 는 근거가 없었다 — 좌석 밑 크기를 밝힌 자료를 못 찾았다.
            비행기를 고르면 기내 기준(접은 세 변 합 115cm)으로만 본다.
            이 칸은 '카시트 호환' 탭 안에 숨어 있어서 트렁크 결과를 보려면 탭을 하나 더 눌러야 했다 → 기본 스펙 맨 위로 */
    let condHtml = '';
    const car = carSel;
    if (car === 'flight') {
        if (cab.known) condHtml = cab.ok
            ? `<div class="ktx-alert-box pass"><div class="ktx-icon">🟢</div><div><b>기내 기준 안이에요</b><br>접은 세 변 합 ${cab.sum}cm · 국내 항공사 기준 115cm</div></div>`
            : `<div class="ktx-alert-box warn"><div class="ktx-icon">⚠️</div><div><b>탑승구에서 맡겨요</b><br>접은 세 변 합 ${cab.sum}cm라 국내 항공사 기내 기준(115cm)보다 커요. 탑승구까지는 밀고 갈 수 있어요.</div></div>`;
    } else if (car === 'trunk') {
        /* 278: 차종별 추정 치수로 '트렁크에 안 들어가요 · 입구에 걸려요 · 비스듬히 넣어야 해요' 라고 하던 칸 */
        condHtml = trunkBox(item);
    }

    /* 276: 개찰구 — '너비 65cm 넘으면 일반 개찰구는 못 지나가요' · '일반 개찰구 · 좁은 엘리베이터도 지나가요' 는 근거가 없었다
            (일반 개찰구 폭을 밝힌 공식 자료가 없다). 법이 정한 것만 적는다 —
            교통약자법 시행규칙 [별표 1] 개찰구 통과 유효폭 0.8m 이상 · 법 제2조 영유아를 동반한 사람은 교통약자 */
    const widthRow = !item.width ? '' : `<div class="spec-row spec-row-wrap"><span class="spec-label">펼친 너비</span><span class="spec-val">${item.width}cm</span>` +
        `<div class="spec-sub">${item.width < 80 ? '지하철 교통약자용 개찰구(폭 80cm 이상)를 지나가요' : '교통약자용 개찰구 법 기준(폭 80cm)보다 넓어요'}</div></div>`;

    const tabsHtml = `<div class="card-tabs"><div id="btn-${cId}-spec" class="tab-btn active" onclick="forceSwitchTab(${cId}, 'spec')">기본 스펙</div><div id="btn-${cId}-fact" class="tab-btn" onclick="forceSwitchTab(${cId}, 'fact')">자세한 사양</div><div id="btn-${cId}-sim" class="tab-btn sim-tab-btn" onclick="forceSwitchTab(${cId}, 'sim')">카시트 호환</div></div>`;

    // 5. 구성
    /* 275: '공식 출고가' 라고 적었지만 판매가 · 추정가가 섞여 있었다. '따로 사는 것 +23만 원' 같은 금액도 근거가 없었다.
            값은 위 한눈에 칸에 '참고 가격' 으로, 어디서 본 값인지 같이 적는다 (여기서 또 적으면 같은 값이 두 번 뜬다).
            여기는 금액 없이 무엇이 들었고 무엇을 따로 사는지만. 둘 다 모르면 칸을 안 그린다 */
    let buyHtml = '';
    if (item.box || item.extra) {
        buyHtml = '<div class="receipt-box stroller-buy">';
        if (item.box) buyHtml += `<div class="buy-line"><span class="buy-k">기본 구성</span><span class="buy-v">${item.box}</span></div>`;
        if (item.extra) buyHtml += `<div class="buy-line"><span class="buy-k">따로 사는 것</span><span class="buy-v">${item.extra}</span></div>`;
        buyHtml += `<div class="receipt-desc buy-foot">구성은 판매처마다 달라요. 지금 값은 아래 '가격 비교해 보기'에서 보세요.</div></div>`;
    }

    const asClass = (item.asInfo || {}).status === 'good' ? 'as-good' : ((item.asInfo || {}).status === 'warn' ? 'as-warn' : 'as-bad');
    /* 'A/S 무난한 편' 제목 밑에 '글로벌 4년 보증 우수' 가 붙어 제목과 내용이 따로 놀았다 */
    const asTitle = (item.asInfo || {}).status === 'good' ? 'A/S' : ((item.asInfo || {}).status === 'warn' ? 'A/S 미리 볼 것' : 'A/S 주의');
    const asText = String((item.asInfo || {}).text || '').trim();
    /* 273: '써보면' 칸 그림. ⚠️ 이모지(🛣️ 🧼 🚪 🦴 🛡️ 👀)만 넣어 두었더니 marks.js 가 19px 아래 칸의 꾸밈 이모지를 지워서
          흰 동그라미 · 보라 네모가 빈 채로 떴다. 배냇함 그림을 직접 넣는다. A/S 칸은 색 칸 위에 ✓ · ! 표시 */
    const FACT_ICON = id => `<svg width="20" height="20" aria-hidden="true" style="display:block;"><use href="../shared/bn.svg#bn-${id}"/></svg>`;
    /* 275: 사양 하나에 큰 상자 하나씩이면 '10kg까지' 한 줄에 화면 반을 썼다 — 한 상자에 줄로 */
    const f = item.fact || {};
    const factRow = (icon, title, text) => text ? `<div class="fact-tr"><span class="fact-th"><svg width="17" height="17" aria-hidden="true"><use href="../shared/bn.svg#bn-${icon}"/></svg>${title}</span><span class="fact-td">${text}</span></div>` : '';
    const factRows = factRow('stroller', '바퀴', f.wheel) + factRow('seat', item.type === '웨건' ? '자리' : '시트', f.seat) + factRow('parcel', '싣는 무게', f.load) +
        factRow('hand', '접기', f.fold) + factRow('bag', '바구니', f.basket) + factRow('drop', '세탁', f.care);
    const asIcon = (item.asInfo || {}).status === 'good'
        ? '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;"><path d="M5.5 12.6l4.2 4.1 8.8-9.4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;"><path d="M12 5.5v8.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="18.4" r="1.8" fill="currentColor"/></svg>';

    // 6. 가격 · 후기 보기 ('최저가' 는 입증할 수 없는 말이라 쓰지 않는다)
    /* ⚠️ 여기 '쿠팡에서 가격 보기' (쿠팡 파트너스 수수료 링크)가 맨 위 버튼이었다. 고르는 걸 돕는 화면이 파는 화면처럼 보였다.
          배냇함은 어디서 사라고 하지 않는다 — 값을 견주는 곳(네이버 쇼핑 가격비교)과 써 본 사람 후기만 잇는다. 수수료 없음 */
    const searchKeyword = `${item.name} 유모차`;
    const priceUrl = `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(searchKeyword)}`;
    const reviewUrl = `https://search.naver.com/search.naver?query=${encodeURIComponent(searchKeyword + ' 후기')}`;

    let purchaseAreaHtml = `
        <div style="margin-top: 24px; display: flex; flex-direction: column; gap: 8px;">
            <a href="${priceUrl}" target="_blank" rel="noopener" style="display: flex; justify-content: center; align-items: center; width: 100%; background: #4A413C; color: #FFF; border: 1px solid #4A413C; box-shadow: 0 4px 14px rgba(0,0,0,0.1); font-size: 15px; padding: 18px 0; border-radius: 14px; font-weight: 900; text-decoration: none; transition: 0.2s;">
                가격 비교해 보기<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-left:4px; flex-shrink:0;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
            </a>
            <a href="${reviewUrl}" target="_blank" rel="noopener" style="display: flex; justify-content: center; align-items: center; width: 100%; background: #F7F3ED; color: #7A6F68; border: 1px solid #EDE6DE; font-size: 14px; padding: 14px 0; border-radius: 14px; font-weight: 800; text-decoration: none; transition: 0.2s;">
                써 본 사람 후기 보기<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-left:4px; flex-shrink:0;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
            </a>
        </div>
        ${/^(스토케|부가부|싸이벡스|어파베이비|에그|오이스터|뉴나|줄즈|잉글레시나|실버크로스|베이비젠|마이크라라이트|베이비조거|마운틴버기|퀴니|조이)/.test(String(item.name || '')) ? `
        <div class="buy-note" style="font-size: 11.5px; color: #A3958A; font-weight: 600; text-align: center; margin-top: 12px; line-height: 1.5; word-break: keep-all;">
            ※ 해외 직구 유모차는 국내 A/S가 안 될 수 있어요. 정식 수입품인지 확인하세요.
        </div>` : ''}
    `;


    // 7. 한눈에 — 참고 가격(어디서 본 값) · 무게 · 접은 크기
    const dimsTxt = hasDims ? item.foldedDims.join('×') + 'cm' : '자료 없음';
    const keyHtml = `
        <div class="receipt-box stroller-key">
            <div class="receipt-row"><span>참고 가격</span><span class="key-val" style="color: #7F77DD;">${item.price.toLocaleString()}원</span></div>
            <div class="receipt-desc key-note">${item.priceNote ? item.priceNote + ' · 2026년 12월' : '판매처마다 달라요'}</div>
            <div class="receipt-row"><span>무게</span><span class="key-val">${item.specs.weight}kg</span></div>
            <div class="receipt-row"><span>접은 크기</span><span class="key-val${hasDims ? '' : ' key-none'}">${dimsTxt}</span></div>
            ${item.foldedNote ? `<div class="receipt-desc key-note">${item.foldedNote}</div>` : ''}
        </div>`;

    // 8. 최종 렌더링
    return `
    <div class="stroller-card" id="card-${cId}" data-name="${String(item.name).replace(/"/g, '&quot;')}">
        
        <!-- 위: 종류 칸 왼쪽, 찜하기·보내기 오른쪽에 나란히 / 아래: 이름이 한 줄을 다 쓴다 -->
            <div style="margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px;">
                    <span style="background:#F7F3ED; color:#7A6F68; font-size:12px; font-weight:800; padding:6px 12px; border-radius:8px;">${item.type}</span>
                    <div style="display: flex; gap: 6px; flex-shrink: 0;">
                        <button id="fav-btn-${itemId}" onclick="toggleFavorite('${itemId}')" style="background:${heartColor}; color:${heartText}; border:1px solid ${heartBorder}; padding:8px 12px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer; transition:0.2s; white-space:nowrap;">
                    ${heartIcon}
                </button>
                        <button onclick="shareStroller(this.closest('.stroller-card').getAttribute('data-name'))" style="background:#FFFFFF; color:#7A6F68; border:1px solid #EDE6DE; padding:8px 12px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:5px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>${window.sendLabel ? window.sendLabel() : '보내기'}</button>
                    </div>
                </div>
                <div style="font-size:22px; font-weight:900; letter-spacing:-0.5px; color:#4A413C; word-break:keep-all; line-height:1.3;">
                    ${item.name}
                </div>
                ${item.note ? `<div class="stroller-note">${item.note}</div>` : ''}
                ${photoLinkHtml(item.name + ' 유모차')}
            </div>

        ${verdictHtml}
        ${keyHtml}
        <button type="button" class="stroller-more-btn" aria-expanded="false" onclick="toggleStrollerMore(this)"><span class="more-label">자세히 보기</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>

        <!-- 자세히 보기: 가격 · 구성 · 기본 스펙 · 자세한 사양 · 카시트 호환 · 가격 보기 -->
        <div class="stroller-more" hidden>
        ${buyHtml}
        ${tabsHtml}
        
        <div style="min-height: 250px;">
            <!-- 📊 기본스펙 탭 -->
            <div id="content-${cId}-spec" class="tab-content" style="display:block;">
                ${condHtml}
                <div class="spec-list">
                    ${item.expand ? `<div class="spec-row"><span class="spec-label">👶 2인 확장성</span><span class="spec-val" style="color:${String(item.expand || '').indexOf('가능') === 0 ? '#1F9D6B' : '#A3958A'};">${String(item.expand || '').replace(/\s*[⭕❌]\s*/g, ' ').replace(/\s+/g, ' ').trim()}</span></div>` : ''}
                    <div class="spec-row"><span class="spec-label">무게</span><div style="text-align:right; width:60%;"><div class="spec-val" style="color:${weightColor};">${item.specs.weight}kg</div><div class="meter-container"><div class="meter-fill" data-width="${weightPercent}%" style="width:0%; background:${weightColor};"></div></div></div></div>
                    ${item.specs.folding ? `<div class="spec-row"><span class="spec-label">접는 방식</span><span class="spec-val">${item.specs.folding}</span></div>` : ''}
                    ${widthRow}
                    ${cabinRow}
                    ${visualGraphHtml}
                </div>
            </div>
            
            <!-- 자세한 사양 탭 -->
            <!-- 275: '보도블럭에서 · 분리 세척 · 좁은 곳 · 접고 들 때 · 한 줄 정리' 는 써 본 것처럼 적었지만 출처가 없었다.
                      제조사 · 판매처 사양에 적힌 것만 적고, 어디서 봤는지 밑에 밝힌다. 모르는 줄은 그리지 않는다 -->
            <div id="content-${cId}-fact" class="tab-content" style="display:none;">
                <div class="fact-list">
                    ${factRows ? `<div class="fact-table">${factRows}</div>` : ''}
                    ${asText && asText !== '-' ? `<div class="fact-item ${asClass}"><div class="fact-icon">${asIcon}</div><div class="fact-info"><div class="fact-title">${asTitle}</div><div class="fact-desc">${asText}</div></div></div>` : ''}
                </div>
                ${item.src ? `<div class="fact-src">확인한 곳 · ${item.src} <span class="nw">(2026년 12월)</span></div>` : ''}
            </div>
            
            <!-- 카시트 호환 탭 (277: 제조사 어댑터 목록으로) -->
            <div id="content-${cId}-sim" class="tab-content" style="display:none;">
                <div class="adapter-container">
                    <div class="adapter-title">유모차에 카시트 끼우기</div>
                    ${renderSeatFit(item)}
                </div>
            </div>
        </div>

        ${purchaseAreaHtml}
        </div>
    </div>
    `;
}

/* 카드는 가격 · 무게 · 접은 크기만 보이고, 나머지는 '자세히 보기' 안에 둔다.
   ⚠️ 카드 한 장이 1,150px — 휴대폰 화면 두 장 길이였다. 다섯 장을 보려면 열 화면을 내려야 했다. */
function toggleStrollerMore(btn, open) {
    const card = btn && btn.closest('.stroller-card');
    const box = card && card.querySelector('.stroller-more');
    if (!box) return;
    const willOpen = typeof open === 'boolean' ? open : box.hidden;
    box.hidden = !willOpen;
    btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    const label = btn.querySelector('.more-label');
    if (label) label.textContent = willOpen ? '접기' : '자세히 보기';
    if (!willOpen) return;
    // 막대(무게 · 캐리어 대비 크기)는 열 때 0 에서 자란다
    const bars = box.querySelectorAll('.meter-fill, .v-bar-fill');
    bars.forEach(el => { if (el.getAttribute('data-height')) el.style.height = '0%'; if (el.getAttribute('data-width')) el.style.width = '0%'; });
    setTimeout(() => bars.forEach(el => { const h = el.getAttribute('data-height'), w = el.getAttribute('data-width'); if (h) el.style.height = h; if (w) el.style.width = w; }), 60);
}
window.toggleStrollerMore = toggleStrollerMore;

/* ⚠️ 목록 끝에 '같이 챙기면 좋은 것' (계절 용품 · 정리함 · 레인커버) 과 '카시트도 같이 보기' 가 있었다.
      유모차를 고르는 화면에 유모차가 아닌 쿠팡 링크 세 개 — 쇼핑몰처럼 보였다. 상품마다 가격 링크 하나만 둔다. */

// 고른 조건에 맞는 순서로 줄 세우기
function renderList(isUserAction = false) {
    const topArea = document.getElementById('result-top-area');
    const otherArea = document.getElementById('result-other-area');
    const topTitle = document.getElementById('result-top-title');
    const showMoreBtn = document.getElementById('show-more-btn');
    if (!topArea) return;

    const env = document.getElementById('mat-env').value;
    const car = document.getElementById('mat-car').value;
    const baby = document.getElementById('mat-baby').value;
    const parent = document.getElementById('mat-parent').value;
    const budget = document.getElementById('mat-budget').value;
    const isMatrixActive = (env !== 'all' || car !== 'all' || baby !== 'all' || parent !== 'all' || budget !== 'all');
    const ageOnly = baby === window.__strollerAgeStage && env === 'all' && car === 'all' && parent === 'all' && budget === 'all';
    const lightFirst = ['sitter', 'toddler', 'walker'].includes(baby);

    if (isUserAction) {
        const urlParams = new URLSearchParams(window.location.search);
        if(env !== 'all') urlParams.set('env', env); else urlParams.delete('env');
        if(car !== 'all') urlParams.set('car', car); else urlParams.delete('car');
        if(baby !== 'all') urlParams.set('baby', baby); else urlParams.delete('baby');
        if(parent !== 'all') urlParams.set('parent', parent); else urlParams.delete('parent');
        if(budget !== 'all') urlParams.set('budget', budget); else urlParams.delete('budget');
        const newUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '');
        window.history.replaceState({}, '', newUrl);
    }

    // 💡 강력한 감점 알고리즘 적용
    const myTrunkCm = car === 'trunk' ? trunkMine() : null;   // 278: PLUS 로 잰 트렁크 (깊이 · 폭 · 입구 높이)
    let processedData = strollerData.map((item, index) => {
        if (!isMatrixActive) return { ...item, originalIndex: index, matchRate: null, matchReasons: [] };

        let score = 100;
        let reasons = [];

       // 1. 예산 — 참고 가격으로 (275: 근거 없던 '따로 사는 것' 금액은 더하지 않는다)
        const realTotalPrice = item.price;
        const overWhy = `예산을 넘어요 (참고 가격 ${(realTotalPrice/10000).toFixed(0)}만 원)`;
        
        if (budget === 'under40' && realTotalPrice > 400000) {
            score -= 100; reasons.push(overWhy);
        } else if (budget === 'under100' && realTotalPrice > 1000000) {
            score -= 100; reasons.push(overWhy);
        }

        /* 336: 승차감 — 제조사가 밝힌 바퀴 · 서스펜션 (fact.wheel). '아파트 단지 산책' · '무거워도 괜찮아요' 가 같이 쓴다 (한 번만 깎는다).
                ⚠️ 예전엔 이 두 칸을 골라도 점수가 하나도 안 바뀌어서 38종이 다 '고르신 조건에 다 맞아요' 였고,
                   맨 위 셋은 데이터 순서(신생아 칸이면 200만 원대 디럭스 셋)였다 */
        let comfortHit = false;
        const comfort = () => {
            if (comfortHit) return;
            comfortHit = true;
            const wh = String((item.fact && item.fact.wheel) || '');
            if (!wh) { score -= 5; reasons.push('바퀴 · 서스펜션 자료가 없어요'); }
            else if (!/서스펜션/.test(wh)) { score -= 10; reasons.push('제조사 자료에 서스펜션이 없어요'); }
        };

        // 2. 🏡 환경: 계단 없는 빌라면 무게가 깡패
        if (env === 'stairs' && item.specs.weight > 8.5) {
            score -= 40; reasons.push(`계단에서 들기엔 무거워요 (${item.specs.weight}kg)`);
        } else if (env === 'mall') {
            /* 336: 폭 60cm 를 넘으면 '좁은 길에선 빠듯해요' 였다 — 276 에서 근거 없다고 뺀 선이 여기 남아 있었다.
                    장 본 짐은 아래 바구니에 싣는다 (손잡이에 걸면 넘어질 수 있다 — 한국소비자원). 바구니 용량을 밝힌 것을 앞으로 */
            if (!(item.fact && item.fact.basket)) { score -= 5; reasons.push('바구니 용량 자료가 없어요'); }
        } else if (env === 'apartment') {
            comfort();      // 엘리베이터가 있고 오래 밀고 다닌다
        }

        // 3. 🚗 차/비행기 물리적 한계
        if (car === 'flight') {
            /* 276: 손으로 매긴 ❌ · ⚠️ 대신 접은 크기로. 넘어도 탑승구에서 맡기면 되니 크게 깎지 않고,
                    많이 넘을수록 조금씩 더 깎아서 작게 접히는 것이 위로 오게 한다 (요요5 119cm −11 · 큰 디럭스 −40) */
            const cb = window.strollerCabin(item);
            if (!cb.known) { score -= 15; reasons.push('접은 크기 자료가 없어서 기내에 맞는지 몰라요'); }
            else if (!cb.ok) {
                score -= Math.min(40, 10 + Math.round(cb.over / 3));
                reasons.push(`기내 기준(115cm)보다 커서 탑승구에서 맡겨요 (접은 세 변 합 ${cb.sum}cm)`);
            }
        } else if (car === 'trunk') {
            /* 278: 차종별 추정 치수 대신 — 잰 트렁크가 있으면(PLUS) 그 값으로, 없으면 작게 접히는 순으로만 */
            if (!Array.isArray(item.foldedDims)) { score -= 10; reasons.push('접은 크기 자료가 없어요'); }
            else {
                const tf = myTrunkCm ? window.trunkFit(item.foldedDims, myTrunkCm) : null;
                const v = Math.round(getVolume(item.foldedDims));
                if (tf && tf.kind === 'no') { score -= 50; reasons.push(`잰 트렁크엔 안 들어가요 (${TRUNK_GA[tf.short[0]]} ${window.trunkCm(tf.left[tf.short[0]])}cm 모자라요)`); }
                else if (tf && tf.kind === 'tight') { score -= 10; reasons.push(`잰 트렁크에 빠듯해요 (${window.TRUNK_SIDE[tf.near[0]]} 여유 ${window.trunkCm(tf.left[tf.near[0]])}cm)`); }
                else if (!tf) { score -= Math.min(35, Math.round(v / 12)); reasons.push(`접은 부피 ${v}L`); }
            }
        }

        // 4. 👶 아기 성장 — 시기마다 기준이 다르다 (정보 탭 '지금 이 아기에게 맞는 종류' 와 같은 말)
        /* 277: 손으로 매긴 등받이 각도(specs.angle) · 등받이 높이(backrest) 대신 제조사 시트 사양(fact.seat)으로.
                ⚠️ angle 은 38종 중 27종이 '170도' · '175도' 였다. 일렉타는 '175도 조절' 이었는데 제조사는 155도까지.
                ⚠️ '신생아 ~ 6개월' 이면 휴대용은 모두 −30 이었다 — 에어2 · 지니에스3 처럼 제조사가 신생아부터라고 밝힌 것도 깎였고,
                   익스플로리 X(시트는 6개월부터) · 에그 3(캐리콧 따로) 같은 디럭스는 하나도 안 깎였다 → 몇 개월부터 태우는지로.
                ⚠️ '큰 아기' 는 등받이 높이 50cm 미만이면 깎았는데 그 높이는 출처가 없었다 → 몇 kg까지 태우는지로.
                모르는 것은 크게 깎지 않는다 (자료가 없다고만 적는다). */
        const si = seatInfo(item);
        const kg = item.specs.weight;
        if (baby === 'newborn') {
            if (si.from === 'via' && !si.inBox) { score -= 15; reasons.push(`신생아 땐 ${si.via}을 따로 사야 해요`); }
            else if (si.from === 'pack') { score -= 15; reasons.push(`신생아 땐 ${si.via}을 따로 사야 해요`); }
            else if (si.from === 'cocoon') { score -= 10; reasons.push(`신생아 땐 ${si.via}을 권해요 (따로 사요)`); }
            else if (typeof si.from === 'number' && si.from > 0) {
                if (si.alt) { score -= 15; reasons.push(`시트는 ${si.from}개월부터라 그 전엔 ${si.alt}을 따로 사야 해요`); }
                else { score -= 40; reasons.push(`${si.from}개월부터 태울 수 있어요`); }
            } else if (si.from === null) { score -= 10; reasons.push('신생아부터 태워도 되는지 자료가 없어요'); }
            if (si.from === 0 && si.deg && si.deg < 150) { score -= 10; reasons.push(`등받이가 ${si.deg}도까지라 덜 눕혀져요`); }
        } else if (baby === 'sitter') {
            /* 앉기 시작해도 낮잠은 유모차에서 눕혀서 잔다 — 제조사가 밝힌 각도가 있을 때만.
               몇 개월부터 태우는지 모르면(웨건 둘 · 앱티카 · 찰리 · 플렉스 탭3) 조금 — 예전엔 웨건이 근거 없는 '등받이 고정' 으로 −30 이었다 */
            if (si.deg && si.deg < 160) { score -= 10; reasons.push(`낮잠 잘 때 덜 눕혀져요 (등받이 ${si.deg}도까지)`); }
            if (si.from === null) { score -= 10; reasons.push('몇 개월부터 태우는지 자료가 없어요'); }
        } else if ((baby === 'toddler' || baby === 'walker') && parent !== 'strong') {   // 336: 무거워도 괜찮다고 하셨으면 무게로 깎지 않는다
            if (baby === 'walker' && item.type !== '휴대용' && item.type !== '트라이크') {
                score -= 20; reasons.push(`두 돌이 지나면 가벼운 휴대용 하나면 돼요 (${kg}kg)`);
            } else if (baby === 'toddler' && kg > 8.5) {
                score -= (kg > 10 ? 30 : 10); reasons.push(`돌이 지나면 접어서 드는 일이 잦아요 (${kg}kg)`);
            }
        } else if (baby === 'giant' && si.maxKg && si.maxKg <= 15) {
            score -= 20; reasons.push(`큰 아기는 일찍 못 타요 (${si.maxKg}kg까지)`);
        } else if (baby === 'twins' && !item.expand.includes('⭕') && item.type !== '쌍둥이' && item.type !== '웨건') {
            score -= 60; reasons.push('두 아이를 같이 태울 수 없어요');
        }

        // 5. 🦴 부모 관절
        if (parent === 'joint' && item.specs.weight >= 9.0) {
            score -= 30; reasons.push(`손목에 무리가 갈 수 있어요 (${item.specs.weight}kg)`);
        } else if (parent === 'strong') {
            comfort();      // 무거워도 괜찮아요 · 승차감 먼저
        }

        // 결과 합산
        if (score === 100) reasons.push('고르신 조건에 다 맞아요');
        if (score < 0) score = 0;

        return { ...item, originalIndex: index, matchRate: score, matchReasons: reasons, ageOnly };
    });

    const activeFilters = Array.from(document.querySelectorAll('.stroller-filt-btn.active')).map(btn => btn.getAttribute('data-filter'));
    let cabinNear = null;   // 276: 기내 기준 안에 드는 것이 없을 때 대신 보여 줄 '가장 작게 접히는 셋'
    if (activeFilters.length > 0) {
        const passes = (item, skipCabin) => {
            const typeFilters = activeFilters.filter(f => f.startsWith('type-'));
            if (typeFilters.length > 0) {
                const matchesType = typeFilters.some(f => {
                    if (f === 'type-디럭스') return item.type === '디럭스';
                    if (f === 'type-절충형') return item.type === '절충형';
                    if (f === 'type-휴대용') return item.type === '휴대용';
                    if (f === 'type-쌍둥이') return item.type === '쌍둥이' || item.type === '웨건';
                    if (f === 'type-트라이크') return item.type === '트라이크';
                    return false;
                });
                if (!matchesType) return false;
            }
            if (activeFilters.includes('spec-autofold') && !item.specs.folding.includes('오토')) return false;
            if (!skipCabin && activeFilters.includes('spec-cabin') && !window.strollerCabin(item).ok) return false;
            if (activeFilters.includes('spec-light') && item.specs.weight > 6.5) return false;
            if (activeFilters.includes('spec-heavy') && item.specs.weight < 10) return false;
            if (activeFilters.includes('price-under50') && item.price > 500000) return false;
            if (activeFilters.includes('price-over100') && item.price < 1000000) return false;
            return true;
        };
        const before = processedData;
        processedData = before.filter(item => passes(item, false));
        /* 276: 국내 항공사 기내 기준(접은 세 변 합 115cm) 안에 드는 유모차가 지금 목록에 없다 (가장 작은 요요5 도 119cm).
                '기내 반입' 을 누르면 늘 빈 화면이었다 → 가장 작게 접히는 셋을 보여 주고, 넘으면 탑승구에서 맡긴다고 같이 적는다 */
        if (!processedData.length && activeFilters.includes('spec-cabin')) {
            cabinNear = before.filter(item => passes(item, true) && window.strollerCabin(item).known)
                .sort((a, b) => window.strollerCabin(a).sum - window.strollerCabin(b).sum).slice(0, 3);
            if (cabinNear.length) processedData = cabinNear;
        }
    }

    /* 앉기 시작한 뒤로는 점수가 같으면 가벼운 것부터 — 미는 사람 몸이 먼저 상한다 (정보 탭: '이 시기부터 무게가 제일 중요해져요') */
    /* 336: 무거워도 괜찮다고 하셨으면 가벼운 순으로 세우지 않는다. 쇼핑몰 위주면 같은 점수끼리 폭이 좁은 순 */
    if (isMatrixActive) processedData.sort((a, b) => (b.matchRate - a.matchRate)
        || (lightFirst && parent !== 'strong' ? a.specs.weight - b.specs.weight : 0)
        || (env === 'mall' ? (a.width || 99) - (b.width || 99) : 0));

    if(processedData.length === 0) { 
        topArea.innerHTML = `
            <div class="premium-empty-state" style="flex-direction:column; justify-content:center; padding: 32px 24px;">
                <div class="empty-text" style="text-align:center;">
                    <b>조건에 맞는 유모차가 없어요</b>
                    <span>고른 조건을 하나 빼 보세요.</span>
                </div>
                <button onclick="resetAll()" style="padding: 12px 24px; background: #7F77DD; color: #FFF; border: none; border-radius: 12px; font-weight: 800; font-size: 14px; cursor: pointer; box-shadow: 0 4px 12px rgba(127, 119, 221, 0.3);">
                    조건 모두 지우기
                </button>
            </div>`; 
        otherArea.innerHTML = ''; topTitle.style.display = 'none'; showMoreBtn.style.display = 'none'; return; 
    }

    window.__strollerRest = null;
    if (isMatrixActive && processedData.length > 3) {
        topTitle.style.display = 'flex'; showMoreBtn.style.display = 'block'; showMoreBtn.innerText = `나머지 ${processedData.length - 3}개 더 보기 ▾`; otherArea.style.display = 'none';
        topTitle.innerText = ageOnly ? ('지금 시기에 잘 맞는 3종' + (lightFirst ? ' · 가벼운 순' : '')) : '조건에 잘 맞는 3종';
        topArea.innerHTML = processedData.slice(0, 3).map(x => generateCardHtml(x)).join('');
        otherArea.innerHTML = processedData.slice(3).map(generateCardHtml).join('');
    } else if (processedData.length > 5) {
        topTitle.style.display = 'none'; otherArea.style.display = 'none'; otherArea.innerHTML = '';
        topArea.innerHTML = processedData.slice(0, 5).map(x => generateCardHtml(x)).join('');
        window.__strollerRest = processedData.slice(5);
        showMoreBtn.style.display = 'block'; showMoreBtn.innerText = `유모차 ${processedData.length - 5}개 더 보기 ▾`;
    } else {
        topTitle.style.display = 'none'; showMoreBtn.style.display = 'none'; otherArea.innerHTML = '';
        topArea.innerHTML = processedData.map(x => generateCardHtml(x)).join('');
    }

    if (cabinNear && cabinNear.length) {
        topArea.insertAdjacentHTML('afterbegin', `<div class="cabin-near-note"><b>국내 항공사 기내 기준(접은 세 변 합 115cm) 안에 드는 유모차는 목록에 없어요.</b> ` +
            `가장 작게 접히는 ${cabinNear.length}종을 보여 드려요. 기준을 넘으면 탑승구까지 밀고 가서 맡기면 돼요.</div>`);
    }

    setTimeout(() => { document.querySelectorAll('.meter-fill, .v-bar-fill').forEach(el => { const height = el.getAttribute('data-height'); if(height) el.style.height = height; const width = el.getAttribute('data-width'); if(width) el.style.width = width; }); }, 50);
}

// 🛠️ 수정된 필터 버튼 클릭 이벤트 (스크롤 모션 추가)
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('stroller-filt-btn')) { 
        const btn = e.target; 
        btn.classList.toggle('active'); 
        renderList(); 
       
    }
});

function scrollToResults() {
    const titleEl = document.getElementById('result-top-title');
    if (titleEl && titleEl.style.display !== 'none') {
        const y = titleEl.getBoundingClientRect().top + window.pageYOffset - 80;
        window.scrollTo({ top: y, behavior: 'smooth' });
    } else {
        const filterEl = document.querySelector('.filter-section');
        if (filterEl) {
            const y = filterEl.getBoundingClientRect().top + window.pageYOffset - 80;
            window.scrollTo({ top: y, behavior: 'smooth' });
        }
    }
}

function resetAll() {
    document.getElementById('mat-env').value = 'all';
    document.getElementById('mat-car').value = 'all';
    document.getElementById('mat-baby').value = 'all';
    document.getElementById('mat-parent').value = 'all';
    document.getElementById('mat-budget').value = 'all';

    document.querySelectorAll('.stroller-filt-btn').forEach(btn => btn.classList.remove('active'));
    window.history.replaceState({}, '', window.location.pathname);

    if(!isFavViewMode) renderList(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('scroll', () => {
    const upBtn = document.getElementById('scrollTopBtn');
    if (upBtn) {
        if (window.scrollY > 400) {
            upBtn.style.display = 'flex';
        } else {
            upBtn.style.display = 'none';
        }
    }
});

// 🚀 페이지 로드 시: 동기화(applyGlobalBabyProfile) 실행!
window.onload = () => {
    const sel1 = document.getElementById('vs-1'), sel2 = document.getElementById('vs-2');
    let opt = '<option value="">선택</option>';
    if (typeof strollerData !== 'undefined') { strollerData.forEach((s, i) => { opt += `<option value="${i}">${s.name}</option>`; }); }
    if(sel1) sel1.innerHTML = opt; if(sel2) sel2.innerHTML = opt;

    const urlParams = new URLSearchParams(window.location.search);
    if(urlParams.has('env')) document.getElementById('mat-env').value = urlParams.get('env');
    /* 278: 예전 주소의 차종(car=avante …)은 '차 트렁크' 로 — 차종 목록을 뺐다 */
    if(urlParams.has('car')) { let c = urlParams.get('car'); if (c !== 'flight' && c !== 'all') c = 'trunk'; document.getElementById('mat-car').value = c; }
    if(urlParams.has('baby')) document.getElementById('mat-baby').value = urlParams.get('baby');
    if(urlParams.has('parent')) document.getElementById('mat-parent').value = urlParams.get('parent');
    if(urlParams.has('budget')) document.getElementById('mat-budget').value = urlParams.get('budget');

    applyGlobalBabyProfile(); 
    renderList(false);
};

function trackClick(itemName, actionType) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'event': 'btn_click', 'click_type': actionType, 'item_name': itemName });
}

document.addEventListener('click', function(e) {
    if (e.target.classList.contains('buy-btn')) {
        const card = e.target.closest('.stroller-card');
        if (card) {
            const itemName = card.querySelector('div[style*="font-size:22px"]').innerText;
            trackClick(itemName, 'PURCHASE_CLICK');
        }
    }
});

/* showComingSoon('준비 중') · shareResult('페이지 주소 보내기') 는 어디서도 안 불러서 뺐다.
   둘 다 브라우저 기본 창(alert · prompt)을 띄우던 것이다. 보내기는 카드마다 있는 shareStroller 가 한다. */

// 🚀 카카오 SDK 초기화 (안전 보호막 장착)
try {
    if (typeof Kakao !== 'undefined' && !Kakao.isInitialized()) {
        Kakao.init('68bca10ddfe2ec67112b07eb9a08da2b');
    }
} catch (error) {
    console.warn("카카오 SDK 초기화 지연", error);
}

/* ⚠️ 화면 오른쪽 아래에 떠 있던 '짝꿍한테 보내기' 는 페이지 주소만 보냈다.
      받는 사람은 49종 목록을 처음부터 다시 훑어야 했고, 단추는 ↑ 단추와 겹쳐 카드 글씨를 가렸다.
      부부가 실제로 주고받는 말은 "이 유모차 어때?" 다. 그래서 카드마다 '보내기' 를 두고,
      링크를 열면 지금 조건 그대로 그 유모차 카드로 바로 간다 (?pick=이름).
      받는 사람이 짝꿍만은 아니라서(조부모·한부모) 단추에는 '보내기' 만 적는다. */
function shareStroller(name) {
    const item = (typeof strollerData !== 'undefined' ? strollerData : []).find(s => s.name === name);
    const url = new URL(window.location.href);
    url.searchParams.set('pick', name);
    const link = url.toString();
    const bits = item ? [item.type,
                         item.specs && item.specs.weight ? item.specs.weight + 'kg' : '',
                         Array.isArray(item.foldedDims) ? '접으면 ' + item.foldedDims.join('×') + 'cm' : '',
                         item.price ? '참고 가격 ' + item.price.toLocaleString() + '원' : ''].filter(Boolean).join(' · ') : '';
    if (typeof Kakao !== 'undefined' && Kakao.isInitialized()) {
        Kakao.Share.sendDefault({
            objectType: 'feed',
            content: {
                title: `이 유모차 어때? ${name}`,
                description: bits,
                imageUrl: 'https://happy-baby0303.github.io/icon-512.png',
                link: { mobileWebUrl: link, webUrl: link },
            },
            buttons: [{ title: '배냇함에서 보기', link: { mobileWebUrl: link, webUrl: link } }],
        });
        return;
    }
    const txt = `이 유모차 어때?\n${name}${bits ? '\n' + bits : ''}\n${link}`;
    /* 브라우저 기본 창(alert · prompt) 대신 말풍선 · 길게 눌러 복사하는 창 (shared/curatorui.js) */
    const sheet = () => window.showCopySheet(txt);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt)
            .then(() => window.showToast('복사했어요. 카톡에 붙여 넣어 보내세요.'))
            .catch(sheet);
    } else sheet();
}
window.shareStroller = shareStroller;

/* 보낸 링크(?pick=이름)를 열면 그 카드로 데려가서 잠깐 테두리를 칠한다. 한 번 가면 주소에서 뺀다. */
(function () {
    var pick = new URLSearchParams(location.search).get('pick');
    if (!pick) return;
    function go(tries) {
        var hit = [].slice.call(document.querySelectorAll('.stroller-card'))
            .filter(function (c) { return c.getAttribute('data-name') === pick; })[0];
        if (!hit && window.__strollerRest && window.__strollerRest.some(function (x) { return x.name === pick; })) {
            var mb = document.getElementById('show-more-btn'), oa = document.getElementById('result-other-area');
            if (mb && oa && !oa.innerHTML) mb.click();
            hit = [].slice.call(document.querySelectorAll('.stroller-card')).filter(function (c) { return c.getAttribute('data-name') === pick; })[0];
        }
        if (!hit) { if (tries > 0) setTimeout(function () { go(tries - 1); }, 400); return; }
        var mb = hit.querySelector('.stroller-more-btn');
        if (mb && mb.getAttribute('aria-expanded') !== 'true') toggleStrollerMore(mb, true);
        var other = document.getElementById('result-other-area');
        if (other && other.contains(hit) && getComputedStyle(other).display === 'none') {
            var more = document.getElementById('show-more-btn'); if (more) more.click();
        }
        setTimeout(function () {
            /* 위에 붙어 있는 머리(헤더·탭 막대)만큼 덜 내려가야 카드 이름이 가려지지 않는다 */
            var offOf = function () { var head = document.querySelector('.app-header'); return (head ? head.getBoundingClientRect().height : 0) + 12; };
            /* 느린 폰에서는 내려간 뒤에 화면이 되돌려지거나 카드가 밀려났다 — 몇 초 동안 제자리를 지킨다 (shared/curatorui.js) */
            var find = function () { return [].slice.call(document.querySelectorAll('.stroller-card')).filter(function (c) { return c.getAttribute('data-name') === pick; })[0] || hit; };
            if (typeof window.curLand === 'function') window.curLand(find, offOf);
            else window.scrollTo({ top: hit.getBoundingClientRect().top + window.scrollY - offOf(), behavior: 'smooth' });
            hit.style.transition = 'box-shadow .3s'; hit.style.boxShadow = '0 0 0 3px #7F77DD';
            setTimeout(function () { hit.style.boxShadow = ''; }, 2600);
        }, 120);
        try { var u = new URL(location.href); u.searchParams.delete('pick'); history.replaceState(history.state, '', u.toString()); } catch (e) {}
    }
    setTimeout(function () { go(8); }, 900);
})();


/* ⚠️ 헤더의 "유모차 49종" 이 글자로 박혀 있었다.
      data.js 에 한 종 더 넣는 날 같이 안 고치면 그대로 거짓말이 된다. */
(function () {
    function paintCount() {
        var b = document.getElementById("stroller-count-badge");
        if (!b) return;
        var list = (typeof strollerData !== "undefined" && strollerData) ? strollerData : null;
        if (list && list.length) b.textContent = "유모차 " + list.length + "종";
    }
    /* 타이머 없이 — 숫자가 바뀌면 글자 폭이 바뀐다. index.html 의 글자도 지금 수(38종)로 맞춰 둔다 (시험 t_cls44 가 견준다) */
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintCount);
    else paintCount();
})();
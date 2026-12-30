// ==========================================
// 🚘 배냇함 카시트 큐레이터 (carseat/app.js)
// 조건 점수 계산 · 카시트 카드 · 찜 · 카톡 공유
// ※ GitHub Pages 라 이 파일은 누구나 열어볼 수 있다. 주석도 화면 문구처럼 쓴다.
// ==========================================


// 🚀 카카오 SDK 초기화 (안전 보호막)
try {
    if (typeof Kakao !== 'undefined' && !Kakao.isInitialized()) {
        Kakao.init('68bca10ddfe2ec67112b07eb9a08da2b');
    }
} catch (e) {
    console.warn("카카오 SDK 초기화 지연", e);
}

// 버튼 끝 화살표. '〉' 글자는 글꼴마다 높이가 달라 줄이 어긋난다.
const CS_CHEVRON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-left:4px; flex-shrink:0;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
// 장착 방식 이름. 카드 제목엔 '장착 방식' 이라고 써놓고 정작 방식은 안 보여줬다.
/* isofix_belt — 주니어(부스터): 아이는 차 안전벨트로 매고, ISOFIX 는 있으면 의자를 붙잡아 둔다 (빌드 271) */
const CS_INSTALL = { isofix_leg: 'ISOFIX + 지지대(레그)', isofix_tether: 'ISOFIX + 탑테더(끈)', isofix_belt: '차\u00a0안전벨트로 매요 (ISOFIX가 있으면 같이 고정)', belt: '안전벨트' };
// '📏 40~105cm / ⚖️ 최대 19kg' → ['키 40~105cm', '몸무게 최대 19kg']
function csSpecParts(item) {
    return String(item.bodySpec || '').split('/').map(s => {
        let t = s.replace(/\uD83D\uDCCF|\u2696\uFE0F?/g, '').replace(/체중\s*:\s*/, '').trim();
        if (/cm/.test(t) && !/개월|세/.test(t)) t = '키 ' + t;
        else if (/kg/.test(t) && !/개월|세/.test(t)) {
            /* '⚖️ 18kg' · '체중: ~36kg' 이 '몸무게 18kg' · '몸무게 ~36kg' 으로 떠서 아기 몸무게처럼 읽혔다 */
            t = t.replace(/^~\s*/, '최대 ');
            if (/^\d+(\.\d+)?\s*kg$/.test(t)) t = '최대 ' + t;
            t = '몸무게 ' + t;
        }
        return t;
    }).filter(Boolean);
}

let isFavViewMode = false; 

// 아기 개월로 단계를 고르고, 맨 위 뱃지에 나이를 적는다
// 카시트는 법 · 안전 기준이라 이른둥이도 교정 나이가 아니라 태어난 날로 센다
function applyGlobalBabyProfile() {
    const birthStr = localStorage.getItem('tosil_startDate');
    const babyName = localStorage.getItem('tosil_babyName') || '우리 아기';
    /* 맨 위 뱃지 — 배 속 아기는 '출산 준비', 한 달 전은 '신생아 맞춤', 생일이 없으면 숨김 (shared/curatorui.js) */
    if (window.paintAgeBadge) window.paintAgeBadge(true);
    if(!birthStr) return; 
    
    const [y, m, d] = birthStr.split('-').map(Number);
    const birthDate = new Date(y, m - 1, d);
    const today = new Date();
    
    let months = (today.getFullYear() - birthDate.getFullYear()) * 12 + (today.getMonth() - birthDate.getMonth());
    if (today.getDate() < birthDate.getDate()) months--; // 아직 이번 달 생일이 안 지났으면 1개월 차감
    if (months < 0) months = 0;

    let ageFilter = 'all';
    if (months <= 11) ageFilter = 'newborn';
    else if (months <= 48) ageFilter = 'toddler';
    else ageFilter = 'junior';

    const ageSelect = document.getElementById('filter-age');
    if(ageSelect) ageSelect.value = ageFilter;

    const banner = document.getElementById('auto-sync-banner');
    if(banner) {
        banner.style.display = 'none'; 
    }

    if (!window.paintAgeBadge) document.querySelectorAll('.dynamic-age-badge').forEach(b => {
        b.innerText = `생후 ${months}개월 맞춤`;
    });
}

// 🚀 2. 찜하기 기능
function toggleFavorite(id) {
    let favorites = JSON.parse(localStorage.getItem('favCarseats')) || [];
    let isFav = false; 
    if(favorites.includes(id)) {
        favorites = favorites.filter(fav => fav !== id); 
        isFav = false;
    } else {
        favorites.push(id); 
        isFav = true;
    }
    localStorage.setItem('favCarseats', JSON.stringify(favorites));
    
    if (isFavViewMode) renderFavorites(); 
    else {
        const btn = document.getElementById(`fav-btn-${id}`);
        if (btn) {
            btn.innerHTML = isFav ? '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜 해제' : '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>찜하기';
            btn.style.background = isFav ? '#FFF2F2' : '#F6F2EC';
            btn.style.color = isFav ? '#E32636' : '#7A6F68';
            btn.style.borderColor = isFav ? '#FCA5A5' : '#EDE6DE';
        }
    }
}

function toggleFavView() {
    isFavViewMode = !isFavViewMode;
    const btn = document.getElementById('btn-show-fav');

    if (isFavViewMode) {
        btn.innerHTML = '← 전체 카시트로 돌아가기';
        btn.style.background = '#F6F2EC';
        btn.style.color = '#7A6F68';
        btn.style.borderColor = '#DCD3C8';
        renderFavorites();
    } else {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜한 카시트 모아보기';   // 빨간 알약 → 흰 바탕 (다른 큐레이터와 같게)
        btn.style.background = '#FFFFFF';
        btn.style.color = '#4A413C';
        btn.style.borderColor = '#EDE6DE';
        runCarseatEngine(); 
    }
}

function renderFavorites() {
    const resultArea = document.getElementById('carseat-result-area');
    const favorites = JSON.parse(localStorage.getItem('favCarseats')) || [];

    // 찜 목록에 지금 데이터에 없는 id 만 남아 있으면 '0개' 보관함이 떴다. 실제로 찾은 것 기준으로 본다.
    const favItems = carseatData.filter(item => favorites.includes(item.id));

    if (favItems.length === 0) {
        resultArea.innerHTML = `<div class="premium-empty-state" style="padding:40px; text-align:center; background:#FFF; border-radius:16px;"><div class="empty-text"><b>아직 찜한 카시트가 없어요</b><br><span style="font-size:13px; color:#A3958A;">마음에 드는 카시트에서 찜하기를 눌러보세요.</span></div></div>`;
        return;
    }

    let htmlOutput = `<div style="font-size: 16px; font-weight: 800; color: #4A413C; margin-bottom: 16px;"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜한 카시트 ${favItems.length}개</div>`;
    htmlOutput += favItems.map(item => generateReportHTML({ ...item, matchRate: null })).join('');
    resultArea.innerHTML = htmlOutput;
}

// 3. 카시트 카드
/* '사진 보기' — 이 제품 사진을 네이버 이미지 검색에서 본다.
   ⚠️ 큐레이터에 사진이 없어서 이름만 보고는 무엇인지 몰랐다. 그렇다고 쇼핑몰 · 제조사 사진을 가져오면 저작권 문제다.
      사진은 앱에 올리지 않고, 사진이 있는 곳으로 보내기만 한다 (링크) */
function photoLinkHtml(q) {
    const url = 'https://search.naver.com/search.naver?where=image&query=' + encodeURIComponent(q);
    return `<a href="${url}" target="_blank" rel="noopener" class="photo-link" style="display:inline-flex; align-items:center; gap:5px; margin-top:10px; padding:7px 12px 7px 10px; border-radius:999px; background:#F2F0FC; color:#6A61CE; font-size:12.5px; font-weight:800; text-decoration:none; white-space:nowrap;">` +
        `<svg width="16" height="16" aria-hidden="true" style="display:block; color:#6A61CE;"><use href="../shared/bn.svg#bn-photo"/></svg>사진 보기</a>`;
}

/* 337: 아직 기준이 안 되는 카시트 — 앞보기 전용(베르사픽스 76cm · 15개월 · 브이가드 9kg · 9개월 · 이지캐리2 12개월) · 주니어(100cm)가
        돌 무렵 아기의 '돌 이후' 칸에 그대로 떴다. 제조사 기준(bodySpec)의 최소 키 · 몸무게 · 개월과 성장 기록으로 (카시트는 실제 나이) */
function seatEarly(item) {
    if (!item.age || item.age.includes('newborn')) return '';
    const b = String(item.bodySpec || '');
    const cm = b.match(/(\d+)\s*~\s*\d+\s*cm/), kg = b.match(/(\d+)\s*~\s*\d+\s*kg/), mo = b.match(/(\d+)\s*개월\s*~/);
    const s = localStorage.getItem('tosil_startDate') || '', p = s.split('-').map(Number);
    let months = null;
    if (p.length === 3 && p[0]) {
        const bd = new Date(p[0], p[1] - 1, p[2]), t = new Date();
        months = (t.getFullYear() - bd.getFullYear()) * 12 + (t.getMonth() - bd.getMonth()) - (t.getDate() < bd.getDate() ? 1 : 0);
        if (bd > t) months = -1;   // 배 속 아기
    }
    let h = 0, w = 0, hAt = '', wAt = '';
    try {
        (JSON.parse(localStorage.getItem('tosil_growth_records')) || []).forEach(r => {
            const at = String((r && r.date) || '');
            if (Number(r.height) > 0 && at > hAt) { h = Number(r.height); hAt = at; }
            if (Number(r.weight) > 0 && at > wAt) { w = Number(r.weight); wAt = at; }
        });
    } catch (e) {}
    const short = (mo && months !== null && months < +mo[1]) || (cm && h && h < +cm[1]) || (kg && w && w < +kg[1]);
    if (!short) return '';
    const need = [cm ? cm[1] + 'cm' : '', kg ? kg[1] + 'kg' : '', mo ? mo[1] + '개월' : ''].filter(Boolean).join(' · ');
    const name = (typeof window.babyNm === 'function') ? window.babyNm('는') : '아기는';
    const now = [months !== null && months >= 0 ? months + '개월' : '', h ? Math.round(h) + 'cm' : '', w ? w + 'kg' : ''].filter(Boolean).join(' · ');   // 우리 카시트 카드와 같이 cm 는 반올림
    return `<div class="seat-early" style="background:#FFF2F2; border:1px solid #FCA5A5; padding:14px 15px; border-radius:14px; margin-bottom:16px; font-size:13px; font-weight:600; color:#7A6F68; line-height:1.7; word-break:keep-all;">` +
        `<b style="color:#C62828;">아직 이른 카시트예요.</b> 제조사 기준으로 <b>${need}부터</b>${item.age.includes('toddler') ? ' 앞보기로' : ''} 써요.` +
        (now ? ` ${name} 지금 ${now}${/(kg|개월)$/.test(now) ? '이에요' : '예요'}.` : '') + `</div>`;
}

function generateReportHTML(item) {
    const favorites = JSON.parse(localStorage.getItem('favCarseats')) || [];
    const isFav = favorites.includes(item.id);
    const heartIcon = isFav ? '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜 해제' : '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>찜하기';
    const heartColor = isFav ? '#FFF2F2' : '#F6F2EC';
    const heartText = isFav ? '#E32636' : '#7A6F68';
    const heartBorder = isFav ? '#FCA5A5' : '#EDE6DE';

    let scoreHtml = "";
    let aiReportHtml = '';

    if (item.matchRate !== null && !isFavViewMode && item.matchRate !== undefined) {
        let titleColor, bgColor, borderColor, titleText;
        
        if (item.matchRate === 100) {
            titleColor = '#7F77DD'; bgColor = '#FBF8F3'; borderColor = '#EDE6DE'; titleText = window.__seatOnlyAge ? '지금 개월수에 맞아요' : '고르신 조건에 다 맞아요';
        } else if (item.matchRate >= 80) {
            titleColor = '#059669'; bgColor = '#FBF8F3'; borderColor = '#EDE6DE'; titleText = '거의 맞아요';
        } else if (item.matchRate >= 50) {
            titleColor = '#F59E0B'; bgColor = '#FBF8F3'; borderColor = '#EDE6DE'; titleText = '안 맞는 조건이 있어요';
        } else {
            titleColor = '#E32636'; bgColor = '#FBF8F3'; borderColor = '#EDE6DE'; titleText = '잘 안 맞아요';
        }

        scoreHtml = `<div style="text-align: right; line-height: 1.1;"><div style="font-size: 22px; font-weight: 900; color: ${titleColor}; letter-spacing: -0.5px;">${item.matchRate}%</div><div style="font-size: 11px; font-weight: 800; color: #A3958A; margin-top: 4px;">조건에 맞음</div></div>`;

        // 다 맞으면 제목이 곧 이유라 목록을 안 붙인다. 안 맞는 이유 앞 🚨 는 응급처럼 보여서 뺐다.
        let reasonLi = item.matchRate === 100
            ? ''
            : item.matchReasons.map(r => `<li style="margin-bottom:4px; color:#7A6F68;">${r}</li>`).join('');

        aiReportHtml = `
            <div style="background:${bgColor}; border:1px solid ${borderColor}; padding:16px; border-radius:14px; margin-bottom:16px;">
                <h4 style="color:${titleColor}; margin:0${reasonLi ? ' 0 10px 0' : ''}; font-size:14px; font-weight:800;">${titleText}</h4>
                ${reasonLi ? `<ul style="margin:0; padding-left:20px; font-size:13px; color:#7A6F68; line-height:1.5; font-weight: 600;">${reasonLi}</ul>` : ''}
            </div>`;
    }

    /* 인증 · 시험 줄.
       ⚠️ 예전엔 ADAC 을 받은 제품이면 점수와 상관없이 '(좋음 등급)' 을 한 번 더 붙였고,
          미참여 제품에도 초록 체크(✅)를 달아 좋은 뜻처럼 보였다. '(2025년 기준)' 도 확인한 적 없는 연도였다.
          데이터에 있는 값만 적는다. */
    const certLines = [];
    if (item.safety.includes('isize')) certLines.push('i-Size(R129) 인증');
    if (item.safety.includes('kc')) certLines.push('KC 안전인증');
    const adacJoined = !item.specs.adacScore.includes('미참여');
    const adacText = adacJoined ? `ADAC 점수 ${item.specs.adacScore}` : 'ADAC 시험 결과 없음';   // 280: ADAC 는 직접 사서 시험한다 — '미참여' 가 아니다
    /* 부스터는 'ISOFIX 가 없는 차' 로도 찾히게 belt 를 같이 갖는다. 카드에는 같은 말이 두 번 안 나오게.
       하네스로 쓰다가 주니어가 되면 차 안전벨트로 바뀌는 제품(베르사픽스)은 '주니어 때는' 이라고 붙인다.
       '차 / 안전벨트' 로 줄이 갈리지 않게 붙임 띄어쓰기(\u00a0) */
    const ins = item.install || [];
    const harness = ins.some(k => k === 'isofix_leg' || k === 'isofix_tether');
    const installText = ins.filter(k => !(k === 'belt' && ins.includes('isofix_belt')))
        .map(k => (k === 'isofix_belt' && harness) ? '주니어 때는 차\u00a0안전벨트' : (CS_INSTALL[k] || k)).join(' · ');

    const isOfficial = (item.reportUrl && item.reportUrl !== "#" && item.reportUrl.trim() !== "");
    const labelText = isOfficial ? "ADAC 시험 결과 원문 보기" : "ADAC 시험 결과 찾아보기";
    const targetUrl = isOfficial ? item.reportUrl : `https://www.google.com/search?q=ADAC+${encodeURIComponent(item.brand)}+${encodeURIComponent(item.name)}`;
    // 시험을 안 받은 제품에 '결과 찾아보기' 를 달면 없는 결과를 찾게 된다
    const reportBtn = adacJoined ? `<a href="${targetUrl}" target="_blank" style="display:inline-block; margin-top:8px; font-size:12px; color:#7F77DD; text-decoration:underline; font-weight:700;">${labelText}</a>` : '';
        
    /* ⚠️ 여기 쿠팡 파트너스 링크(수수료)가 있었다 — data.js 의 쿠팡 딥링크, 없으면 파트너스 코드를 붙인 쿠팡 검색.
          배냇함은 어디서 사라고 하지 않는다. 값을 견주는 곳(네이버 쇼핑 가격비교)만 잇는다. 수수료 없음 */
    const buyUrl = `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(item.brand + ' ' + item.name)}`;

    /* '해외 직구' 안내는 해외 브랜드에만 단다. ⚠️ 순성 · 다이치 같은 국내 브랜드 카드에도 매번 붙어서
          열네 장에 같은 말이 열네 번 나왔다. */
    const csAbroad = /^(조이|뉴나|맥시코시|브라이텍스|스토케|싸이벡스)/.test(String(item.brand || ''));
    const csGuard = csAbroad ? `
           <div class="buy-note" style="font-size: 11.5px; color: #A3958A; font-weight: 600; text-align: center; margin-top: 10px; line-height: 1.5; word-break: keep-all;">
               ※ 해외 직구 카시트는 KC 인증 표시가 없을 수 있어요. 국내 정식 수입품인지 확인하세요.
           </div>` : '';

    // 구매 버튼. '최저가' 는 입증할 수 없는 말이라 쓰지 않는다.
    /* 279: 단종된 카시트(item.gone)는 사러 가는 단추를 달지 않는다 — '공식 스토어에서 보기' 가 안 파는 제품의 첫 화면으로 갔다 */
    let purchaseBtn = item.gone ? '' : item.purchasePlatform === 'coupang' 
        ? `<div style="margin-top: 24px;">
               <a href="${buyUrl}" target="_blank" rel="noopener" class="buy-btn shop" style="display: flex; justify-content: center; align-items: center; width: 100%; margin-top: 0; background: #4A413C; color: #FFF; border: 1px solid #4A413C; box-shadow: 0 4px 14px rgba(0,0,0,0.1); font-size: 15px; padding: 18px 0; border-radius: 14px; font-weight: 900; text-decoration: none; transition: 0.2s;">
                   가격 비교해 보기${CS_CHEVRON}
               </a>
           </div>${csGuard}`
        : `<div style="margin-top: 24px;">
               <a href="${item.linkUrl}" target="_blank" class="buy-btn official" style="display: flex; justify-content: center; align-items: center; width: 100%; margin-top: 0; background: #FBF8F3; color: #4A413C; border: 1px solid #DCD3C8; font-size: 15px; padding: 18px 0; border-radius: 14px; font-weight: 900; text-decoration: none; transition: 0.2s;">
                   공식 스토어에서 보기${CS_CHEVRON}
               </a>
           </div>`;

    const techSpecHTML = item.specs.sideProtection ? `· <b>기술:</b> ${item.specs.sideProtection}<br>` : ``;

    const specBadges = csSpecParts(item).map(t => `<span style="background: #F6F2EC; color: #7A6F68; font-size: 11.5px; font-weight: 700; padding: 6px 10px; border-radius: 8px; white-space: nowrap;">${t}</span>`).join('');

    return `
        <div class="report-card" id="card-${item.id}" style="border-top: 4px solid ${isFavViewMode ? '#E32636' : 'transparent'};">
            
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; gap: 12px;">
                <div style="flex: 1; min-width: 0;">
                    <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 16px;">
                        ${specBadges}
                    </div>
                    <div style="font-size:22px; font-weight:900; letter-spacing:-0.5px; color:#4A413C; word-break:keep-all; line-height:1.4;">
                        <span style="color:#A3958A; font-weight:800;">${item.brand}</span> ${item.name}
                    </div>
                    ${item.gone ? `<div class="cs-gone-note">${item.gone}</div>` : ''}
                    ${photoLinkHtml(item.brand + ' ' + item.name + ' 카시트')}
                </div>
                
                <div style="display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0;">
                    <button id="fav-btn-${item.id}" onclick="toggleFavorite('${item.id}')" style="background:${heartColor}; color:${heartText}; border:1px solid ${heartBorder}; padding:8px 12px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer; transition:0.2s; white-space:nowrap;">
                        ${heartIcon}
                    </button>
                </div>
            </div>
            
            ${seatEarly(item)}${aiReportHtml}

            <div style="background: #FBF8F3; padding: 16px; border-radius: 14px; border: 1px solid #EDE6DE; margin-bottom: 16px;">
                <div style="font-weight: 800; color: #4A413C; margin-bottom: 8px;">인증 · 장착 방식</div>
                <div style="font-size: 13.5px; line-height: 1.6; color: #7A6F68; font-weight: 600;">
                    ${certLines.map(t => `· ${t}<br>`).join('')}
                    · ${adacText}<br>
                    · <b>장착:</b> ${installText}<br>
                    · <b>특징:</b> ${item.specs.reboundStopper}<br>
                    ${techSpecHTML}${reportBtn}
                </div>
            </div>

            <div class="insight-box" style="background: #FBF8F3; padding: 16px; border-radius: 14px; border: 1px solid #EDE6DE; margin-bottom: 16px;">
                <div style="font-size: 13px; font-weight: 800; color: #4A413C; margin-bottom: 6px;">이 카시트는요</div>
                <div style="font-size: 13.5px; color: #7A6F68; line-height: 1.5; font-weight: 600; word-break: keep-all;">${item.desc}</div>
            </div>

            ${purchaseBtn}

            <button onclick="shareToHusband('${item.id}')" style="display:block; width:100%; background:#FBF8F3; border:1px solid #EDE6DE; color:#7A6F68; padding:16px; border-radius:14px; font-weight:800; font-size:14px; text-align:center; transition:0.2s; margin-top:16px; cursor:pointer;">
                ${window.sendLabel ? window.sendLabel('이 카시트') : '이 카시트 보내기'}
            </button>

            <div id="own-btn-${item.id}">${ownSeatCta(item.id)}</div>

        </div>
    `;
}

// ----------------------------------------------------
// 4. 조건 점수 계산 (안 맞는 조건마다 감점)
// ----------------------------------------------------
function runCarseatEngine() {
    if (isFavViewMode) return; 

    const age = document.getElementById('filter-age').value;
    const carSize = document.getElementById('filter-car').value;
    const install = document.getElementById('filter-install').value; 
    const safety = document.getElementById('filter-safety').value;
    
    const warningBanner = document.getElementById('vehicle-warning-banner');
    
    /* 280: 차 크기는 점수에 넣지 않는다. 카시트마다 맞는 차를 적은 carSize · compactOk 는 확인한 자료가 아니었고,
            '카니발처럼 바닥에 수납함이 있는 자리' 도 카니발에 수납함이 있다는 자료를 못 찾았다 (그런데 지지대 카시트를 50점 깎았다).
            차 크기를 고르면 맞는지 확인할 곳만 알려 준다 */
    const CAR_NOTE = {
        compact: ['작은 차는 앞좌석 공간부터 보세요', '뒤보기 카시트는 앞좌석 공간을 차지해요. 우리 차에 맞는지는 차종마다 달라서 점수에 넣지 않았어요. <b>매장에서 우리 차에 달아 보거나</b> 제조사 차종 호환 목록을 확인하세요.'],
        sedan: ['우리 차에 맞는지는 차종마다 달라요', '그래서 점수에 넣지 않았어요. 제조사 차종 호환 목록이나 매장에서 <b>우리 차에 맞는지</b> 확인하세요.'],
        suv: ['우리 차에 맞는지는 차종마다 달라요', '그래서 점수에 넣지 않았어요. 제조사 차종 호환 목록이나 매장에서 <b>우리 차에 맞는지</b> 확인하세요.'],
        carnival: ['바닥에 수납함이 있는지 먼저 보세요', '승합차 · 대형 SUV는 뒷좌석 바닥에 수납함이 있는 차가 있어요. 있으면 <b>뚜껑 위에 지지대(레그)를 세우지 마세요.</b> 큰 충돌 때 뚜껑이 부서질 수 있다고 차 · 카시트 설명서에 나와요.']
    };
    if (warningBanner && CAR_NOTE[carSize]) {
        const cn = CAR_NOTE[carSize], warn = carSize === 'carnival';
        warningBanner.innerHTML = `<div class="car-note${warn ? ' warn' : ''}"><div class="car-note-t">${cn[0]}</div><div class="car-note-d">${cn[1]}</div></div>`;
        warningBanner.style.display = 'block';
    } else if (warningBanner) {
        warningBanner.style.display = 'none';
    }

    const resultArea = document.getElementById('carseat-result-area');
    const isFilterActive = (age !== 'all' || install !== 'all' || safety !== 'all');   // 280: 차 크기는 점수에 안 넣는다
    window.__seatOnlyAge = (age !== 'all' && install === 'all' && safety === 'all');

    let processedData = carseatData.map(item => {
        if (!isFilterActive) return { ...item, matchRate: null, matchReasons: [] };

        let score = 100;
        let reasons = [];

        // 🚨 1. 👶 연령 & 장착 방식 (안 맞으면 목록에서 뺀다)
        if (age !== 'all' && !item.age.includes(age)) return null; 
        if (install !== 'all' && !item.install.includes(install)) return null; 

        // 3. 🛡️ 안전 인증
        if (safety !== 'all' && !item.safety.includes(safety)) { 
            score -= 20; reasons.push('고르신 안전 인증이 없어요'); 
        }

        // 4. 차 크기 — 280: 점수에서 뺐다 (위 CAR_NOTE). carSize · compactOk 는 확인한 자료가 아니었다

        if(score < 0) score = 0;
        if(score === 100) reasons.push('고르신 조건에 다 맞아요');

        return { ...item, matchRate: score, matchReasons: reasons };
    }).filter(Boolean);

    /* 279: 단종된 카시트(item.gone)는 점수와 상관없이 맨 뒤로 — 맞는 조건은 그대로 맞다고 말하고, 단종은 이름 밑에 적는다 */
    if (isFilterActive) processedData.sort((a, b) => ((a.gone ? 1 : 0) - (b.gone ? 1 : 0)) || (b.matchRate - a.matchRate));

    if (processedData.length === 0 || (isFilterActive && processedData[0].matchRate < 50)) {
        resultArea.innerHTML = `<div class="premium-empty-state"><div class="empty-text"><b>고르신 조건을 다 맞추는 카시트가 없어요</b><span>장착 방식이나 인증 조건을 하나 풀어보세요.</span></div><button onclick="resetFilters()" style="margin-top:16px; padding:13px 22px; background:#4A413C; color:#FFF; border:none; border-radius:12px; font-weight:800; font-size:14px; cursor:pointer;">조건 지우기</button></div>`;
        return;
    }

    let htmlOutput = `<div style="font-size: 16px; font-weight: 800; color: #4A413C; margin-bottom: 16px;">${window.__seatOnlyAge ? '지금 개월수에 맞는 카시트' : (isFilterActive ? '조건에 맞는 카시트' : '카시트 전체')}</div>`;
    
    let top3Results = processedData.slice(0, 3); 
    let otherResults = processedData.slice(3); 
    
    htmlOutput += top3Results.map(item => generateReportHTML(item)).join('');

    if (otherResults.length > 0) {
        htmlOutput += `
            <button id="carseat-show-more-btn" onclick="toggleCarseatOthers()" style="display: block; width: 100%; padding: 16px; margin-top: 8px; margin-bottom: 24px; background: #FFFFFF; border: 1px solid #DCD3C8; border-radius: 14px; font-size: 14px; font-weight: 700; color: #7A6F68; cursor: pointer;">
                나머지 ${otherResults.length}개 더 보기 ▾
            </button>
            <div id="carseat-other-area" style="display:none; flex-direction: column;">
                ${otherResults.map(item => generateReportHTML(item)).join('')}
            </div>
        `;
    }
    resultArea.innerHTML = htmlOutput;

    /* ⚠️ 여기서 첫 번째 흰 카드로 스크롤했다. 월령이 자동으로 들어가 있어서 페이지를 열 때마다
          화면이 혼자 내려갔고, 조건을 하나 바꿀 때마다 맨 위 '어떤 상황' 카드로 튀었다. 뺀다.
          (상황 칸을 누르면 carseatguide.js 가 결과로 데려간다) */
}

function toggleCarseatOthers() {
    const otherArea = document.getElementById('carseat-other-area');
    const btn = document.getElementById('carseat-show-more-btn');
    const n = otherArea.children.length;   // 접었다 펴도 개수가 남게
    if (otherArea.style.display === 'none') {
        otherArea.style.display = 'flex';
        btn.innerText = '접기 ▴';
    } else {
        otherArea.style.display = 'none';
        btn.innerText = `나머지 ${n}개 더 보기 ▾`;
        // 접을 때 버튼 자리로 눈을 데려온다
        btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function resetFilters() {
    document.querySelectorAll('.matrix-panel select').forEach(select => {
        if (select.value !== 'all') select.value = 'all';
    });
    // 아기 월령은 '고른 조건' 이 아니라 사실이다. 같이 지우면 월령에 안 맞는 카시트까지 섞여 나온다.
    applyGlobalBabyProfile();
    if (!isFavViewMode) runCarseatEngine();
}

/* 누구한테 보내나 — 엄마 폰이면 남편, 아빠 폰이면 아내 (테스터 문의: "남편한테 보내기 · 아내한테 보내기").
   ⚠️ 그 밖(할머니 · 시터)은 '여보한테 이 카시트 보내기' 였다. 젖병 · 유모차 · 장난감과 같은 shared/curatorui.js sendLabel 로
      — 받는 사람 없이 '이 카시트 보내기'. */

/* ⚠️ 테스터 문의: "카시트는 검색하면 끝이라 그 기능을 더 안 쓴다".
      고른 다음 3년(어깨끈 · 키 한계 · 겨울 패딩)을 챙기는 '우리 카시트' 가 있는데, 고르기 카드에서 거기로 가는 길이 없었다.
      카드마다 '이 카시트 쓰고 있어요' 를 두고, 누르면 우리 카시트로 적고 바로 그 카드로 간다 (carseatown.js). */
function ownSeatCta(id) {
    const mine = typeof window.isMySeat === 'function' && window.isMySeat(id);
    if (mine) {
        return `<div onclick="window.showMySeat && window.showMySeat()" style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; gap:10px; padding:15px 16px; border-radius:14px; background:#EFEDFB; border:1px solid #DDD9F5; cursor:pointer;">
                <span style="font-size:13.5px; font-weight:900; color:#6A61CE;">✓ 우리 카시트예요</span>
                <span style="font-size:12.5px; font-weight:800; color:#6A61CE; white-space:nowrap;">쓰면서 챙길 것 ›</span>
            </div>`;
    }
    return `<button onclick="window.registerMySeat && window.registerMySeat('${id}')" style="display:block; width:100%; margin-top:10px; background:#FFFFFF; border:1.5px dashed #DCD3C8; color:#4A413C; padding:15px; border-radius:14px; font-weight:900; font-size:14px; cursor:pointer;">이 카시트 쓰고 있어요</button>
        <div style="margin-top:7px; font-size:11.5px; font-weight:600; color:#A3958A; text-align:center; line-height:1.6; word-break:keep-all;">적어 두면 어깨끈 맞출 때 · 키 한계가 다가올 때 먼저 알려 드려요</div>`;
}
window.refreshCarseatCards = function () {
    document.querySelectorAll('[id^="own-btn-"]').forEach(el => { el.innerHTML = ownSeatCta(el.id.slice(8)); });
};

/* ⚠️ 예전 메시지: "여보, 이 카시트 어때? …" + "배냇함에서 골라봤어." + 페이지 주소.
      받는 사람이 늘 '여보' 는 아니고(할머니 · 시터 폰에서도 보낸다), 받은 사람은 14종 목록을 처음부터 다시 훑어야 했다.
      젖병 · 유모차 · 장난감과 같게 — 무엇인지와, 열면 그 카시트 카드로 바로 가는 링크(?pick=번호)만 보낸다.
      공유는 쿠팡 주소가 아니라 이 화면 주소로 보낸다 (카톡 공유 링크는 카카오 개발자 콘솔에 등록한 도메인만 열린다).
      복사가 막힌 폰에서 뜨던 브라우저 기본 창(prompt)은 길게 눌러 복사하는 창으로. */
function shareToHusband(id) {
    const item = carseatData.find(d => d.id === id);
    if(!item) return;
    const url = new URL(window.location.href);
    url.hash = '';
    url.searchParams.set('pick', item.id);
    const link = url.toString();
    const title = `${item.brand} ${item.name}`;
    const bits = csSpecParts(item).join(' · ');

    if (typeof Kakao === 'undefined' || !Kakao.isInitialized()) {
        const txt = `이 카시트 어때?\n${title}${bits ? '\n' + bits : ''}\n${link}`;
        const sheet = () => (typeof window.showCopySheet === 'function' ? window.showCopySheet(txt) : null);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt)
                .then(() => alert('복사했어요. 카톡에 붙여 넣어 보내세요.'))
                .catch(sheet);
        } else sheet();
        return;
    }

    Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
            title: `이 카시트 어때? ${title}`,
            description: bits,
            imageUrl: 'https://happy-baby0303.github.io/icon-512.png',
            link: { mobileWebUrl: link, webUrl: link },
        },
        buttons: [
            { title: '배냇함에서 보기', link: { mobileWebUrl: link, webUrl: link } }
        ],
    });
}

/* 보낸 링크(?pick=번호)를 열면 '카시트 고르기' 탭의 그 카드로 데려가 잠깐 테두리를 칠한다. 한 번 가면 주소에서 뺀다.
   4등부터는 '나머지 N개 더 보기' 안에 접혀 있어서 먼저 펼친다.
   ⚠️ 지금 아기 개월수에 안 맞는 카시트는 목록에 없을 수 있다 — 그때는 조건을 풀어 전체에서 찾는다. */
(function () {
    let id = null;
    try { id = new URLSearchParams(location.search).get('pick'); } catch (e) {}
    if (!id) return;
    function go(tries) {
        try { if (typeof window.switchCarseatTab === 'function') window.switchCarseatTab('pick'); } catch (e) {}
        let hit = document.getElementById('card-' + id);
        if (!hit && tries === 3 && typeof resetFilters === 'function') {
            try {
                document.querySelectorAll('.matrix-panel select').forEach(sel => { sel.value = 'all'; });
                if (!isFavViewMode) runCarseatEngine();
            } catch (e) {}
            hit = document.getElementById('card-' + id);
        }
        if (!hit) { if (tries > 0) setTimeout(() => go(tries - 1), 400); return; }
        const other = document.getElementById('carseat-other-area');
        if (other && other.contains(hit) && other.style.display === 'none' && typeof toggleCarseatOthers === 'function') toggleCarseatOthers();
        setTimeout(() => {
            const offOf = () => { const head = document.querySelector('.app-header'); return (head ? head.getBoundingClientRect().height : 0) + 12; };
            /* 느린 폰에서는 내려간 뒤에 카드가 밀려났다 — 몇 초 동안 제자리를 지킨다 (shared/curatorui.js) */
            if (typeof window.curLand === 'function') window.curLand(() => document.getElementById('card-' + id) || hit, offOf);
            else window.scrollTo({ top: hit.getBoundingClientRect().top + window.scrollY - offOf(), behavior: 'smooth' });
            hit.style.transition = 'box-shadow .3s'; hit.style.boxShadow = '0 0 0 3px #7F77DD';
            setTimeout(() => { hit.style.boxShadow = ''; }, 2600);
        }, 200);
        try { const u = new URL(location.href); u.searchParams.delete('pick'); history.replaceState(history.state, '', u.toString()); } catch (e) {}
    }
    setTimeout(() => go(8), 900);
})();

document.querySelectorAll('.matrix-panel select').forEach(select => {
    select.addEventListener('change', runCarseatEngine);
});

window.onload = () => { 
    applyGlobalBabyProfile(); 
    runCarseatEngine(); 
    /* ⚠️ 헤더의 '카시트 14종' 이 글자로(앞에 탭 문자까지) 박혀 있었다. 다른 큐레이터처럼 목록에서 센다. */
    try {
        const badge = document.getElementById('carseat-count-badge');
        if (badge && typeof carseatData !== 'undefined' && carseatData.length) badge.textContent = '카시트 ' + carseatData.length + '종';
    } catch (e) {}
};

// 장착 방식 안내 창 열기 · 닫기
window.openInstallGuide = function() { document.getElementById('install-guide-modal').style.display = 'flex'; };
window.closeInstallGuide = function() { document.getElementById('install-guide-modal').style.display = 'none'; };
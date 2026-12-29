// ==========================================
// 🩺 배냇함 이유식 큐레이터 (food/app.js)
// ※ GitHub Pages 라 이 파일은 누구나 열어볼 수 있다. 주석도 화면 문구처럼 쓴다.
// (메인 글로벌 연동 + 찜 보관함 + 크로스셀링 통합)
// ==========================================

let isFavViewMode = false;

// 아기 개월로 단계 · 농도를 고르고, 맨 위 뱃지에 나이와 단계를 적는다
function applyGlobalBabyProfile() {
    const birthStr = window.BabyAge ? window.BabyAge.key() : localStorage.getItem('tosil_startDate');   // 이른둥이는 교정 나이로 (shared/babyage.js)
    const babyName = localStorage.getItem('tosil_babyName') || '우리 아기';
    if (window.paintAgeBadge) window.paintAgeBadge(false);   // 생일이 없으면 뱃지를 숨긴다 (아래에서 단계를 붙여 다시 적는다)
    if(!birthStr) return;

    // 달력으로 센 개월 — 그달 생일이 아직 안 지났으면 한 달 덜
    const [by, bm, bd] = birthStr.split('-').map(Number);
    const birthDate = new Date(by, bm - 1, bd);
    const today = new Date();

    let months = (today.getFullYear() - birthDate.getFullYear()) * 12
               + (today.getMonth() - birthDate.getMonth());
    if (today.getDate() < birthDate.getDate()) months--;
    if (months < 0) months = 0;

    // 이유식 단계
    let ageFilter = '', ageText = '';
    if (months < 4) { ageFilter = 'early'; ageText = '이유식 준비기'; }
    else if (months <= 6) { ageFilter = 'early'; ageText = '이유식 초기'; }
    else if (months <= 9) { ageFilter = 'mid'; ageText = '이유식 중기'; }
    else if (months <= 11) { ageFilter = 'late'; ageText = '이유식 후기'; }
    else {
        ageFilter = 'done';
        /* 15개월부터는 '유아식' — 본 앱 큐레이터 칸('유아식 (싱겁게 반찬)') 과 같은 경계. 아기 정보 '지금 먹는 것' 을
           유아식으로 적은 집도. ⚠️ 30개월 아이에게도 '이유식 완료기' 라고 적었다 (빌드 270). 레시피는 그대로 완료기 것 */
        ageText = (months >= 15 || /유아식/.test(localStorage.getItem('tosil_feedingStage') || '')) ? '유아식' : '이유식 완료기';
    }

    const foodAge = document.getElementById('food-age');
    if(foodAge) foodAge.value = ageFilter;

    /* ⚠️ 계량 계산기를 열면 중기 · 후기 아기에게도 '10배죽 (주르륵)' 이 먼저 골라져 있었다.
          레시피와 같은 단계 농도로 (초기 10배죽 · 중기 7배죽 · 후기부터 진밥 3배죽). 사람이 바꾼 뒤에는 안 건드린다 */
    const ratioSel = document.getElementById('food-ratio-type');
    if (ratioSel && !ratioSel.dataset.touched) {
        ratioSel.value = ({ early: '10', mid: '7', late: '3', done: '3' })[ageFilter] || '10';
        ratioSel.addEventListener('change', function () { ratioSel.dataset.touched = '1'; }, { once: true });
    }

    const banner = document.getElementById('auto-sync-banner');
    if(banner) banner.style.display = 'none';

    /* 맨 위 뱃지 — '생후 7개월 · 이유식 중기'. 배 속 아기는 '출산 준비', 한 달 전은 '신생아 · 이유식 준비기'
       ('생후 0개월 · 이유식 준비기' 로 나왔다 — shared/curatorui.js paintAgeBadge) */
    if (window.paintAgeBadge) window.paintAgeBadge(false, ageText);
    else document.querySelectorAll('.dynamic-age-badge').forEach(b => {
        b.innerText = `${window.BabyAge ? window.BabyAge.pre('생후 ') : '생후 '}${months}개월 · ${ageText}`;
    });

    /* 제목 아래 한 줄 — 시작 전(배 속 · 3개월 전)과 유아식에는 '새 재료는 하나씩, 사흘씩' 이 맞지 않는다 (빌드 270) */
    const sub = document.getElementById('food-hero-sub');
    if (sub) {
        const unborn = typeof window.curatorAgeText === 'function' && window.curatorAgeText() === '출산 준비';
        sub.textContent = (unborn || months < 4) ? '지금은 미리 둘러보는 때예요'
                        : ageText === '유아식' ? '간은 싱겁게, 어른 밥으로 조금씩 옮겨 가요'
                        : '새 재료는 하나씩, 사흘씩 지켜봐요';
    }
}

// 찜하기 (하트 누르기)
function toggleFavorite(id) {
    let favorites = JSON.parse(localStorage.getItem('favFoods')) || [];
    let isFav = false; 

    if(favorites.includes(id)) {
        favorites = favorites.filter(fav => fav !== id); 
        isFav = false;
    } else {
        favorites.push(id); 
        isFav = true;
    }
    localStorage.setItem('favFoods', JSON.stringify(favorites));
    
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

// 찜 보관함 보기 · 돌아오기
function toggleFavView() {
    isFavViewMode = !isFavViewMode;
    const btn = document.getElementById('btn-show-fav');
    
    // 보관함 모드일 때 매트릭스와 검색창 숨기기
    // ⚠️ 첫 번째 matrix-panel 은 미음 카드다. 찜 보기에서 숨길 건 '안심 식단 고르기' 칸
    const matrixPanel = document.getElementById('food-filter-panel') || document.querySelector('.matrix-panel');
    const searchBox = document.querySelector('.search-box');

    if (isFavViewMode) {
        btn.innerHTML = '← 추천 식단으로 돌아가기';
        btn.style.background = '#F6F2EC';
        btn.style.color = '#7A6F68';
        btn.style.borderColor = '#DCD3C8';
        if(matrixPanel) matrixPanel.style.display = 'none';
        if(searchBox) searchBox.style.display = 'none';
        renderFavorites();
    } else {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜한 식단 모아보기';
        btn.style.background = '#FFFFFF';
        btn.style.color = '#4A413C';
        btn.style.borderColor = '#EDE6DE';
        if(matrixPanel) matrixPanel.style.display = 'block';
        if(searchBox) searchBox.style.display = 'block';
        runFoodEngine(); 
    }
}

function renderFavorites() {
    const resultArea = document.getElementById('food-result-area');
    const favorites = JSON.parse(localStorage.getItem('favFoods')) || [];

    if (favorites.length === 0) {
        resultArea.innerHTML = `<div class="premium-empty-state"><div class="empty-icon"><svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true" style="display:block; margin:0 auto; color:#C9BFB4;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg></div><div class="empty-text"><b>아직 찜한 식단이 없어요</b><span>마음에 드는 레시피에서 찜하기를 눌러 보세요.</span></div></div>`;
        return;
    }

    // 이유식은 데이터에 고유 id가 없을 수 있으므로 name을 고유 식별자로 사용합니다.
    let favItems = babyFoodData.filter(item => favorites.includes(item.name));
    
    let htmlOutput = `<div style="font-size: 16px; font-weight: 800; color: #4A413C; margin-bottom: 16px;"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜한 식단 ${favItems.length}개</div>`;
    htmlOutput += favItems.map(item => generateCardHTML(item)).join('');
    resultArea.innerHTML = htmlOutput;
}


// 🚦 1. 이 재료, 먹여도 될까요? (식재료 신호등)
//   ⚠️ 예전엔 여기 '👩‍⚕️ 영양학 팩트체크 · 주의궁합' 이 붙었다.
//      "시금치와 두부는 결석을 만들어 절대 피해야 해요" 같은 민간 속설이었고,
//      반대 방향으로 찾을 때는 다른 재료의 이유를 그대로 붙여서
//      '소고기 + 두부 → 두부와 해조류는 같이 쓰기 좋은 조합이에요' 처럼 엉뚱한 말이 나왔다.
//      이제는 확실한 것만: 언제부터 · 어떻게 손질 · 같이 쓰기 좋은 재료 · 이 재료가 들어간 레시피.
//   ⚠️ '완두콩 넣은 레시피가 안 떠요' 라는 문의 — 재료도 레시피도 없었다. 둘 다 채웠고,
//      여기서 바로 그 재료가 들어간 레시피로 건너갈 수 있게 했다.
const FOOD_STAGE = { early: "초기(4~6개월)부터", mid: "중기(7~9개월)부터", late: "후기(10~11개월)부터", done: "돌 지나서" };
const FOOD_STAGE_SHORT = { early: "초기", mid: "중기", late: "후기", done: "완료기" };
const FOOD_STAGE_ORDER = { early: 0, mid: 1, late: 2, done: 3 };
const FOOD_SHOW = { "계란흰자": "달걀", "계란노른자": "달걀노른자" };   // 칩에 보일 이름
const FOOD_TONE = {
    red:    { dot: "#D9534F", ink: "#B42318", bg: "#FFF5F3", line: "#F6CFC8", label: "돌 전엔 안 줘요" },
    yellow: { dot: "#E0A100", ink: "#8A5A00", bg: "#FFF9EC", line: "#F3DFA8", label: "조심해서 시작해요" },
    green:  { dot: "#3BA776", ink: "#1F7A52", bg: "#F3FAF6", line: "#C9E8D7", label: "편하게 시작해요" }
};

function foodEsc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// onclick="..." 안에 넣을 글자
function foodArg(s) { return foodEsc("'" + String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'"); }

// 받침 있으면 '은', 없으면 '는'
function foodEunNeun(w) {
    const c = String(w || "").charCodeAt(String(w || "").length - 1);
    return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? "은" : "는";
}
// 받침 있으면 '이', 없으면 '가'
function foodIga(w) {
    const c = String(w || "").charCodeAt(String(w || "").length - 1);
    return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? "이" : "가";
}

/* 검색 — 이름이 딱 맞는 것 > 다른 이름(키워드)이 딱 맞는 것 > 이름으로 시작 > 이름에 들어 있음 > 키워드 일부
   점수가 같으면 편하게 시작하는 재료(초록)가 먼저 ('고기' → 돼지고기가 아니라 소고기) */
function foodSearch(query) {
    const q = String(query || "").replace(/\s+/g, "");
    if (!q) return [];
    const scored = [];
    ingredientDB.forEach((item, idx) => {
        const name = item.name.replace(/\s+/g, "");
        const kws = item.keywords || [];
        let sc = 0;
        if (name === q) sc = 100;
        else if (kws.indexOf(q) > -1) sc = 90;
        else if (name.indexOf(q) === 0) sc = 80;
        else if (name.indexOf(q) > -1) sc = 60;
        if (sc < 50) kws.forEach(k => {
            if (k.indexOf(q) === 0) sc = Math.max(sc, 40);
            else if (q.length >= 2 && k.indexOf(q) > -1) sc = Math.max(sc, 30);
        });
        if (!sc && q.length >= 2 && q.indexOf(name) > -1) sc = 20;   // '소고기안심' → 소고기
        if (sc) scored.push({ item, sc, idx });
    });
    const tone = { green: 0, yellow: 1, red: 2 };
    scored.sort((a, b) => b.sc - a.sc || (tone[a.item.status] - tone[b.item.status]) || a.idx - b.idx);
    foodSearch.lastScores = scored.map(x => x.sc);
    return scored.map(x => x.item);
}

/* 레시피를 찾을 말 — 이름과, 다른 재료와 헷갈리지 않는 키워드만
   ('안심' 은 닭안심에도 있고 '콩' 은 완두콩에도 있어서 빼야 한다) */
let _foodTermsCache = null;
function foodRecipeTerms(item) {
    if (!_foodTermsCache) {
        _foodTermsCache = new Map();
        const all = [];
        ingredientDB.forEach(i => { all.push([i, i.name]); (i.keywords || []).forEach(k => all.push([i, k])); });
        ingredientDB.forEach(i => {
            const terms = [i.name.replace(/·.*/, "")];
            (i.keywords || []).forEach(k => {
                if (k.length < 2) return;
                const clash = all.some(([o, w]) => o !== i && w !== k && w.indexOf(k) > -1);
                if (!clash && terms.indexOf(k) < 0) terms.push(k);
            });
            _foodTermsCache.set(i.name, terms);
        });
    }
    return _foodTermsCache.get(item.name) || [item.name];
}
/* ⚠️ 글자 안에 들어 있기만 하면 찾아서 '감(과일)이 들어간 레시피 19' 가 전부 감자 레시피였다.
      '배' → 배추 · 양배추, '마' → 고구마 · 토마토 · 전복 1마리, '수수' → 옥수수, '현미' → 현미유,
      '배추' → 양배추, '무' → 무염버터 · 무첨가 · 무른 밥, '밀가루' → 오트밀가루.
      그 자리가 더 긴 다른 재료 이름의 한 조각이거나, 재료가 아닌 말의 한 조각이면 세지 않는다.
      재료 이름을 딱 알 때(owner)만 이렇게 본다 — '고기' 같은 뭉뚱그린 말은 예전처럼 글자로 찾는다. */
const FOOD_NOT_ING = ["무염", "무첨가", "무조미", "무가당", "무설탕", "무른", "불고기감", "마리", "마파"];
const FOOD_EXTRA_WORDS = { "오트밀가루": "오트밀", "감자전분": "감자", "고구마전분": "고구마", "알배기배추": "배추", "들깨가루": "들깨" };
let _foodWords = null;
function foodWords() {
    if (_foodWords) return _foodWords;
    _foodWords = [];
    ingredientDB.forEach(i => [i.name].concat(i.keywords || []).forEach(w => {
        const k = String(w || "").replace(/\s+/g, "");
        if (k.length >= 2) _foodWords.push([k, i.name]);
    }));
    Object.keys(FOOD_EXTRA_WORDS).forEach(w => _foodWords.push([w, FOOD_EXTRA_WORDS[w]]));
    FOOD_NOT_ING.forEach(w => _foodWords.push([w, null]));
    return _foodWords;
}
// 적은 말이 재료 이름 그대로면 그 재료 (아니면 null — 글자로 찾는다)
function foodNameOwner(word) {
    const w = String(word || "").replace(/\s+/g, "");
    const hit = ingredientDB.find(i => i.name.replace(/\s+/g, "") === w);
    return hit ? hit.name : null;
}
function foodHas(text, w, owner) {
    if (!owner) return text.indexOf(w) > -1;
    const longer = foodWords().filter(x => x[0].length > w.length && x[0].indexOf(w) > -1 && x[1] !== owner);
    let k = text.indexOf(w);
    while (k > -1) {
        const at = k;
        const covered = longer.some(x => {
            let j = x[0].indexOf(w);
            while (j > -1) {
                if (at - j >= 0 && text.substr(at - j, x[0].length) === x[0]) return true;
                j = x[0].indexOf(w, j + 1);
            }
            return false;
        });
        if (!covered) return true;
        k = text.indexOf(w, k + 1);
    }
    return false;
}
function foodRecipesWith(item) {
    const terms = foodRecipeTerms(item);
    const out = [];
    babyFoodData.forEach(r => {
        const text = r.name + " " + r.ingredients;
        const t = terms.find(w => foodHas(text, w, item.name));
        if (t) out.push({ r, term: t });
    });
    return out;
}

function foodPairsOf(item) {
    const out = [];
    (typeof pairDB !== "undefined" ? pairDB : []).forEach(p => {
        if (p.a === item.name) out.push({ names: p.with, why: p.why });
        else if (p.with.indexOf(item.name) > -1) out.push({ names: [p.a], why: p.why });
    });
    return out;
}

function foodNowStage() {
    const el = document.getElementById('food-age');
    return (el && el.value) || 'early';
}

function foodIngredientCard(found) {
    const tone = FOOD_TONE[found.status] || FOOD_TONE.green;
    const when = found.fromText || (found.from ? FOOD_STAGE[found.from] : "");
    const now = foodNowStage();
    const early = found.status !== "red" && found.from && FOOD_STAGE_ORDER[found.from] > FOOD_STAGE_ORDER[now];
    let html = `
        <div style="background:${tone.bg}; border:1px solid ${tone.line}; padding:16px 16px 15px; border-radius:16px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                    <span style="width:11px; height:11px; border-radius:50%; background:${tone.dot}; flex-shrink:0;"></span>
                    <span style="font-weight:900; font-size:17px; color:#4A413C; word-break:keep-all;">${foodEsc(FOOD_SHOW[found.name] || found.name)}</span>
                </div>
                <span style="flex-shrink:0; font-size:12px; font-weight:800; color:${tone.ink}; background:#FFFFFF; border:1px solid ${tone.line}; padding:5px 9px; border-radius:999px;">${foodEsc(found.label || tone.label)}</span>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 8px;">
                ${when ? `<span style="font-size:12.5px; font-weight:800; color:#4A413C; background:#FFFFFF; border:1px solid #EDE6DE; padding:4px 9px; border-radius:8px;">${foodEsc(when)}</span>` : ''}
                ${found.why ? `<span style="font-size:12.5px; font-weight:800; color:${tone.ink}; background:#FFFFFF; border:1px solid ${tone.line}; padding:4px 9px; border-radius:8px;">${foodEsc(found.why)} 주의</span>` : ''}
            </div>
            <div style="font-size:14px; color:#6F645D; line-height:1.65; font-weight:600; word-break:keep-all;">${foodEsc(found.desc)}</div>
            ${early ? `<div style="margin-top:10px; font-size:12.5px; font-weight:700; color:#8A7F76;">지금(${FOOD_STAGE_SHORT[now]})은 조금 이른 재료예요.</div>` : ''}
        </div>`;

    const pairs = foodPairsOf(found);
    if (pairs.length) {
        html += `<div style="margin-top:18px;">
            <div style="font-size:14.5px; font-weight:900; color:#4A413C; margin-bottom:10px;">같이 쓰기 좋은 재료</div>` +
            pairs.slice(0, 5).map(p => `
            <div style="padding:11px 13px; border:1px solid #EDE6DE; background:#FFFFFF; border-radius:12px; margin-bottom:7px;">
                <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:5px;">
                    ${p.names.map(n => `<span onclick="foodLookup(${foodArg(n)})" style="cursor:pointer; font-size:13px; font-weight:800; color:#5B53B8; background:#F0EEFB; padding:3px 9px; border-radius:7px;">${foodEsc(FOOD_SHOW[n] || n)}</span>`).join('')}
                </div>
                <div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.55; word-break:keep-all;">${foodEsc(p.why)}</div>
            </div>`).join('') + `</div>`;
    }

    const list = foodRecipesWith(found);
    if (list.length && found.status !== "red") {
        list.sort((a, b) => {
            const da = Math.abs(FOOD_STAGE_ORDER[a.r.age] - FOOD_STAGE_ORDER[now]) + (FOOD_STAGE_ORDER[a.r.age] > FOOD_STAGE_ORDER[now] ? 0.5 : 0);
            const db = Math.abs(FOOD_STAGE_ORDER[b.r.age] - FOOD_STAGE_ORDER[now]) + (FOOD_STAGE_ORDER[b.r.age] > FOOD_STAGE_ORDER[now] ? 0.5 : 0);
            return da - db;
        });
        const shown = list.slice(0, 6);
        html += `<div style="margin-top:18px;">
            <div style="font-size:14.5px; font-weight:900; color:#4A413C; margin-bottom:10px;">${foodEsc(FOOD_SHOW[found.name] || found.name)}${foodIga(FOOD_SHOW[found.name] || found.name)} 들어간 레시피 <span style="color:#7F77DD;">${list.length}</span></div>` +
            shown.map(x => `
            <div onclick="foodGoRecipe(${foodArg(x.r.name)}, ${foodArg(x.term)})" style="cursor:pointer; display:flex; align-items:center; gap:10px; padding:12px 13px; border:1px solid #EDE6DE; background:#FFFFFF; border-radius:12px; margin-bottom:7px;">
                <span style="flex-shrink:0; font-size:11.5px; font-weight:800; color:${x.r.age === now ? '#FFFFFF' : '#7A6F68'}; background:${x.r.age === now ? '#7F77DD' : '#F6F2EC'}; padding:3px 8px; border-radius:6px;">${FOOD_STAGE_SHORT[x.r.age]}</span>
                <span style="flex:1; min-width:0; font-size:14px; font-weight:800; color:#4A413C; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${foodEsc(x.r.name)}</span>
                <span style="flex-shrink:0; color:#B5AAA0; font-size:13px; font-weight:800;">›</span>
            </div>`).join('') +
            (list.length > shown.length ? `<div onclick="foodGoRecipe('', ${foodArg(list[0].term)})" style="cursor:pointer; text-align:center; font-size:13px; font-weight:800; color:#7F77DD; padding:8px 0 2px;">레시피 탭에서 ${list.length}개 다 보기 ›</div>` : '') +
            `</div>`;
    }
    return html;
}

function checkIngredient() {
    const input = document.getElementById('ingredient-search');
    const query = (input ? input.value : '').trim();
    const resultArea = document.getElementById('traffic-light-result');
    if (!resultArea) return;

    if (!query) {
        resultArea.style.display = 'none';
        resultArea.innerHTML = '';
        return;
    }

    const hits = foodSearch(query);
    resultArea.style.display = 'block';
    if (!hits.length) {
        resultArea.innerHTML = `<div style="padding:16px; font-size:14px; color:#8A7F76; font-weight:600; line-height:1.65; text-align:center; background:#FAF7F2; border:1px solid #EDE6DE; border-radius:14px; word-break:keep-all;">
            아직 정리하지 않은 재료예요.<br>처음 주는 재료는 아침에 조금만 먹여 보고 사흘 동안 지켜봐 주세요.</div>`;
        return;
    }
    let html = foodIngredientCard(hits[0]);
    // 다른 결과 — 첫 결과가 이름으로 딱 맞으면, 키워드 일부만 겹치는 것('꿀' → 꿀고구마)은 보이지 않는다
    const sc = foodSearch.lastScores || [];
    const others = hits.slice(1).filter((h, i) => sc[0] >= 80 ? sc[i + 1] >= 55 : sc[i + 1] >= 30);
    if (others.length) {
        html += `<div style="margin-top:14px; display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
            <span style="font-size:12.5px; font-weight:700; color:#A3958A;">다른 결과</span>` +
            others.slice(0, 5).map(h => `<span onclick="foodLookup(${foodArg(h.name)})" style="cursor:pointer; font-size:12.5px; font-weight:800; color:#4A413C; background:#FFFFFF; border:1px solid #EDE6DE; padding:5px 10px; border-radius:999px;">${foodEsc(h.name)}</span>`).join('') +
            `</div>`;
    }
    resultArea.innerHTML = html;
}

// 결과 안의 재료 이름을 누르면 그 재료로 다시 찾는다
window.foodLookup = function (name) {
    const input = document.getElementById('ingredient-search');
    if (input) input.value = name;
    checkIngredient();
    const box = document.getElementById('traffic-light-result');
    if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// 레시피를 누르면 레시피 탭으로 — 그 재료가 들어간 것만 보이게 하고, 누른 레시피로 내려간다
window.foodGoRecipe = function (recipeName, term) {
    const r = recipeName ? babyFoodData.find(x => x.name === recipeName) : null;
    if (typeof window.foodTabGo === 'function') window.foodTabGo('recipe');
    setTimeout(function () {
        if (typeof isFavViewMode !== 'undefined' && isFavViewMode && typeof toggleFavView === 'function') toggleFavView();
        const age = document.getElementById('food-age');
        if (age && r) age.value = r.age;
        const goal = document.getElementById('food-goal');
        if (goal) goal.value = 'all';
        const fridge = document.getElementById('fridge-search');
        if (fridge) fridge.value = term || '';
        runFoodEngine();
        if (!r) return;
        setTimeout(function () {
            const cards = document.querySelectorAll('[data-recipe]');
            let card = null;
            cards.forEach(function (c) { if (!card && c.getAttribute('data-recipe') === r.name) card = c; });
            if (!card) return;
            const more = document.getElementById('food-other-area');
            if (more && more.contains(card) && more.style.display === 'none' && typeof toggleFoodOthers === 'function') toggleFoodOthers();
            card.scrollIntoView({ behavior: 'smooth', block: 'start' });
            card.style.transition = 'box-shadow 0.4s';
            card.style.boxShadow = '0 0 0 3px rgba(127,119,221,0.35)';
            setTimeout(function () { card.style.boxShadow = ''; }, 1600);
        }, 350);
    }, 120);
};

// 레시피 카드
// 조리 순서 한 줄을 화면용으로 다듬는다. '(안전)' 은 짧은 '주의' 표시로 (요리 모드와 같은 말).
function foodStepHTML(step) {
    return String(step || '')
        .replace(/\(안전\)\s*/g, '<b style="color:#B42318;">주의</b> ');
}
/* 332: 물 양 — 레시피 150개 중 94개에 물 양이 없었다 (소고기 미음도 '계산된 총 물양을 맞춰요' 라고만).
        계량 계산기 · 미음 만들기와 같은 셈으로 적는다: 쌀가루는 배죽 × 2 (가루 무게의 스무 배가 10배죽) · 불린 쌀은 배죽.
        진밥 · 밥으로 하는 것, 이미 물 양이 적힌 것은 그대로 */
function foodWater(item) {
    const ing = String(item.ingredients || ''), tex = String(item.texture || '');
    if (/(물|육수|채수|분유|우유)[^,]*?\d+\s*ml/.test(ing)) return 0;
    const ratio = Number((tex.match(/(\d+)\s*배/) || [])[1]) || 0;
    if (!ratio) return 0;
    let flour = 0, raw = 0, m;
    const fr = /(쌀가루|오트밀가루)[^,\d]*(\d+)\s*g/g;
    while ((m = fr.exec(ing))) flour += Number(m[2]);
    const rr = /불린\s*(쌀|퀴노아)[^,\d]*(\d+)\s*g/g;
    while ((m = rr.exec(ing))) raw += Number(m[2]);
    const w = flour * ratio * 2 + raw * ratio;
    return w ? Math.round(w / 10) * 10 : 0;
}
/* 333: 조리 순서를 화면에 낼 때 빠진 것을 채운다 (데이터는 그대로 · 카드 미리보기와 따라 만들기가 같이 쓴다)
        · 죽 레시피 다수가 쌀가루를 물에 푸는 단계 없이 '센 불에 끓어오르면…' 만 있었다 → 끓이기 앞에 물 양을 넣어
        · 'A/B' 빗금 → 'A · B'
        · 죽은 끝에 식혀서 먹이고 남은 건 1회분씩 얼리기 (질병관리청: 얼린 이유식은 1주일 안에) */
window.foodSteps = function (r) {
    let steps = ((r && Array.isArray(r.recipe)) ? r.recipe : []).map(s => String(s).replace(/^\s*\d+\.\s*/, ''));
    const all = steps.join(' ');
    const water = foodWater(r);
    if (water && !/쌀가루|쌀|오트밀/.test(all)) {
        const grain = (String(r.ingredients || '').match(/[^,]*(쌀가루|불린\s*쌀|오트밀가루)[^,]*/) || [''])[0]
            .replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
        const add = '냄비에 ' + (grain ? grain + '을' : '쌀가루를') + ' 찬물(또는 고기 삶은 물) ' + water + 'ml에 덩어리 없이 풀고, 손질한 재료를 넣어요.';
        const i = steps.findIndex(s => /끓/.test(s));
        if (i > -1) steps.splice(i, 0, add);
        else steps.push(add, '센 불에 올려 끓어오르면 가장 약한 불로 줄여 10~15분, 바닥이 눋지 않게 저으며 끓여요.');
    }
    steps = steps.map(s => s.replace(/([가-힣])\/(?=[가-힣])/g, '$1 · '));
    if (/배/.test(String(r && r.texture || '')) && !/식혀|소분|얼려|냉동|큐브/.test(all)) {
        steps.push('한 김 식혀서 먹이고, 남은 건 1회분씩 나눠 바로 얼려요. 얼린 건 1주 안에 먹여요.');
    }
    return steps.map((s, i) => (i + 1) + '. ' + s);
};
/* extra — 카드 이름 바로 밑에 끼울 한 줄 (냉장고에 있는 재료 · 없는 재료 · 처음 먹는 재료 — fridge.js) */
function generateCardHTML(item, extra) {
    const water = foodWater(item);
    const itemId = item.name;
    const favorites = JSON.parse(localStorage.getItem('favFoods')) || [];
    const isFav = favorites.includes(itemId);
    const heartIcon = isFav ? '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="#E5484D" stroke="#E5484D" stroke-width="2.2" stroke-linejoin="round"/></svg>찜 해제' : '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px; margin-right:4px;"><path d="M12 20.3s-7.6-4.7-7.6-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.7c0 5.7-7.6 10.4-7.6 10.4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>찜하기';
    const heartColor = isFav ? '#FFF2F2' : '#F6F2EC';
    const heartText = isFav ? '#E32636' : '#7A6F68';
    const heartBorder = isFav ? '#FCA5A5' : '#EDE6DE';

    return `
        <div class="stroller-card" data-recipe="${foodEsc(item.name)}" style="border-top: 4px solid ${isFavViewMode ? '#E32636' : 'transparent'}; margin-bottom: 24px; padding: 28px 24px; background:#FFF; border-radius:24px; box-shadow:0 4px 16px rgba(0,0,0,0.04); border:1px solid #F7F3ED;">
            
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 20px; gap: 12px;">
                <div style="flex: 1; min-width: 0;">
                    <div style="font-size:22px; font-weight:900; letter-spacing:-0.5px; color:#4A413C; word-break:keep-all; line-height:1.4;">
                        ${item.name}
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; gap: 10px;">
                    <button id="fav-btn-${itemId}" onclick="toggleFavorite('${itemId}')" style="background:${heartColor}; color:${heartText}; border:1px solid ${heartBorder}; padding:8px 12px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer; transition:0.2s; white-space:nowrap;">
                        ${heartIcon}
                    </button>
                </div>
            </div>
            
            ${extra || ''}
            <div style="font-size: 13.5px; color: #7A6F68; margin-bottom: 20px; font-weight: 600; line-height: 1.5;">${item.desc}</div>
            
            <div style="background: #FBF8F3; padding: 16px; border-radius: 14px; border: 1px solid #EDE6DE; margin-bottom: 16px;">
                <div style="font-size: 13.5px; color: #7A6F68; line-height: 1.6; font-weight: 600;">
                    <span style="display:block; margin-bottom:6px;"><b>입자:</b> ${item.texture}</span>
                    <span style="display:block;"><b>필요 재료:</b> ${item.ingredients}${water ? `, <b style="color:#4A413C;">물(육수) ${water}ml</b>` : ''}</span>
                </div>
                ${water ? `<div style="font-size:11.5px; color:#A3958A; font-weight:700; line-height:1.55; margin-top:8px; word-break:keep-all;">물 양은 계량 계산기와 같은 셈이에요. 다 끓이고 되직하면 물을 조금 더, 묽으면 1~2분 더 끓여요.</div>` : ''}
            </div>

            <button onclick="openCookingMode('${item.name}')" style="display:flex; justify-content:center; align-items:center; gap:8px; width:100%; background:#4A413C; color:#FFFFFF; border:none; padding:18px 16px; border-radius:14px; font-weight:900; font-size:15px; cursor:pointer; box-shadow: 0 4px 14px rgba(0,0,0,0.1); margin-bottom: 16px; transition: 0.2s;">
                따라 만들기<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-left:4px; flex-shrink:0;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            
            <div class="recipe-box" style="background: #FFF; border: 1px solid #EDE6DE; padding: 16px; border-radius: 14px; margin-bottom:16px;">
                <div style="font-weight: 800; font-size: 13.5px; color: #4A413C; margin-bottom: 8px;">조리 순서 미리보기</div>
                <ul style="margin: 0; padding-left: 0; list-style: none; font-size: 13px; color: #7A6F68; line-height: 1.6;">
                    ${window.foodSteps(item).map(step => `<li style="margin-bottom:6px;">${foodStepHTML(step)}</li>`).join('')}
                </ul>
            </div>

            <button onclick="shareToHusband('${item.name}', '${item.ingredients}')" style="display:block; width:100%; background:#FFFFFF; border:1px solid #EDE6DE; color:#7A6F68; padding:15px; border-radius:14px; font-weight:800; font-size:14.5px; text-align:center; transition:0.2s; cursor:pointer;">
                ${typeof window.shopSendLabel === 'function' ? window.shopSendLabel() : '여보한테 장 볼 거 보내기'}
            </button>
        </div>
    `;
}

// 🩺 기존 기능 2: 안심 이유식 매칭 엔진 (미니멀리즘 + 깜빡임 완벽 해결 버전)
function runFoodEngine() {
    if (isFavViewMode) return;

    const age = document.getElementById('food-age').value;
    const goal = document.getElementById('food-goal').value;
    /* 282: '요즘 고민' 을 고르면 무엇을 보여 주는지 한 줄. 효능을 약속하지 않고, 언제 소아과에 가야 하는지 적는다
            (변비 — NHS: 섬유질 · 물 / 퀘벡 공중보건원: 오래가거나 피가 섞이거나 체중이 안 늘면 진료) */
    const goalNote = document.getElementById('food-goal-note');
    if (goalNote) {
        const GOAL_NOTE = {
            iron: '소고기·닭고기·달걀노른자·두부·시금치처럼 <b>철분이 든 재료</b>를 넣은 메뉴예요.',
            poop: '채소·과일·오트밀처럼 <b>섬유질이 든 재료</b>를 넣은 메뉴예요. 물도 같이 챙겨 주세요. 며칠째 응가를 못 하거나 피가 섞여 나오면 소아과로 가세요.',
            weight: '고기·생선·감자·단호박·아보카도처럼 <b>든든한 재료</b>를 넣은 메뉴예요. 체중이 잘 늘지 않으면 소아과에서 성장 곡선부터 봐 주세요.'
        };
        goalNote.innerHTML = GOAL_NOTE[goal] || '';
        goalNote.style.display = GOAL_NOTE[goal] ? 'block' : 'none';
    }
    const fridgeInput = document.getElementById('fridge-search').value.trim();
    
    // 오직 알레르기 직접 입력창의 글씨만 읽어옵니다!
    const customAllergyInput = document.getElementById('custom-allergy-search');
    const customAllergies = customAllergyInput && customAllergyInput.value.trim() !== '' ? customAllergyInput.value.split(/[\s,]+/).filter(i => i !== '') : [];

    const resultArea = document.getElementById('food-result-area');

    if (!age) {
        resultArea.innerHTML = `<div class="premium-empty-state"><div class="empty-icon">🥄</div><div class="empty-text"><b>아기 월령을 골라 주세요.</b></div></div>`;
        return;
    }

    /* 283: 달력에 '반응 있었어요' 로 적은 재료가 든 레시피는 뺀다 — 같은 무리까지 (shared/foodfamily.js).
            재료 기록을 반응으로 바꿀 때 '레시피 추천에서 빠져요' 라고 해 놓고 레시피 탭은 빼지 않았다 */
    const FF = window.FoodFamily || null;
    const failedFoods = FF ? FF.failed() : [];
    const cutBy = [];
    let failedCut = 0;

    let filtered = babyFoodData.filter(item => {
        if (item.age !== age) return false;
        if (goal !== 'all' && item.goal !== goal) return false;
        
        // 1. ✨ 알레르기 철벽 차단 (스마트 한영 매핑 로직)
        if (customAllergies.length > 0) {
            // 엄마들이 자주 입력하는 한글 알레르기 키워드를 영어 DB(allergens)와 매핑
            /* ⚠️ 부모가 적은 말을 레시피 재료명과 맞춰보는 사전이다.
                  여기 없는 말은 '이름에 들어있나 / 재료에 들어있나' 로만 걸러진다.
                  그래서 표기가 다르면 통째로 새어나간다.

                      "소고기" 라고 적음  →  소고기 레시피가 걸러짐        ✅
                      "쇠고기" 라고 적음  →  120개가 그대로 추천됨         🔴

                  부모는 둘 중 뭘 적든 같은 뜻으로 쓴다.
                  알레르기 있는 아기에게 그 재료가 든 레시피를 추천하는 건
                  이 앱에서 제일 위험한 실수다.

                  같은 것을 다르게 부르는 말을 채워 넣는다.
                  ⚠️ 새 재료를 넣을 때 여기도 같이 채울 것. */
            const SAME_AS = {
                "쇠고기": "소고기", "한우": "소고기", "소": "소고기",
                "닭": "닭고기", "닭가슴살": "닭고기", "계육": "닭고기",
                "돼지": "돼지고기", "돈육": "돼지고기",
                "달걀흰자": "흰자", "계란흰자": "흰자",
                "방울토마토": "토마토", "대추토마토": "토마토",
                "참깨": "깨", "들깨": "깨", "참기름": "깨", "들기름": "깨",
                "감자전분": "감자", "고구마전분": "고구마",
                "찹쌀가루": "찹쌀", "쌀가루": "쌀",
                "브로컬리": "브로콜리", "부로콜리": "브로콜리",
                "단호박": "호박", "애호박": "호박",
                // ⚠️ 완두콩은 대두가 아니다. 예전엔 '완두' 를 적으면 두부·콩나물 레시피까지 빠졌다
                "그린피스": "완두콩", "완두": "완두콩",
                "알배추": "배추", "초당옥수수": "옥수수", "스위트콘": "옥수수",
                "무청": "시래기", "흑임자": "깨", "노각": "오이"
            };

            const allergyDictionary = {
        '계란': 'egg', '달걀': 'egg', '흰자': 'egg', '노른자': 'egg', '메추리알': 'egg',
        '우유': 'dairy', '치즈': 'dairy', '유제품': 'dairy', '요거트': 'dairy',
        '요구르트': 'dairy', '버터': 'dairy', '생크림': 'dairy', '분유': 'dairy',
        '밀가루': 'flour', '밀': 'flour', '면': 'flour', '빵': 'flour', '국수': 'flour',
        '파스타': 'flour', '소면': 'flour', '오트밀': 'flour', '귀리': 'flour',
        '콩': 'soy', '대두': 'soy', '두부': 'soy', '된장': 'soy', '간장': 'soy',
        '두유': 'soy', '순두부': 'soy', '콩나물': 'soy', '서리태': 'soy', '검은콩': 'soy',
        '새우': 'shellfish', '게': 'shellfish', '갑각류': 'shellfish', '꽃게': 'shellfish',
        '조개': 'shellfish', '바지락': 'shellfish', '전복': 'shellfish', '굴': 'shellfish',
        '오징어': 'shellfish', '문어': 'shellfish', '낙지': 'shellfish',
        '생선': 'seafood', '해산물': 'seafood', '대구': 'seafood', '대구살': 'seafood',
        '가자미': 'seafood', '연어': 'seafood', '광어': 'seafood', '고등어': 'seafood',
        '참치': 'seafood', '멸치': 'seafood', '멸치육수': 'seafood', '황태': 'seafood',
        '북어': 'seafood', '미역': 'seafood', '다시마': 'seafood', '흰살생선': 'seafood',
        '땅콩': 'peanut', '견과': 'peanut', '견과류': 'peanut', '호두': 'peanut',
        '잣': 'peanut', '아몬드': 'peanut', '캐슈': 'peanut', '피스타치오': 'peanut'
    };

            const hasCustomAllergy = customAllergies.some(customItem => {
                const word = String(customItem || "").trim();
                if (!word) return false;

                /* 같은 뜻의 다른 이름까지 같이 본다.
                   "쇠고기" 로 적어도 "소고기" 레시피가 걸러지도록. */
                const words = [word];
                if (SAME_AS[word]) words.push(SAME_AS[word]);
                Object.keys(SAME_AS).forEach(k => {
                    if (SAME_AS[k] === word && words.indexOf(k) === -1) words.push(k);
                });

                const mappedEng = allergyDictionary[word] || allergyDictionary[SAME_AS[word]];

                return words.some(w =>
                           item.name.includes(w) ||
                           item.ingredients.includes(w)
                       ) ||
                       (mappedEng && item.allergens && item.allergens.includes(mappedEng));
            });
            if (hasCustomAllergy) return false; // 하나라도 걸리면 즉시 아웃
        }
        
        // 2. 냉장고 파먹기
        if (fridgeInput) {
            const fridgeItems = fridgeInput.split(/[\s,]+/).filter(i => i !== '');
            const hasAllFridgeItems = fridgeItems.every(fItem =>
                foodHas(item.name + " " + item.ingredients, fItem, foodNameOwner(fItem))   // '배' 에 배추 레시피가 섞이지 않게
            );
            if (!hasAllFridgeItems) return false;
        }

        if (failedFoods.length) {
            const hitName = FF.hit(item.name + " " + item.ingredients, failedFoods, (t, w) => foodHas(t, w, foodNameOwner(w)));
            if (hitName) {
                failedCut++;
                if (cutBy.indexOf(hitName) === -1) cutBy.push(hitName);
                return false;
            }
        }
        return true;
    });


    if (filtered.length === 0) {
        /* ⚠️ '완두콩' 을 적었는데 초기라서 하나도 안 나오면, 앱에 완두콩 레시피가 없는 줄 알았다.
              다른 단계에 있으면 거기로 가는 길을 보여 준다. */
        let other = null;
        if (fridgeInput) {
            const fItems = fridgeInput.split(/[\s,]+/).filter(i => i !== '');
            const elsewhere = babyFoodData.filter(r => r.age !== age && fItems.every(f => foodHas(r.name + " " + r.ingredients, f, foodNameOwner(f))));
            if (elsewhere.length) {
                const order = ['early', 'mid', 'late', 'done'];
                const stages = order.filter(a => elsewhere.some(r => r.age === a));
                const firstAge = stages.find(a => order.indexOf(a) > order.indexOf(age)) || stages[0];
                other = { age: firstAge, n: elsewhere.filter(r => r.age === firstAge).length };
            }
        }
        const STAGE_KO = { early: '초기', mid: '중기', late: '후기', done: '완료기' };
        let headline = `${STAGE_KO[age]}에 맞는 레시피는 아직 없어요.`;
        if (other && fridgeInput) {
            const ing = foodSearch(fridgeInput.split(/[\s,]+/)[0])[0];
            if (ing && ing.from && FOOD_STAGE_ORDER[ing.from] > FOOD_STAGE_ORDER[age]) {
                headline = `${ing.name}${foodEunNeun(ing.name)} ${FOOD_STAGE[ing.from].replace(/부터$/, '')}부터 쓰는 재료예요.`;
            }
        }
        /* ⚠️ 냉장고에 있는 걸 여기에 다 적으면(소고기 애호박 당근 …) 그게 '전부' 들어간 레시피만 찾아서 0개가 된다.
              중기에 '소고기, 애호박' 둘만 적어도 0개였다. 적은 재료를 냉장고로 옮기면 하나라도 들어간 것부터 보인다 (fridge.js) */
        const typed = fridgeInput ? fridgeInput.split(/[\s,]+/).filter(i => i !== '') : [];
        if (typed.length >= 2 && window.Fridge) {
            resultArea.innerHTML = `<div class="premium-empty-state"><div class="empty-text"><b>적은 재료가 다 들어간 ${STAGE_KO[age]} 레시피는 없어요.</b><span>냉장고에 담으면 하나라도 들어간 것부터 보여요.</span></div>
               <button onclick="window.Fridge.fromTerms()" style="margin-top:14px; padding:12px 18px; border:none; border-radius:12px; background:#4A413C; color:#FFF; font-size:14px; font-weight:800; cursor:pointer;">적은 재료 냉장고에 담기</button>` +
               (other ? `<button onclick="document.getElementById('food-age').value='${other.age}'; runFoodEngine();" style="margin-top:8px; padding:11px 18px; border:1px solid #DCD3C8; border-radius:12px; background:#FFF; color:#7A6F68; font-size:13.5px; font-weight:800; cursor:pointer;">${STAGE_KO[other.age]} 레시피 ${other.n}개 보기</button>` : '') +
               `</div>`;
            foodFailedNote(resultArea, cutBy, failedCut);
            return;
        }
        resultArea.innerHTML = other
            ? `<div class="premium-empty-state"><div class="empty-text"><b>${headline}</b><span>${STAGE_KO[other.age]} 레시피에 ${other.n}개 있어요.</span></div>
               <button onclick="document.getElementById('food-age').value='${other.age}'; runFoodEngine();" style="margin-top:14px; padding:12px 18px; border:none; border-radius:12px; background:#4A413C; color:#FFF; font-size:14px; font-weight:800; cursor:pointer;">${STAGE_KO[other.age]} 레시피 보기</button></div>`
            : `<div class="premium-empty-state"><div class="empty-text"><b>조건에 맞는 레시피가 없어요.</b><span>냉장고 재료나 필터를 바꿔 보세요.</span></div></div>`;
    } else if (window.Fridge && window.Fridge.render(filtered, age, resultArea)) {
        /* 냉장고에 재료를 담아 두었으면 (fridge.js) — 같은 목록을 '바로 만들 수 있어요 · 하나만 더 · 들어가요 · 다른 레시피' 로 묶어 그린다.
           단계 · 요즘 고민 · 뺄 재료 · '이 재료가 꼭 들어간 것만' 은 위에서 이미 걸렀다 */
        foodScrollToFilter();
    } else {
        // ✨ 수정한 부분: 타자 칠 때마다 섞이는 랜덤 로직을 완전히 삭제했습니다! ✨
        // 이제 결과가 고정되어 타자를 쳐도 요동치지 않습니다.
        let top3Results = filtered.slice(0, 3); 
        let otherResults = filtered.slice(3); 

        let htmlOutput = `<div style="font-size: 16px; font-weight: 800; color: #4A413C; margin-bottom: 16px;">추천 식단 ${top3Results.length}가지</div>`;
        htmlOutput += top3Results.map(item => generateCardHTML(item)).join('');

        if (otherResults.length > 0) {
            htmlOutput += `
                <button id="food-show-more-btn" onclick="toggleFoodOthers()" style="display: block; width: 100%; padding: 16px; margin-top: 8px; margin-bottom: 24px; background: #FFFFFF; border: 1px solid #DCD3C8; border-radius: 14px; font-size: 14px; font-weight: 700; color: #7A6F68; cursor: pointer; transition: 0.2s; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                    나머지 ${otherResults.length}개 레시피 더보기 ▾
                </button>
                <div id="food-other-area" style="display:none; flex-direction: column;">
                    <div style="font-size: 14px; font-weight: 800; color: #A3958A; margin-bottom: 16px;">다른 레시피</div>
                    ${otherResults.map(item => generateCardHTML(item)).join('')}
                </div>
            `;
        }

        resultArea.innerHTML = htmlOutput;
        foodScrollToFilter();
    }
    foodFailedNote(resultArea, cutBy, failedCut);   // 283
} // <-- runFoodEngine() 함수가 끝나는 닫는 괄호

/* 283: 반응이 있었던 재료 때문에 뺀 레시피가 있으면 — 왜 안 보이는지 한 줄 */
function foodFailedNote(box, names, n) {
    if (!box || !n || !names.length) return;
    const shown = names.slice(0, 2).map(foodEsc).join('·') + (names.length > 2 ? ` 외 ${names.length - 2}가지` : '');
    box.insertAdjacentHTML('afterbegin',
        `<div class="food-failed-note" style="font-size:12px; font-weight:600; color:#8A7F76; line-height:1.6; word-break:keep-all; margin:0 2px 12px;">` +
        `반응이 있었던 재료(<b>${shown}</b>)가 든 레시피 ${n}개는 뺐어요.</div>`);
}

/* ⚠️ 무조건 스크롤하면 안 된다.
      탭을 누를 때도 runFoodEngine 이 다시 돌아서,
      가만히 있고 싶은데 화면이 저절로 내려간다.
      사용자가 '필터를 직접 바꿨을 때' 만 올려준다. */
function foodScrollToFilter() {
    if (!window.__foodUserFiltered) return;
    window.__foodUserFiltered = false;
    var mp = document.getElementById('food-filter-panel') || document.querySelector('.matrix-panel');   // 미음 카드로 올라가던 것
    if (mp) mp.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleFoodOthers() {
    const otherArea = document.getElementById('food-other-area');
    const btn = document.getElementById('food-show-more-btn');
    if (otherArea.style.display === 'none') {
        otherArea.style.display = 'flex';
        btn.innerText = '나머지 레시피 접기 ▴';
    } else {
        otherArea.style.display = 'none';
        const otherCount = otherArea.querySelectorAll('.stroller-card').length;
        btn.innerText = `나머지 ${otherCount}개 레시피 더보기 ▾`;
        
        // 목록을 접을 때 화면이 튀지 않게
        btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function toggleFoodFilter(btn) {
    btn.classList.toggle('active');
    runFoodEngine();
}

// 🚀 카카오 SDK 초기화 (food/app.js)
try {
    if (typeof Kakao !== 'undefined' && !Kakao.isInitialized()) {
        Kakao.init('68bca10ddfe2ec67112b07eb9a08da2b');
    }
} catch (e) {
    console.warn("카카오 SDK 초기화 지연", e);
}

// 장볼 거 보내기
/* ⚠️ 예전에는 메시지 끝에 쿠팡 파트너스 링크 하나를 몰래 붙이고
      "아래 링크 눌러서 쿠팡 장바구니에 싹 담아주면 돼" 라고 적었다.
      그 링크는 이 재료들과 상관없는 링크였고(쿠팡은 여러 개를 밖에서 한 번에 못 담는다),
      받는 사람은 그게 수수료 링크인 줄 모른다. 공정위 지침상 대가성을 알리지 않은 추천이 된다.
      재료 목록만 보낸다. */
function shareToHusband(recipeName, ingredients) {
    /* ⚠️ 레시피 재료를 그램 그대로 보냈다 ("소고기 10g"). 장볼 수 있는 이름 · 단위로 바꾸고,
          누구에게 보낼지(남편 · 아내) 보여 주는 창으로 연다 (shoplist.js) */
    if (typeof window.openShopSend === 'function') return window.openShopSend(recipeName, [ingredients], '오늘 이유식은 [' + recipeName + '] 할게요.');
    const items = String(ingredients || '').split(',').map(i => i.trim()).filter(Boolean);
    let shareText = `여보, 오늘 이유식은 [${recipeName}] 할게요.\n장 볼 거 적어서 보내요.\n\n`;
    items.forEach(item => { shareText += `· ${item}\n`; });
    shareText += `\n(배냇함 이유식에서 보냄)`;

    if (typeof Kakao === 'undefined' || !Kakao.isInitialized()) {
        navigator.clipboard.writeText(shareText).then(() => {
            window.showToast("장 볼 거 목록을 복사했어요. 카톡에 붙여 넣어 보내세요.");
        }).catch(() => window.showCopySheet(shareText));
        return;
    }

    Kakao.Share.sendDefault({
        objectType: 'text',
        text: shareText,
        link: { mobileWebUrl: 'https://happy-baby0303.github.io/', webUrl: 'https://happy-baby0303.github.io/' },
        buttons: [{ title: '배냇함에서 보기', link: { mobileWebUrl: 'https://happy-baby0303.github.io/', webUrl: 'https://happy-baby0303.github.io/' } }]
    });
}

// 🚀 페이지 로드 시 글로벌 동기화 후 엔진 실행
window.onload = () => { 
    applyGlobalBabyProfile();
    runFoodEngine(); 
};

/* 냉장고를 고치면 (fridge.js 'fridgechange') 그려 둔 식단표의 냉장고 줄 · 몇 개 사면 되나를 다시 — 메뉴는 그대로 */
window.addEventListener('fridgechange', function () {
    const box = document.getElementById('autopilot-result-container');
    if (window.currentWeeklyPlan && window.currentWeeklyPlan.length && box && box.style.display !== 'none' && typeof window.drawAutoPilotUI === 'function') {
        try { window.drawAutoPilotUI(); } catch (e) {}
    }
});

// 이유식 탭 바꾸기 (식단 추천 · 달력)
function switchFoodTab(tabName) {
    const btnCuration = document.getElementById('tab-btn-curation');
    const btnCalendar = document.getElementById('tab-btn-calendar');
    const viewCuration = document.getElementById('view-curation');
    const viewCalendar = document.getElementById('view-calendar');
    const foodGuide = document.getElementById('food-guide'); // ✨ 달력 탭에서 방해되는 녀석 숨기기용

    if (tabName === 'curation') {
        btnCuration.style.background = '#FFFFFF';
        btnCuration.style.color = '#4A413C';
        btnCuration.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        btnCalendar.style.background = 'transparent';
        btnCalendar.style.color = '#A3958A';
        btnCalendar.style.boxShadow = 'none';

        viewCuration.style.display = 'block';
        viewCalendar.style.display = 'none';
        if (foodGuide) foodGuide.style.display = 'block'; // 레시피 탭에서는 가이드 보이기
    } else {
        btnCalendar.style.background = '#FFFFFF';
        btnCalendar.style.color = '#4A413C';
        btnCalendar.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        btnCuration.style.background = 'transparent';
        btnCuration.style.color = '#A3958A';
        btnCuration.style.boxShadow = 'none';

        viewCalendar.style.display = 'block';
        viewCuration.style.display = 'none'; 
        if (foodGuide) foodGuide.style.display = 'none'; // ✨ 달력 탭에서는 가이드 완벽히 숨기기
    }

    // 탭을 전환할 때마다 화면 맨 위로 부드럽게 끌어올려줌
    window.scrollTo({top: 0, behavior: 'smooth'}); 
}

// ==========================================
// 📅 이유식 캘린더 엔진 (Premium 인테리어 에디션)
// ==========================================

let currentDate = new Date();
let selectedDateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    document.getElementById('cal-month-title').innerText = `${year}년 ${month + 1}월`;
    
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    
    const grid = document.getElementById('cal-grid');
    if(!grid) return;
    grid.innerHTML = '';
    
    const records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
    const todayStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

    let monthPass = 0;
    let monthFail = 0;

    for (let i = 0; i < firstDay; i++) {
        grid.innerHTML += `<div class="cal-day empty"></div>`;
    }
    
    for (let i = 1; i <= lastDate; i++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        let classNames = 'cal-day';
        if (dateStr === todayStr) classNames += ' today';
        if (dateStr === selectedDateStr) classNames += ' selected';
        
        let dotsHtml = '';
        if (records[dateStr]) {
            dotsHtml = '<div class="cal-dot-container">';
            records[dateStr].forEach(r => {
                /* ⚠️ '이미 먹여본 재료' 로 한꺼번에 적은 것(past)은 그날 새로 먹인 게 아니다.
                      같은 날짜로 넷을 적으면 달력엔 '하루에 새 재료 넷' 으로 찍히고, 이번 달 개수에도 들어갔다.
                      사흘 규칙을 알려주는 앱이 스스로 그 반대를 보여주는 꼴이라 점에서 뺀다. */
                if (r.past) return;
                // 식단 기록은 보라 점 (개수에는 안 넣는다)
                if (r.type === 'meal' || (r.menu && !r.ingredient)) {
                    dotsHtml += `<div class="cal-dot" style="background:#7F77DD;"></div>`;
                } 
                // 재료 테스트는 기존처럼 초록/빨강 점! 카운트 함!
                else {
                    dotsHtml += `<div class="cal-dot ${r.status}"></div>`;
                    if(r.status === 'pass') monthPass++;
                    else if(r.status === 'fail') monthFail++;
                }
            });
            dotsHtml += '</div>';
        }

        grid.innerHTML += `<div class="${classNames}" onclick="selectDate('${dateStr}')"><span style="margin-bottom:2px;">${i}</span>${dotsHtml}</div>`;
    }

    // 월간 요약 대시보드 업데이트
    const sumPass = document.getElementById('sum-pass');
    const sumFail = document.getElementById('sum-fail');
    if(sumPass) sumPass.innerText = `통과 ${monthPass}`;
    if(sumFail) sumFail.innerText = `이상 ${monthFail}`;

    renderSelectedDateRecords();
}

function changeMonth(delta) {
    currentDate.setMonth(currentDate.getMonth() + delta);
    renderCalendar();
}

function selectDate(dateStr) {
    selectedDateStr = dateStr;
    renderCalendar();
}

// ✨ [AI 마법] 텍스트를 분석해서 귀여운 이모지 자동 맵핑!
function getFoodEmoji(name) {
    if(/소고기|돼지|닭|고기|안심|우둔/.test(name)) return '🥩';
    if(/쌀|미음|오트밀|죽|밥|현미/.test(name)) return '🥣';
    if(/호박|청경채|브로콜리|시금치|오이|배추|당근|무|감자|고구마|야채|채소|양배추/.test(name)) return '🥦';
    if(/사과|바나나|배|퓨레|과일|수박|딸기|귤|포도/.test(name)) return '🍎';
    if(/계란|노른자|달걀|흰자/.test(name)) return '🥚';
    if(/땅콩|호두|아몬드|견과/.test(name)) return '🥜';
    if(/치즈|우유|요거트|분유|유제품/.test(name)) return '🧀';
    if(/새우|게|대게|랍스터|조개|갑각류/.test(name)) return '🦐';
    if(/생선|연어|대구|광어|고등어|갈치/.test(name)) return '🐟';
    if(/두부|콩|완두/.test(name)) return '🫘';
    return '🍽️';
}

/* ⚠️ 여기 renderSelectedDateRecords 가 한 벌 더 있었다. 아래쪽 정의가 덮어써서 한 번도 불리지 않았다 (죽은 코드). 아래 것만 남긴다 */

function openFoodSheet() {
    document.getElementById('food-bottom-sheet').style.display = 'flex';
    document.getElementById('food-menu-input').value = '';
    document.getElementById('food-amount-input').value = '';
    document.getElementById('food-ing-input').value = '';
    setAllergyStatus('pass'); // 기본값으로 리셋
}

function closeFoodSheet() {
    document.getElementById('food-bottom-sheet').style.display = 'none';
}

function saveFoodCalendar(status) {
    const ingredient = document.getElementById('food-ing-input').value.trim();
    if (!ingredient) return window.showToast("먹인 재료를 적어 주세요 (예: 소고기)");
    
    let records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
    if (!records[selectedDateStr]) records[selectedDateStr] = [];
    
    records[selectedDateStr].push({ ingredient, status });
    localStorage.setItem('tosil_food_calendar', JSON.stringify(records));
    
    closeFoodSheet();
    renderCalendar();
}

/* ⚠️ 여기 deleteFoodRecord 가 한 벌 더 있었다. 아래쪽 정의가 덮어써서 한 번도 불리지 않았다 (죽은 코드). 아래 것만 남긴다 */

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(renderCalendar, 300);
});

/* ⚠️ 여기 renderTotalSummary 가 한 벌 더 있었다. 아래쪽 정의가 덮어써서 한 번도 불리지 않았다 (죽은 코드). 아래 것만 남긴다 */

// ==========================================
// 👨‍🍳 스마트 요리 모드 (프리미엄 디테일 탑재) 엔진
// ==========================================

let cookTimeRemaining = 0;
let cookTimeTotal = 0; // 게이지 바를 위한 전체 시간 저장
let cookTimerInterval = null;
let isTimerRunning = false;
let wakeLock = null; // 화면 꺼짐 방지 객체

// ☀️ 화면 꺼짐 방지(Wake Lock) API
async function requestWakeLock() {
    try {
        if ('wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
            document.getElementById('wake-lock-badge').style.display = 'inline-block';
            
            wakeLock.addEventListener('release', () => {
                document.getElementById('wake-lock-badge').style.display = 'none';
            });
        }
    } catch (err) {
        console.log('Wake Lock Error:', err);
    }
}

function releaseWakeLock() {
    if (wakeLock !== null) {
        wakeLock.release();
        wakeLock = null;
    }
}

function openCookingMode(recipeName) {
    const recipe = babyFoodData.find(r => r.name === recipeName);
    if (!recipe) return;

    document.getElementById('cook-title').innerText = recipe.name;
    
    const stepsContainer = document.getElementById('cook-steps-container');
    stepsContainer.innerHTML = window.foodSteps(recipe).map((step, index) => {
        const timeMatch = step.match(/(\d+)분/);
        let timerBtnHtml = '';
        if (timeMatch) {
            const mins = parseInt(timeMatch[1]);
            timerBtnHtml = `
                <button onclick="event.stopPropagation(); setCookTimer(${mins});" style="background:#FFF0F1; color:#D32F2F; border:1px solid #FECACA; padding:6px 12px; border-radius:8px; font-weight:900; font-size:12px; cursor:pointer; margin-left:auto; display:flex; align-items:center; gap:4px; box-shadow:0 2px 4px rgba(0,0,0,0.02); flex-shrink:0; transition:0.2s;">
                    ⏱️ ${mins}분 세팅
                </button>
            `;
        }
        return `
            <div class="cook-step" onclick="this.classList.toggle('checked')" style="display:flex; align-items:center;">
                <div class="step-box" style="min-width:24px; height:24px; border-radius:6px; border:2px solid #DCD3C8; display:flex; justify-content:center; align-items:center; font-size:12px; font-weight:900; flex-shrink:0;">${index + 1}</div>
                <div style="flex:1; padding-right:8px;">${step.substring(step.indexOf('.') + 1).trim()}</div>
                ${timerBtnHtml}
            </div>
        `;
    }).join('');

    resetCookTimer();
    document.getElementById('cooking-mode-modal').classList.remove('alarm-active');
    document.getElementById('cooking-mode-modal').style.display = 'flex';
    
    // ✨ 요리 모드를 열 때 화면이 절대 안 꺼지게 만듭니다!
    requestWakeLock();
}

function setCookTimer(minutes) {
    resetCookTimer();
    cookTimeTotal = minutes * 60; // 게이지바 계산용
    cookTimeRemaining = cookTimeTotal;
    updateCookTimerDisplay();
    
    const display = document.getElementById('cook-timer-display');
    display.style.transform = 'scale(1.1)';
    display.style.color = '#D32F2F';
    setTimeout(() => {
        display.style.transform = 'scale(1)';
        display.style.color = '#4A413C';
    }, 300);
}

function closeCookingMode() {
    document.getElementById('cooking-mode-modal').style.display = 'none';
    resetCookTimer();
    releaseWakeLock(); // 요리 모드 닫을 때 배터리를 위해 꺼짐 방지 해제
}

function addCookTime(seconds) {
    cookTimeRemaining += seconds;
    if(cookTimeTotal < cookTimeRemaining) cookTimeTotal = cookTimeRemaining; 
    updateCookTimerDisplay();
}

function toggleCookTimer() {
    const btn = document.getElementById('cook-timer-btn');
    document.getElementById('cooking-mode-modal').classList.remove('alarm-active'); 
    
    if (isTimerRunning) {
        clearInterval(cookTimerInterval);
        isTimerRunning = false;
        btn.innerHTML = '▶ 계속';
        btn.style.background = '#7F77DD';
    } else {
        if (cookTimeRemaining <= 0) return window.showToast('먼저 시간을 정해 주세요');
        
        isTimerRunning = true;
        btn.innerHTML = '⏸ 일시정지';
        btn.style.background = '#F59E0B'; 
        
        cookTimerInterval = setInterval(() => {
            cookTimeRemaining--;
            updateCookTimerDisplay();
            
            if (cookTimeRemaining <= 0) {
                clearInterval(cookTimerInterval);
                isTimerRunning = false;
                btn.innerHTML = '▶ 시작';
                btn.style.background = '#7F77DD';
                updateCookTimerDisplay();
                
                // ✨ [핵심 디테일] 팝업창 대신 '화면 번쩍임' + '무음 진동' 알람!
                document.getElementById('cooking-mode-modal').classList.add('alarm-active');
                if (navigator.vibrate) {
                    navigator.vibrate([500, 300, 500, 300, 500, 300, 500]); // 징~ 징~ 징~ 징~
                }
            }
        }, 1000);
    }
}

function resetCookTimer() {
    clearInterval(cookTimerInterval);
    isTimerRunning = false;
    cookTimeRemaining = 0;
    cookTimeTotal = 0;
    updateCookTimerDisplay();
    
    const btn = document.getElementById('cook-timer-btn');
    if(btn) {
        btn.innerHTML = '▶ 시작';
        btn.style.background = '#7F77DD';
    }
    document.getElementById('cooking-mode-modal').classList.remove('alarm-active');
}

function updateCookTimerDisplay() {
    const m = Math.floor(cookTimeRemaining / 60);
    const s = cookTimeRemaining % 60;
    const display = document.getElementById('cook-timer-display');
    const bar = document.getElementById('cook-progress-bar');
    
    if(display) display.innerText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    
    // ✨ 프로그레스 게이지 바 애니메이션 계산
    if(bar) {
        if (cookTimeTotal === 0) {
            bar.style.width = '100%';
            bar.style.background = '#EDE6DE';
            display.style.color = '#4A413C';
        } else {
            const percent = (cookTimeRemaining / cookTimeTotal) * 100;
            bar.style.width = `${percent}%`;
            
            // 10초 남았을 때 아드레날린 솟구치는 빨간색으로 변경!
            if(cookTimeRemaining <= 10 && cookTimeRemaining > 0) {
                bar.style.background = '#D32F2F';
                display.style.color = '#D32F2F';
            } else {
                bar.style.background = '#7F77DD';
                display.style.color = '#4A413C';
            }
        }
    }
}

// (같이 쓰기 좋은 재료는 data.js 의 pairDB 로 옮겼다)

// 식단 카드의 '⚠️ 계란주의' 딱지
// ⚠️ 누르는 모양인데 부르는 함수(showAllergyInfo)가 없어서 눌러도 아무 일이 없었다 (오류만 났다).
//    재료 사전 빈 칸(이 파일 310줄 부근)과 같은 말로 알려 준다.
window.showAllergyInfo = function (name) {
    const n = String(name || '이 재료').replace(/[<>&"']/g, '');
    const c = n.charCodeAt(n.length - 1);
    const josa = (c >= 0xAC00 && c <= 0xD7A3) ? (((c - 0xAC00) % 28) ? '은' : '는') : '은(는)';
    const msg = n + josa + ' 알레르기가 잘 생기는 재료예요. 처음이면 아침에 조금만 먹여 보고 사흘 동안 지켜봐 주세요';
    if (typeof window.foodToast === 'function') window.foodToast(msg);
    else if (typeof window.showToast === 'function') window.showToast(msg);
};

// ==========================================
// 📅 캘린더 기록 엔진 (식단/테스트 완벽 분리형)
// ==========================================

let currentAllergyStatus = 'pass';

function setAllergyStatus(status) {
    currentAllergyStatus = status;
    const btnPass = document.getElementById('btn-al-pass');
    const btnFail = document.getElementById('btn-al-fail');
    
    if (btnPass && btnFail) {
        btnPass.style.border = status === 'pass' ? '2px solid #10B981' : '2px solid transparent';
        btnFail.style.border = status === 'fail' ? '2px solid #E32636' : '2px solid transparent';
    }
}

let editingDate = null;
let editingIndex = -1;

/* 기록 창 제목: 고른 날이 오늘이면 '오늘', 아니면 '10월 15일' */
function foodDayWord(dateStr) {
    const t = new Date();
    const tk = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    if (!dateStr || dateStr === tk) return '오늘';
    const p = String(dateStr).split('-').map(Number);
    return p.length === 3 ? `${p[1]}월 ${p[2]}일` : '오늘';
}
function setMealSheetTitle(dateStr) {
    const h = document.getElementById('meal-sheet-title');
    if (h) h.textContent = `${foodDayWord(dateStr)} 식단 기록`;
}

function openMealSheet() {
    editingDate = null;
    editingIndex = -1;
    setMealSheetTitle(selectedDateStr);
    document.getElementById('meal-bottom-sheet').style.display = 'flex';
    document.getElementById('meal-menu-input').value = '';
    document.getElementById('meal-amount-input').value = '';
    document.getElementById('meal-reaction-input').selectedIndex = 0;
}

// 계획해 둔 식단을 실제로 먹은 기록으로 바꾸는 창
window.openMealSheetForUpdate = function(dateStr, index, menuName) {
    editingDate = dateStr;
    editingIndex = index;
    setMealSheetTitle(dateStr);
    document.getElementById('meal-bottom-sheet').style.display = 'flex';
    document.getElementById('meal-menu-input').value = menuName;
    document.getElementById('meal-amount-input').value = '';
    document.getElementById('meal-reaction-input').selectedIndex = 0;
};

function openTestSheet() {
    const lb = document.getElementById('test-sheet-label');
    if (lb) lb.textContent = `${foodDayWord(selectedDateStr)} 처음 먹여 본 재료 (하나만)`;
    document.getElementById('test-bottom-sheet').style.display = 'flex';
    document.getElementById('test-ing-input').value = '';
    setAllergyStatus('pass');
}

function closeSheets() {
    const mealSheet = document.getElementById('meal-bottom-sheet');
    const testSheet = document.getElementById('test-bottom-sheet');
    if(mealSheet) mealSheet.style.display = 'none';
    if(testSheet) testSheet.style.display = 'none';
}

function saveMealRecord() {
    const menu = document.getElementById('meal-menu-input').value.trim();
    const amount = document.getElementById('meal-amount-input').value.trim();
    const reaction = document.getElementById('meal-reaction-input').value;
    
    if (!menu) return window.showToast('메뉴 이름을 적어 주세요 (예: 소고기 미음)');

    const finalAmount = amount ? `${amount}g` : '양 모름';
    const timeStr = new Date().toLocaleTimeString('ko-KR', {hour: '2-digit', minute:'2-digit'});
    let records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};

    if (editingIndex !== -1 && editingDate) {
        // '계획됨' 을 지금 넣은 양 · 반응으로 바꾼다
        records[editingDate][editingIndex].menu = menu;
        records[editingDate][editingIndex].amount = finalAmount;
        records[editingDate][editingIndex].reaction = reaction;
        records[editingDate][editingIndex].time = timeStr;
        
        // 덮어쓰기 끝났으니 초기화
        editingIndex = -1;
        editingDate = null;
    } else {
        // 신규 기록 저장
        if (!records[selectedDateStr]) records[selectedDateStr] = [];
        records[selectedDateStr].push({ type: 'meal', menu, amount: finalAmount, reaction, time: timeStr });
    }

    localStorage.setItem('tosil_food_calendar', JSON.stringify(records));
    closeSheets();
    renderCalendar();
    renderSelectedDateRecords();
    renderTotalSummary();
}

function saveTestRecord() {
    const ingredient = document.getElementById('test-ing-input').value.trim();
    if (!ingredient) return window.showToast('처음 먹여본 재료를 적어 주세요');

    saveToCalendarDB({ type: 'test', ingredient, status: currentAllergyStatus });
    closeSheets();
}

// 공통 DB 저장 로직 (테스트 기록용 유지)
function saveToCalendarDB(dataObj) {
    const timeStr = new Date().toLocaleTimeString('ko-KR', {hour: '2-digit', minute:'2-digit'});
    dataObj.time = timeStr;

    let records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
    if (!records[selectedDateStr]) records[selectedDateStr] = [];
    
    records[selectedDateStr].push(dataObj);
    localStorage.setItem('tosil_food_calendar', JSON.stringify(records));
    
    renderCalendar();
    renderSelectedDateRecords();
    renderTotalSummary();
}

// ✨ 디테일 카드 렌더링 (타입에 따라 디자인 다르게)
function renderSelectedDateRecords() {
    /* ⚠️ 이 이름의 함수가 파일에 둘 있었다. 자바스크립트는 나중 것이 이긴다.
          그래서 '계획됨' 을 눌러도 아무 반응이 없었다.
          이제 하나로 합친다. 위쪽 옛 정의는 이 함수가 덮어쓴다. */
    const listArea = document.getElementById('cal-record-list');
    if (!listArea) return;
    const records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
    const dailyRecords = records[selectedDateStr] || [];
    const dateObj = new Date(selectedDateStr);
    const titleEl = document.getElementById('cal-selected-date-text');
    if (titleEl) titleEl.innerText = `${dateObj.getMonth()+1}월 ${dateObj.getDate()}일 기록`;

    if (dailyRecords.length === 0) {
        listArea.innerHTML = `<div style="text-align:center; padding:30px 0; color:#A3958A; font-size:14px; font-weight:600; background:#FFF; border-radius:14px; border:1px dashed #DCD3C8;">아직 기록이 없어요.</div>`;
        return;
    }

    const showTime = (t) => (typeof t === 'string' && !/^\d{6,}$/.test(t)) ? t : '';

    listArea.innerHTML = dailyRecords.map((r, i) => {
        // ── 식단 기록 ──
        if (r.type === 'meal' || (r.menu && !r.ingredient)) {
            const planned = !!(r.amount && String(r.amount).indexOf('계획됨') > -1);
            const open = `openMealSheetForUpdate('${selectedDateStr}', ${i}, '${String(r.menu).replace(/'/g, "")}')`;

            /* 토핑 이유식: 재료마다 몇 g 먹었는지 칩으로 (처음 먹인 재료는 '처음') */
            const isTopping = !planned && Array.isArray(r.parts) && r.parts.length > 0;
            const safe = (v) => String(v == null ? '' : v).replace(/[<>&"']/g, '');
            const chips = planned
                ? `<span onclick="${open}" style="background:#FFF7ED; border:1px solid #FDBA74; padding:5px 10px; border-radius:7px; font-size:11.5px; font-weight:800; color:#9A3412; cursor:pointer;">⏳ 아직 안 먹었어요 · 눌러서 기록</span>`
                : isTopping
                ? r.parts.map(p => `<span style="background:#F2F0FC; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:800; color:#5B53B8;">${safe(p.n)} ${parseInt(p.g) || 0}g${p.first ? ' · 처음' : ''}</span>`).join('') +
                  (r.reaction ? `<span style="background:#F6F2EC; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:800; color:#7A6F68;">${r.reaction}</span>` : '')
                : `<span style="background:#F2F0FC; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:800; color:#7F77DD;">${r.amount || ''}</span>
                   <span style="background:#F6F2EC; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:800; color:#7A6F68;">${r.reaction || ''}</span>`;

            const btn = planned
                ? `<button onclick="${open}" style="background:#7F77DD; color:#FFF; border:none; border-radius:9px; font-size:12px; font-weight:800; padding:9px 12px; cursor:pointer; white-space:nowrap;">기록하기 ✏️</button>`
                : `<button onclick="deleteFoodRecord('${selectedDateStr}', ${i})" style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:8px; font-size:12px; font-weight:700; color:#A3958A; cursor:pointer; padding:6px 10px;">삭제</button>`;

            return `
                <div style="background:#FFF; border:1px solid ${planned ? '#FDBA74' : '#EDE6DE'}; padding:16px; border-radius:16px; display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:8px;">
                    <div style="flex:1; min-width:0;">
                        <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
                            <span style="font-size:12px; color:#A3958A; font-weight:700;">${showTime(r.time)}</span>
                            <span style="font-weight:900; font-size:15.5px; color:#4A413C; letter-spacing:-0.4px;">${isTopping ? '🍱 토핑 이유식 · ' + (parseInt(r.amount) || 0) + 'g' : getFoodEmoji(r.menu) + ' ' + r.menu}</span>
                        </div>
                        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">${chips}</div>
                    </div>
                    <div style="flex-shrink:0;">${btn}</div>
                </div>`;
        }

        // ── 재료 먹여본 기록 ──
        const isPass = r.status === 'pass';
        return `
            <div style="background:#FFF; border:1px solid #EDE6DE; padding:16px; border-radius:14px; display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                <div style="flex:1; min-width:0;">
                    <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
                        <span style="font-size:12px; color:#A3958A; font-weight:700;">${showTime(r.time)}</span>
                        <span style="font-weight:900; font-size:15px; color:${isPass ? '#059669' : '#D32F2F'};">${getFoodEmoji(r.ingredient)} ${r.ingredient} 먹여봤어요</span>
                    </div>
                    <span onclick="window.toggleTestStatus && window.toggleTestStatus('${selectedDateStr}', ${i})" style="display:inline-block; font-size:12px; font-weight:800; padding:4px 8px; border-radius:6px; background:${isPass ? '#ECFDF5' : '#FFF0F1'}; color:${isPass ? '#059669' : '#D32F2F'}; cursor:pointer;">
                        ${isPass ? '🟢 무사 통과' : '🔴 알레르기 반응'} <span style="opacity:.6; font-weight:700;">· 바꾸기</span>
                    </span>
                </div>
                <button onclick="deleteFoodRecord('${selectedDateStr}', ${i})" style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:8px; font-size:12px; font-weight:700; color:#A3958A; cursor:pointer; padding:6px 10px;">삭제</button>
            </div>`;
    }).join('');
}

function deleteFoodRecord(dateStr, index) {
    /* ⚠️ 위에 있던 다른 한 벌(죽은 코드)에만 지킴이 있었다 — 여기로 모은다.
          · 식단 기록(type:'meal')에는 ingredient 가 없고 menu 가 있다 ('undefined 기록을 지울까요?')
          · 그 칸이 이미 비었으면 아무 일도 안 하고 다시 그린다
       ⚠️ 브라우저 확인창(confirm) 대신 아래에서 올라오는 창 (shared/curatorui.js).
          창이 떠 있는 사이 기록이 바뀌었을 수 있어서, 지울 때 같은 기록을 다시 찾는다 */
    let records = {};
    try { records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {}; } catch (e) {}
    const row = (records[dateStr] || [])[index];
    if (!row) { renderSelectedDateRecords(); return; }
    const label = row.ingredient || row.menu || '';
    const key = JSON.stringify(row);
    window.askConfirm({
        text: label ? `'${label}' 기록을 지울까요?` : '이 기록을 지울까요?',
        yes: '지우기', danger: true,
        onYes: function () {
            let db = {};
            try { db = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {}; } catch (e) {}
            const list = db[dateStr] || [];
            const at = list.findIndex(r => JSON.stringify(r) === key);
            if (at > -1) {
                list.splice(at, 1);
                if (list.length === 0) delete db[dateStr];
                localStorage.setItem('tosil_food_calendar', JSON.stringify(db));
            }
            renderCalendar();
            renderTotalSummary();
        }
    });
}

// ✨ 도감 추출 로직 (순수 테스트 기록만 도감에 반영)
function renderTotalSummary() {
    const records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
    const passedSet = new Set();
    const failedSet = new Set();

    Object.values(records).forEach(dailyList => {
        dailyList.forEach(r => {
            if (r.type === 'test' || (r.ingredient && !r.menu)) {
                const cleanName = r.ingredient.trim(); 
                if (cleanName) {
                    if (r.status === 'fail') failedSet.add(cleanName);
                    else passedSet.add(cleanName);
                }
            }
        });
    });

    failedSet.forEach(item => passedSet.delete(item));

    const passListEl = document.getElementById('summary-pass-list');
    const failListEl = document.getElementById('summary-fail-list');
    
    const passCntEl = document.getElementById('summary-pass-cnt');
    const failCntEl = document.getElementById('summary-fail-cnt');
    
    if(passCntEl) passCntEl.innerText = passedSet.size;
    if(failCntEl) failCntEl.innerText = failedSet.size;

    if(passListEl) {
        passListEl.innerHTML = passedSet.size === 0 ? '<span style="font-size:12.5px; color:#A3958A;">아직 통과한 재료가 없어요.</span>' 
            : Array.from(passedSet).map(ing => `<span style="background:#ECFDF5; color:#059669; border:1px solid #A7F3D0; padding:6px 14px; border-radius:20px; font-size:13.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;">${getFoodEmoji(ing)} ${ing}</span>`).join('');
    }

    if(failListEl) {
        failListEl.innerHTML = failedSet.size === 0 ? '<span style="font-size:12.5px; color:#A3958A;">알레르기 반응이 나타난 재료가 없어요</span>' 
            : Array.from(failedSet).map(ing => `<span style="background:#FFF0F1; color:#D32F2F; border:1px solid #FECACA; padding:6px 14px; border-radius:20px; font-size:13.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;">${getFoodEmoji(ing)} ${ing}</span>`).join('');
    }
}

// ==========================================
// 🤖 AI 큐브 자동 차감 스캐너 엔진 (🚨 이름표 완벽 매칭 버전!!! 🔑)
// ==========================================
let matchedCubesForDeduction = [];

// 💡 큐브 데이터 파싱용 안전 함수
function getCubeName(c) { return c.name || c.itemName || c.title || c.ingredient || c.text || c.foodName || "이름모름"; }
function getCubeQty(c) { 
    let rawQty = c.qty !== undefined ? c.qty : (c.quantity !== undefined ? c.quantity : (c.count !== undefined ? c.count : 0));
    if (typeof rawQty === 'string') return parseInt(rawQty.replace(/[^0-9]/g, '')) || 0;
    return parseInt(rawQty) || 0;
}

window.triggerAutoDeduction = function() {
    const menuName = document.getElementById('meal-menu-input').value.trim();

    if (!menuName) {
        return window.showToast('어떤 메뉴를 먹였는지 적어 주세요');
    }

    // ✨ 드디어 찾은 진짜 이름표! 'tosil_cube_records' 로 열어봅니다!
    let cubes = JSON.parse(localStorage.getItem('tosil_cube_records')) || [];
    
    if(cubes.length === 0) {
        saveMealRecord();
        return;
    }

    /* 333: 글자 겹침으로 찾았다 — '소고기 애호박 죽' 에 단호박 큐브('애호박 = 호박 = 단호박' 표),
            '소고기 양배추 사과 죽' 에 배추 큐브가 빠졌다. 소고기를 두 번 얼려 두면 두 묶음 다 띄우고 같은 묶음에서 두 번 뺐다.
            메뉴를 낱말로 나눠 같은 재료일 때만 (shared/foodfamily.js tkey) · 재료마다 한 개 · 먼저 얼린 묶음에서 */
    const FFk = (window.FoodFamily && window.FoodFamily.tkey) ? window.FoodFamily.tkey : null;
    if (FFk) {
        const words = menuName.split(/[\s,·+\/]+/)
            .map(w => w.replace(/(죽|미음|진밥|무른밥|밥|국|탕|퓨레|볶음|리조또|덮밥|전|찜|수프)$/, ''))
            .filter(Boolean).map(FFk);
        const best = {};
        const older = (a, b) => String(a.date || '') < String(b.date || '') ||
            (String(a.date || '') === String(b.date || '') && (Number(a.at) || 0) < (Number(b.at) || 0));
        cubes.forEach(cube => {
            const nm = getCubeName(cube);
            if (nm === "이름모름" || getCubeQty(cube) <= 0) return;
            const k = FFk(nm);
            if (!k || words.indexOf(k) === -1) return;
            if (!best[k] || older(cube, best[k])) best[k] = cube;
        });
        matchedCubesForDeduction = Object.keys(best).map(k => best[k]);
    } else {
    const safeMenuName = menuName.replace(/\s+/g, ''); 

    matchedCubesForDeduction = cubes.filter(cube => {
        const rawName = getCubeName(cube);
        const rawQty = getCubeQty(cube);
        if(rawName === "이름모름") return false;

        const safeCubeName = String(rawName).replace(/\s+/g, '');

        /* ⚠️ 글자가 그대로 들어있어야만 차감됐다.
              큐브에 '쇠고기' 라고 적어두면 '소고기 가지 죽' 을 만들어도
              차감이 안 된다. 같은 재료인데 표기만 다른 것이다.
              알레르기 필터에서 쓰는 것과 같은 표를 여기서도 쓴다. */
        const SAME = { '쇠고기': '소고기', '한우': '소고기', '닭': '닭고기',
                       '닭가슴살': '닭고기', '돼지': '돼지고기', '참깨': '깨',
                       '방울토마토': '토마토', '단호박': '호박', '애호박': '호박' };
        const alt = SAME[safeCubeName];

        return rawQty > 0 && (
            safeMenuName.includes(safeCubeName) ||
            (alt && safeMenuName.includes(alt))
        );
    });
    }

    if(matchedCubesForDeduction.length > 0) {
        let listHtml = '';
        matchedCubesForDeduction.forEach(cube => {
            const rawName = getCubeName(cube);
            const rawQty = getCubeQty(cube);
            const icon = (String(rawName).includes('고기') || String(rawName).includes('소') || String(rawName).includes('닭') || cube.cat === 'meat') ? '🥩' : '🥦';
            
            listHtml += `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 14px; background: #FAF7F2; border-radius: 12px; border: 1px solid #EDE6DE; margin-bottom: 8px;">
                <div style="font-size: 14.5px; font-weight: 800; color: #4A413C;">${icon} ${foodEsc(rawName)}${cube.date ? ` <span style="font-size:12px; font-weight:700; color:#A3958A;">${foodEsc(String(cube.date).substring(5).replace('-', '.'))} 얼림</span>` : ''}</div>
                <div style="font-size: 14px; font-weight: 800; color: #A3958A;">
                    잔여 <span style="text-decoration: line-through;">${rawQty}개</span> 👉 <span style="color: #7F77DD; font-size: 16px;">${parseInt(rawQty) - 1}개</span>
                </div>
            </div>
            `;
        });
        document.getElementById('ai-deduction-list').innerHTML = listHtml;
        document.getElementById('ai-deduction-modal').style.display = 'flex';
    } else {
        saveMealRecord();
    }
};

// [✅ 차감하고 저장] 눌렀을 때
window.confirmDeduction = function() {
    let cubes = JSON.parse(localStorage.getItem('tosil_cube_records')) || [];
    
    matchedCubesForDeduction.forEach(match => {
        const matchName = getCubeName(match);
        /* 333: 이름으로 찾아서, 같은 이름 묶음이 둘이면 앞 묶음에서만 빠졌다 — 고른 그 묶음(id)에서 뺀다 */
        const idx = match.id ? cubes.findIndex(c => c.id === match.id) : cubes.findIndex(c => getCubeName(c) === matchName);

        if(idx !== -1) {
            let currentQty = getCubeQty(cubes[idx]);
            if (currentQty > 0) {
                /* 냉장고(cube.js)는 큐브마다 고친 시각(at)으로 합친다 — 시각을 올려야 뺀 게 이긴다 */
                cubes[idx].at = Date.now();
                if(cubes[idx].qty !== undefined) cubes[idx].qty = currentQty - 1; 
                else if(cubes[idx].quantity !== undefined) cubes[idx].quantity = currentQty - 1;
                else if(cubes[idx].count !== undefined) cubes[idx].count = currentQty - 1;
                else if(cubes[idx].amount !== undefined) cubes[idx].amount = currentQty - 1;
            }
        }
    });
    
    localStorage.setItem('tosil_cube_records', JSON.stringify(cubes));
    
    // 🔥 핵심: 메인 화면이 클라우드에 덮어쓸 수 있도록 '비밀 메모' 남기기!
    localStorage.setItem('tosil_cube_pending_sync', JSON.stringify(cubes));

    document.getElementById('ai-deduction-modal').style.display = 'none';
    
    saveMealRecord();
    /* 333: 몇 개를 뺐든 '1개를 뺐어요' 였다 */
    const outN = matchedCubesForDeduction.length, outNames = matchedCubesForDeduction.map(getCubeName).join(' · ');
    setTimeout(() => { window.showToast(outN > 1 ? `냉장고 큐브 ${outN}개를 뺐어요 (${foodEsc(outNames)})` : `냉장고에서 ${foodEsc(outNames)} 큐브 1개를 뺐어요`); }, 300);
};

// [건너뛰기] 눌렀을 때
window.skipDeduction = function() {
    document.getElementById('ai-deduction-modal').style.display = 'none';
    saveMealRecord();
};

// ==========================================
// 📸 달력 이미지로 저장 (달력 카드를 찍는다)
// ⚠️ 탭을 셋으로 나눈 뒤 'view-calendar' 는 빈 이름표만 남았다. 그걸 찍어서 빈 그림이 나왔다.
//    앱(플레이)에서는 native.js 가 a.download 를 가로채 사진첩에 저장한다.
// ==========================================
window.downloadCalendarImage = function() {
    // 1. 찰칵! 소리와 함께 캡처 중이라는 걸 보여줍니다.
    const btn = (window.event && window.event.currentTarget) || document.querySelector('[onclick^="downloadCalendarImage"]');
    const originalText = btn.innerHTML;
    const originalCss = btn.style.cssText;
    btn.innerHTML = '이미지 만드는 중…';
    btn.style.background = '#A3958A';
    btn.disabled = true;

    // 2. 캡처할 타겟: 캘린더 전체 화면!
    const targetEl = document.getElementById('food-cal-card');

    // 3. 카메라(html2canvas) 작동!
    html2canvas(targetEl, {
        scale: 2, // 화질 2배 뻥튀기 (인스타/카페 업로드용 고화질)
        backgroundColor: "#F6F2EC", // 배경색 예쁘게 깔아주기
        useCORS: true 
    }).then(canvas => {
        // ✨ 마케팅 핵심: 캡처된 사진 우측 하단에 '워터마크' 강제 삽입!
        const ctx = canvas.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);   // ⚠️ html2canvas 가 남긴 확대 · 이동 때문에 글씨가 그림 밖에 찍혀 안 보였다
        ctx.font = "800 22px Pretendard, 'Malgun Gothic', sans-serif";
        ctx.fillStyle = "#A3958A";
        ctx.textAlign = "right";
        ctx.fillText("배냇함", canvas.width - 28, canvas.height - 22);

        // 4. 이미지 다운로드 실행
        const link = document.createElement('a');
        link.download = `배냇함_이유식달력_${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

        // 5. 버튼 원상복구
        btn.innerHTML = originalText;
        btn.style.cssText = originalCss;
        btn.disabled = false;
        
        setTimeout(() => { window.showToast("이유식 달력을 그림으로 저장했어요"); }, 300);
    }).catch(err => {
        console.error("캡처 실패:", err);
        window.showToast("그림을 저장하지 못했어요. 잠시 뒤 다시 해 주세요");
        btn.innerHTML = originalText;
        btn.style.cssText = originalCss;
        btn.disabled = false;
    });
};

// ==========================================
// 💧 이유식 배죽 계산기 로직 (UI 개편 및 역산 최적화)
// ==========================================

function toggleFoodCalc() {
    const body = document.getElementById('food-calc-body');
    const chevron = document.getElementById('food-calc-chevron');
    
    if (body.style.display === 'none') {
        body.style.display = 'block';
        if(chevron) chevron.style.transform = 'rotate(180deg)';
    } else {
        body.style.display = 'none';
        if(chevron) chevron.style.transform = 'rotate(0deg)';
    }
}

// 🔄 탭 전환 애니메이션 로직
function switchCalcMode(mode) {
    const btnReverse = document.getElementById('tab-calc-reverse');
    const btnForward = document.getElementById('tab-calc-forward');
    const viewReverse = document.getElementById('calc-view-reverse');
    const viewForward = document.getElementById('calc-view-forward');

    if (mode === 'reverse') {
        btnReverse.style.background = '#FFFFFF'; btnReverse.style.color = '#4A413C'; btnReverse.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        btnForward.style.background = 'transparent'; btnForward.style.color = '#A3958A'; btnForward.style.boxShadow = 'none';
        viewReverse.style.display = 'block'; viewForward.style.display = 'none';
    } else {
        btnForward.style.background = '#FFFFFF'; btnForward.style.color = '#4A413C'; btnForward.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        btnReverse.style.background = 'transparent'; btnReverse.style.color = '#A3958A'; btnReverse.style.boxShadow = 'none';
        viewForward.style.display = 'block'; viewReverse.style.display = 'none';
    }
}

// 🍳 우리 집 회수율 (실측 보정값 우선, 없으면 조리방법 기본값)
function getYieldRate() {
    const saved = parseFloat(localStorage.getItem('tosil_food_yield'));
    if (saved && saved > 0.5 && saved <= 1) return saved;
    const el = document.getElementById('food-cook-method');
    const evap = el ? parseFloat(el.value) : 0.15;
    return 1 - evap;
}

// ⏩ 정방향: 얼마나 나올까? (아기 월령별 1끼 분량 자동 매칭 패치)
function calcBabyFoodWater() {
    const type = document.getElementById('food-base-type').value;
    const ratio = parseFloat(document.getElementById('food-ratio-type').value);
    const weightVal = document.getElementById('food-base-weight').value;

    if (!weightVal || parseFloat(weightVal) <= 0) {
        window.showToast("넣을 쌀 무게를 숫자로 적어 주세요");
        return;
    }

    const weight = parseFloat(weightVal);
    let waterG = 0;

    if (type === 'flour')       waterG = Math.round(weight * (ratio * 2));
    else if (type === 'raw')    waterG = Math.round(weight * ratio);
    else if (type === 'cooked') waterG = Math.round(weight * (ratio / 2));

    const rate   = getYieldRate();
    const totalG   = waterG + weight;
    const yieldG   = Math.round(totalG * rate);

    document.getElementById('res-water-g').innerText = waterG.toLocaleString();
    document.getElementById('res-yield-g').innerText = yieldG.toLocaleString();

    // 월령별 1끼 권장량에 맞춘 소분 가이드!
    const ageFilter = document.getElementById('food-age') ? document.getElementById('food-age').value : 'early';
    let mealSize = 60; // 초기 기본값
    if (ageFilter === 'mid') mealSize = 100;
    if (ageFilter === 'late') mealSize = 150;
    if (ageFilter === 'done') mealSize = 200;

    const meals = Math.floor(yieldG / mealSize);
    const rest = yieldG % mealSize;
    
    let portionTip = meals > 0 
        ? `(우리 아기 1끼 ${mealSize}g 기준 <b>약 ${meals}끼</b>${rest >= 20 ? `하고 ${rest}g 남는` : ''} 분량)` 
        : `(아직 한 끼(${mealSize}g)가 안 돼요. 쌀을 조금 늘려 보세요)`;

    document.getElementById('res-cube-info').innerHTML = portionTip;

    const isCalib = !!localStorage.getItem('tosil_food_yield');
    const statusEl = document.getElementById('food-calib-status');
    if (statusEl) {
        statusEl.innerHTML = isCalib ? `우리 집 냄비에 맞춰 계산했어요 (끓이면 <b>${Math.round(rate * 100)}%</b>가 남아요)` : '';
    }

    document.getElementById('food-calc-result').style.display = 'block';
}

// 🎯 실측 보정: 냄비 회수율 저장 (감성 멘트 추가)
function saveEvapCalibration() {
    const actual   = parseFloat(document.getElementById('food-actual-yield').value);
    const waterG   = parseFloat(document.getElementById('res-water-g').innerText.replace(/,/g, ''));
    const weight   = parseFloat(document.getElementById('food-base-weight').value);
    const statusEl = document.getElementById('food-calib-status');

    if (!actual || actual <= 0 || !waterG || !weight) {
        statusEl.style.color = '#E32636';
        statusEl.innerText = '저울로 잰 완성 무게를 숫자로 적어 주세요';
        return;
    }

    const totalG = waterG + weight;
    const rate   = actual / totalG;

    if (rate > 1) {
        statusEl.style.color = '#E32636';
        statusEl.innerText = '넣은 양보다 많이 나왔어요. 그릇 무게를 빼셨나요?';
        return;
    }
    if (rate < 0.4) {
        statusEl.style.color = '#E32636';
        statusEl.innerText = '절반 넘게 줄었어요. 불이 셌거나 잘못 잰 것 같아요';
        return;
    }

    localStorage.setItem('tosil_food_yield', rate.toFixed(3));
    statusEl.style.color = '#7F77DD';
    statusEl.innerHTML = `우리 집 냄비에 맞췄어요. 끓이고 나면 넣은 양의 <b>${Math.round(rate * 100)}%</b>가 남아요.`;
    
    // 저장 후 즉시 양방향 재계산 돌리기
    calcBabyFoodWater(); 
    calcReverseFood(); 
    
    // 입력창 비우고 아코디언 닫기 효과
    document.getElementById('food-actual-yield').value = '';
}

// 🔄 거꾸로 셈: 이만큼 만들고 싶어요 (육수 큐브도 된다)
function calcReverseFood() {
    const target = parseFloat(document.getElementById('food-target-yield').value);
    const type   = document.getElementById('food-base-type').value;
    const ratio  = parseFloat(document.getElementById('food-ratio-type').value);

    if (!target || target <= 0) {
        window.showToast("만들 양(g)을 숫자로 적어 주세요");
        return;
    }

    let mult = ratio;                      
    if (type === 'flour')  mult = ratio * 2;
    if (type === 'cooked') mult = ratio / 2;

    const rate   = getYieldRate();
    
    // 1. 역산: 로직상 정확한 수치 도출
    let exactBaseG  = target / (rate * (1 + mult));
    let exactWaterG = exactBaseG * mult;

    // 2. 쌀은 1g, 물은 10ml 단위로 — 젖병 눈금에 맞춘다
    let realisticBaseG = Math.round(exactBaseG);
    let realisticWaterG = Math.round(exactWaterG / 10) * 10;

    // 3. 반올림된 레시피로 다시 끓였을 때 나오는 최종 양 계산
    let finalYieldG = Math.round((realisticBaseG + realisticWaterG) * rate);

    document.getElementById('rev-base-g').innerText  = realisticBaseG.toLocaleString();
    document.getElementById('rev-water-g').innerText = realisticWaterG.toLocaleString();
    
    const resultBox = document.getElementById('food-reverse-result');
    resultBox.style.display = 'block';
    
    resultBox.style.transform = 'scale(1.02)';
    setTimeout(() => { resultBox.style.transform = 'scale(1)'; }, 150);

    let noteEl = document.getElementById('rev-realistic-note');
    if (!noteEl) {
        noteEl = document.createElement('div');
        noteEl.id = 'rev-realistic-note';
        noteEl.style.cssText = 'font-size:12.5px; color:#7F77DD; font-weight:800; margin-top:16px; background:#F0EEFB; padding:12px; border-radius:12px; border:1px dashed #D5D1F4; text-align:center; word-break:keep-all; line-height:1.4;';
        resultBox.appendChild(noteEl);
    }

    // 육수 큐브(채수/소고기 육수) 사용자 배려 기능!
    let brothTip = '';
    if (realisticWaterG >= 40) {
        brothTip = `<div style="margin-top:8px; font-size:11.5px; color:#7A6F68; background:#FFF; padding:8px; border-radius:8px; border:1px solid #D5D1F4; box-shadow:0 2px 4px rgba(127, 119, 221,0.05);">🍲 <b>육수 큐브(30ml) 1개</b>를 쓰신다면 맹물은 <b>${realisticWaterG - 30}ml</b>만 부어주세요</div>`;
    }

    noteEl.innerHTML = `💡 젖병 눈금에 맞춰 반올림했어요<br>이렇게 끓이면 약 <b>${finalYieldG.toLocaleString()}g</b> 정도 완성돼요.${brothTip}`;
}

// ==========================================
// 🥦 [배냇함 PLUS] 우리 아기 맞춤 식단
// ==========================================

window.currentWeeklyPlan = [];
window.availableRecipePool = [];

/* 283: 식단 레시피에 이 큰 알레르기 재료가 들었나 — 달걀 · 땅콩은 이름이 달라도 (계란 · 달걀 · 노른자 / 땅콩버터 · 땅콩가루).
        우유 · 생선처럼 여러 음식을 묶은 건 글자 그대로만 본다 (치즈를 먹여 봤는데 '우유' 때문에 치즈 레시피까지 막지 않게) */
function planHas(r, u) {
    const t = r.name + ' ' + r.ingredients;
    if (t.indexOf(u) > -1) return true;
    const re = window.FoodFamily ? window.FoodFamily.oneFood(u) : null;
    return !!(re && re.test(t));
}
/* 화면에 보일 이름 — 다음 재료 카드 · 재료 카드가 '달걀' 이라 맞춘다 */
function planShow(u) { return u === '계란' ? '달걀' : u; }

window.generatePremiumMealPlan = function() {
    const inventory = JSON.parse(localStorage.getItem('tosil_open_records')) || []; 
    const calendarData = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {}; 
    const currentAge = document.getElementById('food-age').value || 'early'; 
    
    let allergyData = [];
    Object.values(calendarData).forEach(dailyList => { allergyData.push(...dailyList); });

    const bannedFoods = allergyData.filter(r => (r.type === 'test' || (r.ingredient && !r.menu)) && r.status === 'fail').map(r => r.ingredient); 
    const safeFoods = allergyData.filter(r => (r.type === 'test' || (r.ingredient && !r.menu)) && r.status === 'pass').map(r => r.ingredient);
    /* 283: 이름이 달라도 같은 재료 (shared/foodfamily.js).
            다음 재료 카드는 '달걀' 로 적는데 여기선 '계란' 글자로만 찾았다 — 달걀을 먹여 봤어도 계란 테스트를 또 넣었고,
            '달걀' 에 반응이 있었던 아기에게 '계란' 이 든 레시피로 테스트를 넣을 수 있었다.
            반응이 있었던 재료는 무리째(노른자 → 달걀 · 흰자 · 메추리알, 대구살 → 다른 생선) 빼고, 먹여 본 건 같은 것만 더한다 */
    const FF = window.FoodFamily || null;
    if (FF) {
        FF.keysOf(bannedFoods).forEach(k => { if (bannedFoods.indexOf(k) === -1) bannedFoods.push(k); });
        FF.widen(safeFoods).forEach(k => { if (safeFoods.indexOf(k) === -1) safeFoods.push(k); });
    }
    const isBanned = (r) => FF ? !!FF.hit(r.name + ' ' + r.ingredients, bannedFoods)
                               : bannedFoods.some(b => r.name.includes(b) || r.ingredients.includes(b));

    // 알레르기가 잘 생기는 재료 중 아직 먹여 본 기록이 없는 것 (반응이 있었던 것도 뺀다)
    /* 332: 잣 · 호두를 더했다 — 식약처 알레르기 표시 대상이고, 후기 레시피에 땅콩 · 잣이 같이 든다 (식단표가 그대로 넣었다) */
    const dangerIngredients = ['계란', '밀가루', '치즈', '우유', '땅콩', '잣', '호두', '새우', '생선', '두부', '대두'];
    const untestedDangers = dangerIngredients.filter(f => !bannedFoods.includes(f) && !safeFoods.includes(f));
    window.currentPlanUntested = untestedDangers;   // 283: 카드의 '처음' 표시가 쓴다
    /* 332: 노른자만 먹여 본 아기 — 노른자 레시피까지 '아직 안 먹여 본 달걀' 로 빼서, 냉장고에 노른자 · 애호박이 있어도 식단에 못 넣었다.
            레시피에 든 달걀이 먹여 본 부분(노른자)뿐이면 막지 않는다. 흰자 · 통달걀이 들면 그대로 막는다 */
    const eggParts = (r) => String(r.ingredients || '').split(',').filter(s => /달걀|계란|노른자|흰자|전란/.test(s));
    const dangerIn = (r, u) => {
        if (!planHas(r, u)) return false;
        if (u !== '계란' || !(FF && FF.tried)) return true;
        const eg = eggParts(r);
        return !eg.length || eg.some(s => !FF.tried(s, safeFoods));
    };
    /* 283: 테스트할 큰 알레르기 재료와 메뉴 — 아직 안 먹여 본 것 중, 그 재료 하나만 새로 드는 메뉴가 있는 것부터.
            예전엔 계란과 밀가루가 같이 든 메뉴로 '계란 테스트' 를 할 수 있었다. 반응이 와도 뭐 때문인지 모른다 */
    const testPick = (function () {
        const pool = babyFoodData.filter(r => r.age === currentAge && !isBanned(r));
        for (const u of untestedDangers) {
            const r = pool.find(x => dangerIn(x, u) && !untestedDangers.some(v => v !== u && dangerIn(x, v)));
            if (r) return { food: u, recipe: r };
        }
        return null;
    })();

    const urgentFoods = inventory.filter(item => {
        if (!item.openDate || !item.limitDays) return false;
        const [y, m, d] = item.openDate.split('-');
        const passedDays = Math.floor((new Date().getTime() - new Date(y, m - 1, d).getTime()) / (1000 * 60 * 60 * 24));
        const daysLeft = item.limitDays - passedDays;
        return daysLeft <= 2 && daysLeft >= 0 && !(FF ? FF.hit(item.name || "", bannedFoods, (t, n) => t === n) : bannedFoods.includes(item.name || ""));
    }).map(item => item.name);

    // 반응이 있었던 재료(같은 무리까지) · 아직 안 먹여 본 큰 알레르기 재료가 든 레시피는 뺀다
    let safeValidRecipes = babyFoodData.filter(r => {
        if (r.age !== currentAge) return false; // 월령 필터
        if (isBanned(r)) return false;           // 반응이 있었던 재료
        if (untestedDangers.some(u => dangerIn(r, u))) return false; // 아직 안 먹여 본 큰 알레르기 재료
        return true;
    });

    // 그래도 하나도 없으면 반응이 있었던 재료만 뺀 것으로 (283: 예전엔 이름만 봐서 재료에 든 건 새어 나왔다)
    if (safeValidRecipes.length === 0) safeValidRecipes = babyFoodData.filter(r => r.age === currentAge && !isBanned(r));
    
    window.availableRecipePool = [...safeValidRecipes];

    const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
    /* 우리 집 냉장고 (fridge.js) — 담긴 재료가 있으면 그 재료로 되는 레시피부터 짠다.
       ⚠️ 안전이 먼저다. 위의 거르기(반응 있던 재료 · 아직 안 먹어 본 큰 알레르기 재료)와 아래 '새 재료는 하나씩, 사흘씩' 은 그대로.
          같은 조건 안에서만 냉장고 재료로 되는 것(없는 재료가 적은 것 → 냉장고 재료를 많이 쓰는 것) 먼저 */
    const fridgeSet = (window.Fridge && window.Fridge.list().length) ? new Set(window.Fridge.list()) : null;
    const fridgeOf = (r) => fridgeSet ? window.Fridge.score(r, fridgeSet, null) : null;
    const fridgeCmp = (a, b) => (a && b) ? ((a.miss.length - b.miss.length) || (b.have.length - a.have.length)) : 0;
    const fridgeOrder = (arr) => fridgeSet
        ? arr.map((r, i) => ({ r: r, i: i, f: fridgeOf(r) })).sort((x, y) => fridgeCmp(x.f, y.f) || (x.i - y.i)).map(x => x.r)
        : arr;
    let recipePool = fridgeOrder(shuffle(safeValidRecipes));

    let weeklyPlan = [];
    /* 시작하는 날: 오늘. 지금 지켜보는 새 재료가 있으면(사흘이 안 지났으면) 사흘을 채운 다음 날부터.
       ⚠️ 예전엔 카드 요일을 '월~일' 로 박아 두고 달력에는 '오늘부터' 넣었다.
          금요일에 짜면 카드는 '월요일' 인데 달력엔 금요일로 갔고,
          애호박을 지켜보는 중인데 첫날부터 새 재료를 또 넣었다. */
    const planWait = (function () {
        const t = new Date(); t.setHours(0, 0, 0, 0);
        let lastDay = '', last = null;
        Object.keys(calendarData).forEach(day => {
            (calendarData[day] || []).forEach(r => {
                if (!r || r.type !== 'test' || !r.ingredient || r.past) return;
                if (day > lastDay) { lastDay = day; last = r; }
                else if (day === lastDay && r.status === 'fail') last = r;
            });
        });
        if (last && last.status !== 'fail') {
            const p = lastDay.split('-').map(Number);
            const free = new Date(p[0], p[1] - 1, p[2]); free.setHours(0, 0, 0, 0);
            free.setDate(free.getDate() + 3);
            if (free > t) return { start: free, name: String(last.ingredient).trim() };
        }
        return { start: t, name: '' };
    })();
    window.currentPlanStart = planWait.start;
    window.currentPlanWait = planWait.name;
    const WEEK_KO = ['일', '월', '화', '수', '목', '금', '토'];
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => WEEK_KO[(planWait.start.getDay() + i) % 7]);
    let lastRecipe = null;

    /* ==========================================================
       🍚 새 재료는 한 번에 하나, 사흘씩
       ----------------------------------------------------------
       '대구살 무 당근 죽' 은 처음 주는 재료가 한 번에 셋이다.
       반응이 와도 뭐 때문인지 못 찾는다.

       ⚠️ 필터(food-age)가 아니라 아기 개월수로 판단한다.
          필터를 '전체'로 두면 안 걸리기 때문이다.
       ========================================================== */
    const babyMonths = (function () {
        const s = window.BabyAge ? window.BabyAge.key() : localStorage.getItem('tosil_startDate');   // 이른둥이는 교정 나이로
        if (!s) return null;
        const p = String(s).split('-').map(Number);
        if (p.length !== 3) return null;
        const b = new Date(p[0], p[1] - 1, p[2]), t = new Date();
        let m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
        if (t.getDate() < b.getDate()) m--;
        return m < 0 ? 0 : m;
    })();

    const needBlocks = (currentAge === 'early' || currentAge === 'mid')
                    || (babyMonths !== null && babyMonths < 9
                        && currentAge !== 'late' && currentAge !== 'done');

    const SKIP_ING = ['물', '육수', '채수', '생수', '쌀뜨물', '쌀가루', '진밥', '밥', '참기름', '들기름'];

    const ingNames = (r) => String(r.ingredients || '').split(',').map(s =>
        s.replace(/\([^)]*\)/g, '')
         .replace(/[\d.]+\s*(g|ml|개|장|알|T|t|큰술|작은술|컵)?\s*$/, '')
         .replace(/^(초기용|중기용|후기용|초기|중기|후기|완료기|불린|익힌|다진|무첨가|시판|푹 익은)\s*/, '')
         .replace(/\s*(약간|조금|적당량|소량)\s*$/, '')
         .trim()
    ).filter(n => n && !SKIP_ING.some(s => n.indexOf(s) > -1));

    /* 283: '계란 노른자' 와 '달걀 노른자' 는 같은 것 (먹여 본 재료 칩 · 다음 재료 카드는 '달걀') */
    const eggName = (s) => String(s).replace(/계란/g, '달걀');
    /* 332: 글자 겹침으로 셌다 — 양배추를 먹여 봤으면 배추도 '먹어 본 재료' 라서 식단표에 '먹어 본 재료로 · 소고기 배추 죽' 이 떴다.
            같은 재료일 때만 (shared/foodfamily.js tried) */
    const newOnes = (r) => ingNames(r).filter(n => (FF && FF.tried) ? !FF.tried(n, safeFoods)
                                                    : !safeFoods.some(s => eggName(s) === eggName(n)));

    if (needBlocks) {
        let pool = recipePool;
        if (!pool.length) {
            const stage = (currentAge === 'early' || currentAge === 'mid') ? currentAge
                        : (babyMonths !== null && babyMonths < 7 ? 'early' : 'mid');
            pool = babyFoodData.filter(r => r.age === stage && !isBanned(r));
        }
        /* 냉장고가 있으면 이 순서로 (없으면 예전처럼 새 재료가 적은 순)
             0 먹어 본 재료만 · 냉장고 재료로   1 새 재료 하나 · 그 새 재료가 냉장고에 있다 (사흘 덩어리로 들인다)
             2 먹어 본 재료만                    3 새 재료 하나                   4~ 새 재료 둘 이상 */
        const tier = (x) => {
            if (!fridgeSet) return x.k.length;
            if (x.k.length === 0) return x.f.have.length ? 0 : 2;
            if (x.k.length === 1) return window.Fridge.has(x.k[0]) ? 1 : 3;
            return 2 + x.k.length;
        };
        const ranked = shuffle(pool).map(r => ({ r: r, k: newOnes(r), f: fridgeOf(r) }))
                          .sort((x, y) => (tier(x) - tier(y)) || fridgeCmp(x.f, y.f));

        /* ⚠️ 두 덩어리가 같은 새 재료를 들이면 둘 다 '새 재료 첫날' 로 적혔다. 앞 덩어리에서 사흘 본 재료는 새 재료가 아니다 */
        const blocks = [], usedNames = [], newUsed = [];
        ranked.forEach(x => {
            if (blocks.length >= 3 || usedNames.indexOf(x.r.name) > -1) return;
            usedNames.push(x.r.name);
            const k = x.k.filter(n => newUsed.indexOf(n) === -1);
            newUsed.push(...k);
            blocks.push({ r: x.r, k: k });
        });

        if (blocks.length) {
            days.forEach((day, index) => {
                const b = blocks[Math.floor(index / 3)] || blocks[blocks.length - 1];
                const nth = (index % 3) + 1;
                weeklyPlan.push({
                    day: day,
                    type: b.k.length === 0 ? '이미 먹어본 재료' : '새 알레르기 테스트',
                    testStage: (nth === 1 ? '첫날' : nth === 2 ? '2일째 · 지켜보기' : '3일째 · 마지막'),
                    newFoods: b.k,
                    recipe: b.r
                });
            });
            window.currentWeeklyPlan = weeklyPlan;
            return weeklyPlan;
        }
    }

    days.forEach((day, index) => {
        let dailyMenu = { day: day, type: '안전 밸런스 식단', recipe: null };

        if (index < 2 && urgentFoods.length > 0) {
            let uFood = urgentFoods[index % urgentFoods.length];
            let found = recipePool.find(r => r.name.includes(uFood) || r.ingredients.includes(uFood));
            if (found) { dailyMenu.recipe = found; dailyMenu.type = '냉장고 재고 소진'; }
        } 
        
        // 💡 새 테스트 날짜(수요일)에는 "전체 DB"에서 테스트 재료가 들어간 레시피를 찾음
                // 새 재료는 사흘을 지켜봐야 한다. 수·목·금 같은 것으로 이어 붙인다.
        // 이틀 뒤에 반응이 오는 경우가 있어서, 중간에 다른 새 재료가 끼면 원인을 못 찾는다.
        if (!dailyMenu.recipe && index >= 2 && index <= 4 && testPick) { 
            let found = testPick.recipe;
                        if (found) { 
                dailyMenu.recipe = found; 
                // ⚠️ type 은 건드리지 않는다. 카드 색을 정하는 조건이 이 글자를 그대로 본다.
                dailyMenu.type = '새 알레르기 테스트';
                dailyMenu.testStage = (index === 2) ? '첫날 · ' + planShow(testPick.food)
                                    : (index === 3) ? '2일째 · 지켜보기'
                                                    : '3일째 · 마지막';
            }
        } 
        
        if (!dailyMenu.recipe) {
            let found = recipePool.find(r => r !== lastRecipe) || recipePool[0];
            dailyMenu.recipe = found;
        }

        recipePool = recipePool.filter(r => r !== dailyMenu.recipe);
        if (recipePool.length === 0) recipePool = fridgeOrder(shuffle(safeValidRecipes)); 

        lastRecipe = dailyMenu.recipe;
        weeklyPlan.push(dailyMenu);
    });

    window.currentWeeklyPlan = weeklyPlan;
    return weeklyPlan;
};

// 메뉴 하나만 바꾸기
window.swapDailyRecipe = function(dayIndex) {
    const currentRecipeNames = window.currentWeeklyPlan.map(p => p.recipe.name);
    let freshRecipes = window.availableRecipePool.filter(r => !currentRecipeNames.includes(r.name));
    
    if (freshRecipes.length === 0) {
        freshRecipes = window.availableRecipePool.filter(r => r.name !== window.currentWeeklyPlan[dayIndex].recipe.name);
    }
    
    if (freshRecipes.length > 0) {
        // 냉장고에 재료가 있으면 없는 재료가 제일 적은 것들 중에서 고른다 (냉장고 재료로 되는 것 먼저)
        if (window.Fridge && window.Fridge.list().length) {
            const fs = new Set(window.Fridge.list());
            const sc = freshRecipes.map(r => ({ r: r, m: window.Fridge.score(r, fs, null).miss.length }));
            const best = Math.min.apply(null, sc.map(x => x.m));
            freshRecipes = sc.filter(x => x.m === best).map(x => x.r);
        }
        const newRecipe = freshRecipes[Math.floor(Math.random() * freshRecipes.length)];
        window.currentWeeklyPlan[dayIndex].recipe = newRecipe;
        window.currentWeeklyPlan[dayIndex].type = '변경됨';
        
        // 화면만 깔끔하게 즉시 다시 그림 (애니메이션 X)
        window.drawAutoPilotUI();
    }
};

window.renderAutoPilotUI = function() {
    const container = document.getElementById('autopilot-result-container');
    const triggerBox = document.getElementById('autopilot-trigger-box');
    
    if(triggerBox) triggerBox.style.display = 'none';
    if(container) container.style.display = 'block';

    container.innerHTML = `
        <div style="text-align:center; padding: 60px 20px; background:#FBF8F3; border-radius:16px; border:1px solid #EDE6DE;">
            <div style="color:#4A413C; font-weight:900; font-size:16px; margin-bottom:8px;">7일 식단표를 짜고 있어요</div>
            <div style="color:#A3958A; font-weight:600; font-size:13.5px;">${window.Fridge && window.Fridge.list().length ? '먹여본 재료와 냉장고를 보고 있어요' : '먹여본 재료와 알레르기 기록을 보고 있어요'}</div>
        </div>
    `;
    
    if(!document.getElementById('hide-scroll-style')) {
        const style = document.createElement('style');
        style.id = 'hide-scroll-style';
        style.innerHTML = `.hide-scroll::-webkit-scrollbar { display: none; } .hide-scroll { -ms-overflow-style: none; scrollbar-width: none; }`;
        document.head.appendChild(style);
    }

    setTimeout(() => {
        window.generatePremiumMealPlan();
        window.drawAutoPilotUI();
    }, 800); 
};

// 💡 [배냇함 PLUS] 달력 1초 자동 연동 기능 (Killer Feature)
window.applyPlanToCalendar = function() {
    const plan = window.currentWeeklyPlan;
    if (!plan || plan.length === 0) return window.showToast("먼저 식단표를 만들어 주세요");

    let records = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
    let today = window.currentPlanStart ? new Date(window.currentPlanStart) : new Date();

    plan.forEach((day, index) => {
        // 오늘부터 7일간의 날짜를 계산
        let targetDate = new Date(today);
        targetDate.setDate(today.getDate() + index);
        let dateStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;

        if (!records[dateStr]) records[dateStr] = [];
        // 다시 눌러도 같은 날에 '계획됨' 이 두 줄 생기지 않게 (예전 계획은 새 계획으로 바꾼다)
        records[dateStr] = records[dateStr].filter(r => !(r && r.type === 'meal' && String(r.amount || '').indexOf('계획됨') > -1));
        
        // 캘린더에 식단 꽂아넣기
        records[dateStr].push({ 
            type: 'meal', 
            menu: day.recipe.name, 
            amount: '계획됨', 
            reaction: '대기중',
            time: '오전'
        });
    });

    localStorage.setItem('tosil_food_calendar', JSON.stringify(records));
    renderCalendar(); // 달력 새로고침
    
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const s0 = new Date(today); s0.setHours(0, 0, 0, 0);
    window.showToast((s0 > t0 ? `${s0.getMonth() + 1}월 ${s0.getDate()}일부터` : '오늘부터') + ' 7일 식단을 달력에 넣었어요.');
    // 달력 위치로 스크롤 부드럽게 이동
    document.getElementById('cal-month-title').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

// 💡 화면 렌더링 독립 함수 (UI 밸런스 복구 및 공간 최적화)
/* 카드 머리의 날짜 ('10월 19일') — 식단표가 시작하는 날부터 */
function planDateLabel(index) {
    const s = window.currentPlanStart ? new Date(window.currentPlanStart) : new Date();
    s.setDate(s.getDate() + index);
    return `${s.getMonth() + 1}월 ${s.getDate()}일`;
}
/* 카드의 한 줄 설명: 새 재료는 사흘을 한 덩어리로 넣으니 '첫날 · 2일째 · 3일째' 를 보여 준다
   (예전엔 사흘 내내 '새 알레르기 테스트' 라서 매일 새 재료를 주는 것처럼 보였다) */
function planTypeLabel(day) {
    const t = String(day.type || '');
    if (t === '안전 밸런스 식단') return '먹어 본 재료로';
    if (t === '이미 먹어본 재료') return '먹어 본 재료로';
    if (t === '냉장고 재고 소진') return '냉장고 재료 먼저';
    if (t === '변경됨') return '바꾼 메뉴';
    if (t.indexOf('테스트') > -1) {
        const st = String(day.testStage || '').split(' · ');
        const nf = Array.isArray(day.newFoods) && day.newFoods.length ? day.newFoods : (st[0] === '첫날' && st[1] ? [st[1]] : []);
        const who = nf.length === 1 ? nf[0] : nf.length > 1 ? `새 재료 ${nf.length}가지` : '새 재료';
        return st[0] ? `${who} ${st[0]}` : who;
    }
    return t;
}
// 💡 화면 렌더링 독립 함수 (철분 파란색 변경, 중복 뱃지 삭제, 터치 장바구니 탑재!)
window.drawAutoPilotUI = function(highlightIndex = -1) {
    const container = document.getElementById('autopilot-result-container');
    const plan = window.currentWeeklyPlan;
    /* 우리 집 냉장고 — 카드마다 냉장고 재료로 되는지 (그릴 때마다 지금 냉장고로 센다. 냉장고를 고치면 다시 그린다) */
    const frSet = (window.Fridge && window.Fridge.list().length) ? new Set(window.Fridge.list()) : null;
    const frOf = (r) => frSet && r ? window.Fridge.score(r, frSet, null) : null;
    const frReady = frSet ? plan.filter(p => { const s = frOf(p.recipe); return s && !s.miss.length; }).length : 0;

    let allRequiredIngredients = [];
    plan.forEach(day => {
        if(day.recipe && day.recipe.ingredients) {
            allRequiredIngredients.push(...day.recipe.ingredients.split(',').map(i => i.trim().replace(/[0-9gml]+(ml|g)?/g, '').trim()));
        }
    });
    

    let prepCounts = {};
    allRequiredIngredients.forEach(item => {
        if(!item.includes('물') && !item.includes('쌀') && !item.includes('진밥') && !item.includes('현미유') && !item.includes('간장') && !item.includes('버터')) {
            prepCounts[item] = (prepCounts[item] || 0) + 1;
        }
    });

    let html = `
        <style>
            @keyframes cardPulse { 0% { transform: scale(1); background-color: #FFFFFF; } 50% { transform: scale(0.97); background-color: #F7F5FD; } 100% { transform: scale(1); background-color: #FFFFFF; } }
            .swapped-card { animation: cardPulse 0.4s ease-out forwards; }
            details > summary::-webkit-details-marker { display: none; }
            details[open] summary .arrow { transform: rotate(180deg); }
        </style>

                      <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 16px; padding: 0 4px;">
            <div style="flex: 1; min-width: 0;">
                <div style="font-size: 13px; font-weight: 800; color: #7F77DD; margin-bottom: 4px;">${planDateLabel(0)} ~ ${planDateLabel(6)}</div>
                <div data-plus-head style="font-size: 18px; font-weight: 900; color: #4A413C; letter-spacing: -0.5px;">우리 아기 7일 식단표</div>
                ${window.currentPlanWait ? `<div style="font-size: 12px; font-weight: 700; color: #8A6D00; margin-top: 6px; word-break: keep-all;">${window.currentPlanWait} 지켜보는 중이라 ${planDateLabel(0)}부터 짰어요</div>` : ''}
                ${window.Fridge ? `<div style="font-size: 12.5px; font-weight: 700; color: #7A6F68; margin-top: 6px; word-break: keep-all;">${frSet ? `냉장고에 있는 걸로 되는 날 ${frReady}일` : '냉장고에 재료를 담아 두면 그 재료부터 써요'} · <span onclick="window.Fridge.open()" style="color: #4A413C; font-weight: 800; text-decoration: underline; text-underline-offset: 3px; cursor: pointer;">${frSet ? '냉장고 고치기' : '담기'}</span></div>` : ''}
            </div>
        </div>
        
        <div class="hide-scroll" style="display: flex; gap: 12px; overflow-x: auto; padding-bottom: 16px; padding-top: 4px; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch;">
    `;

    plan.forEach((day, index) => {
        let bg = '#FFFFFF'; let border = '#EDE6DE'; let badgeBg = '#F2F0FC'; let badgeColor = '#7F77DD';
        if (day.type.includes('냉장고')) { bg = '#FFF5F5'; border = '#FECACA'; badgeBg = '#FFF0F1'; badgeColor = '#D32F2F'; }
        if (day.type.includes('테스트')) { bg = '#FFFAF0'; border = '#FDE68A'; badgeBg = '#FFF9E6'; badgeColor = '#B45309'; }
        if (day.type.includes('변경됨')) { bg = '#FFFFFF'; border = '#DDD9F5'; badgeBg = '#F0EEFB'; badgeColor = '#6A61CE'; }

        let cookTime = 0;
        if(day.recipe.recipe) {
            day.recipe.recipe.forEach(step => {
                const match = step.match(/(\d+)분/);
                if(match) cookTime += parseInt(match[1]);
            });
        }
        let timeTag = cookTime > 0 ? `<span style="font-size:11.5px; font-weight:800; color:#A3958A;">⏳ 약 ${cookTime + 5}분</span>` : '';

        // 💡 [디테일 1] 철분 듬뿍을 빨간색 ➔ 파란색(#7F77DD)으로 변경하여 경고와 차별화!
        let goalBadge = '';
        /* 282: '#철분듬뿍 · #장튼튼 · #체중쑥쑥 · #영양만점' — 효능이나 양을 약속하는 말이었다. 들어 있는 재료로 */
        if (day.recipe.goal === 'iron') goalBadge = '<span style="color:#7F77DD; font-weight:900; font-size:11.5px;">#철분</span>';
        else if (day.recipe.goal === 'poop') goalBadge = '<span style="color:#B45309; font-weight:900; font-size:11.5px;">#섬유질</span>';
        else if (day.recipe.goal === 'weight') goalBadge = '<span style="color:#059669; font-weight:900; font-size:11.5px;">#든든</span>';

        let allergenBadge = '';
        /* 283: 아직 안 먹여 본 큰 알레르기 재료가 든 메뉴에만 붙인다. 이미 먹여 본 달걀에 '⚠️계란주의' 가 붙으면
                '탈 없이 넘어간 달걀은 꾸준히 주세요' 와 어긋난다. 테스트 날은 카드 줄에 이미 적혀 있어서 안 붙인다 */
        const foundAllergens = (window.currentPlanUntested || []).filter(a => planHas(day.recipe, a)).map(planShow);
        if(foundAllergens.length > 0 && !day.type.includes('테스트')) {
            allergenBadge = `
                <span onclick="event.stopPropagation(); showAllergyInfo('${foundAllergens[0]}')" 
                      style="display:inline-block; color:#D32F2F; background:#FFF0F1; border:1px solid #FECACA; padding:3px 8px; border-radius:8px; font-size:10px; font-weight:900; cursor:pointer; vertical-align: middle;">
                    ${foundAllergens[0]} 처음
                </span>`;
        }

        let cardClass = index === highlightIndex ? 'swapped-card' : '';
        // 냉장고 줄 — 다 있으면 '냉장고 재료로 다 돼요', 하나 모자라면 '양파만 사면 돼요'
        const fz = frOf(day.recipe);
        const fridgeLine = !fz ? ''
            : `<div style="font-size: 11.5px; font-weight: 800; margin-top: 8px; word-break: keep-all; color: ${fz.miss.length ? '#8A5A00' : '#1F7A52'};">` +
              (!fz.miss.length ? (fz.have.length ? '냉장고 재료로 다 돼요' : '집에 있는 걸로 돼요')
               : fz.miss.length === 1 ? `${foodEsc(fz.miss[0])}만 사면 돼요` : `${fz.miss.length}가지 더 사야 해요`) + `</div>`;

        html += `
            <div class="${cardClass}" onclick="openCookingMode('${day.recipe.name}')" style="cursor: pointer; min-width: 170px; max-width: 170px; height: ${frSet ? 232 : 210}px; background: ${bg}; border: 1px solid ${border}; border-radius: 20px; padding: 20px; scroll-snap-align: center; flex-shrink: 0; box-shadow: 0 4px 12px rgba(0,0,0,0.02); display: flex; flex-direction: column;">
                
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px; align-items: center;">
                    <div style="font-size: 13px; font-weight: 900; color: #A3958A;">${planDateLabel(index)}</div>
                    <button onclick="event.stopPropagation(); swapDailyRecipe(${index})" style="font-size: 11.5px; font-weight: 800; color: #7A6F68; background: #FFFFFF; border:1px solid #DCD3C8; padding: 4px 10px; border-radius: 8px; cursor:pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.02); transition: 0.2s;">
                        교체
                    </button>
                </div>
                
                <div style="display:flex; align-items:center; gap:6px; margin-bottom: 8px;">
                    <div style="font-weight: 900; font-size: 18px; color: #4A413C; letter-spacing: -0.5px;">${day.day}요일</div>
                    ${allergenBadge}
                </div>
                
                <div style="display: inline-block; align-self: flex-start; color: ${badgeColor}; font-size: 11px; font-weight: 800; margin-bottom: 12px;">
                    • ${planTypeLabel(day)}
                </div>
                
                <div style="flex: 1; display: flex; align-items: flex-start;">
                    <div style="font-size: 14.5px; font-weight: 900; color: #4A413C; line-height: 1.4; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                        ${day.recipe.name}
                    </div>
                </div>
                ${fridgeLine}

                <div style="margin-top: auto; padding-top: 12px; border-top: 1px dashed ${border === '#EDE6DE' ? '#EDE6DE' : border}; display:flex; justify-content:space-between; align-items:center;">
                    ${timeTag}
                    ${goalBadge}
                </div>
            </div>
        `;
    });
    html += `</div>`;

    html += `
        <button onclick="applyPlanToCalendar()" style="width: 100%; background: #4A413C; color: #FFF; border: none; padding: 16px; border-radius: 14px; font-size: 15.5px; font-weight: 900; margin-bottom: 24px; cursor: pointer; box-shadow: 0 6px 16px rgba(0,0,0,0.1); transition: 0.2s; display:flex; align-items:center; justify-content:center; gap:8px;">
            이 식단표를 달력에 넣기
        </button>
    `;

    // 영양소마다 몇 번 나왔는지 센다
    let ironCnt = plan.filter(p => p.recipe.goal === 'iron').length;
    let poopCnt = plan.filter(p => p.recipe.goal === 'poop').length;
    let weightCnt = plan.filter(p => p.recipe.goal === 'weight').length;
    
    // 기본값 세팅
    let reportTitle = "골고루 먹는 식단";   // 광고 문구 같던 제목을 짧은 말로
    let reportColor = "#059669"; let reportBg = "#ECFDF5";
    
    // 가장 많이 포함된 식단에 맞춰 타이틀과 테마 색상 자동 변경! (철분은 파란색으로 통일)
    if (ironCnt >= 3) { reportTitle = "철분 챙기는 식단"; reportColor = "#7F77DD"; reportBg = "#F2F0FC"; } 
    else if (weightCnt >= 3) { reportTitle = "든든한 재료가 많은 식단"; reportColor = "#059669"; reportBg = "#ECFDF5"; }   // 282: '살 오르는' — 효능
    else if (poopCnt >= 3) { reportTitle = "섬유질 챙기는 식단"; reportColor = "#B45309"; reportBg = "#FFF9E6"; }   // 282: '응가 편한' — 효능

    // 아코디언(details)으로 깔끔하게 접어두면서, 누르면 상세 횟수가 나오도록!
    html += `
        <details style="background: #FFFFFF; border: 1px solid #EDE6DE; border-radius: 16px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
            <summary style="padding: 16px 20px; font-size: 14px; font-weight: 800; color: #4A413C; cursor: pointer; display: flex; justify-content: space-between; align-items: center; outline:none;">
                               <div data-plus-head style="display:flex; align-items:center; gap:8px;"><span style="font-size:16px;">📊</span> 이번 주 영양</div>
                <span class="arrow" style="color: #A3958A; display: inline-flex; transition: 0.3s;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span>
            </summary>
            <div style="padding: 0 20px 20px; border-top: 1px dashed #EDE6DE; margin-top: 4px; padding-top: 16px;">
                <div style="font-size: 14.5px; font-weight: 800; color: ${reportColor}; line-height: 1.4; margin-bottom: 8px;">
                    이번 주는 ${reportTitle}이에요
                </div>
                <div style="font-size: 13px; font-weight: 600; color: #7A6F68;">
                    철분 든 메뉴 ${ironCnt}번 · 섬유질 든 메뉴 ${poopCnt}번 · 든든한 메뉴 ${weightCnt}번
                </div>
            </div>
        </details>
    `;

    html += `
        <details style="background: #FFFFFF; border: 1px solid #EDE6DE; border-radius: 16px; margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
            <summary style="padding: 16px 20px; font-size: 14px; font-weight: 800; color: #4A413C; cursor: pointer; display: flex; justify-content: space-between; align-items: center; outline:none;">
               <div data-plus-head style="display:flex; align-items:center; gap:8px;"><span style="font-size:16px;">📋</span> 일주일 식단표 한눈에 보기</div>
                <span class="arrow" style="color: #A3958A; display: inline-flex; transition: 0.3s;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span>
            </summary>
            <div style="padding: 0 20px 20px; border-top: 1px dashed #EDE6DE; margin-top: 4px; padding-top: 12px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13.5px; text-align: left;">
                    <tbody>
                        ${plan.map((p, idx) => `
                            <tr style="border-bottom: 1px solid #F6F2EC;">
                                <td style="padding: 12px 4px; font-weight: 900; color: #4A413C; width: 40px;">${p.day}</td>
                                <td style="padding: 12px 4px; font-weight: 700; color: #7A6F68;">
                                    <span onclick="openCookingMode('${p.recipe.name}')" style="cursor:pointer;">${p.recipe.name}</span>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </details>
    `;

    /* ⚠️ 여기 '스마트 장보기 비서' 카드가 있었다 — 부족한 재료 목록과 '로켓프레시로 한 번에 담기' (쿠팡 고정 링크).
          쿠팡은 여러 상품을 밖에서 한 번에 담게 해 주지 않아서 그 말은 맞지 않았고,
          같은 일을 shoplist.js 의 '몇 개 사면 되나' 가 재료마다 한다 (그래서 이 카드는 그려지자마자 숨겨졌다). */

    container.innerHTML = html;
};
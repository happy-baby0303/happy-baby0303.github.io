// 🔔 파이어베이스 백그라운드 푸시 알림 수신기 (우렁각시)
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
    apiKey: "AIzaSyDyXVAf-uiqutmfCd5Bhh34bQmbnFynpas",
    authDomain: "happybaby-6de42.firebaseapp.com",
    projectId: "happybaby-6de42",
    storageBucket: "happybaby-6de42.firebasestorage.app",
    messagingSenderId: "1075311024495",
    appId: "1:1075311024495:web:b9212eab58802dabf9709a"
});

/* 🔔 알림을 누르면 그 화면으로 데려간다
   ⚠️ 이 줄은 반드시 firebase.messaging() '위' 에 있어야 한다.
      파이어베이스는 자기 알림이 눌리면 먼저 받아서 stopImmediatePropagation() 으로
      다른 처리기를 끊어버린다. 그래서 아래에 있던 우리 처리기는 한 번도 안 불렸고,
      알림을 눌러도 링크가 없으니 아무 데도 안 갔다.
      먼저 등록한 처리기가 먼저 불린다. 우리가 먼저 받는다. */
function linkOf(n) {
    // 서버가 실어 보낸 주소 (functions: fcmOptions.link 또는 data.link)
    var p = n && n.data && (n.data.FCM_MSG || n.data);
    var link = p && ((p.fcmOptions && p.fcmOptions.link) || (p.data && p.data.link) || p.link);
    if (link) return link;

    // 옛 서버가 보낸 알림 — 제목으로 짐작한다
    var t = (n && n.title) || '';
    if (t.indexOf('바통') > -1)      return './index.html?go=toolbox';
    if (t.indexOf('문답') > -1)      return './diary.html';
    if (t.indexOf('답') > -1)        return './diary.html';
    return './index.html';
}

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();

    var target;
    try {
        target = new URL(linkOf(event.notification), self.location.href);
        // 우리 앱 밖으로는 안 보낸다
        if (target.origin !== self.location.origin) target = new URL('./index.html', self.location.href);
    } catch (e) {
        target = new URL('./index.html', self.location.href);
    }
    target = target.href;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            for (var i = 0; i < list.length; i++) {
                var c = list[i];
                if ('navigate' in c) {
                    return c.navigate(target).then(function (x) { return (x || c).focus(); })
                            .catch(function () { return c.focus(); });
                }
            }
            return clients.openWindow(target);
        })
    );
});

const messaging = firebase.messaging();

// 🚨 여기를 수정했습니다! (중복 알림 방지)
messaging.onBackgroundMessage((payload) => {
    // 구글 파이어베이스가 알아서 알림을 띄우므로 우렁각시는 조용히 로그만 남깁니다!
    console.log('[SW] 백그라운드 푸시 수신 성공');
});

// (알림을 눌렀을 때 처리는 맨 위, firebase.messaging() 앞으로 옮겼다)

/* ============================================================
   💾 오프라인 엔진 — 다시 씀

   전에는 두 군데서 막혀 있었다.

     ① 파이어베이스 SDK 를 캐시에서 통째로 뺐다
        gstatic / googleapis 를 전부 return 시켰는데,
        거기엔 '움직이는 통신'(firestore 읽기·쓰기)만 있는 게 아니라
        '고정된 파일'(firebase-app.js 같은 SDK)도 같이 있었다.
        오프라인에서 SDK 를 못 받으니 window.db · window.auth 가
        아예 안 만들어지고, 앱은 켜져도 속이 빈 껍데기가 됐다.

     ② res.type === 'basic' 만 저장했다
        basic = 우리 서버 파일. CDN 에서 온 건 전부 'cors' 라 탈락.
        프리텐다드 폰트 · chart.js · html2canvas 가 하나도 안 담겼다.

   그래서 기준을 바꾼다. '어디서 왔나' 가 아니라 '움직이는 것인가' 로 나눈다.

       고정된 파일   담는다   SDK · 폰트 · 차트 · 우리 js 전부
       움직이는 통신  안 담는다 firestore 읽기 · 로그인 · 함수 호출 · 카카오

   ⚠️ 움직이는 통신은 캐시하면 안 된다.
      어제 수유 기록이 오늘 기록인 척 나오면 그게 더 위험하다.
      그쪽은 파이어베이스가 자기 오프라인 저장소(persistentLocalCache)로
      이미 처리하고 있다. 우리가 끼어들 자리가 아니다.
   ============================================================ */

const CACHE = 'baenaet-v360';

/* 우리 서버 파일 */
const ASSETS = [
    './',
    './index.html',
    './diary.html',
    './manifest.json',

    /* ⚠️ 자료 파일 셋이 빠져 있었다. 합쳐서 1.2MB 다.
          수유실 1,100곳 · 나들이 장소 · 축제 일정이 전부 여기 들어 있고,
          없으면 나들이 탭이 통째로 빈 화면이 된다.
          '데이터 안 터지면 못 쓴다' 던 것의 나머지 절반이 이거다. */
    './nursing.json',
    './places.json',
    './festivals.json',
    './style.css',
    './tune.css',        /* ⚠️ 빠져 있었다. 없으면 오프라인에서 글자 크기·모서리가 통째로 어긋난다 */
    './icon-512.png',
    './box.png',
    './box.webp',
    './icon-192x192.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png',
    './anniversaries.js',
    './babyphoto.js',
    './backbutton.js',
    './tour.js',            /* 로그인 없이 둘러보기 — 그림(tour/*.webp)은 열 때 받는다 */
    './freshen.js',
    './babytab.js',
    './bedtime.js',
    './carealarm.js',
    './nextstep.js',
    './pushcheck.js',
    './alarminfo.js',       /* 341: 알림 설정에 우리 아기 기준 */
    './feedback.js',
    './inapp.js',
    './bookshelf.js',
    './data.js',
    './diapersheet.js',
    './diary.js',
    './qacore.js',          /* 우리의 문답 — 홈과 문답 화면이 같이 쓴다 (diarylock.js 는 여기로 합쳤다) */
    './qamonth.js',         /* 한 달의 문답 — 새 달 홈 카드 · 달마다 다시 읽기 · 한 장 */
    './qabook.js',          /* 문답 책 파일 — 한 권을 인쇄할 수 있는 A5 PDF 로 (문답 화면) */
    './opsstats.js',        /* 관리자 화면 '숫자 보기' */
    './keepapp.js',         /* 안드로이드 브라우저로 쓰는 폰 — 플레이스토어 앱으로 받아 두기 */
    './tonight.js',         /* 육퇴 후 둘이 5분 — 밤에만 · 오늘 칸 · 오늘 질문 */
    './emergency119.js',
    './emoji.js',
    './emotion.js',
    './review.js',          /* 플레이 별점 창 */
    './widget.js',          /* 바탕화면 위젯 자료 */
    './expiryalert.js',
    './export.js',
    './feverguard.js',
    './firstfill.js',
    './firstwords.js',
    './fit.js',
    './sheetfit.js',
    './graveyard.js',
    './home.js',
    './homefix.js',
    './icons.js',
    './idle.js',
    './sealsoon.js',
    './vaccine.js',
    './homelayout.js',
    './infopick.js',
    './iospush.js',
    './iosguide.js',        /* 359: 아이폰 홈 화면에 두기 */
    './joinwelcome.js',     /* 360: 초대받아 들어온 폰의 첫 화면 */
    './libraryplus.js',
    './memories.js',
    './memorybox.js',
    './boxfill.js',
    './milestonebook.js',
    './milestonesync.js',
    './mobile.js',
    './monthcard.js',
    './monthgift.js',
    './newbadge.js',
    './notes.js',
    './nursing.js',
    './openhours.js',
    './outingreturn.js',
    './outingsmart.js',
    './paperbook.js',
    './photobook.js',
    './photos.js',
    './grandhome.js',
    './ledgersync.js',      /* 가계부 합치기 */
    './growthref.js',       /* 성장: WHO 또래 기준 */
    './growthsync.js',      /* 성장: 두 폰이 같은 기록 */
    './growth.js',          /* 성장 화면 */
    './develop.js',         /* 발달 지도 (성장 안 두 번째 칸) */
    './growmonth.js',       /* 이달의 자람 (발달 지도 맨 위 한 장) */
    './hotdeal.js',         /* 얼마였지 (예전 핫딜 계산기) */
    './formula.js',         /* 퐁당맘마 */
    './opened.js',          /* 언제깠지 같이 보기 */
    './reviewlogin.js',     /* 심사용 로그인 창 */
    './cube.js',            /* 냉장고 */
    './baton.js',           /* 바통터치 같이 보기 */       /* 할머니 · 할아버지 화면 */
    './placefilter.js',
    './playdata.js',
    './postcard.js',
    './premium.js',
    './receiptData.js',
    './remind.js',
    './rolelock.js',
    './sitterplus.js',
    './duty.js',
    './script.js',
    './daysum.js',          /* 343: 하루 요약 */
    './visitbrief.js',      /* 344: 소아과 진료 브리핑 */
    './batonshop.js',       /* 347: 바통터치 장보기 */
    './handnote.js',        /* 348: 넘겨줄 말 */
    './firstrec.js',        /* 354: 처음 온 집 첫 기록 */
    './nightplan.js',       /* 355: 밤 교대 */
    './statweek.js',
    './stage.js',
    './heartbeat.js',
    './tenmonths.js',
    './familynews.js',
    './applycal.js',
    './readylist.js',
    './prepstage.js',
    './sealed.js',
    './settingscards.js',
    './sleepsync.js',
    './sosplus.js',
    './firstaid.js',        /* 339: 응급 처치 화면 (열경련 시간 재기 · 돌 전 / 돌 지난 아이) */
    './theme.js',
    './night.js',           /* 밤 화면 (설정 '화면') */
    './shared/safenet.js',
    './playlite.js',
    './native.js',
    './safesync.js',
    './timewheel.js',       /* 시간 바퀴 — 손가락을 직접 따라간다 (sleeppicker · 기록 바퀴가 같이 쓴다) */
    './sleeppicker.js',
    './kakaoname.js',
    './shared/babyage.js',  /* 이른둥이 교정 나이 셈 (본 앱 · 큐레이터가 같이 쓴다) */
    './preterm.js',
    './weekly.js',          /* 이번 주 한 장 */
    './daysend.js',         /* 하루 끝 짝꿍에게 */
    './carelog.js',         /* 가족 장부 — 두 폰이 같은 숫자를 낸다 */
    './recap.js',           /* 50일 · 백일 · 돌 한 장 */
    './joinhello.js',       /* 초대로 들어오면 초대한 사람에게 '들어왔어요' */
    './partnercard.js',     /* 짝꿍이 없는 집 홈의 첫 할 일 — 초대하기 · 들어왔어요 */
    './nightcard.js',       /* 밤사이 — 아침에 어젯밤 한 장 */
    './shared/topping.js',
    './shared/foodfamily.js',   /* 이름이 달라도 같은 재료 (달걀 = 계란) — 토핑 기록 · 이유식이 같이 쓴다 */
    './toppingtrack.js',
    './foodcalsync.js',
    './fridgesync.js',
    './curatorfavs.js',
    './curatorstate.js',
    './recordguard.js',
    './quickrec.js',        /* 기록 한 번에 — 지난번 그대로 골라 두기 */
    './sleepguard.js', './sleepwindow.js',      /* 잊은 잠 타이머 · 다시 졸릴 때 */
    './sleepsound.js',      /* 재우기 소리 */
    './recundo.js',         /* 방금 기록 되돌리기 */
    './familyhome.js',
    './accountswitch.js',
    './plusfree.js',
    './toolbrief.js',
    './voice.js',
    './voicereel.js',
    './waveform.js',

    /* ⚠️ 큐레이터 다섯 곳이 통째로 빠져 있었다.
          PLUS 열아홉 개가 거기 들어 있는데, 데이터가 끊기면
          돈 낸 사람이 유료 기능을 못 연다.
          각 폴더의 화면과 자료만 담는다 — 나머지는
          한 번 열어보면 fetch 핸들러가 알아서 담는다. */
    './bottle/index.html',    './bottle/data.js',    './bottle/app.js',    './bottle/style.css',
    './stroller/index.html',  './stroller/data.js',  './stroller/app.js',  './stroller/style.css',  './stroller/strollerused.js',  './stroller/strollerlimit.js',  './stroller/strollermatch.js',  './stroller/strollertrunk.js',  './stroller/strollergo.js',
    './carseat/index.html',   './carseat/data.js',   './carseat/app.js',   './carseat/style.css',   './carseat/carseatcrash.js',
    './food/index.html',      './food/data.js',      './food/app.js',      './food/style.css',      './food/fridge.js',
    './toy/index.html',       './toy/data.js',       './toy/app.js',       './toy/style.css',       './toy/toysafety.js',       './toy/playnow.js',       './toy/playstage.js',       './toy/toyorder.js',       './toy/toygift.js',
    './shared/babyswitch.js', './shared/plusmark.js',
    './shared/plusgate.js',
    './shared/settle.js',
    './shared/night.js',      /* 큐레이터 밤 화면 (설정 '화면') */
    './shared/favsync.js',
    './shared/curatorback.js',
    './shared/bn.svg',      /* 큐레이터 그림 (육아정보 탭 · 큐레이터 위 탭) */
    './shared/marks.js',    /* 큐레이터 이모지 → 배냇함 표시 */
    './shared/familysend.js',
    './shared/handoff.js', './shared/handoffcards.js',   /* 다 쓴 물건 보내기 (큐레이터 넷) */
    './carseat/carseatown.js',
    './shared/curatorlite.js', './shared/curatorui.js'
];

/* 바깥에서 오는데 '고정된' 것들 — 이게 없으면 오프라인에서 앱이 안 산다 */
const VENDOR = [
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js',
    'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.8/dist/web/static/pretendard.css',
    'https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js',   /* index.html 과 같은 주소 (판 번호를 묶었다) */
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

/* 움직이는 통신 — 손대지 않고 그냥 흘려보낸다 */
function isLive(url) {
    return /firestore\.googleapis\.com/.test(url)
        || /identitytoolkit\.googleapis\.com/.test(url)
        || /securetoken\.googleapis\.com/.test(url)
        || /firebasestorage\.googleapis\.com/.test(url)
        || /firebaseinstallations\.googleapis\.com/.test(url)
        || /fcmregistrations\.googleapis\.com/.test(url)
        || /\.firebaseio\.com/.test(url)
        || /cloudfunctions\.net/.test(url)
        || /kakao(cdn)?\.(com|net)/.test(url)
        || /kapi\.kakao\.com/.test(url)
        || /googletagmanager\.com/.test(url)
        || /google-analytics\.com/.test(url);
}

self.addEventListener('install', (e) => {
    e.waitUntil((async () => {
        const c = await caches.open(CACHE);

        // 한 개가 실패해도 나머지는 담는다. 하나 때문에 전부 날리지 않는다.
        await Promise.all(ASSETS.map(u =>
            c.add(u).catch(err => console.warn('[SW] 우리 파일 캐시 실패(무시):', u))
        ));

        await Promise.all(VENDOR.map(u =>
            c.add(new Request(u, { mode: 'cors' }))
             .catch(err => console.warn('[SW] 외부 파일 캐시 실패(무시):', u))
        ));
    })());
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys().then(keys =>
        Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ));
    self.clients.claim();
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;

    const url = e.request.url;
    if (!/^https?:/.test(url)) return;
    if (isLive(url)) return;                 // 움직이는 통신은 그대로 통과

    e.respondWith((async () => {
        try {
            const res = await fetch(e.request);

            /* basic(우리 서버) 과 cors(CDN) 둘 다 담는다.
               opaque 는 내용을 볼 수 없어 담아도 쓸모가 없으니 뺀다. */
            if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
                const clone = res.clone();
                /* ⚠️ 우리 서버 주소는 '?' 뒤를 떼고 담는다.
                      '?v=시각' 처럼 매번 다른 주소를 그대로 담아서, 같은 파일이 앱을 열 때마다
                      한 벌씩 더 쌓였다 (한 달이면 수십 MB). 꺼낼 때도 ignoreSearch 로 꺼내므로
                      떼고 담아도 똑같이 찾는다. 이번 버전으로 바뀌면 쌓인 옛 칸은 통째로 지워진다. */
                const sameOrigin = url.indexOf(self.location.origin) === 0;
                const key = sameOrigin ? url.split('?')[0] : e.request;
                caches.open(CACHE).then(c => c.put(key, clone)).catch(() => {});
            }
            return res;

        } catch (err) {
            const cached = await caches.match(e.request, { ignoreSearch: true });
            if (cached) return cached;

            if (e.request.mode === 'navigate') {
                const home = await caches.match('./index.html', { ignoreSearch: true });
                if (home) return home;
            }

            return new Response('', { status: 503, statusText: 'Offline' });
        }
    })());
});

/* 새 버전이 준비되면 앱이 바로 갈아탈 수 있게 */
self.addEventListener('message', (e) => {
    if (e.data === 'skipWaiting') self.skipWaiting();
});
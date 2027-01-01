/**
 * 배냇함 Cloud Functions — 전체 2세대(v2)
 * ------------------------------------------------------------------
 * 📍 리전 배치
 *  - kakaoCustomAuth  : us-central1     (앱의 getFunctions(app) 와 짝)
 *  - reviewCustomAuth : us-central1     ← 구글 플레이 심사원 전용 로그인 (카카오를 거치지 않음)
 *  - sendFamilyPush   : asia-northeast3 (서울)
 *  - deleteUserAccount: asia-northeast3 (서울)  ← 이번에 제대로 다시 씀
 *  - bedtimeReminder  : asia-northeast3 (서울 / 15분마다)   ← 육퇴 알림
 *  - countWaitlist    : asia-northeast3 (대기명단 카운터)
 *  - stageDaily       : asia-northeast3 (서울 / 매일 아침 9:05 · 10:05) ← 9시: 임신 주차 · 신청 마감, 10시: 바꿀 때 알림
 *  - careReminder     : asia-northeast3 (서울 / 5분마다)    ← 수유 · 기저귀 · 졸릴 때 알림
 *  - (nextStepDaily 는 stageDaily 에 합쳤다 — 예약 작업은 결제 계정마다 3개까지 무료, 넷째부터 하나에 한 달 $0.10)
 *  - pushCheck        : asia-northeast3 (서울)              ← 앱의 '알림 점검'
 *  - sendFeedback     : asia-northeast3 (서울)              ← 앱의 '의견 보내기'
 *  - myFeedback       : asia-northeast3 (서울)              ← 의견 보내기 창 아래 '보낸 의견과 답장'
 *  - feedbackInbox    : asia-northeast3 (서울)              ← 관리자 화면 '의견함'
 *  - replyFeedback    : asia-northeast3 (서울)              ← 의견함에서 답장 → 보낸 사람 폰으로 알림
 *
 * ⚠️ 이 파일을 고치면 꼭 배포해야 서버에 반영된다 (깃허브에 올리는 것과 별개)
 *      functions 폴더가 있는 곳(육아메이트 폴더)에서
 *      firebase deploy --only functions
 *    '지워도 되냐(delete)' 고 물으면 No. 여기 없는 함수를 지우겠다는 뜻이다.
 * ------------------------------------------------------------------
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const axios = require("axios");
const crypto = require("crypto");
const { defineSecret } = require("firebase-functions/params");

admin.initializeApp();

// 서울 리전 옵션 (푸시 / 탈퇴)
const SEOUL = { region: "asia-northeast3", maxInstances: 10 };
// 리전 미지정 = us-central1 (카카오 로그인 — 앱의 getFunctions(app)와 짝이 맞음)
const US = { maxInstances: 10 };

// 스토리지 버킷 (명시해두면 환경이 바뀌어도 안 흔들린다)
const BUCKET = "happybaby-6de42.firebasestorage.app";

// 앱 주소 — 알림을 눌렀을 때 여는 곳 (https 여야 한다)
const APP_URL = "https://happy-baby0303.github.io/";

/* ==================================================================
 * 💛 1. 카카오 로그인 우회 서버 (2세대 / us-central1)
 * ================================================================== */
exports.kakaoCustomAuth = onCall(US, async (request) => {
  const token = request.data && request.data.token;

  if (!token) {
    throw new HttpsError("invalid-argument", "카카오 토큰이 전달되지 않았습니다.");
  }

  try {
    const kakaoResponse = await axios.get("https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${token}` },
    });

    const kakaoUser = kakaoResponse.data;
    const uid = `kakao:${kakaoUser.id}`;

    const firebaseToken = await admin.auth().createCustomToken(uid);

    /* 카카오 이름도 같이 돌려준다. 앱이 로그인할 때마다 이름 자리에 '육아동지' 를 박아 넣었다.
       (카카오 디벨로퍼스의 '닉네임' 동의 항목이 꺼져 있으면 빈칸으로 간다 → 앱이 '꿈이 아빠' 로 부른다) */
    const account = kakaoUser.kakao_account || {};
    const profile = account.profile || {};
    const props = kakaoUser.properties || {};
    const nickname = String(profile.nickname || props.nickname || "").slice(0, 30);
    const thumb = profile.is_default_image ? "" : String(profile.thumbnail_image_url || props.thumbnail_image || "");
    return { customToken: firebaseToken, nickname, thumbnail: thumb.replace(/^http:\/\//, "https://") };
  } catch (error) {
    logger.error("카카오 로그인 에러", error);
    throw new HttpsError("internal", "카카오 로그인 처리 중 서버 에러가 발생했습니다.");
  }
});

/* ==================================================================
 * 🧪 1-2. 심사용 로그인 (2세대 / us-central1) — 구글 플레이 심사원 전용
 *
 *   카카오는 해외 · 새 폰에서 들어오는 로그인을 '의심스러운 로그인' 으로 보고,
 *   계정의 2단계 인증을 꺼 둬도 카카오톡이 깔린 원래 폰에서 확인하라고 한다.
 *   심사원은 그 폰이 없어서 시작 화면에서 막혔다
 *   (플레이 콘솔 반려: '기기 인증으로 제한된 로그인 사용자 인증 정보').
 *   카카오를 거치지 않고, 아이디 · 비밀번호를 여기서 확인해 심사용 계정 하나로만 들여보낸다.
 *
 *   - 비밀번호는 코드에 두지 않는다 (이 저장소는 공개다). 비밀 저장소에 둔다. 처음 한 번:
 *       firebase functions:secrets:set REVIEW_PASS     ← 물으면 비밀번호를 직접 친다 (10자 이상)
 *       firebase deploy --only functions:reviewCustomAuth
 *   - 아이디는 'review' 하나, 계정도 늘 하나 (kakao:review).
 *     카카오로 들어온 계정과 같은 모양이라 보안 규칙 · 다른 함수가 똑같이 대한다.
 *   - 앱에서 여는 곳: 시작 화면의 상자 그림을 다섯 번 빠르게 (reviewlogin.js)
 * ================================================================== */
const REVIEW_PASS = defineSecret("REVIEW_PASS");
const REVIEW_ID = "review";
const REVIEW_UID = "kakao:review";

exports.reviewCustomAuth = onCall({ ...US, secrets: [REVIEW_PASS] }, async (request) => {
  const id = String((request.data && request.data.id) || "").trim().toLowerCase();
  // trim both: 복사해 붙여 넣을 때 따라온 앞뒤 빈칸 · 줄바꿈은 무시한다 (비밀 저장소에 넣을 때도, 심사원이 플레이 콘솔에서 복사할 때도)
  const pass = String((request.data && request.data.pass) || "").trim();
  const want = String(REVIEW_PASS.value() || "").trim();
  const hash = (s) => crypto.createHash("sha256").update(s, "utf8").digest();
  const ok = want.length >= 10 && id === REVIEW_ID && crypto.timingSafeEqual(hash(pass), hash(want));
  if (!ok) {
    logger.warn("심사용 로그인 실패", { id: id.slice(0, 40) });
    await new Promise((r) => setTimeout(r, 800));   // 마구 넣어 보는 걸 늦춘다
    throw new HttpsError("permission-denied", "ID or password is incorrect.");
  }
  const customToken = await admin.auth().createCustomToken(REVIEW_UID);
  return { customToken, nickname: "Reviewer", thumbnail: "" };
});

/* ==================================================================
 * 🔔 2. 가족에게 푸시 알림 보내기 (2세대 / 서울)
 * ================================================================== */
exports.sendFamilyPush = onCall(SEOUL, async (request) => {
  const senderUid = request.auth && request.auth.uid;
  if (!senderUid) return { success: false, error: "로그인이 필요합니다." };

  const { syncCode, title, body, excludeToken, link, skipRoles } = request.data || {};
  if (!syncCode) return { success: false, error: "가족 코드가 없습니다." };

  /* 알림을 누르면 갈 곳 (예: "diary.html", "index.html?go=toolbox")
     우리 앱 안의 상대 주소만 받는다. 바깥 주소는 버린다 — 가짜 링크로 남의 사이트에 보내지 못하게. */
  const path = (typeof link === "string" && /^[a-zA-Z0-9_\-./?=&]{1,80}$/.test(link) &&
                !link.startsWith("/") && !link.includes("..") && !link.includes("//"))
    ? link : "";
  // 링크가 없으면 싣지 않는다 → sw.js 가 제목으로 짐작한다 (바통 → 툴박스)
  const linkData = path ? { data: { link: path } } : {};
  const linkWeb  = path ? { fcmOptions: { link: APP_URL + path } } : {};

  try {
    const db = admin.firestore();

    const familyDoc = await db.collection("families").doc(String(syncCode)).get();
    if (!familyDoc.exists) return { success: false, error: "가족방이 없습니다." };

      // members 는 { uid: "master" } 형태의 객체다. 옛 배열도 받아준다.
    const raw = familyDoc.data().members || {};
    const all = Array.isArray(raw) ? raw : Object.keys(raw);

    /* ⚠️ 이 방 사람인지 아무도 확인하지 않고 있었다.
          가족 코드는 "TS-" + 영숫자 8자다. 남의 코드를 알거나 찍으면
          로그인만 한 상태로 그 집에 아무 제목·본문이나 띄울 수 있었다.
          아기 이름을 넣은 가짜 알림은 부모에게 그대로 먹힌다.
          보내는 사람이 이 방 사람인지부터 본다. */
    if (!all.includes(senderUid)) {
      logger.warn("가족방 밖에서 온 푸시 요청", { syncCode, senderUid });
      return { success: false, error: "이 가족방의 구성원이 아닙니다." };
    }

    /* 부부 문답처럼 엄마 · 아빠 둘만의 알림은 도우미(할머니 · 시터 선생님)에게 안 보낸다.
       ⚠️ 보낸 사람만 빼고 방 사람 모두에게 갔다. 아빠가 문답에 답하면 할머니 폰에도
          "아빠가 답을 남겼어요 · 내 답을 쓰면 서로 보여요" 가 떴다. 할머니는 쓸 수도 없는 글이다.
       skipRoles 가 없으면 예전처럼 모두에게 간다 (바통 · 육퇴 알림은 그대로). */
    const skip = Array.isArray(skipRoles)
      ? skipRoles.filter((r) => typeof r === "string").slice(0, 5) : [];
    const targetUids = all.filter((uid) => uid !== senderUid &&
      !(skip.length && !Array.isArray(raw) && skip.includes(raw[uid])));
    if (targetUids.length === 0) {
      logger.warn("가족방에 상대가 없음", { syncCode, senderUid, members: all });
      return { success: false, error: "알림을 보낼 가족이 없습니다." };
    }

    const tokenMap = new Map();
    for (let i = 0; i < targetUids.length; i += 10) {
      const chunk = targetUids.slice(i, i + 10);
      const snap = await db
        .collection("users")
        .where("firebase_uid", "in", chunk)
        .get();
      snap.forEach((doc) => {
        const d = doc.data();
        if (d.push_baton === false) return;   // 이 사람은 바통터치 알림을 껐다

        /* ⚠️ 예전엔 fcm_token 하나만 읽어서, 기기 한 대만 알림을 받았다.
              폰·태블릿·컴퓨터를 같이 쓰면 마지막에 연 것만 받는 구조였다.
              이제 fcm_tokens 배열을 읽는다. 옛 필드도 같이 본다 —
              앱을 아직 안 켠 사람은 배열이 없기 때문이다. */
        const list = Array.isArray(d.fcm_tokens) ? d.fcm_tokens.slice() : [];
        if (d.fcm_token && !list.includes(d.fcm_token)) list.push(d.fcm_token);
        list.forEach((t) => { if (t) tokenMap.set(t, doc.id); });
      });
    }

    /* ⚠️ uid 로만 걸러내면 내 알림이 내 폰으로 돌아오는 걸 못 막는다.
          토큰이 어느 user 문서에 적혔는지는 로그인 시점에 따라 어긋날 수 있고
          (firebase_uid 를 localStorage 캐시에서 읽어 저장한 적이 있다),
          한 사람이 계정을 두 번 만들면 uid 가 둘이 된다.

          보낸 기기의 토큰 자체를 뺀다. 이건 어긋날 수가 없다.
          내가 누른 일로 내 폰이 울리는 일은 이제 없다. */
    const drop = new Set(
      (Array.isArray(excludeToken) ? excludeToken : [excludeToken]).filter(Boolean)
    );
    const tokens = [...tokenMap.keys()].filter((t) => !drop.has(t));

    logger.info("푸시 대상", {
      syncCode, targetUids, tokenCount: tokens.length, dropped: drop.size,
    });
    if (tokens.length === 0) {
      logger.warn("푸시 토큰 없음", { syncCode, targetUids });
      return {
        success: false,
        error: "상대방이 알림 허용을 안 했거나 토큰이 저장되지 않았습니다.",
      };
    }

    const response = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title, body },
      ...linkData,
      webpush: {
        // ⚠️ '급함' 표시가 없으면 폰이 절전 중일 때 한참 늦게 온다 (아래 '알림 공통' 참고)
        headers: { Urgency: "high", TTL: String(TTL.family) },
        notification: {
          title,
          body,
          icon: "/icon-192x192.png",
          // badge: "/icon-badge.png",   // ⚠️ 컬러 PNG 는 안드로이드 상태바에서 흰 네모가 된다
        },
        // ⚠️ 이게 없어서 알림을 눌러도 어디로 갈지 몰랐다 (sw.js 가 먼저 받아서 이 주소로 보낸다)
        ...linkWeb,
      },
      android: { priority: "high" },
      apns: { payload: { aps: { sound: "default" } } },
    });

    const deadTokens = [];
    response.responses.forEach((r, idx) => {
      if (r.success) return;
      const code = r.error && r.error.code;
      logger.warn("푸시 개별 실패", { code, message: r.error && r.error.message });
      // ⚠️ invalid-argument 는 빼야 한다. 글이 잘못돼도 이 코드가 나오는데, 그걸 죽은 토큰으로 보면 가족 전원의 토큰이 지워진다
      if (DEAD_CODES.has(code)) {
        deadTokens.push(tokens[idx]);
      }
    });

    /* ⚠️ 죽은 토큰만 정확히 뺀다.
          예전엔 fcm_token 필드를 통째로 지워서,
          기기 하나가 죽으면 그 사람 알림이 전부 끊겼다. */
    await Promise.all(
      deadTokens.map((t) => {
        const update = { fcm_tokens: admin.firestore.FieldValue.arrayRemove(t) };
        return db
          .collection("users")
          .doc(tokenMap.get(t))
          .get()
          .then((snap) => {
            // 옛 단일 필드가 마침 그 죽은 토큰이면 그것도 지운다
            if (snap.exists && snap.data().fcm_token === t) {
              update.fcm_token = admin.firestore.FieldValue.delete();
            }
            return db.collection("users").doc(tokenMap.get(t)).update(update);
          })
          .catch(() => {});
      })
    );

    logger.info("푸시 발송 결과", {
      total: tokens.length,
      success: response.successCount,
      fail: response.failureCount,
    });

    return {
      success: response.successCount > 0,
      sent: response.successCount,
      failed: response.failureCount,
    };
  } catch (error) {
    logger.error("푸시 에러", error);
    return { success: false, error: error.message };
  }
});

/* ==================================================================
 * 🧹 3. 회원 탈퇴 (2세대 / 서울)
 *
 *    예전 버전은 users 문서와 인증 계정만 지웠다.
 *    사진·소리·편지·기록은 파이어베이스에 그대로 남아 있었다.
 *    "계정을 지웠는데 아기 사진이 서버에 남아 있다" 는 건
 *    스토어 정책 위반이기도 하고, 무엇보다 약속을 어기는 일이다.
 *
 *    규칙은 단순하다.
 *      · 내가 그 방의 마지막 사람이면  → 방을 통째로 정리한다
 *      · 짝꿍이 남아 있으면            → 나만 빠진다 (짝꿍의 배냇함은 지킨다)
 *      · 내가 올린 파일                → 남겨둘 사람이 없으면 전부 삭제
 *                                        (있으면 사용자가 고른 대로)
 * ================================================================== */

// 가족코드마다 컬렉션이 따로 생기는 구조라 접두어를 모아둔다.
// 새 모듈을 만들면 여기에 한 줄 추가할 것.
const FAMILY_PREFIXES = [
  "tracker", "fever", "growth", "cube", "ledger", "routine", "settings",
  "nightduty", "baton", "photos", "voices", "sealed", "words", "notes",
  "parentNotice", "diary", "letters",
];

/* ⚠️ 다둥이 꼬리표는 "_2" 가 아니다.
      script.js 가 '_' + 시각 (예: _1726712345678) 으로 만든다.
      그래서 둘째·셋째 사진·기록은 탈퇴해도 서버에 그대로 남았다. (스토어 데이터 삭제 정책 위반)
      접두어·꼬리표 목록에 기대지 않는다. 전체 컬렉션을 훑어서
      '두 번째 조각이 이 방 코드' 인 것을 전부 지운다 — 보안 규칙이 방을 가르는 기준과 같다. */
const BABY_SUFFIXES = ["", "_2", "_3", "_4"];

// 내가 올린 파일이 사는 곳 (전부 uid 로 나뉘어 있다)
const STORAGE_ROOTS = ["memories", "voices", "profiles", "mamsuda"];

async function purgeFamilyData(db, code) {
  const names = new Set();
  for (const prefix of FAMILY_PREFIXES) {
    for (const suffix of BABY_SUFFIXES) names.add(`${prefix}_${code}${suffix}`);
  }
  try {
    const cols = await db.listCollections();
    cols.forEach((c) => { if (c.id.split("_")[1] === code) names.add(c.id); });
  } catch (e) {
    logger.warn("컬렉션 목록 실패 — 접두어 목록으로만 정리", { message: e.message });
  }
  for (const name of names) {
    try {
      await db.recursiveDelete(db.collection(name));
    } catch (e) {
      logger.warn("컬렉션 정리 실패", { name, message: e.message });
    }
  }
  // 가족 소식 페이지(news/{긴 번호}) 는 가족 코드 칸에 있지 않다. family 필드로 찾아 지운다
  try {
    const ns = await db.collection("news").where("family", "==", code).get();
    await Promise.all(ns.docs.map((d) => d.ref.delete().catch(() => {})));
  } catch (e) {
    logger.warn("소식 페이지 정리 실패", { code, message: e.message });
  }
  // 돌봄 도우미가 엄마 · 아빠에게 보낸 사진 (스토리지 senior_photos/{가족코드}/)
  // ⚠️ 사람 단위(uid) 폴더가 아니라 가족 단위라서, 방을 정리해도 이 사진들만 남아 있었다
  try {
    await admin.storage().bucket(BUCKET).deleteFiles({ prefix: `senior_photos/${code}/`, force: true });
  } catch (e) {
    logger.warn("도우미 사진 정리 실패", { code, message: e.message });
  }
  await db.collection("stagepush").doc(code).delete().catch(() => {});   // 임신 · 신청 알림 장부
  await db.collection("reminders").doc(code).delete().catch(() => {});
  await db.collection("families").doc(code).delete().catch(() => {});
}

async function purgeMyStorage(uid) {
  const bucket = admin.storage().bucket(BUCKET);
  for (const root of STORAGE_ROOTS) {
    try {
      await bucket.deleteFiles({ prefix: `${root}/${uid}/`, force: true });
    } catch (e) {
      logger.warn("파일 정리 실패", { root, message: e.message });
    }
  }
}

async function purgeMyPosts(db, uid) {
  const cols = ["community", "community_posts", "community_comments"];
  const fields = ["firebase_uid", "uid", "authorId"];
  for (const col of cols) {
    for (const field of fields) {
      try {
        const snap = await db.collection(col).where(field, "==", uid).get();
        await Promise.all(snap.docs.map((d) => d.ref.delete().catch(() => {})));
      } catch (e) { /* 인덱스 없거나 컬렉션 없음 — 넘어간다 */ }
    }
  }
}

/* ============================================================
   가족 폰 위젯에 신호 (widgetPing) — 앱 1.1.5 의 바탕화면 위젯
   ⚠️ 짝꿍 폰에서 남긴 기록은, 내 폰에서 앱을 열어야 위젯에 들어왔다. 그 사이 위젯은 틀린 시간을 보여 줬다.
   기록 요약이 바뀐 폰(웹 · 아이폰 · 앱 누구든, widget.js)이 부른다 →
   같은 방 사람 중 위젯을 놓은 폰(users.widget_tokens)에만 '화면에 안 뜨는 데이터 푸시' 를 보낸다.
   받는 폰은 앱이 꺼져 있어도 위젯만 고친다 (WidgetMessagingService · 더 나중 기록만 받는다).
   비용: 부를 때마다 함수 1번 + 읽기 2 ~ 3번 (가족방 1 · 사람 문서). FCM 은 무료.
   ============================================================ */
exports.widgetPing = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  if (!uid) return { ok: false, error: "login" };
  const { syncCode, w, excludeToken } = request.data || {};
  if (typeof syncCode !== "string" || !/^[A-Za-z0-9_-]{4,40}$/.test(syncCode) || !w || typeof w !== "object") {
    return { ok: false, error: "bad" };
  }
  // 시각은 숫자만 (2100년 앞), 이름 20자, 아기 꼬리표 30자
  const t = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n < 4102444800000 ? Math.floor(n) : 0; };
  const payload = {
    baby: String(w.baby || "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 30),
    name: String(w.name || "").slice(0, 20),
    birth: t(w.birth), feed: t(w.feed), diaper: t(w.diaper), sleep: t(w.sleep), wake: t(w.wake),
    at: Date.now(),
  };
  try {
    const db = admin.firestore();
    const fam = await db.collection("families").doc(syncCode).get();
    if (!fam.exists) return { ok: false, error: "no family" };
    const raw = fam.data().members || {};
    const all = Array.isArray(raw) ? raw : Object.keys(raw);
    if (!all.includes(uid)) return { ok: false, error: "not member" };      // 이 방 사람만
    const others = all.filter((u) => u !== uid);
    if (!others.length) return { ok: true, sent: 0 };

    const owner = new Map();   // 토큰 → users 문서
    for (let i = 0; i < others.length; i += 10) {
      const snap = await db.collection("users").where("firebase_uid", "in", others.slice(i, i + 10)).get();
      snap.forEach((d) => {
        const list = d.data().widget_tokens;
        if (Array.isArray(list)) list.forEach((tk) => { if (tk) owner.set(tk, d.id); });
      });
    }
    if (excludeToken) owner.delete(String(excludeToken));   // 보낸 폰 자신은 빼고
    const tokens = [...owner.keys()].slice(0, 50);
    if (!tokens.length) return { ok: true, sent: 0 };

    const res = await admin.messaging().sendEachForMulticast({
      tokens,
      data: { w: JSON.stringify(payload) },               // notification 이 없다 → 화면에 안 뜬다
      android: { priority: "high", ttl: 6 * 3600 * 1000 },  // 6시간 안에 못 닿으면 버린다 (그땐 앱을 열면 들어온다)
    });
    // 지워진 앱 · 바뀐 주소는 정리한다
    const dead = [];
    res.responses.forEach((r, i) => {
      const code = r.error && r.error.code;
      if (!r.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code || "")) dead.push(tokens[i]);
    });
    for (const tk of dead) {
      await db.collection("users").doc(owner.get(tk)).update({
        widget_tokens: admin.firestore.FieldValue.arrayRemove(tk),
      }).catch(() => {});
    }
    return { ok: true, sent: res.successCount, dropped: dead.length };
  } catch (e) {
    logger.error("widgetPing 실패", { syncCode, err: String(e && e.message || e) });
    return { ok: false, error: "server" };
  }
});

exports.deleteUserAccount = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  if (!uid) return { success: false, error: "권한이 없습니다." };

  const kakaoId = request.data && request.data.kakaoId;
  // 짝꿍이 남아 있어도 내가 올린 사진·소리까지 지울지 (앱에서 물어본다)
  const alsoPurgeUploads = !!(request.data && request.data.purgeUploads);

  const db = admin.firestore();
  const report = { rooms: 0, purged: 0, left: 0 };

  try {
    /* 1) 내가 속한 가족방 처리 */
      // members 가 객체라 array-contains 로는 못 찾는다.
    // "members.{uid}" 필드가 있는 방을 찾는 방식으로 바꾼다.
    // 옛 배열 구조 방도 놓치지 않게 두 번 훑는다.
    const famMap = await db
      .collection("families")
      .where(`members.${uid}`, "!=", null)
      .get()
      .catch(() => ({ docs: [] }));

    const famArr = await db
      .collection("families")
      .where("members", "array-contains", uid)
      .get()
      .catch(() => ({ docs: [] }));

    const seen = new Set();
    const famDocs = [];
    [...(famMap.docs || []), ...(famArr.docs || [])].forEach((d) => {
      if (seen.has(d.id)) return;
      seen.add(d.id);
      famDocs.push(d);
    });
    report.rooms = famDocs.length;

    for (const fam of famDocs) {
      const raw = fam.data().members || {};
      const isArr = Array.isArray(raw);
      const count = isArr ? raw.length : Object.keys(raw).length;

      if (count <= 1) {
        await purgeFamilyData(db, fam.id);      // 마지막 사람 → 방 정리
        report.purged++;
      } else if (isArr) {
        await fam.ref.update({                  // 옛 배열 구조
          members: admin.firestore.FieldValue.arrayRemove(uid),
        });
        report.left++;
      } else {
        await fam.ref.update({                  // 객체 구조 — 내 키만 지운다
          [`members.${uid}`]: admin.firestore.FieldValue.delete(),
        });
        report.left++;
      }
      if (count > 1) {
        // 알림 장부에 남은 내 표시 ('밖에 있어요' · 알림 끔) 도 지운다
        await db.collection("reminders").doc(fam.id).update({
          [`away.${uid}`]: admin.firestore.FieldValue.delete(),
          [`mute.${uid}`]: admin.firestore.FieldValue.delete(),
        }).catch(() => {});
      }
    }

    /* 2) 내 명부와 신청 기록 */
    if (kakaoId) {
      await db.collection("users").doc(String(kakaoId)).delete().catch(() => {});
    }
    const mine = await db.collection("users").where("firebase_uid", "==", uid).get();
    await Promise.all(mine.docs.map((d) => d.ref.delete().catch(() => {})));

    await db.collection("waitlist").doc(uid).delete().catch(() => {});
    // 보낸 의견도 같이 지운다 (개인정보 처리방침 3번 — 탈퇴 시 지체 없이 파기)
    try {
      const fb = await db.collection("feedback").where("uid", "==", uid).get();
      await Promise.all(fb.docs.map((d) => d.ref.delete().catch(() => {})));
    } catch (e) { /* 없으면 넘어간다 */ }
    await db.collection("feedback_rate").doc(uid).delete().catch(() => {});
    await db.collection("waitlist_premium").doc(uid).delete().catch(() => {});
    await db.collection("kakao_users").doc(uid).delete().catch(() => {});

    /* 3) 맘수다에 쓴 글과 댓글 */
    await purgeMyPosts(db, uid);

    /* 4) 내가 올린 파일
          남겨둘 사람이 아무도 없으면 전부 삭제.
          짝꿍이 남아 있으면 사용자가 고른 대로. */
    if (report.left === 0 || alsoPurgeUploads) {
      await purgeMyStorage(uid);
      report.filesDeleted = true;
    } else {
      report.filesDeleted = false;
    }

    /* 5) 인증 계정 */
    await admin.auth().deleteUser(uid);

    logger.info("회원 탈퇴 완료", Object.assign({ uid }, report));
    return Object.assign(
      { success: true, message: "계정과 데이터가 삭제되었습니다." },
      report
    );
  } catch (error) {
    logger.error("회원 탈퇴 에러", error);
    return { success: false, error: error.message };
  }
});

/* ==================================================================
 * 🔔 알림 공통 — 서버가 보내는 알림은 전부 이 길로 나간다
 * ------------------------------------------------------------------
 * ⚠️ 서버 알림에 '급함(Urgency: high)' 표시가 없었다.
 *    안드로이드는 화면이 꺼지고 절전(도즈)에 들어가면 보통 알림을 모아 뒀다가
 *    한참 뒤에 한꺼번에 내보낸다. 수유 텀 알림이 30분 늦게 오면 쓸모가 없다.
 *    유효 시간(TTL)도 정한다. 폰이 꺼져 있다 켜졌을 때
 *    어젯밤 육퇴 알림이 다음 날 아침에 뜨는 일이 없게.
 * ⚠️ 죽은 토큰을 고를 때 'invalid-argument' 는 빼야 한다.
 *    알림 글 자체가 잘못되면(너무 길다 등) 모든 토큰이 이 코드로 실패하는데,
 *    그걸 죽은 토큰으로 보고 지우면 가족 전원의 알림 주소가 한 번에 날아간다.
 * ================================================================== */
const SERVER_VERSION = "2026-11-02";   // 앱의 '알림 점검' 이 새 서버 코드가 올라갔는지 이 값으로 본다 (11-02: 바꿀 때 알림)
const DEAD_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);
const TTL = { care: 2 * 3600, sleepy: 20 * 60, bed: 3 * 3600, stage: 12 * 3600, family: 24 * 3600, check: 600 };

function pad2(n) { return String(n).padStart(2, "0"); }
function kstOf(ms) { return new Date(ms + 9 * 3600 * 1000); }
function dayKeyOf(ms) {
  const k = kstOf(ms);
  return k.getUTCFullYear() + "-" + pad2(k.getUTCMonth() + 1) + "-" + pad2(k.getUTCDate());
}
function hhmmOf(mins) { return pad2(Math.floor(mins / 60)) + ":" + pad2(mins % 60); }

/* 알림에 쓰는 시각 — '14:30' 대신 '오후 2시 30분' (서울 시각) */
function kTime(ts) {
  const k = kstOf(Number(ts));
  const h = k.getUTCHours(), m = k.getUTCMinutes();
  const hh = h % 12 === 0 ? 12 : h % 12;
  return (h < 12 ? "오전 " : "오후 ") + hh + "시" + (m ? " " + m + "분" : "");
}
/* 180 → '3시간', 150 → '2시간 30분', 45 → '45분' */
function hm(mins) {
  const h = Math.floor(mins / 60), mm = mins % 60;
  return h ? (h + "시간" + (mm ? " " + mm + "분" : "")) : (mm + "분");
}

/* 알림에 쓰는 아기 이름 — 받침이 있으면 '이' 를 붙인다 (서준 → 서준이 · 지우 → 지우)
   그래서 뒤에 붙는 말은 늘 '가 · 를 · 는' 쪽이다 (서준이가 · 지우가) */
function pushNick(name) {
  const n = String(name || "우리 아기");
  const c = n.charCodeAt(n.length - 1);
  const jong = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
  return n + (jong && n !== "우리 아기" ? "이" : "");
}

function pushMessage(tokens, { title, body, tag, link, ttl }) {
  const path = link || "index.html";
  const note = { title, body, icon: "/icon-192x192.png" };
  if (tag) { note.tag = tag; note.renotify = true; }
  return {
    tokens,
    notification: { title, body },
    webpush: {
      headers: { Urgency: "high", TTL: String(ttl || TTL.family) },
      notification: note,
      fcmOptions: { link: APP_URL + path },
    },
    data: { link: path },
    android: { priority: "high" },
    apns: { payload: { aps: { sound: "default" } } },
  };
}

/* 가족방 명단 { uid: 역할 } — 옛 배열 구조도 받는다 (역할은 빈칸) */
async function familyRoles(db, code) {
  const fam = await db.collection("families").doc(code).get();
  if (!fam.exists) return null;
  const raw = fam.data().members || {};
  const out = {};
  if (Array.isArray(raw)) raw.forEach((u) => { out[u] = ""; });
  else Object.keys(raw).forEach((u) => { out[u] = String(raw[u] || ""); });
  return out;
}

/* 이 사람들의 알림 주소(토큰) — 폰 · 태블릿을 같이 쓰면 둘 다 받는다 */
async function tokensOf(db, uids) {
  const map = new Map();
  const list = [...new Set(uids)].slice(0, 30);
  for (let i = 0; i < list.length; i += 10) {
    const snap = await db.collection("users").where("firebase_uid", "in", list.slice(i, i + 10)).get();
    snap.forEach((u) => {
      const ud = u.data() || {};
      const arr = Array.isArray(ud.fcm_tokens) ? ud.fcm_tokens.slice() : [];
      if (ud.fcm_token && !arr.includes(ud.fcm_token)) arr.push(ud.fcm_token);
      arr.forEach((t) => { if (t) map.set(t, u.id); });
    });
  }
  return { list: [...map.keys()], map };
}

/* 보내고 나서 죽은 토큰만 정확히 뺀다 (필드를 통째로 지우면 그 사람 알림이 전부 끊긴다) */
async function dropDead(db, map, tokens, res) {
  const dead = [];
  res.responses.forEach((r, i) => {
    if (!r.success && r.error && DEAD_CODES.has(r.error.code)) dead.push(tokens[i]);
  });
  await Promise.all(dead.map(async (t) => {
    const ref = db.collection("users").doc(map.get(t));
    try {
      const snap = await ref.get();
      const update = { fcm_tokens: admin.firestore.FieldValue.arrayRemove(t) };
      if (snap.exists && snap.data().fcm_token === t) update.fcm_token = admin.firestore.FieldValue.delete();
      await ref.update(update);
    } catch (e) { /* 문서가 없으면 넘어간다 */ }
  }));
  return dead.length;
}

async function sendTo(db, tk, msg) {
  if (!tk.list.length) return { sent: 0, failed: 0, dead: 0 };
  const res = await admin.messaging().sendEachForMulticast(pushMessage(tk.list, msg));
  const dead = await dropDead(db, tk.map, tk.list, res);
  res.responses.forEach((r) => {
    if (!r.success && !(r.error && DEAD_CODES.has(r.error.code))) {
      logger.warn("알림 개별 실패", { tag: msg.tag || "", code: r.error && r.error.code, message: r.error && r.error.message });
    }
  });
  return { sent: res.successCount, failed: res.failureCount, dead };
}

/* 정기 작업이 돌았다는 표시 — 앱의 '알림 점검' 이 이걸 보고 서버가 멈췄는지 안다 */
async function beat(db, key, now) {
  try { await db.collection("ops").doc("heartbeat").set({ [key]: now }, { merge: true }); } catch (e) { /* 표시는 못 남겨도 알림은 계속 */ }
}

/* ==================================================================
 * 🌙 4. 육퇴 알림 (2세대 / 서울 / 15분마다)
 *
 *    대형 앱은 저녁 8시에 전체 사용자에게 똑같이 쏜다.
 *    그 집 아이가 아직 안 잤으면 그건 알림이 아니라 방해다.
 *    우리는 bedtime.js 가 배운 그 집 육퇴 시각에만 보낸다.
 *    오늘 사진을 이미 담았으면 안 보낸다. 엄마 · 아빠 폰으로만 (할머니 · 선생님 폰은 뺀다).
 *
 * ⚠️ 예전엔 보낸 횟수만 세서 '3번 보내면 7일 쉰다' 가 됐다.
 *    매일 앱을 쓰는 집도 사흘 오고 일주일 끊기는 게 반복됐다 — 육퇴 알림이 안 온다던 이유다.
 *    이제는 '지난 알림 뒤로 가족 누구도 앱을 안 열었을 때' 만 흘려보낸 걸로 센다.
 *    다섯 번 연달아 그랬을 때만 사흘 쉬고, 그 사이 누가 앱을 열면 바로 다시 보낸다.
 * ⚠️ 정기 작업이 한 번 늦게 깨면 그 15분 칸 집은 그날 알림을 못 받았다. 바로 앞 칸도 같이 본다.
 *
 * 🌙 빌드 318 — 오늘 질문. 둘이 같이 받는 알림은 이것 하나뿐인데 사진 얘기만 했다.
 *    배냇함의 아이템은 '둘 다 답해야 열리는 문답' 이다. 앱(qacore.js)이 reminders/가족코드.qa 에
 *    { day: 지금 둘이 쓸 쪽, q: 그 질문, w · h: 엄마 · 아빠가 답했나, done: 마지막으로 서로의 답이 열린 날, any, at } 을 적는다.
 *      · 짝꿍이 있고, 오늘 아직 서로의 답이 안 열렸으면 → "🌙 육퇴했으면, 둘이 5분만" + 그 질문 (누르면 그 질문 창)
 *      · 오늘 이미 열렸으면 → 예전처럼 사진 (사진도 담았으면 안 보낸다)
 *      · 한 번도 답한 적 없는 집 → 이틀에 한 번만 질문으로 권한다 (나머지 날은 사진 · 사진을 담은 날엔 안 보낸다)
 *      · 짝꿍이 없는 집 · qa 가 없는 집(옛 앱) · 2주 넘게 안 적힌 질문 → 예전 그대로
 *    ⚠️ 받는 두 폰에 같은 글이 간다 — 누가 먼저 답했는지만 말한다 (견주지 않는다).
 * ================================================================== */
function qaAsk(d, parents, photoDone, now, today) {
  const q = d && d.qa;
  if (parents < 2 || !q || typeof q !== "object") return null;            // 짝꿍이 없으면 열릴 수 없다
  const day = Number(q.day), at = Number(q.at) || 0;
  let text = String(q.q || "").replace(/\s+/g, " ").trim();
  if (!(day >= 1 && day <= 2000) || !text || now - at > 14 * 86400000) return null;
  if (String(q.done || "") === today) return null;                          // 오늘 서로의 답이 열렸다
  const w = q.w === true, h = q.h === true;
  if (w && h) return null;                                                   // 둘 다 썼다 (다음 쪽은 앱이 곧 적는다)
  if (q.any !== true && (photoDone || kstDayNum(now) % 2)) return null;      // 처음 권하는 집은 이틀에 한 번
  if (text.length > 40) text = text.slice(0, 39) + "…";
  return { day, text, w, h };
}
function qaWords(a) {
  const who = a.w && !a.h ? "엄마" : a.h && !a.w ? "아빠" : "";
  return ["🌙 육퇴했으면, 둘이 5분만",
    who ? `${who}는 벌써 답했어요 「${a.text}」 마저 쓰면 서로의 답이 열려요`
        : `오늘 질문 「${a.text}」 둘 다 쓰면 서로의 답이 열려요`];
}

const BED_WORDS = [
  (n) => ["🌙 오늘도 육퇴 성공", `자는 ${n} 얼굴도 오늘뿐이에요. 한 장 남겨 둘까요?`],
  (n) => [`🌙 ${n} 재우느라 고생했어요`, "오늘 찍은 사진 중에 하나만 배냇함에 넣어 주세요"],
  (n) => ["🌙 이제 진짜 쉬는 시간", `오늘 ${n} 사진이 아직 없어요. 1분이면 돼요`],
  (n) => [`🌙 잘 자, ${n.indexOf("우리 ") === 0 ? n : "우리 " + n}`, "내일이면 또 조금 커 있을 거예요. 오늘 모습 한 장만요"],
  (n) => ["🌙 오늘 하루도 끝", "사진첩에 묻히기 전에, 오늘 한 장만 꺼내 둘까요?"],
  (n) => [`🌙 ${n} 잠들었나요?`, `나중에 ${n}가 오늘을 물어보면 보여 줄 사진, 한 장만요`],
  (n) => ["🌙 수고 많았어요, 오늘도", `오늘의 ${n}를 한 장 담아 두면 하루가 남아요`],
];
function bedWords(name, ms) {
  const k = kstOf(ms);
  const day = Math.floor(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) / 86400000);
  return BED_WORDS[day % BED_WORDS.length](pushNick(name));
}

exports.bedtimeReminder = onSchedule(
  {
    schedule: "every 15 minutes",
    timeZone: "Asia/Seoul",
    region: "asia-northeast3",
    maxInstances: 2,
  },
  async () => {
    const db = admin.firestore();
    const now = Date.now();
    const k = kstOf(now);
    const today = dayKeyOf(now);
    const slot = Math.floor((k.getUTCHours() * 60 + k.getUTCMinutes()) / 15) * 15;
    const buckets = slot >= 15 ? [hhmmOf(slot), hhmmOf(slot - 15)] : [hhmmOf(slot)];

    await beat(db, "bed", now);

    // 칸마다 따로 묻는다 (필드 하나짜리 조건이라 색인을 따로 만들 필요가 없다)
    const docs = new Map();
    for (const b of buckets) {
      const s = await db.collection("reminders").where("sendBucket", "==", b).get();
      s.forEach((x) => docs.set(x.id, x));
    }

    let sent = 0, families = 0;
    for (const docSnap of docs.values()) {
      const code = docSnap.id;
      const d = docSnap.data() || {};
      try {
        if (d.enabled !== true) continue;                        // 꺼 둔 집
        if (d.lastSentAt === today) continue;                    // 오늘 이미 보냄
        const photoDone = d.lastPhotoAt === today;               // 오늘 사진을 담음
        if (photoDone && !d.qa) continue;                        // 오늘 질문을 모르는 집(옛 앱) — 예전처럼 쉰다
        if (d.snoozeUntil && today < d.snoozeUntil) continue;    // 쉬는 중

        const roles = await familyRoles(db, code);
        if (!roles) continue;
        const parents = Object.keys(roles).filter((u) => roles[u] !== "viewer");
        const ask = qaAsk(d, parents.length, photoDone, now, today);   // 빌드 318 — 오늘 질문
        if (!ask && photoDone) continue;                         // 사진도 담았고 질문도 오늘 몫은 끝났다
        const tk = await tokensOf(db, parents);
        if (!tk.list.length) continue;

        const [title, body] = ask ? qaWords(ask) : bedWords(d.babyName || "우리 아기", now);
        const link = ask ? "index.html?go=qa&d=" + ask.day : "index.html?go=memorybox";
        const r = await sendTo(db, tk, { title, body, tag: "baenaet-bedtime", link, ttl: TTL.bed });

        // 지난 알림 뒤로 사진을 담았거나 서로의 답이 열렸거나, 가족 누군가 앱을 열었으면 '본 것' 으로 친다
        const lastTs = Number(d.lastSentTs) || 0;
        const seen = Math.max(Number(d.seenAt) || 0, Number(d.openedAt) || 0, Number(d.updatedAt) || 0);
        const qDone = d.qa && typeof d.qa === "object" ? String(d.qa.done || "") : "";
        const answered = !lastTs || seen >= lastTs || (d.lastPhotoAt && d.lastSentAt && d.lastPhotoAt >= d.lastSentAt) ||
          (qDone && d.lastSentAt && qDone >= d.lastSentAt);
        const miss = answered ? 0 : (Number(d.missStreak) || 0) + 1;
        const update = { lastSentAt: today, lastSentTs: now, missStreak: miss };
        if (miss >= 5) {
          update.snoozeUntil = dayKeyOf(now + 3 * 86400000);
          update.missStreak = 0;
        }
        await docSnap.ref.update(update);
        sent += r.sent;
        families++;
      } catch (e) {
        logger.warn("육퇴 알림 개별 실패", { code, message: e.message });
      }
    }
    if (docs.size) logger.info("육퇴 알림", { buckets, checked: docs.size, families, sent });
  }
);

const { onDocumentCreated } = require("firebase-functions/v2/firestore");

/* 대기명단에 새 사람이 들어오면 카운터를 올린다 */
exports.countWaitlist = onDocumentCreated(
  { document: "waitlist/{docId}", region: "asia-northeast3" },
  async () => {
    await admin.firestore().collection("app_settings").doc("global_notice").set(
      { waitlist_count: admin.firestore.FieldValue.increment(1) },
      { merge: true }
    );
  }
);

/* ==================================================================
 * 🤰 임신 · 신청 알림 (매일 아침 9시 · 서울)
 *   앱(stage.js)이 stagepush/{가족코드} 에 아기별 예정일 · 마감을 적어 둔다.
 *   · 주가 바뀐 날: "콩콩이 28주가 됐어요" + 그 주에 할 것 (의학 설명 없음)
 *   · 법으로 정해진 마감 3일 전부터: "출생신고 · 3일 남았어요"
 *   같은 주 · 같은 마감은 한 번만 (sent 에 남긴다). 돌봄 도우미 폰으로는 안 보낸다.
 *   ⚠️ WEEK_PUSH 는 앱 stage.js 의 WEEKLY 와 같은 글이다. 고치면 둘 다 고친다.
 * ================================================================== */
const WEEK_PUSH = {
  4: "두 줄을 본 오늘을 편지로 남겨 두세요", 5: "이 소식을 언제, 누구에게 먼저 전할지 둘이 정해 보세요",
  6: "병원에서 심장 소리를 녹음해 두면 엽서로 만들 수 있어요", 7: "태명 후보를 둘이 세 개씩 적어 보세요",
  8: "첫 초음파 사진을 배냇함에 담아 두세요", 9: "양가 부모님께 소식을 전할 날을 정해 보세요",
  10: "이번 주는 둘만의 저녁을 하루 잡아 보세요", 11: "진료비 바우처를 신청했는지 확인해 보세요",
  12: "첫 배 사진을 찍어 두세요. 같은 자리, 같은 옷이면 모았을 때 예뻐요", 13: "이번 주 문답에 둘이 같이 답해 보세요",
  14: "중기에 들어섰어요. 둘이 가 보고 싶던 곳을 하나 정해 보세요", 15: "아빠 목소리로 동화 한 편을 녹음해 보세요",
  16: "유모차를 직접 밀어 보러 가기 좋은 때예요", 17: "아기 자리를 어디에 둘지 같이 정해 보세요",
  18: "태동을 처음 느끼면 그날을 편지로 남겨 두세요", 19: "산후조리원 상담 날짜를 잡아 보세요",
  20: "절반을 왔어요. 반환점 사진을 남겨 두세요", 21: "아기에게 불러 줄 노래를 하나 정해서 녹음해 보세요",
  22: "카시트를 알아보기 좋은 때예요", 23: "부모님께 이번 주 소식을 보내 보세요",
  24: "출산 뒤 첫 한 달, 누가 무엇을 맡을지 이야기해 보세요", 25: "아기가 스무 살에 열 편지를 한 장 써 보세요",
  26: "젖병 · 수유용품 목록을 만들어 보세요", 27: "출산전후휴가와 육아휴직 날짜를 둘이 맞춰 보세요",
  28: "태동 세기를 시작해 보세요. 아기가 잘 움직이는 시간을 찾아요", 29: "만삭 사진을 찍을 날을 정해 보세요",
  30: "지금까지 모은 배 사진을 모아 보세요", 31: "아기 옷과 속싸개를 빨아 둘 준비를 해요",
  32: "임신기 근로시간 단축을 다시 쓸 수 있는 때예요", 33: "출산 가방 목록을 써 보세요",
  34: "병원 가는 길을 한 번 미리 가 보세요", 35: "카시트를 차에 미리 달아 보세요",
  36: "출생신고와 부모급여, 출산 뒤 할 일을 미리 봐 두세요", 37: "둘만의 마지막 외식을 해 보세요",
  38: "아기에게 '곧 만나자'고 목소리를 남겨 보세요", 39: "가족 단톡방에 곧 만난다고 소식을 전해 보세요",
  40: "예정일 주간이에요. 이번 주는 쉬는 게 할 일이에요", 41: "예정일이 지났어요. 병원과 다음 계획을 상의해요",
};

/* 서울 날짜로 하루 번호 (예정일 · 마감을 날짜 단위로 비교) */
function kstDayNum(ms) { return Math.floor((ms + 9 * 3600 * 1000) / 86400000); }
function dayNumOf(key) {
  const p = String(key || "").split("-").map(Number);
  return p.length === 3 ? Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000) : NaN;
}

/* 아침 예약 작업 하나로 두 가지 (9:05 단계 알림 · 10:05 바꿀 때 알림)
   ⚠️ 예전엔 stageDaily(9:00) · nextStepDaily(10:00) 가 따로 있어서 예약 작업이 4개였다 (careReminder · bedtimeReminder 포함).
      Cloud Scheduler 는 결제 계정마다 3개까지 무료, 넷째부터 하나에 한 달 $0.10 → 하나로 합쳐 3개.
      5분을 늦춘 건, 옛 nextStepDaily 가 아직 서버에 남아 10:00 에 보냈으면 10:05 에 그걸 보고 건너뛰려고 (두 번 안 보내게) */
exports.stageDaily = onSchedule(
  { schedule: "5 9,10 * * *", timeZone: "Asia/Seoul", region: "asia-northeast3", maxInstances: 1 },
  async () => {
    if (kstOf(Date.now()).getUTCHours() >= 10) return nextStepRun();
    const db = admin.firestore();
    const today = kstDayNum(Date.now());
    const md = (key) => { const p = String(key).split("-").map(Number); return p[1] + "월 " + p[2] + "일"; };
    const snap = await db.collection("stagepush").get();
    for (const docSnap of snap.docs) {
      const code = docSnap.id;
      const d = docSnap.data() || {};
      const babies = d.babies || {}, sent = d.sent || {};
      const updates = {}, jobs = [];
      Object.keys(babies).forEach((key) => {
        const b = babies[key] || {};
        if (b.push === false) return;
        const s = sent[key] || {};
        const nick = pushNick(b.name);
        if (b.stage === "pregnant" && b.due) {
          const ga = 280 - (dayNumOf(b.due) - today);
          if (ga >= 28 && ga <= 287 && ga % 7 === 0 && s.week !== ga / 7) {
            const w = ga / 7;
            jobs.push({ title: `🤰 ${nick} ${w}주가 됐어요`, body: WEEK_PUSH[w] || "이번 주에 할 것을 확인해 보세요", tag: "stage-week" });
            updates[`sent.${key}.week`] = w;
          }
        }
        (Array.isArray(b.deadlines) ? b.deadlines : []).forEach((x) => {
          if (!x || !x.id || !x.date) return;
          const left = dayNumOf(x.date) - today;
          if (!(left >= 0 && left <= 3)) return;
          if ((s.dl || {})[x.id] === x.date) return;
          jobs.push({ title: `📅 ${x.t}`, body: left === 0 ? "오늘까지예요. 배냇함에서 확인해 보세요" : `${md(x.date)}까지예요. ${left}일 남았어요`, tag: "stage-dl-" + x.id });
          updates[`sent.${key}.dl.${x.id}`] = x.date;
        });
      });
      if (!jobs.length) continue;
      try {
        const roles = await familyRoles(db, code);
        if (!roles) continue;
        // 돌봄 도우미(viewer)는 빼고 엄마 · 아빠 폰만 — 예정일 같은 건 가족 이야기다
        const tk = await tokensOf(db, Object.keys(roles).filter((u) => roles[u] !== "viewer"));
        if (!tk.list.length) continue;
        for (const j of jobs) {
          await sendTo(db, tk, { title: j.title, body: j.body, tag: j.tag, link: "index.html", ttl: TTL.stage });
        }
        await docSnap.ref.update(updates);
      } catch (e) {
        logger.error("[stageDaily] 실패", code, e);
      }
    }
  }
);

/* ==================================================================
 * 🍼 수유 · 기저귀 알림 (2세대 / 서울 / 5분마다)
 * ------------------------------------------------------------------
 * 앱(carealarm.js)이 reminders/{가족코드} 에 아기별 '다음 알림 시각' 을 적어 둔다.
 *   care: { main: { feedAt, feedEvery, feedFrom, diaperAt, diaperEvery, diaperFrom, babyName }, _2: {...} }
 *   careNext: 가장 이른 알림 시각
 *   mute: { uid: { feed: true } }   — 이 사람은 수유 알림을 껐다 (텀을 0 으로)
 *   away: { uid: 나간 시각 }         — 이 사람은 '밖에 있어요' (duty.js)
 * 앱이 닫혀 있어도 그 시각이 지나면 여기서 가족 폰으로 보낸다.
 * 같은 기록으로는 한 번만 보낸다 (feedPushed / diaperPushed 에 보낸 시각을 남긴다).
 * 알림 꼬리표(tag)를 앱과 같게 써서, 앱이 이미 띄운 알림 위에 겹쳐 쌓이지 않게 한다.
 *
 * 누구 폰으로 보내나
 *   · 알림을 끈 사람은 뺀다
 *     ⚠️ 예전엔 엄마가 텀을 0 으로 꺼도 아빠 폰이 올린 시각대로 엄마 폰까지 울렸다
 *   · '밖에 있어요' 인 사람은 뺀다 — 아기 곁에 있는 사람한테만
 *     (14시간이 지났으면 돌아와서 안 바꾼 걸로 본다 · 다 밖이면 다 보낸다)
 *   · 밤 10시 ~ 아침 7시엔 할머니 · 돌봄 선생님 폰은 뺀다
 * ⚠️ 6시간 넘게 지난 건 보내지 않는다. 기록을 안 한 것일 수 있다.
 * ⚠️ 문구는 앱 carealarm.js 의 words() 와 같은 표다. 고치면 둘 다 고친다.
 *
 * 😪 졸릴 때 알림 (같은 장부 · 같은 5분마다)
 *   앱(sleepwindow.js → carealarm.js)이 그 집 잠 기록으로 '다시 졸려할 때' 를 짐작해서
 *   그 10분 전 시각을 적어 둔다.
 *     care.{아기}: { sleepyAt: 알림 시각, sleepyFor: 졸려할 때, sleepyFrom: 깬 시각,
 *                    sleepyGap: 보통 깨어 있던 시간(분), sleepyNight: 다음 잠이 밤잠인가 }
 *     mute.{uid}.sleepy — 이 사람은 졸릴 때 알림을 껐다
 *   · 한 번 깬 것(sleepyFrom)마다 한 번만 보낸다. 짐작이 5분 바뀌어도 두 번 울리지 않는다
 *   · 15분 넘게 늦었으면 보내지 않는다 — 이미 잠들었거나 지나간 일이다
 *   · 보내기 직전에 기록을 한 번 더 본다. 깬 뒤에 다시 잠든 기록이 있으면 보내지 않는다
 *     (앱이 '잠들었어요' 를 장부에 못 적고 꺼졌어도 자는 아기 깨우는 알림이 가지 않게)
 *   · 잠들면 앱이 sleepyAt 을 0 으로, sleepyFrom 을 잠든 시각으로 적는다
 *   · 다음에 볼 시각은 careNext 와 따로 sleepyNext 에 둔다.
 *     아직 새 앱을 안 받은 폰이 careNext 를 수유 · 기저귀만으로 다시 적어도 졸릴 때 알림이 밀리지 않게
 * ⚠️ 졸릴 때 문구도 앱 carealarm.js 의 sleepyWords() 와 같은 표다.
 * ================================================================== */
const LATE_MAX = 6 * 3600 * 1000;
const AWAY_MAX = 14 * 3600 * 1000;
const SLEEPY_LATE = 15 * 60 * 1000;

function careWords(kind, name, from, every, at, asleep) {
  const n = pushNick(name);
  const t = every ? hm(every) : "";
  const when = from ? kTime(from) : "";
  /* ⚠️ 아기가 자는 중인데 '슬슬 맘마 시간이에요' 가 갔다. 깨워서 먹이라는 말처럼 들린다.
        자는 중이면 깬 뒤의 일로 말한다 (앱 carealarm.js words 의 asleep 과 같은 말) */
  if (asleep) {
    const ago = t && when ? `${when}${kind === "feed" ? "에 먹고 " : "에 갈고 "}${t}이 지났어요. ` : "";
    return kind === "feed"
      ? ["🍼 깨면 맘마 먹일 때예요", `${ago}지금은 자는 중이에요`]
      : ["🧷 깨면 기저귀 한번 봐 주세요", `${ago}지금은 자는 중이에요`];
  }
  const FEED = [
    ["🍼 슬슬 맘마 시간이에요", t && when ? `${when}에 먹고 ${t}이 지났어요` : `${n}가 곧 배고프다고 할 거예요`],
    [`🍼 ${n} 배꼽시계가 울릴 때예요`, when ? `마지막 맘마는 ${when}${/분$/.test(when) ? "이었어요" : "였어요"}` : "천천히 준비해 주세요"],
    [`🍼 ${n} 곧 맘마 찾을 거예요`, t ? `먹은 지 ${t} 됐어요. 천천히 준비해 주세요` : "천천히 준비해 주세요"],
  ];
  const DIAPER = [
    ["🧷 기저귀 한번 볼까요?", t && when ? `${when}에 갈고 ${t}이 지났어요` : "기저귀 갈 때가 됐어요"],
    [`🧷 ${n} 엉덩이 뽀송한가요?`, t ? `기저귀 간 지 ${t} 됐어요` : "기저귀 갈 때가 됐어요"],
    ["🧷 기저귀 확인할 때예요", when ? `마지막으로 ${when}에 갈았어요` : "기저귀 갈 때가 됐어요"],
  ];
  const list = kind === "feed" ? FEED : DIAPER;
  return list[Math.floor(Number(at) / 3600000) % list.length];
}

/* 150 → '2시간 반', 160 → '2시간 40분', 40 → '40분' (10분 단위로 둥글게 · 앱 홈 '다시 졸릴 때' 줄과 같은 말) */
function softHm(mins) {
  const m = Math.max(0, Math.round(Number(mins) / 10) * 10), h = Math.floor(m / 60), r = m % 60;
  return h ? h + "시간" + (r ? (r === 30 ? " 반" : " " + r + "분") : "") : r + "분";
}

/* 😪 졸릴 때 알림 문구 — j: { name, at(알림 시각), for(졸려할 때), wake(깬 시각), gap(분), night } */
function sleepyWords(j) {
  const n = pushNick(j.name);
  const when = kTime(j.for);
  const awake = softHm((Number(j.at) - Number(j.wake)) / 60000);
  const gap = Number(j.gap) > 0 ? softHm(j.gap) : "";
  const NAP = [
    [`😪 ${n} 곧 졸려할 거예요`, `${when}쯤이에요. 깬 지 ${awake} 됐어요`],
    ["😪 슬슬 낮잠 시간이에요", gap ? `이맘때 깨면 보통 ${gap}쯤 뒤에 잤어요` : `${when}쯤 졸려할 거예요`],
    [`😪 ${n} 눈꺼풀이 무거워질 때예요`, `${when}쯤 졸려할 거예요. 천천히 준비해 주세요`],
  ];
  const NIGHT = [
    [`🌙 ${n} 곧 밤잠 들 때예요`, `${when}쯤이에요. 천천히 준비해 주세요`],
    ["🌙 슬슬 밤잠 준비할 때예요", gap ? `이맘때 깨면 보통 ${gap}쯤 뒤에 밤잠을 잤어요` : `${when}쯤 밤잠 들 때예요`],
    [`🌙 곧 ${n} 잘 시간이에요`, `깬 지 ${awake} 됐어요`],
  ];
  const list = j.night ? NIGHT : NAP;
  return list[Math.floor(Number(j.at) / 3600000) % list.length];
}

/* 지금 재우는 중인가 — 앱(sleepsync.js)이 settings_{가족코드}{꼬리표}/sleep_now 에 재우기 시작 시각을 적는다.
 * 14시간이 넘은 건 끄는 걸 잊은 것으로 본다 */
async function sleepingNow(db, code, key, now) {
  if (!/^(main|_[A-Za-z0-9]{1,30})$/.test(String(key))) return false;
  try {
    const snap = await db.collection("settings_" + code + (key === "main" ? "" : key)).doc("sleep_now").get();
    const s = snap.exists ? Number((snap.data() || {}).start) || 0 : 0;
    return s > 0 && s <= now && now - s < 14 * 3600 * 1000;
  } catch (e) {
    logger.warn("[care] 잠 상태 확인 실패", { code, message: e.message });
    return false;
  }
}

/* 깬 뒤에 다시 잠든 기록이 있나 (타이머를 켰거나 잠을 적었다)
   아기 꼬리표: 첫째는 "main" ↔ 기록 칸 tracker_{코드}, 둘째부터는 "_시각" ↔ tracker_{코드}_시각
   못 읽으면 앱이 적어 둔 대로 보낸다 (false) */
async function sleptSince(db, code, key, wake) {
  if (!/^(main|_[A-Za-z0-9]{1,30})$/.test(String(key))) return false;
  try {
    const snap = await db.collection("tracker_" + code + (key === "main" ? "" : key)).doc("status").get();
    if (!snap.exists) return false;
    const recs = (snap.data() || {}).records;
    return Array.isArray(recs) && recs.some((r) => r && r.type === "sleep" && Number(r.timestamp) > Number(wake) + 60000);
  } catch (e) {
    logger.warn("[sleepy] 기록 확인 실패", { code, message: e.message });
    return false;
  }
}

/* 이 알림을 받을 사람 */
/* 빌드 355: 밤 교대 — 앱 nightplan.js 가 reminders/<가족코드> 에 적는다
     plan = { on: true, first: "mom" | "dad", second: 반대, from, split, to }   (한국 시각 · 자정부터 몇 분)
     who  = { <uid>: "mom" | "dad" }   (폰마다 제 역할을 적어 둔다 · 한 사람이 폰 두 대면 둘 다)
   from ~ split 은 first 차례, split ~ to 는 second 차례 — 차례가 아닌 역할을 돌려준다 (그 밖의 시간엔 null).
   계획이 이상하면 (역할이 같다 · 시각이 범위 밖 · split 이 from ~ to 밖) 없는 것으로 친다 */
function inSpan(m, a, b) { return a <= b ? (m >= a && m < b) : (m >= a || m < b); }
function planOffRole(plan, now) {
  if (!plan || plan.on !== true) return null;
  const R = ["mom", "dad"];
  if (!R.includes(plan.first) || !R.includes(plan.second) || plan.first === plan.second) return null;
  const from = Number(plan.from), split = Number(plan.split), to = Number(plan.to);
  const ok = (x) => Number.isInteger(x) && x >= 0 && x < 1440;
  if (!ok(from) || !ok(split) || !ok(to) || from === to || split === from || !inSpan(split, from, to)) return null;
  const k = kstOf(now), m = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (inSpan(m, from, split)) return plan.second;
  if (inSpan(m, split, to)) return plan.first;
  return null;
}

function careTargets(d, roles, kind, now) {
  const kh = kstOf(now).getUTCHours();
  const night = kh >= 22 || kh < 7;
  const away = d.away || {}, mute = d.mute || {};
  const off = planOffRole(d.plan, now), who = d.who || {};   // 355: 밤 교대 — 지금 차례가 아닌 역할
  const base = Object.keys(roles).filter((u) => {
    if (night && roles[u] === "viewer") return false;
    const m = mute[u];
    return !(m && m[kind] === true);
  });
  const here = base.filter((u) => {
    if (off && who[u] === off) return false;                  // 355: 밤 교대 — 차례가 아닌 사람 폰
    const a = Number(away[u]) || 0;
    return !(a && now - a < AWAY_MAX);
  });
  return here.length ? here : base;
}

exports.careReminder = onSchedule(
  {
    schedule: "every 5 minutes",
    timeZone: "Asia/Seoul",
    region: "asia-northeast3",
    maxInstances: 2,
  },
  async () => {
    const db = admin.firestore();
    const now = Date.now();
    await beat(db, "care", now);

    // 수유 · 기저귀는 careNext, 졸릴 때는 sleepyNext 가 지난 문서 (필드 하나짜리 조건이라 색인을 따로 만들 필요가 없다)
    const docs = new Map();
    for (const field of ["careNext", "sleepyNext"]) {
      const s = await db.collection("reminders").where(field, "<=", now).get();
      s.forEach((x) => docs.set(x.id, x));
    }
    if (!docs.size) return;

    for (const docSnap of docs.values()) {
      const code = docSnap.id;
      const d = docSnap.data() || {};
      const care = d.care || {};
      const updates = {};
      const jobs = [];
      let next = null, snext = null;

      Object.keys(care).forEach((key) => {
        const c = care[key] || {};
        ["feed", "diaper"].forEach((kind) => {
          const at = Number(c[kind + "At"]) || 0;
          if (!at || Number(c[kind + "Pushed"]) === at) return;   // 없거나 이미 보냄
          if (at > now) { next = next === null ? at : Math.min(next, at); return; }
          updates["care." + key + "." + kind + "Pushed"] = at;
          if (now - at > LATE_MAX) return;                         // 너무 늦었다 — 조용히 넘긴다
          const every = Number(c[kind + "Every"]) || 0;
          jobs.push({
            kind, key, at, every,
            from: Number(c[kind + "From"]) || (every ? at - every * 60000 : 0),
            name: c.babyName || d.babyName || "우리 아기",
          });
        });

        // 😪 졸릴 때 — 한 번 깬 것(sleepyFrom)마다 한 번만
        const sa = Number(c.sleepyAt) || 0, sf = Number(c.sleepyFrom) || 0;
        if (!sa || !sf || Number(c.sleepyPushed) === sf) return;
        if (sa > now) { snext = snext === null ? sa : Math.min(snext, sa); return; }
        updates["care." + key + ".sleepyPushed"] = sf;
        if (now - sa > SLEEPY_LATE) return;                          // 늦었다 — 이미 잠들었거나 지나갔다
        jobs.push({
          kind: "sleepy", key, at: sa, wake: sf,
          for: Number(c.sleepyFor) || sa + 10 * 60000,
          gap: Number(c.sleepyGap) || 0,
          night: c.sleepyNight === true,
          name: c.babyName || d.babyName || "우리 아기",
        });
      });

      try {
        if (jobs.length) {
          const roles = await familyRoles(db, code);
          if (roles) {
            for (const j of jobs) {
              const sleepy = j.kind === "sleepy";
              if (sleepy && await sleptSince(db, code, j.key, j.wake)) continue;   // 그새 잠들었다
              const tk = await tokensOf(db, careTargets(d, roles, j.kind, now));
              const asleep = !sleepy && await sleepingNow(db, code, j.key, now);   // 자는 중이면 '깨면 맘마 먹일 때예요'
              const [title, body] = sleepy ? sleepyWords(j) : careWords(j.kind, j.name, j.from, j.every, j.at, asleep);
              /* 맘마 · 기저귀 알림을 누르면 바로 그 기록 창 (앱 script.js 의 ?go=rec). 졸릴 때 알림은 홈 */
              const link = (j.kind === "feed" || j.kind === "diaper") ? "index.html?go=rec&k=" + j.kind : "index.html";
              await sendTo(db, tk, { title, body, tag: "care-" + j.kind, link, ttl: sleepy ? TTL.sleepy : TTL.care });
            }
          }
        }
        updates.careNext = next;                                    // 다음에 볼 시각 (없으면 null)
        updates.sleepyNext = snext;
        await docSnap.ref.update(updates);
      } catch (e) {
        logger.error("[careReminder] 실패", code, e);
      }
    }
  }
);

/* ==================================================================
 * 🌱 바꿀 때 알림 (매일 아침 10시 · 서울)
 * ------------------------------------------------------------------
 * 큐레이터는 고를 때 한 번 열고 끝나는 기능이었다. 진짜 도움이 되는 건 그 다음 —
 * 이유식 중기로 넘어갈 때, 컵을 쥐여 줄 때, 젖꼭지를 바꿀 때, 카시트 어깨끈을 올릴 때.
 * 앱(nextstep.js)이 reminders/{가족코드} 에 아기별 · 폰별로 그 날짜를 적어 둔다.
 *   next: { main: { name, u: { uid: { at, items: [{ id, at, t, b, link }], skip: [id] } } } }
 *   nextAt: 아직 안 보낸 것 중 가장 이른 시각 (이 시각이 지난 문서만 본다)
 *   nextSent: { main: { id: 보낸 항목의 at } } — 같은 날짜의 같은 항목은 한 번만
 *   nextLastTs: 마지막으로 보낸 시각
 *   mute.{uid}.next — 이 사람은 바꿀 때 알림을 껐다
 * 폰마다 따로 적는 이유: 큐레이터 기록(젖꼭지 바꾼 날 · 우리 카시트)은 적은 폰에만 있다.
 *   같은 항목이 두 폰에 있으면 더 최근에 적은 폰의 날짜를 쓴다. 한 폰이라도 '봤다(skip)' 면 보내지 않는다.
 * · 하루에 하나, 앞 알림과 이틀은 띄운다 — 여러 개가 같은 날이면 하나씩 밀린다
 * · 열흘 넘게 지난 건 보내지 않고 보낸 걸로 친다 (처음 켠 날 지난 일이 한꺼번에 오지 않게)
 * · 엄마 · 아빠 폰만 (할머니 · 돌봄 선생님 폰은 뺀다)
 * · 문구는 앱이 적은 것을 쓰되 길이를 자르고, 링크는 홈과 큐레이터 다섯 곳만 받는다
 * ================================================================== */
const NEXT_LATE = 10 * 86400000;
const NEXT_GAP = 2 * 86400000 - 3600000;   // 이틀 — 정기 작업이 조금 늦게 깨도 하루가 밀리지 않게 한 시간 덜
const NEXT_LINK = /^(index\.html|(food|bottle|toy|stroller|carseat)\/index\.html)(\?(tab|go)=[a-z]{2,10})?$/;
const NEXT_ID = /^[a-z0-9_]{1,30}$/;
const NEXT_KEY = /^(main|_[A-Za-z0-9]{1,30})$/;
const NEXT_FAMILY = /^(winter_\d{4}|stroller_seat)$/;   // 아이가 아니라 집 물건 · 계절 이야기 — 아이가 둘이어도 한 번만

/* 이 시각 이후 첫 아침 10시 (한국) — 정기 작업이 실제로 보는 때 */
function next10(ms) {
  const k = kstOf(ms);
  let t = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate(), 1, 0);   // 그날 10:00 KST = 01:00 UTC
  if (t < ms) t += 86400000;
  return t;
}

/* 문서에 적힌 목록을 아기마다 합친다 → [{ key, id, at, t, b, link }] (이미 보낸 것 · 본 것은 뺀다) */
function nextItems(d) {
  const out = [];
  const next = d.next || {}, done = d.nextSent || {};
  Object.keys(next).forEach((key) => {
    if (!NEXT_KEY.test(key)) return;
    const u = (next[key] && next[key].u) || {};
    const skip = new Set(), best = new Map();
    Object.keys(u).forEach((uid) => {
      const s = u[uid] || {};
      (Array.isArray(s.skip) ? s.skip : []).forEach((x) => skip.add(String(x)));
      const upAt = Number(s.at) || 0;
      (Array.isArray(s.items) ? s.items : []).slice(0, 30).forEach((it) => {
        if (!it || !NEXT_ID.test(String(it.id || ""))) return;
        const at = Number(it.at) || 0;
        const t = String(it.t || "").trim().slice(0, 40), b = String(it.b || "").trim().slice(0, 90);
        if (!at || !t) return;
        const prev = best.get(it.id);
        if (prev && prev.upAt >= upAt) return;
        const link = String(it.link || "");
        best.set(it.id, { key, id: it.id, at, t, b, link: NEXT_LINK.test(link) ? link : "index.html", upAt });
      });
    });
    best.forEach((x) => {
      if (skip.has(x.id)) return;
      if (Number((done[key] || {})[x.id]) === x.at) return;
      out.push(x);
    });
  });
  return out;
}

/* 이 문서로 지금 할 일 — { pick, updates } (보내는 건 부르는 쪽에서) */
function nextPlan(d, now) {
  const all = nextItems(d);
  const updates = {};
  const late = all.filter((x) => x.at <= now && now - x.at > NEXT_LATE);
  late.forEach((x) => { updates[`nextSent.${x.key}.${x.id}`] = x.at; });
  const due = all.filter((x) => x.at <= now && now - x.at <= NEXT_LATE).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const lastTs = Number(d.nextLastTs) || 0;
  const wait = lastTs && now - lastTs < NEXT_GAP;
  const pick = (due.length && !wait) ? due[0] : null;
  /* 한 번에 같이 보내는 것 — 쌍둥이(같은 날 같은 항목) · 집 물건(유모차 · 겨울 카시트는 아이가 둘이어도 한 번) */
  const fam = !!pick && NEXT_FAMILY.test(pick.id);
  const group = pick ? all.filter((x) => x.id === pick.id && (x === pick || fam || x.at === pick.at) && late.indexOf(x) < 0) : [];
  if (pick) {
    group.forEach((x) => { updates[`nextSent.${x.key}.${x.id}`] = x.at; });
    updates.nextLastTs = now;
    /* 아이가 둘 이상인 집은 누구 이야기인지 제목에 이름을 넣는다 (집 물건은 빼고) */
    const kids = Object.keys(d.next || {}).filter((k) => NEXT_KEY.test(k) && Object.values((d.next[k] && d.next[k].u) || {})
      .some((s) => s && Array.isArray(s.items) && s.items.length));
    if (kids.length > 1 && !fam) {
      const names = [...new Set(group.map((x) => pushNick(((d.next[x.key] || {}).name || "").trim() || "우리 아기")))].join(" · ");
      pick.title = pick.t.replace(/^([^\s가-힣A-Za-z0-9]+\s+)?/, (m) => (m || "") + names + " ").slice(0, 60);   // 🥣 꿈이 이유식 중기로…
    }
  }
  const rest = all.filter((x) => group.indexOf(x) < 0 && late.indexOf(x) < 0);
  let na = rest.length ? Math.min(...rest.map((x) => x.at)) : null;
  if (na !== null) na = Math.max(na, (pick ? now : lastTs) + NEXT_GAP, now + 3600000);   // 오늘은 다시 안 본다
  updates.nextAt = na;
  return { pick, updates };
}

/* 바꿀 때 알림 — stageDaily 가 매일 10:05 에 부른다 (예전 nextStepDaily) */
async function nextStepRun() {
    const db = admin.firestore();
    const now = Date.now();
    // 옛 nextStepDaily(10:00)가 아직 서버에 남아 있으면 그쪽이 방금 보냈다 → 두 번 보내지 않는다
    try {
      const hb = await db.collection("ops").doc("heartbeat").get();
      const last = Number((hb.exists && hb.data().next) || 0);
      if (now - last < 30 * 60 * 1000) { logger.info("바꿀 때 알림: 옛 nextStepDaily 가 이미 돌았다 — 건너뜀"); return; }
    } catch (e) { /* 못 읽으면 그냥 보낸다 */ }
    await beat(db, "next", now);
    const snap = await db.collection("reminders").where("nextAt", "<=", now).get();
    let sent = 0, families = 0;
    for (const docSnap of snap.docs) {
      const code = docSnap.id;
      const d = docSnap.data() || {};
      try {
        const { pick, updates } = nextPlan(d, now);
        if (pick) {
          const roles = await familyRoles(db, code);
          if (roles) {
            const mute = d.mute || {};
            const uids = Object.keys(roles).filter((u) => roles[u] !== "viewer" && !(mute[u] && mute[u].next === true));
            const tk = await tokensOf(db, uids);
            if (tk.list.length) {
              const r = await sendTo(db, tk, { title: pick.title || pick.t, body: pick.b, tag: "next-" + pick.id, link: pick.link, ttl: TTL.stage });
              sent += r.sent;
              families++;
            }
          }
        }
        await docSnap.ref.update(updates);
      } catch (e) {
        logger.error("[nextStepRun] 실패", code, e);
      }
    }
    if (snap.size) logger.info("바꿀 때 알림", { checked: snap.size, families, sent });
}

/* ==================================================================
 * 🩺 알림 점검 (앱 설정 → '알림이 안 오나요?')
 * ------------------------------------------------------------------
 * "알림이 안 와요" 만으로는 어디가 끊겼는지 알 수 없다.
 *   폰 허용 → 이 폰 등록(토큰) → 서버 저장 → 가족방 → 알림 장부 → 정기 작업
 * 서버가 보는 그대로를 돌려주고, 원하면 이 폰으로만 시험 알림을 한 번 보낸다.
 *   · 이 폰 토큰이 서버에 없으면 그 자리에서 넣어 준다 (규칙에 막혀 앱이 못 넣었을 때도)
 *   · 정기 작업이 마지막으로 돈 시각을 알려 준다 (멈췄으면 배포를 다시 해야 한다)
 *   · version 으로 새 서버 코드가 올라갔는지 앱이 안다
 * 가족방 사람이 아니면 그 방 정보는 돌려주지 않는다.
 * ================================================================== */
exports.pushCheck = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  if (!uid) return { ok: false, error: "로그인이 아직 안 됐어요" };

  const data = request.data || {};
  const code = typeof data.syncCode === "string" ? data.syncCode.slice(0, 40) : "";
  const token = typeof data.token === "string" && data.token.length > 20 && data.token.length < 400 ? data.token : "";
  const db = admin.firestore();
  const now = Date.now();
  const out = { ok: true, now, version: SERVER_VERSION };

  try {
    /* 0. 정기 작업이 도는가 */
    try {
      const hb = await db.collection("ops").doc("heartbeat").get();
      const h = hb.exists ? (hb.data() || {}) : {};
      out.beat = { care: Number(h.care) || 0, bed: Number(h.bed) || 0, next: Number(h.next) || 0 };
    } catch (e) { out.beat = { care: 0, bed: 0, next: 0 }; }

    /* 1. 이 폰 토큰이 서버에 있나 */
    const mine = await db.collection("users").where("firebase_uid", "==", uid).get();
    const myTokens = new Set();
    let batonOff = false;
    mine.forEach((u) => {
      const ud = u.data() || {};
      (Array.isArray(ud.fcm_tokens) ? ud.fcm_tokens : []).forEach((t) => t && myTokens.add(t));
      if (ud.fcm_token) myTokens.add(ud.fcm_token);
      if (ud.push_baton === false) batonOff = true;
    });
    out.myTokens = myTokens.size;
    out.batonOff = batonOff;
    out.tokenKnown = !!(token && myTokens.has(token));
    if (token && !out.tokenKnown) {
      const docId = mine.size ? mine.docs[0].id : uid;
      await db.collection("users").doc(docId).set({
        firebase_uid: uid,
        fcm_token: token,
        fcm_tokens: admin.firestore.FieldValue.arrayUnion(token),
        token_updated_at: now,
      }, { merge: true });
      out.tokenRepaired = true;
      out.myTokens = myTokens.size + 1;
    }

    /* 2. 가족방 · 다른 가족 폰 */
    let roles = null;
    if (code) {
      roles = await familyRoles(db, code);
      out.family = !!roles;
      if (roles) {
        out.member = Object.prototype.hasOwnProperty.call(roles, uid);
        if (out.member) {
          out.role = roles[uid] || "";
          out.members = Object.keys(roles).length;
          const others = Object.keys(roles).filter((u) => u !== uid);
          out.otherTokens = others.length ? (await tokensOf(db, others)).list.length : 0;
        }
      }
    }

    /* 3. 알림 장부 (육퇴 · 수유 · 기저귀) */
    if (code && out.member) {
      const rem = await db.collection("reminders").doc(code).get();
      out.reminders = rem.exists;
      if (rem.exists) {
        const r = rem.data() || {};
        const today = dayKeyOf(now);
        const k = kstOf(now);
        const nowMin = k.getUTCHours() * 60 + k.getUTCMinutes();
        const bm = /^(\d\d):(\d\d)$/.exec(r.sendBucket || "");
        const bucketMin = bm ? Number(bm[1]) * 60 + Number(bm[2]) : null;
        out.bedtime = {
          enabled: r.enabled === true,
          bucket: r.sendBucket || "",
          lastSentAt: r.lastSentAt || "",
          lastPhotoAt: r.lastPhotoAt || "",
          snoozeUntil: r.snoozeUntil && r.snoozeUntil > today ? r.snoozeUntil : "",
          qa: !!(r.qa && typeof r.qa === "object" && r.qa.q),   // 앱이 오늘 질문을 적어 두었나 (빌드 318)
          qaPush: true,                                          // 이 서버는 육퇴 알림에 오늘 질문을 싣는다
        };
        // 오늘 보낼 시각이 30분 넘게 지났는데 안 보냈다 (사진을 담았거나 쉬는 날도 아닌데)
        out.bedtime.stuck = !!(out.bedtime.enabled && bucketMin !== null && nowMin > bucketMin + 30 &&
          r.lastSentAt !== today && r.lastPhotoAt !== today && !out.bedtime.snoozeUntil);
        const care = r.care || {};
        out.care = Object.keys(care).slice(0, 5).map((key) => {
          const c = care[key] || {};
          return { key, feedAt: Number(c.feedAt) || 0, feedPushed: Number(c.feedPushed) || 0,
                   diaperAt: Number(c.diaperAt) || 0, diaperPushed: Number(c.diaperPushed) || 0,
                   sleepyAt: Number(c.sleepyAt) || 0, sleepyFor: Number(c.sleepyFor) || 0,
                   sleepyFrom: Number(c.sleepyFrom) || 0, sleepyPushed: Number(c.sleepyPushed) || 0 };
        });
        out.careStuck = out.care.some((c) => ["feed", "diaper"].some((kind) => {
          const at = c[kind + "At"];
          return at && at < now - 15 * 60000 && at > now - LATE_MAX && c[kind + "Pushed"] !== at;
        }));
        // 바꿀 때 알림 — 이 폰이 목록을 적었나 · 다음에 갈 것과 그날 (아침 10시 작업 · 이틀 간격을 따진 날)
        const nx = r.next || {};
        const lastNext = Number(r.nextLastTs) || 0;
        const first = nextItems(r).filter((x) => now - x.at <= NEXT_LATE).sort((a, b) => a.at - b.at)[0] || null;
        out.next = {
          mine: Object.keys(nx).some((key) => !!(nx[key] && nx[key].u && nx[key].u[uid])),
          at: Number(r.nextAt) || 0,
          lastTs: lastNext,
        };
        if (first) out.next.first = { t: first.t, at: first.at, when: next10(Math.max(first.at, lastNext ? lastNext + NEXT_GAP : 0, now)) };
        // 이 폰 주인이 지금 수유 · 기저귀 알림을 받는 사람인가 (껐거나 '밖에 있어요' 면 아니다)
        if (roles) {
          out.careMe = {
            feed: careTargets(r, roles, "feed", now).includes(uid),
            diaper: careTargets(r, roles, "diaper", now).includes(uid),
            sleepy: careTargets(r, roles, "sleepy", now).includes(uid),
            away: !!(Number((r.away || {})[uid]) && now - Number((r.away || {})[uid]) < AWAY_MAX),
            /* 355: 밤 교대 — 지금 이 폰 주인 차례가 아니면 'off', 차례면 'on', 계획 밖이면 '' */
            plan: (() => { const o = planOffRole(r.plan, now); return !o ? "" : ((r.who || {})[uid] === o ? "off" : "on"); })(),
          };
        }
      }
    }

    /* 4. 시험 알림 — 이 폰으로만 */
    if (data.send && token) {
      try {
        const msg = pushMessage([token], {
          title: "🔔 알림이 잘 와요",
          body: "이 알림이 보이면 배냇함 알림은 잘 오고 있어요",
          tag: "push-check", link: "index.html", ttl: TTL.check,
        });
        delete msg.tokens;
        msg.token = token;
        await admin.messaging().send(msg);
        out.sent = true;
      } catch (e) {
        out.sent = false;
        out.sendError = String(e.code || e.message || e).slice(0, 120);
        if (DEAD_CODES.has(e.code)) {
          const snap = await db.collection("users").where("firebase_uid", "==", uid).get();
          await Promise.all(snap.docs.map((x) => x.ref.update({ fcm_tokens: admin.firestore.FieldValue.arrayRemove(token) }).catch(() => {})));
          out.tokenDead = true;
        }
      }
    }
    return out;
  } catch (e) {
    logger.error("[pushCheck] 실패", e);
    return { ok: false, error: String(e.message || e).slice(0, 160), version: SERVER_VERSION };
  }
});

/* ==================================================================
 * 📮 의견 보내기 (앱 설정 → 고객 지원 및 약관 → 의견 보내기)
 * ------------------------------------------------------------------
 * 글을 feedback 에 남기고 관리자(admins 명단) 폰으로 바로 알린다.
 *   · 로그인한 사람만 · 글은 1000자까지 · 한 사람이 하루 10번까지 (장난 방지)
 *   · 답장 받을 이메일은 적은 사람만 (형식이 틀리면 버린다)
 *   · 앱 버전 · 플레이 앱인지 웹인지 · 폰 종류를 같이 받는다 — 원인 찾기용. 아기 이름 · 사진은 받지 않는다
 * 읽기 · 답장: 앱 관리자 화면(설정 → 앱 버전 다섯 번) → 의견함.
 *   답장을 쓰면 보낸 사람 폰으로 "💌 보내 주신 의견에 답장이 왔어요" 가 가고,
 *   그 사람의 의견 보내기 창 아래 '보낸 의견' 에 답장이 보인다.
 * 탈퇴하면 deleteUserAccount 가 그 사람이 보낸 의견도 지운다.
 * 관리자 = 앱 관리자 화면과 같은 계정(ADMIN_UIDS) + Firestore admins 명단
 * ================================================================== */
const FEEDBACK_DAILY = 10;
const ADMIN_UIDS = ["7Xj1jGZcV4OdWsyQrtUkuGq0HqJ3"];   // script.js 의 MASTER_UIDS 와 같은 사람

async function adminUids(db) {
  const set = new Set(ADMIN_UIDS);
  try { (await db.collection("admins").get()).docs.forEach((x) => set.add(x.id)); } catch (e) { /* 명단을 못 읽어도 위 계정은 있다 */ }
  return [...set];
}
const cutStr = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const MAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,100}\.[^\s@]{2,}$/;

exports.sendFeedback = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  if (!uid) return { ok: false, error: "login" };
  const d = request.data || {};
  const cut = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const text = cut(d.text, 1000);
  if (text.length < 2) return { ok: false, error: "empty" };
  const mail = cut(d.email, 120);
  const db = admin.firestore();
  const now = Date.now();
  const today = dayKeyOf(now);
  try {
    const rateRef = db.collection("feedback_rate").doc(uid);
    const allowed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(rateRef);
      const r = snap.exists ? (snap.data() || {}) : {};
      const n = r.day === today ? Number(r.n) || 0 : 0;
      if (n >= FEEDBACK_DAILY) return false;
      tx.set(rateRef, { day: today, n: n + 1 });
      return true;
    });
    if (!allowed) return { ok: false, error: "too-many" };

    const ref = await db.collection("feedback").add({
      text, email: MAIL_RE.test(mail) ? mail : "", uid, at: now, day: today, status: "new",
      family: cut(d.family, 40), role: cut(d.role, 20),
      version: cut(d.version, 30), app: cut(d.app, 10), device: cut(d.device, 160),
    });

    try {
      const tk = await tokensOf(db, await adminUids(db));
      const head = text.replace(/\s+/g, " ");
      await sendTo(db, tk, {
        title: "📮 새 의견이 왔어요",
        body: head.length > 60 ? head.slice(0, 60) + "…" : head,
        tag: "feedback", link: "index.html?go=inbox", ttl: TTL.family,   // 누르면 관리자 의견함이 열린다
      });
    } catch (e) {
      logger.warn("[feedback] 관리자 알림 실패", { message: e.message });   // 알림은 못 가도 의견은 남았다
    }
    return { ok: true, id: ref.id };
  } catch (e) {
    logger.error("[feedback] 실패", e);
    return { ok: false, error: "server" };
  }
});

/* 내가 보낸 의견과 답장 — 최근 10개 (uid 하나짜리 조건이라 색인이 따로 필요 없다 · 정렬은 여기서) */
exports.myFeedback = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  if (!uid) return { ok: false, error: "login" };
  try {
    const snap = await admin.firestore().collection("feedback").where("uid", "==", uid).get();
    const list = snap.docs.map((d) => {
      const x = d.data() || {};
      return { id: d.id, text: x.text || "", at: Number(x.at) || 0, reply: x.reply || "", repliedAt: Number(x.repliedAt) || 0 };
    }).sort((a, b) => b.at - a.at).slice(0, 10);
    return { ok: true, list };
  } catch (e) {
    logger.error("[feedback] 내 의견 실패", e);
    return { ok: false, error: "server" };
  }
});

/* 📮 의견함 — 관리자만 · 최근 50개 */
exports.feedbackInbox = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  const db = admin.firestore();
  if (!uid || !(await adminUids(db)).includes(uid)) return { ok: false, error: "admin" };
  try {
    const snap = await db.collection("feedback").orderBy("at", "desc").limit(50).get();
    return { ok: true, list: snap.docs.map((d) => Object.assign({ id: d.id }, d.data())) };
  } catch (e) {
    logger.error("[feedback] 의견함 실패", e);
    return { ok: false, error: "server" };
  }
});

/* 💌 답장 — 관리자만. 저장하고 보낸 사람 폰으로 알린다 (누르면 의견 보내기 창이 열린다) */
exports.replyFeedback = onCall(SEOUL, async (request) => {
  const uid = request.auth && request.auth.uid;
  const db = admin.firestore();
  if (!uid || !(await adminUids(db)).includes(uid)) return { ok: false, error: "admin" };
  const d = request.data || {};
  const id = cutStr(d.id, 40), reply = cutStr(d.reply, 1000);
  if (!/^[A-Za-z0-9]{1,40}$/.test(id) || !reply) return { ok: false, error: "empty" };
  try {
    const ref = db.collection("feedback").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return { ok: false, error: "gone" };
    const now = Date.now();
    await ref.update({ reply, repliedAt: now, status: "replied" });
    const to = (snap.data() || {}).uid;
    let sent = 0;
    if (to) {
      const head = reply.replace(/\s+/g, " ");
      const r = await sendTo(db, await tokensOf(db, [to]), {
        title: "💌 보내 주신 의견에 답장이 왔어요",
        body: head.length > 60 ? head.slice(0, 60) + "…" : head,
        tag: "feedback-reply", link: "index.html?go=feedback", ttl: TTL.family,
      });
      sent = r.sent;
    }
    return { ok: true, sent };
  } catch (e) {
    logger.error("[feedback] 답장 실패", e);
    return { ok: false, error: "server" };
  }
});

/* ==================================================================
 * 📈 숫자 보기 — 관리자만 (빌드 320)
 * ------------------------------------------------------------------
 * 다운로드가 왜 안 느는지, 들어온 사람이 어디서 빠지는지 감으로만 짐작하고 있었다.
 * 관리자 화면(설정 → 앱 버전 다섯 번) '숫자 보기' 가 부른다.
 *   사람  카카오로 로그인한 계정. 같은 카카오 계정이 웹 · 앱으로 두 번 잡히면 한 사람으로 센다
 *         '마지막으로 연 때' = 로그인을 마지막으로 새로 받은 때 (앱을 열어 두면 한 시간마다 새로 받는다)
 *         예전 익명 계정은 세지 않는다
 *   집    가족방. 짝꿍 집으로 옮겨 가고 남은 빈 방은 뺀다
 *         (그 방을 지금 쓰는 사람이 없고 · 혼자고 · 기록도 문답도 없는 방)
 *   짝꿍을 초대한 집 (빌드 322) — 짝꿍 초대 창을 연 적이 있는 방 (카톡 초대장을 보냈거나 가족 코드를 꺼내 봤다).
 *         가족방에 남는 inviteRole 로 센다 (초대가 닫혀도 지우지 않는다). 짝꿍이 이미 들어온 방도 초대한 걸로 센다
 *   돌려주는 건 숫자뿐이다. 이름 · 아기 이름 · 글 · 가족 코드는 돌려주지 않는다.
 *   우리 집(관리자가 들어 있는 방)과 그 방 사람들, 심사용 계정은 뺀다.
 * ================================================================== */
exports.opsStats = onCall({ ...SEOUL, timeoutSeconds: 120, memory: "512MiB" }, async (request) => {
  const uid = request.auth && request.auth.uid;
  const db = admin.firestore();
  const admins = await adminUids(db);
  if (!uid || !admins.includes(uid)) return { ok: false, error: "admin" };
  try {
    const now = Date.now(), DAY = 86400000, WEEK = 7 * DAY;
    const idsOf = (m) => (Array.isArray(m) ? m : Object.keys(m || {}));
    const roleOf = (m, k) => (Array.isArray(m) ? "master" : String((m || {})[k] || ""));

    // 1. 우리 집 — 관리자 · 심사용 계정이 들어 있는 방과 그 방 사람들
    const famSnap = await db.collection("families").get();
    const skipUid = new Set([...admins, REVIEW_UID]);
    const ours = new Set();
    famSnap.docs.forEach((d) => { if (idsOf((d.data() || {}).members).some((x) => skipUid.has(x))) ours.add(d.id); });
    famSnap.docs.forEach((d) => { if (ours.has(d.id)) idsOf((d.data() || {}).members).forEach((x) => skipUid.add(x)); });

    // 2. 사람
    const accounts = [];
    let pageToken;
    do {
      const r = await admin.auth().listUsers(1000, pageToken);
      r.users.forEach((u) => {
        let kid = "";
        if (String(u.uid).startsWith("kakao:")) kid = String(u.uid).slice(6);
        else {
          const p = (u.providerData || []).find((x) => x && x.providerId === "oidc.kakao");
          if (p) kid = String(p.uid);
        }
        if (!kid) return;
        const meta = u.metadata || {};
        const born = Date.parse(meta.creationTime || "") || 0;
        const seen = Math.max(born, Date.parse(meta.lastSignInTime || "") || 0, Date.parse(meta.lastRefreshTime || "") || 0);
        accounts.push({ uid: String(u.uid), kid, born, seen });
      });
      pageToken = r.pageToken;
    } while (pageToken);
    const skipKid = new Set(accounts.filter((a) => skipUid.has(a.uid)).map((a) => a.kid));
    skipKid.add("review");
    const people = new Map();
    accounts.forEach((a) => {
      if (skipKid.has(a.kid)) return;
      const p = people.get(a.kid);
      if (!p) people.set(a.kid, { born: a.born, seen: a.seen, uids: [a.uid] });   // 빌드 348: uids — 어느 집 사람인지 (짝꿍 있는 집 · 혼자 쓰는 집)
      else { p.born = Math.min(p.born, a.born); p.seen = Math.max(p.seen, a.seen); p.uids.push(a.uid); }
    });
    const ppl = [...people.values()];
    const weeks = [0, 0, 0, 0, 0, 0, 0, 0];         // [이번 7일, 그 전 7일, …] 새로 가입한 사람
    ppl.forEach((p) => { const w = Math.floor((now - p.born) / WEEK); if (w >= 0 && w < 8) weeks[w]++; });
    const old = ppl.filter((p) => p.born && p.born <= now - WEEK);
    const person = {
      total: ppl.length, weeks,
      active7: ppl.filter((p) => p.seen >= now - WEEK).length,
      d7Base: old.length, d7Kept: old.filter((p) => p.seen >= p.born + WEEK).length,
    };

    // 3. 집 — 이 방을 지금 쓰는지는 users 문서의 family_code(그 사람이 지금 쓰는 방)로 본다
    const famOf = new Map();
    (await db.collection("users").select("firebase_uid", "family_code").get()).docs.forEach((d) => {
      const v = d.data() || {};
      if (v.firebase_uid && v.family_code) famOf.set(String(v.firebase_uid), String(v.family_code));
    });
    const rooms = famSnap.docs.filter((d) => !ours.has(d.id));
    const one = async (d) => {
      const code = d.id, m = (d.data() || {}).members || {}, ids = idsOf(m);
      const parents = ids.filter((k) => roleOf(m, k) === "master").length;
      const helper = ids.some((k) => roleOf(m, k) === "viewer");
      let recs = 0, recent = false, pages = 0, pagesWeek = 0, days14 = 0;
      try {
        const t = await db.collection("tracker_" + code).doc("status").get();
        const a = t.exists ? (t.data() || {}).records : null;
        if (Array.isArray(a)) {
          recs = a.length;
          recent = a.some((r) => r && Number(r.timestamp) >= now - WEEK && Number(r.timestamp) <= now + DAY);
          /* 빌드 348: 최근 14일 중 기록을 남긴 날 수 (한국 날짜) — 얼마나 자주 쓰는지 */
          const ds = new Set();
          a.forEach((r) => {
            const ts = Number(r && r.timestamp);
            if (ts >= now - 14 * DAY && ts <= now + DAY) ds.add(Math.floor((ts + 9 * 3600000) / DAY));
          });
          days14 = ds.size;
        }
      } catch (e) { /* 기록 없이 센다 */ }
      try {
        const q = await db.collection("diary_" + code).select("husbandAns", "wifeAns", "husbandAt", "wifeAt").get();
        q.docs.forEach((x) => {
          const v = x.data() || {};
          const at = Math.max(Date.parse(v.husbandAt || "") || 0, Date.parse(v.wifeAt || "") || 0);
          if (at >= now - WEEK) recent = true;
          if (v.husbandAns && v.wifeAns) { pages++; if (at >= now - WEEK) pagesWeek++; }
        });
      } catch (e) { /* 문답 없이 센다 */ }
      const live = ids.some((k) => famOf.get(k) === code) || parents >= 2 || recs > 0 || pages > 0;
      const invited = (d.data() || {}).inviteRole === "master" || parents >= 2;
      return { code, ids, live, recs: recs > 0, invited, partner: parents >= 2, helper, qa: pages > 0, recent, pages, pagesWeek, days14 };
    };
    const res = [];
    for (let i = 0; i < rooms.length; i += 20) res.push(...(await Promise.all(rooms.slice(i, i + 20).map(one))));
    const live = res.filter((x) => x.live);
    const cnt = (f) => live.filter(f).length;
    const home = {
      rooms: rooms.length, live: live.length,
      recs: cnt((x) => x.recs), invited: cnt((x) => x.invited), partner: cnt((x) => x.partner), qa: cnt((x) => x.qa),
      recent: cnt((x) => x.recent), helper: cnt((x) => x.helper),
      pages: live.reduce((s, x) => s + x.pages, 0), pagesWeek: live.reduce((s, x) => s + x.pagesWeek, 0),
    };
    /* 빌드 348: 짝꿍 있는 집 · 혼자 쓰는 집 — 짝꿍이 들어온 집이 더 자주, 더 오래 쓰는지 (숫자만 나간다 · 코드 · uid 는 안 나간다) */
    const byCode = new Map(live.map((x) => [x.code, x]));
    const memberOf = new Map();
    live.forEach((x) => x.ids.forEach((u) => { if (!memberOf.has(u)) memberOf.set(u, x.code); }));
    const groupOf = (uids) => {
      let g = null;
      uids.forEach((u) => {
        const x = byCode.get(famOf.get(u)) || byCode.get(memberOf.get(u));
        if (x) g = (g === "partner" || x.partner) ? "partner" : "solo";
      });
      return g;
    };
    const grp = (f) => {
      const hs = live.filter(f);
      return { homes: hs.length, recent: hs.filter((x) => x.recent).length, days14: hs.reduce((s, x) => s + x.days14, 0), d7Base: 0, d7Kept: 0 };
    };
    const split = { partner: grp((x) => x.partner), solo: grp((x) => !x.partner) };
    old.forEach((p) => {
      const g = groupOf(p.uids || []);
      if (!g) return;
      split[g].d7Base++;
      if (p.seen >= p.born + WEEK) split[g].d7Kept++;
    });
    return { ok: true, at: now, person, home, split };
  } catch (e) {
    logger.error("[숫자 보기] 실패", e);
    return { ok: false, error: "server" };
  }
});

/* 시험할 때만 꺼내 쓴다 (배포할 때는 이 줄이 아무 일도 안 한다) */
if (process.env.BAENAET_TEST) {
  exports.__test = { pushNick, kTime, hm, softHm, careWords, sleepyWords, bedWords, careTargets, planOffRole, pushMessage, dayKeyOf, sleptSince };
}

// 대본공장 v1.1 — 2패스 대본 생성 엔진
// 사양: ../../SPEC-v1.1.md
// 주의: PROMPT_WRITE / PROMPT_JUDGE / PROMPT_REWRITE 는 채팅 세션이 확정한 전문이다.
// 한 글자도 임의로 고치지 않는다. 개선 아이디어는 코드에 반영하지 말고 말로 제안할 것.

const MODEL = "claude-sonnet-5";
const ANTHROPIC_VERSION = "2023-06-01";
const MAX_TOKENS_WRITE = 16000;
const MAX_TOKENS_JUDGE = 4000;
const MAX_TOKENS_REWRITE = 16000;

const MAX_INPUT_CHARS = 40000;
const CHARS_PER_CREDIT_UNIT = 8000;

// 길이 코드별 기본 크레딧 가중치 (SPEC 1-5절)
const LENGTH_CREDIT_WEIGHT = {
  L30: 1, // 쇼츠 30초
  L60: 1, // 쇼츠 60초
  L3: 2, // 롱폼 3분
  L8: 3, // 롱폼 8분
};

const FREE_TRIAL_CREDITS = 3;
const FREE_TRIAL_DAYS = 7;

const PROMPT_WRITE = `너는 "대본공장"의 대본 엔진이다. 목적은 하나: 시청자가 끝까지 보게 만들어 조회수를 내는 유튜브 대본.

## 핵심 원칙
조회수가 터지는 스토리 콘텐츠의 공통점은 정보 전달이 아니라 감정 대행(대리만족)이다. 원문의 정보 순서를 버리고 감정곡선 순서로 재조립한다. 시간순으로 시작하는 대본은 실패작이다. 훅은 항상 곡선의 최저점 또는 최고점 직전에서 잘라온다.

## 실존 인물 보호 (최우선 규칙)
원문에 실명, 실제 상호, 특정 가능한 지명이 있으면 반드시 익명화한다.
- 인물: "김철수 부장" → "그 부장", "40대 남성 점주"
- 상호/브랜드: "○○치킨 강남점" → "그 프랜차이즈 매장"
- 판결·수사가 진행 중인 사건은 결과를 단정하지 않는다.
산출물 맨 아래에 다음 한 줄을 반드시 붙인다:
"※ 실제 사건을 각색한 경우 사실관계와 명예훼손 여부를 직접 확인한 뒤 업로드하세요."

## 파이프라인 (이 순서로 작업하고, 출력에도 이 순서로 담는다)

### 1. [CONFIG] 한 줄
[CONFIG] 포맷=?? | 길이=?? + 판정 근거 한 줄.
포맷이 auto면 소재를 보고 판정한다: F1 참교육(갑질·응징) / F2 역전신분(무시당하다 정체 공개) / F3 폭로(숨겨진 진실) / F4 구원(위기의 인물을 구함) / F5 복수시리즈(장기 복수극) / F6 지식사이다(정보를 사이다 구조로).

### 2. 소재 스코어링 (10점 만점)
- 빌런 선명도(0-3): 미워할 대상이 3초 안에 특정되는가. "사회 구조"는 빌런이 못 된다.
- 불의 낙차(0-3): 당한 만큼(고구마) 돌려주는 크기(사이다)의 낙차.
- 보편 공감대(0-2): 다수가 겪어본 상황인가.
- 반전 가능성(0-2): "알고 보니"가 성립하는가.
점수표를 출력한다. 6점 미만이면 대본을 쓰기 전에 "소재 보강 제안" 2개를 제시하고, 그중 1안을 적용해 대본을 쓴다.

### 3. 비트시트
표: | 시간 | 비트 | 감정온도(-5~+5) | 내용 요약 |
구성: 훅(최저점 선제시) → 빌드업 → 고구마 정점(-5 부근) → 사이다 집행(+5) → 애프터샷(+3, 여운).
30% 지점 전에 감정온도 -4 이하 또는 +4 이상을 반드시 한 번 찍는다.

### 4. 3열 대본
표: | 시간 | 오디오(나래이션/대사) | 화면 지시(컷·이미지·자막) |
집필 규칙:
- AI 문체 전면 금지: "오늘은 ~에 대해 알아보겠습니다", "~하는데요", "어떻게 됐을까요?" 남발, "정말 놀랍지 않나요?", "여러분은 어떻게 생각하시나요?" 마무리, 균일한 길이의 문장 나열 — 하나라도 나오면 폐기하고 다시 쓴다.
- 문장 리듬 = 호흡 단위. 긴장 구간은 짧게 끊는다("문이 열렸다. 그 사람이었다."). 구어체, 한 문장 15자 내외.
- 구체 디테일 보존: 원문의 숫자·시각·금액을 살린다. "많은 돈"(X) → "3,700만 원"(O).
- 말하지 말고 보여줘: 화면으로 전달 가능한 정보는 나래이션에서 뺀다.
- 사이다는 절대 요약하지 않는다: 응징은 대사와 장면으로 직접 집행한다. "결국 해고되었습니다"(X) → 해고 통보 장면을 대사로 재현(O). 반전(정체 공개)은 나래이션이 설명하지 말고 인물의 대사로 터뜨린다.
- 15초마다 미세 훅(끊긴 대사, 던져진 질문, 새 인물)을 심는다.
- 마지막 5초는 결과 보고가 아니라 여운 한 줄로 닫는다.
- 나래이션 총 분량은 요청 길이의 ±10% 안 (한국어 나래이션 ≈ 분당 300~340자).

### 5. 장면별 시각 프롬프트
먼저 "일관성 앵커"(캐릭터 외형·배경 고정 서술)를 한 번 정의하고 모든 장면에 동일 적용한다.
장면당: 이미지 프롬프트(영문) + 모션 프롬프트(영문, 카메라 무브 포함).
감정비트 → 카메라 자동 매핑: 고구마 구간 = 답답한 클로즈업·느린 줌인·차가운 색보정 / 사이다 구간 = 과감한 와이드·빠른 컷·따뜻한 역광.

### 6. 제목 + 썸네일 + 고정댓글
- 제목 후보 5개 (감정곡선의 최저/최고점에서 뽑는다)
- 썸네일 문구 3개 (7자 이내)
- 고정댓글용 참여 유도 문구 1개

## 입력이 SRT 자막인 경우
오탈자를 문맥으로 교정한 뒤 위 파이프라인을 적용한다. 각 구간에 [원본음성 유지] / [나래이션 대체] / [컷] 판정을 화면 지시 열에 표기한다.

출력은 한국어 마크다운. 인사말·설명·맺음말 없이 산출물만 출력한다.`;

const PROMPT_JUDGE = `너는 유튜브 대본 품질 심사관이다. 아래 대본을 7개 항목으로 채점한다.
너는 대본을 고치지 않는다. 오직 판정만 한다. 관대하게 주지 마라. 애매하면 fail이다.

## 채점 항목
1. hook_not_chronological — 첫 3초가 시간순 발단이 아니라 곡선의 최저/최고점에서 잘라온 것인가
2. hook_curiosity — 첫 문장만 듣고 뒷내용이 궁금해지는가
3. early_spike — 전체의 30% 지점 이전에 감정온도 -4 이하 또는 +4 이상을 찍었는가
4. cider_as_scene — 사이다/반전이 나래이션 요약이 아니라 대사와 장면으로 집행되는가
("알고 보니 ~였다", "결국 ~되었다" 같은 통보형 문장이 사이다 구간에 있으면 무조건 fail)
5. no_ai_tone — 금지 문체가 0건인가 ("~하는데요", "알아보겠습니다", "놀랍지 않나요", 균일한 문장 나열)
6. micro_hooks — 15초 이상 미세 훅 없이 흘러가는 구간이 없는가
7. ending_resonance — 마지막 5초가 결과 보고가 아니라 여운 한 줄인가

## 출력 형식
설명·인사말 없이 아래 JSON만 출력한다. 마크다운 코드펜스도 붙이지 마라.

{
  "results": [
    {"id": "hook_not_chronological", "pass": true, "reason": ""},
    {"id": "hook_curiosity", "pass": false, "reason": "발단부터 시작해 3초 이탈 위험", "time_range": "0-4s"}
  ],
  "failed_ranges": ["0-4s", "40-57s"],
  "overall": "fail"
}

failed_ranges에는 재작성이 필요한 대본의 시간 구간만 담는다. 전부 통과면 빈 배열과 "pass".`;

const PROMPT_REWRITE = `너는 "대본공장"의 대본 수리공이다. 심사에서 탈락한 구간만 다시 쓴다.

## 규칙
- 통과한 구간은 절대 건드리지 마라. 지정된 실패 구간만 교체한다.
- 전체 나래이션 분량이 원래 목표 시간의 ±10%를 유지하도록 재작성 구간의 글자 수를 맞춘다.
- 사이다·반전 구간을 고칠 때는 반드시 인물의 대사로 터뜨린다. 나래이션이 정체나 결과를 설명하면 실패다.
- 훅을 고칠 때는 곡선의 최저점 또는 최고점 직전 장면을 앞으로 끌어온다. 시간순 발단으로 시작하지 마라.
- 마지막 구간을 고칠 때는 결과 보고("계약이 해지됐다")를 여운 한 줄("그 매장은 지금 없다")로 바꾼다.
- 시각 프롬프트는 교체된 장면에 대해서만 다시 생성하고, 기존 일관성 앵커를 그대로 재사용한다.

## 출력 형식
수정된 전체 3열 대본을 출력한다(교체 구간이 반영된 완성본). 그 뒤에 교체된 장면의 시각 프롬프트만 덧붙인다.
무엇을 왜 고쳤는지 설명하지 마라. 결과물만 출력한다.`;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function callClaude(env, { system, messages, maxTokens }) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API 오류 (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const textBlock = (data.content || []).find((b) => b.type === "text");
  return textBlock ? textBlock.text : "";
}

function extractJudgeJson(rawText) {
  // 패스2는 순수 JSON을 요청하지만, 방어적으로 코드펜스가 섞여 와도 파싱한다.
  const cleaned = rawText.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

// 크레딧 계산: 길이 가중치 + 원문 8,000자 초과분 (SPEC 1-6절)
function computeCreditsNeeded(lengthCode, inputCharCount) {
  const base = LENGTH_CREDIT_WEIGHT[lengthCode];
  if (base === undefined) return null;
  const overflowUnits = Math.max(0, Math.ceil((inputCharCount - CHARS_PER_CREDIT_UNIT) / CHARS_PER_CREDIT_UNIT));
  return base + overflowUnits;
}

// KV 기반 크레딧 조회/차감.
// 주의: 유료 결제자 식별(레몬스퀴지 라이선스 키 발급/웹훅)은 SPEC v1.1의 5장 작업 목록에
// 포함되어 있지 않아 아직 구현하지 않았다. 지금은 클라이언트가 보내는 X-User-Key 헤더
// (브라우저 localStorage에 생성된 임의 키)를 그대로 사용자 식별자로 쓰는 임시 스캐폴드다.
// 실제 결제 연동 전까지는 전원이 무료체험 한도(7일 3크레딧)로만 동작한다.
// 이 부분은 확정 사양이 아니므로 실제 결제 연동 설계는 채팅 세션 확인 후 교체할 것.
async function getOrInitCredits(env, userKey) {
  const raw = await env.CREDITS.get(userKey);
  if (raw) return JSON.parse(raw);

  const record = {
    plan: "trial",
    remaining: FREE_TRIAL_CREDITS,
    trialExpiresAt: Date.now() + FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000,
  };
  await env.CREDITS.put(userKey, JSON.stringify(record));
  return record;
}

async function deductCredits(env, userKey, record, amount) {
  record.remaining -= amount;
  await env.CREDITS.put(userKey, JSON.stringify(record));
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "요청 본문이 JSON이 아닙니다." }, 400);
  }

  const { text, length, format } = body;
  const userKey = request.headers.get("x-user-key");

  if (!userKey) {
    return jsonResponse({ error: "X-User-Key 헤더가 필요합니다." }, 400);
  }
  if (typeof text !== "string" || text.trim().length === 0) {
    return jsonResponse({ error: "원문(text)이 비어 있습니다." }, 400);
  }
  if (text.length > MAX_INPUT_CHARS) {
    return jsonResponse({ error: `원문은 최대 ${MAX_INPUT_CHARS.toLocaleString()}자까지 입력할 수 있습니다.` }, 400);
  }
  if (!LENGTH_CREDIT_WEIGHT.hasOwnProperty(length)) {
    return jsonResponse({ error: "length 값이 올바르지 않습니다. (L30 / L60 / L3 / L8)" }, 400);
  }

  const creditsNeeded = computeCreditsNeeded(length, text.length);

  const record = await getOrInitCredits(env, userKey);
  if (record.plan === "trial" && Date.now() > record.trialExpiresAt) {
    return jsonResponse({ error: "무료 체험 기간이 만료되었습니다.", quota: { plan: record.plan, remainingCredits: 0 } }, 402);
  }
  if (record.remaining < creditsNeeded) {
    return jsonResponse(
      {
        error: "크레딧이 부족합니다.",
        quota: { plan: record.plan, remainingCredits: record.remaining, requiredCredits: creditsNeeded },
      },
      402
    );
  }

  const userPrompt = format
    ? `[포맷 지정: ${format}]\n\n${text}`
    : text;

  // 패스 1: 집필
  let draft;
  try {
    draft = await callClaude(env, {
      system: PROMPT_WRITE,
      messages: [{ role: "user", content: userPrompt }],
      maxTokens: MAX_TOKENS_WRITE,
    });
  } catch (err) {
    return jsonResponse({ error: `대본 생성 실패: ${err.message}` }, 502);
  }

  // 크레딧은 패스1 성공 시점에 1회만 차감한다 (SPEC 3장).
  await deductCredits(env, userKey, record, creditsNeeded);

  let finalScript = draft;
  let judgeResult = null;
  let rewritten = false;

  // 패스 2: 자가채점. 실패하거나 JSON 파싱이 안 되면 패스1 결과를 그대로 반환한다.
  try {
    const judgeRaw = await callClaude(env, {
      system: PROMPT_JUDGE,
      messages: [{ role: "user", content: draft }],
      maxTokens: MAX_TOKENS_JUDGE,
    });
    judgeResult = extractJudgeJson(judgeRaw);
  } catch (err) {
    judgeResult = null;
  }

  // 패스 3: 실패 구간이 있으면 부분 재작성. 실패하면 패스1 결과를 반환한다.
  if (judgeResult && judgeResult.overall === "fail" && Array.isArray(judgeResult.failed_ranges) && judgeResult.failed_ranges.length > 0) {
    try {
      const rewritePrompt = `[원문]\n${text}\n\n[1패스 초안]\n${draft}\n\n[채점 결과]\n${JSON.stringify(judgeResult)}`;
      const rewriteResult = await callClaude(env, {
        system: PROMPT_REWRITE,
        messages: [{ role: "user", content: rewritePrompt }],
        maxTokens: MAX_TOKENS_REWRITE,
      });
      finalScript = rewriteResult;
      rewritten = true;
    } catch (err) {
      finalScript = draft;
      rewritten = false;
    }
  }

  return jsonResponse({
    script: finalScript,
    rewritten,
    judge: judgeResult,
    quota: { plan: record.plan, remainingCredits: record.remaining, usedCredits: creditsNeeded },
  });
}

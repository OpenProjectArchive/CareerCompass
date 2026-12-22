/**
 * 공고 본문에서 "준비에 필요한 사실"만 뽑아냅니다.
 *
 * 역량 매칭(match.ts)과 같은 원칙입니다 — 본문은 읽고 버리고, 구조화된 사실만 남깁니다.
 * 여기서 뽑는 건 전부 "내가 무엇을 준비해야 하는가"에 직접 답하는 것들입니다:
 * 학위, 경력 연차, 포트폴리오 제출 여부, 전형 단계.
 *
 * 전부 문자열 매칭이라 완벽하지 않습니다. 확실하지 않으면 undefined 를 반환하지
 * 추측하지 않습니다 — 틀린 값보다 빈 값이 낫습니다.
 */

export type Degree = 'bachelor' | 'master' | 'phd';

/** 전형 단계. 공고 본문에 명시된 것만 잡습니다. */
export type Stage =
  | 'coding-test'
  | 'take-home'
  | 'system-design'
  | 'portfolio-review'
  | 'presentation'
  | 'onsite'
  | 'tech-interview'
  | 'culture-interview';

export interface Extracted {
  /** 요구 학위 중 가장 낮은 것. 박사 "우대"는 잡지 않습니다. */
  degree?: Degree;
  /** 박사가 자격요건이 아니라 우대사항일 때 */
  phdPreferred: boolean;
  /** 최소 경력 연차. 신입/인턴이면 0. */
  yearsMin?: number;
  /** 제출물로 명시된 것 */
  portfolio: boolean;
  github: boolean;
  publications: boolean;
  /** 본문에 드러난 전형 단계 */
  stages: Stage[];
}

/* ── 학위 ─────────────────────────────────────────────────────────── */

// "박사 우대", "PhD preferred" 는 자격요건이 아닙니다.
const PHD_PREFERRED =
  /(ph\.?\s?d|doctoral|박사)[^.\n]{0,40}(preferred|a plus|nice to have|우대|선호)|((우대|preferred)[^.\n]{0,20}(ph\.?\s?d|박사))/i;
const PHD_REQUIRED = /(ph\.?\s?d|doctorate|doctoral degree|박사\s?(학위|졸업|이상))/i;
// "BS" / "MS" 두 글자만으로는 잡지 않습니다 — 본문 어디서나 걸려서
// 528건 중 517건이 학사로 분류되는 일이 있었습니다. 학위를 가리키는 게
// 분명한 표현만 씁니다.
const MASTER =
  /(master'?s?\s+(degree|of|in)\b|\bm\.?s\.?c?\.?\s+(in|degree)\b|\bmsc\b|석사\s?(학위|졸업|이상))/i;
const BACHELOR =
  /(bachelor'?s?\s*(degree|of|in)?\b|\bb\.?s\.?c?\.?\s+(in|degree)\b|\bbsc\b|undergraduate degree|학사\s?(학위|졸업|이상)|대졸)/i;

/* ── 경력 ─────────────────────────────────────────────────────────── */

const YEARS_EN = /(\d{1,2})\s*\+?\s*(?:or more\s*)?years?(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+)?experience/i;
const YEARS_KO = /(?:경력\s*)?(\d{1,2})\s*년\s*(?:이상|\+)/;
const NEWGRAD = /\b(new\s?grad|신입|entry[- ]level|무관|경력\s?무관)\b/i;
const INTERN = /\b(intern(ship)?|인턴)\b/i;

/* ── 제출물 ───────────────────────────────────────────────────────── */

const PORTFOLIO = /(portfolio|포트폴리오|작업물|work samples?)/i;
const GITHUB = /(github|깃허브|git\s?hub|개인\s?프로젝트\s?(링크|주소)|personal projects?\b)/i;
const PUBLICATIONS =
  /(publications?|published (papers?|research)|논문\s?(실적|리스트|목록)?|first[- ]author|제1저자|학회\s?발표)/i;

/* ── 전형 단계 ────────────────────────────────────────────────────── */

const STAGE_PATTERNS: Array<[Stage, RegExp]> = [
  ['coding-test', /(coding (test|challenge|assessment|exercise)|코딩\s?테스트|온라인\s?코딩|알고리즘\s?테스트|hackerrank|codility|leetcode|프로그래머스)/i],
  ['take-home', /(take[- ]home|과제\s?전형|사전\s?과제|assignment를|home assignment)/i],
  ['system-design', /(system design (interview|round)|시스템\s?디자인|아키텍처\s?면접)/i],
  ['portfolio-review', /(portfolio review|포트폴리오\s?(심사|리뷰|발표))/i],
  ['presentation', /((research|technical) (talk|presentation|seminar)|발표\s?전형|세미나\s?발표|job talk)/i],
  ['onsite', /(on[- ]?site (interview|loop)|final round|onsite loop|최종\s?면접)/i],
  ['tech-interview', /(technical (interview|screen|phone screen)|기술\s?(면접|인터뷰))/i],
  // "culture fit" 만으로는 잡지 않습니다 — 회사 소개문에 흔히 나옵니다.
  ['culture-interview', /(culture (fit|add) (interview|round|screen)|behavio(u)?ral interview|인성\s?면접|컬처\s?핏\s?(면접|인터뷰))/i],
];

/* ── 본체 ─────────────────────────────────────────────────────────── */

export function extractFacts(fullText: string, title: string): Extracted {
  const t = fullText;

  // 학위 — 가장 낮은 요구치를 씁니다. 박사만 우대로 적힌 경우는 요구치에서 뺍니다.
  const phdPreferred = PHD_PREFERRED.test(t);
  let degree: Degree | undefined;
  if (BACHELOR.test(t)) degree = 'bachelor';
  else if (MASTER.test(t)) degree = 'master';
  else if (PHD_REQUIRED.test(t) && !phdPreferred) degree = 'phd';

  // 석사 이상만 적혀 있고 학사 언급이 없으면 석사가 하한입니다.
  if (!degree && MASTER.test(t)) degree = 'master';

  // 경력 — 제목이 인턴/신입이면 본문 숫자보다 제목을 믿습니다.
  let yearsMin: number | undefined;
  if (INTERN.test(title) || NEWGRAD.test(title)) {
    yearsMin = 0;
  } else {
    const en = t.match(YEARS_EN);
    const ko = t.match(YEARS_KO);
    const nums = [en?.[1], ko?.[1]].filter(Boolean).map(Number);
    if (nums.length) yearsMin = Math.min(...nums);
    else if (NEWGRAD.test(t)) yearsMin = 0;
  }
  if (yearsMin !== undefined && (yearsMin < 0 || yearsMin > 30)) yearsMin = undefined;

  const stages = STAGE_PATTERNS.filter(([, re]) => re.test(t)).map(([s]) => s);

  return {
    degree,
    phdPreferred,
    yearsMin,
    portfolio: PORTFOLIO.test(t),
    github: GITHUB.test(t),
    publications: PUBLICATIONS.test(t),
    stages,
  };
}

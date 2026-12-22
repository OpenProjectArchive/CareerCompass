/**
 * 공고 본문에서 역량을 끄집어냅니다.
 *
 * 각 역량 YAML 의 `aliases` 가 그대로 사전이 됩니다. 공고가 "파이토치"라고 쓰든
 * "PyTorch"라고 쓰든 같은 역량으로 모이게 하려고 넣어둔 필드라, 여기서 다시 쓰입니다.
 *
 * 한계를 분명히 해둡니다 — 이건 문자열 매칭이지 이해가 아닙니다.
 * "PyTorch 경험 없어도 됩니다" 같은 문장도 PyTorch 로 잡습니다.
 * 그래서 자동 수집한 공고에는 표시를 남기고, 중요한 공고는 사람이 확인하는 걸 전제로 합니다.
 */

export interface SkillTerm {
  id: string;
  category: string;
  patterns: RegExp[];
}

/**
 * 이 분류에 속한 역량만 "기술적으로 관련 있다"는 근거가 됩니다.
 * research(논문·통계)와 soft(영어·협업)는 어느 직무 공고에나 나오기 때문에,
 * 그것만 걸린 공고는 이 사이트와 상관없는 자리일 가능성이 높습니다.
 */
export const TECHNICAL_CATEGORIES = new Set(['signal', 'ml', 'programming', 'data', 'domain']);

const ASCII = /^[\x00-\x7F]+$/;

/** 정규식 특수문자를 막고, 영문 용어에는 단어 경계를 붙입니다. */
function termToRegex(term: string): RegExp {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!ASCII.test(term)) {
    // 한글은 단어 경계가 없으므로 부분 문자열로 찾습니다.
    return new RegExp(escaped, 'i');
  }
  // "git" 이 "digital" 안에서 잡히는 걸 막습니다.
  const pre = /^\w/.test(term) ? '\\b' : '';
  const post = /\w$/.test(term) ? '\\b' : '';
  return new RegExp(`${pre}${escaped}${post}`, 'i');
}

export function buildTerms(
  skills: { id: string; name: string; aliases: string[]; category: string }[],
): SkillTerm[] {
  return skills.map((s) => {
    const terms = [s.name, ...s.aliases]
      .map((t) => t.trim())
      .filter((t) => t.length >= 2); // 한 글자 별칭은 오탐이 너무 많습니다.
    return { id: s.id, category: s.category, patterns: terms.map(termToRegex) };
  });
}

/** HTML 본문에서 태그를 걷어내고 엔티티를 되돌립니다. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** 우대사항 구간이 시작되는 줄인지 */
const PREFERRED_HEADING =
  /^\s*[-*#\s]*(preferred|nice[-\s]?to[-\s]?have|bonus|plus(es)?|desirable|우대|가산|있으면 좋은)/i;
/** 자격요건 구간이 (다시) 시작되는 줄인지 */
const REQUIRED_HEADING =
  /^\s*[-*#\s]*(requirements?|qualifications?|what (you|we).{0,20}(need|looking)|you (have|bring|will need)|minimum|basic qualifications|자격\s*요건|필수|지원\s*자격)/i;

export interface SplitText {
  required: string;
  preferred: string;
}

/**
 * 본문을 자격요건 구간과 우대사항 구간으로 나눕니다.
 *
 * 중요한 처리가 하나 있습니다 — 요건 제목이 발견되면 **그 앞의 회사 소개문은 버립니다.**
 * AI 회사의 "About us"에는 거의 반드시 machine learning 이 들어 있어서, 이걸 두면
 * 그 회사의 임상 운영직·영업직까지 ML 공고로 잡힙니다. 실제로 그렇게 잡혔습니다.
 */
export function splitRequirements(text: string): SplitText {
  const lines = text.split('\n');
  const required: string[] = [];
  const preferred: string[] = [];
  let inPreferred = false;
  let sawHeading = false;

  for (const line of lines) {
    // 제목처럼 짧은 줄만 구간 전환으로 인정합니다. 본문 문장에 "preferred"가
    // 섞여 있다고 해서 그 뒤가 전부 우대사항이 되면 안 됩니다.
    const isHeading = line.trim().length <= 60;
    if (isHeading && PREFERRED_HEADING.test(line)) {
      if (!sawHeading) required.length = 0; // 앞쪽 회사 소개문 폐기
      sawHeading = true;
      inPreferred = true;
      continue;
    }
    if (isHeading && REQUIRED_HEADING.test(line)) {
      if (!sawHeading) required.length = 0;
      sawHeading = true;
      inPreferred = false;
      continue;
    }
    (inPreferred ? preferred : required).push(line);
  }

  return { required: required.join('\n'), preferred: preferred.join('\n') };
}

export interface MatchResult {
  required: string[];
  preferred: string[];
  /** 매칭된 역량 총 개수 */
  score: number;
  /** 그중 기술 분류에 속한 개수 — 채택 여부는 사실상 이 값이 정합니다 */
  technical: number;
}

export function matchSkills(text: string, terms: SkillTerm[]): MatchResult {
  const { required: reqText, preferred: prefText } = splitRequirements(text);

  const hit = (body: string) => terms.filter((t) => t.patterns.some((p) => p.test(body)));

  const requiredTerms = hit(reqText);
  const requiredSet = new Set(requiredTerms.map((t) => t.id));
  // 양쪽에 다 나오면 자격요건 쪽만 셉니다. stats.ts 의 집계 규칙과 맞춥니다.
  const preferredTerms = hit(prefText).filter((t) => !requiredSet.has(t.id));

  const all = [...requiredTerms, ...preferredTerms];
  return {
    required: requiredTerms.map((t) => t.id),
    preferred: preferredTerms.map((t) => t.id),
    score: all.length,
    technical: all.filter((t) => TECHNICAL_CATEGORIES.has(t.category)).length,
  };
}

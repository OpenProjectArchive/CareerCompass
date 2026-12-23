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
  /** 정규식과 짝을 이루는 원본 용어. 회사명 자기매칭을 걸러낼 때 씁니다. */
  terms: string[];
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
  skills: {
    id: string;
    name: string;
    aliases: string[];
    category: string;
    matchByName?: boolean;
  }[],
): SkillTerm[] {
  return skills.map((s) => {
    // 이름이 흔한 단어인 역량(Go 처럼)은 matchByName: false 로 이름 매칭을 끕니다.
    // 실제로 Go 를 이름으로 매칭했더니 "Go to market" 같은 문장에 걸려
    // 2540건 중 798건이 Go 공고로 분류됐습니다.
    const source = s.matchByName === false ? s.aliases : [s.name, ...s.aliases];
    const terms = source
      .map((t) => t.trim())
      .filter((t) => t.length >= 2); // 한 글자 별칭은 오탐이 너무 많습니다.
    return { id: s.id, category: s.category, terms, patterns: terms.map(termToRegex) };
  });
}

/** HTML 본문에서 태그를 걷어내고 엔티티를 되돌립니다. */
/** &lt;li&gt; 처럼 이스케이프된 태그를 되돌립니다. */
function unescapeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/gi, '&');
}

export function htmlToText(html: string): string {
  // 엔티티를 먼저 풉니다. Greenhouse 는 본문 전체를 이스케이프해서 주기 때문에
  // 태그부터 걷어내면 <li> 가 남지 않아 줄바꿈이 생기지 않고, 공고가 한 줄이 됩니다.
  // 그러면 요건 제목도 목록도 인식할 수 없게 됩니다.
  return unescapeEntities(html)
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

  // 요건 제목을 끝내 못 찾은 공고 — 본문 전체를 자격요건으로 보면 회사 소개문이
  // 그대로 역량이 됩니다. 실제로 EEG 회사의 모바일 개발자 공고에 '임상시험'이,
  // 임상 운영직에 'ML'이 붙었습니다. 이 경우 목록(불릿) 줄만 봅니다 —
  // 요구사항은 거의 항상 목록으로 적히고, 소개문은 문단으로 적힙니다.
  if (!sawHeading) {
    const first = lines.findIndex((l) => /^\s*[-*•]\s+/.test(l));
    // 목록이 시작되기 전까지가 회사 소개문입니다. 목록부터 끝까지만 봅니다.
    // 목록이 아예 없으면 요구사항을 가려낼 방법이 없으므로 이 공고는 버립니다.
    return { required: first === -1 ? '' : lines.slice(first).join('\n'), preferred: '' };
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

/**
 * 회사명이 곧 제품명인 경우(Snowflake, Databricks)를 막습니다.
 * 그 회사 공고에는 회사명이 반드시 들어 있어서, 빼지 않으면
 * Snowflake 의 모든 공고가 "데이터 웨어하우스" 역량으로 잡힙니다.
 */
function withoutCompanyName(terms: SkillTerm[], company: string): SkillTerm[] {
  const needle = company.trim().toLowerCase();
  if (!needle) return terms;
  return terms.map((t) => {
    const keep = t.terms
      .map((term, i) => [term, t.patterns[i]] as const)
      .filter(([term]) => term.toLowerCase() !== needle);
    return { ...t, terms: keep.map(([term]) => term), patterns: keep.map(([, p]) => p) };
  });
}

export function matchSkills(text: string, allTerms: SkillTerm[], company = ''): MatchResult {
  const { required: reqText, preferred: prefText } = splitRequirements(text);
  const terms = company ? withoutCompanyName(allTerms, company) : allTerms;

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

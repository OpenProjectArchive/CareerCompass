/**
 * 이력서 텍스트에서 역량·학위·경력을 읽어냅니다.
 *
 * 공고를 분석할 때 쓴 것과 같은 별칭 사전을 그대로 씁니다. 지원자 쪽과 공고 쪽을
 * 다른 기준으로 재면 비교가 성립하지 않기 때문입니다.
 *
 * 전부 브라우저에서 돌아갑니다. 이력서 내용은 어디로도 전송되지 않습니다.
 */

export interface ScanSkill {
  id: string;
  name: string;
  aliases: string[];
}

export interface ScanResult {
  skills: string[];
  degree?: 'bachelor' | 'master' | 'phd';
  years?: number;
  /** 어떤 표현을 보고 그렇게 판단했는지 — 사용자가 틀린 추출을 지울 수 있게 */
  evidence: Record<string, string>;
}

const ASCII = /^[\x00-\x7F]+$/;

function termToRegex(term: string): RegExp {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!ASCII.test(term)) return new RegExp(escaped, 'i');
  const pre = /^\w/.test(term) ? '\\b' : '';
  const post = /\w$/.test(term) ? '\\b' : '';
  return new RegExp(`${pre}${escaped}${post}`, 'i');
}

// scripts/collect/lib/extract.ts 와 같은 규칙입니다. 두 글자 "MS"/"BS" 만으로는
// 잡지 않습니다 — 본문 아무 데서나 걸려서 거의 전부가 학사로 분류됩니다.
const PHD = /(ph\.?\s?d\b|doctoral|doctorate|박사\s?(과정|학위|졸업|수료)?)/i;
const MASTER = /(master'?s?\s+(degree|of|in)\b|\bm\.?s\.?c?\.?\s+(in|degree)\b|\bmsc\b|석사\s?(과정|학위|졸업)?)/i;
const BACHELOR = /(bachelor'?s?\s*(degree|of|in)?\b|\bb\.?s\.?c?\.?\s+(in|degree)\b|\bbsc\b|학사\s?(학위|졸업)?|학부)/i;

const YEARS = [
  /경력\s*(\d{1,2})\s*년/i,
  /(\d{1,2})\s*년\s*(?:이상\s*)?(?:의\s*)?(?:경력|실무|개발|연구)/i,
  /(\d{1,2})\+?\s*years?\s+of\s+(?:experience|professional)/i,
];

export function scanResume(text: string, skills: ScanSkill[]): ScanResult {
  const evidence: Record<string, string> = {};
  const found: string[] = [];

  for (const s of skills) {
    const terms = [s.name, ...s.aliases].map((t) => t.trim()).filter((t) => t.length >= 2);
    for (const term of terms) {
      const m = text.match(termToRegex(term));
      if (m) {
        found.push(s.id);
        evidence[s.id] = m[0];
        break;
      }
    }
  }

  let degree: ScanResult['degree'];
  if (PHD.test(text)) degree = 'phd';
  else if (MASTER.test(text)) degree = 'master';
  else if (BACHELOR.test(text)) degree = 'bachelor';

  let years: number | undefined;
  for (const re of YEARS) {
    const m = text.match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n >= 0 && n <= 40) {
        years = n;
        break;
      }
    }
  }

  return { skills: found, degree, years, evidence };
}

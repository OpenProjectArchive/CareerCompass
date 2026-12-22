import type { CollectionEntry } from 'astro:content';
import type { SkillCategory, TrackId } from './taxonomy';

export type Skill = CollectionEntry<'skills'>;
export type Posting = CollectionEntry<'postings'>;
export type Track = CollectionEntry<'tracks'>;

export interface SkillDemand {
  skill: Skill;
  /** 자격요건에 등장한 횟수 */
  required: number;
  /** 우대사항에 등장한 횟수 */
  preferred: number;
  /** 둘을 합친 언급 횟수 */
  total: number;
  /** 분모가 된 공고 수 */
  of: number;
  /** total / of — 0~1 */
  share: number;
}

/**
 * 공고 묶음에서 역량별 언급 횟수를 셉니다.
 * 사이트의 모든 "무엇을 먼저 준비할까" 판단은 이 함수 결과 위에 올라갑니다.
 *
 * 언급이 0인 역량도 결과에 포함합니다 — "아직 공고에서 안 보이는 역량"도
 * 그 자체로 정보이기 때문입니다. 화면에서 걸러내는 건 호출하는 쪽의 몫입니다.
 */
export function computeDemand(postings: Posting[], skills: Skill[]): SkillDemand[] {
  const required = new Map<string, number>();
  const preferred = new Map<string, number>();

  for (const posting of postings) {
    // 한 공고가 같은 역량을 자격요건과 우대사항에 중복으로 걸어둔 경우
    // 자격요건 쪽만 세어 이중 계산을 막습니다.
    const seen = new Set<string>();
    for (const ref of posting.data.required) {
      if (seen.has(ref.id)) continue;
      seen.add(ref.id);
      required.set(ref.id, (required.get(ref.id) ?? 0) + 1);
    }
    for (const ref of posting.data.preferred) {
      if (seen.has(ref.id)) continue;
      seen.add(ref.id);
      preferred.set(ref.id, (preferred.get(ref.id) ?? 0) + 1);
    }
  }

  const of = postings.length;

  return skills
    .map((skill) => {
      const r = required.get(skill.id) ?? 0;
      const p = preferred.get(skill.id) ?? 0;
      const total = r + p;
      return { skill, required: r, preferred: p, total, of, share: of ? total / of : 0 };
    })
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.required - a.required ||
        a.skill.data.name.localeCompare(b.skill.data.name, 'ko'),
    );
}

/** 특정 트랙의 공고만 추립니다. */
export function postingsInTrack(postings: Posting[], track: TrackId): Posting[] {
  return postings.filter((p) => p.data.track === track);
}

/** 어떤 역량을 요구하는 공고들 — 역량 상세 페이지의 근거 목록. */
export function postingsRequiring(
  postings: Posting[],
  skillId: string,
): { posting: Posting; kind: 'required' | 'preferred' }[] {
  const out: { posting: Posting; kind: 'required' | 'preferred' }[] = [];
  for (const posting of postings) {
    if (posting.data.required.some((r) => r.id === skillId)) {
      out.push({ posting, kind: 'required' });
    } else if (posting.data.preferred.some((r) => r.id === skillId)) {
      out.push({ posting, kind: 'preferred' });
    }
  }
  return out.sort(
    (a, b) =>
      (b.posting.data.postedAt?.getTime() ?? 0) - (a.posting.data.postedAt?.getTime() ?? 0),
  );
}

/** 분류별 언급 합계 — 분포 막대에 씁니다. */
export function demandByCategory(
  demand: SkillDemand[],
): { category: SkillCategory; total: number; share: number }[] {
  const sums = new Map<SkillCategory, number>();
  for (const d of demand) {
    const c = d.skill.data.category as SkillCategory;
    sums.set(c, (sums.get(c) ?? 0) + d.total);
  }
  const grand = [...sums.values()].reduce((a, b) => a + b, 0);
  return [...sums.entries()]
    .map(([category, total]) => ({ category, total, share: grand ? total / grand : 0 }))
    .sort((a, b) => b.total - a.total);
}

/** 사람이 읽는 퍼센트 문자열. */
export function pct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

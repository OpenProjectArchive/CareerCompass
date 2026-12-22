import type { CollectionEntry } from 'astro:content';
import type { RoleId } from '../content.config';

type Posting = CollectionEntry<'postings'>;

export interface RoleStats {
  total: number;
  /** 학위를 읽어낸 공고 중의 분포 */
  degree: { known: number; bachelor: number; master: number; phd: number };
  phdPreferred: number;
  /** 경력 연차를 읽어낸 공고 중의 분포 */
  years: { known: number; median: number | null; newgrad: number };
  wantsPortfolio: number;
  wantsGithub: number;
  wantsPublications: number;
  /** 전형 단계별 건수 */
  stages: Map<string, number>;
  /** 역량 id → 자격요건/우대 건수 */
  skills: Map<string, { required: number; preferred: number }>;
  companies: Map<string, number>;
}

export function statsFor(postings: Posting[]): RoleStats {
  const s: RoleStats = {
    total: postings.length,
    degree: { known: 0, bachelor: 0, master: 0, phd: 0 },
    phdPreferred: 0,
    years: { known: 0, median: null, newgrad: 0 },
    wantsPortfolio: 0,
    wantsGithub: 0,
    wantsPublications: 0,
    stages: new Map(),
    skills: new Map(),
    companies: new Map(),
  };

  const yearsList: number[] = [];

  for (const p of postings) {
    const d = p.data;

    if (d.degree) {
      s.degree.known++;
      s.degree[d.degree]++;
    }
    if (d.phdPreferred) s.phdPreferred++;

    if (d.yearsMin !== undefined) {
      s.years.known++;
      yearsList.push(d.yearsMin);
      if (d.yearsMin === 0) s.years.newgrad++;
    }

    if (d.wantsPortfolio) s.wantsPortfolio++;
    if (d.wantsGithub) s.wantsGithub++;
    if (d.wantsPublications) s.wantsPublications++;

    for (const st of d.stages) s.stages.set(st, (s.stages.get(st) ?? 0) + 1);
    s.companies.set(d.company, (s.companies.get(d.company) ?? 0) + 1);

    // 같은 역량이 자격요건과 우대 양쪽에 걸리면 자격요건으로만 셉니다.
    const req = new Set(d.required.map((r) => r.id));
    for (const id of req) {
      const e = s.skills.get(id) ?? { required: 0, preferred: 0 };
      e.required++;
      s.skills.set(id, e);
    }
    for (const r of d.preferred) {
      if (req.has(r.id)) continue;
      const e = s.skills.get(r.id) ?? { required: 0, preferred: 0 };
      e.preferred++;
      s.skills.set(r.id, e);
    }
  }

  if (yearsList.length) {
    const sorted = [...yearsList].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    s.years.median =
      sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  return s;
}

/** 역량을 요구 빈도순으로. 자격요건을 우선합니다. */
export function rankedSkills(s: RoleStats) {
  return [...s.skills.entries()]
    .map(([id, v]) => ({ id, ...v, total: v.required + v.preferred }))
    .sort((a, b) => b.required - a.required || b.total - a.total);
}

export function pct(n: number, of: number): number {
  return of === 0 ? 0 : Math.round((n / of) * 100);
}

export function postingsByRole(postings: Posting[]): Map<RoleId, Posting[]> {
  const m = new Map<RoleId, Posting[]>();
  for (const p of postings) {
    const r = p.data.role;
    if (!r) continue;
    const arr = m.get(r) ?? [];
    arr.push(p);
    m.set(r, arr);
  }
  return m;
}

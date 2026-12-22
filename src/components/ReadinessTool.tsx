import { useEffect, useMemo, useState } from 'react';
import { href } from '../lib/taxonomy';

/**
 * 지원 준비 상태 점검.
 *
 * 역량 목록에 체크하는 건 준비가 아닙니다. "Python ✓" 를 눌러도 달라지는 게 없으니까요.
 * 여기서는 하나를 채울 때마다 지원 가능한 공고가 몇 건 늘어나는지를 계산합니다.
 * 다음에 뭘 할지가 숫자로 나와야 체크리스트에 의미가 생깁니다.
 */

export interface ToolPosting {
  id: string;
  company: string;
  title: string;
  role?: string;
  degree?: 'bachelor' | 'master' | 'phd';
  yearsMin?: number;
  required: string[];
  stages: string[];
  wantsPortfolio: boolean;
  wantsGithub: boolean;
  wantsPublications: boolean;
}

export interface ToolSkill {
  id: string;
  name: string;
  category: string;
}

export interface ToolRole {
  id: string;
  name: string;
  artifacts: { title: string; proves: string; effort: string }[];
  resumeFocus: string[];
}

interface Props {
  postings: ToolPosting[];
  skills: ToolSkill[];
  roles: ToolRole[];
}

const STORAGE_KEY = 'cc-readiness-v1';

/** 자격요건의 몇 %를 충족하면 "지원 가능"으로 볼 것인가. */
const COVERAGE = 0.7;

const DEGREE_RANK = { bachelor: 0, master: 1, phd: 2 } as const;

const STAGE_LABEL: Record<string, string> = {
  'coding-test': '코딩테스트',
  'take-home': '과제 전형',
  'system-design': '시스템 설계 면접',
  'portfolio-review': '포트폴리오 심사',
  presentation: '발표 전형',
  onsite: '온사이트',
  'tech-interview': '기술 면접',
  'culture-interview': '컬처핏 면접',
};

interface Saved {
  roleId: string;
  degree: 'bachelor' | 'master' | 'phd';
  years: number;
  have: string[];
  artifactsDone: string[];
}

export default function ReadinessTool({ postings, skills, roles }: Props) {
  const [roleId, setRoleId] = useState(roles[0]?.id ?? '');
  const [degree, setDegree] = useState<'bachelor' | 'master' | 'phd'>('bachelor');
  const [years, setYears] = useState(0);
  const [have, setHave] = useState<Set<string>>(new Set());
  const [artifactsDone, setArtifactsDone] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s: Saved = JSON.parse(raw);
        if (s.roleId) setRoleId(s.roleId);
        if (s.degree) setDegree(s.degree);
        if (typeof s.years === 'number') setYears(s.years);
        setHave(new Set(s.have ?? []));
        setArtifactsDone(new Set(s.artifactsDone ?? []));
      }
    } catch {
      /* 저장된 게 깨졌으면 그냥 새로 시작합니다. */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const s: Saved = {
      roleId,
      degree,
      years,
      have: [...have],
      artifactsDone: [...artifactsDone],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  }, [loaded, roleId, degree, years, have, artifactsDone]);

  const role = roles.find((r) => r.id === roleId);
  const skillName = useMemo(() => new Map(skills.map((s) => [s.id, s.name])), [skills]);

  const pool = useMemo(
    () => postings.filter((p) => p.role === roleId),
    [postings, roleId],
  );

  /** 학위·경력 조건을 넘는가. 공고가 말을 안 했으면 통과로 봅니다. */
  const meetsHard = (p: ToolPosting) => {
    if (p.degree && DEGREE_RANK[degree] < DEGREE_RANK[p.degree]) return false;
    if (p.yearsMin !== undefined && years < p.yearsMin) return false;
    return true;
  };

  const coverage = (p: ToolPosting) => {
    if (p.required.length === 0) return 1;
    const hit = p.required.filter((r) => have.has(r)).length;
    return hit / p.required.length;
  };

  const analysis = useMemo(() => {
    const hardOk = pool.filter(meetsHard);
    const ready = hardOk.filter((p) => coverage(p) >= COVERAGE);

    // 역량 하나를 더 채우면 몇 건이 새로 열리는가.
    const gains = new Map<string, number>();
    const missingCount = new Map<string, number>();
    for (const p of hardOk) {
      if (coverage(p) >= COVERAGE) continue;
      for (const r of p.required) {
        if (have.has(r)) continue;
        missingCount.set(r, (missingCount.get(r) ?? 0) + 1);
        // 이것만 추가로 가졌다고 가정했을 때 기준을 넘는가
        const hit = p.required.filter((x) => have.has(x) || x === r).length;
        if (hit / p.required.length >= COVERAGE) {
          gains.set(r, (gains.get(r) ?? 0) + 1);
        }
      }
    }

    const next = [...missingCount.entries()]
      .map(([id, blocks]) => ({ id, blocks, unlocks: gains.get(id) ?? 0 }))
      .sort((a, b) => b.unlocks - a.unlocks || b.blocks - a.blocks)
      .slice(0, 8);

    const blockedByDegree = pool.filter(
      (p) => p.degree && DEGREE_RANK[degree] < DEGREE_RANK[p.degree],
    ).length;
    const blockedByYears = pool.filter(
      (p) => p.yearsMin !== undefined && years < p.yearsMin && (!p.degree || DEGREE_RANK[degree] >= DEGREE_RANK[p.degree]),
    ).length;

    const stageCount = new Map<string, number>();
    for (const p of hardOk) for (const st of p.stages) stageCount.set(st, (stageCount.get(st) ?? 0) + 1);

    return {
      total: pool.length,
      hardOk: hardOk.length,
      ready: ready.length,
      next,
      blockedByDegree,
      blockedByYears,
      stages: [...stageCount.entries()].sort((a, b) => b[1] - a[1]),
      wantsPortfolio: hardOk.filter((p) => p.wantsPortfolio).length,
      wantsGithub: hardOk.filter((p) => p.wantsGithub).length,
      wantsPublications: hardOk.filter((p) => p.wantsPublications).length,
    };
  }, [pool, have, degree, years]);

  /** 이 직무 공고에서 실제로 요구되는 역량만, 빈도순으로 */
  const relevantSkills = useMemo(() => {
    const c = new Map<string, number>();
    for (const p of pool) for (const r of p.required) c.set(r, (c.get(r) ?? 0) + 1);
    return [...c.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, n]) => ({ id, n, name: skillName.get(id) ?? id }));
  }, [pool, skillName]);

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, id: string) => {
    const n = new Set(set);
    n.has(id) ? n.delete(id) : n.add(id);
    setter(n);
  };

  if (!loaded) return <div className="h-64" />;

  const pctReady = analysis.total ? Math.round((analysis.ready / analysis.total) * 100) : 0;

  return (
    <div className="space-y-10">
      {/* ── 1. 목표와 내 조건 ─────────────────────────────── */}
      <section>
        <h2 className="mb-1 text-lg font-bold text-ink-1">1. 목표와 지금 내 조건</h2>
        <p className="mb-4 text-sm text-ink-2">
          입력한 값은 이 브라우저에만 저장됩니다. 서버로 보내지 않습니다.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-3">목표 직무</span>
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="w-full rounded-md border border-line bg-surface-1 px-3 py-2 text-sm text-ink-1"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-3">내 학위</span>
            <select
              value={degree}
              onChange={(e) => setDegree(e.target.value as typeof degree)}
              className="w-full rounded-md border border-line bg-surface-1 px-3 py-2 text-sm text-ink-1"
            >
              <option value="bachelor">학사</option>
              <option value="master">석사</option>
              <option value="phd">박사</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-3">경력 (년)</span>
            <input
              type="number"
              min={0}
              max={30}
              value={years}
              onChange={(e) => setYears(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
              className="w-full rounded-md border border-line bg-surface-1 px-3 py-2 text-sm text-ink-1"
            />
          </label>
        </div>
      </section>

      {/* ── 2. 역량 체크 ──────────────────────────────────── */}
      <section>
        <h2 className="mb-1 text-lg font-bold text-ink-1">2. 지금 쓸 수 있는 역량</h2>
        <p className="mb-4 text-sm leading-relaxed text-ink-2">
          "들어본 적 있다"가 아니라 <strong className="font-semibold text-ink-1">면접에서 질문을 받아도 답할 수 있다</strong>는
          기준으로 체크하세요. 아래 목록은 이 직무 공고가 실제로 요구한 것만 빈도순으로 추린
          것입니다.
        </p>
        {relevantSkills.length === 0 ? (
          <p className="text-sm text-ink-3">이 직무로 분류된 공고가 아직 없습니다.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {relevantSkills.map((s) => {
              const on = have.has(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => toggle(have, setHave, s.id)}
                  aria-pressed={on}
                  className={`rounded-md border px-2.5 py-1.5 text-sm transition-colors ${
                    on
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-surface-2 text-ink-2 hover:border-ink-3'
                  }`}
                >
                  {s.name}
                  <span className={`ml-1.5 text-xs ${on ? 'text-white/70' : 'text-ink-3'}`}>
                    {s.n}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ── 3. 결과 ───────────────────────────────────────── */}
      {analysis.total > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-bold text-ink-1">3. 지금 지원할 수 있는 곳</h2>
          <p className="mb-4 text-sm leading-relaxed text-ink-2">
            학위·경력 조건을 넘고, 자격요건 역량의 {Math.round(COVERAGE * 100)}% 이상을 가진 공고를
            셉니다. 임의로 정한 기준이니 절대적인 숫자로 보지 마세요 — 변화를 보는 용도입니다.
          </p>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface-2 p-4">
              <div className="text-3xl font-bold text-ink-1">
                {analysis.ready}
                <span className="ml-1 text-base font-normal text-ink-3">/ {analysis.total}건</span>
              </div>
              <div className="mt-1 text-xs text-ink-3">지원 가능 ({pctReady}%)</div>
            </div>
            <div className="rounded-lg border border-line bg-surface-2 p-4">
              <div className="text-sm text-ink-2">
                학위로 막힘 <strong className="font-semibold text-ink-1">{analysis.blockedByDegree}건</strong>
              </div>
              <div className="mt-1 text-sm text-ink-2">
                경력으로 막힘 <strong className="font-semibold text-ink-1">{analysis.blockedByYears}건</strong>
              </div>
              <div className="mt-2 text-xs leading-relaxed text-ink-3">
                이건 단기간에 못 바꿉니다. 나머지에 집중하는 편이 낫습니다.
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface-2 p-4">
              <div className="mb-1 text-xs font-medium text-ink-3">이 직무 제출물 요구</div>
              <div className="space-y-0.5 text-sm text-ink-2">
                <div>포트폴리오 {analysis.wantsPortfolio}건</div>
                <div>GitHub {analysis.wantsGithub}건</div>
                <div>논문 {analysis.wantsPublications}건</div>
              </div>
            </div>
          </div>

          {analysis.next.length > 0 && (
            <>
              <h3 className="mb-2 text-base font-semibold text-ink-1">다음에 채울 것</h3>
              <p className="mb-3 text-sm text-ink-2">
                하나를 채웠을 때 새로 지원 가능해지는 공고 수로 정렬했습니다.
              </p>
              <ol className="mb-6 space-y-1.5">
                {analysis.next.map((n) => (
                  <li
                    key={n.id}
                    className="flex items-center gap-3 rounded-md border border-line bg-surface-2 px-3 py-2"
                  >
                    <a
                      href={href(`/skills/${n.id}`)}
                      className="flex-1 text-sm font-medium text-ink-1 hover:text-accent hover:underline"
                    >
                      {skillName.get(n.id) ?? n.id}
                    </a>
                    {n.unlocks > 0 ? (
                      <span className="rounded bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">
                        +{n.unlocks}건 열림
                      </span>
                    ) : (
                      <span className="text-xs text-ink-3">{n.blocks}건에서 요구</span>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}

          {analysis.stages.length > 0 && (
            <>
              <h3 className="mb-2 text-base font-semibold text-ink-1">전형에서 확인된 것</h3>
              <p className="mb-3 text-sm leading-relaxed text-ink-2">
                공고 본문에 절차를 적은 곳만 셌습니다. 적지 않은 곳이 훨씬 많으니 "없다"는 뜻이
                아닙니다.
              </p>
              <ul className="mb-6 flex flex-wrap gap-2">
                {analysis.stages.map(([k, v]) => (
                  <li
                    key={k}
                    className="rounded-md border border-line bg-surface-2 px-2.5 py-1 text-sm text-ink-2"
                  >
                    {STAGE_LABEL[k] ?? k} <span className="text-ink-3">{v}건</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {/* ── 4. 포트폴리오 ─────────────────────────────────── */}
      {role && role.artifacts.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-bold text-ink-1">4. 포트폴리오</h2>
          <p className="mb-4 text-sm leading-relaxed text-ink-2">
            여기부터는 공고 통계가 아니라 판단입니다. 위 역량을 무엇으로 증명할지에 대한 제안이고,
            정답은 아닙니다.
          </p>
          <ol className="space-y-2">
            {role.artifacts.map((a) => {
              const key = `${role.id}::${a.title}`;
              const on = artifactsDone.has(key);
              return (
                <li key={key} className="rounded-lg border border-line bg-surface-2 p-3">
                  <label className="flex cursor-pointer gap-3">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(artifactsDone, setArtifactsDone, key)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span className="min-w-0">
                      <span
                        className={`block font-medium ${on ? 'text-ink-3 line-through' : 'text-ink-1'}`}
                      >
                        {a.title}
                      </span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-ink-2">
                        <span className="text-ink-3">증명하는 것 —</span> {a.proves}
                      </span>
                    </span>
                    <span className="ml-auto shrink-0 self-start rounded border border-line bg-surface-3 px-1.5 py-0.5 text-[11px] text-ink-2">
                      {a.effort}
                    </span>
                  </label>
                </li>
              );
            })}
          </ol>

          {role.resumeFocus.length > 0 && (
            <>
              <h3 className="mb-2 mt-6 text-base font-semibold text-ink-1">
                이력서에 반드시 숫자로 적을 것
              </h3>
              <ul className="space-y-1.5 text-sm leading-relaxed text-ink-2">
                {role.resumeFocus.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="text-ink-3">·</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { href } from '../lib/taxonomy';
import { scanResume, type ScanSkill } from '../lib/resumeScan';
import { recommend, type RecModel } from '../lib/recommend';

/**
 * 이력서를 읽고 다음에 무엇을 채울지 추천합니다.
 *
 * 이력서 텍스트는 브라우저 밖으로 나가지 않습니다. 추출도 추천도 전부 이 기기에서 돕니다.
 * 추천 점수는 공고 × 역량 행렬로 학습한 모델과, 그 역량을 채웠을 때 실제로 열리는
 * 공고 수를 함께 봅니다. 모델 성능은 아래에 측정값 그대로 적어뒀습니다.
 */

export interface AnalyzerPosting {
  id: string;
  company: string;
  title: string;
  role?: string;
  degree?: 'bachelor' | 'master' | 'phd';
  yearsMin?: number;
  required: string[];
}

export interface AnalyzerSkill extends ScanSkill {
  category: string;
}

export interface AnalyzerRole {
  id: string;
  name: string;
  commonReject: string;
  artifacts: { title: string; proves: string; effort: string }[];
  resumeFocus: string[];
}

interface Props {
  postings: AnalyzerPosting[];
  skills: AnalyzerSkill[];
  roles: AnalyzerRole[];
  model: RecModel;
}

/** 자격요건의 몇 %를 충족하면 서류를 넣어볼 만하다고 볼 것인가. */
const COVERAGE = 0.7;
const DEGREE_RANK = { bachelor: 0, master: 1, phd: 2 } as const;

const CATEGORY_LABEL: Record<string, string> = {
  signal: '신호', ml: 'ML', programming: '개발', data: '데이터',
  domain: '도메인', research: '연구', soft: '협업',
};

export default function ResumeAnalyzer({ postings, skills, roles, model }: Props) {
  const [text, setText] = useState('');
  const [analyzed, setAnalyzed] = useState(false);
  const [have, setHave] = useState<Set<string>>(new Set());
  const [degree, setDegree] = useState<'bachelor' | 'master' | 'phd'>('bachelor');
  const [years, setYears] = useState(0);
  const [roleId, setRoleId] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const skillById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);

  const roleCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of postings) if (p.role) m.set(p.role, (m.get(p.role) ?? 0) + 1);
    return m;
  }, [postings]);

  /**
   * 목표 직무를 추론합니다. 공고가 가장 많은 직무를 기본값으로 두면 신경신호 이력서에도
   * '백엔드'가 뜹니다. 대신 각 직무 공고의 자격요건을 이 사람이 평균 몇 % 충족하는지를
   * 재서 고릅니다. 표본이 너무 적은 직무는 우연히 1등이 되므로 제외합니다.
   */
  function inferRole(owned: Set<string>): string | undefined {
    let best: { id: string; score: number } | undefined;
    for (const r of roles) {
      const ps = postings.filter((p) => p.role === r.id && p.required.length > 0);
      if (ps.length < 5) continue;
      const mean =
        ps.reduce((a, p) => a + p.required.filter((x) => owned.has(x)).length / p.required.length, 0) /
        ps.length;
      if (!best || mean > best.score) best = { id: r.id, score: mean };
    }
    return best?.id;
  }

  function runScan(source: string) {
    const r = scanResume(source, skills);
    const owned = new Set(r.skills);
    setHave(owned);
    if (r.degree) setDegree(r.degree);
    if (r.years !== undefined) setYears(r.years);
    const inferred = inferRole(owned);
    if (inferred) setRoleId(inferred);
    setAnalyzed(true);
  }

  async function onFile(file: File) {
    setPdfError('');
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setPdfBusy(true);
      try {
        const pdfjs: any = await import('pdfjs-dist');
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const buf = await file.arrayBuffer();
        const doc = await pdfjs.getDocument({ data: buf }).promise;
        let out = '';
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          out += content.items.map((it: any) => it.str).join(' ') + '\n';
        }
        setText(out);
        runScan(out);
      } catch {
        setPdfError('PDF 를 읽지 못했습니다. 내용을 복사해 아래에 붙여넣어 주세요.');
      } finally {
        setPdfBusy(false);
      }
      return;
    }
    const raw = await file.text();
    setText(raw);
    runScan(raw);
  }

  const target = useMemo(
    () => (roleId ? postings.filter((p) => p.role === roleId) : postings),
    [postings, roleId],
  );

  /** 어떤 역량 집합으로 이 공고의 서류를 넣어볼 만한가 */
  function passes(p: AnalyzerPosting, owned: Set<string>, extra?: string): boolean {
    if (p.degree && DEGREE_RANK[degree] < DEGREE_RANK[p.degree]) return false;
    if (p.yearsMin !== undefined && years < p.yearsMin) return false;
    if (p.required.length === 0) return false;
    const hit = p.required.filter((r) => owned.has(r) || r === extra).length;
    return hit / p.required.length >= COVERAGE;
  }

  const result = useMemo(() => {
    const qualified = target.filter((p) => passes(p, have));
    const blockedDegree = target.filter(
      (p) => p.degree && DEGREE_RANK[degree] < DEGREE_RANK[p.degree],
    ).length;
    const blockedYears = target.filter(
      (p) => p.yearsMin !== undefined && years < p.yearsMin,
    ).length;

    // 역량 하나를 더 채웠을 때 새로 열리는 공고 수
    const qualifiedIds = new Set(qualified.map((p) => p.id));
    const unlockBySkill = new Map<string, number>();
    const candidates = new Set<string>();
    for (const p of target) for (const r of p.required) if (!have.has(r)) candidates.add(r);
    for (const skill of candidates) {
      let n = 0;
      for (const p of target) {
        if (qualifiedIds.has(p.id)) continue;
        if (passes(p, have, skill)) n++;
      }
      unlockBySkill.set(skill, n);
    }

    const all = recommend({ model, have: [...have], unlockBySkill, candidates, limit: 40 });
    // 지금 공고가 열리는 것과, 아직 안 열리는 것을 섞어서 보여주면 "+0건"이 위에 떠서
    // 고장처럼 보입니다. 효용이 있는 쪽을 먼저 보여주고 나머지는 따로 둡니다.
    const effective = all.filter((r) => r.unlocks > 0).slice(0, 8);
    const upcoming = all.filter((r) => r.unlocks === 0).slice(0, 5);
    return { qualified, blockedDegree, blockedYears, effective, upcoming, total: target.length };
  }, [target, have, degree, years, model]);

  // 켜진 역량을 앞으로. 82개가 가나다순으로 늘어서 있으면 무엇이 잡혔는지 안 보입니다.
  const orderedSkills = useMemo(() => {
    const on = skills.filter((s) => have.has(s.id));
    const off = skills.filter((s) => !have.has(s.id));
    return [...on, ...off];
  }, [skills, have]);

  const role = roles.find((r) => r.id === roleId);
  const sortedRoles = useMemo(
    () => roles.filter((r) => (roleCounts.get(r.id) ?? 0) > 0)
      .sort((a, b) => (roleCounts.get(b.id) ?? 0) - (roleCounts.get(a.id) ?? 0)),
    [roles, roleCounts],
  );

  const chosen = model.evaluation.models[model.evaluation.chosen];
  const base = model.evaluation.models.popularity;

  return (
    <div className="space-y-8">
      {/* ── 입력 ───────────────────────────────── */}
      <section className="rounded-xl border border-line bg-surface-2 p-5">
        <h2 className="text-base font-semibold text-ink-1">1. 이력서 입력</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">
          PDF 를 올리거나 내용을 붙여넣으세요. 분석은 전부 이 브라우저 안에서 수행되며,
          이력서는 서버로 전송되지 않습니다. 이 사이트에는 서버 자체가 없습니다.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="cursor-pointer rounded-lg border border-line-strong px-4 py-2 text-sm font-medium text-ink-1 transition-colors hover:bg-surface-1">
            파일 선택 (PDF · 텍스트)
            <input
              type="file"
              accept=".pdf,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
              }}
            />
          </label>
          {pdfBusy && <span className="text-sm text-ink-3">PDF 읽는 중…</span>}
          {pdfError && <span className="text-sm text-danger">{pdfError}</span>}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder="이력서 내용을 붙여넣으세요. 학력·경력 연수·사용 기술이 포함될수록 정확해집니다."
          className="mt-4 w-full rounded-lg border border-line bg-surface-1 p-3 font-mono text-sm text-ink-1 placeholder:text-ink-3"
        />
        <button
          type="button"
          disabled={text.trim().length < 20}
          onClick={() => runScan(text)}
          className="mt-3 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          분석
        </button>
      </section>

      {!analyzed && (
        <p className="text-sm text-ink-3">
          이력서를 넣지 않고도 아래 "준비도 진단"에서 역량을 직접 체크해 같은 분석을 받을 수 있습니다.
        </p>
      )}

      {analyzed && (
        <>
          {/* ── 추출 결과 ─────────────────────── */}
          <section>
            <h2 className="text-base font-semibold text-ink-1">2. 추출 결과 확인</h2>
            <p className="mt-1 text-sm text-ink-2">
              문자열 대조로 뽑은 것이라 틀릴 수 있습니다. 잘못 잡힌 항목은 눌러서 끄고,
              빠진 항목은 아래 전체 목록에서 켜주세요.
            </p>

            <div className="mt-4 flex flex-wrap items-end gap-6">
              <label className="text-sm">
                <span className="block text-ink-3">최종 학력</span>
                <select
                  value={degree}
                  onChange={(e) => setDegree(e.target.value as typeof degree)}
                  className="mt-1 rounded-lg border border-line bg-surface-1 px-3 py-1.5 text-ink-1"
                >
                  <option value="bachelor">학사</option>
                  <option value="master">석사</option>
                  <option value="phd">박사</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="block text-ink-3">경력 (년)</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={years}
                  onChange={(e) => setYears(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-24 rounded-lg border border-line bg-surface-1 px-3 py-1.5 text-ink-1"
                />
              </label>
              <label className="text-sm">
                <span className="block text-ink-3">목표 직무</span>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="mt-1 rounded-lg border border-line bg-surface-1 px-3 py-1.5 text-ink-1"
                >
                  {sortedRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({roleCounts.get(r.id)}건)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="mt-5 text-sm text-ink-2">
              이력서에서 <strong className="font-semibold text-ink-1">{have.size}개</strong> 역량을
              찾았습니다. 켜진 것이 앞쪽에 모여 있습니다.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {orderedSkills.map((s) => {
                const on = have.has(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setHave((prev) => {
                        const next = new Set(prev);
                        if (next.has(s.id)) next.delete(s.id);
                        else next.add(s.id);
                        return next;
                      })
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                      on
                        ? 'border-accent bg-accent text-white'
                        : 'border-line bg-surface-1 text-ink-3 hover:border-line-strong'
                    }`}
                  >
                    {s.name}
                    <span className={on ? 'ml-1.5 opacity-70' : 'ml-1.5 opacity-50'}>
                      {CATEGORY_LABEL[s.category] ?? s.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── 진단 ─────────────────────────── */}
          <section className="rounded-xl border border-line bg-surface-2 p-5">
            <h2 className="text-base font-semibold text-ink-1">3. 현재 위치</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <div className="text-2xl font-bold text-ink-1">
                  {result.qualified.length}
                  <span className="text-base font-normal text-ink-3">/{result.total}건</span>
                </div>
                <div className="mt-0.5 text-sm text-ink-2">
                  자격요건 {Math.round(COVERAGE * 100)}% 이상 충족
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-ink-1">{result.blockedDegree}건</div>
                <div className="mt-0.5 text-sm text-ink-2">학위 요건으로 지원 불가</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-ink-1">{result.blockedYears}건</div>
                <div className="mt-0.5 text-sm text-ink-2">경력 요건으로 지원 불가</div>
              </div>
            </div>
          </section>

          {/* ── 추천 ─────────────────────────── */}
          <section>
            <h2 className="text-base font-semibold text-ink-1">4. 다음에 채울 역량</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">
              공고 {model.postings.toLocaleString()}건으로 학습한 추천 모델의 적합도와,
              그 역량을 채웠을 때 실제로 지원 가능해지는 공고 수를 함께 반영한 순위입니다.
            </p>

            {result.effective.length === 0 ? (
              <p className="mt-4 rounded-lg border border-line bg-surface-2 p-4 text-sm leading-relaxed text-ink-2">
                역량 하나를 더 채워서 당장 열리는 공고가 없습니다. 이 직무는 학위나 경력
                요건에서 먼저 막혀 있을 가능성이 큽니다 — 위 숫자를 확인하고, 목표 직무를
                바꿔서 다시 보세요. 아래는 그래도 이 직무에서 자주 함께 요구되는 역량입니다.
              </p>
            ) : (
              <ol className="mt-4 space-y-2">
                {result.effective.map((r, i) => {
                  const s = skillById.get(r.skillId);
                  if (!s) return null;
                  return (
                    <li
                      key={r.skillId}
                      className="flex items-center gap-4 rounded-lg border border-line bg-surface-1 px-4 py-3"
                    >
                      <span className="w-5 shrink-0 text-sm tabular-nums text-ink-3">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <a
                          href={href(`/skills/${r.skillId}`)}
                          className="font-medium text-ink-1 hover:text-accent"
                        >
                          {s.name}
                        </a>
                        <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-surface-3">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(3, Math.round(r.score * 100))}%`,
                              background: 'var(--chart-bar)',
                            }}
                          />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-semibold tabular-nums text-ink-1">
                          +{r.unlocks}건
                        </div>
                        <div className="text-xs text-ink-3">새로 지원 가능</div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {result.upcoming.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-ink-1">
                  당장은 공고가 열리지 않지만 함께 요구되는 역량
                </h3>
                <p className="mt-1 text-sm text-ink-2">
                  추천 모델이 고른 것입니다. 지금 채워도 지원 가능 건수는 그대로지만, 위
                  항목들과 같이 채웠을 때 효과가 납니다.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result.upcoming.map((r) => (
                    <a
                      key={r.skillId}
                      href={href(`/skills/${r.skillId}`)}
                      className="rounded-md border border-line bg-surface-1 px-2.5 py-1 text-xs text-ink-2 hover:border-line-strong hover:text-ink-1"
                    >
                      {skillById.get(r.skillId)?.name ?? r.skillId}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {role && (
              <div className="mt-6 rounded-xl border border-line bg-surface-2 p-5">
                <h3 className="text-sm font-semibold text-ink-1">
                  {role.name} — 포트폴리오로 증빙할 항목
                </h3>
                <p className="mt-1 text-sm text-ink-2">{role.commonReject}</p>
                <ul className="mt-3 space-y-2">
                  {role.artifacts.map((a) => (
                    <li key={a.title} className="text-sm">
                      <span className="font-medium text-ink-1">{a.title}</span>
                      <span className="ml-2 text-ink-3">{a.effort}</span>
                      <div className="text-ink-2">
                        <span className="text-ink-3">증빙 내용 —</span> {a.proves}
                      </div>
                    </li>
                  ))}
                </ul>
                <h3 className="mt-5 text-sm font-semibold text-ink-1">이력서 우선 기재 항목</h3>
                <ul className="mt-2 space-y-1">
                  {role.resumeFocus.map((f) => (
                    <li key={f} className="text-sm text-ink-2">
                      <span className="mr-2 text-ink-3">·</span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* ── 모델 성능 ─────────────────────── */}
          <details className="rounded-xl border border-line bg-surface-2 p-5">
            <summary className="cursor-pointer text-sm font-semibold text-ink-1">
              추천 모델 성능 측정값
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-ink-2">
              {model.evaluation.protocol}. 후보 {model.evaluation.candidates}개 중에서
              가린 역량을 몇 번째로 맞히는지를 잽니다.
            </p>
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-ink-3">
                  <th className="py-1.5 font-medium">모델</th>
                  <th className="py-1.5 text-right font-medium">Recall@5</th>
                  <th className="py-1.5 text-right font-medium">Recall@10</th>
                  <th className="py-1.5 text-right font-medium">MRR</th>
                  <th className="py-1.5 text-right font-medium">NDCG@10</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(model.evaluation.models).map(([key, m]) => (
                  <tr key={key} className="border-b border-line last:border-0">
                    <td className="py-1.5 text-ink-1">
                      {m.label}
                      {key === model.evaluation.chosen && (
                        <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-xs text-white">
                          적용
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-ink-2">
                      {m.recall5.toFixed(3)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-ink-2">
                      {m.recall10.toFixed(3)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-ink-2">
                      {m.mrr.toFixed(3)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-ink-2">
                      {m.ndcg10.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs leading-relaxed text-ink-3">
              적용 모델은 인기도 기준선 대비 Recall@5 {base.recall5 > 0
                ? `${(chosen.recall5 / base.recall5).toFixed(2)}배`
                : '—'}
              입니다. 평가 표본 {chosen.n.toLocaleString()}건, 하이퍼파라미터는 격자 탐색으로
              NDCG@10 가 가장 높은 조합(k={model.evaluation.hyper.k},
              λ={model.evaluation.hyper.lambda}, α={model.evaluation.hyper.alpha})을 골랐습니다.
              모델 갱신일 {model.generatedAt}.
              이 수치는 "공고가 함께 요구하는 역량을 얼마나 잘 맞히는가"를 잰 것이지,
              합격률을 예측한 것이 아닙니다. 합격 결과 데이터는 공개되지 않으므로
              이 사이트는 그것을 추정하지 않습니다.
            </p>
          </details>
        </>
      )}
    </div>
  );
}

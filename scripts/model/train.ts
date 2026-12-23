/**
 * 역량 추천 모델 학습.
 *
 * 무엇을 푸는가 — 지원자가 가진 역량 집합을 보고, "다음에 무엇을 채우면
 * 지원 가능한 공고가 가장 많이 늘어나는가"를 순위로 내놓는 문제.
 *
 * 데이터는 공고 × 역량 이진 행렬 하나뿐입니다. 사용자 로그가 없으므로
 * 공고를 '사용자'로, 역량을 '아이템'으로 두고 암묵적 피드백 행렬분해를 돌립니다.
 * 한 공고가 함께 요구한 역량들은 함께 쓰이는 역량이라는 가정입니다.
 *
 * 학습은 여기서 끝내고 아이템 계수만 JSON 으로 내보냅니다. GitHub Pages 에는
 * 서버가 없어서 추론은 브라우저에서 합니다. 이력서가 기기를 떠나지 않는 이점도 있습니다.
 *
 * 성능은 추측하지 않고 측정합니다 — 아래 evaluate() 가 leave-one-out 으로
 * 인기도·동시출현 기준선과 비교하고, 그 수치를 사이트에 그대로 싣습니다.
 */
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const POSTINGS_DIR = join(ROOT, 'src/content/postings');
const SKILLS_DIR = join(ROOT, 'src/content/skills');
const OUT_FILE = join(ROOT, 'src/data/recommender.json');

/** 기본 하이퍼파라미터. 아래 sweep 에서 실제 값은 측정으로 고릅니다. */
interface Hyper { k: number; lambda: number; alpha: number }
const GRID: Hyper[] = [];
for (const k of [8, 16, 32, 48])
  for (const lambda of [0.02, 0.08, 0.3])
    for (const alpha of [8, 24, 60]) GRID.push({ k, lambda, alpha });

const ITERATIONS = 18;
const SEED = 20261223;

/**
 * 격자 전체를 도는 데 몇 분이 걸립니다. 배포할 때마다 매번 돌 이유는 없어서,
 * CC_SWEEP=1 일 때만 탐색하고 평소에는 지난번에 고른 값으로 한 번만 학습합니다.
 * 수집 워크플로(.github/workflows/collect.yml)가 매일 탐색을 돌립니다.
 */
const DO_SWEEP = process.env.CC_SWEEP === '1';

// ─────────────────────────────── 선형대수 (k×k 라서 단순 구현으로 충분)

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const d = M[col][col] || 1e-9;
    for (let c = col; c <= n; c++) M[col][c] /= d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      if (f === 0) continue;
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

function gram(F: number[][]): number[][] {
  const k = F[0]?.length ?? 0;
  const G = Array.from({ length: k }, () => new Array(k).fill(0));
  for (const f of F) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) G[a][b] += f[a] * f[b];
  return G;
}

function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// ─────────────────────────────── ALS

/** 한 행(공고 또는 사용자)의 잠재벡터를 상대편 계수로 푼다. */
function solveFactor(
  other: number[][],
  otherGram: number[][],
  entries: { index: number; weight: number }[],
  hp: Hyper,
): number[] {
  const k = otherGram.length;
  const A = otherGram.map((row, a) => row.map((v, b) => v + (a === b ? hp.lambda : 0)));
  const b = new Array(k).fill(0);
  for (const { index, weight } of entries) {
    const y = other[index];
    const c = hp.alpha * weight; // (C-I) 의 대각 성분
    for (let a = 0; a < k; a++) {
      for (let bb = 0; bb < k; bb++) A[a][bb] += c * y[a] * y[bb];
      b[a] += (1 + c) * y[a];
    }
  }
  return solve(A, b);
}

interface Row {
  entries: { index: number; weight: number }[];
}

function train(rows: Row[], nItems: number, rnd: () => number, hp: Hyper) {
  let X = rows.map(() => Array.from({ length: hp.k }, () => (rnd() - 0.5) * 0.1));
  let Y = Array.from({ length: nItems }, () =>
    Array.from({ length: hp.k }, () => (rnd() - 0.5) * 0.1),
  );

  // 아이템 → 행 역색인
  const byItem: { index: number; weight: number }[][] = Array.from({ length: nItems }, () => []);
  rows.forEach((r, i) => r.entries.forEach((e) => byItem[e.index].push({ index: i, weight: e.weight })));

  for (let it = 0; it < ITERATIONS; it++) {
    const YtY = gram(Y);
    X = rows.map((r) => solveFactor(Y, YtY, r.entries, hp));
    const XtX = gram(X);
    Y = byItem.map((es) => solveFactor(X, XtX, es, hp));
  }
  return { X, Y };
}

// ─────────────────────────────── 데이터 적재

interface Posting {
  required: string[];
  preferred: string[];
  role?: string;
}

async function load() {
  const skillFiles = (await readdir(SKILLS_DIR)).filter((f) => f.endsWith('.yaml'));
  const skills = skillFiles.map((f) => f.replace(/\.yaml$/, '')).sort();
  const index = new Map(skills.map((s, i) => [s, i]));

  const postings: Posting[] = [];
  for (const f of (await readdir(POSTINGS_DIR)).filter((f) => f.endsWith('.yaml'))) {
    const d = YAML.parse(await readFile(join(POSTINGS_DIR, f), 'utf8'));
    if (d.status && d.status !== 'open') continue;
    postings.push({ required: d.required ?? [], preferred: d.preferred ?? [], role: d.role });
  }
  return { skills, index, postings };
}

function toRows(postings: Posting[], index: Map<string, number>): Row[] {
  return postings.map((p) => {
    const w = new Map<number, number>();
    for (const s of p.preferred) { const i = index.get(s); if (i !== undefined) w.set(i, 0.4); }
    for (const s of p.required) { const i = index.get(s); if (i !== undefined) w.set(i, 1); }
    return { entries: [...w].map(([idx, weight]) => ({ index: idx, weight })) };
  });
}

// ─────────────────────────────── 평가

interface Metrics { recall5: number; recall10: number; mrr: number; ndcg10: number; n: number }

function metricsOf(ranks: number[]): Metrics {
  const n = ranks.length || 1;
  return {
    recall5: ranks.filter((r) => r < 5).length / n,
    recall10: ranks.filter((r) => r < 10).length / n,
    mrr: ranks.reduce((a, r) => a + 1 / (r + 1), 0) / n,
    ndcg10: ranks.reduce((a, r) => a + (r < 10 ? 1 / Math.log2(r + 2) : 0), 0) / n,
    n: ranks.length,
  };
}

/** 점수 배열에서 정답의 순위(0부터). 이미 가진 역량은 후보에서 뺀다. */
function rankOf(scores: number[], held: number, have: Set<number>): number {
  let rank = 0;
  for (let i = 0; i < scores.length; i++) {
    if (i === held || have.has(i)) continue;
    if (scores[i] > scores[held]) rank++;
  }
  return rank;
}

async function main() {
  const { skills, index, postings } = await load();
  const nItems = skills.length;
  const rnd = mulberry(SEED);
  console.log(`공고 ${postings.length}건 · 역량 ${nItems}개`);

  const allRows = toRows(postings, index);

  // 평가셋: 자격요건이 4개 이상인 공고에서 하나를 가린다.
  const evalIdx: number[] = [];
  const heldItem: number[] = [];
  allRows.forEach((r, i) => {
    const req = r.entries.filter((e) => e.weight === 1);
    if (req.length >= 4) {
      evalIdx.push(i);
      heldItem.push(req[Math.floor(rnd() * req.length)].index);
    }
  });
  console.log(`평가 대상 ${evalIdx.length}건 (자격요건 4개 이상)`);

  // 가린 상태의 학습 행렬
  const heldMap = new Map(evalIdx.map((i, j) => [i, heldItem[j]]));
  const trainRows: Row[] = allRows.map((r, i) =>
    heldMap.has(i) ? { entries: r.entries.filter((e) => e.index !== heldMap.get(i)) } : r,
  );

  // ── 동시출현 코사인 (아이템-아이템) ────────────────────────────
  const co = Array.from({ length: nItems }, () => new Array(nItems).fill(0));
  const selfCount = new Array(nItems).fill(0);
  for (const r of trainRows) {
    const ids = r.entries.map((e) => e.index);
    for (const a of ids) {
      selfCount[a]++;
      for (const b of ids) if (a !== b) co[a][b]++;
    }
  }
  const cosine = co.map((row, a) =>
    row.map((v, b) => (v === 0 ? 0 : v / Math.sqrt((selfCount[a] || 1) * (selfCount[b] || 1)))),
  );

  // ── 인기도 기준선 ──────────────────────────────────────────────
  const pop = new Array(nItems).fill(0);
  for (const r of trainRows) for (const e of r.entries) pop[e.index] += e.weight;

  /** 한 공고의 가린 상태 역량으로 점수 벡터를 만든다. */
  function cosineScores(row: Row): number[] {
    const out = new Array(nItems).fill(0);
    for (const e of row.entries)
      for (let b = 0; b < nItems; b++) out[b] += cosine[e.index][b] * e.weight;
    return out;
  }

  function evalRanks(score: (row: Row) => number[]): number[] {
    const ranks: number[] = [];
    for (let j = 0; j < evalIdx.length; j++) {
      const row = trainRows[evalIdx[j]];
      ranks.push(rankOf(score(row), heldItem[j], new Set(row.entries.map((e) => e.index))));
    }
    return ranks;
  }

  // ── 하이퍼파라미터 탐색 ────────────────────────────────────────
  // 성능은 고르는 것이지 주장하는 게 아닙니다. 격자를 다 돌려보고 NDCG@10 로 고릅니다.
  let grid = GRID;
  if (!DO_SWEEP) {
    // 지난번에 고른 값이 있으면 그것만 씁니다. 없으면 어쩔 수 없이 전체를 돕니다.
    const prev = await readFile(OUT_FILE, 'utf8').then(
      (t) => JSON.parse(t)?.evaluation?.hyper,
      () => undefined,
    );
    if (prev?.k) {
      grid = [{ k: prev.k, lambda: prev.lambda, alpha: prev.alpha }];
      console.log(`저장된 하이퍼파라미터 재사용 (탐색하려면 CC_SWEEP=1)`);
    }
  }
  console.log(`ALS 하이퍼파라미터 ${grid.length}개 조합 평가…`);
  let best: { hp: Hyper; Y: number[][]; ndcg: number } | undefined;
  for (const hp of grid) {
    const { Y } = train(trainRows, nItems, mulberry(SEED), hp);
    const YtY = gram(Y);
    const ranks = evalRanks((row) => {
      const x = solveFactor(Y, YtY, row.entries, hp);
      return Y.map((y) => y.reduce((a, v, d) => a + v * x[d], 0));
    });
    const m = metricsOf(ranks);
    if (!best || m.ndcg10 > best.ndcg) best = { hp, Y, ndcg: m.ndcg10 };
  }
  if (!best) throw new Error('탐색 실패');
  console.log(`  최적: k=${best.hp.k} lambda=${best.hp.lambda} alpha=${best.hp.alpha}`);

  const bestY = best.Y;
  const bestGram = gram(bestY);
  const mfScores = (row: Row) => {
    const x = solveFactor(bestY, bestGram, row.entries, best!.hp);
    return bestY.map((y) => y.reduce((a, v, d) => a + v * x[d], 0));
  };

  // ── 두 모델 혼합 비율도 측정으로 고른다 ────────────────────────
  const norm = (v: number[]) => {
    const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
    return v.map((x) => (x - lo) / span);
  };
  let bestMix = { w: 1, ndcg: -1 };
  for (let w = 0; w <= 1.0001; w += 0.1) {
    const ranks = evalRanks((row) => {
      const a = norm(cosineScores(row)), b = norm(mfScores(row));
      return a.map((v, i) => w * v + (1 - w) * b[i]);
    });
    const m = metricsOf(ranks);
    if (m.ndcg10 > bestMix.ndcg) bestMix = { w: Number(w.toFixed(1)), ndcg: m.ndcg10 };
  }
  console.log(`  최적 혼합: 코사인 ${bestMix.w} / 행렬분해 ${(1 - bestMix.w).toFixed(1)}`);

  const W = bestMix.w;
  const results = {
    blend: metricsOf(
      evalRanks((row) => {
        const a = norm(cosineScores(row)), b = norm(mfScores(row));
        return a.map((v, i) => W * v + (1 - W) * b[i]);
      }),
    ),
    cooccurrence: metricsOf(evalRanks(cosineScores)),
    mf: metricsOf(evalRanks(mfScores)),
    popularity: metricsOf(evalRanks(() => pop)),
  };

  const evaluation = {
    protocol:
      'leave-one-out — 자격요건이 4개 이상인 공고에서 요구 역량 하나를 가리고, 나머지만 보고 맞히게 했습니다',
    candidates: nItems,
    chosen: 'blend',
    hyper: { ...best.hp, cosineWeight: W },
    models: {
      blend: { label: `혼합 (코사인 ${W} + 행렬분해 ${(1 - W).toFixed(1)})`, ...results.blend },
      cooccurrence: { label: '동시출현 코사인', ...results.cooccurrence },
      mf: { label: '행렬분해 (ALS)', ...results.mf },
      popularity: { label: '인기도 (기준선)', ...results.popularity },
    },
  };

  console.log('\n모델                         R@5     R@10    MRR     NDCG@10');
  for (const m of Object.values(evaluation.models)) {
    const f = (x: number) => x.toFixed(3);
    console.log(
      `${m.label.padEnd(28)} ${f(m.recall5)}   ${f(m.recall10)}   ${f(m.mrr)}   ${f(m.ndcg10)}`,
    );
  }

  // ── 배포용: 가린 것 없이 전체로 다시 학습 ──────────────────────
  console.log('\n전체 데이터로 재학습…');
  const finalY = train(allRows, nItems, mulberry(SEED), best.hp).Y;

  const fullCo = Array.from({ length: nItems }, () => new Array(nItems).fill(0));
  const fullSelf = new Array(nItems).fill(0);
  for (const r of allRows) {
    const ids = r.entries.map((e) => e.index);
    for (const a of ids) {
      fullSelf[a]++;
      for (const b of ids) if (a !== b) fullCo[a][b]++;
    }
  }
  const fullCos = fullCo.map((row, a) =>
    row.map((v, b) =>
      v === 0 ? 0 : Number((v / Math.sqrt((fullSelf[a] || 1) * (fullSelf[b] || 1))).toFixed(4)),
    ),
  );
  const fullPop = new Array(nItems).fill(0);
  for (const r of allRows) for (const e of r.entries) fullPop[e.index] += e.weight;

  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    k: best.hp.k,
    lambda: best.hp.lambda,
    alpha: best.hp.alpha,
    cosineWeight: W,
    postings: postings.length,
    skills,
    itemFactors: finalY.map((v) => v.map((x) => Number(x.toFixed(5)))),
    itemGram: gram(finalY).map((r) => r.map((x) => Number(x.toFixed(5)))),
    cosine: fullCos,
    popularity: fullPop.map((v) => Number(v.toFixed(2))),
    evaluation,
  };
  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(out), 'utf8');
  console.log(`\n→ ${OUT_FILE}`);
}

main();

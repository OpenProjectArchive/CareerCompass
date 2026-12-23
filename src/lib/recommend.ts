/**
 * 학습된 추천 모델을 브라우저에서 돌리는 부분.
 *
 * scripts/model/train.ts 가 공고 × 역량 행렬로 ALS 를 돌려 아이템 계수만 남겼습니다.
 * 여기서는 지원자의 역량 벡터를 같은 잠재 공간으로 접어 넣고(fold-in) 점수를 냅니다.
 * k×k(16×16) 연립방정식 하나라 기기에서 즉시 끝나고, 이력서는 밖으로 나가지 않습니다.
 */

export interface ModelEval {
  protocol: string;
  candidates: number;
  /** evaluation.models 중 실제로 사이트에서 쓰는 것의 키 */
  chosen: string;
  hyper: { k: number; lambda: number; alpha: number; cosineWeight: number };
  models: Record<
    string,
    { label: string; recall5: number; recall10: number; mrr: number; ndcg10: number; n: number }
  >;
}

export interface RecModel {
  generatedAt: string;
  k: number;
  lambda: number;
  alpha: number;
  /** 학습 때 측정으로 고른 혼합 비율 — 코사인 쪽 가중치 */
  cosineWeight: number;
  postings: number;
  skills: string[];
  itemFactors: number[][];
  itemGram: number[][];
  /** 아이템-아이템 동시출현 코사인 유사도 */
  cosine: number[][];
  popularity: number[];
  evaluation: ModelEval;
}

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

/** 지원자의 역량 집합을 잠재 벡터로 변환. 학습 때의 수식과 같습니다. */
export function foldIn(model: RecModel, owned: number[]): number[] {
  const { k, lambda, alpha, itemFactors: Y, itemGram } = model;
  const A = itemGram.map((row, a) => row.map((v, b) => v + (a === b ? lambda : 0)));
  const rhs = new Array(k).fill(0);
  for (const i of owned) {
    const y = Y[i];
    if (!y) continue;
    for (let a = 0; a < k; a++) {
      for (let b = 0; b < k; b++) A[a][b] += alpha * y[a] * y[b];
      rhs[a] += (1 + alpha) * y[a];
    }
  }
  return solve(A, rhs);
}

/** 행렬분해 점수 — 잠재 공간 내적. */
export function mfScores(model: RecModel, owned: number[]): number[] {
  const x = foldIn(model, owned);
  return model.itemFactors.map((y) => y.reduce((a, v, d) => a + v * x[d], 0));
}

/** 동시출현 코사인 점수 — 가진 역량과 함께 요구되는 정도의 합. */
export function cosineScores(model: RecModel, owned: number[]): number[] {
  const n = model.skills.length;
  const out = new Array(n).fill(0);
  for (const i of owned) {
    const row = model.cosine[i];
    if (!row) continue;
    for (let b = 0; b < n; b++) out[b] += row[b];
  }
  return out;
}

/**
 * 두 모델을 섞은 적합도. 비율은 학습 때 leave-one-out 으로 고른 값입니다
 * (scripts/model/train.ts). 측정값은 evaluation 필드에 그대로 들어 있습니다.
 */
export function affinity(model: RecModel, owned: number[]): number[] {
  const w = model.cosineWeight;
  if (w >= 1) return normalize(cosineScores(model, owned));
  if (w <= 0) return normalize(mfScores(model, owned));
  const a = normalize(cosineScores(model, owned));
  const b = normalize(mfScores(model, owned));
  return a.map((v, i) => w * v + (1 - w) * b[i]);
}

/** 0~1 로 선형 정규화. 서로 다른 단위의 점수를 섞기 전에 씁니다. */
export function normalize(values: number[]): number[] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo || 1;
  return values.map((v) => (v - lo) / span);
}

export interface Recommendation {
  skillId: string;
  /** 이 역량을 채우면 새로 지원 가능해지는 공고 수 — 사용자에게 보여줄 실제 근거 */
  unlocks: number;
  /** 모델이 본 적합도 (0~1) */
  affinity: number;
  /** 최종 순위 점수 */
  score: number;
}

export interface RankInput {
  model: RecModel;
  /** 지원자가 이미 가진 역량 id */
  have: string[];
  /** 역량 id → 채웠을 때 새로 열리는 공고 수 */
  unlockBySkill: Map<string, number>;
  /** 이 직무 공고에 한 번이라도 등장한 역량만 후보로 둘 때 사용 */
  candidates?: Set<string>;
  limit?: number;
}

/**
 * 모델 적합도와 실제 효용(열리는 공고 수)을 함께 봅니다.
 *
 * 효용만 보면 지금 당장 한 건을 여는 지엽적인 역량이 위로 올라오고,
 * 모델만 보면 열리는 공고가 없는 역량을 권하게 됩니다. 둘을 섞되
 * 효용 쪽에 더 무게를 둡니다 — 사용자가 확인할 수 있는 숫자가 그쪽이라서입니다.
 */
export const UTILITY_WEIGHT = 0.65;

export function recommend({
  model,
  have,
  unlockBySkill,
  candidates,
  limit = 8,
}: RankInput): Recommendation[] {
  const idx = new Map(model.skills.map((s, i) => [s, i]));
  const owned = have.map((s) => idx.get(s)).filter((i): i is number => i !== undefined);
  const aff = normalize(affinity(model, owned));
  const haveSet = new Set(have);

  const unlocks = model.skills.map((s) => unlockBySkill.get(s) ?? 0);
  const util = normalize(unlocks);

  return model.skills
    .map((skillId, i) => ({
      skillId,
      unlocks: unlocks[i],
      affinity: aff[i],
      score: UTILITY_WEIGHT * util[i] + (1 - UTILITY_WEIGHT) * aff[i],
    }))
    .filter((r) => !haveSet.has(r.skillId) && (!candidates || candidates.has(r.skillId)))
    .sort((a, b) => b.score - a.score || b.unlocks - a.unlocks)
    .slice(0, limit);
}

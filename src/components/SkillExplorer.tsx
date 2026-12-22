import { useMemo, useState } from 'react';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  WEIGHT_META,
  href,
  type SkillCategory,
  type SkillWeight,
} from '../lib/taxonomy';

export interface SkillRow {
  id: string;
  name: string;
  category: SkillCategory;
  weight: SkillWeight;
  summary: string;
  aliases: string[];
  required: number;
  preferred: number;
  total: number;
}

type SortKey = 'demand' | 'weight' | 'name';

const WEIGHT_RANK: Record<SkillWeight, number> = { core: 0, important: 1, nice: 2 };

const SORT_LABELS: Record<SortKey, string> = {
  demand: '공고 빈도순',
  weight: '중요도순',
  name: '이름순',
};

export default function SkillExplorer({ skills }: { skills: SkillRow[] }) {
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<Set<SkillCategory>>(new Set());
  const [sort, setSort] = useState<SortKey>('demand');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = skills.filter((s) => {
      if (categories.size > 0 && !categories.has(s.category)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });

    return filtered.sort((a, b) => {
      if (sort === 'demand') return b.total - a.total || a.name.localeCompare(b.name, 'ko');
      if (sort === 'weight') {
        return (
          WEIGHT_RANK[a.weight] - WEIGHT_RANK[b.weight] ||
          b.total - a.total ||
          a.name.localeCompare(b.name, 'ko')
        );
      }
      return a.name.localeCompare(b.name, 'ko');
    });
  }, [skills, query, categories, sort]);

  function toggleCategory(c: SkillCategory) {
    setCategories((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  }

  const hasFilter = query.trim() !== '' || categories.size > 0;

  return (
    <div>
      {/* 필터는 결과 바로 위 한 줄에 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="역량 이름이나 키워드로 검색 (예: ICA, 전처리, PyTorch)"
            aria-label="역량 검색"
            className="w-full rounded-lg border border-line bg-surface-1 py-2.5 pl-9 pr-3 text-sm text-ink-1 placeholder:text-ink-3"
          />
        </div>

        <label className="flex shrink-0 items-center gap-2 text-sm text-ink-2">
          정렬
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-lg border border-line bg-surface-1 px-2.5 py-2 text-sm text-ink-1"
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {CATEGORY_ORDER.map((c) => {
          const on = categories.has(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggleCategory(c)}
              aria-pressed={on}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                on
                  ? 'border-transparent bg-ink-1 text-ink-inverse'
                  : 'border-line text-ink-2 hover:border-line-strong hover:text-ink-1'
              }`}
            >
              <span
                className="size-2 rounded-full"
                style={{ background: CATEGORY_META[c].cssVar }}
                aria-hidden="true"
              />
              {CATEGORY_META[c].label}
            </button>
          );
        })}
        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategories(new Set());
            }}
            className="text-xs font-medium text-accent hover:underline"
          >
            초기화
          </button>
        )}
      </div>

      <p className="mt-4 text-sm text-ink-2" role="status" aria-live="polite">
        {visible.length}개 역량
      </p>

      {visible.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line-strong px-4 py-10 text-center text-sm text-ink-2">
          조건에 맞는 역량이 없습니다.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {visible.map((s) => (
            <li key={s.id}>
              <a
                href={href(`/skills/${s.id}`)}
                className="card flex h-full flex-col p-5 transition-colors hover:border-line-strong"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: CATEGORY_META[s.category].cssVar }}
                      aria-hidden="true"
                    />
                    <h3 className="truncate font-semibold text-ink-1">{s.name}</h3>
                  </div>
                  <span className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[11px] font-medium text-ink-2">
                    {WEIGHT_META[s.weight].label}
                  </span>
                </div>

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-2">{s.summary}</p>

                <div className="mt-auto flex items-center gap-3 pt-4 text-xs text-ink-3">
                  <span className="tabular">
                    공고 {s.total}건 언급
                  </span>
                  {s.required > 0 && <span className="tabular">자격요건 {s.required}</span>}
                  {s.preferred > 0 && <span className="tabular">우대 {s.preferred}</span>}
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

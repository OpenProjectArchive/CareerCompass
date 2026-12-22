import { useMemo, useState } from 'react';
import {
  CATEGORY_META,
  LEVEL_META,
  STATUS_META,
  href,
  type PostingLevel,
  type PostingStatus,
  type SkillCategory,
  type TrackId,
} from '../lib/taxonomy';

export interface PostingRow {
  id: string;
  company: string;
  title: string;
  track: TrackId;
  trackName: string;
  level: PostingLevel;
  employmentType: string;
  location: string;
  status: PostingStatus;
  sample: boolean;
  autoCollected: boolean;
  postedAt: string | null;
  closesAt: string | null;
  skills: { id: string; name: string; category: SkillCategory }[];
}

const LEVEL_ORDER: PostingLevel[] = ['intern', 'newgrad', 'junior', 'mid', 'senior', 'research'];

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

interface Props {
  postings: PostingRow[];
  tracks: { id: TrackId; name: string }[];
}

export default function PostingExplorer({ postings, tracks }: Props) {
  const [query, setQuery] = useState('');
  const [track, setTrack] = useState<TrackId | 'all'>('all');
  const [level, setLevel] = useState<PostingLevel | 'all'>('all');
  const [openOnly, setOpenOnly] = useState(false);

  const levelsPresent = useMemo(
    () => LEVEL_ORDER.filter((l) => postings.some((p) => p.level === l)),
    [postings],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return postings
      .filter((p) => {
        if (track !== 'all' && p.track !== track) return false;
        if (level !== 'all' && p.level !== level) return false;
        if (openOnly && p.status !== 'open') return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.company.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.skills.some((s) => s.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.postedAt ?? '').localeCompare(a.postedAt ?? ''));
  }, [postings, query, track, level, openOnly]);

  const hasFilter = query.trim() !== '' || track !== 'all' || level !== 'all' || openOnly;

  const selectClass =
    'rounded-lg border border-line bg-surface-1 px-2.5 py-2 text-sm text-ink-1';

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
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
            placeholder="회사, 직무, 지역, 역량으로 검색"
            aria-label="공고 검색"
            className="w-full rounded-lg border border-line bg-surface-1 py-2.5 pl-9 pr-3 text-sm text-ink-1 placeholder:text-ink-3"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-ink-2">
            트랙
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value as TrackId | 'all')}
              className={selectClass}
            >
              <option value="all">전체</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm text-ink-2">
            경력
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as PostingLevel | 'all')}
              className={selectClass}
            >
              <option value="all">전체</option>
              {levelsPresent.map((l) => (
                <option key={l} value={l}>
                  {LEVEL_META[l]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-ink-2">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            모집 중만
          </label>

          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setTrack('all');
                setLevel('all');
                setOpenOnly(false);
              }}
              className="text-xs font-medium text-accent hover:underline"
            >
              초기화
            </button>
          )}
        </div>
      </div>

      <p className="mt-4 text-sm text-ink-2" role="status" aria-live="polite">
        {visible.length}건
      </p>

      {visible.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line-strong px-4 py-12 text-center text-sm text-ink-2">
          조건에 맞는 공고가 없습니다.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => {
            const status = STATUS_META[p.status];
            return (
              <li key={p.id}>
                <article className="card flex h-full flex-col gap-3 p-5 transition-colors hover:border-line-strong">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-medium"
                      style={{ color: status.cssVar }}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ background: status.cssVar }}
                        aria-hidden="true"
                      />
                      {status.label}
                    </span>
                    <span className="text-xs text-ink-3">·</span>
                    <span className="text-xs text-ink-2">{LEVEL_META[p.level]}</span>
                    <span className="text-xs text-ink-3">·</span>
                    <span className="text-xs text-ink-2">{p.employmentType}</span>
                    {p.sample && (
                      <span className="ml-auto rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-ink-2">
                        샘플
                      </span>
                    )}
                    {p.autoCollected && (
                      <span
                        className="ml-auto rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-ink-2"
                        title="수집기가 자동으로 가져온 공고입니다. 역량은 문자열 매칭으로 채워져 있어 정확하지 않을 수 있습니다."
                      >
                        자동 수집
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-sm text-ink-2">{p.company}</p>
                    <h3 className="mt-0.5 text-lg font-semibold leading-snug">
                      <a href={href(`/postings/${p.id}`)} className="text-ink-1 hover:text-accent">
                        {p.title}
                      </a>
                    </h3>
                  </div>

                  {p.skills.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {p.skills.map((s) => (
                        <li key={s.id}>
                          <a
                            href={href(`/skills/${s.id}`)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-2 py-0.5 text-xs font-medium text-ink-1 transition-colors hover:border-line-strong hover:bg-surface-2"
                          >
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ background: CATEGORY_META[s.category].cssVar }}
                              aria-hidden="true"
                            />
                            {s.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-ink-3">
                    <span>{p.location}</span>
                    <span>게시 {formatDate(p.postedAt)}</span>
                    {p.closesAt && <span>마감 {formatDate(p.closesAt)}</span>}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

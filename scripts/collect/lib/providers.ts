import type { CompanyTarget, Provider, RawPosting } from './types.ts';

/**
 * ATS(채용 관리 시스템)의 공개 채용보드 API.
 *
 * 세 곳 모두 회사가 자기 채용 페이지를 임베드할 때 쓰라고 공개해둔 엔드포인트입니다.
 * 인증이 없고, 문서화되어 있으며, 공고를 퍼뜨리라는 게 원래 목적입니다.
 * 로그인을 우회하거나 차단을 뚫는 종류의 수집이 아닙니다.
 */

const UA = 'CareerCompass/0.1 (job-posting aggregator; +https://github.com/OpenProjectArchive/CareerCompass)';

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} — ${url}`);
  return res.json();
}

/** https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true */
const greenhouse: Provider = {
  id: 'greenhouse',
  async fetchJobs(target: CompanyTarget): Promise<RawPosting[]> {
    const data = (await getJson(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(target.token)}/jobs?content=true`,
    )) as { jobs?: GreenhouseJob[] };

    return (data.jobs ?? []).map((job) => ({
      externalId: String(job.id),
      company: target.name,
      title: job.title,
      location: job.location?.name ?? '미표기',
      url: job.absolute_url,
      postedAt: job.updated_at ?? job.first_published,
      // Greenhouse 는 본문을 HTML 엔티티로 인코딩해서 줍니다.
      description: job.content ?? '',
      provider: 'greenhouse',
    }));
  },
};

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  content?: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
}

/** https://api.lever.co/v0/postings/{org}?mode=json */
const lever: Provider = {
  id: 'lever',
  async fetchJobs(target: CompanyTarget): Promise<RawPosting[]> {
    const data = (await getJson(
      `https://api.lever.co/v0/postings/${encodeURIComponent(target.token)}?mode=json`,
    )) as LeverJob[];

    if (!Array.isArray(data)) return [];
    return data.map((job) => ({
      externalId: job.id,
      company: target.name,
      title: job.text,
      location: job.categories?.location ?? '미표기',
      url: job.hostedUrl ?? job.applyUrl ?? '',
      postedAt: job.createdAt ? new Date(job.createdAt).toISOString() : undefined,
      description: [job.descriptionPlain, job.additionalPlain].filter(Boolean).join('\n\n'),
      employmentType: job.categories?.commitment,
      provider: 'lever',
    }));
  },
};

interface LeverJob {
  id: string;
  text: string;
  hostedUrl?: string;
  applyUrl?: string;
  createdAt?: number;
  descriptionPlain?: string;
  additionalPlain?: string;
  categories?: { location?: string; commitment?: string };
}

/** https://api.ashbyhq.com/posting-api/job-board/{org} */
const ashby: Provider = {
  id: 'ashby',
  async fetchJobs(target: CompanyTarget): Promise<RawPosting[]> {
    const data = (await getJson(
      `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(target.token)}?includeCompensation=false`,
    )) as { jobs?: AshbyJob[] };

    return (data.jobs ?? [])
      .filter((job) => job.isListed !== false)
      .map((job) => ({
        externalId: job.id,
        company: target.name,
        title: job.title,
        location: job.location ?? '미표기',
        url: job.jobUrl ?? job.applyUrl ?? '',
        postedAt: job.publishedAt,
        description: job.descriptionPlain ?? job.descriptionHtml ?? '',
        employmentType: job.employmentType,
        provider: 'ashby',
      }));
  },
};

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  jobUrl?: string;
  applyUrl?: string;
  publishedAt?: string;
  employmentType?: string;
  isListed?: boolean;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

export const PROVIDERS: Record<string, Provider> = {
  greenhouse,
  lever,
  ashby,
};

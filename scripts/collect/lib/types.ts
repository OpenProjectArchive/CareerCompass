/** 어느 제공자에서 왔든 수집기 내부에서는 이 모양으로 통일합니다. */
export interface RawPosting {
  /** 제공자 안에서 유일한 id */
  externalId: string;
  company: string;
  title: string;
  location: string;
  /** 공고 원문 주소 */
  url: string;
  /** 게시 시각 (ISO) — 제공자가 안 주면 undefined */
  postedAt?: string;
  /** 본문. 역량 추출에만 쓰고 저장하지 않습니다. */
  description: string;
  employmentType?: string;
  /** 어느 제공자에서 왔는지 */
  provider: ProviderId;
}

export type ProviderId = 'greenhouse' | 'lever' | 'ashby';

export interface CompanyTarget {
  name: string;
  ats: ProviderId;
  /** 채용보드 토큰 (Greenhouse board token, Lever/Ashby 조직 슬러그) */
  token: string;
  /** 이 회사 공고를 기본으로 묶을 트랙 */
  track: 'neuro' | 'ml' | 'dev' | 'data';
  note?: string;
}

export interface Provider {
  id: ProviderId;
  fetchJobs(target: CompanyTarget): Promise<RawPosting[]>;
}

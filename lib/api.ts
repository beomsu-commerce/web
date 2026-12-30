import { headers } from 'next/headers';
import { EXPERIMENT_IDS } from './contracts';
import type { Category, ExperimentRecord, ExperimentSummary, ExperimentsFile, Homepage, ShortsFeedPage } from './contracts';
import { readFixture } from './fixtures';
import { SHORTS_FEED_PATH } from './shortsFeed';

/** 실 API(Spring) 주소. 개발 기본 8080. */
export const SPRING_API = process.env.SPRING_API ?? 'http://localhost:8080';

/**
 * 개인화 홈의 데이터 출처. 실험 목록·상세는 모드와 무관하게 저장된 기록을 읽는다(아래 `getExperiments`).
 * - `stub`(기본): 같은 앱의 `/stub/*` 라우트가 목 계약을 HTTP로 서빙한다 — 연동 지점을 실제로 통과한다
 * - `real`: Spring API
 */
export const API_MODE: 'stub' | 'real' = process.env.API_MODE === 'real' ? 'real' : 'stub';
export const IS_MOCK = API_MODE === 'stub';

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; url: string; status?: number };

/** 연동 실패를 일부러 만들어 보기 위한 주입값. stub에서만 동작한다. */
export type Injection = { delay?: number; fail?: number };

/** 서버 컴포넌트에서 자기 자신의 절대 주소가 필요할 때(상대 경로 기준이 없다). */
async function selfOrigin(): Promise<string> {
  if (process.env.SELF_ORIGIN) return process.env.SELF_ORIGIN;
  const h = await headers();
  const host = h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? 'http';
  return `${proto}://${host}`;
}

const HOMEPAGE_PATH = { stub: '/stub/homepage', real: '/api/v1/personalization/homepage' } as const;

async function fetchJson<T>(url: URL, headers?: Record<string, string>): Promise<Result<T>> {
  try {
    const res = await fetch(url, { cache: 'no-store', headers });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}`, url: url.toString(), status: res.status };
    return { ok: true, data: (await res.json()) as T };
  } catch (e) {
    // 백엔드(또는 스텁)가 안 떠 있으면 여기로 온다. 화면이 이 실패를 숨기지 않게 그대로 올린다.
    return { ok: false, error: e instanceof Error ? e.message : String(e), url: url.toString() };
  }
}

/**
 * 실 API용 토큰 — **홈은 그 사용자의 활동으로 조립되므로 본인 토큰이 있어야 한다.**
 *
 * 서버 컴포넌트가 백엔드를 부르는데 브라우저 세션이 없으므로, 데모 계정으로 한 번 로그인해 토큰을
 * 얻는다(운영이라면 세션·쿠키·서비스 계정에서 온다). 스텁은 인증이 없어 이 경로를 타지 않는다.
 *
 * **실패를 숨기지 않는다**: 토큰을 못 얻으면 그대로 실패로 돌려주고, 화면이 그 사실을 보여준다.
 */
async function demoToken(): Promise<Result<string>> {
  const url = new URL(`${SPRING_API}/api/v1/auth/login`);
  const username = process.env.DEMO_USER ?? '1';
  const password = process.env.DEMO_PASSWORD ?? 'user-local-only';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, error: `로그인 HTTP ${res.status}`, url: url.toString(), status: res.status };
    const token = ((await res.json()) as { token?: string }).token;
    if (!token) return { ok: false, error: '로그인 응답에 토큰이 없다', url: url.toString() };
    return { ok: true, data: token };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), url: url.toString() };
  }
}

async function getStubHomepage(inj: Injection): Promise<Result<Homepage>> {
  const url = new URL(`${await selfOrigin()}${HOMEPAGE_PATH.stub}`);
  if (inj.delay) url.searchParams.set('delay', String(inj.delay));
  if (inj.fail) url.searchParams.set('fail', String(inj.fail));
  return fetchJson<Homepage>(url);
}

/** 상점 카탈로그 — 실재하는 Spring API. */
export const getCategories = () => fetchJson<Category[]>(new URL(`${SPRING_API}/api/v1/categories`));

/**
 * 숏폼 피드(R26) — 로그인 없이 보이는 **실재하는** Spring API라 카탈로그와 같이 스텁을 타지 않는다.
 * 경로가 `/api/*`라 브라우저에서 상대경로로 불러도 `next.config.ts`의 rewrite가 같은 곳으로 보낸다
 * — 그래서 클라이언트 쪽 "더 불러오기"는 이 함수 대신 `fetch('/api/v1/shorts/feed?...')`를 상대경로로
 * 직접 부른다(서버 컴포넌트의 첫 쪽만 이 함수로 SPRING_API를 직접 쓴다). 경로 상수는
 * `lib/shortsFeed.ts`에 있다(클라이언트 컴포넌트가 이 서버 전용 파일을 끌어오지 않게).
 */
export function getShortsFeed(params: { cursor?: number; size?: number } = {}): Promise<Result<ShortsFeedPage>> {
  const url = new URL(`${SPRING_API}${SHORTS_FEED_PATH}`);
  if (params.cursor != null) url.searchParams.set('cursor', String(params.cursor));
  if (params.size != null) url.searchParams.set('size', String(params.size));
  return fetchJson<ShortsFeedPage>(url);
}

/**
 * 개인화 홈 — 실 API는 **인증이 필요하다**. 그래서 스텁과 경로가 다르다(토큰을 얻어 실어 보낸다).
 */
export async function getHomepage(inj: Injection = {}): Promise<Result<Homepage>> {
  // 주입은 stub에서만 의미가 있다. 실 백엔드에는 이런 손잡이가 없다.
  if (API_MODE === 'stub') return getStubHomepage(inj);
  const token = await demoToken();
  if (!token.ok) return token;
  return fetchJson<Homepage>(new URL(`${SPRING_API}${HOMEPAGE_PATH.real}`),
    { Authorization: `Bearer ${token.data}` });
}

/** 저장된 기록을 읽은 결과. `file`은 저장소 기준 상대 경로다(서버의 절대 경로는 화면에 내보내지 않는다). */
export type RecordResult<T> = { ok: true; data: T } | { ok: false; file: string; error: string };

async function readRecord<T>(name: string, isValid: (data: unknown) => boolean): Promise<RecordResult<T>> {
  const file = `fixtures/${name}.json`;
  try {
    const data = await readFixture<unknown>(name);
    if (!isValid(data)) return { ok: false, file, error: '파일 내용의 형식이 다르다' };
    return { ok: true, data: data as T };
  } catch (e) {
    // fs 오류 메시지에는 절대 경로가 들어 있어 그대로 넘기지 않는다.
    console.error(`${file} 읽기 실패`, e);
    const code = (e as NodeJS.ErrnoException).code;
    const error =
      e instanceof SyntaxError ? 'JSON 형식이 깨졌다' : code === 'ENOENT' ? '파일이 없다' : '파일을 읽지 못했다';
    return { ok: false, file, error };
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 실험 목록. backend에 이 API가 없어 모드와 무관하게 저장된 기록을 읽는다(#2). */
export const getExperiments = () =>
  readRecord<ExperimentsFile>('experiments', (d) => isObject(d) && Array.isArray(d.experiments));

/** 실험 상세. id는 URL에서 오므로 정해진 목록에 있는 것만 파일 이름으로 쓴다. */
export async function getExperiment(id: string): Promise<RecordResult<ExperimentRecord>> {
  if (!(EXPERIMENT_IDS as readonly string[]).includes(id)) {
    return { ok: false, file: 'fixtures', error: '없는 실험 id' };
  }
  return readRecord<ExperimentRecord>(`exp-${id}`, isObject);
}

export function experimentPath(id: string) {
  return `/personalization/experiments/${id}`;
}

export type { ExperimentSummary };

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const FIXTURES = path.join(__dirname, '..', 'fixtures');

/** API_MODE 와 FIXTURES_DIR 은 모듈을 읽을 때 정해지므로 매번 새로 읽는다. */
async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return import('./api');
}

function spyFetch() {
  const spy = vi.fn(async (_input: URL | string) => new Response(JSON.stringify({ token: 't' })));
  vi.stubGlobal('fetch', spy);
  return spy;
}

async function list() {
  return JSON.parse(await readFile(path.join(FIXTURES, 'experiments.json'), 'utf8')) as {
    experiments: { id: string; status: string }[];
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.each(['real', 'stub'])('실험 기록 읽기 (API_MODE=%s)', (mode) => {
  it('목록과 상세를 읽을 때 fetch 를 부르지 않는다', async () => {
    const fetchSpy = spyFetch();
    const api = await load({ API_MODE: mode, SELF_ORIGIN: 'http://self.invalid' });

    const res = await api.getExperiments();
    expect(res.ok).toBe(true);
    for (const e of (await list()).experiments) {
      expect((await api.getExperiment(e.id)).ok).toBe(true);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('개인화 홈', () => {
  it('실 모드는 Spring 경로를 쓴다', async () => {
    const fetchSpy = spyFetch();
    const api = await load({ API_MODE: 'real', SPRING_API: 'http://spring.invalid' });

    await api.getHomepage();
    expect(fetchSpy.mock.calls.map((c) => String(c[0]))).toEqual([
      'http://spring.invalid/api/v1/auth/login',
      'http://spring.invalid/api/v1/personalization/homepage',
    ]);
  });
});

describe('저장된 기록', () => {
  it('측정 완료 항목마다 상세 자료 파일이 있다', async () => {
    const done = (await list()).experiments.filter((e) => e.status === 'done');
    expect(done.length).toBeGreaterThan(0);
    for (const e of done) {
      const raw = await readFile(path.join(FIXTURES, `exp-${e.id}.json`), 'utf8');
      expect(() => JSON.parse(raw)).not.toThrow();
    }
  });

  it('파일이 없거나 깨지면 실패를 돌려주고 절대 경로를 담지 않는다', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'fixtures-'));
    try {
      await writeFile(path.join(dir, 'exp-cache.json'), '{ 깨진');
      await writeFile(path.join(dir, 'exp-budget.json'), 'null');
      await writeFile(path.join(dir, 'experiments.json'), '{}');
      const api = await load({ FIXTURES_DIR: dir });

      const results = [
        await api.getExperiments(),
        await api.getExperiment('cache'),
        await api.getExperiment('budget'),
        await api.getExperiment('freshness'),
      ];
      for (const r of results) {
        expect(r.ok).toBe(false);
        expect(JSON.stringify(r)).not.toContain(dir);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('목록에 없는 id 는 파일 이름으로 쓰지 않는다', async () => {
    const api = await load({});
    for (const id of ['../package', '..%2Fpackage', 'cache/../experiments', 'constructor', '__proto__', '']) {
      const res = await api.getExperiment(id);
      expect(res).toEqual({ ok: false, file: 'fixtures', error: '없는 실험 id' });
    }
  });
});

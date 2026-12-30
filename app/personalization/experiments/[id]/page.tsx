import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { EXPERIMENT_SCREENS } from '@/components/experiments';
import { Badge } from '@/components/ui';
import { getExperiment } from '@/lib/api';
import type { ExperimentId } from '@/lib/contracts';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ExperimentPage({ params }: Props) {
  const { id } = await params;
  // `constructor` 같은 객체 기본 속성 이름이 화면으로 잡히지 않게 자기 키만 본다.
  if (!Object.hasOwn(EXPERIMENT_SCREENS, id)) notFound();
  const screen = EXPERIMENT_SCREENS[id as ExperimentId];

  const res = await getExperiment(id);
  const origin = res.ok ? (res.data._mock ? 'example' : 'record') : undefined;

  return (
    <>
      <SiteHeader active="console" mock={origin} />

      <div className="head">
        <p style={{ marginBottom: 6, fontSize: 12.5 }}>
          <a href="/personalization/console" style={{ color: 'var(--accent-ink)' }}>
            ← 실험 콘솔
          </a>
        </p>
        <h1>{screen.title}</h1>
        <p>{screen.question}</p>
        {origin === 'record' ? <p>저장해 둔 측정 기록이다. 실시간 값은 아니다.</p> : null}
        {origin === 'example' ? (
          <p>
            <Badge kind="warn">예시 값</Badge> 이 화면의 숫자와 결론은 측정 기록이 아니다. 화면을 만들며 넣은 값이다.
          </p>
        ) : null}
        {res.ok && origin === 'record' && res.data._source ? (
          <p className="muted" style={{ fontSize: 12.5 }}>
            기록 출처: {res.data._source}
          </p>
        ) : null}
      </div>

      {!res.ok ? (
        <section className="fail">
          <h2 style={{ fontSize: 16 }}>실험 데이터를 읽지 못했습니다</h2>
          <p className="mono" style={{ fontSize: 12.5, margin: '10px 0 0' }}>파일 {res.file}</p>
          <p style={{ margin: '6px 0 0' }}>
            <code>{res.error}</code>
          </p>
        </section>
      ) : (
        screen.render(res.data as never)
      )}
    </>
  );
}

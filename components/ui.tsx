export type BadgeKind = 'ok' | 'warn' | 'bad' | 'info' | '';

export function Badge({ kind = '', children }: { kind?: BadgeKind; children: React.ReactNode }) {
  return <span className={`badge ${kind ? `b-${kind}` : ''}`}>{children}</span>;
}

/** `true`는 스텁, `false`는 실 API, `record`는 저장된 측정 기록, `example`은 측정하지 않은 예시 값. */
export type DataOrigin = boolean | 'record' | 'example';

/** 값의 출처를 화면이 스스로 밝힌다 — 목이면 목이라고. */
export function MockBadge({ mock }: { mock: DataOrigin }) {
  const warn = mock === true || mock === 'example';
  const label =
    mock === 'record' ? '저장된 측정 기록' : mock === 'example' ? '예시 값' : mock ? 'MOCK 데이터' : '실데이터';
  return <span className={`mock${warn ? '' : ' off'}`}>{label}</span>;
}

export function Kpi({
  label,
  value,
  desc,
  kind = '',
}: {
  label: string;
  value: React.ReactNode;
  desc?: React.ReactNode;
  kind?: 'good' | 'warn' | 'bad' | '';
}) {
  return (
    <div className={`kpi ${kind}`}>
      <div className="k">{label}</div>
      <div className="v">{value}</div>
      {desc ? <div className="d">{desc}</div> : null}
    </div>
  );
}

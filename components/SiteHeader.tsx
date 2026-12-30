import { MockBadge, type DataOrigin } from './ui';

export type NavKey = 'home' | 'personalization' | 'console' | 'shorts';

const ITEMS: { key: NavKey; href: string; label: string }[] = [
  { key: 'home', href: '/', label: '개요' },
  { key: 'personalization', href: '/personalization', label: '개인화 홈' },
  { key: 'console', href: '/personalization/console', label: '실험 콘솔' },
  { key: 'shorts', href: '/shorts', label: '숏폼' },
];

/** `mock`을 주지 않으면 배지를 달지 않는다(자료를 읽지 못한 화면). */
export function SiteHeader({ active, mock }: { active: NavKey; mock?: DataOrigin }) {
  return (
    <header className="topbar">
      <div className="container topbar-in">
        <a className="brand" href="/">
          BE<b>-commerce</b>
        </a>
        <span className="tag">WEB</span>
        <nav className="nav">
          {ITEMS.map((it) => (
            <a key={it.key} href={it.href} className={it.key === active ? 'on' : undefined}>
              {it.label}
            </a>
          ))}
        </nav>
        <div className="spacer" />
        {mock === undefined ? null : <MockBadge mock={mock} />}
      </div>
    </header>
  );
}

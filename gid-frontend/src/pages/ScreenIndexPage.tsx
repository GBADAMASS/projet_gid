import { Link } from 'react-router-dom';
import { Logo } from '@/components/layout/Logo';
import { SCREENS, type Profile } from '@/screens';

/** Index de revue : tous les écrans, regroupés par profil. */
export default function ScreenIndexPage() {
  const groups = SCREENS.reduce<Record<string, typeof SCREENS>>((acc, s) => ((acc[s.profile] ??= []).push(s), acc), {});
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line bg-white px-6 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><Logo subtitle="Index des écrans" /><span className="text-sm text-ink-muted">{SCREENS.length} écrans</span></div></header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(groups) as Profile[]).map((p) => (
            <section key={p} className="rounded-card border border-line bg-white">
              <h2 className="border-b border-line px-5 py-3 text-sm font-semibold">{p} <span className="text-ink-subtle">· {groups[p].length}</span></h2>
              <ul className="divide-y divide-line">
                {groups[p].map((s) => (
                  <li key={s.n}><Link to={s.path} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-surface">
                    <span className="w-6 text-xs text-ink-subtle num">{String(s.n).padStart(2, '0')}</span><span className="flex-1">{s.title}</span><span className="text-xs text-ink-subtle">§ {s.section}</span>
                  </Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

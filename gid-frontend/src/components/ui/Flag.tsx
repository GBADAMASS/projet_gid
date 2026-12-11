import type { CountryCode } from '@/types/domain';

/** Drapeaux en SVG (les emojis drapeaux ne s'affichent pas sous Windows). */
export function Flag({ code, className = 'h-4 w-6' }: { code: CountryCode; className?: string }) {
  if (code === 'TG') return (
    <svg viewBox="0 0 30 18" className={`${className} rounded-[2px] ring-1 ring-black/10`} aria-label="Togo">
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} y={i * 3.6} width="30" height="3.6" fill={i % 2 ? '#FFCE00' : '#006A4E'} />)}
      <rect width="10.8" height="10.8" fill="#D21034" />
      <polygon points="5.4,2.2 6.2,4.6 8.7,4.6 6.7,6.1 7.4,8.5 5.4,7 3.4,8.5 4.1,6.1 2.1,4.6 4.6,4.6" fill="#fff" />
    </svg>
  );
  if (code === 'NE') return (
    <svg viewBox="0 0 30 18" className={`${className} rounded-[2px] ring-1 ring-black/10`} aria-label="Niger">
      <rect width="30" height="6" fill="#E05206" /><rect y="6" width="30" height="6" fill="#fff" /><rect y="12" width="30" height="6" fill="#0DB02B" />
      <circle cx="15" cy="9" r="2.2" fill="#E05206" />
    </svg>
  );
  return (
    <svg viewBox="0 0 30 18" className={`${className} rounded-[2px] ring-1 ring-black/10`} aria-label="Mali">
      <rect width="10" height="18" fill="#14B53A" /><rect x="10" width="10" height="18" fill="#FCD116" /><rect x="20" width="10" height="18" fill="#CE1126" />
    </svg>
  );
}

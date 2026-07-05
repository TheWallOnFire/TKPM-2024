import { useMemo, useState } from 'react';
import { Music, Sparkles } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const palettes = [
  ['#9d00ff', '#ff30d4', '#00dbe9'],
  ['#7d4eaf', '#ffade1', '#00767e'],
  ['#cba6ff', '#805158', '#00dbe9'],
  ['#ff30d4', '#93000a', '#dfb7ff'],
];

function hashText(text = '') {
  return [...text].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
}

export default function ConcertVisual({ src, title, className = '', overlay = true }) {
  const [failed, setFailed] = useState(false);
  const { t } = useLanguage();
  const palette = useMemo(() => palettes[hashText(title) % palettes.length], [title]);
  const shouldRenderImage = src && !failed;

  if (shouldRenderImage) {
    return (
      <img
        src={src}
        alt={title}
        className={className}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      role="img"
      aria-label={title}
      style={{
        background: `
          radial-gradient(circle at 22% 18%, ${palette[2]}44, transparent 26%),
          radial-gradient(circle at 78% 12%, ${palette[1]}55, transparent 28%),
          linear-gradient(145deg, ${palette[0]} 0%, #17171b 48%, #08080a 100%)
        `,
      }}
    >
      <div className="absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(120deg,rgba(255,255,255,0.16),transparent_55%)]" />
      <div className="absolute left-6 top-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-black/20 text-white shadow-lg backdrop-blur-md">
        <Music size={28} />
      </div>
      <div className="absolute bottom-5 left-5 right-5">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white/80 backdrop-blur-md">
          <Sparkles size={12} />
          {t('concert.liveEvent') || 'Live Event'}
        </div>
        <div className="line-clamp-2 font-sora text-xl font-extrabold leading-tight text-white drop-shadow-lg">
          {title}
        </div>
      </div>
      {overlay && <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />}
    </div>
  );
}

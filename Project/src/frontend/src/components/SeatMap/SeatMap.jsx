import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

const ZONES = [
  { id: 'SVIP', label: 'SVIP', d: 'M 280 140 L 320 120 L 480 120 L 520 140 L 500 180 L 300 180 Z', color: '#ec4899' },
  { id: 'VIP', label: 'VIP', d: 'M 260 185 L 300 185 L 500 185 L 540 185 L 560 240 L 240 240 Z', color: '#f59e0b' },
  { id: 'CAT1', label: 'CAT 1', d: 'M 220 245 L 580 245 L 620 320 L 180 320 Z', color: '#06b6d4' },
  { id: 'CAT2', label: 'CAT 2', d: 'M 160 325 L 640 325 L 680 400 L 120 400 Z', color: '#10b981' },
  { id: 'GA', label: 'GA', d: 'M 100 405 L 700 405 L 720 470 L 80 470 Z', color: '#8b5cf6' },
];

const STAGE_PATH = 'M 300 60 Q 400 30 500 60 L 520 100 Q 400 80 280 100 Z';

function normalizeZone(value = '') {
  const upper = String(value).toUpperCase();
  if (upper.includes('SVIP') || upper.includes('VVIP')) return 'SVIP';
  if (upper.includes('VIP')) return 'VIP';
  if (upper.includes('CAT1') || upper.includes('CAT 1')) return 'CAT1';
  if (upper.includes('CAT2') || upper.includes('CAT 2')) return 'CAT2';
  if (upper.includes('GA')) return 'GA';
  return upper.replace(/^ZONE_/, '').replace(/[^A-Z0-9]/g, '');
}

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function buildConfiguredZones(config) {
  const zones = Array.isArray(config?.zones) && config.zones.length ? config.zones : ZONES;
  return zones.map((zone, index) => {
    const fallback = ZONES[index] || ZONES[ZONES.length - 1];
    const width = Math.max(180, 520 - index * 70);
    const y = 140 + index * 62;
    const left = 400 - width / 2;
    const right = 400 + width / 2;
    const inset = zone.side === 'left-right' ? 32 : 18;
    return {
      ...fallback,
      ...zone,
      id: normalizeZone(zone.id || zone.label || fallback.id),
      label: zone.label || zone.id || fallback.label,
      color: zone.color || fallback.color,
      d: zone.d || `M ${left + inset} ${y} L ${right - inset} ${y} L ${right} ${y + 52} L ${left} ${y + 52} Z`,
      textY: zone.textY || y + 32
    };
  });
}

export default function SeatMap({ ticketTypes = [], selectedType, onSelectZone, seatMapConfig = null }) {
  const { t } = useLanguage();
  const [hoveredZone, setHoveredZone] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const zones = buildConfiguredZones(seatMapConfig);

  const getZoneInfo = (zoneId) => {
    const matching = ticketTypes.filter(tt => normalizeZone(tt.name || tt.type || tt.zoneId) === zoneId);
    console.log('getZoneInfo for', zoneId, 'found:', matching, 'from ticketTypes:', ticketTypes);
    if (!matching.length) return undefined;
    return {
      ...matching[0],
      matchingIds: matching.map(tt => tt.id),
      remainingQuantity: matching.reduce((sum, tt) => sum + Number(tt.remainingQuantity || 0), 0),
      totalQuantity: matching.reduce((sum, tt) => sum + Number(tt.totalQuantity || 0), 0)
    };
  };

  const handleMouseMove = (e, zoneId) => {
    const rect = e.currentTarget.closest('svg').getBoundingClientRect();
    setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top - 10 });
    setHoveredZone(zoneId);
  };

  const selectZone = (zoneId) => {
    const info = getZoneInfo(zoneId);
    if (!info || Number(info.remainingQuantity || 0) === 0) return;
    onSelectZone?.(info.id);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="relative w-full overflow-hidden rounded-2xl bg-surface-container-lowest border border-outline-variant">
        <svg viewBox="0 0 800 520" className="w-full h-auto block select-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="bgGrad" cx="50%" cy="50%">
              <stop offset="0%" stopColor="#1a1a1e" />
              <stop offset="100%" stopColor="#0a0a0f" />
            </radialGradient>
            {zones.map(z => (
              <linearGradient key={`grad-${z.id}`} id={`grad-${z.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={z.color} stopOpacity="0.6" />
                <stop offset="100%" stopColor={z.color} stopOpacity="0.3" />
              </linearGradient>
            ))}
            <filter id="glow">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          <rect width="800" height="520" fill="url(#bgGrad)" rx="16" />

          <path d={STAGE_PATH} fill="url(#grad-SVIP)" stroke="#ec4899" strokeWidth="2" filter="url(#glow)" />
          <text x="400" y="78" textAnchor="middle" fill="white" fontSize="14" fontWeight="800" fontFamily="Inter, sans-serif" letterSpacing="3">{t('seatmap.stage') || 'SAN KHAU'}</text>

          {zones.map(zone => {
            const info = getZoneInfo(zone.id);
            const isUnavailable = !info || Number(info.remainingQuantity || 0) === 0;
            const isSelected = info?.matchingIds?.includes(selectedType);
            const isHovered = hoveredZone === zone.id;
            const y = zone.textY || (zone.id === 'SVIP' ? 160 : zone.id === 'VIP' ? 218 : zone.id === 'CAT1' ? 288 : zone.id === 'CAT2' ? 368 : 443);

            return (
              <g
                key={zone.id}
                className="transition-all duration-300 outline-none"
                onClick={() => selectZone(zone.id)}
                onMouseMove={(e) => handleMouseMove(e, zone.id)}
                onMouseLeave={() => setHoveredZone(null)}
                style={{ cursor: isUnavailable ? 'not-allowed' : 'pointer' }}
              >
                <path
                  d={zone.d}
                  fill={isUnavailable ? '#2a2a3a' : `url(#grad-${zone.id})`}
                  stroke={isSelected ? 'white' : zone.color}
                  strokeWidth={isSelected ? 3 : isHovered ? 2 : 1}
                  opacity={isUnavailable ? 0.4 : isHovered ? 1 : 0.8}
                  className="transition-all duration-300"
                />
                <text
                  x="400"
                  y={y}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="700"
                  fontFamily="Inter, sans-serif"
                  fill={isUnavailable ? '#555' : 'white'}
                  pointerEvents="none"
                >
                  {zone.label}
                </text>
                {isUnavailable && (
                  <text x="400" y={y + 18} textAnchor="middle" fontSize="11" fill="#666" fontFamily="Inter, sans-serif" pointerEvents="none">
                    {t('concert.detail.soldOut') || 'HET VE'}
                  </text>
                )}
              </g>
            );
          })}

          <text x="400" y="505" textAnchor="middle" fill="#4a4a6a" fontSize="12" fontFamily="Inter, sans-serif" fontWeight="600">{t('seatmap.grandstand') || 'KHAN DAI'}</text>
        </svg>

        {hoveredZone && (
          <div
            className="absolute pointer-events-none bg-surface-container/95 backdrop-blur-md text-on-surface p-3 rounded-xl border border-outline-variant shadow-xl z-10 w-52 transition-all"
            style={{ left: tooltipPos.x, top: tooltipPos.y, transform: 'translate(-50%, -100%)' }}
          >
            {(() => {
              const info = getZoneInfo(hoveredZone);
              const zone = zones.find(z => z.id === hoveredZone);
              return (
                <>
                  <div className="font-sora font-bold text-sm mb-2 pb-2 border-b border-outline-variant pl-2 border-l-4" style={{ borderLeftColor: zone.color }}>
                    {zone.label}
                  </div>
                  {info ? (
                    <div className="flex flex-col gap-1 text-xs text-on-surface-variant font-medium">
                      <div className="flex justify-between gap-3">
                        <span>{t('seatmap.price') || 'Gia:'}</span>
                        <strong className="text-on-surface">{formatCurrency(info.price)}</strong>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>{t('seatmap.remaining') || 'Con lai:'}</span>
                        <strong className="text-on-surface">{Number(info.remainingQuantity || 0).toLocaleString()}/{Number(info.totalQuantity || 0).toLocaleString()}</strong>
                      </div>
                      {info.benefits && (
                        <div className="pt-1 text-on-surface">
                          {info.benefits}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-on-surface-variant">{t('seatmap.noTicketZone') || 'Khong co hang ve cho khu vuc nay.'}</div>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        {zones.map(zone => {
          const info = getZoneInfo(zone.id);
          const isUnavailable = !info || Number(info.remainingQuantity || 0) === 0;
          const isSelected = info?.matchingIds?.includes(selectedType);
          return (
            <button
              key={zone.id}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 text-sm font-semibold
                ${isSelected
                  ? 'bg-surface-container-highest border-primary text-on-surface shadow-[0_0_10px_rgba(157,0,255,0.2)]'
                  : 'bg-surface border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface'}
                ${isUnavailable ? 'opacity-50 cursor-not-allowed grayscale' : 'cursor-pointer'}
              `}
              onClick={() => selectZone(zone.id)}
              disabled={isUnavailable}
            >
              <span className="w-3 h-3 rounded-full shadow-sm" style={{ background: isUnavailable ? '#555' : zone.color }} />
              <span>{zone.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

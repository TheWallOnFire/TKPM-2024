import { useState } from 'react';

const ZONES = [
  { id: 'SVIP', label: 'SVIP', d: 'M 280 140 L 320 120 L 480 120 L 520 140 L 500 180 L 300 180 Z', color: '#ec4899' },
  { id: 'VIP',  label: 'VIP',  d: 'M 260 185 L 300 185 L 500 185 L 540 185 L 560 240 L 240 240 Z', color: '#f59e0b' },
  { id: 'CAT1', label: 'CAT 1', d: 'M 220 245 L 580 245 L 620 320 L 180 320 Z', color: '#06b6d4' },
  { id: 'CAT2', label: 'CAT 2', d: 'M 160 325 L 640 325 L 680 400 L 120 400 Z', color: '#10b981' },
  { id: 'GA',   label: 'GA',   d: 'M 100 405 L 700 405 L 720 470 L 80 470 Z', color: '#8b5cf6' },
];

const STAGE_PATH = 'M 300 60 Q 400 30 500 60 L 520 100 Q 400 80 280 100 Z';

export default function SeatMap({ ticketTypes = [], selectedType, onSelectZone }) {
  const [hoveredZone, setHoveredZone] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const getZoneInfo = (zoneId) => {
    return ticketTypes.find(tt => tt.type === zoneId);
  };

  const handleMouseMove = (e, zoneId) => {
    const rect = e.currentTarget.closest('svg').getBoundingClientRect();
    setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top - 10 });
    setHoveredZone(zoneId);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="relative w-full overflow-hidden rounded-2xl bg-surface-container-lowest border border-outline-variant">
        <svg viewBox="0 0 800 520" className="w-full h-auto block select-none" xmlns="http://www.w3.org/2000/svg">
          {/* Background */}
          <defs>
            <radialGradient id="bgGrad" cx="50%" cy="50%">
              <stop offset="0%" stopColor="#1a1a1e" />
              <stop offset="100%" stopColor="#0a0a0f" />
            </radialGradient>
            {ZONES.map(z => (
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

          {/* Stage */}
          <path d={STAGE_PATH} fill="url(#grad-SVIP)" stroke="#ec4899" strokeWidth="2" filter="url(#glow)" />
          <text x="400" y="78" textAnchor="middle" fill="white" fontSize="14" fontWeight="800"
            fontFamily="Inter, sans-serif" letterSpacing="3">SÂN KHẤU</text>

          {/* Zones */}
          {ZONES.map(zone => {
            const info = getZoneInfo(zone.id);
            const isSoldOut = info && info.remainingQuantity === 0;
            const isSelected = selectedType === zone.id;
            const isHovered = hoveredZone === zone.id;

            return (
              <g key={zone.id}
                className="transition-all duration-300 outline-none"
                onClick={() => !isSoldOut && onSelectZone?.(zone.id)}
                onMouseMove={(e) => handleMouseMove(e, zone.id)}
                onMouseLeave={() => setHoveredZone(null)}
                style={{ cursor: isSoldOut ? 'not-allowed' : 'pointer' }}
              >
                <path
                  d={zone.d}
                  fill={isSoldOut ? '#2a2a3a' : `url(#grad-${zone.id})`}
                  stroke={isSelected ? 'white' : zone.color}
                  strokeWidth={isSelected ? 3 : isHovered ? 2 : 1}
                  opacity={isSoldOut ? 0.4 : isHovered ? 1 : 0.8}
                  className="transition-all duration-300"
                />
                <text
                  x="400"
                  y={zone.id === 'SVIP' ? 160 : zone.id === 'VIP' ? 218 : zone.id === 'CAT1' ? 288 : zone.id === 'CAT2' ? 368 : 443}
                  textAnchor="middle" fontSize="16" fontWeight="700"
                  fontFamily="Inter, sans-serif" fill={isSoldOut ? '#555' : 'white'}
                  pointerEvents="none"
                >
                  {zone.label}
                </text>
                {isSoldOut && (
                  <text
                    x="400"
                    y={(zone.id === 'SVIP' ? 160 : zone.id === 'VIP' ? 218 : zone.id === 'CAT1' ? 288 : zone.id === 'CAT2' ? 368 : 443) + 18}
                    textAnchor="middle" fontSize="11" fill="#666"
                    fontFamily="Inter, sans-serif" pointerEvents="none"
                  >HẾT VÉ</text>
                )}
              </g>
            );
          })}

          <text x="400" y="505" textAnchor="middle" fill="#4a4a6a" fontSize="12"
            fontFamily="Inter, sans-serif" fontWeight="600">KHÁN ĐÀI</text>
        </svg>

        {/* Tooltip */}
        {hoveredZone && (
          <div className="absolute pointer-events-none bg-surface-container/95 backdrop-blur-md text-on-surface p-3 rounded-xl border border-outline-variant shadow-xl z-10 w-48 transition-all"
            style={{ left: tooltipPos.x, top: tooltipPos.y, transform: 'translate(-50%, -100%)' }}>
            {(() => {
              const info = getZoneInfo(hoveredZone);
              const zone = ZONES.find(z => z.id === hoveredZone);
              return (
                <>
                  <div className="font-sora font-bold text-sm mb-2 pb-2 border-b border-outline-variant pl-2 border-l-4" style={{ borderLeftColor: zone.color }}>
                    {zone.label}
                  </div>
                  {info && (
                    <div className="flex flex-col gap-1 text-xs text-on-surface-variant font-medium">
                      <div className="flex justify-between">
                        <span>Giá:</span>
                        <strong className="text-on-surface">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(info.price)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Còn lại:</span>
                        <strong className="text-on-surface">{info.remainingQuantity}/{info.totalQuantity}</strong>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap justify-center gap-3">
        {ZONES.map(z => {
          const info = getZoneInfo(z.id);
          const isSoldOut = info && info.remainingQuantity === 0;
          return (
            <button key={z.id}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 text-sm font-semibold
                ${selectedType === z.id 
                  ? 'bg-surface-container-highest border-primary text-on-surface shadow-[0_0_10px_rgba(157,0,255,0.2)]' 
                  : 'bg-surface border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface'} 
                ${isSoldOut ? 'opacity-50 cursor-not-allowed grayscale' : 'cursor-pointer'}
              `}
              onClick={() => !isSoldOut && onSelectZone?.(z.id)}
              disabled={isSoldOut}
            >
              <span className="w-3 h-3 rounded-full shadow-sm" style={{ background: isSoldOut ? '#555' : z.color }} />
              <span>{z.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

import React, { useId } from 'react';
import { getMoonIllumination } from 'suncalc';

const MOON_PHASES_AR = [
    'المحاق',
    'هلال متزايد',
    'التربيع الأول',
    'أحدب متزايد',
    'البدر',
    'أحدب متناقص',
    'التربيع الأخير',
    'هلال متناقص',
];

const MoonGlyph = ({ phase, waxing }) => {
    const clipId = `moon-disc-${useId().replaceAll(':', '')}`;
    const terminator = Math.cos(phase * Math.PI * 2);
    const curveX = 20 + 18 * terminator;
    const path = `M 20 2 A 18 18 0 0 1 20 38 C ${curveX} 38 ${curveX} 2 20 2 Z`;

    return (
        <svg viewBox="0 0 40 40" className="relative z-10 h-16 w-16 sm:h-[72px] sm:w-[72px]" aria-hidden="true">
            <defs>
                <clipPath id={clipId}>
                    <circle cx="20" cy="20" r="18" />
                </clipPath>
            </defs>
            <circle cx="20" cy="20" r="18" fill="rgba(255,255,255,0.14)" />
            <g clipPath={`url(#${clipId})`} transform={waxing ? undefined : 'translate(40 0) scale(-1 1)'}>
                <path d={path} fill="#f3dfad" />
            </g>
            <circle cx="20" cy="20" r="18" fill="none" stroke="rgba(255,255,255,0.38)" strokeWidth="0.8" />
        </svg>
    );
};

export const MoonPhaseCard = ({ date, hijriDate }) => {
    const { phase, fraction, waxing } = getMoonIllumination(date);
    const phaseName = MOON_PHASES_AR[Math.round(phase * 8) % 8];
    const illumination = new Intl.NumberFormat('ar', { maximumFractionDigits: 0 }).format(fraction * 100);

    return (
        <section
            className="relative isolate overflow-hidden rounded-[28px] px-5 py-4 sm:px-6 sm:py-5 text-right shadow-sm"
            style={{ background: 'linear-gradient(128deg, #111a2b 0%, #192840 58%, #263b55 100%)' }}
            aria-label={`القمر اليوم: ${phaseName}`}
            dir="rtl"
        >
            <div className="pointer-events-none absolute -left-8 -top-16 h-40 w-40 rounded-full border border-white/[0.07]" />
            <div className="pointer-events-none absolute -left-1 top-4 h-1 w-1 rounded-full bg-white/70" />
            <div className="pointer-events-none absolute left-20 top-7 h-1.5 w-1.5 rounded-full bg-[#f3dfad]/80" />
            <div className="pointer-events-none absolute left-28 bottom-5 h-1 w-1 rounded-full bg-white/50" />

            <div className="relative flex items-center justify-between gap-4">
                <div className="min-w-0">
                    <span className="font-arabic text-[11px] font-bold tracking-wide text-[#f3dfad]/80">
                        سَماءُ اليوم
                    </span>
                    <h2 className="mt-1 font-arabic text-lg font-black leading-tight text-white sm:text-xl">
                        القمر اليوم
                    </h2>
                    <p className="mt-1 font-arabic text-xs text-white/65">
                        {hijriDate.day} {hijriDate.month} {hijriDate.year} هـ
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 font-arabic text-xs font-bold text-[#f3dfad]">
                            {phaseName}
                        </span>
                        <span className="font-arabic text-[11px] text-white/60">
                            إضاءة {illumination}٪
                        </span>
                    </div>
                </div>

                <div className="relative grid h-24 w-24 shrink-0 place-items-center sm:h-28 sm:w-28" aria-hidden="true">
                    <div className="absolute inset-1 rounded-full border border-white/[0.09]" />
                    <div className="absolute inset-3 rounded-full border border-white/[0.06]" />
                    <div className="absolute h-20 w-20 rounded-full bg-[#f3dfad]/10 blur-xl sm:h-24 sm:w-24" />
                    <MoonGlyph phase={phase} waxing={waxing} />
                </div>
            </div>
        </section>
    );
};

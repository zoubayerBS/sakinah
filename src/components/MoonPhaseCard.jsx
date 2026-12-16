import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft } from 'lucide-react';
import { getMoonIllumination } from 'suncalc';
import moonColorUrl from '@toppk/lalune/assets/moon-color-2k.jpg?url';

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

export const getMoonPhaseInfo = (date = new Date()) => {
    const { phase, fraction, waxing } = getMoonIllumination(date);
    const phaseName = MOON_PHASES_AR[Math.round(phase * 8) % 8];
    const illumination = new Intl.NumberFormat('ar', { maximumFractionDigits: 0 }).format(fraction * 100);
    return { phase, fraction, waxing, phaseName, illumination };
};

const MoonGlyph = ({ phase, waxing }) => {
    const instanceId = useId().replaceAll(':', '');
    const diskClipId = `moon-disc-${instanceId}`;
    const lightClipId = `moon-light-${instanceId}`;
    const surfaceGradientId = `moon-surface-${instanceId}`;
    const terminatorGradientId = `moon-terminator-${instanceId}`;
    const nightGradientId = `moon-night-${instanceId}`;
    const terminator = Math.cos(phase * Math.PI * 2);
    const curveX = 20 + (waxing ? 1 : -1) * 18 * terminator;
    const path = `M 20 2 A 18 18 0 0 ${waxing ? 1 : 0} 20 38 C ${curveX} 38 ${curveX} 2 20 2 Z`;
    const craters = [
        [15, 14, 2.1],
        [26, 12, 2.5],
        [31, 20, 1.7],
        [23, 26, 2.2],
        [14, 29, 1.4],
    ];

    return (
        <svg
            viewBox="0 0 40 40"
            className="relative z-10 h-20 w-20 sm:h-24 sm:w-24"
            style={{ filter: 'drop-shadow(0 5px 6px rgba(0,0,0,0.38))' }}
            aria-hidden="true"
        >
            <defs>
                <clipPath id={diskClipId}>
                    <circle cx="20" cy="20" r="18" />
                </clipPath>
                <clipPath id={lightClipId}>
                    <path d={path} />
                </clipPath>
                <radialGradient id={surfaceGradientId} cx={waxing ? '70%' : '30%'} cy="25%" r="78%">
                    <stop offset="0%" stopColor="#fffefa" />
                    <stop offset="38%" stopColor="#deded8" />
                    <stop offset="72%" stopColor="#a2a5aa" />
                    <stop offset="100%" stopColor="#545b66" />
                </radialGradient>
                <linearGradient id={terminatorGradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
                    <stop offset="50%" stopColor="#f7f6f0" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="#454c57" stopOpacity="0.58" />
                </linearGradient>
                <radialGradient id={nightGradientId} cx={waxing ? '38%' : '62%'} cy="38%" r="72%">
                    <stop offset="0%" stopColor="#4c5665" />
                    <stop offset="68%" stopColor="#252d39" />
                    <stop offset="100%" stopColor="#111722" />
                </radialGradient>
            </defs>
            <circle cx="20" cy="20" r="18" fill={`url(#${nightGradientId})`} />
            <g clipPath={`url(#${diskClipId})`}>
                <path d={path} fill={`url(#${surfaceGradientId})`} />
                <g clipPath={`url(#${lightClipId})`} opacity="0.76">
                    {craters.map(([baseX, y, radius], index) => {
                        const x = waxing ? baseX : 40 - baseX;
                        return (
                            <g key={index}>
                                <circle cx={x} cy={y} r={radius} fill="#414852" fillOpacity="0.25" />
                                <ellipse
                                    cx={x - (waxing ? 0.45 : -0.45)}
                                    cy={y - 0.55}
                                    rx={radius * 0.72}
                                    ry={radius * 0.48}
                                    fill="none"
                                    stroke="#ffffff"
                                    strokeOpacity="0.42"
                                    strokeWidth="0.45"
                                />
                            </g>
                        );
                    })}
                </g>
                <path d={path} fill="none" stroke={`url(#${terminatorGradientId})`} strokeWidth="0.8" />
            </g>
            <circle cx="20" cy="20" r="18" fill="none" stroke="rgba(255,255,255,0.56)" strokeWidth="0.55" />
        </svg>
    );
};

export const MoonVisual = ({ date, observer, phase, waxing, sizeClass = 'h-28 w-28 sm:h-32 sm:w-32' }) => {
    const containerRef = useRef(null);
    const moonRef = useRef(null);
    const dateRef = useRef(date);
    const [isReady, setIsReady] = useState(false);
    const latitude = observer?.latitude;
    const longitude = observer?.longitude;

    useEffect(() => {
        dateRef.current = date;
        try {
            moonRef.current?.update({ date });
        } catch (error) {
            console.warn('The 3D moon could not be updated.', error);
        }
    }, [date]);

    useEffect(() => {
        let cancelled = false;
        let moon = null;

        setIsReady(false);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !containerRef.current) {
            return () => {};
        }

        const mountMoon = async () => {
            try {
                const { MoonView } = await import('@toppk/lalune');
                if (cancelled || !containerRef.current) return;

                moon = new MoonView(containerRef.current, {
                    observer: { latitude, longitude, elevation: 0 },
                    date: dateRef.current,
                    textureUrl: moonColorUrl,
                    orientation: 'horizon',
                    sky: false,
                    // Keep soft artificial earthshine so the globe remains visible at new moon.
                    darkSide: 0.16,
                    tint: '#F5F0E5',
                    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
                });
                moonRef.current = moon;
                await moon.ready;
                if (cancelled) {
                    moon.dispose();
                    return;
                }
                moon.update({ date: dateRef.current });
                setIsReady(true);
            } catch (error) {
                moon?.dispose();
                if (moonRef.current === moon) moonRef.current = null;
                if (!cancelled) {
                    console.warn('The 3D moon could not be loaded; using the lightweight moon icon.', error);
                    setIsReady(false);
                }
            }
        };

        void mountMoon();

        return () => {
            cancelled = true;
            moon?.dispose();
            if (moonRef.current === moon) moonRef.current = null;
        };
    }, [latitude, longitude]);

    return (
        <div className={`relative grid shrink-0 place-items-center ${sizeClass}`} aria-hidden="true">
            <div className="absolute inset-1 rounded-full border border-white/[0.09]" />
            <div className="absolute inset-3 rounded-full border border-white/[0.06]" />
            <div className="absolute inset-2 rounded-full bg-white/10 blur-xl" />
            <div
                ref={containerRef}
                className={`absolute inset-0 z-10 transition-opacity duration-700 ${isReady ? 'opacity-100' : 'opacity-0'}`}
            />
            {!isReady && <MoonGlyph phase={phase} waxing={waxing} />}
        </div>
    );
};

export const MoonPhaseCard = ({ date, hijriDate, observer, onOpenCalendar }) => {
    const { phase, waxing, phaseName, illumination } = getMoonPhaseInfo(date);

    return (
        <section
            className="sakina-home__moon-card relative isolate overflow-hidden rounded-3xl px-5 py-4 sm:px-6 sm:py-5 text-right shadow-sm"
            style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.025))' }}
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
                    <button
                        type="button"
                        onClick={onOpenCalendar}
                        aria-label="فتح التقويم الهجري ومتابعة الصيام"
                        className="mt-1 inline-flex items-center gap-1.5 rounded-lg font-arabic text-xs text-white/70 transition-colors hover:text-[#f3dfad] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3dfad]"
                    >
                        <CalendarDays size={13} />
                        <span>{hijriDate.day} {hijriDate.month} {hijriDate.year} هـ</span>
                        <ChevronLeft size={13} className="opacity-70" />
                    </button>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 font-arabic text-xs font-bold text-[#f3dfad]">
                            {phaseName}
                        </span>
                        <span className="font-arabic text-[11px] text-white/60">
                            إضاءة {illumination}٪
                        </span>
                    </div>
                </div>

                <MoonVisual date={date} observer={observer} phase={phase} waxing={waxing} />
            </div>
        </section>
    );
};

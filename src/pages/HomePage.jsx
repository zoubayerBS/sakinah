import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { BookOpen, Book, Sun, Moon, Clock, ChevronLeft, RefreshCw, MapPin, CalendarDays } from 'lucide-react';
import { DailyAyah } from '../components/DailyAyah.jsx';
import RamadanWidget from '../components/RamadanWidget.jsx';
import { MoonVisual, getMoonPhaseInfo } from '../components/MoonPhaseCard.jsx';
import { getHijriDateParts } from '../utils/hijri-utils.js';
import { getClockPartsInTimeZone } from '../utils/time-utils.js';
import { getKhitmaProgress } from '../utils/khitma-utils.js';
import { tapLight } from '../utils/haptics.js';

const PRAYER_NAMES_AR = {
    Fajr: 'الفجر',
    Sunrise: 'الشروق',
    Dhuhr: 'الظهر',
    Asr: 'العصر',
    Maghrib: 'المغرب',
    Isha: 'العشاء',
};

const PRAYER_ORDER = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

/**
 * Determine greeting & Adhkar period from the current hour.
 */
const getTimeOfDayInfo = (hour) => {
    if (hour >= 4 && hour < 12) {
        return { greeting: 'صباح النور والبركة', isMorning: true };
    }
    if (hour >= 12 && hour < 16) {
        return { greeting: 'طاب يومك بذكر الله', isMorning: hour < 15 };
    }
    return { greeting: 'مساء السكينة والطمأنينة', isMorning: false };
};

export const HomePage = ({ onNavigate, khitma, prayerTimes }) => {
    const [lastMushafPage, setLastMushafPage] = useState(() => {
        const saved = Number.parseInt(localStorage.getItem('mushaf-last-page') || '1', 10);
        return Number.isFinite(saved) && saved >= 1 && saved <= 604 ? saved : 1;
    });

    const { timings, city, adjustment, coordinates, loading: prayerLoading, meta } = prayerTimes;

    // Pull-to-refresh state
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [pullDistance, setPullDistance] = useState(0);
    const touchStartY = useRef(0);
    const scrollContainerRef = useRef(null);
    const PULL_THRESHOLD = 80;

    // Live countdown tick (updates every 30s)
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 30000);
        return () => clearInterval(id);
    }, []);

    // Refresh the saved Mushaf page from local storage.
    const refreshMushafPage = useCallback(() => {
        try {
            const savedPage = Number.parseInt(localStorage.getItem('mushaf-last-page') || '1', 10);
            if (Number.isFinite(savedPage) && savedPage >= 1 && savedPage <= 604) {
                setLastMushafPage(savedPage);
            }
        } catch {
            // Local storage can be unavailable in private browsing contexts.
        }
    }, []);

    useEffect(() => {
        refreshMushafPage();
    }, [refreshMushafPage]);

    // Pull-to-refresh handlers
    const handleRefresh = useCallback(async () => {
        setIsRefreshing(true);
        tapLight();
        localStorage.removeItem('daily-ayah-cache');
        refreshMushafPage();
        setTimeout(() => setIsRefreshing(false), 700);
    }, [refreshMushafPage]);

    const handleTouchStart = useCallback((e) => {
        touchStartY.current = e.touches[0].clientY;
    }, []);

    const handleTouchMove = useCallback((e) => {
        if (isRefreshing) return;
        const scrollTop = scrollContainerRef.current?.scrollTop || window.scrollY;
        if (scrollTop > 5) return;
        const diff = e.touches[0].clientY - touchStartY.current;
        if (diff > 0) {
            setPullDistance(Math.min(diff * 0.4, PULL_THRESHOLD * 1.5));
        }
    }, [isRefreshing]);

    const handleTouchEnd = useCallback(() => {
        if (pullDistance >= PULL_THRESHOLD) {
            handleRefresh();
        }
        setPullDistance(0);
    }, [pullDistance, handleRefresh]);

    // Derived values
    const hijriDate = getHijriDateParts(adjustment, now, meta?.timezone);
    const moonObserver = useMemo(() => {
        const latitude = Number(meta?.latitude ?? coordinates?.latitude);
        const longitude = Number(meta?.longitude ?? coordinates?.longitude);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
        if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
        return { latitude, longitude };
    }, [coordinates?.latitude, coordinates?.longitude, meta?.latitude, meta?.longitude]);
    const { hour: localHour } = getClockPartsInTimeZone(now, meta?.timezone);
    const { greeting, isMorning } = getTimeOfDayInfo(localHour);
    const moonInfo = useMemo(() => getMoonPhaseInfo(now), [now]);

    const nextPrayerInfo = useMemo(() => {
        if (!timings) return null;
        const { hour, minute } = getClockPartsInTimeZone(now, meta?.timezone);
        const currentMinutes = hour * 60 + minute;

        let nextKey = null;
        let diffMinutes = 0;

        for (const key of PRAYER_ORDER) {
            const raw = timings[key]?.split(' ')[0];
            if (!raw) continue;
            const [h, m] = raw.split(':').map(Number);
            const prayerMins = h * 60 + m;
            if (prayerMins > currentMinutes) {
                nextKey = key;
                diffMinutes = prayerMins - currentMinutes;
                break;
            }
        }

        if (!nextKey) {
            nextKey = 'Fajr';
            const raw = timings.Fajr?.split(' ')[0] || '05:00';
            const [h, m] = raw.split(':').map(Number);
            diffMinutes = 24 * 60 - currentMinutes + (h * 60 + m);
        }

        const hoursLeft = Math.floor(diffMinutes / 60);
        const minsLeft = diffMinutes % 60;
        const countdownLabel = hoursLeft > 0
            ? `${hoursLeft}س ${minsLeft}د`
            : `${minsLeft} دقيقة`;

        return {
            key: nextKey,
            name: PRAYER_NAMES_AR[nextKey],
            time: timings[nextKey]?.split(' ')[0] || '--:--',
            countdownLabel,
            fajr: timings.Fajr?.split(' ')[0],
            maghrib: timings.Maghrib?.split(' ')[0],
        };
    }, [timings, now, meta?.timezone]);

    // Derived Khitma State
    const activeDayIndex = khitma?.activeDayIndex ?? khitma?.currentDayIndex;
    const currentWird = khitma?.isStarted && khitma?.schedule ? khitma.schedule[activeDayIndex] : null;
    const khitmaProgress = getKhitmaProgress(khitma);
    const progressPercentage = khitma?.isStarted ? khitmaProgress.percentage : 0;

    return (
        <div
            ref={scrollContainerRef}
            className="sakina-page sakina-home min-h-[100dvh] pb-16 relative overflow-x-clip mesh-bg"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            dir="rtl"
        >
            {/* Pull-to-Refresh Indicator */}
            {(pullDistance > 0 || isRefreshing) && (
                <div
                    className="flex items-center justify-center transition-all duration-300 relative z-20"
                    style={{
                        height: isRefreshing ? '56px' : `${pullDistance}px`,
                        opacity: Math.min(1, pullDistance / PULL_THRESHOLD)
                    }}
                >
                    <RefreshCw
                        size={20}
                        className={`text-(--color-accent) ${isRefreshing ? 'animate-spin' : ''}`}
                        style={{ transform: `rotate(${pullDistance * 3}deg)` }}
                    />
                </div>
            )}

            {/* ─── LUNAR SANCTUARY HERO ZONE ─── */}
            <div className="sakina-home__hero relative">
                <div className="sakina-home__gooey-background" aria-hidden="true">
                    <svg className="sakina-home__gooey-main" viewBox="0 0 1200 560" preserveAspectRatio="none" focusable="false">
                        <defs>
                            <linearGradient id="sakina-home-gooey-fill" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="var(--home-gooey-start)" />
                                <stop offset="52%" stopColor="var(--home-gooey-mid)" />
                                <stop offset="100%" stopColor="var(--home-gooey-end)" />
                            </linearGradient>
                            <radialGradient id="sakina-home-gooey-sheen" cx="18%" cy="22%" r="65%">
                                <stop offset="0%" stopColor="#f3dfad" stopOpacity="0.14" />
                                <stop offset="55%" stopColor="var(--home-gooey-end)" stopOpacity="0.05" />
                                <stop offset="100%" stopColor="var(--home-gooey-start)" stopOpacity="0" />
                            </radialGradient>
                        </defs>
                        <path
                            fill="url(#sakina-home-gooey-fill)"
                            d="M 0 0 H 1200 V 498 C 820 562 340 552 0 506 Z"
                        />
                        <path
                            fill="url(#sakina-home-gooey-sheen)"
                            d="M 0 0 H 1200 V 498 C 820 562 340 552 0 506 Z"
                        />
                    </svg>
                </div>

                <div className="sakina-home__content sakina-home__hero-inner relative max-w-2xl mx-auto px-4 sm:px-6 safe-top-page flex flex-col gap-4 sm:gap-5">

                    {/* ─── 1. MINIMAL TOP BAR (Brand + Hijri Calendar Pill) ─── */}
                    <header className="sakina-home__brandbar flex items-center justify-between gap-3 px-0.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <img
                                src="/logo2.png"
                                alt="سكينة"
                                className="h-9 sm:h-10 w-auto shrink-0"
                            />
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <h1 className="font-arabic font-black text-lg sm:text-xl text-white leading-none">
                                        سكينة
                                    </h1>
                                    <span className="text-base text-[#f3dfad]/50 font-arabic select-none leading-none">
                                        ﷽
                                    </span>
                                </div>
                                <p className="font-arabic text-[11px] text-white/65 truncate mt-0.5">
                                    {greeting}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => { tapLight(); onNavigate('calendar'); }}
                            aria-label="فتح التقويم الهجري ومتابعة الصيام"
                            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 py-1.5 font-arabic text-[11px] font-bold text-[#f3dfad] transition-colors hover:bg-white/15 active:scale-95"
                        >
                            <CalendarDays size={13} className="shrink-0" />
                            <span className="whitespace-nowrap">{hijriDate.day} {hijriDate.month}</span>
                        </button>
                    </header>

                    {/* ─── 2. UNIFIED LUNAR & NEXT PRAYER STAGE (DIRECTLY ON HERO SKY) ─── */}
                    <div className="relative flex items-center justify-between gap-3 sm:gap-5 px-1 py-1">
                        {/* Subtle ambient sky dots */}
                        <div className="pointer-events-none absolute left-4 top-2 h-1 w-1 rounded-full bg-white/60" />
                        <div className="pointer-events-none absolute left-24 top-6 h-1.5 w-1.5 rounded-full bg-[#f3dfad]/70" />
                        <div className="pointer-events-none absolute left-16 bottom-3 h-1 w-1 rounded-full bg-white/45" />

                        {/* Right: Next Prayer Countdown + Moon Phase */}
                        <div className="min-w-0 flex-1 space-y-3 text-right">
                            <button
                                type="button"
                                onClick={() => { tapLight(); onNavigate('prayer'); }}
                                className="group block w-full text-right rounded-2xl transition-opacity hover:opacity-95 active:scale-[0.99]"
                            >
                                <div className="flex items-center gap-1.5 text-[11px] font-arabic text-white/65">
                                    <MapPin size={11} className="shrink-0 text-[#f3dfad]/80" />
                                    <span className="truncate">{city}</span>
                                </div>

                                {prayerLoading && !nextPrayerInfo ? (
                                    <div className="h-8 w-40 bg-white/15 rounded-full animate-pulse mt-2" />
                                ) : nextPrayerInfo ? (
                                    <div className="mt-1.5">
                                        <div className="flex items-baseline gap-2.5 flex-wrap">
                                            <span className="font-arabic text-2xl sm:text-3xl font-black text-white leading-none">
                                                {nextPrayerInfo.name}
                                            </span>
                                            <span className="font-ui text-xl sm:text-2xl font-black text-[#f3dfad] leading-none" dir="ltr">
                                                {nextPrayerInfo.time}
                                            </span>
                                        </div>
                                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 font-arabic text-[11px] font-bold text-white/90">
                                            <Clock size={12} className="text-[#f3dfad]" />
                                            <span>بعد {nextPrayerInfo.countdownLabel}</span>
                                            <ChevronLeft size={12} className="opacity-70" />
                                        </div>
                                    </div>
                                ) : (
                                    <p className="mt-1.5 font-arabic text-lg font-black text-white">
                                        مواقيت الصلاة
                                    </p>
                                )}
                            </button>

                            {/* Moon Phase summary pill (opens Hijri & Fasting calendar) */}
                            <button
                                type="button"
                                onClick={() => { tapLight(); onNavigate('calendar'); }}
                                className="inline-flex flex-wrap items-center gap-2 text-right transition-opacity hover:opacity-90"
                            >
                                <span className="rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 font-arabic text-[11px] font-bold text-[#f3dfad]">
                                    {moonInfo.phaseName}
                                </span>
                                <span className="font-arabic text-[11px] text-white/60">
                                    إضاءة {moonInfo.illumination}٪
                                </span>
                            </button>
                        </div>

                        {/* Left: 3D Moon floating directly on the sky */}
                        <button
                            type="button"
                            onClick={() => { tapLight(); onNavigate('calendar'); }}
                            aria-label={`القمر اليوم: ${moonInfo.phaseName} — فتح التقويم الهجري`}
                            className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f3dfad]"
                        >
                            <MoonVisual
                                date={now}
                                observer={moonObserver}
                                phase={moonInfo.phase}
                                waxing={moonInfo.waxing}
                                sizeClass="h-28 w-28 sm:h-32 sm:w-32"
                            />
                        </button>
                    </div>

                    {/* ─── 3. SINGLE ANCHORED MUSHAF ACTION PILL ─── */}
                    <button
                        type="button"
                        onClick={() => { tapLight(); onNavigate('mushaf'); }}
                        className="sakina-home__mushaf-card relative isolate flex w-full items-center justify-between gap-3 overflow-hidden rounded-3xl p-3.5 sm:p-4 text-right transition-all active:scale-[0.99]"
                        aria-label={`متابعة قراءة المصحف صفحة ${lastMushafPage}`}
                    >
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#f3dfad]">
                                <BookOpen size={20} />
                            </div>
                            <div className="min-w-0">
                                <h2 className="font-arabic text-base font-black leading-tight sm:text-lg text-white">
                                    متابعة المصحف
                                </h2>
                                <p className="mt-0.5 truncate font-arabic text-[11px] text-white/70 sm:text-xs">
                                    القراءة بالتشكيل العثماني
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-[#f3dfad]/18 px-3 py-1 font-arabic text-[11px] font-black text-[#f3dfad]">
                                صفحة {lastMushafPage}
                            </span>
                            <ChevronLeft size={16} className="text-white/75" />
                        </div>
                    </button>
                </div>
            </div>

            <div className="sakina-home__content sakina-home__lower relative max-w-2xl mx-auto px-4 sm:px-6 pb-8 flex flex-col gap-4 sm:gap-5 animate-fade-in-up">

                {/* Ramadan Widget (only active during Ramadan / pre-Ramadan) */}
                <RamadanWidget
                    prayerTimes={prayerTimes}
                    onOpenCalendar={() => onNavigate('calendar')}
                />

                {/* ─── 3. QUICK ACCESS CARDS ─── */}
                <div className="sakina-home__bento grid grid-cols-2 gap-3.5 sm:gap-4">
                    {/* Khitma shortcut */}
                    <button
                        onClick={() => { tapLight(); onNavigate('khitma'); }}
                        className="sakina-home__quick-card sakina-home__quick-card--khitma rounded-3xl p-4 bg-(--color-bg-secondary) border border-(--color-border) hover:border-(--color-accent) shadow-sm active:scale-[0.98] transition-all flex flex-col justify-between text-right min-h-[100px]"
                    >
                        <div className="flex items-center justify-between gap-2 w-full">
                            <div className="w-8 h-8 rounded-xl bg-(--color-accent)/10 text-(--color-accent) flex items-center justify-center shrink-0">
                                <Book size={16} />
                            </div>
                            {khitma?.isStarted && (
                                <span className="font-ui font-black text-xs text-(--color-accent)">
                                    {progressPercentage}%
                                </span>
                            )}
                        </div>

                        <div className="mt-2.5 space-y-1">
                            <h3 className="font-arabic font-black text-base sm:text-lg text-(--color-text-primary) leading-tight">
                                الختمة
                            </h3>
                            <p className="font-arabic text-[11px] text-(--color-text-tertiary) truncate">
                                {currentWird
                                    ? `الورد ${currentWird.day}: ص ${currentWird.startPage}-${currentWird.endPage}`
                                    : 'صمّم وردك اليومي'}
                            </p>
                        </div>

                        {khitma?.isStarted && (
                            <div className="w-full h-1.5 bg-(--color-bg-tertiary) rounded-full overflow-hidden mt-2.5">
                                <div
                                    className="h-full bg-(--color-accent) rounded-full transition-all duration-700"
                                    style={{ width: `${progressPercentage}%` }}
                                />
                            </div>
                        )}
                    </button>

                    {/* Adhkar shortcut */}
                    <button
                        onClick={() => { tapLight(); onNavigate('adhkar'); }}
                        className="sakina-home__quick-card sakina-home__quick-card--adhkar rounded-3xl p-4 bg-(--color-bg-secondary) border border-(--color-border) hover:border-(--color-accent) shadow-sm active:scale-[0.98] transition-all flex flex-col justify-between text-right min-h-[100px]"
                    >
                        <div className="flex items-center justify-between gap-2 w-full">
                            <div className="w-8 h-8 rounded-xl bg-(--color-highlight)/12 text-(--color-highlight) flex items-center justify-center shrink-0">
                                {isMorning ? <Sun size={16} /> : <Moon size={16} />}
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-(--color-bg-tertiary) font-arabic font-bold text-[10px] text-(--color-text-secondary)">
                                {isMorning ? 'الصباح' : 'المساء'}
                            </span>
                        </div>

                        <div className="mt-2.5 space-y-1">
                            <h3 className="font-arabic font-black text-base sm:text-lg text-(--color-text-primary) leading-tight">
                                الأذكار
                            </h3>
                            <p className="font-arabic text-[11px] text-(--color-text-tertiary) truncate">
                                {isMorning ? 'أذكار الصباح اليومية' : 'أذكار المساء اليومية'}
                            </p>
                        </div>
                    </button>
                </div>

                {/* ─── 4. DAILY AYAH CARD ─── */}
                <div className="sakina-home__ayah-card bg-(--color-bg-secondary) border border-(--color-border) rounded-3xl overflow-hidden shadow-sm">
                    <DailyAyah />
                </div>

            </div>
        </div>
    );
};

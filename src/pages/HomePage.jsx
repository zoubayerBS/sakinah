import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { BookOpen, Book, Sun, Moon, Clock, Calendar, ChevronLeft, RefreshCw, MapPin } from 'lucide-react';
import { quranAPI } from '../services/quran-api.js';
import { DailyAyah } from '../components/DailyAyah.jsx';
import QuickSurahsCard from '../components/QuickSurahsCard.jsx';
import RamadanWidget from '../components/RamadanWidget.jsx';
import { MoonPhaseCard } from '../components/MoonPhaseCard.jsx';
import { getLastRead } from '../utils/storage-utils.js';
import { useAudio } from '../context/AudioContext.jsx';
import { getHijriDateParts } from '../utils/hijri-utils.js';
import { getClockPartsInTimeZone } from '../utils/time-utils.js';
import { getKhitmaProgress } from '../utils/khitma-utils.js';
import { surahPageMapping } from '../data/surah-pages.js';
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

/**
 * Find the surah number covering a given Mushaf page.
 */
const getSurahNumberForPage = (page) => {
    const entry = Object.entries(surahPageMapping).find(
        ([, range]) => page >= range.start && page <= range.end
    );
    return entry ? Number(entry[0]) : 1;
};

export const HomePage = ({ onSurahSelect, onNavigate, khitma, prayerTimes }) => {
    const [lastRead, setLastRead] = useState(null);
    const [surahs, setSurahs] = useState([]);
    const [lastMushafPage, setLastMushafPage] = useState(() => {
        const saved = Number.parseInt(localStorage.getItem('mushaf-last-page') || '1', 10);
        return Number.isFinite(saved) && saved >= 1 && saved <= 604 ? saved : 1;
    });

    const { activeSurah, isPlaying } = useAudio();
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

    // Fetch Home data
    const fetchData = useCallback(async () => {
        try {
            const savedPage = Number.parseInt(localStorage.getItem('mushaf-last-page') || '1', 10);
            if (Number.isFinite(savedPage) && savedPage >= 1 && savedPage <= 604) {
                setLastMushafPage(savedPage);
            }
            const [readData, surahsData] = await Promise.all([
                getLastRead(),
                quranAPI.getAllSurahs()
            ]);
            setLastRead(readData);
            setSurahs(surahsData);
        } catch (error) {
            console.error('Error fetching home data:', error);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Pull-to-refresh handlers
    const handleRefresh = useCallback(async () => {
        setIsRefreshing(true);
        tapLight();
        localStorage.removeItem('daily-ayah-cache');
        await fetchData();
        setTimeout(() => setIsRefreshing(false), 700);
    }, [fetchData]);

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

    const currentMushafSurah = useMemo(() => {
        const surahNum = getSurahNumberForPage(lastMushafPage);
        return surahs.find((s) => s.number === surahNum) || null;
    }, [lastMushafPage, surahs]);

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
            <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0" focusable="false">
                <defs>
                    <filter id="sakina-home-gooey-filter" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
                        <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="goo-blur" />
                        <feColorMatrix
                            in="goo-blur"
                            mode="matrix"
                            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8"
                            result="goo-shape"
                        />
                        <feComposite in="SourceGraphic" in2="goo-shape" operator="atop" />
                    </filter>
                </defs>
            </svg>

            {/* Pull-to-Refresh Indicator */}
            {(pullDistance > 0 || isRefreshing) && (
                <div
                    className="flex items-center justify-center transition-all duration-300"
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

            <div className="sakina-home__content relative max-w-2xl mx-auto px-4 sm:px-6 pb-8 safe-top-page flex flex-col gap-4 sm:gap-5 animate-fade-in-up">

                {/* ─── 1. COMPACT TOP HEADER BAR ─── */}
                <header className="sakina-home__brandbar flex items-center justify-between gap-3 px-1">
                    <div className="flex items-center gap-3 min-w-0">
                        <img
                            src="/logo2.png"
                            alt="سكينة"
                            className="h-11 sm:h-12 w-auto shrink-0 drop-shadow-sm"
                        />
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="font-arabic font-black text-xl sm:text-2xl text-(--color-text-primary) leading-none">
                                    سكينة
                                </h1>
                                <span className="text-lg text-(--color-highlight)/40 font-arabic select-none leading-none">
                                    ﷽
                                </span>
                            </div>
                            <p className="font-arabic text-xs text-(--color-text-secondary) opacity-80 truncate mt-1">
                                {greeting}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => { tapLight(); onNavigate('prayer'); }}
                        className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-(--color-bg-secondary) border border-(--color-border) hover:border-(--color-accent) transition-colors shadow-xs"
                    >
                        <Calendar size={14} className="text-(--color-accent) shrink-0" />
                        <span className="font-arabic font-bold text-xs text-(--color-text-primary) whitespace-nowrap">
                            {hijriDate.day} {hijriDate.month}
                        </span>
                    </button>
                </header>

                <MoonPhaseCard date={now} hijriDate={hijriDate} observer={moonObserver} />

                {/* ─── 2. NEXT PRAYER LIVE BANNER (FULL WIDTH) ─── */}
                <button
                    onClick={() => { tapLight(); onNavigate('prayer'); }}
                    className="sakina-home__prayer-card relative isolate w-full overflow-hidden bg-(--color-bg-secondary) border border-(--color-border) hover:border-(--color-accent) rounded-3xl p-4 sm:p-5 shadow-sm transition-all text-right active:scale-[0.99] group"
                >
                    <div
                        aria-hidden="true"
                        className="sakina-home__gooey-shapes sakina-home__gooey-shapes--prayer"
                        style={{ filter: 'url(#sakina-home-gooey-filter)' }}
                    >
                        <span className="sakina-home__gooey-main" />
                        <span className="sakina-home__gooey-bubble" />
                        <span className="sakina-home__gooey-drop" />
                    </div>
                    <div className="relative z-10 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-(--color-accent)/12 text-(--color-accent) flex items-center justify-center shrink-0">
                                <Clock size={20} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[11px] font-arabic text-(--color-text-tertiary)">
                                    <MapPin size={11} className="shrink-0" />
                                    <span className="truncate">{city}</span>
                                </div>
                                {prayerLoading && !nextPrayerInfo ? (
                                    <div className="h-5 w-32 bg-(--color-text-primary)/10 rounded-full animate-pulse mt-1" />
                                ) : nextPrayerInfo ? (
                                    <p className="font-arabic font-black text-base sm:text-lg text-(--color-text-primary) leading-tight mt-0.5 truncate">
                                        الصلاة القادمة: <span className="text-(--color-accent)">{nextPrayerInfo.name}</span>
                                    </p>
                                ) : (
                                    <p className="font-arabic font-bold text-sm text-(--color-text-primary) mt-0.5">
                                        مواقيت الصلاة
                                    </p>
                                )}
                            </div>
                        </div>

                        {nextPrayerInfo ? (
                            <div className="text-left shrink-0">
                                <div className="font-ui font-black text-lg sm:text-xl text-(--color-text-primary) leading-none" dir="ltr">
                                    {nextPrayerInfo.time}
                                </div>
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-(--color-accent)/10 text-(--color-accent) font-arabic font-bold text-[10px]">
                                    بعد {nextPrayerInfo.countdownLabel}
                                </span>
                            </div>
                        ) : (
                            <ChevronLeft size={18} className="text-(--color-text-tertiary) shrink-0" />
                        )}
                    </div>
                </button>

                {/* Ramadan Widget (only active during Ramadan) */}
                <RamadanWidget prayerTimes={prayerTimes} />

                {/* ─── 3. ASYMMETRIC 2-COLUMN BENTO GRID ─── */}
                <div className="sakina-home__bento grid grid-cols-2 gap-3.5 sm:gap-4">

                    {/* Primary Tall Bento Tile: Mushaf (Right in RTL) */}
                    <button
                        onClick={() => { tapLight(); onNavigate('mushaf'); }}
                        className="sakina-home__mushaf-card row-span-2 relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-(--color-text-primary) text-(--color-bg-primary) shadow-md hover:opacity-95 active:scale-[0.98] transition-all flex flex-col justify-between text-right min-h-[210px] sm:min-h-[230px]"
                    >
                        <div
                            aria-hidden="true"
                            className="sakina-home__gooey-shapes sakina-home__gooey-shapes--mushaf"
                            style={{ filter: 'url(#sakina-home-gooey-filter)' }}
                        >
                            <span className="sakina-home__gooey-main" />
                            <span className="sakina-home__gooey-bubble" />
                            <span className="sakina-home__gooey-drop" />
                        </div>
                        <div className="absolute -bottom-6 -left-6 w-28 h-28 rounded-full bg-(--color-accent)/25 blur-2xl pointer-events-none" />

                        <div className="flex items-center justify-between w-full relative z-10">
                            <div className="w-10 h-10 rounded-2xl bg-(--color-bg-primary)/15 flex items-center justify-center">
                                <BookOpen size={20} />
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-(--color-bg-primary)/15 text-[10px] font-arabic font-bold">
                                صفحة {lastMushafPage}
                            </span>
                        </div>

                        <div className="space-y-1.5 my-3 relative z-10">
                            <h2 className="font-arabic font-black text-2xl sm:text-3xl leading-tight">
                                المصحف
                            </h2>
                            <p className="font-arabic text-xs sm:text-sm opacity-75 truncate">
                                {currentMushafSurah ? currentMushafSurah.name : 'القراءة بالتشكيل العثماني'}
                            </p>
                        </div>

                        <div className="relative z-10 flex items-center justify-between pt-3 border-t border-(--color-bg-primary)/20">
                            <span className="font-arabic font-bold text-xs sm:text-sm">
                                متابعة القراءة
                            </span>
                            <ChevronLeft size={16} className="opacity-80" />
                        </div>
                    </button>

                    {/* Top-Left Stacked Tile: Khitma */}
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

                    {/* Bottom-Left Stacked Tile: Adhkar */}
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

                {/* ─── 4. QUICK SURAHS & AUDIO RESUME (FULL WIDTH) ─── */}
                <QuickSurahsCard
                    surahs={surahs}
                    lastRead={lastRead}
                    activeSurah={activeSurah}
                    isPlaying={isPlaying}
                    onSurahSelect={onSurahSelect}
                />

                {/* ─── 5. DAILY AYAH BENTO CARD ─── */}
                <div className="sakina-home__ayah-card bg-(--color-bg-secondary) border border-(--color-border) rounded-3xl overflow-hidden shadow-sm">
                    <DailyAyah />
                </div>

            </div>
        </div>
    );
};

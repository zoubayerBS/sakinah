import React, { useState, useEffect, useMemo } from 'react';
import { Moon, Utensils, Timer, Check, Flame, CalendarDays, ChevronLeft } from 'lucide-react';
import { tapLight, tapMedium } from '../utils/haptics.js';
import { getHijriDateParts } from '../utils/hijri-utils.js';
import { FASTING_LOG_KEY, getDaysUntilRamadan, getFastingObservances } from '../utils/hijri-calendar-utils.js';
import { getClockPartsInTimeZone, getDateKeyInTimeZone } from '../utils/time-utils.js';

const formatArNumber = (value) => new Intl.NumberFormat('ar').format(value);

const RamadanWidget = ({ prayerTimes = {}, onOpenCalendar }) => {
    const { timings, adjustment, meta } = prayerTimes || {};
    const [fastingLog, setFastingLog] = useState(() => {
        try { return JSON.parse(localStorage.getItem(FASTING_LOG_KEY) || '{}'); }
        catch { return {}; }
    });
    const [countdown, setCountdown] = useState('');

    const now = new Date();
    const hijri = getHijriDateParts(adjustment, now, meta?.timezone);
    const isRamadan = hijri.monthNumeric === 9;
    const ramadanDay = isRamadan ? hijri.dayNumeric : 0;
    const ramadanCountdown = useMemo(
        () => (isRamadan ? { daysUntil: 0, ramadanYear: hijri.year } : getDaysUntilRamadan(now, adjustment, meta?.timezone)),
        [isRamadan, hijri.year, adjustment, meta?.timezone]
    );
    const todayObservance = useMemo(
        () => getFastingObservances({ hijri, weekday: now.getDay() }),
        [hijri]
    );

    // Persist fasting log
    useEffect(() => {
        try {
            localStorage.setItem(FASTING_LOG_KEY, JSON.stringify(fastingLog));
        } catch {
            // Keep UI interactive if storage is unavailable
        }
    }, [fastingLog]);

    // Iftar countdown during Ramadan
    useEffect(() => {
        if (!timings?.Maghrib || !isRamadan) return;

        const updateCountdown = () => {
            const current = new Date();
            const { hour, minute, second } = getClockPartsInTimeZone(current, meta?.timezone);
            const [h, m] = timings.Maghrib.split(' ')[0].split(':').map(Number);
            const diffSeconds = (h * 3600 + m * 60) - (hour * 3600 + minute * 60 + second);
            if (diffSeconds <= 0) {
                setCountdown('حان وقت الإفطار! 🎉');
                return;
            }
            const hours = Math.floor(diffSeconds / 3600);
            const mins = Math.floor((diffSeconds % 3600) / 60);
            const secs = diffSeconds % 60;
            setCountdown(`${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
        };

        updateCountdown();
        const interval = setInterval(updateCountdown, 1000);
        return () => clearInterval(interval);
    }, [timings?.Maghrib, isRamadan, meta?.timezone]);

    const todayKey = getDateKeyInTimeZone(now, meta?.timezone);
    const fastedToday = fastingLog[todayKey] === true;
    const totalFastDays = Object.values(fastingLog).filter(v => v === true).length;

    const toggleFasting = () => {
        tapMedium();
        setFastingLog(prev => ({
            ...prev,
            [todayKey]: !prev[todayKey]
        }));
    };

    const handleOpenCalendar = () => {
        tapLight();
        if (onOpenCalendar) onOpenCalendar();
    };

    // Pre-Ramadan card: countdown + fasting calendar entry
    if (!isRamadan) {
        return (
            <section
                className="relative overflow-hidden rounded-3xl border border-(--color-border) bg-(--color-bg-secondary) p-4 sm:p-5 shadow-sm"
                dir="rtl"
            >
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-(--color-highlight)/12 text-(--color-highlight) flex items-center justify-center shrink-0">
                            <Moon size={20} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-arabic font-black text-base sm:text-lg text-(--color-text-primary) leading-tight">
                                    {ramadanCountdown.daysUntil !== null
                                        ? `باقي ${formatArNumber(ramadanCountdown.daysUntil)} يوماً على رمضان`
                                        : 'التقويم الهجري والصيام'}
                                </h3>
                                {todayObservance.isSuggested && (
                                    <span className="px-2 py-0.5 rounded-full bg-(--color-accent)/10 text-(--color-accent) font-arabic font-bold text-[10px]">
                                        {todayObservance.labels[0]}
                                    </span>
                                )}
                            </div>
                            <p className="font-arabic text-xs text-(--color-text-tertiary) mt-0.5 truncate">
                                {totalFastDays > 0
                                    ? `${formatArNumber(totalFastDays)} أيام صيام مسجّلة · ${hijri.day} ${hijri.month}`
                                    : `${hijri.day} ${hijri.month} ${hijri.year} هـ · تابع أيام الصيام`}
                            </p>
                        </div>
                    </div>

                    {onOpenCalendar && (
                        <button
                            type="button"
                            onClick={handleOpenCalendar}
                            className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-(--color-accent)/12 px-3 py-2 font-arabic text-xs font-black text-(--color-accent) transition-all hover:bg-(--color-accent)/20 active:scale-95"
                        >
                            <CalendarDays size={14} />
                            <span>التقويم</span>
                            <ChevronLeft size={14} />
                        </button>
                    )}
                </div>
            </section>
        );
    }

    return (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1a1040] to-[#0d0a20] text-white p-6 shadow-2xl" dir="rtl">
            {/* Decorative */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-purple-500/10 rounded-full blur-2xl"></div>

            {/* Header */}
            <div className="relative z-10 flex items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/20 flex items-center justify-center shrink-0">
                        <Moon size={22} className="text-amber-400" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-arabic font-black text-xl truncate">رمضان كريم</h3>
                        <p className="text-xs text-white/50 font-ui font-bold">اليوم {ramadanDay} من 30</p>
                    </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                    {onOpenCalendar && (
                        <button
                            type="button"
                            onClick={handleOpenCalendar}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 font-arabic text-xs font-bold text-white/90 transition-colors hover:bg-white/20"
                        >
                            <CalendarDays size={13} className="text-amber-400" />
                            <span>التقويم</span>
                        </button>
                    )}
                    <div className="flex items-center gap-1">
                        <Flame size={14} className="text-amber-400" />
                        <span className="font-ui font-black text-sm text-amber-400">{totalFastDays}</span>
                    </div>
                </div>
            </div>

            {/* Progress Ring */}
            <div className="relative z-10 flex items-center gap-6 mb-5">
                <div className="relative w-20 h-20">
                    <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                        <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
                        <circle
                            cx="18" cy="18" r="15.5" fill="none" stroke="url(#ramadanGrad)" strokeWidth="3"
                            strokeDasharray={`${(ramadanDay / 30) * 97.4} 97.4`}
                            strokeLinecap="round"
                        />
                        <defs>
                            <linearGradient id="ramadanGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#f59e0b" />
                                <stop offset="100%" stopColor="#a855f7" />
                            </linearGradient>
                        </defs>
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className="font-ui font-black text-lg">{ramadanDay}</span>
                    </div>
                </div>

                {/* Iftar Countdown */}
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        <Timer size={14} className="text-purple-400" />
                        <span className="text-xs text-white/50 font-arabic font-bold">الإفطار</span>
                    </div>
                    <p className="font-ui font-black text-2xl tracking-tight" dir="ltr">{countdown || '--:--:--'}</p>
                    {timings && (
                        <div className="flex gap-4 mt-2 text-[10px] text-white/40 font-ui font-bold">
                            <span>إمساك {timings.Imsak?.split(' ')[0]}</span>
                            <span>إفطار {timings.Maghrib?.split(' ')[0]}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Fasting Toggle */}
            <button
                onClick={toggleFasting}
                className={`relative z-10 w-full flex items-center justify-center gap-3 py-3 rounded-2xl font-arabic font-bold transition-all duration-300 ${fastedToday
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-white/5 text-white/70 border border-white/10 hover:bg-white/10'
                    }`}
            >
                {fastedToday ? <Check size={18} /> : <Utensils size={18} />}
                {fastedToday ? 'صائم اليوم ✓' : 'تسجيل الصيام'}
            </button>
        </div>
    );
};

export default RamadanWidget;

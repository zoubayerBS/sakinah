import React, { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    CalendarDays,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    MoonStar,
    RotateCcw,
} from 'lucide-react';
import { getDateKeyInTimeZone } from '../utils/time-utils.js';
import {
    FASTING_LOG_KEY,
    getFastingObservances,
    getHijriMonthDates,
    getHijriMonthStart,
    shiftHijriMonth,
} from '../utils/hijri-calendar-utils.js';
import { tapLight, tapSuccess } from '../utils/haptics.js';

const WEEKDAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const readFastingLog = () => {
    try {
        const value = JSON.parse(localStorage.getItem(FASTING_LOG_KEY) || '{}');
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch {
        return {};
    }
};

const formatNumber = (value) => new Intl.NumberFormat('ar').format(value);

const getCalendarDateLabel = (date, timeZone) => new Intl.DateTimeFormat('ar-TN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone,
}).format(date);

export const HijriCalendarPage = ({ onBack, prayerTimes }) => {
    const { adjustment = 0, meta } = prayerTimes;
    const timeZone = meta?.timezone;
    const [now, setNow] = useState(() => new Date());
    const [monthStart, setMonthStart] = useState(() => getHijriMonthStart(new Date(), adjustment, timeZone));
    const [selectedDateKey, setSelectedDateKey] = useState(() => getDateKeyInTimeZone(new Date(), timeZone));
    const [fastingLog, setFastingLog] = useState(readFastingLog);

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 60_000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const today = new Date();
        const todayKey = getDateKeyInTimeZone(today, timeZone);
        const currentMonthStart = getHijriMonthStart(today, adjustment, timeZone);
        setMonthStart(currentMonthStart);
        setSelectedDateKey(todayKey);
    }, [adjustment, timeZone]);

    useEffect(() => {
        try {
            localStorage.setItem(FASTING_LOG_KEY, JSON.stringify(fastingLog));
        } catch {
            // Keep the current session usable if browser storage is unavailable.
        }
    }, [fastingLog]);

    const monthDates = useMemo(
        () => getHijriMonthDates(monthStart, adjustment, timeZone),
        [monthStart, adjustment, timeZone]
    );
    const month = monthDates[0]?.hijri;
    const todayKey = getDateKeyInTimeZone(now, timeZone);
    const selectedDate = monthDates.find(({ dateKey }) => dateKey === selectedDateKey) || monthDates[0];
    const selectedObservances = selectedDate ? getFastingObservances(selectedDate) : null;
    const totalFastedDays = Object.values(fastingLog).filter(Boolean).length;
    const monthFastedDays = monthDates.filter(({ dateKey }) => fastingLog[dateKey] === true).length;
    const selectedIsFuture = Boolean(selectedDate && selectedDate.dateKey > todayKey);
    const selectedIsFasted = selectedDate ? fastingLog[selectedDate.dateKey] === true : false;

    const handleMonthChange = (direction) => {
        tapLight();
        const nextMonthStart = shiftHijriMonth(monthStart, direction, adjustment, timeZone);
        setMonthStart(nextMonthStart);
        setSelectedDateKey(getDateKeyInTimeZone(nextMonthStart, timeZone));
    };

    const handleToday = () => {
        tapLight();
        const currentMonthStart = getHijriMonthStart(now, adjustment, timeZone);
        setMonthStart(currentMonthStart);
        setSelectedDateKey(todayKey);
    };

    const toggleSelectedFast = () => {
        if (!selectedDate || selectedIsFuture) return;
        if (!selectedIsFasted) tapSuccess();
        else tapLight();
        setFastingLog((previous) => ({
            ...previous,
            [selectedDate.dateKey]: !previous[selectedDate.dateKey],
        }));
    };

    return (
        <div className="sakina-page min-h-[100dvh] bg-[var(--color-bg-primary)] pb-28 animate-fade-in" dir="rtl">
            <header className="sakina-page-header sticky top-0 z-[var(--z-fixed)] w-full border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 pb-4 shadow-[var(--shadow-sm)] safe-top-header sm:px-6">
                <div className="mx-auto flex max-w-[720px] items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={onBack}
                            aria-label="العودة إلى الرئيسية"
                            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-tertiary)] text-[var(--color-text-primary)] transition-colors hover:text-[var(--color-accent)]"
                        >
                            <ArrowLeft size={20} className="rotate-180" />
                        </button>
                        <div>
                            <h1 className="font-arabic text-xl font-black text-[var(--color-text-primary)] sm:text-2xl">
                                التقويم الهجري
                            </h1>
                            <p className="mt-0.5 font-arabic text-xs text-[var(--color-text-tertiary)]">
                                تابع أيام الصيام وسجّل إنجازك
                            </p>
                        </div>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--color-accent)]/10 text-[var(--color-accent)]">
                        <MoonStar size={20} />
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-[720px] space-y-4 px-4 py-5 sm:space-y-5 sm:px-6 sm:py-7">
                <section className="overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 shadow-sm sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent)]/10 text-[var(--color-accent)]">
                                <CalendarDays size={20} />
                            </div>
                            <div className="min-w-0">
                                <h2 className="truncate font-arabic text-lg font-black text-[var(--color-text-primary)] sm:text-xl">
                                    {month ? `${month.month} ${month.year} هـ` : 'التقويم الهجري'}
                                </h2>
                                <p className="mt-0.5 font-arabic text-xs text-[var(--color-text-tertiary)]">
                                    {formatNumber(monthFastedDays)} أيام صيام هذا الشهر
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleToday}
                            className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3 py-2 font-arabic text-xs font-bold text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                        >
                            <RotateCcw size={13} />
                            اليوم
                        </button>
                    </div>

                    <div className="mb-3 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => handleMonthChange(-1)}
                            aria-label="الشهر السابق"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-accent)]"
                        >
                            <ChevronRight size={18} />
                        </button>
                        <span className="font-arabic text-xs font-bold text-[var(--color-text-tertiary)]">
                            {monthDates.length ? `${formatNumber(monthDates.length)} يومًا` : ''}
                        </span>
                        <button
                            type="button"
                            onClick={() => handleMonthChange(1)}
                            aria-label="الشهر التالي"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-accent)]"
                        >
                            <ChevronLeft size={18} />
                        </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-2" role="grid" aria-label={month ? `${month.month} ${month.year}` : 'التقويم الهجري'}>
                        {WEEKDAYS_AR.map((weekday) => (
                            <div key={weekday} role="columnheader" className="flex h-8 items-center justify-center font-arabic text-[10px] font-bold text-[var(--color-text-tertiary)] sm:text-xs">
                                {weekday}
                            </div>
                        ))}
                        {monthDates.length > 0 && Array.from({ length: monthDates[0].weekday }, (_, index) => (
                            <div key={`empty-${index}`} aria-hidden="true" />
                        ))}
                        {monthDates.map((day) => {
                            const observances = getFastingObservances(day);
                            const isToday = day.dateKey === todayKey;
                            const isSelected = day.dateKey === selectedDateKey;
                            const isFasted = fastingLog[day.dateKey] === true;
                            const gregorianDay = new Intl.DateTimeFormat('en', {
                                day: 'numeric',
                                timeZone,
                            }).format(day.date);
                            const dayLabel = `${day.hijri.day} ${day.hijri.month}${observances.labels.length ? `، ${observances.labels.join('، ')}` : ''}${isFasted ? '، تم تسجيل الصيام' : ''}`;

                            return (
                                <button
                                    key={day.dateKey}
                                    type="button"
                                    role="gridcell"
                                    aria-label={dayLabel}
                                    aria-pressed={isSelected}
                                    onClick={() => {
                                        tapLight();
                                        setSelectedDateKey(day.dateKey);
                                    }}
                                    className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border p-1 transition-all sm:min-h-[70px] ${isSelected
                                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)] shadow-sm'
                                        : 'border-transparent bg-[var(--color-bg-tertiary)]/55 text-[var(--color-text-primary)] hover:border-[var(--color-border)]'
                                        } ${isToday ? 'ring-1 ring-[var(--color-highlight)]' : ''}`}
                                >
                                    <span className="font-arabic text-sm font-black sm:text-base">{day.hijri.day}</span>
                                    <span className="font-ui text-[9px] text-[var(--color-text-tertiary)]">{gregorianDay}</span>
                                    {(observances.isSuggested || isFasted) && (
                                        <span className={`absolute bottom-1 h-1 w-1 rounded-full ${isFasted ? 'bg-[var(--color-highlight)]' : 'bg-[var(--color-accent)]'}`} />
                                    )}
                                    {isToday && <span className="absolute left-1 top-1 h-1.5 w-1.5 rounded-full bg-[var(--color-highlight)]" />}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--color-border)] pt-3">
                        <span className="inline-flex items-center gap-1.5 font-arabic text-[10px] text-[var(--color-text-tertiary)]">
                            <span className="h-2 w-2 rounded-full bg-[var(--color-accent)]" />
                            أيام صيام مقترحة
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-arabic text-[10px] text-[var(--color-text-tertiary)]">
                            <span className="h-2 w-2 rounded-full bg-[var(--color-highlight)]" />
                            صيام مسجّل
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-arabic text-[10px] text-[var(--color-text-tertiary)]">
                            <span className="h-2 w-2 rounded-full ring-1 ring-[var(--color-highlight)]" />
                            اليوم
                        </span>
                    </div>
                </section>

                {selectedDate && selectedObservances && (
                    <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 shadow-sm sm:p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="font-arabic text-xs font-bold text-[var(--color-text-tertiary)]">
                                    {getCalendarDateLabel(selectedDate.date, timeZone)}
                                </p>
                                <h2 className="mt-1 font-arabic text-lg font-black text-[var(--color-text-primary)] sm:text-xl">
                                    {selectedDate.hijri.day} {selectedDate.hijri.month} {selectedDate.hijri.year} هـ
                                </h2>
                            </div>
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-highlight)]/10 text-[var(--color-highlight)]">
                                {selectedIsFasted ? <CircleCheck size={20} /> : <MoonStar size={20} />}
                            </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                            {selectedObservances.labels.length > 0 ? selectedObservances.labels.map((label) => (
                                <span key={label} className="rounded-full bg-[var(--color-accent)]/10 px-3 py-1.5 font-arabic text-[11px] font-bold text-[var(--color-accent)]">
                                    {label}
                                </span>
                            )) : (
                                <span className="font-arabic text-xs text-[var(--color-text-tertiary)]">
                                    لا توجد مناسبة صيام خاصة بهذا اليوم
                                </span>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={toggleSelectedFast}
                            disabled={selectedIsFuture}
                            className={`mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3.5 font-arabic text-sm font-black transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${selectedIsFasted
                                ? 'border border-[var(--color-highlight)]/30 bg-[var(--color-highlight)]/10 text-[var(--color-highlight)]'
                                : 'bg-[var(--color-accent)] text-white hover:opacity-90'
                                }`}
                        >
                            {selectedIsFasted ? <Check size={18} /> : <CalendarDays size={18} />}
                            {selectedIsFuture ? 'سجّل الصيام بعد إتمام اليوم' : selectedIsFasted ? 'تم تسجيل الصيام · اضغط للتراجع' : 'سجّل صيام هذا اليوم'}
                        </button>
                    </section>
                )}

                <section className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 shadow-sm sm:p-5">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--color-highlight)]/10 text-[var(--color-highlight)]">
                            <Check size={18} />
                        </div>
                        <div>
                            <h2 className="font-arabic text-sm font-black text-[var(--color-text-primary)]">إنجازك في الصيام</h2>
                            <p className="mt-0.5 font-arabic text-[11px] text-[var(--color-text-tertiary)]">الأيام التي سجّلتها على هذا الجهاز</p>
                        </div>
                    </div>
                    <span className="shrink-0 font-arabic text-xl font-black text-[var(--color-highlight)]">
                        {formatNumber(totalFastedDays)}
                    </span>
                </section>
            </main>
        </div>
    );
};

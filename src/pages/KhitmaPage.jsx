import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Clock3, PartyPopper, RotateCcw } from 'lucide-react';
import { createKhitmaState, completeKhitmaWird, getKhitmaProgress, getKhitmaStreak, getWirdReadCount } from '../utils/khitma-utils.js';
import { tapSuccess } from '../utils/haptics.js';
import KhitmaHeader from '../components/khitma/KhitmaHeader.jsx';
import KhitmaPlanner from '../components/khitma/KhitmaPlanner.jsx';

const formatActivityTime = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('ar', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
};

const formatActivityLabel = (activity) => {
    if (activity.type === 'page_viewed') return `تمت زيارة الصفحة ${activity.page}`;
    if (activity.type === 'wird_completed') {
        return activity.source === 'manual'
            ? `تم تسجيل الورد ${activity.day} كاملاً يدوياً`
            : `اكتمل الورد ${activity.day} بعد قراءة صفحاته`;
    }
    if (activity.type === 'wird_auto_completed') return `اكتمل الورد ${activity.day} بعد قراءة صفحاته`;
    if (activity.type === 'khitma_started') return 'بدأت ختمة جديدة';
    return 'تحديث التقدم';
};

export const KhitmaPage = ({ onBack, onNavigate, khitma, onUpdateKhitma }) => {
    const [localPlan, setLocalPlan] = useState({
        days: khitma?.days || 30,
        startPage: khitma?.startPage || 1,
    });
    const [showSchedule, setShowSchedule] = useState(false);
    const [showActivity, setShowActivity] = useState(true);

    useEffect(() => {
        if (khitma && !khitma.isStarted) {
            setLocalPlan({
                days: khitma.days || 30,
                startPage: khitma.startPage || 1,
            });
        }
    }, [khitma]);

    const updateKhitmaState = (updater) => {
        if (!onUpdateKhitma) return;
        onUpdateKhitma((current) => typeof updater === 'function'
            ? updater(current)
            : { ...(current || {}), ...updater });
    };

    const progress = getKhitmaProgress(khitma);
    const currentDayIndex = khitma?.currentDayIndex ?? 0;
    const activeDayIndex = khitma?.activeDayIndex ?? currentDayIndex;
    const currentWird = khitma?.schedule?.[activeDayIndex] || null;
    const currentWirdPagesRead = getWirdReadCount(khitma, currentWird);
    const isComplete = Boolean(khitma?.isStarted && progress.isComplete);
    const isActive = Boolean(khitma?.isStarted && khitma?.schedule?.length && !isComplete);
    const recentActivity = [...(khitma?.recentActivity || [])].reverse().slice(0, 12);

    const handleStart = () => {
        updateKhitmaState(() => createKhitmaState(localPlan, khitma?.completedKhitmas || 0));
    };

    const handleReadWird = () => {
        if (!currentWird || !onNavigate) return;
        onNavigate('mushaf', { page: currentWird.startPage });
    };

    const handleSelectWird = (index) => {
        const selectedWird = khitma?.schedule?.[index];
        if (!selectedWird || !onNavigate) return;
        updateKhitmaState((current) => ({ ...current, activeDayIndex: index }));
        onNavigate('mushaf', { page: selectedWird.startPage });
    };

    const handleMarkCompleted = () => {
        if (!currentWird) return;
        tapSuccess();
        updateKhitmaState((current) => completeKhitmaWird(current, activeDayIndex));
    };

    const handleRestart = () => {
        if (!window.confirm('هل أنت متأكد من إعادة تعيين الختمة؟')) return;
        updateKhitmaState((current) => ({
            ...current,
            isStarted: false,
            isCompleted: false,
            schedule: [],
            currentDayIndex: 0,
            activeDayIndex: 0,
            readPages: [],
            pageReadAt: {},
            recentActivity: [],
            lastReadPage: null,
            lastReadAt: null,
            completedAt: null,
            startedAt: null,
            startDate: null,
        }));
    };

    const handleNewKhitma = () => {
        updateKhitmaState((current) => ({
            ...current,
            isStarted: false,
            isCompleted: false,
            schedule: [],
            currentDayIndex: 0,
            activeDayIndex: 0,
            readPages: [],
            pageReadAt: {},
            recentActivity: [],
            lastReadPage: null,
            lastReadAt: null,
            completedAt: null,
            startedAt: null,
            startDate: null,
        }));
    };

    const currentRangeProgress = currentWird
        ? Math.round((currentWirdPagesRead / Math.max(1, currentWird.pagesCount)) * 100)
        : 0;

    return (
        <div className="sakina-page sakina-khitma min-h-[100dvh] pb-16 relative overflow-x-clip bg-[var(--color-bg-primary)]" dir="rtl">
            <KhitmaHeader
                onBack={onBack}
                isStarted={Boolean(khitma?.isStarted)}
                currentStreak={getKhitmaStreak(khitma)}
                completedKhitmas={khitma?.completedKhitmas || 0}
                progressPercentage={progress.percentage}
            />

            <main className="sakina-page-content relative max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
                {isComplete && (
                    <section className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-3xl p-8 text-center space-y-5 shadow-sm animate-fade-in-up">
                        <div className="w-20 h-20 mx-auto rounded-3xl bg-[var(--color-highlight)]/10 text-[var(--color-highlight)] flex items-center justify-center">
                            <PartyPopper size={40} />
                        </div>
                        <h2 className="font-arabic font-black text-2xl sm:text-3xl text-[var(--color-text-primary)]">مبارك! أتممت الختمة</h2>
                        <p className="font-arabic text-[var(--color-text-secondary)]">تقبّل الله منك. سجّلنا الصفحات التي قرأتها وتاريخ إتمامها.</p>
                        <div className="max-w-md mx-auto text-right">
                            <ProgressBar value={progress.percentage} />
                            <p className="mt-2 text-center font-arabic text-sm text-[var(--color-text-tertiary)]">{progress.pagesRead} من {progress.totalPages} صفحة</p>
                        </div>
                        <button
                            onClick={handleNewKhitma}
                            className="w-full max-w-md mx-auto py-4 bg-[var(--color-text-primary)] text-[var(--color-bg-primary)] rounded-2xl font-arabic font-black text-lg active:scale-95 transition-all"
                        >
                            ابدأ ختمة جديدة
                        </button>
                    </section>
                )}

                {!isActive && !isComplete && (
                    <KhitmaPlanner
                        days={localPlan.days}
                        setDays={(days) => setLocalPlan((plan) => ({ ...plan, days }))}
                        startPage={localPlan.startPage}
                        setStartPage={(startPage) => setLocalPlan((plan) => ({ ...plan, startPage }))}
                        handleStart={handleStart}
                    />
                )}

                {(isActive || isComplete) && khitma?.schedule?.length > 0 && (
                    <>
                        {isActive && currentWird && (
                            <>
                        <section className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-8 shadow-sm space-y-6">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <p className="font-arabic text-sm text-[var(--color-text-tertiary)]">التقدم المباشر</p>
                                    <h2 className="font-arabic font-black text-2xl sm:text-3xl text-[var(--color-text-primary)]">
                                        {progress.pagesRead} <span className="text-lg font-bold text-[var(--color-text-secondary)]">/ {progress.totalPages} صفحة</span>
                                    </h2>
                                </div>
                                <span className="font-ui font-black text-3xl text-[var(--color-accent)]">{progress.percentage}%</span>
                            </div>
                            <ProgressBar value={progress.percentage} />
                            <div className="grid grid-cols-2 gap-3 text-center">
                                <Metric label="آخر صفحة زرتها" value={khitma.lastReadPage || currentWird.startPage} />
                                <Metric label="الصفحات المتبقية" value={progress.totalPages - progress.pagesRead} />
                            </div>
                        </section>

                        <section className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-8 shadow-sm space-y-6">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <p className="font-arabic text-sm font-bold text-[var(--color-text-tertiary)]">الورد المحدد</p>
                                    <h3 className="font-arabic font-black text-2xl text-[var(--color-text-primary)]">الورد {currentWird.day}</h3>
                                </div>
                                <div className="text-left font-ui font-black text-xl text-[var(--color-accent)]">{currentWirdPagesRead}/{currentWird.pagesCount}</div>
                            </div>

                            <div className="flex items-center justify-between font-arabic text-sm text-[var(--color-text-secondary)]">
                                <span>صفحة {currentWird.startPage} — {currentWird.endPage}</span>
                                <span>{currentRangeProgress}%</span>
                            </div>
                            <ProgressBar value={currentRangeProgress} />

                            <button
                                onClick={handleReadWird}
                                className="w-full py-4 bg-[var(--color-text-primary)] text-[var(--color-bg-primary)] rounded-2xl font-arabic font-black text-lg active:scale-95 transition-all flex items-center justify-center gap-3"
                            >
                                <BookOpen size={21} />
                                اقرأ الورد في المصحف
                            </button>
                            <button
                                onClick={handleMarkCompleted}
                                className="w-full py-3 bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20 rounded-2xl font-arabic font-bold active:scale-95 transition-all flex items-center justify-center gap-2"
                            >
                                <CheckCircle2 size={19} />
                                سجّلت قراءة هذا الورد على الورق
                            </button>
                            <p className="text-center text-xs font-arabic text-[var(--color-text-tertiary)]">تُحتسب صفحات المصحف تلقائياً عند فتحها، ويمكنك تسجيل الورد يدوياً إذا قرأته في مصحف ورقي.</p>
                        </section>
                            </>
                        )}

                        <section className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-7 shadow-sm">
                            <button
                                onClick={() => setShowActivity((visible) => !visible)}
                                className="w-full flex items-center justify-between text-right"
                            >
                                <span className="flex items-center gap-2 font-arabic font-black text-lg text-[var(--color-text-primary)]">
                                    <Clock3 size={19} className="text-[var(--color-accent)]" /> سجل القراءة
                                </span>
                                {showActivity ? <ChevronUp size={19} /> : <ChevronDown size={19} />}
                            </button>
                            {showActivity && (
                                recentActivity.length ? (
                                    <ol className="mt-5 space-y-3">
                                        {recentActivity.map((activity, index) => (
                                            <li key={`${activity.at}-${activity.type}-${index}`} className="flex items-center justify-between gap-4 border-b border-[var(--color-border)] pb-3 last:border-0 last:pb-0">
                                                <span className="font-arabic text-sm text-[var(--color-text-secondary)]">{formatActivityLabel(activity)}</span>
                                                <time className="shrink-0 font-ui text-xs text-[var(--color-text-tertiary)]">{formatActivityTime(activity.at)}</time>
                                            </li>
                                        ))}
                                    </ol>
                                ) : (
                                    <p className="mt-4 font-arabic text-sm text-[var(--color-text-tertiary)]">ستظهر هنا الصفحات التي تفتحها في المصحف.</p>
                                )
                            )}
                        </section>

                        <section className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-7 shadow-sm">
                            <button
                                onClick={() => setShowSchedule((visible) => !visible)}
                                className="w-full flex items-center justify-between text-right"
                            >
                                <span className="font-arabic font-black text-lg text-[var(--color-text-primary)]">سجل الأوراد والصفحات</span>
                                {showSchedule ? <ChevronUp size={19} /> : <ChevronDown size={19} />}
                            </button>
                            {showSchedule && (
                                <ol className="mt-5 max-h-[420px] overflow-y-auto space-y-2">
                                    {khitma.schedule.map((wird, index) => {
                                        const pagesRead = getWirdReadCount(khitma, wird);
                                        const isCurrent = index === activeDayIndex;
                                        return (
                                            <li key={wird.day} className={`flex items-center justify-between gap-3 rounded-xl px-3 py-3 ${isCurrent ? 'bg-[var(--color-accent)]/10' : 'bg-[var(--color-bg-tertiary)]/60'}`}>
                                                <div>
                                                    <p className="font-arabic font-bold text-sm text-[var(--color-text-primary)]">الورد {wird.day} · ص {wird.startPage}–{wird.endPage}</p>
                                                    <p className="font-arabic text-xs text-[var(--color-text-tertiary)]">
                                                        {pagesRead} من {wird.pagesCount} صفحة
                                                        {wird.completedAt ? ` · ${formatActivityTime(wird.completedAt)}` : ''}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className={`font-arabic text-xs font-bold ${wird.isCompleted ? 'text-[var(--color-accent)]' : 'text-[var(--color-text-tertiary)]'}`}>
                                                        {wird.isCompleted ? 'مكتمل' : `${Math.round((pagesRead / Math.max(1, wird.pagesCount)) * 100)}%`}
                                                    </span>
                                                    {!wird.isCompleted && (
                                                        <button
                                                            onClick={() => handleSelectWird(index)}
                                                            className="rounded-lg bg-[var(--color-accent)]/10 px-3 py-1.5 font-arabic text-xs font-bold text-[var(--color-accent)]"
                                                        >
                                                            اقرأه
                                                        </button>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ol>
                            )}
                        </section>

                        {isActive && (
                            <button
                                onClick={handleRestart}
                                className="mx-auto flex items-center gap-2 rounded-xl border border-dashed border-[var(--color-error)]/30 px-5 py-3 font-arabic text-sm font-bold text-[var(--color-error)] hover:bg-[var(--color-error)]/10 transition-all"
                            >
                                <RotateCcw size={16} /> تعديل الخطة أو إعادة ضبطها
                            </button>
                        )}
                    </>
                )}
            </main>
        </div>
    );
};

const ProgressBar = ({ value }) => (
    <div
        className="h-3 w-full overflow-hidden rounded-full bg-[var(--color-bg-tertiary)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label="نسبة تقدم الختمة"
    >
        <div className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-500" style={{ width: `${value}%` }} />
    </div>
);

const Metric = ({ label, value }) => (
    <div className="rounded-2xl bg-[var(--color-bg-tertiary)] p-3">
        <p className="font-arabic text-xs text-[var(--color-text-tertiary)]">{label}</p>
        <p className="mt-1 font-ui font-black text-lg text-[var(--color-text-primary)]">{value}</p>
    </div>
);

export default KhitmaPage;

import { generateKhitmaSchedule } from './quran-utils.js';

export const TOTAL_QURAN_PAGES = 604;
export const KHITMA_STATE_VERSION = 2;
const MAX_RECENT_ACTIVITY = 40;

const isValidPage = (page) => Number.isInteger(page) && page >= 1 && page <= TOTAL_QURAN_PAGES;

const normalizePage = (page, fallback = 1) => {
    const parsed = Number.parseInt(page, 10);
    return Number.isInteger(parsed) ? Math.max(1, Math.min(TOTAL_QURAN_PAGES, parsed)) : fallback;
};

const localDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const getWirdPages = (wird) => {
    if (!wird) return [];
    const startPage = normalizePage(wird.startPage);
    const count = Math.max(0, Math.min(TOTAL_QURAN_PAGES, Number(wird.pagesCount) || 0));
    return Array.from({ length: count }, (_, index) => ((startPage - 1 + index) % TOTAL_QURAN_PAGES) + 1);
};

export const getWirdReadCount = (khitma, wird) => {
    if (!wird) return 0;
    const readPages = new Set(Array.isArray(khitma?.readPages) ? khitma.readPages : []);
    return getWirdPages(wird).filter((page) => readPages.has(page)).length;
};

export const getKhitmaProgress = (khitma) => {
    const readPages = Array.isArray(khitma?.readPages) ? khitma.readPages : [];
    const pagesRead = new Set(readPages.filter(isValidPage)).size;
    return {
        pagesRead,
        totalPages: TOTAL_QURAN_PAGES,
        percentage: Number(((pagesRead / TOTAL_QURAN_PAGES) * 100).toFixed(1)),
        isComplete: pagesRead === TOTAL_QURAN_PAGES,
    };
};

const updateScheduleProgress = (schedule, readPages, timestamp) => schedule.map((wird) => {
    if (wird.isCompleted) return wird;
    const pages = getWirdPages(wird);
    const isCompleted = pages.length > 0 && pages.every((page) => readPages.has(page));
    return isCompleted ? { ...wird, isCompleted: true, completedAt: timestamp } : wird;
});

const getCurrentDayIndex = (schedule) => {
    const nextDay = schedule.findIndex((wird) => !wird.isCompleted);
    return nextDay >= 0 ? nextDay : Math.max(0, schedule.length - 1);
};

const addCompletionMetadata = (state, schedule, readPages, timestamp) => {
    const isComplete = readPages.size === TOTAL_QURAN_PAGES;
    const justCompleted = isComplete && !state.completedAt;
    const currentDayIndex = getCurrentDayIndex(schedule);
    const selectedDayIndex = Number.isInteger(state.activeDayIndex) ? state.activeDayIndex : currentDayIndex;
    const activeDayIndex = schedule[selectedDayIndex] && !schedule[selectedDayIndex].isCompleted
        ? selectedDayIndex
        : currentDayIndex;
    return {
        ...state,
        schedule,
        currentDayIndex,
        activeDayIndex,
        completedAt: isComplete ? (state.completedAt || timestamp) : null,
        completedKhitmas: (Number(state.completedKhitmas) || 0) + (justCompleted ? 1 : 0),
    };
};

export const createKhitmaState = ({ days = 30, startPage = 1 } = {}, completedKhitmas = 0, now = new Date()) => {
    const normalizedDays = Math.max(1, Math.min(TOTAL_QURAN_PAGES, Number.parseInt(days, 10) || 30));
    const normalizedStartPage = normalizePage(startPage);
    const timestamp = now.toISOString();

    return {
        schemaVersion: KHITMA_STATE_VERSION,
        isStarted: true,
        isCompleted: false,
        mode: 'pages',
        days: normalizedDays,
        startPage: normalizedStartPage,
        schedule: generateKhitmaSchedule(normalizedDays, normalizedStartPage),
        currentDayIndex: 0,
        activeDayIndex: 0,
        readPages: [],
        pageReadAt: {},
        recentActivity: [{ type: 'khitma_started', at: timestamp, page: normalizedStartPage }],
        lastReadPage: null,
        lastReadAt: null,
        startDate: localDateKey(now),
        startedAt: timestamp,
        completedAt: null,
        completedKhitmas: Number(completedKhitmas) || 0,
    };
};

export const recordKhitmaPage = (state, page, now = new Date()) => {
    if (!state?.isStarted || !isValidPage(page)) return state;

    const timestamp = now.toISOString();
    const readPages = new Set(Array.isArray(state.readPages) ? state.readPages.filter(isValidPage) : []);
    readPages.add(page);
    const pageReadAt = { ...(state.pageReadAt || {}), [page]: state.pageReadAt?.[page] || timestamp };
    const schedule = updateScheduleProgress(state.schedule || [], readPages, timestamp);
    const recentActivity = [
        ...(Array.isArray(state.recentActivity) ? state.recentActivity : []),
        { type: 'page_viewed', page, at: timestamp },
        ...schedule
            .filter((wird, index) => wird.isCompleted && !state.schedule?.[index]?.isCompleted)
            .map((wird) => ({ type: 'wird_auto_completed', day: wird.day, at: timestamp })),
    ].slice(-MAX_RECENT_ACTIVITY);
    const pageScheduleIndex = schedule.findIndex((wird) => getWirdPages(wird).includes(page));
    const updated = addCompletionMetadata({
        ...state,
        schemaVersion: KHITMA_STATE_VERSION,
        readPages: [...readPages].sort((a, b) => a - b),
        pageReadAt,
        recentActivity,
        lastReadPage: page,
        lastReadAt: timestamp,
        activeDayIndex: pageScheduleIndex >= 0 ? pageScheduleIndex : state.activeDayIndex,
        isCompleted: readPages.size === TOTAL_QURAN_PAGES,
    }, schedule, readPages, timestamp);

    return updated;
};

export const completeKhitmaWird = (state, dayIndex = state?.activeDayIndex ?? state?.currentDayIndex, now = new Date()) => {
    if (!state?.isStarted || !Array.isArray(state.schedule) || !Number.isInteger(dayIndex)) return state;
    const wird = state.schedule[dayIndex];
    if (!wird || wird.isCompleted) return state;

    const timestamp = now.toISOString();
    const pages = getWirdPages(wird);
    const readPages = new Set(Array.isArray(state.readPages) ? state.readPages.filter(isValidPage) : []);
    const pageReadAt = { ...(state.pageReadAt || {}) };
    pages.forEach((page) => {
        readPages.add(page);
        pageReadAt[page] ||= timestamp;
    });

    const schedule = updateScheduleProgress(state.schedule, readPages, timestamp);
    const recentActivity = [
        ...(Array.isArray(state.recentActivity) ? state.recentActivity : []),
        ...schedule
            .filter((item, index) => item.isCompleted && !state.schedule[index]?.isCompleted)
            .map((item) => ({
                type: 'wird_completed',
                day: item.day,
                startPage: item.startPage,
                endPage: item.endPage,
                source: item.day === wird.day ? 'manual' : 'tracked',
                at: timestamp,
            })),
    ].slice(-MAX_RECENT_ACTIVITY);
    const updated = addCompletionMetadata({
        ...state,
        schemaVersion: KHITMA_STATE_VERSION,
        readPages: [...readPages].sort((a, b) => a - b),
        pageReadAt,
        recentActivity,
        isCompleted: readPages.size === TOTAL_QURAN_PAGES,
    }, schedule, readPages, timestamp);

    return updated;
};

export const normalizeKhitmaState = (state) => {
    if (!state || typeof state !== 'object') return null;

    if (state.schemaVersion >= KHITMA_STATE_VERSION) {
        const readPages = [...new Set((Array.isArray(state.readPages) ? state.readPages : []).map(Number).filter(isValidPage))].sort((a, b) => a - b);
        const savedSchedule = Array.isArray(state.schedule) ? state.schedule : [];
        const schedule = updateScheduleProgress(
            savedSchedule,
            new Set(readPages),
            state.lastReadAt || state.completedAt || new Date().toISOString()
        );
        const progressComplete = readPages.length === TOTAL_QURAN_PAGES;
        const currentDayIndex = schedule.length ? Math.min(getCurrentDayIndex(schedule), schedule.length - 1) : 0;
        const storedActiveDayIndex = Number.isInteger(state.activeDayIndex) ? state.activeDayIndex : currentDayIndex;
        const activeDayIndex = schedule[storedActiveDayIndex] && !schedule[storedActiveDayIndex].isCompleted
            ? storedActiveDayIndex
            : currentDayIndex;
        return {
            ...state,
            schemaVersion: KHITMA_STATE_VERSION,
            readPages,
            pageReadAt: state.pageReadAt || {},
            recentActivity: (Array.isArray(state.recentActivity) ? state.recentActivity : []).slice(-MAX_RECENT_ACTIVITY),
            isCompleted: progressComplete,
            completedAt: progressComplete ? (state.completedAt || new Date().toISOString()) : null,
            completedKhitmas: Number(state.completedKhitmas) || 0,
            currentDayIndex,
            activeDayIndex,
        };
    }

    const schedule = Array.isArray(state.schedule) ? state.schedule : [];
    const readPages = new Set();
    const pageReadAt = {};

    schedule.forEach((wird) => {
        if (!wird.isCompleted) return;
        const completedAt = wird.completedAt || state.startedAt || null;
        getWirdPages(wird).forEach((page) => {
            readPages.add(page);
            if (completedAt) pageReadAt[page] = completedAt;
        });
    });

    const lastReadPage = Number(state.lastReadPage);
    if (isValidPage(lastReadPage)) {
        readPages.add(lastReadPage);
        pageReadAt[lastReadPage] = state.lastReadAt || state.startedAt || new Date().toISOString();
    }

    const normalizedSchedule = schedule.map((wird) => ({
        ...wird,
        pagesCount: Math.max(0, Number(wird.pagesCount) || 0),
        isCompleted: Boolean(wird.isCompleted),
        completedAt: wird.completedAt || null,
    }));
    const readPageList = [...readPages].sort((a, b) => a - b);
    const legacyComplete = readPageList.length === TOTAL_QURAN_PAGES;
    const recentActivity = normalizedSchedule
        .filter((wird) => wird.isCompleted)
        .map((wird) => ({
            type: 'wird_completed',
            day: wird.day,
            startPage: wird.startPage,
            endPage: wird.endPage,
            source: 'tracked',
            at: wird.completedAt || state.startedAt || new Date().toISOString(),
        }));
    if (isValidPage(lastReadPage)) {
        recentActivity.push({
            type: 'page_viewed',
            page: lastReadPage,
            at: state.lastReadAt || state.startedAt || new Date().toISOString(),
        });
    }
    const completionTimestamp = state.completedAt
        || (legacyComplete ? normalizedSchedule.filter((wird) => wird.completedAt).at(-1)?.completedAt || new Date().toISOString() : null);

    return {
        ...state,
        schemaVersion: KHITMA_STATE_VERSION,
        mode: state.mode || 'pages',
        days: Math.max(1, Math.min(TOTAL_QURAN_PAGES, Number(state.days) || normalizedSchedule.length || 30)),
        startPage: normalizePage(state.startPage || normalizedSchedule[0]?.startPage),
        schedule: normalizedSchedule,
        currentDayIndex: getCurrentDayIndex(normalizedSchedule),
        readPages: readPageList,
        pageReadAt,
        recentActivity: recentActivity.slice(-MAX_RECENT_ACTIVITY),
        lastReadPage: isValidPage(lastReadPage) ? lastReadPage : null,
        lastReadAt: state.lastReadAt || null,
        completedAt: completionTimestamp,
        completedKhitmas: (Number(state.completedKhitmas) || 0) + (legacyComplete && !state.completedAt ? 1 : 0),
        activeDayIndex: getCurrentDayIndex(normalizedSchedule),
        isCompleted: legacyComplete,
    };
};

export const getKhitmaStreak = (state, now = new Date()) => {
    const completedDays = new Set(
        (state?.schedule || [])
            .filter((wird) => wird.isCompleted && wird.completedAt)
            .map((wird) => localDateKey(new Date(wird.completedAt)))
    );
    if (!completedDays.size) return 0;

    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!completedDays.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (completedDays.has(localDateKey(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
};

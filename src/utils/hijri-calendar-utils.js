import { getDateKeyInTimeZone, getDatePartsInTimeZone } from './time-utils.js';
import { getHijriDateParts } from './hijri-utils.js';

export const FASTING_LOG_KEY = 'ramadan-fasting-log';

const makeCalendarDate = ({ year, month, day }) => new Date(Date.UTC(year, month - 1, day, 12));

const addCalendarDays = (date, days) => {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
};

const getMonthIdentity = (date, adjustment, timeZone) => {
    const parts = getHijriDateParts(adjustment, date, timeZone);
    return `${parts.year}-${parts.monthNumeric}`;
};

export const getHijriMonthStart = (date = new Date(), adjustment, timeZone) => {
    const civilDate = makeCalendarDate(getDatePartsInTimeZone(date, timeZone));
    const monthIdentity = getMonthIdentity(civilDate, adjustment, timeZone);
    let monthStart = civilDate;

    for (let offset = 1; offset <= 31; offset += 1) {
        const previousDate = addCalendarDays(civilDate, -offset);
        if (getMonthIdentity(previousDate, adjustment, timeZone) !== monthIdentity) break;
        monthStart = previousDate;
    }

    return monthStart;
};

export const getHijriMonthDates = (monthStart, adjustment, timeZone) => {
    const monthIdentity = getMonthIdentity(monthStart, adjustment, timeZone);
    const weekdayIndexes = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dates = [];

    for (let offset = 0; offset < 31; offset += 1) {
        const date = addCalendarDays(monthStart, offset);
        const hijri = getHijriDateParts(adjustment, date, timeZone);
        if (`${hijri.year}-${hijri.monthNumeric}` !== monthIdentity) break;

        const weekday = new Intl.DateTimeFormat('en-US', {
            weekday: 'short',
            timeZone,
        }).format(date);

        dates.push({
            date,
            dateKey: getDateKeyInTimeZone(date, timeZone),
            hijri,
            weekday: weekdayIndexes.indexOf(weekday),
        });
    }

    return dates;
};

export const shiftHijriMonth = (monthStart, direction, adjustment, timeZone) => {
    const anchor = addCalendarDays(monthStart, direction > 0 ? 35 : -1);
    return getHijriMonthStart(anchor, adjustment, timeZone);
};

export const getFastingObservances = ({ hijri, weekday }) => {
    const { dayNumeric: day, monthNumeric: month } = hijri;
    const isRamadan = month === 9;
    const prohibitedFastingDates = (month === 10 && day === 1)
        || (month === 12 && day >= 10 && day <= 13);
    const labels = [];

    if (isRamadan) labels.push('رمضان');
    if (month === 1 && day === 10) labels.push('عاشوراء');
    if (month === 12 && day === 9) labels.push('يوم عرفة');

    if (!isRamadan && !prohibitedFastingDates) {
        if (weekday === 1 || weekday === 4) labels.push('الاثنين والخميس');
        if (day >= 13 && day <= 15) labels.push('الأيام البيض');
    }

    return { labels, isSuggested: labels.length > 0, isRamadan, prohibitedFastingDates };
};

/**
 * Compute how many days remain until 1 Ramadan (month 9).
 * Returns 0 if already in Ramadan.
 */
export const getDaysUntilRamadan = (date = new Date(), adjustment, timeZone) => {
    const civilDate = makeCalendarDate(getDatePartsInTimeZone(date, timeZone));
    const current = getHijriDateParts(adjustment, civilDate, timeZone);

    if (current.monthNumeric === 9) {
        return { daysUntil: 0, ramadanYear: current.year };
    }

    for (let offset = 1; offset <= 360; offset += 1) {
        const candidate = addCalendarDays(civilDate, offset);
        const parts = getHijriDateParts(adjustment, candidate, timeZone);
        if (parts.monthNumeric === 9) {
            return { daysUntil: offset, ramadanYear: parts.year };
        }
    }

    return { daysUntil: null, ramadanYear: current.year };
};

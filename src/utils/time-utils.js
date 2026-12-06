const localClockParts = (date) => ({
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
});

export const getClockPartsInTimeZone = (date = new Date(), timeZone) => {
    if (!timeZone) return localClockParts(date);

    try {
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23',
        }).formatToParts(date);
        const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
        return {
            hour: Number(values.hour),
            minute: Number(values.minute),
            second: Number(values.second),
        };
    } catch {
        return localClockParts(date);
    }
};

export const getDatePartsInTimeZone = (date = new Date(), timeZone) => {
    if (!timeZone) {
        return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
    }

    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(date);
        const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
        return { year: Number(values.year), month: Number(values.month), day: Number(values.day) };
    } catch {
        return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
    }
};

export const getDateKeyInTimeZone = (date = new Date(), timeZone) => {
    const { year, month, day } = getDatePartsInTimeZone(date, timeZone);
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

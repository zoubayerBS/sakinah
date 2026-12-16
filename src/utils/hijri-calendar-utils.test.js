import { describe, it, expect } from 'vitest';
import {
    getDaysUntilRamadan,
    getFastingObservances,
    getHijriMonthDates,
    getHijriMonthStart,
    shiftHijriMonth
} from './hijri-calendar-utils.js';

describe('Hijri Calendar & Fasting Utilities', () => {
    it('builds a full 29 or 30 day Hijri month starting from day 1', () => {
        const referenceDate = new Date(Date.UTC(2026, 11, 13, 12));
        const monthStart = getHijriMonthStart(referenceDate, 0, 'Africa/Tunis');
        const dates = getHijriMonthDates(monthStart, 0, 'Africa/Tunis');

        expect(dates.length).toBeGreaterThanOrEqual(29);
        expect(dates.length).toBeLessThanOrEqual(30);
        expect(dates[0].hijri.dayNumeric).toBe(1);
    });

    it('shifts forward and backward between Hijri months cleanly', () => {
        const referenceDate = new Date(Date.UTC(2026, 11, 13, 12));
        const currentStart = getHijriMonthStart(referenceDate, 0, 'Africa/Tunis');
        const nextStart = shiftHijriMonth(currentStart, 1, 0, 'Africa/Tunis');
        const prevStart = shiftHijriMonth(nextStart, -1, 0, 'Africa/Tunis');

        const currentDates = getHijriMonthDates(currentStart, 0, 'Africa/Tunis');
        const nextDates = getHijriMonthDates(nextStart, 0, 'Africa/Tunis');
        const prevDates = getHijriMonthDates(prevStart, 0, 'Africa/Tunis');

        expect(nextDates[0].hijri.monthNumeric).not.toBe(currentDates[0].hijri.monthNumeric);
        expect(prevDates[0].hijri.monthNumeric).toBe(currentDates[0].hijri.monthNumeric);
    });

    it('identifies Ramadan, Ashura, Arafah, White Days, and Monday/Thursday observances', () => {
        expect(getFastingObservances({ hijri: { monthNumeric: 9, dayNumeric: 1 }, weekday: 1 })).toMatchObject({
            isRamadan: true,
            isSuggested: true,
            labels: ['رمضان']
        });

        expect(getFastingObservances({ hijri: { monthNumeric: 1, dayNumeric: 10 }, weekday: 3 })).toMatchObject({
            isRamadan: false,
            isSuggested: true,
            labels: ['عاشوراء']
        });

        expect(getFastingObservances({ hijri: { monthNumeric: 7, dayNumeric: 14 }, weekday: 1 })).toMatchObject({
            isRamadan: false,
            isSuggested: true,
            labels: ['الاثنين والخميس', 'الأيام البيض']
        });

        expect(getFastingObservances({ hijri: { monthNumeric: 10, dayNumeric: 1 }, weekday: 1 })).toMatchObject({
            prohibitedFastingDates: true,
            isSuggested: false,
            labels: []
        });
    });

    it('computes days remaining until 1 Ramadan', () => {
        const referenceDate = new Date(Date.UTC(2026, 11, 13, 12));
        const result = getDaysUntilRamadan(referenceDate, 0, 'Africa/Tunis');

        expect(result.daysUntil).toBeGreaterThan(0);
        expect(result.daysUntil).toBeLessThanOrEqual(360);
        expect(result.ramadanYear).toBeTruthy();
    });
});

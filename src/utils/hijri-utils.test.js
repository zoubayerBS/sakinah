import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    DEFAULT_HIJRI_ADJUSTMENT,
    HIJRI_ADJUSTMENT_EVENT,
    HIJRI_ADJUSTMENT_KEY,
    getHijriAdjustment,
    getHijriDateParts,
    normalizeHijriAdjustment,
    saveHijriAdjustment
} from './hijri-utils.js';

describe('Hijri Calendar Utilities', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('defaults Hijri adjustment to 0', () => {
        expect(DEFAULT_HIJRI_ADJUSTMENT).toBe(0);
        expect(getHijriAdjustment()).toBe(0);
    });

    it('clamps adjustment values between -2 and +2', () => {
        expect(normalizeHijriAdjustment(-5)).toBe(-2);
        expect(normalizeHijriAdjustment(5)).toBe(2);
        expect(normalizeHijriAdjustment('1')).toBe(1);
        expect(normalizeHijriAdjustment('invalid')).toBe(0);
    });

    it('shifts Hijri date by the specified day offset without mutating input date', () => {
        const referenceDate = new Date(2026, 11, 5, 12, 0, 0);
        const baseTime = referenceDate.getTime();

        const noOffset = getHijriDateParts(0, referenceDate);
        const minusOne = getHijriDateParts(-1, referenceDate);
        const plusOne = getHijriDateParts(1, referenceDate);

        expect(referenceDate.getTime()).toBe(baseTime);
        expect(noOffset.dayNumeric).not.toBe(minusOne.dayNumeric);
        expect(noOffset.dayNumeric).not.toBe(plusOne.dayNumeric);
    });

    it('persists adjustment to localStorage and dispatches change event', async () => {
        const listener = vi.fn();
        window.addEventListener(HIJRI_ADJUSTMENT_EVENT, listener);

        const saved = await saveHijriAdjustment(1);

        expect(saved).toBe(1);
        expect(localStorage.getItem(HIJRI_ADJUSTMENT_KEY)).toBe('1');
        expect(getHijriAdjustment()).toBe(1);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener.mock.calls[0][0].detail).toBe(1);

        window.removeEventListener(HIJRI_ADJUSTMENT_EVENT, listener);
    });
});

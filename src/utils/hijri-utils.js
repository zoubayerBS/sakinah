import { kvService } from '../services/db.js';
import { getDatePartsInTimeZone } from './time-utils.js';

export const HIJRI_ADJUSTMENT_KEY = 'hijri_adjustment';
export const HIJRI_ADJUSTMENT_EVENT = 'hijri-adjustment-changed';
export const DEFAULT_HIJRI_ADJUSTMENT = 0;
export const MIN_HIJRI_ADJUSTMENT = -2;
export const MAX_HIJRI_ADJUSTMENT = 2;

/**
 * Clamp and normalize a Hijri day adjustment value to an integer in [-2, 2].
 * @param {number|string} value
 * @returns {number}
 */
export const normalizeHijriAdjustment = (value) => {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) return DEFAULT_HIJRI_ADJUSTMENT;
    return Math.min(MAX_HIJRI_ADJUSTMENT, Math.max(MIN_HIJRI_ADJUSTMENT, parsed));
};

/**
 * Read the saved Hijri day adjustment synchronously from localStorage.
 * @returns {number}
 */
export const getHijriAdjustment = () => {
    try {
        const stored = localStorage.getItem(HIJRI_ADJUSTMENT_KEY);
        return stored !== null ? normalizeHijriAdjustment(stored) : DEFAULT_HIJRI_ADJUSTMENT;
    } catch {
        return DEFAULT_HIJRI_ADJUSTMENT;
    }
};

/**
 * Load the Hijri adjustment from IndexedDB (falling back to localStorage).
 * @returns {Promise<number>}
 */
export const loadHijriAdjustment = async () => {
    try {
        const dbValue = await kvService.get(HIJRI_ADJUSTMENT_KEY);
        if (dbValue !== null && dbValue !== undefined) {
            const normalized = normalizeHijriAdjustment(dbValue);
            localStorage.setItem(HIJRI_ADJUSTMENT_KEY, String(normalized));
            return normalized;
        }
    } catch {
        // Fallback to localStorage below
    }
    return getHijriAdjustment();
};

/**
 * Persist a new Hijri day adjustment and notify mounted listeners.
 * @param {number} value
 * @returns {Promise<number>}
 */
export const saveHijriAdjustment = async (value) => {
    const normalized = normalizeHijriAdjustment(value);
    try {
        localStorage.setItem(HIJRI_ADJUSTMENT_KEY, String(normalized));
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(HIJRI_ADJUSTMENT_EVENT, { detail: normalized }));
        }
        await kvService.set(HIJRI_ADJUSTMENT_KEY, normalized);
    } catch (error) {
        console.error('Error saving Hijri adjustment:', error);
    }
    return normalized;
};

/**
 * Compute Umm al-Qura Hijri date parts with an optional day offset.
 * @param {number} [adjustment] - Day adjustment (-2 to +2). Defaults to saved preference.
 * @param {Date} [baseDate] - Reference Gregorian date. Defaults to now.
 * @returns {{ day: string, dayNumeric: number, month: string, monthNumeric: number, year: string }}
 */
export const getHijriDateParts = (adjustment = getHijriAdjustment(), baseDate = new Date(), timeZone) => {
    const dateParts = getDatePartsInTimeZone(baseDate, timeZone);
    const targetDate = new Date(dateParts.year, dateParts.month - 1, dateParts.day, 12);
    targetDate.setDate(targetDate.getDate() + normalizeHijriAdjustment(adjustment));

    const day = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura-nu-latn', { day: 'numeric' }).format(targetDate);
    const month = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura', { month: 'long' }).format(targetDate);
    const year = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura-nu-latn', { year: 'numeric' })
        .format(targetDate)
        .replace(/\s*هـ$/, '');
    const monthNumeric = Number.parseInt(
        new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).format(targetDate),
        10
    );
    const dayNumeric = Number.parseInt(
        new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric' }).format(targetDate),
        10
    );

    return { day, dayNumeric, month, monthNumeric, year };
};

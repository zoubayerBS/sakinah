import { useState, useEffect, useCallback, useRef } from 'react';
import { kvService } from '../services/db.js';
import {
    HIJRI_ADJUSTMENT_EVENT,
    getHijriAdjustment,
    loadHijriAdjustment,
    normalizeHijriAdjustment,
    saveHijriAdjustment
} from '../utils/hijri-utils.js';
import { calculateTunisiaPrayerTimes, geocodeTunisiaCity } from '../utils/local-prayer-times.js';

const PRAYER_TIMES_CACHE_KEY = 'prayer-times-cache';
const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchWithRetry = async (url) => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            const response = await fetch(url);
            if (response.ok) return response;

            const error = new Error(`Aladhan request failed (HTTP ${response.status})`);
            error.status = response.status;
            if (!RETRYABLE_HTTP_STATUSES.has(response.status) || attempt === 2) throw error;

            const retryAfterSeconds = Number(response.headers.get('Retry-After'));
            const delay = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                ? Math.min(retryAfterSeconds * 1000, 4000)
                : 500 * (2 ** attempt);
            await wait(delay);
        } catch (error) {
            const canRetry = !error.status || RETRYABLE_HTTP_STATUSES.has(error.status);
            if (!canRetry || attempt === 2) throw error;
            await wait(500 * (2 ** attempt));
        }
    }

    throw new Error('Aladhan request failed');
};

const getCachedPrayerDataForToday = (locationKey) => {
    try {
        const cached = JSON.parse(localStorage.getItem(PRAYER_TIMES_CACHE_KEY) || 'null');
        const cachedDate = cached?.data?.date?.gregorian?.date;
        const timezone = cached?.data?.meta?.timezone;
        if (cached?.locationKey !== locationKey || !cachedDate || !timezone || !cached.data?.timings?.Fajr) {
            return null;
        }

        const dateParts = Object.fromEntries(
            new Intl.DateTimeFormat('en-GB', {
                timeZone: timezone,
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            }).formatToParts(new Date()).map(({ type, value }) => [type, value])
        );
        const today = `${dateParts.day}-${dateParts.month}-${dateParts.year}`;
        return cachedDate === today ? cached.data : null;
    } catch {
        return null;
    }
};

/**
 * Custom hook to fetch prayer times from Aladhan API.
 * City and Hijri day adjustment are persisted in IndexedDB (Dexie) via kvService.
 */
export const usePrayerTimes = (initialCity = 'Moknine', initialCountry = 'Tunisia', initialAdjustment = null) => {
    const [city, setCity] = useState(initialCity);
    const [country, setCountry] = useState(initialCountry);
    const [coordinates, setCoordinates] = useState(null);
    const [adjustment, setAdjustmentState] = useState(() =>
        initialAdjustment !== null ? normalizeHijriAdjustment(initialAdjustment) : getHijriAdjustment()
    );
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [initialized, setInitialized] = useState(false);
    const lastFetchKey = useRef(null);
    const requestSequence = useRef(0);
    const locationVersion = useRef(0);

    // Load saved city and Hijri adjustment from Dexie on mount
    useEffect(() => {
        const loadPreferences = async () => {
            const loadVersion = locationVersion.current;
            try {
                let savedLocation = await kvService.get('user-location');
                if (!savedLocation) {
                    try {
                        savedLocation = JSON.parse(localStorage.getItem('user-location') || 'null');
                    } catch {
                        savedLocation = null;
                    }
                }
                const savedCity = await kvService.get('user-city') || localStorage.getItem('user-city');
                const savedCountry = await kvService.get('user-country') || localStorage.getItem('user-country');
                const location = savedLocation && typeof savedLocation === 'object'
                    ? savedLocation
                    : { city: savedCity || initialCity, country: savedCountry || initialCountry };

                if (locationVersion.current === loadVersion) {
                    setCity(location.city || initialCity);
                    setCountry(location.country || initialCountry);
                    setCoordinates(
                        Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
                            ? { latitude: location.latitude, longitude: location.longitude }
                            : null
                    );
                }

                if (initialAdjustment === null) {
                    const savedAdjustment = await loadHijriAdjustment();
                    setAdjustmentState(savedAdjustment);
                }
            } catch (loadError) {
                console.warn('Could not load prayer preferences:', loadError);
            } finally {
                setInitialized(true);
            }
        };
        loadPreferences();
    }, [initialAdjustment, initialCity, initialCountry]);

    // Sync adjustment across mounted hook instances
    useEffect(() => {
        const handleAdjustmentChange = (event) => {
            setAdjustmentState(normalizeHijriAdjustment(event.detail));
        };
        window.addEventListener(HIJRI_ADJUSTMENT_EVENT, handleAdjustmentChange);
        return () => window.removeEventListener(HIJRI_ADJUSTMENT_EVENT, handleAdjustmentChange);
    }, []);

    const setAdjustment = async (nextValue) => {
        const normalized = await saveHijriAdjustment(nextValue);
        setAdjustmentState(normalized);
        return normalized;
    };

    const fetchPrayerTimes = useCallback(async (requestedLocation) => {
        locationVersion.current += 1;
        let nextLocation;
        if (typeof requestedLocation === 'string' && requestedLocation.trim()) {
            const parts = requestedLocation.split(',').map((part) => part.trim()).filter(Boolean);
            nextLocation = parts.length > 1
                ? { city: parts.slice(0, -1).join(', '), country: parts.at(-1), address: requestedLocation.trim() }
                : { city: requestedLocation.trim(), country };
        } else if (requestedLocation && typeof requestedLocation === 'object') {
            nextLocation = {
                city: requestedLocation.city || requestedLocation.name || city,
                country: requestedLocation.country || country,
                address: requestedLocation.address || null,
                latitude: requestedLocation.latitude,
                longitude: requestedLocation.longitude,
            };
        } else {
            nextLocation = { city, country, ...coordinates };
        }

        const hasCoordinates = Number.isFinite(nextLocation.latitude) && Number.isFinite(nextLocation.longitude);
        const nextCoordinates = hasCoordinates
            ? { latitude: nextLocation.latitude, longitude: nextLocation.longitude }
            : null;

        const normalizedCountry = nextLocation.country?.trim().toLocaleLowerCase();
        const isTunisia = ['tunisia', 'tunisie', 'تونس'].includes(normalizedCountry);
        const apiCountry = isTunisia ? 'Tunisia' : nextLocation.country;
        const addressParts = (nextLocation.address || [nextLocation.city, apiCountry].filter(Boolean).join(', '))
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean);
        if (isTunisia) {
            const hasCountry = addressParts.some((part) => ['tunisia', 'tunisie', 'تونس'].includes(part.toLocaleLowerCase()));
            if (hasCountry) addressParts[addressParts.length - 1] = apiCountry;
            else addressParts.push(apiCountry);
        }
        const queryAddress = addressParts.join(', ');
        const locationKey = `${[nextLocation.city, nextLocation.country].filter(Boolean).join(', ')}|${adjustment}`;
        const requestId = ++requestSequence.current;
        lastFetchKey.current = locationKey;
        setCity(nextLocation.city);
        setCountry(nextLocation.country);
        setCoordinates(nextCoordinates);
        setLoading(true);
        setError(null);
        const cachedData = getCachedPrayerDataForToday(locationKey);
        setData(cachedData);

        try {
            const locationValue = {
                city: nextLocation.city,
                country: nextLocation.country,
                address: queryAddress,
                ...(nextCoordinates || {}),
            };
            await Promise.all([
                kvService.set('user-location', locationValue),
                kvService.set('user-city', nextLocation.city),
                kvService.set('user-country', nextLocation.country),
            ]);
            localStorage.setItem('user-city', nextLocation.city);
            localStorage.setItem('user-country', nextLocation.country);
            localStorage.setItem('user-location', JSON.stringify(locationValue));
        } catch (storageError) {
            console.warn('Could not persist prayer location:', storageError);
        }

        try {
            const method = isTunisia ? 18 : 2;
            const addressParams = new URLSearchParams({ address: queryAddress, method: String(method), adjustment: String(adjustment) });
            let freshData;

            try {
                let response;
                try {
                    response = await fetchWithRetry(`https://api.aladhan.com/v1/timingsByAddress?${addressParams}`);
                } catch (addressError) {
                    const canFallbackToCity = Boolean(addressError.status)
                        && !RETRYABLE_HTTP_STATUSES.has(addressError.status)
                        && ![401, 403].includes(addressError.status)
                        && nextLocation.city
                        && apiCountry;
                    if (!canFallbackToCity) throw addressError;

                    // City timings can help when only Aladhan's address geocoder rejects the request.
                    const cityParams = new URLSearchParams({
                        city: nextLocation.city,
                        country: apiCountry,
                        method: String(method),
                        adjustment: String(adjustment),
                    });
                    response = await fetchWithRetry(`https://api.aladhan.com/v1/timingsByCity?${cityParams}`);
                }

                const result = await response.json();
                if (result.code !== 200 || !result.data) {
                    throw new Error(result.status || 'Unknown error');
                }
                freshData = result.data;
            } catch (apiError) {
                if (requestId !== requestSequence.current) return;
                if (cachedData) {
                    console.warn('Aladhan is unavailable; using same-day cached prayer times:', apiError);
                    freshData = cachedData;
                } else if (isTunisia) {
                    const resolvedCoordinates = nextCoordinates || await geocodeTunisiaCity(nextLocation.city, apiCountry);
                    if (requestId !== requestSequence.current) return;
                    freshData = calculateTunisiaPrayerTimes(resolvedCoordinates);
                    if (!nextCoordinates) {
                        setCoordinates(resolvedCoordinates);
                        const savedLocation = {
                            city: nextLocation.city,
                            country: nextLocation.country,
                            address: queryAddress,
                            ...resolvedCoordinates,
                        };
                        try {
                            await Promise.all([
                                kvService.set('user-location', savedLocation),
                                localStorage.setItem('user-location', JSON.stringify(savedLocation)),
                            ]);
                        } catch (storageError) {
                            console.warn('Could not persist prayer time coordinates:', storageError);
                        }
                    }
                } else {
                    throw apiError;
                }
            }

            if (requestId === requestSequence.current) {
                setData(freshData);
                setError(null);
                try {
                    localStorage.setItem(PRAYER_TIMES_CACHE_KEY, JSON.stringify({ locationKey, data: freshData }));
                } catch (cacheError) {
                    console.warn('Could not cache prayer times:', cacheError);
                }
            }
        } catch (err) {
            if (requestId === requestSequence.current) {
                console.warn('Could not load prayer times from Aladhan or local calculation:', err);
                setError(err.message);
            }
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }, [adjustment, city, country, coordinates]);

    // Fetch once city is loaded from DB
    useEffect(() => {
        if (!initialized) return;
        const locationKey = `${[city, country].filter(Boolean).join(', ')}|${adjustment}`;
        if (lastFetchKey.current !== locationKey) {
            fetchPrayerTimes({ city, country, ...coordinates });
        }
    }, [initialized, city, country, coordinates, adjustment, fetchPrayerTimes]);

    return {
        timings: data?.timings || null,
        date: data?.date || null,
        meta: data?.meta || null,
        loading,
        error,
        city,
        country,
        coordinates,
        adjustment,
        setAdjustment,
        fetchPrayerTimes
    };
};

import { useState, useEffect, useCallback, useRef } from 'react';
import { kvService } from '../services/db.js';
import {
    HIJRI_ADJUSTMENT_EVENT,
    getHijriAdjustment,
    loadHijriAdjustment,
    normalizeHijriAdjustment,
    saveHijriAdjustment
} from '../utils/hijri-utils.js';

/**
 * Custom hook to fetch prayer times from Aladhan API.
 * City and Hijri day adjustment are persisted in IndexedDB (Dexie) via kvService.
 */
export const usePrayerTimes = (initialCity = 'Moknine', initialCountry = 'Tunisia', initialAdjustment = null) => {
    const [city, setCity] = useState(initialCity);
    const [country, setCountry] = useState(initialCountry);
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
                const savedLocation = await kvService.get('user-location');
                const savedCity = await kvService.get('user-city') || localStorage.getItem('user-city');
                const savedCountry = await kvService.get('user-country') || localStorage.getItem('user-country');
                const location = savedLocation && typeof savedLocation === 'object'
                    ? savedLocation
                    : { city: savedCity || initialCity, country: savedCountry || initialCountry };

                if (locationVersion.current === loadVersion) {
                    setCity(location.city || initialCity);
                    setCountry(location.country || initialCountry);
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
            };
        } else {
            nextLocation = { city, country };
        }

        const queryAddress = nextLocation.address || [nextLocation.city, nextLocation.country].filter(Boolean).join(', ');
        const locationKey = `${[nextLocation.city, nextLocation.country].filter(Boolean).join(', ')}|${adjustment}`;
        const requestId = ++requestSequence.current;
        lastFetchKey.current = locationKey;
        setCity(nextLocation.city);
        setCountry(nextLocation.country);
        setLoading(true);
        setError(null);
        setData(null);

        try {
            const locationValue = {
                city: nextLocation.city,
                country: nextLocation.country,
                address: queryAddress,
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
            const isTunisia = nextLocation.country?.toLowerCase() === 'tunisia';
            const method = isTunisia ? 13 : 2;

            const response = await fetch(
                `https://api.aladhan.com/v1/timingsByAddress?address=${encodeURIComponent(queryAddress)}&method=${method}&adjustment=${adjustment}`
            );

            if (!response.ok) {
                throw new Error('Failed to fetch prayer times');
            }

            const result = await response.json();
            if (result.code === 200 && result.data) {
                if (requestId === requestSequence.current) setData(result.data);
            } else {
                throw new Error(result.status || 'Unknown error');
            }
        } catch (err) {
            if (requestId === requestSequence.current) setError(err.message);
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }, [adjustment, city, country]);

    // Fetch once city is loaded from DB
    useEffect(() => {
        if (!initialized) return;
        const locationKey = `${[city, country].filter(Boolean).join(', ')}|${adjustment}`;
        if (lastFetchKey.current !== locationKey) {
            fetchPrayerTimes({ city, country });
        }
    }, [initialized, city, country, adjustment, fetchPrayerTimes]);

    return {
        timings: data?.timings || null,
        date: data?.date || null,
        meta: data?.meta || null,
        loading,
        error,
        city,
        country,
        adjustment,
        setAdjustment,
        fetchPrayerTimes
    };
};

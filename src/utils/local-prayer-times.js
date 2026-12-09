import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';
import { getDatePartsInTimeZone } from './time-utils.js';

export const TUNISIA_TIME_ZONE = 'Africa/Tunis';

const formatTime = (date, timeZone) => {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new Error('Could not calculate a prayer time for this location');
    }

    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-GB', {
            timeZone,
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        }).formatToParts(date).map(({ type, value }) => [type, value])
    );
    return `${parts.hour}:${parts.minute}`;
};

/**
 * Calculate a same-day Tunisia schedule locally with the Tunisia method's
 * published 18° Fajr / 18° Isha angles.
 */
export const calculateTunisiaPrayerTimes = ({ latitude, longitude, date = new Date() }) => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        throw new Error('Coordinates are required to calculate prayer times');
    }

    const dateParts = getDatePartsInTimeZone(date, TUNISIA_TIME_ZONE);
    const calculationDate = new Date(dateParts.year, dateParts.month - 1, dateParts.day, 12);
    const parameters = CalculationMethod.Other();
    parameters.fajrAngle = 18;
    parameters.ishaAngle = 18;

    const times = new PrayerTimes(
        new Coordinates(latitude, longitude),
        calculationDate,
        parameters
    );
    const timings = {
        Imsak: formatTime(new Date(times.fajr.getTime() - 10 * 60 * 1000), TUNISIA_TIME_ZONE),
        Fajr: formatTime(times.fajr, TUNISIA_TIME_ZONE),
        Sunrise: formatTime(times.sunrise, TUNISIA_TIME_ZONE),
        Dhuhr: formatTime(times.dhuhr, TUNISIA_TIME_ZONE),
        Asr: formatTime(times.asr, TUNISIA_TIME_ZONE),
        Sunset: formatTime(times.sunset, TUNISIA_TIME_ZONE),
        Maghrib: formatTime(times.maghrib, TUNISIA_TIME_ZONE),
        Isha: formatTime(times.isha, TUNISIA_TIME_ZONE),
    };
    const day = String(dateParts.day).padStart(2, '0');
    const month = String(dateParts.month).padStart(2, '0');

    return {
        timings,
        date: {
            gregorian: {
                date: `${day}-${month}-${dateParts.year}`,
            },
        },
        meta: {
            timezone: TUNISIA_TIME_ZONE,
            method: { name: 'Tunisia (calcul local 18°/18°)' },
            source: 'local',
        },
    };
};

export const geocodeTunisiaCity = async (city, country) => {
    const params = new URLSearchParams({
        q: [city, country].filter(Boolean).join(', '),
        limit: '5',
    });
    const response = await fetch(`https://photon.komoot.io/api/?${params}`);
    if (!response.ok) throw new Error(`City lookup failed (HTTP ${response.status})`);

    const result = await response.json();
    const features = result.features || [];
    const feature = features.find((item) => {
        const featureCountry = item.properties?.country?.trim().toLocaleLowerCase();
        return ['tunisia', 'tunisie', 'تونس'].includes(featureCountry);
    }) || features[0];
    const [longitude, latitude] = feature?.geometry?.coordinates || [];

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        throw new Error(`Could not find coordinates for ${city}`);
    }

    const featureCountry = feature.properties?.country?.trim().toLocaleLowerCase();
    if (featureCountry && !['tunisia', 'tunisie', 'تونس'].includes(featureCountry)) {
        throw new Error(`Could not find ${city} in Tunisia`);
    }

    return { latitude, longitude };
};

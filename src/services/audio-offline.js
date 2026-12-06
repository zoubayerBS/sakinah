const AUDIO_CACHE_NAME = 'audio-cache';
const MAX_CACHED_AUDIO_FILES = 20;

export async function isAudioCached(url) {
    if (!url || !('caches' in window)) return false;
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const response = await cache.match(url);
    return response?.status === 200;
}

export async function cacheAudioForOffline(url) {
    if (!url) throw new Error('Audio URL is unavailable.');
    if (!('caches' in window)) throw new Error('Offline audio storage is unavailable.');

    const cache = await caches.open(AUDIO_CACHE_NAME);
    const existing = await cache.match(url);
    if (existing?.status === 200) return;

    // Fetch a complete CORS response. Streaming playback usually requests ranges,
    // which cannot populate the cache with the full audio file.
    const response = await fetch(url, { mode: 'cors', cache: 'no-store' });
    if (!response.ok || response.status !== 200 || response.type === 'opaque') {
        throw new Error('The audio server did not return a complete downloadable file.');
    }

    await cache.put(url, response);

    const cachedRequests = await cache.keys();
    const excess = cachedRequests.length - MAX_CACHED_AUDIO_FILES;
    if (excess > 0) {
        await Promise.all(cachedRequests.slice(0, excess).map((request) => cache.delete(request)));
    }
}

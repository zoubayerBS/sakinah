import React, { useState, useEffect, useCallback } from 'react';
import { PlayerHeader } from '../components/PlayerHeader.jsx';
import { SurahAudioPlayer } from '../components/SurahAudioPlayer.jsx';
import { ReciterSelector } from '../components/ReciterSelector.jsx';
import SurahPlaylist from '../components/SurahPlaylist.jsx';
import { useAudio } from '../context/AudioContext.jsx';
import { quranAPI } from '../services/quran-api.js';
import { saveLastRead, isBookmarked, toggleBookmark, getAudioState, getReciter } from '../utils/storage-utils.js';
import { cacheAudioForOffline, isAudioCached } from '../services/audio-offline.js';

const DEFAULT_SURAH = {
    number: 1,
    name: 'سورة الفاتحة',
    transliteration: 'Al-Fatihah',
    translation: 'The Opener',
    verses: 7,
    revelation: 'Meccan'
};

export function PlayerPage({ surah, onBack }) {
    // 1. Context & State
    const {
        currentReciter, setCurrentReciter,
        currentAyahNumber, playAyah, isPlaying,
        surahs, activeSurah, playFullSurah, currentAudioUrl
    } = useAudio();

    const [currentSurah, setCurrentSurah] = useState(() => surah || activeSurah || surahs[0] || DEFAULT_SURAH);

    const [error, setError] = useState(null);
    const [isAudioLoading, setIsAudioLoading] = useState(false);
    const [isSelectorOpen, setIsSelectorOpen] = useState(false);
    const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);

    // Track reciter changes to force reload
    const [reciterChangeTrigger, setReciterChangeTrigger] = useState(0);

    // Bookmark state
    const [bookmarked, setBookmarked] = useState(false);
    const [audioCached, setAudioCached] = useState(false);
    const [isDownloadingAudio, setIsDownloadingAudio] = useState(false);
    const [offlineAudioMessage, setOfflineAudioMessage] = useState('');

    useEffect(() => {
        let isActive = true;
        setAudioCached(false);
        setOfflineAudioMessage('');
        if (currentAudioUrl) {
            isAudioCached(currentAudioUrl)
                .then((cached) => { if (isActive) setAudioCached(cached); })
                .catch(() => { if (isActive) setAudioCached(false); });
        }
        return () => { isActive = false; };
    }, [currentAudioUrl]);

    const handleDownloadAudio = useCallback(async () => {
        if (!currentAudioUrl || isDownloadingAudio || audioCached) return;
        setIsDownloadingAudio(true);
        setOfflineAudioMessage('جاري حفظ التلاوة للاستماع دون إنترنت...');
        try {
            await cacheAudioForOffline(currentAudioUrl);
            setAudioCached(true);
            setOfflineAudioMessage('تم حفظ التلاوة للاستماع دون إنترنت.');
        } catch (downloadError) {
            console.error('Could not save audio for offline playback:', downloadError);
            setOfflineAudioMessage('تعذر حفظ التلاوة. تحقق من الاتصال أو دعم خادم الصوت للتنزيل.');
        } finally {
            setIsDownloadingAudio(false);
        }
    }, [currentAudioUrl, isDownloadingAudio, audioCached]);

    // 2. Event Handlers
    const handleReciterSelect = useCallback((reciter) => {
        console.log('handleReciterSelect called with:', reciter);
        setIsSelectorOpen(false);
        setCurrentReciter(reciter);
        // Increment trigger to force useEffect to run
        setReciterChangeTrigger(prev => prev + 1);
    }, [setCurrentReciter]);

    const handleToggleBookmark = useCallback(async () => {
        await toggleBookmark(currentSurah);
        const bookmarkedStatus = await isBookmarked(currentSurah.number);
        setBookmarked(bookmarkedStatus);
    }, [currentSurah]);

    const handleSurahSelect = useCallback(async (selectedSurah) => {
        setIsPlaylistOpen(false);
        setCurrentSurah(selectedSurah);
        setReciterChangeTrigger(prev => prev + 1);
    }, []);

    // 3. Effects
    // Synchronize local currentSurah with context activeSurah
    // This allows Next/Prev/Auto-play to update the UI
    useEffect(() => {
        if (activeSurah && (!currentSurah || activeSurah.number !== currentSurah.number)) {
            setCurrentSurah(activeSurah);
        }
    }, [activeSurah]);
    useEffect(() => {
        if (!currentSurah) return;

        // Skip fetch if this surah is already the active one in the context 
        // with existing audio data (internal playlist navigation handled it)
        const isInternalSwitch = activeSurah && activeSurah.number === currentSurah.number && activeSurah.reciter === currentReciter?.identifier;
        if (isInternalSwitch && !reciterChangeTrigger) {
            setIsAudioLoading(false);
            return;
        }

        let isCancelled = false;
        async function fetchAudio() {
            setIsAudioLoading(true);
            setError(null);
            try {
                let reciter = currentReciter;
                const reciterId = reciter?.identifier;
                if (!reciterId) {
                    let savedReciter = null;
                    try {
                        savedReciter = await getReciter();
                    } catch {
                        savedReciter = null;
                    }
                    const reciters = await quranAPI.getReciters();
                    if (!isCancelled && reciters && reciters.length > 0) {
                        if (savedReciter?.identifier) {
                            const match = reciters.find(r => String(r.identifier) === String(savedReciter.identifier));
                            if (match) {
                                const selectedMoshafId = savedReciter.selectedMoshafId || match.defaultMoshafId;
                                const selectedMoshaf = Array.isArray(match.moshaf)
                                    ? match.moshaf.find(m => String(m.id) === String(selectedMoshafId))
                                    : null;
                                reciter = {
                                    ...match,
                                    selectedMoshafId: selectedMoshaf?.id || selectedMoshafId || null,
                                    selectedMoshafLabel: savedReciter.selectedMoshafLabel || selectedMoshaf?.rewaya || selectedMoshaf?.name || null,
                                };
                            } else {
                                reciter = reciters[0];
                            }
                        } else {
                            reciter = reciters[0];
                        }
                        setCurrentReciter(reciter);
                        setReciterChangeTrigger(prev => prev + 1);
                        return;
                    }
                    if (!isCancelled) {
                        setError("No reciters available.");
                    }
                    return;
                }

                const data = await quranAPI.getSurahAudioData(
                    currentSurah.number,
                    reciterId,
                    reciter?.selectedMoshafId || reciter?.defaultMoshafId
                );

                // Check for saved position to resume
                let resumeTime = 0;
                try {
                    const savedAudio = await getAudioState();
                    if (savedAudio) {
                        const parsed = savedAudio; // Already parsed by storage-utils
                        if (String(parsed.surah.number) === String(currentSurah.number) &&
                            parsed.surah.reciter === reciterId) {
                            resumeTime = parsed.time;
                        }
                    }
                } catch (e) {
                    console.warn("Error parsing saved audio state:", e);
                }

                if (!isCancelled) {
                    if (data) {
                        playFullSurah(currentSurah, data, reciter, resumeTime);
                    } else {
                        setError("Failed to load audio recitation. Please check your connection.");
                    }
                }
            } catch (err) {
                console.error("Error fetching audio:", err);
                if (!isCancelled) {
                    const errorMessage = navigator.onLine
                        ? "An error occurred while loading the audio."
                        : "No internet connection. Please connect and try again.";
                    setError(errorMessage);
                }
            } finally {
                if (!isCancelled) {
                    setIsAudioLoading(false);
                    // Reset trigger if it was a force reload
                    if (reciterChangeTrigger > 0) setReciterChangeTrigger(0);
                }
            }
        }

        fetchAudio();
        return () => { isCancelled = true; };
    }, [currentSurah.number, currentReciter, reciterChangeTrigger, playFullSurah]);


    // Save Last Read & Check Bookmark
    useEffect(() => {
        const updateState = async () => {
            // Save as last read
            await saveLastRead({
                surahNumber: currentSurah.number,
                surahName: currentSurah.name,
                verseNumber: 1
            });

            const status = await isBookmarked(currentSurah.number);
            setBookmarked(status);
        };
        updateState();
    }, [currentSurah]);

    // Lock page scrolling while on the player (full-screen layout)
    useEffect(() => {
        const htmlStyle = document.documentElement.style;
        const bodyStyle = document.body.style;
        const prevHtmlOverflow = htmlStyle.overflow;
        const prevHtmlOverscroll = htmlStyle.overscrollBehavior;
        const prevBodyOverflow = bodyStyle.overflow;
        const prevBodyOverscroll = bodyStyle.overscrollBehavior;

        window.scrollTo({ top: 0, behavior: 'instant' });
        htmlStyle.overflow = 'hidden';
        htmlStyle.overscrollBehavior = 'none';
        bodyStyle.overflow = 'hidden';
        bodyStyle.overscrollBehavior = 'none';

        return () => {
            htmlStyle.overflow = prevHtmlOverflow;
            htmlStyle.overscrollBehavior = prevHtmlOverscroll;
            bodyStyle.overflow = prevBodyOverflow;
            bodyStyle.overscrollBehavior = prevBodyOverscroll;
        };
    }, []);

    return (
        // fixed inset-0 instead of h-screen: 100vh is shorter than the real screen
        // in an iOS PWA, which left a white band at the bottom.
        <div className="sakina-reader fixed inset-0 overflow-hidden overscroll-none bg-[var(--color-bg-primary)] flex flex-col">

            <PlayerHeader
                surah={currentSurah}
                onBack={onBack}
                reciterName={currentReciter.name}
                onChangeReciter={() => setIsSelectorOpen(true)}
                isBookmarked={bookmarked}
                onToggleBookmark={handleToggleBookmark}
                onTogglePlaylist={() => setIsPlaylistOpen(true)}
                onDownloadAudio={handleDownloadAudio}
                isAudioCached={audioCached}
                isDownloadingAudio={isDownloadingAudio}
                canDownloadAudio={Boolean(currentAudioUrl)}
            />

            {/* Bottom padding keeps the player controls above the floating bottom nav */}
            <div className="flex-1 flex flex-col items-center justify-center overflow-y-auto relative z-10 pb-[calc(env(safe-area-inset-bottom)+5.75rem)]">
                {offlineAudioMessage && (
                    <p role="status" aria-live="polite" className="px-4 py-2 text-center font-arabic text-xs text-[var(--color-text-secondary)]">
                        {offlineAudioMessage}
                    </p>
                )}
                {error ? (
                    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4">
                        <p className="text-red-500 font-medium text-lg">{error}</p>
                        <button
                            onClick={() => setReciterChangeTrigger(prev => prev + 1)}
                            className="px-6 py-2 bg-[var(--color-accent)] text-white rounded-full hover:opacity-90 transition-opacity"
                        >
                            Retry
                        </button>
                    </div>
                ) : (
                    <SurahAudioPlayer
                        surah={currentSurah}
                        reciterName={currentReciter.name}
                        isAudioLoading={isAudioLoading}
                    />
                )}
            </div>

            <SurahPlaylist
                isOpen={isPlaylistOpen}
                onClose={() => setIsPlaylistOpen(false)}
                surahs={surahs}
                currentSurah={currentSurah}
                onSurahSelect={handleSurahSelect}
            />

            <ReciterSelector
                isOpen={isSelectorOpen}
                onClose={() => setIsSelectorOpen(false)}
                selectedReciter={currentReciter.identifier}
                selectedMoshafId={currentReciter.selectedMoshafId || currentReciter.defaultMoshafId}
                onSelect={handleReciterSelect}
            />
        </div>
    );
}

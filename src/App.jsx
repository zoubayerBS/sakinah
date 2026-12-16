import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HomePage } from './pages/HomePage.jsx';
import { PlayerPage } from './pages/PlayerPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { PrayerTimesPage } from './pages/PrayerTimesPage.jsx';
import { KhitmaPage } from './pages/KhitmaPage.jsx';
import MushafPage from './pages/MushafPage.jsx';
import { AdhkarPage } from './pages/AdhkarPage.jsx';
import { HijriCalendarPage } from './pages/HijriCalendarPage.jsx';
import { OnboardingPage } from './pages/OnboardingPage.jsx';
import { NavigationBar } from './components/NavigationBar.jsx';
import { AudioProvider, useAudio } from './context/AudioContext.jsx';
import { MiniPlayer } from './components/MiniPlayer.jsx';
import { migrateToIndexedDB, getKhitmaState, saveKhitmaState, getTheme, saveTheme, saveReciter } from './utils/storage-utils.js';
import { DBStatusToast } from './components/DBStatusToast.jsx';
import { kvService } from './services/db.js';
import { usePrayerTimes } from './hooks/usePrayerTimes.js';
import { getClockPartsInTimeZone } from './utils/time-utils.js';
import { normalizeKhitmaState, recordKhitmaPage } from './utils/khitma-utils.js';

const AppContent = () => {
    const [currentPage, setCurrentPage] = useState('home');
    const [selectedSurah, setSelectedSurah] = useState(null);
    const [theme, setTheme] = useState('light');
    const [khitma, setKhitma] = useState(null);
    const khitmaRef = useRef(null);
    const [mushafStartPage, setMushafStartPage] = useState(null);
    const [autoNightMode, setAutoNightMode] = useState(false);
    const [preferencesLoaded, setPreferencesLoaded] = useState(false);
    const { setCurrentReciter } = useAudio();
    const prayerTimes = usePrayerTimes();
    const [showOnboarding, setShowOnboarding] = useState(() => {
        return !localStorage.getItem('onboarding-complete');
    });

    // Load all initial states from Dexie/IndexedDB
    useEffect(() => {
        const initializeApp = async () => {
            try {
                // 1. One-time migration if needed
                await migrateToIndexedDB();

                // 2. Load Theme
                const savedTheme = await getTheme();
                if (savedTheme) setTheme(savedTheme);

                // 3. Load Khitma
                const savedKhitma = normalizeKhitmaState(await getKhitmaState());
                khitmaRef.current = savedKhitma;
                setKhitma(savedKhitma);
                if (savedKhitma) await saveKhitmaState(savedKhitma);

                // 4. Load auto night mode preference
                const savedAutoNight = await kvService.get('autoNightMode');
                setAutoNightMode(Boolean(savedAutoNight));
            } catch (error) {
                console.error('Could not load saved app preferences:', error);
            } finally {
                setPreferencesLoaded(true);
            }
        };
        initializeApp();
    }, []);

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        if (preferencesLoaded) saveTheme(theme).catch((error) => console.error('Could not save theme:', error));
    }, [theme, preferencesLoaded]);

    // Persist auto night mode preference
    useEffect(() => {
        if (!preferencesLoaded) return;
        kvService.set('autoNightMode', autoNightMode).catch((error) => console.error('Could not save auto night mode:', error));
    }, [autoNightMode, preferencesLoaded]);

    // Auto night mode uses the already-loaded prayer times for the selected location.
    useEffect(() => {
        if (!autoNightMode || !prayerTimes.timings) return;

        const checkAndSwitch = () => {
            const toMinutes = (value) => {
                const [hours, minutes] = (value || '').split(' ')[0].split(':').map(Number);
                return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : null;
            };
            const maghribMins = toMinutes(prayerTimes.timings.Maghrib);
            const fajrMins = toMinutes(prayerTimes.timings.Fajr);
            if (maghribMins === null || fajrMins === null) return;

            const { hour, minute } = getClockPartsInTimeZone(new Date(), prayerTimes.meta?.timezone);
            const nowMins = hour * 60 + minute;
            setTheme(nowMins >= maghribMins || nowMins < fajrMins ? 'dark' : 'light');
        };

        checkAndSwitch();
        const interval = setInterval(checkAndSwitch, 60000);
        return () => clearInterval(interval);
    }, [autoNightMode, prayerTimes.timings, prayerTimes.meta?.timezone]);

    const handleOnboardingComplete = async (preferences = null) => {
        try {
            if (preferences?.city) {
                prayerTimes.fetchPrayerTimes({
                    city: preferences.city,
                    country: preferences.country || 'Tunisia',
                });
            }
            if (preferences?.reciter?.identifier) {
                await saveReciter(preferences.reciter);
                setCurrentReciter(preferences.reciter);
            }
        } catch (error) {
            console.error('Could not save onboarding preferences:', error);
        } finally {
            localStorage.setItem('onboarding-complete', 'true');
            setShowOnboarding(false);
        }
    };

    const handleUpdateKhitma = useCallback(async (nextStateOrUpdater) => {
        const currentState = khitmaRef.current;
        const nextState = typeof nextStateOrUpdater === 'function'
            ? nextStateOrUpdater(currentState)
            : nextStateOrUpdater;
        if (!nextState || nextState === currentState) return currentState;

        khitmaRef.current = nextState;
        setKhitma(nextState);
        try {
            await saveKhitmaState(nextState);
        } catch (error) {
            console.error('Could not save khitma progress:', error);
        }
        return nextState;
    }, []);

    const handleRecordKhitmaPage = useCallback((page) => {
        handleUpdateKhitma((currentState) => recordKhitmaPage(currentState, page));
    }, [handleUpdateKhitma]);

    const handleNavigate = (page, options = {}) => {
        if (page !== 'reading') {
            setSelectedSurah(null);
        }
        setMushafStartPage(page === 'mushaf' && Number.isInteger(options.page)
            ? Math.max(1, Math.min(604, options.page))
            : null);
        setCurrentPage(page);
        window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const handleSurahSelect = (surah) => {
        setSelectedSurah(surah);
        setCurrentPage('reading');
        window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const toggleTheme = () => {
        const themes = ['light', 'white', 'dark', 'damas', 'manuscript', 'royal'];
        const currentIndex = themes.indexOf(theme);
        const nextIndex = (currentIndex + 1) % themes.length;
        setTheme(themes[nextIndex]);
    };

    const handleSetTheme = (newTheme) => {
        setTheme(newTheme);
    };

    return (
        <div className="app-shell min-h-screen transition-colors duration-300 bg-[var(--color-bg-primary)]">
            {/* Onboarding */}
            {showOnboarding && (
                <OnboardingPage onComplete={handleOnboardingComplete} />
            )}

            {currentPage !== 'mushaf' && !showOnboarding && (
                <NavigationBar
                    currentPage={currentPage}
                    onNavigate={handleNavigate}
                />
            )}



            <main>
                {currentPage === 'home' && (
                    <HomePage
                        onNavigate={handleNavigate}
                        khitma={khitma}
                        onUpdateKhitma={handleUpdateKhitma}
                        prayerTimes={prayerTimes}
                    />
                )}

                {/* Other pages would go here */}

                {currentPage === 'reading' && (
                    <PlayerPage
                        surah={selectedSurah}
                        onBack={() => handleNavigate('home')}
                    />
                )}

                {currentPage === 'settings' && (
                    <SettingsPage
                        theme={theme}
                        toggleTheme={toggleTheme}
                        setTheme={handleSetTheme}
                        onBack={() => handleNavigate('home')}
                        autoNightMode={autoNightMode}
                        setAutoNightMode={setAutoNightMode}
                    />
                )}

                {currentPage === 'prayer' && (
                    <PrayerTimesPage
                        onBack={() => handleNavigate('home')}
                        prayerTimes={prayerTimes}
                    />
                )}

                {currentPage === 'calendar' && (
                    <HijriCalendarPage
                        onBack={() => handleNavigate('home')}
                        prayerTimes={prayerTimes}
                    />
                )}

                {currentPage === 'khitma' && (
                    <KhitmaPage
                        onBack={() => handleNavigate('home')}
                        onNavigate={handleNavigate}
                        khitma={khitma}
                        onUpdateKhitma={handleUpdateKhitma}
                    />
                )}

                {currentPage === 'adhkar' && (
                    <AdhkarPage
                        onBack={() => handleNavigate('home')}
                    />
                )}

                {currentPage === 'mushaf' && (
                    <MushafPage
                        onBack={() => handleNavigate('home')}
                        theme={theme}
                        setTheme={handleSetTheme}
                        khitma={khitma}
                        onUpdateKhitma={handleUpdateKhitma}
                        onRecordKhitmaPage={handleRecordKhitmaPage}
                        initialPage={mushafStartPage}
                    />
                )}
            </main>

            {/* PERSISTENT MINI PLAYER - Show on all pages except full reading view */}
            {currentPage !== 'reading' && (
                <MiniPlayer onOpen={() => handleNavigate('reading')} />
            )}

            <DBStatusToast />

            {/* Bottom spacer — not needed on full-screen pages (Mushaf / Player) */}
            {currentPage !== 'mushaf' && currentPage !== 'reading' && <div className="safe-bottom-spacer"></div>}
        </div>
    );
};

const App = () => (
    <AudioProvider>
        <AppContent />
    </AudioProvider>
);

export default App;

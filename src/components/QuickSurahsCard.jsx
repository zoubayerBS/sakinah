import React, { useState, useMemo } from 'react';
import { Headphones, Search, X, Play, Sparkles } from 'lucide-react';
import { tapLight } from '../utils/haptics.js';

const FEATURED_SURAH_NUMBERS = [18, 36, 55, 67, 1, 2];

const FALLBACK_FEATURED = [
    { number: 18, name: 'سورة الكهف', transliteration: 'Al-Kahf', verses: 110, revelation: 'Meccan' },
    { number: 36, name: 'سورة يس', transliteration: 'Ya-Sin', verses: 83, revelation: 'Meccan' },
    { number: 55, name: 'سورة الرحمن', transliteration: 'Ar-Rahman', verses: 78, revelation: 'Medinan' },
    { number: 67, name: 'سورة الملك', transliteration: 'Al-Mulk', verses: 30, revelation: 'Meccan' },
    { number: 1, name: 'سورة الفاتحة', transliteration: 'Al-Fatihah', verses: 7, revelation: 'Meccan' },
    { number: 2, name: 'سورة البقرة', transliteration: 'Al-Baqarah', verses: 286, revelation: 'Medinan' },
];

/**
 * Normalize Arabic text by removing tashkeel and unifying alef variants for search.
 * @param {string} text
 * @returns {string}
 */
const normalizeArabic = (text = '') =>
    text
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .toLowerCase();

export const QuickSurahsCard = ({ surahs = [], lastRead, activeSurah, isPlaying, onSurahSelect }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const isFriday = new Date().getDay() === 5;

    const resumeSurah = useMemo(() => {
        if (activeSurah) return activeSurah;
        if (!lastRead) return null;
        const matched = surahs.find((s) => s.number === lastRead.surahNumber);
        return matched || {
            number: lastRead.surahNumber,
            name: lastRead.surahName,
            transliteration: '',
            verses: null,
        };
    }, [activeSurah, lastRead, surahs]);

    const featuredSurahs = useMemo(() => {
        const order = isFriday ? [18, 1, 36, 55, 67, 2] : FEATURED_SURAH_NUMBERS;
        const source = surahs.length > 0 ? surahs : FALLBACK_FEATURED;
        return order
            .map((num) => source.find((s) => s.number === num))
            .filter(Boolean);
    }, [surahs, isFriday]);

    const searchResults = useMemo(() => {
        const q = searchQuery.trim();
        if (!q) return [];
        const normalizedQuery = normalizeArabic(q);
        const source = surahs.length > 0 ? surahs : FALLBACK_FEATURED;
        return source
            .filter((s) =>
                normalizeArabic(s.name).includes(normalizedQuery) ||
                (s.transliteration || '').toLowerCase().includes(q.toLowerCase()) ||
                String(s.number) === q
            )
            .slice(0, 6);
    }, [searchQuery, surahs]);

    const handleSelect = (surah) => {
        tapLight();
        onSurahSelect(surah);
    };

    return (
        <section
            className="sakina-quick-surahs bg-(--color-bg-secondary) border border-(--color-border) rounded-3xl p-4 sm:p-5 shadow-sm space-y-4"
            dir="rtl"
        >
            {/* Header + Resume Pill */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-(--color-accent)/10 text-(--color-accent) flex items-center justify-center shrink-0">
                        <Headphones size={16} />
                    </div>
                    <h2 className="font-arabic font-black text-base sm:text-lg text-(--color-text-primary) truncate">
                        الاستماع السريع
                    </h2>
                </div>
                {isFriday && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-(--color-highlight)/15 text-(--color-highlight) text-[10px] font-arabic font-bold shrink-0">
                        <Sparkles size={11} />
                        سنة الجمعة
                    </span>
                )}
            </div>

            {/* Resume Banner (if active or last read) */}
            {resumeSurah && (
                <button
                    onClick={() => handleSelect(resumeSurah)}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-(--color-bg-tertiary) border border-(--color-border) hover:border-(--color-accent) transition-all text-right group active:scale-[0.99]"
                >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-11 h-11 rounded-xl bg-(--color-accent)/12 text-(--color-accent) flex items-center justify-center shrink-0">
                            <span className="font-surah-name text-2xl leading-none">
                                {`surah${String(resumeSurah.number).padStart(3, '0')}`}
                            </span>
                        </div>
                        <div className="min-w-0 flex-1">
                            <span className="block text-[10px] font-arabic font-bold text-(--color-accent)">
                                {isPlaying && activeSurah ? 'قيد التشغيل الآن' : 'متابعة التلاوة'}
                            </span>
                            <p className="font-arabic font-black text-base text-(--color-text-primary) truncate">
                                {resumeSurah.name}
                            </p>
                        </div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-(--color-text-primary) text-(--color-bg-primary) flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Play size={15} fill="currentColor" className="translate-x-0.5" />
                    </div>
                </button>
            )}

            {/* Inline Quick Search */}
            <div className="relative">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-(--color-text-tertiary) pointer-events-none" size={16} />
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن سورة للاستماع..."
                    className="w-full bg-(--color-bg-tertiary) border border-(--color-border) focus:border-(--color-accent) rounded-2xl py-2.5 pr-10 pl-9 font-arabic text-sm text-(--color-text-primary) placeholder:text-(--color-text-tertiary) focus:outline-none transition-colors"
                />
                {searchQuery && (
                    <button
                        onClick={() => setSearchQuery('')}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-(--color-text-tertiary) hover:text-(--color-text-primary) p-0.5"
                        aria-label="مسح البحث"
                    >
                        <X size={15} />
                    </button>
                )}
            </div>

            {/* Search Results OR Featured Horizontal Strip */}
            {searchQuery.trim() ? (
                searchResults.length > 0 ? (
                    <div className="space-y-1.5">
                        {searchResults.map((surah) => (
                            <button
                                key={surah.number}
                                onClick={() => handleSelect(surah)}
                                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-(--color-bg-tertiary)/70 hover:bg-(--color-bg-tertiary) border border-transparent hover:border-(--color-accent)/30 transition-all text-right"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <span className="w-7 h-7 rounded-lg bg-(--color-bg-secondary) border border-(--color-border) font-ui font-black text-xs text-(--color-text-secondary) flex items-center justify-center shrink-0">
                                        {surah.number}
                                    </span>
                                    <span className="font-arabic font-bold text-sm text-(--color-text-primary) truncate">
                                        {surah.name}
                                    </span>
                                </div>
                                <span className="text-[11px] font-arabic text-(--color-text-tertiary) shrink-0">
                                    {surah.verses} آية
                                </span>
                            </button>
                        ))}
                    </div>
                ) : (
                    <p className="text-center py-3 font-arabic text-xs text-(--color-text-tertiary)">
                        لم يتم العثور على سورة مطابقة
                    </p>
                )
            ) : (
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" style={{ scrollbarWidth: 'none' }}>
                    {featuredSurahs.map((surah) => {
                        const highlightKahf = isFriday && surah.number === 18;
                        return (
                            <button
                                key={surah.number}
                                onClick={() => handleSelect(surah)}
                                className={`shrink-0 px-3.5 py-2 rounded-2xl border font-arabic font-bold text-xs transition-all active:scale-95 flex items-center gap-1.5 ${
                                    highlightKahf
                                        ? 'bg-(--color-accent)/12 border-(--color-accent)/40 text-(--color-accent)'
                                        : 'bg-(--color-bg-tertiary) border-(--color-border) text-(--color-text-primary) hover:border-(--color-accent)/50'
                                }`}
                            >
                                <span className="font-ui text-[10px] opacity-55">{surah.number}</span>
                                <span>{surah.name.replace(/^سورة\s+/, '')}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default QuickSurahsCard;

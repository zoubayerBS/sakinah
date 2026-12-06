import React from 'react';
import { ArrowLeft, Bookmark, Share2, Headphones, LayoutList, Download, Check, Loader2 } from 'lucide-react';

export const PlayerHeader = ({
    surah,
    onBack,
    reciterName,
    onChangeReciter,
    isBookmarked,
    onToggleBookmark,
    onTogglePlaylist,
    onDownloadAudio,
    isAudioCached,
    isDownloadingAudio,
    canDownloadAudio
}) => {
    return (
        <header className="sticky top-0 z-[var(--z-fixed)] w-full bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] px-3 sm:px-6 pb-3 sm:pb-4 safe-top-header shadow-[var(--shadow-sm)] transition-colors">
            <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-2 sm:gap-4" dir="rtl">

                {/* Right: Back & Info */}
                <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
                    <button
                        onClick={onBack}
                        className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]
                          hover:bg-[var(--color-accent)] hover:text-white transition-all group"
                    >
                        <ArrowLeft size={18} className="rotate-180 group-hover:scale-110 transition-transform" />
                    </button>

                    <div className="flex flex-col items-start min-w-0">
                        <h1 className="font-arabic font-bold text-lg sm:text-2xl text-[var(--color-text-primary)] leading-tight truncate max-w-full">
                            {surah.name}
                        </h1>
                        <span className="font-arabic text-[11px] sm:text-xs text-[var(--color-text-secondary)] mt-0.5 truncate max-w-full">
                            {surah.verses} آية • {surah.revelation === 'Meccan' ? 'مكية' : 'مدنية'}
                        </span>
                    </div>
                </div>

                {/* Center: Reciter Info */}
                <div className="hidden md:flex items-center gap-4 shrink-0">
                    <button
                        onClick={onChangeReciter}
                        className="flex items-center gap-3 px-6 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-full hover:border-[var(--color-accent)] transition-all group"
                    >
                        <Headphones className="w-5 h-5 text-[var(--color-accent)]" />
                        <span className="text-base font-medium text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)] leading-none">
                            {reciterName || 'اختر القارئ'}
                        </span>
                    </button>
                </div>

                {/* Left: Actions */}
                <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                    <button
                        onClick={onDownloadAudio}
                        disabled={!canDownloadAudio || isDownloadingAudio || isAudioCached}
                        aria-label={isAudioCached ? 'التلاوة محفوظة للاستماع دون إنترنت' : 'تحميل التلاوة للاستماع دون إنترنت'}
                        title={isAudioCached ? 'محفوظة دون إنترنت' : 'تحميل للاستماع دون إنترنت'}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] hover:border-[var(--color-accent)] disabled:opacity-60"
                    >
                        {isDownloadingAudio ? (
                            <Loader2 size={17} className="animate-spin text-[var(--color-accent)]" />
                        ) : isAudioCached ? (
                            <Check size={17} className="text-[var(--color-accent)]" />
                        ) : (
                            <Download size={17} className="text-[var(--color-text-secondary)]" />
                        )}
                    </button>
                    <button
                        onClick={onChangeReciter}
                        className="md:hidden w-9 h-9 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] hover:border-[var(--color-accent)]"
                    >
                        <Headphones size={17} className="text-[var(--color-accent)]" />
                    </button>
                    <button
                        onClick={onTogglePlaylist}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group"
                        title="قائمة السور"
                    >
                        <LayoutList size={17} className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-accent)] transition-colors" />
                    </button>
                    <button
                        onClick={onToggleBookmark}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group"
                    >
                        <Bookmark size={17} className={`transition-colors ${isBookmarked ? 'fill-[var(--color-accent)] text-[var(--color-accent)]' : 'text-[var(--color-text-secondary)] group-hover:text-[var(--color-accent)]'}`} />
                    </button>
                    <button className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group">
                        <Share2 size={17} className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-accent)] transition-colors" />
                    </button>
                </div>
            </div>
        </header>
    );
};


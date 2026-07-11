import { useState, useEffect } from 'react';
import { Card } from '../hooks/useFirestore';
import { RubyText } from './RubyText';
import { Icon } from './Icon';

interface FlashCardProps {
  card: Card;
  isLargeFont: boolean;
  onSpeak: (card: Card) => void;
  isSpeaking?: boolean;
}

export function FlashCard({ card, isLargeFont, onSpeak, isSpeaking }: FlashCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  useEffect(() => {
    setIsFlipped(false);
    setShowNoteModal(false);
  }, [card]);

  const vibrate = (ms = 5) => {
    if (navigator.vibrate) navigator.vibrate(ms);
  };

  const toggleFlip = () => {
    if (showNoteModal) {
      setShowNoteModal(false);
      return;
    }
    vibrate();
    setIsFlipped(!isFlipped);
  };

  // 動態調整單字字級大小 (防止溢出)
  const getWordFontSize = (text: string) => {
    if (!text) return '';
    const cleanText = text.replace(/\[[^\]]+\]/g, '');
    const len = cleanText.length;
    if (len <= 4) return isLargeFont ? 'text-5xl font-black' : 'text-4xl font-black';
    if (len <= 8) return isLargeFont ? 'text-4xl font-black' : 'text-3xl font-black';
    if (len <= 12) return isLargeFont ? 'text-3xl font-black' : 'text-2xl font-black';
    return isLargeFont ? 'text-2xl font-black' : 'text-xl font-black';
  };

  // 動態調整例句字級大小 (防止溢出)
  const getSentenceFontSize = (text: string) => {
    if (!text) return '';
    const cleanText = text.replace(/\[[^\]]+\]/g, '');
    const len = cleanText.length;
    if (len <= 8) return isLargeFont ? 'text-3xl font-bold' : 'text-2xl font-bold';
    if (len <= 15) return isLargeFont ? 'text-2xl font-bold' : 'text-xl font-bold';
    if (len <= 25) return isLargeFont ? 'text-xl font-bold' : 'text-lg font-bold';
    return isLargeFont ? 'text-lg font-bold' : 'text-base font-bold';
  };

  const imageUrl = card.image ? `images/${card.image}` : 'images/img_greeting.png';

  return (
    <div 
      className={`relative w-full max-w-sm h-full max-h-[58dvh] sm:max-h-[720px] perspective-1000 cursor-pointer transform-style-3d transition-transform duration-500 ${isFlipped ? 'rotate-y-180' : ''} ${isSpeaking ? 'speaking-pulse' : ''}`} 
      onClick={toggleFlip}
    >
      {/* Front */}
      <div className={`absolute inset-0 flex flex-col overflow-hidden backface-hidden bg-transparent rounded-3xl border border-[var(--border-color)] shadow-xl ${isFlipped ? 'hidden' : 'flex'}`}>
        <div className="h-[45%] w-full relative shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800 border-b border-[var(--border-color)]">
          <img 
            src={imageUrl} 
            alt={card.word} 
            className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
              const parent = (e.target as HTMLElement).parentElement;
              if (parent) {
                const placeholder = parent.querySelector('.placeholder-icon');
                if (placeholder) {
                  placeholder.classList.remove('hidden');
                }
              }
            }}
          />
          {/* Fallback Placeholder Icon */}
          <div className="placeholder-icon hidden absolute inset-0 flex items-center justify-center text-slate-300 dark:text-slate-600">
            <Icon name="book-open" size={64} />
          </div>
          
          {/* Audio Button overlay on image */}
          <button 
            disabled={isSpeaking}
            onClick={(e) => { e.stopPropagation(); vibrate(20); onSpeak(card); }} 
            className={`absolute top-4 right-4 p-3.5 rounded-full shadow-lg transition-all active:scale-90 z-10 backdrop-blur-md ${isSpeaking ? 'bg-slate-300/50 opacity-50 cursor-not-allowed text-slate-500' : 'bg-[var(--primary-color)] text-white hover:brightness-110'}`}
          >
            <Icon name={isSpeaking ? "loader" : "volume-2"} size={20} className={isSpeaking ? "animate-spin" : ""}/>
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-around py-6 px-6 text-center bg-white dark:bg-slate-900">
          <div className="flex-1 flex items-center justify-center w-full">
            <RubyText text={card.word} className={`${getWordFontSize(card.word)} font-black text-[var(--text-main)] transition-all break-words leading-none`} />
          </div>
          {card.sentence && (
            <div className="w-full flex items-center justify-center pt-2">
              <RubyText text={card.sentence} className={`${getSentenceFontSize(card.sentence)} text-[var(--primary-color)] font-bold italic leading-tight`} />
            </div>
          )}
        </div>
      </div>

      {/* Back */}
      <div className={`absolute inset-0 flex flex-col overflow-hidden backface-hidden rotate-y-180 bg-transparent rounded-3xl border border-[var(--border-color)] shadow-xl ${isFlipped ? 'flex' : 'hidden'}`}>
        {/* 模糊淡化背景圖片 */}
        <div className="absolute inset-0 -z-10 overflow-hidden rounded-3xl pointer-events-none">
          <img 
            src={imageUrl} 
            alt="" 
            className="w-full h-full object-cover opacity-10 dark:opacity-[0.05] blur-[3px]"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        </div>

        <div className="h-14 flex items-center justify-between px-6 border-b shrink-0 bg-[var(--bg-header)]/60 backdrop-blur-md border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <RubyText text={card.word} className="text-sm font-black text-[var(--text-muted)]" />
          </div>
          <button 
            disabled={isSpeaking}
            onClick={(e) => { e.stopPropagation(); vibrate(20); onSpeak(card); }} 
            className={`p-2 transition-all active:scale-95 ${isSpeaking ? 'text-slate-300' : 'text-[var(--primary-color)]'}`}
          >
            <Icon name={isSpeaking ? "loader" : "volume-2"} size={20} className={isSpeaking ? "animate-spin" : ""}/>
          </button>
        </div>
        <div className="flex-1 flex flex-col p-8 text-center justify-around overflow-hidden bg-transparent">
          <div className="space-y-1 text-left">
            <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">單字中譯</p>
            <h3 className={`${isLargeFont ? 'text-4xl' : 'text-3xl'} font-black text-[var(--primary-color)] leading-tight`}>{card.wordMeaning}</h3>
          </div>
          
          <div className="space-y-6 text-left">
            {card.sentence && (
              <div className="space-y-1">
                <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">例句</p>
                <div className="w-full flex items-center justify-start pt-1">
                  <RubyText text={card.sentence} className={`${getSentenceFontSize(card.sentence)} text-[var(--text-main)] font-bold leading-snug`} />
                </div>
              </div>
            )}
            
            {card.sentenceMeaning && (
              <div className="space-y-1">
                <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">例句中譯</p>
                <h4 className={`${isLargeFont ? 'text-2xl' : 'text-xl'} font-extrabold text-slate-700 dark:text-slate-300 leading-snug`}>
                  {card.sentenceMeaning}
                </h4>
              </div>
            )}

            {/* Note info icon button */}
            {card.note && (
              <div className="w-full flex justify-end">
                <button
                  onClick={(e) => { e.stopPropagation(); vibrate(15); setShowNoteModal(true); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-white/40 dark:bg-slate-900/40 backdrop-blur-md text-[var(--text-muted)] font-black text-xs hover:text-[var(--primary-color)] transition-colors active:scale-95"
                >
                  <Icon name="info" size={14} />
                  <span>補充說明</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Note Glassmorphism Modal popup */}
        {showNoteModal && (
          <div 
            className="absolute inset-0 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm z-50 rounded-3xl"
            onClick={(e) => { e.stopPropagation(); setShowNoteModal(false); }}
          >
            <div 
              className="w-full max-h-[80%] overflow-y-auto bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/50 rounded-2xl p-6 shadow-2xl flex flex-col text-left transition-all duration-300"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-slate-800/50">
                <div className="flex items-center gap-2 text-[var(--primary-color)]">
                  <Icon name="info" size={18} />
                  <span className="font-black text-sm">補充說明</span>
                </div>
                <button 
                  onClick={() => setShowNoteModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 active:scale-95"
                >
                  <Icon name="x" size={18} />
                </button>
              </div>
              <div className="flex-1 py-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed break-words whitespace-pre-line font-medium">
                {card.note}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

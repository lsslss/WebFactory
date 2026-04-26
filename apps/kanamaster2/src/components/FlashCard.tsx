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

  useEffect(() => {
    setIsFlipped(false);
  }, [card]);

  const vibrate = (ms = 5) => {
    if (navigator.vibrate) navigator.vibrate(ms);
  };

  const toggleFlip = () => {
    vibrate();
    setIsFlipped(!isFlipped);
  };

  const getDynamicFontSize = (text?: string) => {
    if (!text) return '';
    const baseText = text.replace(/\[[^\]]+\]/g, '');
    const len = baseText.length;
    if (len <= 5) return isLargeFont ? 'fluid-word-large' : 'fluid-word';
    return isLargeFont ? 'fluid-sentence-large' : 'fluid-sentence';
  };

  return (
    <div 
      className={`relative w-full max-w-sm h-full max-h-[720px] perspective-1000 cursor-pointer transform-style-3d transition-transform duration-500 ${isFlipped ? 'rotate-y-180' : ''} ${isSpeaking ? 'speaking-pulse' : ''}`} 
      onClick={toggleFlip}
    >
      {/* Front */}
      <div className={`absolute inset-0 flex flex-col overflow-hidden backface-hidden bg-transparent ${isFlipped ? 'hidden' : 'flex'}`}>
        <div className="h-[28%] flex items-center justify-center relative shrink-0">
          <span className={`${isLargeFont ? 'text-9xl' : 'text-8xl'} animate-bounce text-left`}>{card.emoji}</span>
          <button 
            disabled={isSpeaking}
            onClick={(e) => { e.stopPropagation(); vibrate(20); onSpeak(card); }} 
            className={`absolute top-6 right-6 p-4 rounded-full shadow-lg transition-all active:scale-90 ${isSpeaking ? 'bg-slate-300 opacity-50 cursor-not-allowed' : 'bg-[var(--primary-color)] text-white hover:brightness-110'}`}
          >
            <Icon name={isSpeaking ? "loader" : "volume-2"} size={24} className={isSpeaking ? "animate-spin" : ""}/>
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-around py-8 px-6 text-center">
          <div className="flex-1 flex items-center justify-center w-full">
            <RubyText text={card.primary} className={`${getDynamicFontSize(card.primary)} font-black text-[var(--text-main)] transition-all break-words leading-none`} />
          </div>
          {card.secondary && (
            <div className="w-full flex items-center justify-center pt-4">
              <RubyText text={card.secondary} className={`${isLargeFont ? 'text-3xl' : 'text-2xl'} text-[var(--primary-color)] font-bold italic leading-tight`} />
            </div>
          )}
        </div>
      </div>

      {/* Back */}
      <div className={`absolute inset-0 flex flex-col overflow-hidden backface-hidden rotate-y-180 bg-transparent ${isFlipped ? 'flex' : 'hidden'}`}>
        <div className="h-14 flex items-center justify-between px-8 border-b shrink-0 bg-transparent border-[var(--border-color)]">
          <div className="flex items-center gap-3"><span className="text-xl">{card.emoji}</span><RubyText text={card.primary} className="text-sm font-black text-[var(--text-muted)]" /></div>
          <button 
            disabled={isSpeaking}
            onClick={(e) => { e.stopPropagation(); vibrate(20); onSpeak(card); }} 
            className={`p-2 transition-all active:scale-90 ${isSpeaking ? 'text-slate-300' : 'text-[var(--primary-color)]'}`}
          >
            <Icon name={isSpeaking ? "loader" : "volume-2"} size={20} className={isSpeaking ? "animate-spin" : ""}/>
          </button>
        </div>
        <div className="flex-1 flex flex-col p-8 text-center justify-around overflow-hidden">
          <div className="space-y-1 text-left">
            <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.2em]">中文意思</p>
            <h3 className={`${isLargeFont ? 'text-4xl' : 'text-3xl'} font-black text-[var(--primary-color)] leading-tight`}>{card.meaning}</h3>
          </div>
          <div className="space-y-6 text-left">
            {card.secondary && (
              <div className="w-full flex items-center justify-start pt-2">
                <RubyText text={card.secondary} className={`${isLargeFont ? 'text-3xl' : 'text-2xl'} text-[var(--text-main)] font-bold leading-snug`} />
              </div>
            )}
            <div className="w-full space-y-2.5">
              {card.notes && <div className={`${isLargeFont ? 'text-sm' : 'text-xs'} bg-[var(--bg-header)] p-4 rounded-2xl border border-[var(--border-color)] text-[var(--text-muted)] font-bold leading-relaxed`}>{card.notes}</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

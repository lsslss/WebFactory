import { useState, useEffect, useRef } from 'react';
import { Card, useFirestore } from '../hooks/useFirestore';
import { useVoiceVOX } from '../hooks/useVoiceVOX';
import { FlashCard } from '../components/FlashCard';
import { Icon } from '../components/Icon';

export function Practice() {
  const { courses, syncCourses, isLoading, needsManualSync } = useFirestore();
  const { speak, stop, status } = useVoiceVOX();
  const isSpeaking = status === 'PLAYING';

  const [cards, setCards] = useState<Card[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [practiceMode, setPracticeMode] = useState<'order' | 'random'>(() => (localStorage.getItem('km_practiceMode') as any) || 'order');
  const [isLargeFont, setIsLargeFont] = useState(() => localStorage.getItem('km_isLargeFont') === 'true');
  const [activeCourseId, setActiveCourseId] = useState<string>(() => localStorage.getItem('km_activeCourseId') || '');
  
  const [selectedUnits, setSelectedUnits] = useState<string[]>(() => {
    const saved = localStorage.getItem('km_selectedUnits');
    return saved ? JSON.parse(saved) : [];
  });
  const [autoPlay, setAutoPlay] = useState(() => localStorage.getItem('km_autoPlay') === 'true');
  const [autoAdvance, setAutoAdvance] = useState(() => localStorage.getItem('km_autoAdvance') === 'true');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(() => Number(localStorage.getItem('km_playbackRate')) || 1.0);
  const [repeatCount, setRepeatCount] = useState(() => Number(localStorage.getItem('km_repeatCount')) || 1);
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>(() => (localStorage.getItem('km_theme') as any) || 'auto');

  // Pending settings state
  const [pendingSettings, setPendingSettings] = useState<any>(null);
  const [openSettingSection, setOpenSettingSection] = useState<'course' | 'advanced'>('course');
  
  // We use refs to safely access latest state inside async functions
  const isCancelledRef = useRef(false);
  const isInitializedRef = useRef(false);
  
  const currentCourse = courses[activeCourseId] || [];


  useEffect(() => {
    if (!activeCourseId && Object.keys(courses).length > 0) {
      const savedCourse = localStorage.getItem('km_activeCourseId');
      if (savedCourse && courses[savedCourse]) {
        setActiveCourseId(savedCourse);
      } else {
        setActiveCourseId(Object.keys(courses)[0]);
      }
    }
  }, [courses, activeCourseId]);

  useEffect(() => {
    if (isInitializedRef.current) {
      setSelectedUnits([]); // Reset units ONLY when course changes manually after init
    } else if (activeCourseId) {
      isInitializedRef.current = true;
    }
  }, [activeCourseId]);

  useEffect(() => {
    if (currentCourse.length > 0) {
      let pool = [...currentCourse];
      if (selectedUnits.length > 0) {
        pool = pool.filter(c => selectedUnits.includes(c.unit));
      }
      if (practiceMode === 'random') {
        pool.sort(() => Math.random() - 0.5);
      }
      setCards(pool);
      setCurrentIndex(0);
    } else {
      setCards([]);
    }
  }, [currentCourse, practiceMode, selectedUnits]);

  const currentCard = cards[currentIndex];
  const themePrimary = practiceMode === 'random' ? 'amber' : 'indigo';

  // Screen Wake Lock API
  useEffect(() => {
    let wakeLock: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && autoAdvance) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
        }
      } catch (err: any) {
        console.warn(`Wake Lock error: ${err.name}, ${err.message}`);
      }
    };

    if (autoAdvance) {
      requestWakeLock();
      
      // Re-request wake lock when document becomes visible again
      const handleVisibilityChange = () => {
        if (wakeLock !== null && document.visibilityState === 'visible') {
          requestWakeLock();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);
      
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (wakeLock) {
          wakeLock.release().catch(console.error);
        }
      };
    }
  }, [autoAdvance]);

  // Persistence
  useEffect(() => {
    localStorage.setItem('km_practiceMode', practiceMode);
    localStorage.setItem('km_isLargeFont', String(isLargeFont));
    localStorage.setItem('km_autoPlay', String(autoPlay));
    localStorage.setItem('km_autoAdvance', String(autoAdvance));
    localStorage.setItem('km_playbackRate', String(playbackRate));
    localStorage.setItem('km_repeatCount', String(repeatCount));
    
    if (activeCourseId) {
      localStorage.setItem('km_activeCourseId', activeCourseId);
      localStorage.setItem('km_selectedUnits', JSON.stringify(selectedUnits));
    }
    localStorage.setItem('km_theme', theme);

    // Apply Theme and Lab Attributes
    const root = document.documentElement;
    const isDark = theme === 'dark' || (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    
    root.setAttribute('data-mode', practiceMode);
  }, [practiceMode, isLargeFont, autoPlay, autoAdvance, playbackRate, repeatCount, activeCourseId, selectedUnits, theme]);

  const handleOpenSettings = () => {
    setPendingSettings({
      activeCourseId,
      selectedUnits,
      practiceMode,
      isLargeFont,
      playbackRate,
      repeatCount,
      theme
    });
    setIsSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    if (pendingSettings) {
      setActiveCourseId(pendingSettings.activeCourseId);
      setSelectedUnits(pendingSettings.selectedUnits);
      setPracticeMode(pendingSettings.practiceMode);
      setIsLargeFont(pendingSettings.isLargeFont);
      setPlaybackRate(pendingSettings.playbackRate);
      setRepeatCount(pendingSettings.repeatCount);
      setTheme(pendingSettings.theme);
    }
    setIsSettingsOpen(false);
    setPendingSettings(null);
  };

  // Unified Auto Play & Auto Advance Sequence
  useEffect(() => {
    isCancelledRef.current = false;
    let timer: NodeJS.Timeout;
    let animFrame: number;
    let startTime: number;

    const runSequence = async () => {
      if (!currentCard) return;

      // STEP 1: Auto Play Audio
      if (autoPlay) {
        const texts = [currentCard.reading || currentCard.primary, currentCard.secondaryReading || currentCard.secondary].filter(Boolean) as string[];
        for (let i = 0; i < repeatCount; i++) {
          await speak(texts, playbackRate);
          if (isCancelledRef.current) return;
          if (repeatCount > 1 && i < repeatCount - 1) {
            await new Promise(r => setTimeout(r, 500));
          }
        }
      }

      // STEP 2: Auto Advance Delay
      if (autoAdvance) {
        const delayDuration = autoPlay ? 1500 : 3000;
        startTime = performance.now();
        
        const animateProgress = (timestamp: number) => {
          if (isCancelledRef.current) return;
          const elapsed = timestamp - startTime;
          
          if (elapsed < delayDuration) {
            animFrame = requestAnimationFrame(animateProgress);
          } else {
            setCurrentIndex(p => (p + 1) % cards.length); // Loop back to start
          }
        };
        
        animFrame = requestAnimationFrame(animateProgress);
      }
    };

    runSequence();

    return () => {
      isCancelledRef.current = true;
      stop();
      clearTimeout(timer);
      cancelAnimationFrame(animFrame);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, currentCard, autoPlay, autoAdvance, cards.length, playbackRate]);

  const vibrate = (ms = 5) => {
    if (navigator.vibrate) navigator.vibrate(ms);
  };

  return (
    <div className={`w-full max-w-md mx-auto h-screen flex flex-col overflow-hidden relative md:shadow-2xl md:border-x border-[var(--border-color)] transition-colors duration-500 ${isLargeFont ? 'large-font-mode' : ''}`}>
      <header className="border-b px-3 py-2 sticky top-0 z-30 flex justify-between items-center shrink-0 shadow-sm h-14 transition-colors bg-[var(--bg-header)]/60 backdrop-blur-md border-[var(--border-color)]">
        <div className="flex items-center gap-2">
          <a href="index.html" className="text-slate-400 hover:text-indigo-600 mr-1"><Icon name="chevron-left" size={20}/></a>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm md:text-base font-black leading-none uppercase tracking-tighter text-[var(--primary-color)]">KanaMaster2</h1>
            </div>
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-0.5 truncate max-w-[120px]">{activeCourseId || '尚未選擇課程'}</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button 
            onClick={() => { vibrate(10); setAutoPlay(!autoPlay); }} 
            disabled={isSpeaking}
            className={`p-2 rounded-xl transition-colors ${isSpeaking ? 'opacity-30 cursor-not-allowed' : ''} ${autoPlay ? 'text-[var(--primary-color)] bg-[var(--primary-color)]/10' : 'text-[var(--text-muted)] hover:bg-[var(--border-color)]'}`} 
            title="自動發音"
          >
            <Icon name={autoPlay ? "volume-2" : "volume-x"} size={18} />
          </button>
          <button 
            onClick={() => { vibrate(10); setAutoAdvance(!autoAdvance); }} 
            className={`p-2 rounded-xl transition-colors ${autoAdvance ? 'text-[var(--primary-color)] bg-[var(--primary-color)]/10' : 'text-[var(--text-muted)] hover:bg-[var(--border-color)]'}`} 
            title="自動翻頁"
          >
            <Icon name={autoAdvance ? "pause" : "play"} size={18} />
          </button>
          <button 
            onClick={() => { vibrate(10); setPracticeMode(practiceMode === 'order' ? 'random' : 'order'); }} 
            className="p-2 rounded-xl transition-colors text-[var(--primary-color)] hover:bg-[var(--primary-color)]/10" 
            title={practiceMode === 'order' ? "目前：循序播放" : "目前：隨機播放"}
          >
            <Icon name={practiceMode === 'order' ? "list-ordered" : "shuffle"} size={18} />
          </button>
          <div className="w-px h-6 bg-[var(--border-color)] mx-1"></div>
          <button onClick={handleOpenSettings} className="p-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--border-color)] transition-colors relative">
            <Icon name="settings" size={18} />
            {needsManualSync && !isLoading && (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border-2 border-white"></span>
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end justify-center animate-in fade-in duration-200">
          <div className="bg-white w-full max-h-[85vh] rounded-t-3xl shadow-2xl flex flex-col animate-in slide-in-from-bottom-8 duration-300">
            <div className="p-5 border-b flex justify-between items-center shrink-0">
              <h2 className="text-lg font-black text-slate-800">練習設定</h2>
              <button onClick={handleCloseSettings} className="p-2 bg-slate-100 rounded-full text-slate-500 hover:bg-slate-200 active:scale-95 transition-all">
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              
              {/* Course & Unit Section */}
              <div className={`border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 transition-all ${openSettingSection === 'course' ? 'ring-2 ring-indigo-500 ring-inset' : ''}`}>
                <button 
                  onClick={() => setOpenSettingSection('course')}
                  className="w-full font-bold text-sm text-slate-700 p-4 cursor-pointer select-none flex justify-between items-center bg-white"
                >
                  <div className="flex items-center gap-2">
                    <Icon name="book-open" size={16} className={`${openSettingSection === 'course' ? 'text-indigo-500' : 'text-slate-400'} transition-colors`} />
                    <span>課程與單元</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 font-normal">
                    <span className="truncate max-w-[120px]">{pendingSettings.activeCourseId || '未選'}, {pendingSettings.selectedUnits.length > 0 ? `${pendingSettings.selectedUnits.length}個單元` : '全部'}</span>
                    <Icon name="chevron-down" size={16} className={`transition-transform ${openSettingSection === 'course' ? 'rotate-180' : ''}`} />
                  </div>
                </button>
                
                {openSettingSection === 'course' && (
                  <div className="p-4 space-y-6 border-t border-slate-200 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Course Selection */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">選擇課程</h3>
                        <button 
                          onClick={() => { vibrate(10); syncCourses(); }} 
                          disabled={isLoading}
                          className={`flex items-center gap-1.5 text-[10px] font-black px-2 py-1 rounded-md transition-all ${needsManualSync ? 'bg-rose-500 text-white animate-pulse' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                        >
                          <Icon name="refresh-cw" size={12} className={isLoading ? 'animate-spin' : ''} />
                          {isLoading ? '同步中...' : (needsManualSync ? '有新課程！點此同步' : '同步雲端資料')}
                        </button>
                      </div>
                      <div className="relative">
                        <select 
                          className="w-full appearance-none bg-white border-2 border-slate-100 rounded-2xl px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-indigo-500 transition-colors cursor-pointer"
                          value={pendingSettings.activeCourseId}
                          onChange={(e) => {
                            const newCourseId = e.target.value;
                            setPendingSettings({ ...pendingSettings, activeCourseId: newCourseId, selectedUnits: [] });
                          }}
                        >
                          <option value="" disabled>請選擇課程</option>
                          {Object.keys(courses).map(k => <option key={k} value={k}>{k}</option>)}
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          <Icon name="chevron-down" size={16} />
                        </div>
                      </div>
                    </div>

                    {/* Unit Filters */}
                    {pendingSettings.activeCourseId && courses[pendingSettings.activeCourseId] && (
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">單元篩選</h3>
                          <button onClick={() => setPendingSettings({ ...pendingSettings, selectedUnits: [] })} className="text-[10px] font-black text-rose-500 bg-rose-50 px-2 py-1 rounded-md uppercase tracking-wider">清除條件</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {Array.from(new Set(courses[pendingSettings.activeCourseId].map((c: any) => c.unit))).map((unit: any) => {
                            const isSelected = pendingSettings.selectedUnits.includes(unit);
                            return (
                              <button 
                                key={unit}
                                onClick={() => {
                                  const nextUnits = isSelected 
                                    ? pendingSettings.selectedUnits.filter((u: any) => u !== unit)
                                    : [...pendingSettings.selectedUnits, unit];
                                  setPendingSettings({ ...pendingSettings, selectedUnits: nextUnits });
                                }}
                                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border-2 ${isSelected ? `border-indigo-500 bg-indigo-500 text-white shadow-md` : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                              >
                                {unit}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Advanced Settings Section */}
              <div className={`border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 transition-all ${openSettingSection === 'advanced' ? 'ring-2 ring-indigo-500 ring-inset' : ''}`}>
                <button 
                  onClick={() => setOpenSettingSection('advanced')}
                  className="w-full font-bold text-sm text-slate-700 p-4 cursor-pointer select-none flex justify-between items-center bg-white"
                >
                  <div className="flex items-center gap-2">
                    <Icon name="settings" size={16} className={`${openSettingSection === 'advanced' ? 'text-indigo-500' : 'text-slate-400'} transition-colors`} />
                    <span>進階設定</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 font-normal">
                    <span className="truncate max-w-[120px]">{pendingSettings.practiceMode === 'order' ? '循序' : '隨機'}, {pendingSettings.isLargeFont ? '大字體' : '一般'}, {pendingSettings.playbackRate}x, 讀{pendingSettings.repeatCount}次</span>
                    <Icon name="chevron-down" size={16} className={`transition-transform ${openSettingSection === 'advanced' ? 'rotate-180' : ''}`} />
                  </div>
                </button>
                
                {openSettingSection === 'advanced' && (
                  <div className="p-4 space-y-6 border-t border-slate-200 animate-in fade-in slide-in-from-top-2 duration-200">
                    
                    {/* Playback Speed */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">播放語速</h3>
                      <div className="flex gap-2">
                        {[0.75, 1.0, 1.25, 1.5].map(rate => (
                          <button 
                            key={rate}
                            onClick={() => setPendingSettings({ ...pendingSettings, playbackRate: rate })}
                            className={`flex-1 py-2 rounded-xl border-2 transition-all font-bold text-sm ${pendingSettings.playbackRate === rate ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Repeat Count */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">播音次數 (複讀)</h3>
                      <div className="flex gap-2">
                        {[1, 2, 3].map(count => (
                          <button 
                            key={count}
                            onClick={() => setPendingSettings({ ...pendingSettings, repeatCount: count })}
                            className={`flex-1 py-3 rounded-xl border-2 transition-all font-bold text-sm flex items-center justify-center gap-2 ${pendingSettings.repeatCount === count ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}
                          >
                            <Icon name="refresh-cw" size={14} />
                            {count} 次
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Display & Order */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">顯示與順序</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <button onClick={() => setPendingSettings({ ...pendingSettings, practiceMode: 'order' })} className={`flex flex-col items-center justify-center py-4 rounded-2xl border-2 transition-all ${pendingSettings.practiceMode === 'order' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-100 bg-white text-slate-500'}`}>
                          <Icon name="list-ordered" size={24} className="mb-2" />
                          <span className="font-bold text-sm">順序播放</span>
                        </button>
                        <button onClick={() => setPendingSettings({ ...pendingSettings, practiceMode: 'random' })} className={`flex flex-col items-center justify-center py-4 rounded-2xl border-2 transition-all ${pendingSettings.practiceMode === 'random' ? 'border-amber-500 bg-amber-50 text-amber-700' : 'border-slate-100 bg-white text-slate-500'}`}>
                          <Icon name="shuffle" size={24} className="mb-2" />
                          <span className="font-bold text-sm">隨機播放</span>
                        </button>
                        <button onClick={() => setPendingSettings({ ...pendingSettings, isLargeFont: false })} className={`flex flex-col items-center justify-center py-4 rounded-2xl border-2 transition-all ${!pendingSettings.isLargeFont ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-100 bg-white text-slate-500'}`}>
                          <span className="font-bold text-lg mb-1">A</span>
                          <span className="font-bold text-sm">一般字體</span>
                        </button>
                        <button onClick={() => setPendingSettings({ ...pendingSettings, isLargeFont: true })} className={`flex flex-col items-center justify-center py-4 rounded-2xl border-2 transition-all ${pendingSettings.isLargeFont ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-100 bg-white text-slate-500'}`}>
                          <span className="font-black text-2xl mb-1">A</span>
                          <span className="font-bold text-sm">放大字體</span>
                        </button>
                      </div>
                    </div>

                    {/* Dark Mode Toggle */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">配色主題</h3>
                      <div className="flex gap-2">
                        {['auto', 'light', 'dark'].map((t: any) => (
                          <button 
                            key={t}
                            onClick={() => setPendingSettings({ ...pendingSettings, theme: t })}
                            className={`flex-1 py-3 rounded-xl border-2 transition-all font-bold text-sm flex items-center justify-center gap-2 ${pendingSettings.theme === t ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}
                          >
                            <Icon name={t === 'auto' ? 'monitor' : t === 'light' ? 'sun' : 'moon'} size={14} />
                            {t === 'auto' ? '自動' : t === 'light' ? '明亮' : '深色'}
                          </button>
                        ))}
                      </div>
                    </div>

                  </div>
                )}
              </div>

            </div>
            <div className="p-4 border-t bg-[var(--bg-app)] shrink-0">
              <button 
                onClick={handleCloseSettings}
                className="w-full bg-[var(--btn-primary)] text-white py-4 rounded-2xl font-black shadow-lg active:scale-95 transition-all uppercase tracking-widest"
              >
                套用並關閉
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 min-h-0 relative flex flex-col bg-transparent">
        <div className="h-full flex flex-col overflow-hidden relative">
          {currentCard ? (
            <>
              <div className="shrink-0 p-4 pt-2">
                <div className="w-full flex items-center gap-3 px-1 max-w-sm mx-auto">
                  <span className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider shrink-0">{currentCard.unit}</span>
                  <div className="flex-1 h-1 rounded-full overflow-hidden shadow-inner relative bg-[var(--text-muted)]/20">
                    <div className="h-full transition-all duration-300 bg-[var(--primary-color)]" style={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}></div>
                  </div>
                  <span className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider shrink-0">{currentIndex + 1} / {cards.length}</span>
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center p-4 min-h-0">
                <FlashCard card={currentCard} isLargeFont={isLargeFont} isSpeaking={isSpeaking} onSpeak={(c) => speak([c.reading || c.primary, c.secondaryReading || c.secondary].filter(Boolean) as string[], playbackRate)} />
              </div>

              <div className="shrink-0 p-4 pb-8 relative">
                <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
                  <button 
                    onClick={() => {
                      vibrate(15);
                      stop();
                      setCurrentIndex(p => Math.max(0, p - 1));
                    }} 
                    disabled={currentIndex === 0 || isSpeaking} 
                    className={`border-2 py-4 rounded-[1.5rem] font-black text-[var(--text-muted)] disabled:opacity-20 active:scale-95 transition-all text-sm uppercase tracking-widest text-center bg-transparent border-[var(--border-color)]`}
                  >
                    上一張
                  </button>
                  <button 
                    onClick={() => {
                      vibrate(20);
                      if (autoAdvance) {
                        setAutoAdvance(false);
                      } else {
                        setCurrentIndex(p => (p + 1) % cards.length);
                      }
                    }} 
                    disabled={cards.length <= 1 || (isSpeaking && !autoAdvance)}
                    className={`text-white py-4 rounded-[1.5rem] font-black shadow-lg active:scale-95 transition-all text-sm uppercase tracking-widest text-center disabled:opacity-50 relative overflow-hidden ${autoAdvance ? 'bg-rose-500 ring-4 ring-rose-500/20' : 'bg-[var(--btn-primary)]'}`}
                  >
                    <div className="flex items-center justify-center gap-2">
                      {autoAdvance ? (
                        <>
                          <Icon name="square" size={16} fill="currentColor" />
                          <span>停止自動</span>
                        </>
                      ) : (
                        <span>下一張</span>
                      )}
                    </div>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-slate-300 font-bold space-y-4 text-center">
              <Icon name="inbox" size={64} />
              <p className="text-lg">沒有符合篩選條件的卡片。</p>
              <button onClick={handleOpenSettings} className="bg-slate-200 text-slate-500 px-10 py-4 rounded-full text-sm font-black uppercase tracking-widest mb-4">
                更改篩選條件
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

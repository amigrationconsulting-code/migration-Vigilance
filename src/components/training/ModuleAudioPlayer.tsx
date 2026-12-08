import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TRAINING_ILLUSTRATIONS } from '../../data/trainingCatalog';
import {
  fetchModuleIvorianAudioUrl,
  getCachedSyncModuleAudioUrl,
  getIvorianVoiceForModule,
  getModuleAudioDownloadUrl,
  getModuleAudioStreamUrl,
  type IvorianVoiceId,
} from '../../lib/ivorianVoiceStore';
import { TrainingDefinitionItem, TrainingModuleRecord, TrainingSectionBlock } from '../../types/domain';
import {
  buildNarrationSegments,
  downloadModuleMp4Video,
  type NarrationStat,
} from '../../utils/moduleVideoExport';

interface ModuleAudioPlayerProps {
  module: TrainingModuleRecord;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

/**
 * Play a crisp underwater bubble / fish "pow" sound via Web Audio API
 * strictly during live web playback when a spoken statistic pops up on screen
 * (never embedded into downloaded MP3 audio files).
 */
function playFishPowSound(ctxRef: React.MutableRefObject<AudioContext | null>): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(520, now + 0.045);
    osc2.frequency.exponentialRampToValueAtTime(1240, now + 0.105);

    gain2.gain.setValueAtTime(0.001, now + 0.045);
    gain2.gain.linearRampToValueAtTime(0.11, now + 0.06);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.045);
    osc2.stop(now + 0.16);
  } catch {
    // Ignore audio context restriction errors gracefully
  }
}

export const ModuleAudioPlayer: React.FC<ModuleAudioPlayerProps> = ({ module }) => {
  const playerSectionRef = useRef<HTMLElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastPowSegmentRef = useRef<number>(-1);
  const lastAudioErrorRef = useRef<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeVoiceId = useMemo(
    () => getIvorianVoiceForModule(module.moduleNumber),
    [module.moduleNumber]
  );

  const [mode, setMode] = useState<'idle' | 'loading' | 'mp3' | 'error'>('idle');
  const [loadedVoiceId, setLoadedVoiceId] = useState<IvorianVoiceId | null>(null);
  const [cachedObjUrl, setCachedObjUrl] = useState<string | null>(() =>
    getCachedSyncModuleAudioUrl(module.moduleNumber, getIvorianVoiceForModule(module.moduleNumber))
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [activeSegIdx, setActiveSegIdx] = useState(0);
  const [powEnabled, setPowEnabled] = useState(true);
  const [popStatKey, setPopStatKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [mp4Loading, setMp4Loading] = useState(false);
  const [mp4Progress, setMp4Progress] = useState<string | null>(null);
  const [detailPopup, setDetailPopup] = useState<{
    kind: 'stat' | 'theme';
    title: string;
    subtitle?: string;
    contextSentence: string;
    details: string[];
    sources: Array<{ label: string; url?: string }>;
  } | null>(null);

  const primaryImg = useMemo(
    () => TRAINING_ILLUSTRATIONS[module.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community,
    [module.illustrationKey]
  );

  const parsedDefinitions = useMemo<TrainingDefinitionItem[]>(() => {
    try {
      return JSON.parse(module.definitionsJson) as TrainingDefinitionItem[];
    } catch {
      return [];
    }
  }, [module.definitionsJson]);

  const parsedSections = useMemo<TrainingSectionBlock[]>(() => {
    try {
      return JSON.parse(module.detailedContentJson) as TrainingSectionBlock[];
    } catch {
      return [];
    }
  }, [module.detailedContentJson]);

  const spokenText = useMemo(() => {
    return (
      module.audioScript ||
      `Module ${module.moduleNumber} : ${module.title}. ${module.introduction} Points essentiels : ${module.keyTakeaways.join('. ')}.`
    );
  }, [module]);

  const segments = useMemo(
    () => buildNarrationSegments(spokenText, primaryImg, parsedDefinitions, parsedSections),
    [spokenText, primaryImg, parsedDefinitions, parsedSections]
  );

  const activeSegment = segments[activeSegIdx] || segments[0];

  const triggerStatPopForSegment = useCallback(
    (segIdx: number) => {
      const seg = segments[segIdx];
      if (!seg || (seg.stats.length === 0 && !seg.themePopup)) return;
      if (lastPowSegmentRef.current === segIdx) return;
      lastPowSegmentRef.current = segIdx;
      setPopStatKey(`${module.id}-${segIdx}-${Date.now()}`);
      if (powEnabled) {
        playFishPowSound(audioCtxRef);
      }
    },
    [segments, module.id, powEnabled]
  );

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true);
    if (playerSectionRef.current?.requestFullscreen && !document.fullscreenElement) {
      playerSectionRef.current.requestFullscreen().catch(() => undefined);
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    lastPowSegmentRef.current = -1;
    lastAudioErrorRef.current = null;
    setMode('idle');
    setLoadedVoiceId(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setActiveSegIdx(0);
    setPopStatKey(null);
    setDetailPopup(null);
    setStatusNotice(null);
    setMp4Loading(false);
    setMp4Progress(null);

    let cancelled = false;
    const syncHit = getCachedSyncModuleAudioUrl(module.moduleNumber, activeVoiceId);
    if (syncHit) {
      setCachedObjUrl(syncHit);
      return;
    }

    setCachedObjUrl(null);
    void fetchModuleIvorianAudioUrl(module.moduleNumber, activeVoiceId)
      .then((objUrl) => {
        if (!cancelled) {
          setCachedObjUrl(objUrl);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          lastAudioErrorRef.current =
            err instanceof Error ? err.message : 'Synthèse audio momentanément indisponible.';
        }
      });

    return () => {
      cancelled = true;
    };
  }, [module.id, module.moduleNumber, activeVoiceId]);

  useEffect(() => {
    if (mode !== 'mp3' || !isPlaying || duration <= 0 || segments.length === 0) return;
    const ratio = Math.min(0.999, Math.max(0, currentTime / duration));
    const foundIdx = segments.findIndex((seg) => ratio >= seg.startRatio && ratio <= seg.endRatio);
    const nextIdx = foundIdx >= 0 ? foundIdx : segments.length - 1;
    if (nextIdx !== activeSegIdx) {
      setActiveSegIdx(nextIdx);
    }
    if (segments[nextIdx] && (segments[nextIdx].stats.length > 0 || segments[nextIdx].themePopup)) {
      triggerStatPopForSegment(nextIdx);
    }
  }, [mode, isPlaying, currentTime, duration, segments, activeSegIdx, triggerStatPopForSegment]);

  const startPlaybackSync = useCallback(
    (fromStart = false) => {
      const audio = audioRef.current;
      if (!audio) return;

      setStatusNotice(null);
      enterFullscreen();

      const hasBoundSrc =
        loadedVoiceId === activeVoiceId && Boolean(audio.getAttribute('src'));

      if (mode === 'mp3' && hasBoundSrc) {
        if (fromStart) {
          audio.currentTime = 0;
          setCurrentTime(0);
          lastPowSegmentRef.current = -1;
          setActiveSegIdx(0);
        }
        audio.playbackRate = playbackRate;
        const resumePromise = audio.play();
        if (resumePromise) {
          resumePromise.catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') return;
            setMode('error');
            setIsPlaying(false);
            setStatusNotice(
              lastAudioErrorRef.current ||
                'Lecture audio interrompue. Appuyez sur Lire pour réessayer.'
            );
          });
        }
        return;
      }

      lastPowSegmentRef.current = -1;
      setActiveSegIdx(0);
      setMode('loading');

      const targetSrc =
        cachedObjUrl ||
        getCachedSyncModuleAudioUrl(module.moduleNumber, activeVoiceId) ||
        getModuleAudioStreamUrl(module.moduleNumber, activeVoiceId);

      audio.src = targetSrc;
      audio.playbackRate = playbackRate;
      setLoadedVoiceId(activeVoiceId);

      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            setMode('mp3');
            setIsPlaying(true);
            if (segments[0] && (segments[0].stats.length > 0 || segments[0].themePopup)) {
              triggerStatPopForSegment(0);
            }
          })
          .catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') return;
            setMode('error');
            setIsPlaying(false);
            setStatusNotice(
              lastAudioErrorRef.current ||
                (err instanceof Error && !err.message.includes('supported source')
                  ? err.message
                  : 'Synthèse audio momentanément indisponible. Réessayez dans quelques secondes.')
            );
          });
      }
    },
    [
      activeVoiceId,
      cachedObjUrl,
      enterFullscreen,
      loadedVoiceId,
      mode,
      module.moduleNumber,
      playbackRate,
      segments,
      triggerStatPopForSegment,
    ]
  );

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (mode === 'mp3' && loadedVoiceId === activeVoiceId && audio && isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    startPlaybackSync(false);
  };

  const handleRestart = () => {
    startPlaybackSync(true);
  };

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const handleDownloadMp4 = async () => {
    if (mp4Loading) return;
    setMp4Loading(true);
    setStatusNotice(null);
    setMp4Progress('Préparation de la vidéo MP4...');
    try {
      await downloadModuleMp4Video(module, segments, activeVoiceId, (lbl) => {
        setMp4Progress(lbl);
      });
      setStatusNotice('Vidéo MP4 prête et téléchargée sur votre appareil.');
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Impossible de générer la vidéo MP4 pour ce module.'
      );
    } finally {
      setMp4Loading(false);
      setMp4Progress(null);
    }
  };

  const mp3DownloadHref =
    cachedObjUrl || getModuleAudioDownloadUrl(module.moduleNumber, activeVoiceId);

  const currentPhoto = activeSegment?.image || primaryImg;
  const activeStats = activeSegment?.stats || [];
  const activeTheme = activeSegment?.themePopup || null;
  const hasStartedPlayback = mode === 'mp3';
  const progressPct =
    mode === 'mp3' && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const openStatDetail = (st: NarrationStat) => {
    const matchingDefs = parsedDefinitions
      .filter((d) =>
        `${d.term} ${d.definition}`.toLowerCase().includes(st.headline.toLowerCase().slice(0, 6))
      )
      .map((d) => `${d.term} : ${d.definition}`);
    const sectionSources = parsedSections.flatMap((s) => s.sources || []).slice(0, 4);
    setDetailPopup({
      kind: 'stat',
      title: st.headline,
      subtitle: st.caption,
      contextSentence: activeSegment?.text || module.introduction,
      details: matchingDefs.length > 0 ? matchingDefs : module.keyTakeaways.slice(0, 3),
      sources: sectionSources,
    });
  };

  const openThemeDetail = (th: { theme: string; definition?: string }) => {
    const keyword = th.theme.toLowerCase().split(/\s+/).find((w) => w.length >= 4) || '';
    const relatedSection = parsedSections.find(
      (s) =>
        s.heading.toLowerCase().includes(keyword) ||
        s.paragraphs.some((p) => p.toLowerCase().includes(keyword))
    );
    const matchingDefs = parsedDefinitions
      .filter(
        (d) =>
          d.term.toLowerCase().includes(keyword) ||
          th.theme.toLowerCase().includes(d.term.toLowerCase().slice(0, 8))
      )
      .flatMap((d) => (d.definition ? [`${d.term} : ${d.definition}`] : []));
    const extraBullets = relatedSection?.bullets?.slice(0, 3) || relatedSection?.paragraphs?.slice(0, 2) || [];
    const sources: Array<{ label: string; url?: string }> = [];
    for (const d of parsedDefinitions) {
      if (d.sourceLabel && (!keyword || d.term.toLowerCase().includes(keyword))) {
        sources.push({ label: d.sourceLabel, url: d.sourceUrl });
      }
    }
    for (const s of relatedSection?.sources || []) {
      if (!sources.some((x) => x.label === s.label)) {
        sources.push(s);
      }
    }
    setDetailPopup({
      kind: 'theme',
      title: th.theme,
      subtitle: th.definition,
      contextSentence: activeSegment?.text || module.introduction,
      details: Array.from(new Set([...matchingDefs, ...extraBullets])).slice(0, 4),
      sources: sources.slice(0, 4),
    });
  };

  return (
    <section
      ref={playerSectionRef}
      aria-label={`Lecteur audio illustré du Module ${module.moduleNumber}`}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[80] w-screen h-dvh bg-[#072B42] p-3 sm:p-6 flex flex-col items-center justify-between gap-3 overflow-y-auto'
          : 'w-full max-w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm'
      }
    >
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => {
          setDuration(audioRef.current?.duration || 0);
          if (audioRef.current) {
            audioRef.current.playbackRate = playbackRate;
          }
        }}
        onWaiting={() => {
          setMode((prev) => (prev === 'error' ? prev : 'loading'));
        }}
        onCanPlay={() => {
          setMode((prev) => (prev === 'error' ? prev : 'mp3'));
        }}
        onPlaying={() => {
          setMode('mp3');
          setIsPlaying(true);
          if (segments[0] && (segments[0].stats.length > 0 || segments[0].themePopup)) {
            triggerStatPopForSegment(0);
          }
        }}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => {
          if (audioRef.current && audioRef.current.readyState >= 2) {
            setIsPlaying(true);
          }
        }}
        onError={() => {
          if (!audioRef.current?.getAttribute('src')) return;
          setMode('error');
          setIsPlaying(false);
          setStatusNotice(
            lastAudioErrorRef.current ||
              'Synthèse audio momentanément indisponible. Réessayez dans quelques secondes.'
          );
        }}
      />

      <div
        className={
          isFullscreen
            ? 'max-w-6xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden shadow-2xl border border-[#0369A1] bg-[#0C4A6E]'
            : 'grid grid-cols-1 md:grid-cols-12 min-w-0'
        }
      >
        {/* Synchronized Visual Stage + Contextual Popups */}
        <div
          className={
            isFullscreen
              ? 'lg:col-span-7 relative h-64 sm:h-96 lg:h-[520px] overflow-hidden bg-[#072B42]'
              : 'md:col-span-5 relative h-60 sm:h-68 md:min-h-[255px] overflow-hidden bg-[#072B42]'
          }
        >
          <img
            key={currentPhoto.src}
            src={currentPhoto.src}
            alt={currentPhoto.alt}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-all duration-700 ${
              isPlaying ? 'animate-kenburns' : ''
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#072B42]/90 via-[#072B42]/25 to-transparent" />

          {hasStartedPlayback && (activeStats.length > 0 || activeTheme) && (
            <div
              key={popStatKey || `static-${activeSegIdx}`}
              className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex flex-col gap-1.5 animate-[bounce_0.45s_ease-out_1]"
            >
              {activeStats.slice(0, 1).map((st, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => openStatDetail(st)}
                  className="w-full text-left bg-white/95 hover:bg-white text-[#0C4A6E] border border-sky-200 rounded-lg px-2.5 py-1.5 shadow-lg flex items-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-[#0C4A6E] text-[#FACC15] flex items-center justify-center shrink-0">
                    <BarChart3 className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-poppins text-xs sm:text-sm font-extrabold leading-tight truncate">
                      {st.headline}
                    </p>
                    <p className="font-opensans text-[11px] font-semibold text-slate-600 leading-snug line-clamp-1">
                      {st.caption}
                    </p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
                </button>
              ))}
              {activeStats.length === 0 && activeTheme && (
                <button
                  type="button"
                  onClick={() => openThemeDetail(activeTheme)}
                  className="w-full text-left bg-[#072B42]/95 hover:bg-[#072B42] text-white border border-[#0369A1] rounded-lg px-2.5 py-1.5 shadow-lg flex items-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-[#FACC15] text-[#0C4A6E] flex items-center justify-center shrink-0">
                    <BookOpen className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-poppins text-xs font-extrabold text-[#FACC15] leading-tight truncate">
                      {activeTheme.theme}
                    </p>
                    {activeTheme.definition && (
                      <p className="font-opensans text-[11px] font-medium text-sky-100 leading-snug line-clamp-1">
                        {activeTheme.definition}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Ocean Blue / White / Yellow Audio Controls */}
        <div
          className={
            isFullscreen
              ? 'lg:col-span-5 min-w-0 p-4 sm:p-6 bg-[#0C4A6E] text-white flex flex-col justify-between gap-4'
              : 'md:col-span-7 min-w-0 p-2.5 sm:p-5 bg-[#0C4A6E] text-white flex flex-col justify-between gap-3'
          }
        >
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-poppins text-sm sm:text-lg font-bold text-white leading-snug truncate">
                  Audio · Module {module.moduleNumber}
                </h3>

                <span
                  aria-label={isPlaying ? 'Lecture audio en cours' : 'Audio en pause'}
                  className="inline-flex items-end gap-[2.5px] h-3.5 px-1.5 py-0.5 rounded bg-[#072B42] shrink-0"
                >
                  {[0, 120, 240, 80, 190].map((delayMs, i) => (
                    <span
                      key={i}
                      style={{ animationDelay: `${delayMs}ms` }}
                      className={`w-[2.5px] rounded-full bg-[#FACC15] ${
                        isPlaying ? 'h-full mv-eq-bar' : 'h-1 opacity-55'
                      }`}
                    />
                  ))}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {hasStartedPlayback && (
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="p-1.5 rounded-md bg-[#072B42] text-sky-100 hover:text-[#FACC15] transition-colors shrink-0"
                    title="Recommencer depuis le début"
                    aria-label="Recommencer depuis le début"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPowEnabled((v) => !v)}
                  className="p-1.5 rounded-md bg-[#072B42] text-sky-200 hover:text-white transition-colors shrink-0"
                  title={powEnabled ? 'Couper le son pop-up' : 'Activer le son pop-up'}
                  aria-label={powEnabled ? 'Couper le son pop-up' : 'Activer le son pop-up'}
                >
                  {powEnabled ? <Volume2 className="w-4 h-4 text-[#FACC15]" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="p-1.5 rounded-md bg-[#072B42] text-sky-200 hover:text-white transition-colors shrink-0"
                  title={isFullscreen ? 'Quitter le plein écran' : 'Audio en plein écran'}
                  aria-label={isFullscreen ? 'Quitter le plein écran' : 'Audio en plein écran'}
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4 text-[#FACC15]" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {hasStartedPlayback && (activeStats.length > 0 || activeTheme) && (
              <div key={`panel-${popStatKey || activeSegIdx}`} className="space-y-1.5">
                {activeStats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openStatDetail(activeStats[0])}
                    className="w-full text-left rounded-lg bg-white hover:bg-sky-50 text-[#0C4A6E] px-3 py-2 border-0 shadow-sm flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4 text-[#0369A1] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="font-poppins text-sm sm:text-base font-extrabold leading-tight break-words">
                        {activeStats.map((s) => s.headline).join(' · ')}
                      </p>
                      <p className="font-opensans text-[11px] font-semibold text-slate-600 leading-snug line-clamp-1">
                        {activeStats[0].caption}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-poppins font-bold shrink-0 text-[#0369A1]">
                      <span>Détails</span>
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </button>
                )}

                {activeTheme && (
                  <button
                    type="button"
                    onClick={() => openThemeDetail(activeTheme)}
                    className="w-full text-left rounded-lg bg-[#072B42] hover:bg-[#052133] text-white px-3 py-2 border border-[#0369A1] shadow-xs flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="font-poppins text-xs font-bold text-[#FACC15] leading-snug break-words">
                        Thème clé : {activeTheme.theme}
                      </p>
                      {activeTheme.definition && (
                        <p className="font-opensans text-[11px] text-sky-100 leading-snug mt-0.5 line-clamp-2 break-words">
                          {activeTheme.definition}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-poppins font-semibold text-[#FACC15] shrink-0 mt-0.5">
                      <span>+</span>
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Scrubber */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-sky-100">
              <span>
                {mode === 'mp3'
                  ? formatTime(currentTime)
                  : isPlaying
                  ? `Séquence ${activeSegIdx + 1}/${segments.length}`
                  : 'Prêt à lire'}
              </span>
              <span>{duration > 0 ? formatTime(duration) : 'Audio illustré'}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#072B42] overflow-hidden">
              <div
                className="h-full bg-[#FACC15] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {mode === 'mp3' && duration > 0 && (
              <input
                type="range"
                min={0}
                max={duration}
                step={0.5}
                value={currentTime}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (audioRef.current) {
                    audioRef.current.currentTime = val;
                    setCurrentTime(val);
                  }
                }}
                aria-label="Position dans la piste audio"
                className="w-full accent-[#FACC15] cursor-pointer"
              />
            )}
          </div>

          {/* Controls: Play + Cadence + MP3 + MP4 on ONE single horizontal line without wrapping or overflowing */}
          <div className="flex flex-nowrap items-center justify-between gap-1 sm:gap-2 w-full min-w-0">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={mode === 'loading'}
              className="inline-flex items-center justify-center gap-1 h-8 px-1.5 sm:px-3 rounded-md bg-[#FACC15] text-[#0C4A6E] font-poppins text-[11px] sm:text-xs font-bold hover:bg-[#EAB308] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {mode === 'loading' ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                  <span>...</span>
                </>
              ) : isPlaying ? (
                <>
                  <Pause className="w-3 h-3 shrink-0" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 shrink-0" />
                  {mode === 'idle' || mode === 'error' ? (
                    <span>Lire</span>
                  ) : (
                    <>
                      <span className="sm:hidden">Repr.</span>
                      <span className="hidden sm:inline">Reprendre</span>
                    </>
                  )}
                </>
              )}
            </button>

            <div
              role="group"
              aria-label="Cadence de lecture"
              className="inline-flex flex-nowrap items-center rounded-md border border-[#0369A1] bg-[#072B42] p-0.5 text-[10px] sm:text-[11px] font-mono shrink-0"
            >
              {[0.9, 1, 1.15, 1.25].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRateChange(r)}
                  className={`px-1 sm:px-1.5 py-1 rounded whitespace-nowrap leading-none transition-colors ${
                    playbackRate === r
                      ? 'bg-[#FACC15] text-[#0C4A6E] font-bold'
                      : 'text-sky-100 hover:text-white'
                  }`}
                >
                  {String(r).replace('.', ',')}x
                </button>
              ))}
            </div>

            <a
              href={mp3DownloadHref}
              download={`Migration_Vigilance_Module_${module.moduleNumber}.mp3`}
              onClick={() => {
                if (!cachedObjUrl) {
                  setStatusNotice('Téléchargement du fichier MP3 (voix seule) lancé...');
                } else {
                  setStatusNotice(null);
                }
              }}
              title="Télécharger l'audio MP3 (sans son pop-up)"
              aria-label="Télécharger l'audio MP3"
              className="inline-flex items-center justify-center gap-1 h-8 px-1.5 sm:px-2.5 rounded-md bg-[#0369A1] border border-sky-400/40 text-white font-poppins text-[10px] sm:text-xs font-bold hover:bg-[#0284C7] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3 h-3 shrink-0" />
              <span>MP3</span>
            </a>

            <button
              type="button"
              onClick={() => void handleDownloadMp4()}
              disabled={mp4Loading}
              title="Télécharger la vidéo MP4 complète"
              aria-label="Télécharger la vidéo MP4"
              className="inline-flex items-center justify-center gap-1 h-8 px-1.5 sm:px-2.5 rounded-md bg-white text-[#0C4A6E] font-poppins text-[10px] sm:text-xs font-bold hover:bg-sky-50 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {mp4Loading ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <Film className="w-3 h-3 text-[#0369A1] shrink-0" />
              )}
              <span>MP4</span>
            </button>
          </div>

          {(mp4Progress || statusNotice) && (
            <div className="flex items-start gap-2 text-xs text-sky-50 bg-[#072B42] border border-[#0369A1] rounded-lg px-3 py-2 w-full max-w-full overflow-hidden">
              {mp4Loading ? (
                <Loader2 className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5 animate-spin" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
              )}
              <span className="min-w-0 flex-1 break-words">{mp4Progress || statusNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Compact Bottom Button to Exit Fullscreen Mode */}
      {isFullscreen && (
        <div className="w-full max-w-6xl mx-auto flex justify-center pb-1.5 shrink-0">
          <button
            type="button"
            onClick={exitFullscreen}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0C4A6E] font-poppins text-[11px] font-bold shadow-md transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5 shrink-0" />
            <span>Annuler le plein écran</span>
          </button>
        </div>
      )}

      {/* Detailed Info Modal */}
      {detailPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Détails sur le thème ou repère clé"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/75 px-4 py-6"
          onClick={() => setDetailPopup(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-poppins font-bold uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
                  <Info className="w-3.5 h-3.5" />
                  <span>
                    {detailPopup.kind === 'stat'
                      ? `Repère clé · Module ${module.moduleNumber}`
                      : `Thème clé · Module ${module.moduleNumber}`}
                  </span>
                </span>
                <h4 className="font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white break-words">
                  {detailPopup.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setDetailPopup(null)}
                aria-label="Fermer les détails"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailPopup.subtitle && (
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-950 text-xs sm:text-sm text-[#0C4A6E] dark:text-slate-100 font-medium leading-relaxed">
                {detailPopup.subtitle}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-poppins font-bold uppercase text-[#0369A1] dark:text-[#FACC15]">
                Explication dans le cours
              </p>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                {detailPopup.contextSentence}
              </p>
            </div>

            {detailPopup.details.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-poppins font-bold uppercase text-[#0369A1] dark:text-[#FACC15]">
                  Points importants à retenir
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                  {detailPopup.details.map((d, i) => (
                    <li key={i} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-[#0369A1] dark:text-[#FACC15] font-bold shrink-0">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detailPopup.sources.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="text-[11px] font-poppins font-bold uppercase text-slate-500 dark:text-slate-400">
                  Sources officielles associées
                </p>
                <div className="flex flex-wrap gap-2">
                  {detailPopup.sources.map((src, i) =>
                    src.url ? (
                      <a
                        key={i}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-[#0369A1] dark:text-[#FACC15] hover:underline"
                      >
                        <span>{src.label}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ) : (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-300"
                      >
                        {src.label}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

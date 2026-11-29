import { useEffect, useRef, useState } from "react";
import type { ListeningCue } from "../types/quiz";
import { formatDuration } from "../lib/storage";
import { HeadphonesIcon, PauseIcon, PlayIcon } from "./Icons";

interface ListeningAudioPlayerProps {
  src: string;
  title?: string;
  cues?: ListeningCue[];
  expectedDuration?: number;
  seekTrigger?: { time: number; seq: number } | null;
}

const RATES = [0.75, 0.9, 1, 1.2, 1.5];

export function ListeningAudioPlayer({
  src,
  title,
  cues = [],
  expectedDuration,
  seekTrigger,
}: ListeningAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(expectedDuration || 0);
  const [rate, setRate] = useState(1);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeSrc, setActiveSrc] = useState(src);
  const triedRemoteFallback = useRef(false);

  useEffect(() => {
    setActiveSrc(src);
    triedRemoteFallback.current = false;
    setCur(0);
    setDur(expectedDuration || 0);
    setLoopA(null);
    setLoopB(null);
    setPlaying(false);
    setErrorMsg("");
  }, [expectedDuration, src]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const a = audioRef.current;
      if (!a) return;
      if (ev.code === "Space") {
        ev.preventDefault();
        if (a.paused) a.play().catch(() => {});
        else a.pause();
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        const next = Math.max(0, a.currentTime - 5);
        a.currentTime = next;
        setCur(next);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        const next = Math.min(dur || a.duration || 0, a.currentTime + 5);
        a.currentTime = next;
        setCur(next);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dur]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a || !seekTrigger) return;
    const targetTime = Math.max(0, Math.min(seekTrigger.time, dur || seekTrigger.time));
    a.currentTime = targetTime;
    setCur(targetTime);
    a.play().catch(() => {});
  }, [dur, seekTrigger]);

  const togglePlay = async () => {
    const a = audioRef.current;
    if (!a) return;
    try {
      if (a.paused) {
        await a.play();
        setErrorMsg("");
      } else {
        a.pause();
      }
    } catch {
      setErrorMsg("浏览器阻止了播放或音频文件尚未加载，请重试。");
    }
  };

  const jumpBy = (delta: number) => {
    const a = audioRef.current;
    if (!a) return;
    const next = Math.max(0, Math.min(a.currentTime + delta, dur || a.duration || 0));
    a.currentTime = next;
    setCur(next);
  };

  const jumpTo = (sec: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, sec);
    setCur(a.currentTime);
    if (a.paused) {
      a.play().catch(() => {});
    }
  };

  const visibleCues =
    cues.length > 0 &&
    dur > 0 &&
    (!expectedDuration || Math.abs(expectedDuration - dur) < 3)
      ? cues.filter((c) => Number.isFinite(c.start) && c.start >= 0 && c.start < dur)
      : [];

  return (
    <div className="audio-player-card">
      <audio
        ref={audioRef}
        src={activeSrc}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(ev) => {
          const t = ev.currentTarget.currentTime;
          if (loopA !== null && loopB !== null && loopB > loopA + 1 && t >= loopB) {
            ev.currentTarget.currentTime = loopA;
            setCur(loopA);
            return;
          }
          setCur(t);
        }}
        onLoadedMetadata={(ev) => {
          const d = ev.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDur(d);
          ev.currentTarget.playbackRate = rate;
        }}
        onError={() => {
          // If opened via local standalone HTML without local ./audio, fall back cleanly to GitHub Pages hosted audio
          if (!triedRemoteFallback.current && activeSrc.startsWith("./audio/")) {
            triedRemoteFallback.current = true;
            const file = activeSrc.slice("./audio/".length);
            setActiveSrc(`https://jaylou-x.github.io/ge-writing-drill/audio/${file}`);
            return;
          }
          setErrorMsg("音频加载失败，请确认网络连接或同目录下是否存在 audio/*.m4a 文件。");
        }}
      />

      <div className="audio-top-row">
        <div className="audio-left">
          <button
            type="button"
            className={`audio-play-btn${playing ? " playing" : ""}`}
            onClick={togglePlay}
            aria-label={playing ? "暂停音频" : "播放音频"}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>

          <div className="audio-title-wrap">
            <div className="audio-title">
              <HeadphonesIcon />
              <span>{title || "六级真题听力原声"}</span>
            </div>
            <div className="audio-time tabular">
              {formatDuration(cur)} / {dur > 0 ? formatDuration(dur) : "--:--"}
            </div>
          </div>
        </div>

        <div className="audio-controls-right">
          <button
            type="button"
            className="btn small"
            onClick={() => jumpBy(-5)}
            title="后退 5 秒"
          >
            -5s
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => jumpBy(10)}
            title="快进 10 秒 (快捷键 → +5s)"
          >
            +10s
          </button>

          <button
            type="button"
            className={`btn small${loopA !== null ? " active-toggle" : ""}`}
            onClick={() => {
              if (loopA === null) {
                setLoopA(cur);
                setLoopB(null);
              } else if (loopB === null && cur > loopA + 1) {
                setLoopB(cur);
                jumpTo(loopA);
              } else {
                setLoopA(null);
                setLoopB(null);
              }
            }}
            title="精听 A-B 句段循环（空格播放/暂停，←/→ 微调）"
          >
            {loopA === null
              ? "设A点循环"
              : loopB === null
              ? `A=${formatDuration(loopA)} · 设B点`
              : `循环 ${formatDuration(loopA)}–${formatDuration(loopB)} ✕`}
          </button>

          <div className="rate-pills" role="group" aria-label="播放倍速">
            {RATES.map((r) => (
              <button
                key={r}
                type="button"
                className={`fpill${rate === r ? " active" : ""}`}
                onClick={() => {
                  setRate(r);
                  if (audioRef.current) audioRef.current.playbackRate = r;
                }}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="audio-scrub-wrap">
        <input
          type="range"
          className="audio-range"
          min={0}
          max={dur || 100}
          step={0.5}
          value={cur}
          aria-label="听力进度条"
          onChange={(ev) => {
            const v = Number(ev.target.value);
            setCur(v);
            if (audioRef.current) audioRef.current.currentTime = v;
          }}
        />
      </div>

      {visibleCues.length > 0 && (
        <div className="audio-cues">
          <span className="audio-cue-caption">篇目定位跳转：</span>
          {visibleCues.map((c) => {
            const isActive =
              cur >= c.start &&
              (visibleCues.find((n) => n.number === c.number + 1)?.start ?? dur + 1) > cur;
            return (
              <button
                key={c.number}
                type="button"
                className={`fpill${isActive ? " active" : ""}`}
                onClick={() => jumpTo(c.start)}
                title={`跳转到 Q${c.from}–${c.to} (${formatDuration(c.start)})`}
              >
                Q{c.from}–{c.to} ({formatDuration(c.start)})
              </button>
            );
          })}
        </div>
      )}

      {errorMsg && <div className="audio-error">{errorMsg}</div>}
    </div>
  );
}

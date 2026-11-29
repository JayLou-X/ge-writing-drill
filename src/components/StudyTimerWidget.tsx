import { useEffect, useState } from "react";
import { formatDuration } from "../lib/storage";
import { CloseIcon, PauseIcon, PlayIcon, TimerIcon } from "./Icons";

type TimerModeId = "pomodoro" | "drill" | "mock" | "stopwatch";

const MODES: Array<{ id: TimerModeId; label: string; seconds: number; hint: string }> = [
  { id: "pomodoro", label: "25m 番茄", seconds: 25 * 60, hint: "高效精刷单篇阅读或 1 组听力" },
  { id: "drill", label: "45m 专项", seconds: 45 * 60, hint: "适合完成全套客观题或写译双练" },
  { id: "mock", label: "125m 模考", seconds: 125 * 60, hint: "完整模拟六级考场总时长" },
  { id: "stopwatch", label: "正计时", seconds: 0, hint: "自由计时，结束后可手动记入今日时长" },
];

interface StudyTimerWidgetProps {
  open: boolean;
  onClose: () => void;
  onRunningChange: (badge: string | null) => void;
  onCompleteSession: (minutes: number) => void;
  onToast: (msg: string) => void;
}

export function StudyTimerWidget({
  open,
  onClose,
  onRunningChange,
  onCompleteSession,
  onToast,
}: StudyTimerWidgetProps) {
  const [modeId, setModeId] = useState<TimerModeId>("pomodoro");
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const activeMode = MODES.find((m) => m.id === modeId) || MODES[0];

  useEffect(() => {
    if (!running) {
      onRunningChange(null);
      return;
    }
    onRunningChange(formatDuration(seconds));
  }, [onRunningChange, running, seconds]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((prev) => {
        if (modeId === "stopwatch") {
          return prev + 1;
        }
        if (prev <= 1) {
          setRunning(false);
          const mins = Math.max(1, Math.round(activeMode.seconds / 60));
          onCompleteSession(mins);
          onToast(`${activeMode.label}完成！已记入今日学习 +${mins} 分钟`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeMode.label, activeMode.seconds, modeId, onCompleteSession, onToast, running]);

  const selectMode = (nextId: TimerModeId) => {
    const target = MODES.find((m) => m.id === nextId) || MODES[0];
    setRunning(false);
    setModeId(nextId);
    setSeconds(target.seconds);
  };

  const resetTimer = () => {
    setRunning(false);
    setSeconds(activeMode.seconds);
  };

  const logStopwatch = () => {
    const mins = Math.max(1, Math.round(seconds / 60));
    onCompleteSession(mins);
    onToast(`已记录本次学习时长 +${mins} 分钟`);
    setRunning(false);
    setSeconds(0);
  };

  if (!open) return null;

  return (
    <div className="timer-popover" role="dialog" aria-label="学习计时器" data-stylus-ui="true">
      <div className="timer-pop-head">
        <span className="timer-pop-title">
          <TimerIcon />
          <span>学习计时与番茄钟</span>
        </span>
        <button type="button" className="btn small ghost" onClick={onClose} aria-label="关闭计时器">
          <CloseIcon />
        </button>
      </div>

      <div className="timer-mode-grid">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`fpill${modeId === m.id ? " active" : ""}`}
            onClick={() => selectMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="timer-clock-box">
        <div className="timer-clock mono tabular">{formatDuration(seconds)}</div>
        <div className="practice-meta">{activeMode.hint}</div>
      </div>

      <div className="timer-actions">
        <button
          type="button"
          className="btn small primary"
          onClick={() => {
            if (modeId !== "stopwatch" && seconds === 0) {
              setSeconds(activeMode.seconds);
            }
            setRunning((v) => !v);
          }}
        >
          {running ? <PauseIcon /> : <PlayIcon />}
          <span>{running ? "暂停" : seconds === 0 && modeId !== "stopwatch" ? "重新开始" : "开始计时"}</span>
        </button>
        <button type="button" className="btn small" onClick={resetTimer}>
          重置
        </button>
        {modeId === "stopwatch" && seconds >= 60 && (
          <button type="button" className="btn small" onClick={logStopwatch}>
            记入时长 (+{Math.max(1, Math.round(seconds / 60))}m)
          </button>
        )}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { parseNum } from "../lib/macros";

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // ignore audio errors
  }
  try {
    navigator.vibrate?.([120, 70, 120]);
  } catch {
    // ignore vibrate errors
  }
}

function fmtSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function RestTimerBar() {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [initialSeconds, setInitialSeconds] = useState(90);
  const [running, setRunning] = useState(false);
  const [doneFlash, setDoneFlash] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState("75");
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setDoneFlash(true);
          playBeep();
          window.setTimeout(() => setDoneFlash(false), 3000);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [running]);

  function startPreset(sec: number) {
    setDoneFlash(false);
    setInitialSeconds(sec);
    setSecondsLeft(sec);
    setRunning(true);
    setCustomOpen(false);
  }

  return (
    <section
      aria-label="Rest timer"
      className={`rounded-2xl border p-3 transition-colors ${
        doneFlash
          ? "border-[#E64815] bg-[#FFF1EC]"
          : "border-[#E2E5E0] bg-white"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              running || doneFlash
                ? "bg-[#E64815] text-white"
                : "bg-[#F5F6F4] text-[#0E1111]"
            }`}
          >
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              {doneFlash ? "Rest Done — Next Set" : "Rest Timer"}
            </div>
            <div className="font-mono-num text-lg leading-tight font-bold text-[#0E1111]">
              {fmtSeconds(secondsLeft)}
            </div>
          </div>
        </div>

        {secondsLeft > 0 ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSecondsLeft((s) => s + 15)}
              className="rounded-lg border border-[#D4D9D3] bg-[#F5F6F4] px-2 py-1.5 font-mono-num text-xs font-semibold text-[#0E1111] active:bg-[#EAEDE9]"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              aria-label={running ? "Pause timer" : "Resume timer"}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111414] text-white"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(0);
                setDoneFlash(false);
              }}
              aria-label="Reset timer"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4D9D3] bg-white text-[#5A6260]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {[
              { label: "60s", sec: 60 },
              { label: "90s", sec: 90 },
              { label: "2m", sec: 120 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => startPreset(p.sec)}
                className="rounded-lg border border-[#D4D9D3] bg-[#F5F6F4] px-2.5 py-1.5 font-mono-num text-xs font-semibold text-[#0E1111] active:bg-[#111414] active:text-white"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCustomOpen((o) => !o)}
              className="rounded-lg border border-[#D4D9D3] bg-white px-2 py-1.5 text-xs font-semibold text-[#5A6260]"
            >
              Custom
            </button>
          </div>
        )}
      </div>

      {customOpen && secondsLeft === 0 && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const sec = Math.max(5, Math.round(parseNum(customText) || initialSeconds));
            startPreset(sec);
          }}
          className="mt-2.5 flex items-center gap-2 border-t border-[#E2E5E0] pt-2.5"
        >
          <input
            type="text"
            inputMode="decimal"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            aria-label="Custom rest seconds"
            placeholder="Seconds"
            className="w-24 rounded-lg border border-[#D4D9D3] bg-[#F9FAF8] px-2.5 py-1.5 font-mono-num text-sm font-semibold text-[#0E1111] focus:border-[#E64815] focus:outline-none"
          />
          <span className="text-xs text-[#5A6260]">sec</span>
          <button
            type="submit"
            className="ml-auto rounded-lg bg-[#E64815] px-3 py-1.5 text-xs font-semibold text-white"
          >
            Start
          </button>
        </form>
      )}
    </section>
  );
}

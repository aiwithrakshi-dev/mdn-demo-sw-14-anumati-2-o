import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

const VIDEO_SRC = "/media/anumati-walkthrough.mp4";
const POSTER_SRC = "/media/anumati-walkthrough-poster.jpg";
const RUNTIME = "1:25";

/**
 * Narrated, looping product walkthrough that starts automatically once the
 * browser allows it. Browsers block autoplay with sound, so the video starts
 * muted and the visitor can turn the narration on (or pause) at any time
 * (WCAG 2.2.2). Visitors who ask for reduced motion get the poster frame with
 * a play button instead of autoplay.
 */
export function WalkthroughVideo({ className }: { className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const startedRef = useRef(false);
  const userPausedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onVolume = () => setMuted(video.muted);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("volumechange", onVolume);

    const tryPlay = () => {
      if (reduceMotion) return;
      if (userPausedRef.current) return;
      if (document.visibilityState === "hidden") return;
      void video
        .play()
        .then(() => {
          startedRef.current = true;
        })
        .catch(() => setPlaying(false));
    };

    // Start when the frame is on screen and stop decoding when it leaves.
    // A scroll check is used instead of IntersectionObserver because the
    // observer can miss the first entry on tall mobile layouts.
    const checkVisibility = () => {
      const rect = video.getBoundingClientRect();
      const visible =
        rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
      if (visible) tryPlay();
      else if (startedRef.current) video.pause();
    };

    window.addEventListener("scroll", checkVisibility, { passive: true });
    window.addEventListener("resize", checkVisibility);
    document.addEventListener("visibilitychange", checkVisibility);
    video.addEventListener("canplay", checkVisibility);
    video.addEventListener("loadeddata", checkVisibility);
    checkVisibility();

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("volumechange", onVolume);
      video.removeEventListener("canplay", checkVisibility);
      video.removeEventListener("loadeddata", checkVisibility);
      window.removeEventListener("scroll", checkVisibility);
      window.removeEventListener("resize", checkVisibility);
      document.removeEventListener("visibilitychange", checkVisibility);
    };
  }, []);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      // A click is a user gesture, so the narration can start with sound.
      video.muted = false;
      void video.play().catch(() => setPlaying(false));
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  }, []);

  const toggleSound = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    if (!video.muted && video.paused) {
      userPausedRef.current = false;
      void video.play().catch(() => setPlaying(false));
    }
  }, []);

  const buttonClass =
    "flex h-8 items-center gap-2 rounded-full border border-line bg-surface px-3 text-ink transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2";

  return (
    <figure className={cn("relative", className)}>
      <div className="relative overflow-hidden rounded-lg border border-line bg-ink">
        <span className="pointer-events-none absolute left-2 top-2 z-10 size-4 border-l border-t border-paper/40" aria-hidden="true" />
        <span className="pointer-events-none absolute right-2 top-2 z-10 size-4 border-r border-t border-paper/40" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-2 left-2 z-10 size-4 border-b border-l border-paper/40" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-2 right-2 z-10 size-4 border-b border-r border-paper/40" aria-hidden="true" />

        <video
          ref={videoRef}
          className="aspect-video w-full bg-ink object-cover"
          poster={POSTER_SRC}
          muted
          loop
          playsInline
          preload="metadata"
          aria-describedby="walkthrough-transcript"
        >
          <source src={VIDEO_SRC} type="video/mp4" />
          Your browser cannot play this video. The chapters it covers are listed below.
        </video>
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "Pause the walkthrough video" : "Play the walkthrough video with narration"}
            className={buttonClass}
          >
            {playing ? (
              <Pause className="size-3.5" aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            <span className="label-mono text-[10px] uppercase tracking-[0.12em]">
              {playing ? "Pause" : "Play"}
            </span>
            <span className="label-mono text-[10px] tabular-nums text-ink-2">{RUNTIME}</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={!muted}
            aria-label={muted ? "Turn the narration on" : "Mute the narration"}
            className={buttonClass}
          >
            {muted ? (
              <VolumeX className="size-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="size-3.5" aria-hidden="true" />
            )}
            <span className="label-mono text-[10px] uppercase tracking-[0.12em]">
              {muted ? "Sound off" : "Sound on"}
            </span>
          </button>
          <span className="label-mono text-[11px] uppercase tracking-[0.1em] text-ink-2">
            Fig. 02 — a pre-check, start to shareable report
          </span>
        </div>
        <span className="label-mono text-[11px] uppercase tracking-[0.1em] text-ink-2">
          Narrated · captioned · recorded from the demo workspace
        </span>
      </figcaption>

      <p id="walkthrough-transcript" className="sr-only">
        One minute twenty-five second narrated screen recording of Anumati with on-screen captions
        and a mydesignnexus watermark. Chapter one introduces the product: it measures a drawing
        against versioned Karnataka building bylaws before the plan reaches the authority. Chapter
        two shows the dashboard, where active projects, open failures and checks needing attention
        are collected in one view. Chapter three opens the 30 by 40 corner house project, showing a
        compliance score of 70 percent and open findings, then runs a fresh pre-check against the
        pinned rule pack version. Chapter four explains the check findings: every finding cites its
        clause, the measured value, the allowed value and a computed fix. Chapter five shows the
        revisions tab and the compare-revisions diff. Chapter six shows the document checklist that
        tracks missing, expiring and expired items and blocks submission until the file is
        complete. Chapter seven covers recording the submission, following the authority's decision
        and answering queries, with every change on the audit trail. Chapter eight approves the
        report, exports the PDF and creates a read-only share link with an expiry date and a view
        count. Chapter nine closes on roles, versioned rule packs and workspace activity, and
        restates that Anumati is a pre-check, not an approval. The video ends with the credit
        "Design and developed by mydesignnexus — https://www.mydesignnexus.in/".
      </p>
    </figure>
  );
}

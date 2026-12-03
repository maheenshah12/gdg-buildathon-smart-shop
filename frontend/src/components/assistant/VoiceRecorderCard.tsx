"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { ErrorState } from "@/components/shared/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { submitVoiceCommand } from "@/lib/api/voice";
import { useI18n } from "@/lib/i18n/context";
import type { AgentResponse, ApiServiceResult } from "@/types/api";

type RecorderPhase = "idle" | "recording" | "recorded";

interface VoiceRecorderCardProps {
  onVoiceSubmitted: (params: {
    durationSeconds: number;
    result: ApiServiceResult<AgentResponse>;
  }) => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VoiceRecorderCard({ onVoiceSubmitted }: VoiceRecorderCardProps) {
  const { t, locale } = useI18n();
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const retryKey=useRef<string|null>(null);
  const [submitted,setSubmitted]=useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const discardOnStopRef = useRef(false);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopStreamTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      stopStreamTracks();
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl, stopStreamTracks, stopTimer]);

  const clearRecordedAudio = useCallback(() => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setSubmitted(false);retryKey.current=null;
    setAudioUrl(null);
    setRecordedBlob(null);
    setElapsedSeconds(0);
    setPhase("idle");
  }, [audioUrl]);

  const startRecording = async () => {
    setMicError(null);

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(t.assistant.micUnsupportedError);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];
      discardOnStopRef.current = false;

      const mimeType=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/webm","audio/ogg"].find(type=>MediaRecorder.isTypeSupported(type));
      if (!mimeType) {stopStreamTracks();setMicError("This browser cannot record a supported format. Use Chrome or Firefox with WebM/Opus or OGG.");return;}
      const recorder = new MediaRecorder(stream,{mimeType});
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopStreamTracks();

        if (discardOnStopRef.current) {
          chunksRef.current = [];
          setElapsedSeconds(0);
          setPhase("idle");
          return;
        }

        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
        }
        const nextUrl = URL.createObjectURL(blob);
        retryKey.current=crypto.randomUUID();setSubmitted(false);
        setRecordedBlob(blob);
        setAudioUrl(nextUrl);
        setPhase("recorded");
      };

      recorder.start();
      setElapsedSeconds(0);
      setPhase("recording");

      const startedAt=Date.now();
      timerRef.current = window.setInterval(() => {
        const seconds=Math.floor((Date.now()-startedAt)/1000);
        setElapsedSeconds(seconds);
        if(seconds>=59 && recorder.state==="recording") recorder.stop();
      }, 1000);
    } catch {
      stopStreamTracks();
      setMicError(t.assistant.micPermissionError);
      setPhase("idle");
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      discardOnStopRef.current = false;
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      discardOnStopRef.current = true;
      mediaRecorderRef.current.stop();
      return;
    }
    clearRecordedAudio();
  };

  const handleSendVoice = async () => {
    if (!recordedBlob || isSending || submitted) return;
    if(recordedBlob.size===0 || recordedBlob.size>10*1024*1024) {setMicError("Use a non-empty recording up to 10 MB.");return;}
    setIsSending(true);
    setMicError(null);

    try {
      const formData = new FormData();
      formData.append("audio", recordedBlob, recordedBlob.type.includes("ogg")?"voice-command.ogg":"voice-command.webm");
      retryKey.current ??= crypto.randomUUID();
      formData.append("idempotency_key",retryKey.current);
      formData.append("language",locale==="ur"?"ur":locale==="ur-Latn"?"roman_ur":"auto");

      const result = await submitVoiceCommand(formData);
      if(result.ok)setSubmitted(true);
      else setMicError(result.error);
      onVoiceSubmitted({
        durationSeconds: elapsedSeconds,
        result,
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Card className="border-emerald-200/80 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Volume2 className="h-5 w-5 text-primary" />
            <span>{t.actions.recordSaleVoice}</span>
          </CardTitle>
          <Badge
            variant={phase === "recording" ? "destructive" : "emerald"}
            className="text-[11px]"
          >
            {phase === "recording"
              ? t.assistant.micRecordingLabel
              : phase === "recorded"
                ? t.assistant.micStoppedLabel
                : t.assistant.micReadyLabel}
          </Badge>
        </div>
        <CardDescription>
          Urdu, Roman Urdu &amp; English · up to 59 seconds
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {micError ? (
          <ErrorState
            message={micError}
            onRetry={() => setMicError(null)}
          />
        ) : null}

        <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-secondary/35 px-4 py-6 text-center">
          {phase === "idle" ? (
            <>
              <button
                type="button"
                onClick={() => void startRecording()}
                aria-label={t.assistant.tapToRecord}
                className="flex h-24 w-24 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform hover:scale-105 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 cursor-pointer"
              >
                <Mic className="h-10 w-10" />
              </button>
              <p className="mt-3 text-sm font-semibold text-foreground">
                {t.assistant.tapToRecord}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                &ldquo;2 kilo cheeni bechi 320 rupay mein&rdquo;
              </p>
            </>
          ) : null}

          {phase === "recording" ? (
            <>
              <div className="relative flex items-center justify-center">
                <span className="absolute h-28 w-28 animate-ping rounded-full bg-red-400/30" />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-md">
                  <Mic className="h-10 w-10" />
                </div>
              </div>
              <p
                className="mt-3 font-mono text-2xl font-bold tracking-wider text-foreground"
                dir="ltr"
              >
                {formatDuration(elapsedSeconds)}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  size="lg"
                  variant="destructive"
                  onClick={stopRecording}
                  aria-label="Stop recording"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>{t.assistant.stopRecording}</span>
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={cancelRecording}
                >
                  <X className="h-4 w-4" />
                  <span>{t.assistant.cancelRecording}</span>
                </Button>
              </div>
            </>
          ) : null}

          {phase === "recorded" && audioUrl ? (
            <div className="w-full space-y-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{t.assistant.micStoppedLabel}</span>
                <span className="font-mono font-semibold text-foreground" dir="ltr">
                  {formatDuration(elapsedSeconds)}
                </span>
              </div>

              <audio
                controls
                src={audioUrl}
                className="w-full"
                aria-label="Recorded voice command playback"
              />

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  className="flex-1"
                  disabled={isSending || submitted}
                  onClick={() => void handleSendVoice()}
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {isSending
                      ? t.assistant.sendingLabel
                      : submitted ? "Submitted" : t.assistant.sendVoiceCommand}
                  </span>
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  disabled={isSending}
                  onClick={clearRecordedAudio}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t.assistant.reRecord}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

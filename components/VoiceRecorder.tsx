'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, RotateCcw, Trash2 } from 'lucide-react';

export interface VoiceRecordingResult {
  file: File;
  previewUrl: string;
  waveform: number[];
  durationSec: number;
  sizeBytes: number;
}

interface VoiceRecorderProps {
  value: VoiceRecordingResult | null;
  onChange: (recording: VoiceRecordingResult | null) => void;
}

const MAX_DURATION_SEC = 30;

async function extractWaveform(blob: Blob, bars = 16): Promise<number[]> {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return Array.from({ length: bars }, (_, i) => 0.35 + ((i % 4) * 0.15));
    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const channel = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let sum = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize && start + j < channel.length; j++) {
        sum += Math.abs(channel[start + j]);
      }
      peaks.push(sum / blockSize);
    }
    try {
      await ctx.close();
    } catch {}
    const maxPeak = Math.max(...peaks, 0.01);
    return peaks.map((p) => Number(Math.min(1, Math.max(0.12, p / maxPeak)).toFixed(3)));
  } catch {
    return Array.from({ length: bars }, (_, i) => 0.3 + ((i * 7) % 10) * 0.06);
  }
}

export function VoiceRecorder({ value, onChange }: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);

  const cleanupStream = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupStream();
    };
  }, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ];
      const mimeType =
        typeof MediaRecorder !== 'undefined'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      const options: MediaRecorderOptions = {
        audioBitsPerSecond: 24000, // ~90 KB for 30s (Free Tier friendly)
        ...(mimeType ? { mimeType } : {}),
      };

      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        cleanupStream();
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const ext = finalMime.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size === 0) return;

        const file = new File([blob], `voice-wing-${Date.now()}.${ext}`, { type: finalMime });
        const previewUrl = URL.createObjectURL(blob);
        const waveform = await extractWaveform(blob, 16);

        onChange({
          file,
          previewUrl,
          waveform,
          durationSec: Math.max(1, elapsedRef.current),
          sizeBytes: file.size,
        });
      };

      recorder.start(250);
      setRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= MAX_DURATION_SEC) {
          stopRecording();
        }
      }, 1000);
    } catch (err: any) {
      cleanupStream();
      setRecording(false);
      setErrorMsg(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow mic access to record a voice wing.'
          : 'Could not start microphone recording.'
      );
    }
  };

  const handleDelete = () => {
    if (value?.previewUrl) {
      try {
        URL.revokeObjectURL(value.previewUrl);
      } catch {}
    }
    onChange(null);
  };

  const handleReRecord = () => {
    handleDelete();
    startRecording();
  };

  return (
    <div className="space-y-2.5 rounded-xl bg-[#111111] border border-[#2A2A2A] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#FAFAFA]">
          Voice Wings <span className="text-[#737373] font-normal">(Optional, max 30s)</span>
        </span>
        {value && (
          <span className="font-courier text-[10px] text-[#A3A3A3]">
            {(value.sizeBytes / 1024).toFixed(1)} KB compressed
          </span>
        )}
      </div>

      {!value && !recording && (
        <button
          type="button"
          onClick={startRecording}
          className="w-full py-2.5 px-4 rounded-lg border border-dashed border-[#2A2A2A] hover:border-[#FAFAFA]/50 bg-[#0A0A0A] text-xs font-medium text-[#FAFAFA] flex items-center justify-center gap-2 transition-colors"
        >
          <Mic className="w-3.5 h-3.5 text-[#E5C158]" />
          <span>Record Voice Note (shapes butterfly wings)</span>
        </button>
      )}

      {recording && (
        <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#0A0A0A] border border-[#E5C158]/40">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <span className="font-mono text-xs text-[#FAFAFA]">
              Recording {elapsedSec}s / {MAX_DURATION_SEC}s
            </span>
          </div>
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAFAFA] text-[#050505] text-xs font-semibold"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Stop</span>
          </button>
        </div>
      )}

      {value && !recording && (
        <div className="space-y-2.5">
          <audio src={value.previewUrl} controls className="w-full h-9" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-end gap-0.5 h-5" aria-hidden="true">
              {value.waveform.map((v, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-[#E5C158]/80"
                  style={{ height: `${Math.max(20, Math.round(v * 100))}%` }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReRecord}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#2A2A2A] text-[11px] text-[#FAFAFA] hover:border-white/50"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Re-record</span>
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#2A2A2A] text-[11px] text-rose-400 hover:border-rose-400"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && <p className="text-[11px] text-rose-400">{errorMsg}</p>}
    </div>
  );
}

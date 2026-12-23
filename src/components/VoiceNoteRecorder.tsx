import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2 } from 'lucide-react';
import { triggerHaptic } from '../lib/sound';

interface VoiceNoteRecorderProps {
  valueUrl: string | null;
  durationSec: number;
  onChange: (dataUrl: string | null, durationSec: number) => void;
}

const MAX_SEC = 60;

export const VoiceNoteRecorder: React.FC<VoiceNoteRecorderProps> = ({
  valueUrl,
  durationSec,
  onChange,
}) => {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const cleanupStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => cleanupStream, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
    triggerHaptic('tap');
  };

  const startRecording = async () => {
    setErrMsg(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrMsg('Enregistrement vocal non disponible sur ce navigateur.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsed(0);

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const finalSec = Math.max(1, elapsedRef.current);
        cleanupStream();
        if (blob.size > 1_200_000) {
          setErrMsg('Note vocale trop lourde. Essayez un message plus court (30–45 s).');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            onChange(reader.result, finalSec);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setRecording(true);
      triggerHaptic('tap');

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
        if (elapsedRef.current >= MAX_SEC) {
          stopRecording();
        }
      }, 1000);
    } catch {
      setErrMsg('Micro refusé ou indisponible. Vous pouvez répondre par écrit.');
      cleanupStream();
    }
  };

  return (
    <div className="space-y-2">
      {valueUrl ? (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] px-3 py-2">
          <audio controls src={valueUrl} className="h-8 flex-1 min-w-[160px]" aria-label="Aperçu de la note vocale" />
          <span className="text-[11px] text-[#6A5F69] tabular-nums">{durationSec}s</span>
          <button
            type="button"
            aria-label="Supprimer la note vocale"
            onClick={() => onChange(null, 0)}
            className="w-8 h-8 rounded-lg border border-[#EBCBCB] bg-[#FDF2F2] flex items-center justify-center text-[#8E1C2E]"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : recording ? (
        <button
          type="button"
          onClick={stopRecording}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl bg-[#8E1C2E] text-white text-xs font-medium"
        >
          <Square className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
          <span className="tabular-nums">Arrêter ({elapsed}s / {MAX_SEC}s)</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void startRecording()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-xl border border-[#E6DFD5] bg-white text-xs font-medium text-[#1E1821] hover:border-[#7C223D]"
        >
          <Mic className="w-3.5 h-3.5 text-[#7C223D]" aria-hidden="true" />
          <span>Joindre une note vocale (max 60s)</span>
        </button>
      )}
      {errMsg && <p className="text-[11px] text-[#8E1C2E]">{errMsg}</p>}
    </div>
  );
};

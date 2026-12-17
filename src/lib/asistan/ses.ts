// Ses tanıma ve sesli okuma. Telefonun kendi tanıma hizmetini kullanır (iPhone'da Apple, Android'de Google,
// web'de tarayıcı): ayrı bir hesap ya da ücret gerekmez. Modül yoksa (eski bir sürüm ya da desteklemeyen
// bir tarayıcı) asistan yazarak çalışmaya devam eder.
import { useCallback, useEffect, useRef, useState } from 'react';

type Sub = { remove: () => void };
interface SpeechModule {
  isRecognitionAvailable: () => boolean;
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  start: (o: Record<string, unknown>) => void;
  stop: () => void;
  abort: () => void;
  addListener: <T>(event: string, cb: (e: T) => void) => Sub;
}

let mod: SpeechModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  mod = require('expo-speech-recognition').ExpoSpeechRecognitionModule as SpeechModule;
} catch {
  mod = null;
}

/** Bu cihazda konuşarak kullanılabilir mi. */
export function canListen(): boolean {
  try {
    return !!mod && mod.isRecognitionAvailable();
  } catch {
    return false;
  }
}

/** Söylenenleri yazıya döken kanca. Ara sonuçlar da gelir; dinleme sessizlikte kendiliğinden biter. */
export function useListen(onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const cb = useRef(onText);
  cb.current = onText;
  const base = useRef('');

  useEffect(() => {
    if (!mod) return;
    const subs = [
      mod.addListener('start', () => setListening(true)),
      mod.addListener('end', () => setListening(false)),
      mod.addListener('result', (e: { results?: { transcript: string }[]; isFinal?: boolean }) => {
        const t = e.results?.[0]?.transcript ?? '';
        const text = [base.current, t].filter(Boolean).join(' ');
        cb.current(text, !!e.isFinal);
        if (e.isFinal) base.current = text;
      }),
      mod.addListener('error', (e: { error?: string }) => {
        setListening(false);
        if (e.error === 'not-allowed') setError('Mikrofon ya da konuşma tanıma izni verilmedi. Telefon ayarlarından izin verebilir ya da yazarak anlatabilirsiniz.');
        else if (e.error === 'no-speech' || e.error === 'aborted') setError('');
        else if (e.error === 'language-not-supported') setError('Bu cihazda Türkçe konuşma tanıma açık değil. Yazarak anlatabilirsiniz.');
        else setError('Ses anlaşılamadı. Bir daha deneyebilir ya da yazarak anlatabilirsiniz.');
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const start = useCallback(async (keep: string) => {
    if (!mod) return;
    setError('');
    try {
      const p = await mod.requestPermissionsAsync();
      if (!p.granted) {
        setError('Mikrofon ya da konuşma tanıma izni verilmedi. Telefon ayarlarından izin verebilir ya da yazarak anlatabilirsiniz.');
        return;
      }
      base.current = keep.trim();
      mod.start({
        lang: 'tr-TR',
        interimResults: true,
        continuous: true,
        addsPunctuation: true,
        iosTaskHint: 'dictation',
        contextualStrings: ['Bey', 'Hanım', '3+1', '2+1', 'site içi', 'bütçe', 'milyon', 'portföy'],
      });
    } catch {
      setListening(false);
      setError('Dinleme başlatılamadı. Yazarak anlatabilirsiniz.');
    }
  }, []);

  const stop = useCallback(() => {
    try {
      mod?.stop();
    } catch {
      setListening(false);
    }
  }, []);

  useEffect(() => () => {
    try {
      mod?.abort();
    } catch {
      /* ekran kapanırken dinleme zaten bitmiş olabilir */
    }
  }, []);

  return { available: !!mod, listening, error, start, stop };
}

/** Kısa bir özeti Türkçe sesli okur; sessiz moddaysa ya da modül yoksa sessizce geçer. */
export function say(text: string) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Speech = require('expo-speech') as { speak: (t: string, o?: Record<string, unknown>) => void };
    Speech.speak(text, { language: 'tr-TR', rate: 1.0 });
  } catch {
    /* okunamazsa ekrandaki yazı yeter */
  }
}

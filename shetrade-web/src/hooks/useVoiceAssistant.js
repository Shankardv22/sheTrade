import { useCallback, useEffect, useRef, useState } from "react";

const LANG_LOCALE = {
  en: "en-IN",
  kn: "kn-IN",
  hi: "hi-IN",
};

export function useVoiceAssistant({ language = "en", onTranscript }) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const SpeechRecognition =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);
  const voiceSupported = Boolean(SpeechRecognition);
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (!SpeechRecognition) return false;
    try {
      const rec = new SpeechRecognition();
      rec.lang = LANG_LOCALE[language] || "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript || "";
        if (text && onTranscriptRef.current) {
          onTranscriptRef.current(text);
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      return true;
    } catch {
      setIsListening(false);
      return false;
    }
  }, [SpeechRecognition, language]);

  const stopSpeaking = useCallback(() => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  }, [ttsSupported]);

  const speak = useCallback(
    (text, langOverride) => {
      if (!ttsSupported || !text) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const targetLocale = LANG_LOCALE[langOverride || language] || "en-IN";
      utter.lang = targetLocale;
      utter.rate = 0.93;
      const voices = window.speechSynthesis.getVoices();
      const matched =
        voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith((langOverride || language).toLowerCase()));
      if (matched) utter.voice = matched;
      utter.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
      };
      utter.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };
      utter.onerror = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };
      window.speechSynthesis.speak(utter);
    },
    [language, ttsSupported]
  );

  const pauseSpeaking = useCallback(() => {
    if (!ttsSupported) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  }, [ttsSupported]);

  const resumeSpeaking = useCallback(() => {
    if (!ttsSupported) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  }, [ttsSupported]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    voiceSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    isPaused,
    startListening,
    stopListening,
    speak,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
  };
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  Download,
  GraduationCap,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Volume2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import { useVoiceAssistant } from "../hooks/useVoiceAssistant";
import BackButton from "../components/BackButton";
import BusinessGrowthPanel from "../components/BusinessGrowthPanel";
import PhotoStudioPanel from "../components/PhotoStudioPanel";
import ContentPricingPanel from "../components/ContentPricingPanel";

const LANG_OPTIONS = [
  { code: "en", label: "English (Default)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
];

const QUICK_MENTOR_QUESTIONS = {
  en: [
    "I want to start selling homemade chocolates. I don't know how to start.",
    "How can I calculate the price of my handmade bag?",
    "How do I take attractive product photos at home?",
    "How do I get my first 20 customers?",
  ],
  kn: [
    "ನಾನು ಹೋಮ್‌ಮೇಡ್ ಚಾಕೊಲೇಟ್ ಮಾರಾಟ ಪ್ರಾರಂಭಿಸಲು ಬಯಸುತ್ತೇನೆ. ಹೇಗೆ ಪ್ರಾರಂಭಿಸಲಿ?",
    "ನನ್ನ ಹ್ಯಾಂಡ್‌ಮೇಡ್ ಬ್ಯಾಗ್ ಬೆಲೆಯನ್ನು ಹೇಗೆ ಲೆಕ್ಕಹಾಕುವುದು?",
    "ಮನೆಯಲ್ಲೇ ಉತ್ತಮ ಉತ್ಪನ್ನದ ಫೋಟೋಗಳನ್ನು ಹೇಗೆ ತೆಗೆಯುವುದು?",
  ],
  hi: [
    "मैं घर की बनी चॉकलेट बेचना शुरू करना चाहती हूँ। शुरुआत कैसे करूँ?",
    "मैं अपने हैंडमेड बैग की कीमत कैसे तय करूँ?",
    "घर पर आकर्षक प्रोडक्ट फोटो कैसे लें?",
  ],
};

function getSessionId() {
  const key = "shetrade_mentor_session";
  let val = localStorage.getItem(key);
  if (!val) {
    val = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(key, val);
  }
  return val;
}

export default function AIMentorPage() {
  const { user, notify } = useStore();
  const { t, i18n } = useTranslation();
  const [section, setSection] = useState("mentor");
  const language = ["en", "kn", "hi"].includes(i18n.language) ? i18n.language : "en";
  const setLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };
  const [levelFilter, setLevelFilter] = useState("all");

  const [modules, setModules] = useState([]);
  const [selectedModuleId, setSelectedModuleId] = useState(1);
  const [quizAnswer, setQuizAnswer] = useState(null);
  const [exerciseNote, setExerciseNote] = useState("");
  const [savingProgress, setSavingProgress] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [sellerProducts, setSellerProducts] = useState([]);

  const sessionId = useMemo(() => getSessionId(), []);

  const loadCurriculumAndHistory = useCallback(async () => {
    try {
      const [curRes, histRes] = await Promise.all([
        api.getMentorCurriculum(),
        api.getMentorHistory(user ? "" : sessionId),
      ]);
      setModules(curRes.modules || []);
      if (histRes.messages?.length) {
        setMessages(histRes.messages);
      } else {
        setMessages([
          {
            role: "assistant",
            language: "en",
            message:
              "Hello! I am your SheTrade AI Business Mentor. Ask me anything about starting a home business, pricing your handmade products, packaging, photography, or growing your studio—by typing or using your microphone.",
          },
        ]);
      }
    } catch (err) {
      notify(err.message || "Could not connect to AI Mentor service.", "error");
    }
  }, [user, sessionId, notify]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadCurriculumAndHistory();
    });
    return () => {
      cancelled = true;
    };
  }, [loadCurriculumAndHistory]);

  useEffect(() => {
    if (user && ["seller", "admin"].includes(user.role)) {
      api
        .getMyProducts()
        .then((res) => setSellerProducts(res.products || []))
        .catch(() => {});
    }
  }, [user]);

  const sendMentorQuestion = useCallback(
    async (textOverride, speakReply = false) => {
      const q = (textOverride ?? chatInput).trim();
      if (!q || chatLoading) return;

      setMessages((prev) => [...prev, { role: "user", message: q, language }]);
      setChatInput("");
      try {
        setChatLoading(true);
        const res = await api.mentorChat({
          message: q,
          language,
          session_id: user ? null : sessionId,
        });
        const assistantMsg = {
          role: "assistant",
          message: res.reply,
          language: res.language,
          engine_mode: res.engine_mode,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        return { ...assistantMsg, speakReply };
      } catch (err) {
        notify(err.message || "Mentor could not reply.", "error");
        return null;
      } finally {
        setChatLoading(false);
      }
    },
    [chatInput, chatLoading, language, user, sessionId, notify]
  );

  const voice = useVoiceAssistant({
    language,
    onTranscript: async (transcript) => {
      setChatInput(transcript);
      const res = await sendMentorQuestion(transcript, true);
      if (res?.message) {
        voice.speak(res.message, res.language);
      }
    },
  });

  const handleAskAndSpeak = async (e) => {
    e.preventDefault();
    const res = await sendMentorQuestion(chatInput, false);
    if (res?.message && section === "voice_mentor") {
      voice.speak(res.message, res.language);
    }
  };

  const handleClearChat = async () => {
    voice.stopSpeaking();
    try {
      await api.clearMentorHistory(user ? "" : sessionId);
      setMessages([
        {
          role: "assistant",
          language,
          message:
            language === "kn"
              ? "ಸಂಭಾಷಣೆ ಸ್ವಚ್ಛಗೊಳಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಮುಂದಿನ ವ್ಯವಹಾರ ಪ್ರಶ್ನೆಯನ್ನು ಕೇಳಿ."
              : language === "hi"
              ? "बातचीत साफ कर दी गई है। अपना अगला व्यवसाय सवाल पूछें।"
              : "Conversation cleared. Ask your next business question whenever you are ready.",
        },
      ]);
    } catch (err) {
      notify(err.message || "Could not clear history.", "error");
    }
  };

  const activeModule = useMemo(
    () => modules.find((m) => m.id === selectedModuleId) || modules[0] || null,
    [modules, selectedModuleId]
  );

  const filteredModules = useMemo(
    () =>
      levelFilter === "all"
        ? modules
        : modules.filter((m) => m.level === levelFilter),
    [modules, levelFilter]
  );

  const completedCount = modules.filter((m) => m.progress?.completed).length;
  const recommendedNext = modules.find((m) => !m.progress?.completed) || modules[0];

  const handleCompleteModule = async () => {
    if (!activeModule) return;
    if (!user) {
      notify("Sign in to save your learning progress and quiz score.", "error");
      return;
    }
    const isQuizCorrect = quizAnswer === activeModule.quiz?.answerIndex;
    const score = quizAnswer === null ? 0 : isQuizCorrect ? 100 : 50;
    try {
      setSavingProgress(true);
      await api.saveMentorProgress({
        module_id: activeModule.id,
        module_slug: activeModule.slug,
        level: activeModule.level,
        completed: true,
        quiz_score: score,
        exercise_notes: exerciseNote,
      });
      notify(
        isQuizCorrect
          ? "Lesson completed with 100% quiz score!"
          : "Lesson saved as completed!"
      );
      await loadCurriculumAndHistory();
    } catch (err) {
      notify(err.message || "Could not save progress.", "error");
    } finally {
      setSavingProgress(false);
    }
  };

  const downloadNotes = () => {
    if (!activeModule) return;
    const title = activeModule.title?.[language] || activeModule.title?.en;
    const steps = activeModule.steps?.[language] || activeModule.steps?.en || [];
    const example = activeModule.example?.[language] || activeModule.example?.en || "";
    const exercise = activeModule.exercise?.[language] || activeModule.exercise?.en || "";
    const content = [
      `SheTrade AI Business Mentor — Lesson ${activeModule.id}: ${title}`,
      `Level: ${activeModule.level.toUpperCase()}`,
      "",
      "Step-by-Step Guide:",
      ...steps.map((s, i) => `${i + 1}. ${s}`),
      "",
      example,
      "",
      `Practical Exercise: ${exercise}`,
      exerciseNote ? `\nMy Notes:\n${exerciseNote}` : "",
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shetrade-lesson-${activeModule.id}-${activeModule.slug}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === "assistant");

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/" />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 28,
          }}
        >
          <div>
            <span className="eyebrow">{t("mentor.eyebrow")}</span>
            <h1 className="serif" style={{ fontSize: "clamp(2.1rem, 3.8vw, 3.2rem)", marginTop: 6 }}>
              {t("mentor.title")}
            </h1>
            <p style={{ color: "var(--charcoal-soft)", maxWidth: 620, marginTop: 6 }}>
              {t("mentor.subtitle")}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <label htmlFor="mentor-lang" className="eyebrow">Language</label>
            <select
              id="mentor-lang"
              className="select"
              style={{ width: "auto", minWidth: 180 }}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {LANG_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="dashboard-shell">
          <aside className="dashboard-nav">
            <button
              type="button"
              className={`dashboard-tab ${section === "mentor" ? "active" : ""}`}
              onClick={() => setSection("mentor")}
            >
              <GraduationCap size={16} /> Business Mentor & Lessons
            </button>
            <button
              type="button"
              className={`dashboard-tab ${section === "voice_mentor" ? "active" : ""}`}
              onClick={() => setSection("voice_mentor")}
            >
              <Mic size={16} /> AI Voice Mentor
            </button>
            <button
              type="button"
              className={`dashboard-tab ${section === "growth" ? "active" : ""}`}
              onClick={() => setSection("growth")}
            >
              <TrendingUp size={16} /> Business Growth AI
            </button>
            <button
              type="button"
              className={`dashboard-tab ${section === "photo_studio" ? "active" : ""}`}
              onClick={() => setSection("photo_studio")}
            >
              <Camera size={16} /> AI Product Photo Studio
            </button>
            <button
              type="button"
              className={`dashboard-tab ${section === "content_pricing" ? "active" : ""}`}
              onClick={() => setSection("content_pricing")}
            >
              <Calculator size={16} /> Description & Smart Pricing
            </button>
            <Link to="/assistant" className="dashboard-tab">
              <Sparkles size={16} /> Voice & Image Shopping →
            </Link>
          </aside>

          <div>
            {/* SECTION 1: INTERACTIVE CURRICULUM + CHAT */}
            {section === "mentor" && (
              <div style={{ display: "grid", gap: 24 }}>
                {/* Progress Overview */}
                <div className="panel" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
                  <div>
                    <span className="eyebrow">Learning Progress</span>
                    <h2 className="serif" style={{ fontSize: "1.65rem", marginTop: 4 }}>
                      {completedCount} of {modules.length || 15} Lessons Completed
                    </h2>
                    {recommendedNext && (
                      <p style={{ fontSize: "0.86rem", color: "var(--charcoal-soft)", margin: "4px 0 0" }}>
                        Recommended next: <strong>{recommendedNext.title?.[language] || recommendedNext.title?.en}</strong>
                      </p>
                    )}
                  </div>
                  <div style={{ minWidth: 220 }}>
                    <div style={{ height: 10, background: "var(--beige)", marginBottom: 6 }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${modules.length ? (completedCount / modules.length) * 100 : 0}%`,
                          background: "var(--sage)",
                        }}
                      />
                    </div>
                    <span style={{ fontSize: "0.76rem", color: "var(--charcoal-soft)" }}>
                      {user ? "Saved to your SheTrade profile" : "Sign in to save lesson progress"}
                    </span>
                  </div>
                </div>

                {/* Lessons + Active Lesson Detail */}
                <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 0.9fr) 1.3fr", gap: 24, alignItems: "start" }}>
                  <div className="panel" style={{ padding: 18 }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                      {["all", "beginner", "intermediate", "advanced"].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          className={`btn btn-sm ${levelFilter === lvl ? "btn-primary" : "btn-secondary"}`}
                          onClick={() => setLevelFilter(lvl)}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: "grid", gap: 6, maxHeight: 540, overflowY: "auto" }}>
                      {filteredModules.map((mod) => (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => {
                            setSelectedModuleId(mod.id);
                            setQuizAnswer(null);
                            setExerciseNote(mod.progress?.exercise_notes || "");
                          }}
                          style={{
                            textAlign: "left",
                            padding: "10px 12px",
                            border: "1px solid var(--border)",
                            background: selectedModuleId === mod.id ? "var(--beige)" : "var(--white)",
                            cursor: "pointer",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--sage)" }}>
                              Lesson {mod.id} · {mod.level}
                            </div>
                            <strong style={{ fontSize: "0.88rem" }}>
                              {mod.title?.[language] || mod.title?.en}
                            </strong>
                          </div>
                          {mod.progress?.completed && (
                            <CheckCircle2 size={16} color="#3f4635" style={{ flexShrink: 0 }} />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeModule && (
                    <div className="panel">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                        <div>
                          <span className="status-tag">{activeModule.level}</span>
                          <h2 className="serif" style={{ fontSize: "2rem", marginTop: 8 }}>
                            {activeModule.title?.[language] || activeModule.title?.en}
                          </h2>
                        </div>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={downloadNotes}>
                          <Download size={14} /> Notes
                        </button>
                      </div>

                      <p style={{ color: "var(--charcoal-soft)", marginBottom: 16 }}>
                        {activeModule.summary?.[language] || activeModule.summary?.en}
                      </p>

                      <h4 style={{ fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>
                        <BookOpen size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                        Step-by-Step Guide
                      </h4>
                      <ol style={{ paddingLeft: 20, display: "grid", gap: 8, marginBottom: 18 }}>
                        {(activeModule.steps?.[language] || activeModule.steps?.en || []).map((st, idx) => (
                          <li key={idx} style={{ fontSize: "0.94rem" }}>{st}</li>
                        ))}
                      </ol>

                      <div className="notice-banner">
                        {activeModule.example?.[language] || activeModule.example?.en}
                      </div>

                      <div style={{ marginBottom: 18 }}>
                        <strong style={{ display: "block", marginBottom: 6, fontSize: "0.9rem" }}>
                          Practical Exercise
                        </strong>
                        <p style={{ fontSize: "0.88rem", color: "var(--charcoal-soft)", marginBottom: 8 }}>
                          {activeModule.exercise?.[language] || activeModule.exercise?.en}
                        </p>
                        <textarea
                          className="textarea"
                          value={exerciseNote}
                          onChange={(e) => setExerciseNote(e.target.value)}
                          placeholder="Write your practice notes or numbers here..."
                        />
                      </div>

                      {activeModule.quiz && (
                        <div style={{ padding: 16, background: "var(--ivory)", border: "1px solid var(--border)", marginBottom: 16 }}>
                          <strong style={{ display: "block", marginBottom: 10 }}>
                            Quick Quiz: {activeModule.quiz.question?.[language] || activeModule.quiz.question?.en}
                          </strong>
                          <div style={{ display: "grid", gap: 8 }}>
                            {(activeModule.quiz.options?.[language] || activeModule.quiz.options?.en || []).map((opt, idx) => (
                              <label key={idx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.9rem", cursor: "pointer" }}>
                                <input
                                  type="radio"
                                  name={`quiz-${activeModule.id}`}
                                  checked={quizAnswer === idx}
                                  onChange={() => setQuizAnswer(idx)}
                                />
                                {opt}
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={savingProgress}
                        onClick={handleCompleteModule}
                      >
                        {savingProgress
                          ? "Saving..."
                          : activeModule.progress?.completed
                          ? "Update Completed Lesson"
                          : "Mark Lesson Complete"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Ask Mentor Chat */}
                <div className="panel">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <div>
                      <span className="eyebrow">Personal Business Teacher</span>
                      <h3 className="serif" style={{ fontSize: "1.7rem", marginTop: 4 }}>
                        Ask the AI Business Mentor
                      </h3>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearChat}>
                      <Trash2 size={14} /> Clear
                    </button>
                  </div>

                  <div style={{ background: "var(--ivory)", border: "1px solid var(--border)", padding: 18, maxHeight: 340, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, marginBottom: 14 }}>
                    {messages.map((m, idx) => (
                      <div
                        key={idx}
                        style={{
                          alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                          maxWidth: "85%",
                          background: m.role === "user" ? "var(--charcoal)" : "var(--white)",
                          color: m.role === "user" ? "var(--ivory)" : "var(--charcoal)",
                          border: "1px solid var(--border)",
                          padding: "12px 16px",
                          whiteSpace: "pre-line",
                          fontSize: "0.92rem",
                        }}
                      >
                        {m.message}
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                    {(QUICK_MENTOR_QUESTIONS[language] || QUICK_MENTOR_QUESTIONS.en).map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => sendMentorQuestion(q)}
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleAskAndSpeak} style={{ display: "flex", gap: 10 }}>
                    <input
                      className="input"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask in English, Kannada, or Hindi..."
                    />
                    <button type="submit" className="btn btn-primary" disabled={chatLoading}>
                      <Send size={15} /> {chatLoading ? "..." : "Ask"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* SECTION 2: AI VOICE BUSINESS MENTOR */}
            {section === "voice_mentor" && (
              <div className="panel" style={{ padding: 32 }}>
                <span className="eyebrow">Hands-Free Learning</span>
                <h2 className="serif" style={{ fontSize: "2.2rem", margin: "8px 0" }}>
                  AI Voice Business Mentor
                </h2>
                <p style={{ color: "var(--charcoal-soft)", marginBottom: 20 }}>
                  Speak naturally in <strong>English</strong>, <strong>Kannada</strong>, or{" "}
                  <strong>Hindi</strong>. Your mentor listens, answers step-by-step, and reads
                  the guidance aloud.
                </p>

                {!voice.voiceSupported && (
                  <div className="notice-banner">
                    Browser speech recognition is unavailable in this browser—you can still type
                    below and listen using text-to-speech playback.
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 20 }}>
                  <button
                    type="button"
                    className={`btn ${voice.isListening ? "btn-rose" : "btn-primary"}`}
                    disabled={!voice.voiceSupported}
                    onClick={voice.isListening ? voice.stopListening : voice.startListening}
                  >
                    {voice.isListening ? <MicOff size={16} /> : <Mic size={16} />}
                    {voice.isListening ? "Stop Listening" : "Start Speaking"}
                  </button>

                  {lastAssistantMsg && voice.ttsSupported && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          voice.speak(lastAssistantMsg.message, lastAssistantMsg.language || language)
                        }
                      >
                        <RotateCcw size={14} /> Replay Response
                      </button>
                      {voice.isSpeaking && !voice.isPaused && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={voice.pauseSpeaking}>
                          <Pause size={14} /> Pause
                        </button>
                      )}
                      {voice.isPaused && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={voice.resumeSpeaking}>
                          <Play size={14} /> Resume
                        </button>
                      )}
                      {voice.isSpeaking && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={voice.stopSpeaking}>
                          <Volume2 size={14} /> Stop Audio
                        </button>
                      )}
                    </>
                  )}

                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearChat}>
                    <Trash2 size={14} /> Clear Conversation
                  </button>
                </div>

                <div style={{ background: "var(--ivory)", border: "1px solid var(--border)", padding: 20, minHeight: 280, maxHeight: 420, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
                  {messages.map((m, idx) => (
                    <div
                      key={idx}
                      style={{
                        alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                        maxWidth: "85%",
                        background: m.role === "user" ? "var(--charcoal)" : "var(--white)",
                        color: m.role === "user" ? "var(--ivory)" : "var(--charcoal)",
                        border: "1px solid var(--border)",
                        padding: "12px 16px",
                        whiteSpace: "pre-line",
                        fontSize: "0.94rem",
                      }}
                    >
                      {m.message}
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAskAndSpeak} style={{ display: "flex", gap: 10 }}>
                  <input
                    className="input"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type or use microphone: e.g., How can I calculate the price of my handmade bag?"
                  />
                  <button type="submit" className="btn btn-primary" disabled={chatLoading}>
                    <Send size={15} /> {chatLoading ? "..." : "Ask & Speak"}
                  </button>
                </form>
              </div>
            )}

            {/* SECTION 3: AI BUSINESS GROWTH ASSISTANT */}
            {section === "growth" && (
              user && ["seller", "admin"].includes(user.role) ? (
                <BusinessGrowthPanel />
              ) : (
                <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                  <h2 className="serif" style={{ fontSize: "2rem" }}>Seller Studio Account Required</h2>
                  <p style={{ color: "var(--charcoal-soft)", margin: "10px 0 22px" }}>
                    Sign in to a seller account to view personalized MySQL sales analytics, product
                    demand, and goal tracking.
                  </p>
                  <Link to="/login" className="btn btn-primary">Sign In</Link>
                </div>
              )
            )}

            {/* SECTION 4: AI PRODUCT PHOTO STUDIO */}
            {section === "photo_studio" && (
              user && ["seller", "admin"].includes(user.role) ? (
                <PhotoStudioPanel products={sellerProducts} />
              ) : (
                <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                  <h2 className="serif" style={{ fontSize: "2rem" }}>Approved Seller Studio Required</h2>
                  <p style={{ color: "var(--charcoal-soft)", margin: "10px 0 22px" }}>
                    Sign in as an approved seller to enhance product photos and save them directly
                    to your catalog.
                  </p>
                  <Link to="/login" className="btn btn-primary">Sign In</Link>
                </div>
              )
            )}

            {/* SECTION 5: DESCRIPTION GENERATOR & SMART PRICING */}
            {section === "content_pricing" && (
              user && ["seller", "admin"].includes(user.role) ? (
                <ContentPricingPanel />
              ) : (
                <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                  <h2 className="serif" style={{ fontSize: "2rem" }}>Seller Studio Account Required</h2>
                  <p style={{ color: "var(--charcoal-soft)", margin: "10px 0 22px" }}>
                    Sign in as a seller to generate product descriptions and calculate cost-plus pricing.
                  </p>
                  <Link to="/login" className="btn btn-primary">Sign In</Link>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

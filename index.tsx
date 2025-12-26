
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { 
  Calendar, 
  CheckCircle2, 
  ChevronRight, 
  Clock, 
  GraduationCap, 
  LayoutDashboard, 
  MessageSquare, 
  PlayCircle, 
  Settings, 
  Star, 
  Trophy, 
  User, 
  AlertCircle,
  ArrowLeft,
  Send,
  Loader2,
  BrainCircuit,
  Zap,
  Target,
  Sparkles,
  Award,
  BookOpen,
  TrendingUp,
  RotateCcw,
  Volume2,
  Map as MapIcon,
  Flame,
  ShieldCheck,
  BarChart3,
  Dna,
  Mic,
  Layers,
  Check,
  X,
  ChevronLeft,
  Image as ImageIcon,
  Heart
} from 'lucide-react';

// --- Types & Constants ---

type Language = 'English' | 'Amharic';
type Persona = 'Strict Examiner' | 'Friendly Coach' | 'University Professor' | 'Drill Sergeant';
type LearningStyle = 'Visual' | 'Practical' | 'Deep Theory' | 'Quick Summary';

interface Badge {
  id: string;
  name: string;
  icon: any;
  unlocked: boolean;
  description: string;
}

interface StudyPlanItem {
  day: number;
  topic: string;
  description: string;
  duration: string;
  confidence?: number; // 1-5
  completed?: boolean;
}

interface StudyPlan {
  subject: string;
  totalDays: number;
  plan: StudyPlanItem[];
}

interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

interface Flashcard {
  front: string;
  back: string;
}

interface AppState {
  onboarded: boolean;
  language: Language;
  persona: Persona;
  learningStyle: LearningStyle;
  subject: string;
  examDate: string;
  studyPlan: StudyPlan | null;
  currentView: 'dashboard' | 'plan' | 'study' | 'chat' | 'quiz' | 'onboarding' | 'analytics' | 'flashcards' | 'mock-exam';
  currentTopic: string | null;
  progress: number; 
  readinessScore: number;
  xp: number;
  streak: number;
  badges: Badge[];
  flashcards: Flashcard[];
}

const TRANSLATIONS = {
  English: {
    welcome: "Welcome to AlemPrep",
    slogan: "Master your exams with AI precision.",
    start: "Initialize Engine",
    subject: "Subject",
    examDate: "Exam Date",
    dashboard: "Intelligence",
    roadmap: "Roadmap",
    chat: "AI Tutor",
    xp: "XP",
    streak: "Streak",
    weakZones: "Weak Zones",
    engaging: "Study",
    test: "Quiz",
    flashcards: "Flashcards",
    mockExam: "Mock Exam",
    feynmanTitle: "Recall Engine",
    feynmanPrompt: "Explain this simply...",
    thinking: "AI is thinking...",
    mastery: "Mastery Index",
    readiness: "Readiness",
    syllabus: "Progress",
    persona: "Persona",
    back: "Back",
    finish: "Finish",
    level: "LVL",
    visualize: "AI Visualizer",
    speak: "Listen"
  },
  Amharic: {
    welcome: "እንኳን ወደ AlemPrep መጡ",
    slogan: "በ AI የታገዘ የፈተና ዝግጅት",
    start: "ጀምር",
    subject: "የትምህርት አይነት",
    examDate: "የፈተና ቀን",
    dashboard: "ዋና ገጽ",
    roadmap: "ካርታ",
    chat: "አስተማሪ",
    xp: "XP",
    streak: "ቀናት",
    weakZones: "ትኩረት የሚሹ",
    engaging: "አጥና",
    test: "ፈተና",
    flashcards: "ካርዶች",
    mockExam: "ሲሙሌተር",
    feynmanTitle: "ማጠቃለያ",
    feynmanPrompt: "በራስዎ ቃላት ይግለጹ...",
    thinking: "አስተማሪው በማሰብ ላይ ነው...",
    mastery: "ብቃት",
    readiness: "ዝግጁነት",
    syllabus: "ይዘት",
    persona: "ባህሪ",
    back: "ተመለስ",
    finish: "ጨርስ",
    level: "ደረጃ",
    visualize: "ምስል ፍጠር",
    speak: "አዳምጥ"
  }
};

const INITIAL_BADGES: Badge[] = [
  { id: 'first_step', name: 'Starter', icon: Zap, unlocked: false, description: 'Created your first plan.' },
  { id: 'master_recall', name: 'Recall King', icon: BrainCircuit, unlocked: false, description: 'Perfect explanation.' },
  { id: 'quiz_hero', name: 'Quiz Master', icon: Target, unlocked: false, description: '100% quiz score.' },
  { id: 'visual_learner', name: 'Artisan', icon: ImageIcon, unlocked: false, description: 'Used AI Visualizer.' },
];

const PERSONA_THEMES: Record<Persona, { color: string, bg: string, border: string, voice: string, gradient: string }> = {
  'Strict Examiner': { color: 'text-slate-900', bg: 'bg-slate-100', border: 'border-slate-300', voice: 'Puck', gradient: 'from-slate-900 to-slate-700' },
  'Friendly Coach': { color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', voice: 'Kore', gradient: 'from-emerald-600 to-teal-500' },
  'University Professor': { color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200', voice: 'Zephyr', gradient: 'from-indigo-700 to-blue-600' },
  'Drill Sergeant': { color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200', voice: 'Fenrir', gradient: 'from-rose-700 to-red-600' }
};

// --- AI Utilities ---

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

function decode(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const buffer = ctx.createBuffer(1, dataInt16.length, sampleRate);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < dataInt16.length; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
}

// --- Reusable UI Elements ---

const Button = ({ children, onClick, variant = 'primary', className = '', disabled = false, icon: Icon, size = 'md' }: any) => {
  const base = "rounded-2xl font-black transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 shadow-sm";
  const sizes = { sm: "px-4 py-2 text-xs", md: "px-6 py-3 text-sm", lg: "px-10 py-5 text-base" };
  const variants = {
    primary: "bg-black text-white hover:bg-zinc-800",
    secondary: "bg-white text-black border-2 border-zinc-100 hover:border-black",
    accent: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-xl shadow-indigo-100",
    danger: "bg-rose-500 text-white hover:bg-rose-600",
    success: "bg-emerald-600 text-white",
    ghost: "text-zinc-500 hover:text-black hover:bg-zinc-100"
  };
  return (
    <button onClick={onClick} className={`${base} ${variants[variant as keyof typeof variants]} ${sizes[size as keyof typeof sizes]} ${className}`} disabled={disabled}>
      {Icon && <Icon size={size === 'sm' ? 14 : 20} strokeWidth={2.5} />}
      {children}
    </button>
  );
};

const Card = ({ children, className = '', onClick }: any) => (
  <div onClick={onClick} className={`bg-white rounded-[2rem] border border-zinc-100 shadow-xl shadow-zinc-200/20 p-6 md:p-8 transition-all duration-300 hover:shadow-2xl ${className}`}>
    {children}
  </div>
);

// --- Loading Overlay Fix ---

const LoadingOverlay = ({ message }: { message: string }) => (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex flex-col items-center justify-center text-white p-6 animate-in fade-in duration-300">
    <div className="relative">
      <div className="absolute inset-0 bg-indigo-500/20 blur-[80px] animate-pulse rounded-full" />
      <div className="relative bg-zinc-900 border border-white/10 p-10 rounded-[3rem] shadow-2xl flex flex-col items-center gap-6">
        <div className="p-4 bg-white/5 rounded-2xl">
          <Loader2 size={40} className="animate-spin text-indigo-400" strokeWidth={3} />
        </div>
        <p className="text-xl font-black tracking-tight text-center max-w-xs">{message}</p>
      </div>
    </div>
  </div>
);

// --- Sub-Views ---

const Onboarding = ({ state, setState, generatePlan, loading, t }: any) => (
  <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-6 py-12">
    <div className="max-w-2xl w-full space-y-12 animate-in zoom-in-95">
      <div className="text-center space-y-4">
        <div className="inline-flex p-6 bg-black rounded-[2.5rem] text-white shadow-2xl animate-subtle"><GraduationCap size={48} /></div>
        <h1 className="text-5xl font-black text-black tracking-tighter">{t.welcome}</h1>
        <p className="text-zinc-500 text-xl font-bold">{t.slogan}</p>
      </div>
      <Card className="p-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-zinc-400">{t.subject}</label>
            <input className="w-full px-6 py-4 rounded-2xl border-2 border-zinc-50 focus:border-black outline-none font-bold" value={state.subject} onChange={e => setState((s: any) => ({ ...s, subject: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-zinc-400">{t.examDate}</label>
            <input type="date" className="w-full px-6 py-4 rounded-2xl border-2 border-zinc-50 focus:border-black outline-none font-bold" value={state.examDate} onChange={e => setState((s: any) => ({ ...s, examDate: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase text-zinc-400">Language</label>
          <div className="flex bg-zinc-100 p-1.5 rounded-2xl gap-2">
            <button onClick={() => setState((s: any) => ({ ...s, language: 'English' }))} className={`flex-1 py-3 rounded-xl font-black transition-all ${state.language === 'English' ? 'bg-white text-black shadow-md' : 'text-zinc-400'}`}>English</button>
            <button onClick={() => setState((s: any) => ({ ...s, language: 'Amharic' }))} className={`flex-1 py-3 rounded-xl font-black transition-all ${state.language === 'Amharic' ? 'bg-white text-black shadow-md' : 'text-zinc-400'}`}>አማርኛ</button>
          </div>
        </div>
        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase text-zinc-400">Persona</label>
          <div className="grid grid-cols-2 gap-3">
            {(['Friendly Coach', 'Strict Examiner', 'University Professor', 'Drill Sergeant'] as Persona[]).map(p => (
              <button key={p} onClick={() => setState((s: any) => ({ ...s, persona: p }))} className={`p-4 rounded-2xl border-2 text-left transition-all ${state.persona === p ? 'border-black bg-black text-white shadow-lg' : 'border-zinc-50 bg-zinc-50/30 text-zinc-400'}`}>
                <div className="font-black text-xs">{p}</div>
              </button>
            ))}
          </div>
        </div>
        <Button variant="accent" size="lg" className="w-full py-6 text-xl" onClick={generatePlan} disabled={loading || !state.subject || !state.examDate}>{t.start}</Button>
      </Card>
    </div>
  </div>
);

const Dashboard = ({ state, setState, t, startMockExam }: any) => {
  const theme = PERSONA_THEMES[state.persona as Persona];
  return (
    <div className="p-6 md:p-12 space-y-10 max-w-7xl mx-auto animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
        <div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter">{t.dashboard}</h2>
          <p className="text-zinc-400 font-bold uppercase text-[10px] tracking-widest mt-2">{state.subject} Lab</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <div className="bg-white border-2 border-zinc-100 px-6 py-3 rounded-2xl flex items-center gap-3 shadow-sm min-w-max">
            <Star className="text-amber-500 fill-amber-500" size={20}/>
            <span className="font-black text-lg">{state.xp} <span className="text-[10px] text-zinc-400">{t.xp}</span></span>
          </div>
          <div className="bg-white border-2 border-zinc-100 px-6 py-3 rounded-2xl flex items-center gap-3 shadow-sm min-w-max">
            <Flame className="text-orange-500" size={20}/>
            <span className="font-black text-lg">{state.streak} <span className="text-[10px] text-zinc-400">{t.streak}</span></span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className={`lg:col-span-2 bg-gradient-to-br ${theme.gradient} text-white border-0 p-10 flex flex-col justify-between group overflow-hidden relative min-h-[350px]`}>
          <div className="relative z-10 space-y-8">
            <h3 className="text-3xl font-black">{t.mastery}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <div className="flex justify-between text-[10px] font-black uppercase text-white/50"><span>{t.syllabus}</span><span>{Math.round(state.progress)}%</span></div>
                <div className="h-3 bg-white/10 rounded-full overflow-hidden border border-white/5"><div className="h-full bg-white transition-all duration-1000" style={{ width: `${state.progress}%` }} /></div>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between text-[10px] font-black uppercase text-white/50"><span>{t.readiness}</span><span>{Math.round(state.readinessScore)}%</span></div>
                <div className="h-3 bg-white/10 rounded-full overflow-hidden border border-white/5"><div className="h-full bg-emerald-400 transition-all duration-1000" style={{ width: `${state.readinessScore}%` }} /></div>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-wrap gap-4 z-10">
            <Button variant="secondary" size="lg" className="bg-white/10 border-white/20 text-white hover:bg-white hover:text-black flex-1" icon={PlayCircle} onClick={() => setState((s: any) => ({ ...s, currentView: 'plan' }))}>{t.engaging}</Button>
            <Button variant="secondary" size="lg" className="bg-white/10 border-white/20 text-white hover:bg-white hover:text-black flex-1" icon={Trophy} onClick={startMockExam}>{t.mockExam}</Button>
          </div>
          <div className="absolute top-[-30%] right-[-10%] w-[400px] h-[400px] bg-white/10 blur-[100px] rounded-full group-hover:scale-110 transition-all duration-700" />
        </Card>

        <Card className="flex flex-col border-2 border-zinc-50 p-10 justify-between">
          <div className="space-y-6">
            <h4 className="text-xs font-black uppercase text-zinc-400">{t.persona}</h4>
            <div className="flex items-center gap-4">
              <div className={`w-16 h-16 rounded-[1.5rem] ${theme.bg} flex items-center justify-center font-black text-2xl ${theme.color} border-2 border-zinc-100 shadow-xl`}>
                {state.persona[0]}{state.persona.split(' ').pop()?.[0]}
              </div>
              <div className="font-black text-2xl text-black">{state.persona}</div>
            </div>
            <p className="text-zinc-500 font-bold leading-relaxed italic border-l-4 border-black pl-4 py-1">{state.persona === 'Strict Examiner' ? '"Zero errors allowed."' : '"You\'ve got this!"'}</p>
          </div>
          <div className="mt-8 space-y-4">
            <h4 className="text-xs font-black uppercase text-zinc-400">Badges</h4>
            <div className="flex gap-2">
              {state.badges.slice(0, 4).map(b => (
                <div key={b.id} className={`p-3 rounded-2xl ${b.unlocked ? 'bg-amber-50 text-amber-600 shadow-lg' : 'bg-zinc-100 text-zinc-300 opacity-40'}`}><b.icon size={20} strokeWidth={3} /></div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {[
          { label: t.roadmap, icon: Calendar, color: 'bg-blue-50 text-blue-600', view: 'plan' },
          { label: t.flashcards, icon: Layers, color: 'bg-indigo-50 text-indigo-600', view: 'flashcards' },
          { label: t.chat, icon: MessageSquare, color: 'bg-purple-50 text-purple-600', view: 'chat' },
          { label: 'Reset', icon: RotateCcw, color: 'bg-zinc-100 text-zinc-600', view: 'onboarding' },
        ].map((item, i) => (
          <Card key={i} onClick={() => item.view === 'onboarding' ? setState((s: any) => ({ ...s, onboarded: false })) : setState((s: any) => ({ ...s, currentView: item.view as any }))} className="flex flex-col items-center justify-center p-10 gap-5 cursor-pointer border-0 shadow-lg hover:scale-105 transition-all">
            <div className={`p-5 rounded-[1.5rem] ${item.color} group-hover:rotate-12`}><item.icon size={32} /></div>
            <span className="font-black text-xs text-black uppercase tracking-widest text-center">{item.label}</span>
          </Card>
        ))}
      </div>
    </div>
  );
};

// --- Main App ---

export default function AlemPrep() {
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('alemprep_v7_state');
    return saved ? JSON.parse(saved) : {
      onboarded: false,
      language: 'English',
      persona: 'Friendly Coach',
      learningStyle: 'Deep Theory',
      subject: '',
      examDate: '',
      studyPlan: null,
      currentView: 'onboarding',
      currentTopic: null,
      progress: 0,
      readinessScore: 0,
      xp: 0,
      streak: 1,
      badges: INITIAL_BADGES,
      flashcards: []
    };
  });

  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [topicContent, setTopicContent] = useState<string | null>(null);
  const [topicImage, setTopicImage] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [quizResults, setQuizResults] = useState<{ score: number, total: number } | null>(null);
  const [feynmanInput, setFeynmanInput] = useState('');
  const [feynmanFeedback, setFeynmanFeedback] = useState<string | null>(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [showQuizExplanation, setShowQuizExplanation] = useState(false);

  const t = useMemo(() => TRANSLATIONS[state.language], [state.language]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => { localStorage.setItem('alemprep_v7_state', JSON.stringify(state)); }, [state]);

  const triggerLoading = (msg: string) => { setLoading(true); setLoadingMsg(msg); };

  const generatePlan = async () => {
    triggerLoading(t.thinking);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Create a study plan for "${state.subject}" by "${state.examDate}". Language: ${state.language}. JSON: { "subject": string, "totalDays": number, "plan": [{ "day": number, "topic": string, "description": string, "duration": string }] }`,
        config: { responseMimeType: "application/json" }
      });
      const data = JSON.parse(response.text || '{}');
      setState(s => ({ ...s, studyPlan: { ...data, plan: data.plan.map((p: any) => ({ ...p, confidence: 0, completed: false })) }, onboarded: true, currentView: 'dashboard', xp: s.xp + 100 }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const loadTopic = async (topic: string) => {
    triggerLoading(t.thinking);
    setTopicContent(null); setTopicImage(null); setFeynmanFeedback(null); setFeynmanInput('');
    setState(s => ({ ...s, currentTopic: topic, currentView: 'study' }));
    try {
      // Parallel requests for content and visualization
      const contentPromise = ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Expert detailed lesson on "${topic}" for "${state.subject}" in ${state.language}. Persona: ${state.persona}. Include interactive analogies.`,
        config: { systemInstruction: `You are an expert ${state.persona} teaching in ${state.language}.` }
      });
      
      const imagePromise = ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: `Artistic illustration for learning concept: "${topic}" in ${state.subject}. Educational, clear, premium style.`,
        config: { imageConfig: { aspectRatio: "16:9" } }
      });

      const [cRes, iRes] = await Promise.all([contentPromise, imagePromise]);
      setTopicContent(cRes.text || "");
      
      for (const part of iRes.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setTopicImage(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const speakText = async (text: string) => {
    if (!text) return;
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: PERSONA_THEMES[state.persona].voice } } },
        },
      });
      const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64) {
        const buffer = await decodeAudioData(decode(base64), audioCtxRef.current, 24000);
        const source = audioCtxRef.current.createBufferSource();
        source.buffer = buffer;
        source.connect(audioCtxRef.current.destination);
        source.start();
      }
    } catch (e) { console.error(e); }
  };

  const submitRecall = async () => {
    triggerLoading("Analyzing...");
    try {
      const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Evaluate this explanation for "${state.currentTopic}": "${feynmanInput}". Use Persona ${state.persona}. Language: ${state.language}.`,
      });
      setFeynmanFeedback(res.text || "");
      setState(s => ({ ...s, xp: s.xp + 50 }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const startQuiz = async (topic: string) => {
    triggerLoading(t.thinking);
    try {
      const res = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `5-question interactive quiz on "${topic}" in ${state.language}. JSON array.`,
        config: { responseMimeType: "application/json" }
      });
      setQuiz(JSON.parse(res.text || '[]'));
      setQuizIndex(0); setQuizAnswers([]); setShowQuizExplanation(false); setQuizResults(null);
      setState(s => ({ ...s, currentView: 'quiz' }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const startMockExam = async () => {
    triggerLoading(t.thinking);
    try {
      const res = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `10-question final mock exam for "${state.subject}" in ${state.language}. JSON array.`,
        config: { responseMimeType: "application/json" }
      });
      setQuiz(JSON.parse(res.text || '[]'));
      setQuizIndex(0); setQuizAnswers([]); setShowQuizExplanation(false); setQuizResults(null);
      setState(s => ({ ...s, currentView: 'mock-exam' }));
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleSendMessage = async (msg: string) => {
    const h = [...chatHistory, { role: 'user' as const, text: msg }];
    setChatHistory(h); setLoading(true);
    try {
      const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: h.map(x => ({ role: x.role, parts: [{ text: x.text }] })),
      });
      setChatHistory([...h, { role: 'model', text: res.text || "" }]);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-white text-black selection:bg-black selection:text-white">
      {loading && <LoadingOverlay message={loadingMsg} />}
      {!state.onboarded ? <Onboarding state={state} setState={setState} generatePlan={generatePlan} loading={loading} t={t} /> : (
        <div className="flex h-screen overflow-hidden">
          {/* Sidebar */}
          <aside className="hidden lg:flex flex-col w-80 border-r border-zinc-100 p-10 bg-white shrink-0 shadow-2xl">
            <div className="flex items-center gap-4 mb-16 group cursor-pointer" onClick={() => setState(s => ({ ...s, currentView: 'dashboard' }))}>
              <div className="bg-black p-3.5 rounded-[1.2rem] text-white shadow-xl group-hover:rotate-12 transition-all"><GraduationCap size={28} /></div>
              <span className="text-3xl font-black tracking-tighter">AlemPrep</span>
            </div>
            <nav className="space-y-4 flex-1">
              {[
                { id: 'dashboard', label: t.dashboard, icon: LayoutDashboard },
                { id: 'plan', label: t.roadmap, icon: Calendar },
                { id: 'chat', label: t.chat, icon: MessageSquare },
                { id: 'flashcards', label: t.flashcards, icon: Layers },
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => setState(s => ({ ...s, currentView: item.id as any }))}
                  className={`w-full flex items-center gap-5 px-8 py-5 rounded-[1.8rem] font-black transition-all ${state.currentView === item.id ? 'bg-black text-white shadow-2xl translate-x-3' : 'text-zinc-400 hover:text-black hover:bg-zinc-50'}`}
                >
                  <item.icon size={22} strokeWidth={2.5} /> {item.label}
                </button>
              ))}
            </nav>
            <Button variant="secondary" icon={Settings} className="w-full py-4 rounded-3xl" onClick={() => setState(s => ({ ...s, onboarded: false }))}>Reconfigure</Button>
          </aside>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto bg-white relative pb-24 md:pb-0">
            {state.currentView === 'dashboard' && <Dashboard state={state} setState={setState} t={t} startMockExam={startMockExam} />}
            
            {state.currentView === 'plan' && (
              <div className="p-6 md:p-12 space-y-12 max-w-5xl mx-auto animate-in slide-in-from-left-8">
                <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                  <div className="flex items-center gap-6">
                    <Button variant="ghost" icon={ChevronLeft} onClick={() => setState(s => ({ ...s, currentView: 'dashboard' }))} className="rounded-full w-12 h-12 p-0 border-2" />
                    <h2 className="text-4xl md:text-5xl font-black tracking-tighter">{t.roadmap}</h2>
                  </div>
                  <Button variant="accent" icon={Trophy} size="lg" onClick={startMockExam}>{t.mockExam}</Button>
                </header>
                <div className="relative space-y-10 pl-10 border-l-4 border-zinc-100 ml-6 py-6">
                  {state.studyPlan?.plan.map((item, i) => (
                    <div key={i} className="relative group">
                      <div className={`absolute -left-[66px] top-4 w-14 h-14 rounded-[1.5rem] flex items-center justify-center font-black text-xl border-4 border-white shadow-xl z-10 transition-all ${item.completed ? 'bg-emerald-500 text-white' : 'bg-white text-zinc-300'}`}>
                        {item.completed ? <Check size={28} strokeWidth={4}/> : item.day}
                      </div>
                      <Card className={`group-hover:translate-x-3 transition-transform ${item.completed ? 'border-emerald-100 bg-emerald-50/20' : 'border-zinc-100'}`}>
                        <div className="flex flex-col md:flex-row justify-between gap-8">
                           <div className="flex-1 space-y-2">
                              <h4 className="text-2xl font-black">{item.topic}</h4>
                              <p className="text-zinc-500 font-bold text-lg">{item.description}</p>
                           </div>
                           <div className="bg-zinc-50 px-5 py-3 rounded-2xl flex items-center gap-3 h-fit border border-zinc-100"><Clock size={16} className="text-zinc-400"/><span className="font-black text-sm">{item.duration}</span></div>
                        </div>
                        <div className="mt-8 pt-8 border-t flex flex-col md:flex-row gap-8 items-center justify-between">
                           <div className="flex-1 w-full space-y-3">
                              <div className="flex justify-between text-[10px] font-black uppercase text-zinc-400"><span>Confidence</span><span>{item.confidence || 0}/5</span></div>
                              <input type="range" min="0" max="5" value={item.confidence || 0} onChange={e => {
                                 const p = {...state.studyPlan!};
                                 p.plan[i].confidence = parseInt(e.target.value);
                                 p.plan[i].completed = p.plan[i].confidence! >= 3;
                                 const progress = (p.plan.filter(x => x.completed).length / p.plan.length) * 100;
                                 setState(s => ({ ...s, studyPlan: p, progress, xp: s.xp + 10 }));
                              }} className="w-full h-2.5 bg-zinc-100 rounded-full appearance-none accent-black cursor-pointer" />
                           </div>
                           <div className="flex gap-3 w-full md:w-auto">
                              <Button variant="primary" className="flex-1 md:flex-none" onClick={() => loadTopic(item.topic)}>{t.engaging}</Button>
                              <Button variant="secondary" className="flex-1 md:flex-none" icon={Target} onClick={() => startQuiz(item.topic)}>{t.test}</Button>
                           </div>
                        </div>
                      </Card>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {state.currentView === 'study' && (
              <div className="flex flex-col h-screen overflow-hidden">
                <nav className="p-6 md:px-10 md:py-8 border-b flex justify-between items-center bg-white/80 backdrop-blur-xl shrink-0 z-20">
                  <div className="flex items-center gap-6">
                    <Button variant="ghost" icon={ChevronLeft} onClick={() => setState(s => ({ ...s, currentView: 'plan' }))} className="rounded-full w-10 h-10 p-0 border-2" />
                    <h3 className="font-black text-2xl md:text-3xl tracking-tighter leading-none">{state.currentTopic}</h3>
                  </div>
                  <div className="flex gap-3">
                    <Button variant="secondary" icon={Volume2} onClick={() => speakText(topicContent || "")}>{t.speak}</Button>
                  </div>
                </nav>
                <main className="flex-1 overflow-y-auto p-6 md:p-12 bg-zinc-50/10">
                  <div className="max-w-4xl mx-auto space-y-12 pb-32">
                    {topicImage && (
                      <div className="rounded-[3rem] overflow-hidden shadow-2xl shadow-indigo-200/50 border-8 border-white animate-in zoom-in-95">
                        <img src={topicImage} className="w-full object-cover" alt="AI Visualizer" />
                      </div>
                    )}
                    <Card className="p-8 md:p-16 border-0 shadow-2xl relative">
                       <div className="prose prose-zinc prose-xl max-w-none prose-p:text-zinc-700 prose-headings:font-black">
                         {topicContent?.split('\n').map((line, i) => <p key={i} className="mb-4">{line}</p>)}
                       </div>
                       <div className="absolute top-4 right-4 text-indigo-100 opacity-30"><ImageIcon size={100}/></div>
                    </Card>

                    <Card className={`p-8 md:p-16 rounded-[3rem] border-4 ${PERSONA_THEMES[state.persona].border} ${PERSONA_THEMES[state.persona].bg} shadow-2xl`}>
                        <h4 className="text-3xl font-black text-black tracking-tight mb-8">{t.feynmanTitle}</h4>
                        <textarea className="w-full p-8 rounded-[2rem] border-2 border-zinc-100 focus:border-black outline-none min-h-[250px] text-xl font-bold bg-white/50" placeholder={t.feynmanPrompt} value={feynmanInput} onChange={e => setFeynmanInput(e.target.value)} />
                        {feynmanFeedback && <div className="mt-8 p-10 bg-white rounded-[2rem] border-2 border-zinc-100 shadow-xl"><p className="text-2xl font-bold italic">"{feynmanFeedback}"</p></div>}
                        <div className="mt-8 flex justify-end gap-4">
                           {feynmanFeedback && <Button variant="secondary" icon={RotateCcw} onClick={() => { setFeynmanFeedback(null); setFeynmanInput(''); }}>Reset</Button>}
                           <Button variant="primary" size="lg" className="px-12 py-5" onClick={submitRecall} disabled={!feynmanInput.trim()}>Submit Reflection</Button>
                        </div>
                    </Card>
                  </div>
                </main>
              </div>
            )}

            {state.currentView === 'chat' && (
               <div className="flex flex-col h-screen bg-zinc-50/50">
                  <nav className="p-6 md:p-8 bg-white/80 backdrop-blur-xl border-b flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-6">
                      <Button variant="ghost" icon={ChevronLeft} onClick={() => setState(s => ({ ...s, currentView: 'dashboard' }))} className="rounded-full w-10 h-10 p-0 border-2" />
                      <h3 className="font-black text-2xl md:text-3xl tracking-tighter leading-none">{t.chat}</h3>
                    </div>
                  </nav>
                  <div className="flex-1 overflow-y-auto p-6 md:p-12 space-y-12">
                    {chatHistory.map((m, i) => (
                      <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in`}>
                        <div className={`max-w-[85%] md:max-w-[70%] p-6 md:p-8 rounded-[2.5rem] shadow-2xl ${m.role === 'user' ? 'bg-black text-white rounded-br-none' : 'bg-white text-black border border-zinc-100 rounded-bl-none'}`}>
                          <p className="text-lg md:text-xl font-bold leading-relaxed">{m.text}</p>
                        </div>
                      </div>
                    ))}
                    {loading && <div className="p-6 bg-white w-fit rounded-full shadow-lg flex gap-2 animate-pulse"><div className="w-2 h-2 bg-zinc-300 rounded-full"/><div className="w-2 h-2 bg-zinc-300 rounded-full"/><div className="w-2 h-2 bg-zinc-300 rounded-full"/></div>}
                  </div>
                  <div className="p-6 md:p-10 bg-white/80 backdrop-blur-2xl border-t">
                    <div className="max-w-5xl mx-auto flex gap-4">
                      <input className="flex-1 px-8 py-5 rounded-[2rem] border-4 border-zinc-50 focus:border-black outline-none font-black text-xl shadow-xl bg-zinc-50/50" placeholder="Ask your tutor..." onKeyDown={e => e.key === 'Enter' && (handleSendMessage((e.target as HTMLInputElement).value), (e.target as HTMLInputElement).value = '')} />
                    </div>
                  </div>
               </div>
            )}

            {(state.currentView === 'quiz' || state.currentView === 'mock-exam') && (
              <div className="min-h-screen bg-zinc-50 p-8 flex flex-col items-center justify-center space-y-12">
                {quizResults ? (
                   <div className="text-center space-y-12 animate-in zoom-in-95">
                      <div className="w-48 h-48 bg-white rounded-[3rem] shadow-2xl flex items-center justify-center mx-auto border-4"><Trophy size={100} className="text-amber-500 animate-bounce" /></div>
                      <h2 className="text-6xl font-black">{quizResults.score} / {quizResults.total}</h2>
                      <Button variant="accent" size="lg" className="px-12 py-6 text-xl" onClick={() => setState(s => ({ ...s, currentView: 'dashboard' }))}>Return Home</Button>
                   </div>
                ) : (
                  <div className="w-full max-w-4xl space-y-12">
                    <header className="flex justify-between items-center bg-white px-8 py-4 rounded-3xl shadow-xl border">
                      <div className="flex gap-2">
                        {quiz?.map((_, i) => <div key={i} className={`h-2.5 rounded-full transition-all ${i === quizIndex ? 'bg-black w-16' : i < quizIndex ? 'bg-emerald-400 w-3' : 'bg-zinc-100 w-3'}`} />)}
                      </div>
                      <span className="font-black text-zinc-300">{quizIndex + 1} / {quiz?.length}</span>
                    </header>
                    <h3 className="text-4xl md:text-5xl font-black text-center leading-tight">{quiz?.[quizIndex].question}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {quiz?.[quizIndex].options.map((opt, i) => (
                        <button key={i} disabled={showQuizExplanation} onClick={() => {
                           const n = [...quizAnswers]; n[quizIndex] = i; setQuizAnswers(n); setShowQuizExplanation(true);
                        }} className={`p-8 rounded-[2.5rem] border-4 text-2xl font-black text-left transition-all ${showQuizExplanation ? (i === quiz?.[quizIndex].correctAnswerIndex ? 'border-emerald-500 bg-emerald-50' : i === quizAnswers[quizIndex] ? 'border-rose-500 bg-rose-50' : 'opacity-40 grayscale') : 'border-white bg-white hover:border-black hover:scale-105'}`}>{opt}</button>
                      ))}
                    </div>
                    {showQuizExplanation && (
                      <Card className="p-10 border-4 border-zinc-100 animate-in slide-in-from-bottom-8">
                         <p className="text-2xl font-bold leading-relaxed">{quiz?.[quizIndex].explanation}</p>
                         <Button variant="primary" size="lg" className="mt-8 w-full py-6 text-xl" onClick={() => {
                            if (quizIndex < (quiz?.length || 0) - 1) { setQuizIndex(quizIndex + 1); setShowQuizExplanation(false); }
                            else { const s = quizAnswers.reduce((acc, a, i) => acc + (a === quiz![i].correctAnswerIndex ? 1 : 0), 0); setQuizResults({ score: s, total: quiz!.length }); setState(prev => ({ ...prev, xp: prev.xp + (s * 50) })); }
                         }}>Next Question</Button>
                      </Card>
                    )}
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Mobile Navigation */}
          <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-2xl border-t border-zinc-100 flex justify-around p-5 z-50">
             {[
               { id: 'dashboard', icon: LayoutDashboard },
               { id: 'plan', icon: Calendar },
               { id: 'chat', icon: MessageSquare },
               { id: 'flashcards', icon: Layers }
             ].map(item => (
               <button key={item.id} onClick={() => setState(s => ({ ...s, currentView: item.id as any }))} className={`p-4 rounded-2xl transition-all ${state.currentView === item.id ? 'bg-black text-white shadow-xl' : 'text-zinc-300'}`}><item.icon size={24} strokeWidth={3} /></button>
             ))}
          </nav>
        </div>
      )}
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<AlemPrep />);

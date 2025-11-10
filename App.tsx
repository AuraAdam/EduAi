

import React, { useState, useEffect, createContext, useContext, useRef } from 'react';
import { Page, Language, Theme, Note, Task, ScheduleEvent, StudyResource, CommunityPost, ChatMessage, UserProfile, TutorChat } from './types';
import { translations, DUMMY_NOTES, DUMMY_TASKS, DUMMY_SCHEDULE, DUMMY_RESOURCES, DUMMY_POSTS } from './constants';
import { summarizeText, generateQuiz, generateResponse, generateFlashcards, generateSpeech } from './services';
import { Navbar, FloatingChat, PomodoroTimer, BrainCircuitIcon, PlusIcon, SunIcon, MoonIcon, CheckCircleIcon, CircleIcon, ChartContainer, XIcon, MarkdownRenderer, TrashIcon, HistoryIcon, MessageSquareIcon, SendIcon, CornerUpLeftIcon, FilePlusIcon, EditIcon, PrinterIcon, Volume2Icon, VolumeXIcon, AlertCircleIcon } from './components';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';


// --- AUDIO DECODING HELPERS ---
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}


// App Context for global state
interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  t: (key: string, params?: { [key: string]: string }) => string;
  setCurrentPage: (page: Page) => void;
  notes: Note[];
  addNote: (note: Omit<Note, 'id' | 'createdAt'>) => void;
  updateNote: (note: Note) => void;
  deleteNote: (id: number) => void;
  tasks: Task[];
  addTask: (task: Omit<Task, 'id' | 'completed'>) => void;
  updateTask: (task: Task) => void;
  toggleTask: (id: number) => void;
  deleteTask: (id: number) => void;
  scheduleEvents: ScheduleEvent[];
  addScheduleEvent: (event: Omit<ScheduleEvent, 'id'>) => void;
  updateScheduleEvent: (event: ScheduleEvent) => void;
  deleteScheduleEvent: (id: number) => void;
  profile: UserProfile;
  setProfile: (profile: UserProfile) => void;
  tutorHistory: TutorChat[];
  setTutorHistory: React.Dispatch<React.SetStateAction<TutorChat[]>>;
  clearTutorHistory: () => void;
  playSpeech: (text: string, id: string) => void;
  stopSpeech: () => void;
  speakingMessageId: string | null;
}

const AppContext = createContext<AppContextType | null>(null);
const useAppContext = () => {
    const context = useContext(AppContext);
    if (!context) throw new Error("useAppContext must be used within an AppProvider");
    return context;
};

// Custom hook for persisting state to localStorage
function usePersistentState<T>(key: string, defaultValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const storedValue = window.localStorage.getItem(key);
      return storedValue ? JSON.parse(storedValue) : defaultValue;
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.error(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, state]);

  return [state, setState];
}


// Main App Component
const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('Home');
  const [language, setLanguage] = usePersistentState<Language>('edu-ai-language', 'en');
  const [theme, setTheme] = usePersistentState<Theme>('edu-ai-theme', 'light');
  const [notes, setNotes] = usePersistentState<Note[]>('edu-ai-notes', DUMMY_NOTES);
  const [tasks, setTasks] = usePersistentState<Task[]>('edu-ai-tasks', DUMMY_TASKS);
  const [scheduleEvents, setScheduleEvents] = usePersistentState<ScheduleEvent[]>('edu-ai-schedule', DUMMY_SCHEDULE);
  const [profile, setProfile] = usePersistentState<UserProfile>('edu-ai-profile', { name: 'Student', avatar: '🎓' });
  const [tutorHistory, setTutorHistory] = usePersistentState<TutorChat[]>('edu-ai-tutor-history', []);
  
  // TTS State
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isSpeechLoading, setIsSpeechLoading] = useState(false);


  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    if(theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.add('light');
    }
  }, [theme]);
  
  const t = (key: string, params?: { [key: string]: string }): string => {
    const keys = key.split('.');
    let result: any = translations[language];
    for (const k of keys) {
      result = result?.[k];
    }
    if (result && params) {
        Object.keys(params).forEach(pKey => {
            result = result.replace(`{${pKey}}`, params[pKey]);
        });
    }
    return result || key;
  };
  
  const stopSpeech = () => {
    if (audioSourceRef.current) {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
        audioSourceRef.current = null;
    }
    setSpeakingMessageId(null);
  };

  const playSpeech = async (text: string, id: string) => {
    if (isSpeechLoading) return;
    if (speakingMessageId === id) {
        stopSpeech();
        return;
    }
    stopSpeech();
    setIsSpeechLoading(true);
    setSpeakingMessageId(id);
    try {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        const audioContext = audioContextRef.current;
        const base64Audio = await generateSpeech(text);
        const audioBuffer = await decodeAudioData(decode(base64Audio), audioContext, 24000, 1);
        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        source.onended = () => {
            setSpeakingMessageId(null);
        };
        source.start();
        audioSourceRef.current = source;
    } catch (error) {
        console.error("Error playing speech:", error);
        setSpeakingMessageId(null);
    } finally {
        setIsSpeechLoading(false);
    }
  };

  const addNote = (note: Omit<Note, 'id' | 'createdAt'>) => {
    const newNote: Note = { ...note, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    setNotes(prev => [newNote, ...prev]);
  };
  
  const updateNote = (updatedNote: Note) => {
    setNotes(prev => prev.map(note => note.id === updatedNote.id ? updatedNote : note));
  }
  
  const deleteNote = (id: number) => {
    setNotes(prev => prev.filter(note => note.id !== id));
  };

  const addTask = (task: Omit<Task, 'id' | 'completed'>) => {
    const newTask: Task = { ...task, id: Date.now(), completed: false };
    setTasks(prev => [newTask, ...prev]);
  };

  const updateTask = (updatedTask: Task) => {
    setTasks(prev => prev.map(task => task.id === updatedTask.id ? updatedTask : task));
  };

  const toggleTask = (id: number) => {
    setTasks(tasks.map(task => task.id === id ? { ...task, completed: !task.completed } : task));
  };

  const deleteTask = (id: number) => {
    setTasks(prev => prev.filter(task => task.id !== id));
  };
  
  const addScheduleEvent = (event: Omit<ScheduleEvent, 'id'>) => {
    const newEvent: ScheduleEvent = { ...event, id: Date.now() };
    setScheduleEvents(prev => [...prev, newEvent].sort((a, b) => a.time.localeCompare(b.time)));
  };
  
  const updateScheduleEvent = (updatedEvent: ScheduleEvent) => {
    setScheduleEvents(prev => prev.map(event => event.id === updatedEvent.id ? updatedEvent : event).sort((a, b) => a.time.localeCompare(b.time)));
  }
  
  const deleteScheduleEvent = (id: number) => {
    setScheduleEvents(prev => prev.filter(event => event.id !== id));
  };
  
  const clearTutorHistory = () => {
    setTutorHistory([]);
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'Home': return <HomePage />;
      case 'Dashboard': return <DashboardPage />;
      case 'Schedule': return <SchedulePage />;
      case 'Notes': return <NotesPage />;
      case 'Reminders': return <RemindersPage />;
      case 'AI Tutor': return <AITutorPage />;
      case 'Resources': return <StudyResourcesPage />;
      case 'Progress': return <ProgressTrackerPage />;
      case 'Community': return <CommunityPage />;
      case 'Profile': return <ProfilePage />;
      default: return <HomePage />;
    }
  };

  return (
    <AppContext.Provider value={{ language, setLanguage, theme, setTheme, t, setCurrentPage, notes, addNote, updateNote, deleteNote, tasks, addTask, updateTask, toggleTask, deleteTask, scheduleEvents, addScheduleEvent, updateScheduleEvent, deleteScheduleEvent, profile, setProfile, tutorHistory, setTutorHistory, clearTutorHistory, playSpeech, stopSpeech, speakingMessageId }}>
      <div className={`min-h-screen font-sans bg-gray-50 dark:bg-dark text-gray-800 dark:text-gray-200`}>
        <Navbar currentPage={currentPage} setCurrentPage={setCurrentPage} language={language} setLanguage={setLanguage} t={t} />
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {renderPage()}
        </main>
        <FloatingChat language={language} t={t} playSpeech={playSpeech} stopSpeech={stopSpeech} speakingMessageId={speakingMessageId} />
      </div>
    </AppContext.Provider>
  );
};

// --- PAGES ---

const HomePage: React.FC = () => {
    const { t, setCurrentPage } = useAppContext();
    return (
        <div className="text-center flex flex-col items-center justify-center min-h-[80vh] animate-fade-in">
            <div className="relative mb-6">
                <div className="absolute -inset-2 bg-secondary rounded-full blur-xl opacity-50"></div>
                <BrainCircuitIcon className="h-24 w-24 text-primary relative animate-mascot-float" />
            </div>
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 dark:text-white mb-4">{t('home.welcome')}</h1>
            <p className="text-lg md:text-xl text-gray-700 dark:text-gray-300 max-w-2xl mb-8">{t('home.description')}</p>
            <button
                onClick={() => setCurrentPage('Dashboard')}
                className="bg-primary hover:bg-primary-dark text-white font-bold py-3 px-8 rounded-full text-lg transition-transform transform hover:scale-105"
            >
                {t('getStarted')}
            </button>
        </div>
    );
};

const DashboardPage: React.FC = () => {
    const { t, setCurrentPage, tasks, scheduleEvents, profile } = useAppContext();
    const pendingTasks = tasks.filter(task => !task.completed);
    
    return (
        <div className="space-y-8 animate-slide-in-up">
            <div>
                <h1 className="text-3xl font-bold mb-1">{t('dashboard.greeting', { name: profile.name })}</h1>
                <p className="text-gray-600 dark:text-gray-400">{t('dashboard.motivation')}: "{t('dashboard.quote')}"</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
                        <h3 className="font-bold text-xl mb-4">{t('dashboard.scheduleTitle')}</h3>
                        {scheduleEvents.length > 0 ? (
                          <ul className="space-y-3">
                              {scheduleEvents.slice(0, 3).map(event => (
                                  <li key={event.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                                      <div className="flex items-center">
                                          <div className="w-1.5 h-10 bg-primary rounded-full mr-4"></div>
                                          <div>
                                              <p className="font-semibold">{event.subject}</p>
                                              <p className="text-sm text-gray-600 dark:text-gray-400">{event.time} - {event.location}</p>
                                          </div>
                                      </div>
                                  </li>
                              ))}
                          </ul>
                        ) : (
                          <p className="text-gray-600 dark:text-gray-400">{t('dashboard.noSchedules')}</p>
                        )}
                    </div>
                    <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
                        <h3 className="font-bold text-xl mb-4">{t('dashboard.tasksTitle')}</h3>
                        {pendingTasks.length > 0 ? (
                          <ul className="space-y-3">
                              {pendingTasks.map(task => (
                                  <li key={task.id} className="flex items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                                      <CircleIcon className="h-5 w-5 text-primary mr-3 flex-shrink-0" />
                                      <span className="flex-grow">{task.text}</span>
                                      <span className={`ml-auto text-xs font-semibold px-2 py-1 rounded-full ${task.priority === 'High' ? 'bg-red-200 text-red-800' : 'bg-yellow-200 text-yellow-800'}`}>{task.priority}</span>
                                  </li>
                              ))}
                          </ul>
                        ) : (
                          <p className="text-gray-600 dark:text-gray-400">{t('dashboard.noTasks')}</p>
                        )}
                    </div>
                </div>
                <div className="space-y-6">
                     <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
                        <h3 className="font-bold text-xl mb-4">{t('dashboard.shortcuts')}</h3>
                        <div className="space-y-3">
                           <button onClick={() => setCurrentPage('Notes')} className="w-full text-left p-3 bg-primary-light dark:bg-primary-dark text-primary-dark dark:text-white rounded-lg font-semibold hover:opacity-90 transition-opacity">Notes</button>
                           <button onClick={() => setCurrentPage('AI Tutor')} className="w-full text-left p-3 bg-primary-light dark:bg-primary-dark text-primary-dark dark:text-white rounded-lg font-semibold hover:opacity-90 transition-opacity">AI Tutor</button>
                           <button onClick={() => setCurrentPage('Reminders')} className="w-full text-left p-3 bg-primary-light dark:bg-primary-dark text-primary-dark dark:text-white rounded-lg font-semibold hover:opacity-90 transition-opacity">Reminders</button>
                        </div>
                    </div>
                    <PomodoroTimer t={t} />
                </div>
            </div>
        </div>
    );
};

const SchedulePage: React.FC = () => {
    const { t, scheduleEvents, addScheduleEvent, updateScheduleEvent, deleteScheduleEvent } = useAppContext();
    const daysOfWeek: ScheduleEvent['day'][] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
    const [currentEvent, setCurrentEvent] = useState({ day: 'Monday' as ScheduleEvent['day'], time: '', subject: '', location: '' });
    
    const openModal = (event: ScheduleEvent | null) => {
      setEditingEvent(event);
      setCurrentEvent(event ? { ...event } : { day: 'Monday' as ScheduleEvent['day'], time: '', subject: '', location: '' });
      setIsModalOpen(true);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      setCurrentEvent(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if(currentEvent.subject && currentEvent.time) {
        if (editingEvent) {
          updateScheduleEvent({ ...editingEvent, ...currentEvent });
        } else {
          addScheduleEvent(currentEvent as Omit<ScheduleEvent, 'id'>);
        }
        setIsModalOpen(false);
      }
    };

    return (
      <div className="animate-slide-in-up">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">{t('nav.schedule')}</h1>
           <button onClick={() => openModal(null)} className="bg-primary text-white font-semibold py-2 px-4 rounded-lg flex items-center">
              <PlusIcon className="h-5 w-5 mr-1" /> {t('schedule.addEvent')}
            </button>
        </div>

        {scheduleEvents.length > 0 ? (
          <div className="bg-white dark:bg-dark-secondary p-4 sm:p-6 rounded-xl shadow-md overflow-x-auto">
            <table className="w-full min-w-[800px] border-collapse">
              <thead>
                <tr>
                  {daysOfWeek.map(day => (
                    <th key={day} className="p-3 font-semibold text-left border-b-2 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-300">{day}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="align-top">
                  {daysOfWeek.map(day => (
                    <td key={day} className="p-2 border-r border-gray-100 dark:border-gray-700 last:border-r-0 min-h-[100px]">
                      <div className="space-y-2">
                      {scheduleEvents.filter(e => e.day === day).map(event => (
                        <div key={event.id} className="bg-primary text-white dark:bg-primary-dark p-3 rounded-lg group relative">
                          <p className="font-bold text-sm">{event.subject}</p>
                          <p className="text-xs">{event.time} @ {event.location}</p>
                          <div className="absolute top-1 right-1 flex opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => openModal(event)} className="bg-blue-500/80 hover:bg-blue-500 text-white rounded-full p-1 mr-1">
                                <EditIcon className="w-4 h-4"/>
                            </button>
                            <button onClick={() => deleteScheduleEvent(event.id)} className="bg-red-500/80 hover:bg-red-500 text-white rounded-full p-1">
                                <TrashIcon className="w-4 h-4"/>
                            </button>
                          </div>
                        </div>
                      ))}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center p-8 bg-white dark:bg-dark-secondary rounded-xl shadow-md">
            <p>{t('schedule.noEvents')}</p>
          </div>
        )}
        
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setIsModalOpen(false)}>
            <div className="bg-white dark:bg-dark-secondary rounded-2xl shadow-xl w-full max-w-md animate-fade-in" onClick={e => e.stopPropagation()}>
              <form onSubmit={handleSubmit}>
                <div className="p-6 border-b dark:border-gray-700 flex justify-between items-center">
                  <h2 className="text-xl font-bold">{editingEvent ? 'Edit Event' : t('schedule.newEventTitle')}</h2>
                  <button type="button" onClick={() => setIsModalOpen(false)}><XIcon className="w-5 h-5" /></button>
                </div>
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('schedule.subject')}</label>
                    <input type="text" name="subject" value={currentEvent.subject} onChange={handleInputChange} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">{t('schedule.day')}</label>
                    <select name="day" value={currentEvent.day} onChange={handleInputChange} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600">
                      {daysOfWeek.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                   <div>
                    <label className="block text-sm font-medium mb-1">{t('schedule.time')}</label>
                    <input type="time" name="time" value={currentEvent.time} onChange={handleInputChange} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                  </div>
                   <div>
                    <label className="block text-sm font-medium mb-1">{t('schedule.location')}</label>
                    <input type="text" name="location" value={currentEvent.location} onChange={handleInputChange} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" />
                  </div>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-b-2xl flex justify-end">
                  <button type="submit" className="bg-primary text-white font-semibold py-2 px-4 rounded-lg">{t('schedule.saveEvent')}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
};


const NotesPage: React.FC = () => {
    const { t, language, notes, addNote, updateNote, deleteNote } = useAppContext();
    const [selectedNote, setSelectedNote] = useState<Note | null>(null);
    const [editingNote, setEditingNote] = useState<Note | null>(null);
    const [aiResult, setAiResult] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [resultType, setResultType] = useState<'summary' | 'quiz' | 'flashcards' | null>(null);
    const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
    const [currentNote, setCurrentNote] = useState({ title: '', subject: '', content: '' });
    const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
    const [quizCount, setQuizCount] = useState(3);
    const [flashcardCount, setFlashcardCount] = useState(5);

    const handleSummarize = async () => {
        if (!selectedNote) return;
        setIsLoading(true);
        setResultType('summary');
        setAiResult('');
        const summary = await summarizeText(selectedNote.content, language);
        setAiResult(summary);
        setIsLoading(false);
    };

    const handleGenerateQuiz = async () => {
        if (!selectedNote || quizCount < 1) return;
        setIsLoading(true);
        setResultType('quiz');
        setAiResult('');
        const quizData = await generateQuiz(selectedNote.content, language, quizCount);
        setAiResult(quizData);
        setIsLoading(false);
    };

    const handleGenerateFlashcards = async () => {
        if (!selectedNote || flashcardCount < 1) return;
        setIsLoading(true);
        setResultType('flashcards');
        setAiResult('');
        setFlippedCards(new Set());
        const flashcardsData = await generateFlashcards(selectedNote.content, language, flashcardCount);
        setAiResult(flashcardsData);
        setIsLoading(false);
    };

    const handleFlipCard = (index: number) => {
      setFlippedCards(prev => {
        const newSet = new Set(prev);
        if (newSet.has(index)) {
          newSet.delete(index);
        } else {
          newSet.add(index);
        }
        return newSet;
      });
    };
    
    const openAddEditModal = (note: Note | null) => {
      setEditingNote(note);
      setCurrentNote(note ? { ...note } : { title: '', subject: '', content: '' });
      setIsAddEditModalOpen(true);
    };
    
    const handleAddEditNoteSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if(currentNote.title && currentNote.content) {
            if(editingNote) {
                updateNote({ ...editingNote, ...currentNote });
            } else {
                addNote(currentNote);
            }
            setIsAddEditModalOpen(false);
        }
    };
    
    const handleDeleteNote = (noteToDelete: Note) => {
        if(window.confirm(t('notes.confirmDelete'))) {
            deleteNote(noteToDelete.id);
            closeModal();
        }
    }
    
    const handlePrintNote = () => {
        if (!selectedNote) return;
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(`
                <html>
                    <head><title>${selectedNote.title}</title></head>
                    <body>
                        <h1>${selectedNote.title}</h1>
                        <h2>${selectedNote.subject}</h2>
                        <hr/>
                        <p>${selectedNote.content.replace(/\n/g, '<br>')}</p>
                    </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.print();
        }
    };

    const handlePrintFlashcards = () => {
        try {
            const flashcards = JSON.parse(aiResult);
            if (!Array.isArray(flashcards)) return;
            const printWindow = window.open('', '_blank');
            if (printWindow) {
                printWindow.document.write(`
                    <html>
                        <head>
                            <title>Flashcards</title>
                            <style>
                                body { font-family: sans-serif; }
                                .card-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
                                .card { border: 1px dashed #ccc; padding: 15px; height: 150px; display: flex; flex-direction: column; justify-content: center; text-align: center; }
                                .term { font-weight: bold; font-size: 1.2em; }
                                .definition { font-size: 0.9em; margin-top: 10px; }
                                @media print { .card { page-break-inside: avoid; } }
                            </style>
                        </head>
                        <body>
                            <h1>Flashcards for ${selectedNote?.title}</h1>
                            <div class="card-grid">
                                ${flashcards.map(card => `
                                    <div class="card">
                                        <div class="term">${card.term}</div>
                                        <div class="definition">${card.definition}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </body>
                    </html>
                `);
                printWindow.document.close();
                printWindow.print();
            }
        } catch (e) {
            alert('Could not parse flashcards for printing.');
        }
    };


    const closeModal = () => {
        setSelectedNote(null);
        setAiResult('');
        setResultType(null);
        setFlippedCards(new Set());
    }
    
    return (
      <div className="animate-slide-in-up">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">{t('notes.myNotes')}</h1>
          <button onClick={() => openAddEditModal(null)} className="bg-primary text-white font-semibold py-2 px-4 rounded-lg flex items-center">
            <PlusIcon className="h-5 w-5 mr-1" /> {t('notes.addNote')}
          </button>
        </div>
        
        {notes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {notes.map(note => (
              <div key={note.id} onClick={() => setSelectedNote(note)} className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow cursor-pointer">
                <span className="text-sm bg-secondary-light text-secondary-dark font-medium px-2 py-1 rounded">{note.subject}</span>
                <h3 className="font-bold text-xl my-2">{note.title}</h3>
                <p className="text-gray-700 dark:text-gray-400 text-sm line-clamp-3">{note.content}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center p-8 bg-white dark:bg-dark-secondary rounded-xl shadow-md">
            <p>{t('notes.noNotes')}</p>
          </div>
        )}
        
        {/* View Note Modal */}
        {selectedNote && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={closeModal}>
            <div className="bg-white dark:bg-dark-secondary rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in" onClick={e => e.stopPropagation()}>
              <div className="p-6 border-b dark:border-gray-700 flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold">{selectedNote.title}</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{selectedNote.subject}</p>
                </div>
                <div className="flex items-center space-x-2">
                    <button onClick={() => { openAddEditModal(selectedNote); }} className="text-gray-500 hover:text-primary p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"><EditIcon className="w-5 h-5"/></button>
                    <button onClick={handlePrintNote} className="text-gray-500 hover:text-primary p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"><PrinterIcon className="w-5 h-5"/></button>
                    <button onClick={() => handleDeleteNote(selectedNote)} className="text-gray-500 hover:text-red-500 p-2 rounded-full hover:bg-red-100 dark:hover:bg-red-900/50"><TrashIcon className="w-5 h-5"/></button>
                    <button onClick={closeModal}><XIcon className="w-6 h-6"/></button>
                </div>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <p className="whitespace-pre-wrap">{selectedNote.content}</p>
                 {(aiResult || isLoading) && (
                    <div className="mt-6 p-4 bg-gray-100 dark:bg-gray-700 rounded-lg">
                        <div className="flex justify-between items-center">
                            <h4 className="font-bold mb-2 text-primary dark:text-secondary">{t(`notes.${resultType || ''}`)}</h4>
                            {resultType === 'flashcards' && !isLoading && <button onClick={handlePrintFlashcards}><PrinterIcon className="w-5 h-5"/></button>}
                        </div>
                        {isLoading && <p>Generating...</p>}
                        {!isLoading && resultType === 'summary' && <MarkdownRenderer className="text-sm" text={aiResult} />}
                        {!isLoading && resultType === 'quiz' && (() => {
                            try {
                                const quizData = JSON.parse(aiResult);
                                if (!Array.isArray(quizData)) return <MarkdownRenderer className="text-sm" text={aiResult} />;
                                return (
                                    <div>
                                        {quizData.map((q, index) => (
                                            <div key={index} className="mb-4 text-sm">
                                                <p className="font-semibold">{index + 1}. {q.question}</p>
                                                <ul className="list-disc list-inside ml-4 mt-1">
                                                    {q.options && q.options.map((opt: string, i: number) => (
                                                        <li key={i} className={opt === q.answer ? 'text-green-600 dark:text-green-400 font-bold' : ''}>
                                                            {opt}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                );
                            } catch (e) {
                                return <MarkdownRenderer className="text-sm" text={aiResult} />;
                            }
                        })()}
                        {!isLoading && resultType === 'flashcards' && (() => {
                            try {
                                const flashcards = JSON.parse(aiResult);
                                if (!Array.isArray(flashcards) || flashcards.length === 0) return <MarkdownRenderer className="text-sm" text={aiResult} />;
                                return (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                                        {flashcards.map((card, index) => (
                                            <div 
                                                key={index} 
                                                className={`flashcard-container h-40 cursor-pointer ${flippedCards.has(index) ? 'flipped' : ''}`}
                                                onClick={() => handleFlipCard(index)}
                                            >
                                                <div className="flashcard-inner">
                                                    <div className="flashcard-front bg-secondary text-white text-center">
                                                        <h5 className="font-bold text-lg">{card.term}</h5>
                                                    </div>
                                                    <div className="flashcard-back bg-gray-200 dark:bg-gray-600 text-center">
                                                        <p className="text-sm">{card.definition}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                );
                            } catch (e) {
                                return <MarkdownRenderer className="text-sm" text={aiResult} />;
                            }
                        })()}
                    </div>
                )}
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-b-2xl flex flex-wrap justify-end items-center gap-3">
                 <button onClick={handleSummarize} disabled={isLoading} className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg disabled:opacity-50">{t('notes.summarize')}</button>
                 <div className="flex items-center">
                    <input type="number" value={quizCount} onChange={e => setQuizCount(parseInt(e.target.value))} className="w-16 p-2 border rounded-l-lg bg-white dark:bg-gray-800 text-center" min="1" max="10" />
                    <button onClick={handleGenerateQuiz} disabled={isLoading} className="bg-primary text-white font-semibold py-2 px-4 rounded-r-lg disabled:opacity-50">{t('notes.generateQuiz')}</button>
                 </div>
                 <div className="flex items-center">
                    <input type="number" value={flashcardCount} onChange={e => setFlashcardCount(parseInt(e.target.value))} className="w-16 p-2 border rounded-l-lg bg-white dark:bg-gray-800 text-center" min="1" max="20" />
                    <button onClick={handleGenerateFlashcards} disabled={isLoading} className="bg-green-500 text-white font-semibold py-2 px-4 rounded-r-lg disabled:opacity-50">{t('notes.generateFlashcards')}</button>
                 </div>
              </div>
            </div>
          </div>
        )}

        {/* Add/Edit Note Modal */}
        {isAddEditModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setIsAddEditModalOpen(false)}>
            <div className="bg-white dark:bg-dark-secondary rounded-2xl shadow-xl w-full max-w-lg animate-fade-in" onClick={e => e.stopPropagation()}>
                <form onSubmit={handleAddEditNoteSubmit}>
                    <div className="p-6 border-b dark:border-gray-700 flex justify-between items-center">
                        <h2 className="text-xl font-bold">{editingNote ? "Edit Note" : t('notes.newNoteTitle')}</h2>
                        <button type="button" onClick={() => setIsAddEditModalOpen(false)}><XIcon className="w-5 h-5"/></button>
                    </div>
                    <div className="p-6 space-y-4">
                        <input type="text" placeholder={t('notes.title')} value={currentNote.title} onChange={e => setCurrentNote({...currentNote, title: e.target.value})} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                        <input type="text" placeholder={t('notes.subject')} value={currentNote.subject} onChange={e => setCurrentNote({...currentNote, subject: e.target.value})} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                        <textarea placeholder={t('notes.content')} value={currentNote.content} onChange={e => setCurrentNote({...currentNote, content: e.target.value})} className="w-full p-2 border rounded-md h-40 bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                    </div>
                    <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-b-2xl flex justify-end">
                        <button type="submit" className="bg-primary text-white font-semibold py-2 px-4 rounded-lg">{t('notes.saveNote')}</button>
                    </div>
                </form>
            </div>
          </div>
        )}

      </div>
    );
};

const RemindersPage: React.FC = () => {
    const { t, tasks, addTask, updateTask, toggleTask, deleteTask } = useAppContext();
    const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [currentTask, setCurrentTask] = useState({ text: '', deadline: '', priority: 'Medium' as Task['priority'] });

    const openModal = (task: Task | null) => {
        setEditingTask(task);
        setCurrentTask(task ? { ...task } : { text: '', deadline: '', priority: 'Medium' as Task['priority'] });
        setIsAddEditModalOpen(true);
    }

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setCurrentTask(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (currentTask.text && currentTask.deadline) {
            if(editingTask){
                updateTask({ ...editingTask, ...currentTask });
            } else {
                addTask(currentTask);
            }
            setIsAddEditModalOpen(false);
        }
    };

    return (
        <div className="animate-slide-in-up">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">{t('reminders.myTasks')}</h1>
                <button onClick={() => openModal(null)} className="bg-primary text-white font-semibold py-2 px-4 rounded-lg flex items-center">
                    <PlusIcon className="h-5 w-5 mr-1" /> {t('reminders.addTask')}
                </button>
            </div>
            <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
                {tasks.length > 0 ? (
                  <ul className="space-y-4">
                      {tasks.map(task => (
                          <li key={task.id} className={`group flex items-center p-4 rounded-lg transition-all ${task.completed ? 'bg-green-100 dark:bg-green-900/50' : 'bg-gray-50 dark:bg-gray-700'}`}>
                              <button onClick={() => toggleTask(task.id)} className="mr-4 flex-shrink-0">
                                  {task.completed ? <CheckCircleIcon className="h-6 w-6 text-green-500" /> : <CircleIcon className="h-6 w-6 text-gray-400" />}
                              </button>
                              <span onClick={() => toggleTask(task.id)} className={`flex-1 cursor-pointer ${task.completed ? 'line-through text-gray-500' : ''}`}>{task.text}</span>
                              <span className="mx-4 text-sm text-gray-500">{task.deadline}</span>
                              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                                  task.priority === 'High' ? 'bg-red-200 text-red-800' :
                                  task.priority === 'Medium' ? 'bg-yellow-200 text-yellow-800' :
                                  'bg-blue-200 text-blue-800'
                              }`}>{task.priority}</span>
                               <div className="ml-4 flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => openModal(task)} className="text-gray-400 hover:text-blue-500"><EditIcon className="w-5 h-5"/></button>
                                <button onClick={() => deleteTask(task.id)} className="text-gray-400 hover:text-red-500"><TrashIcon className="w-5 h-5"/></button>
                               </div>
                          </li>
                      ))}
                  </ul>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-gray-600 dark:text-gray-400">{t('reminders.noTasks')}</p>
                  </div>
                )}
            </div>

            {isAddEditModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setIsAddEditModalOpen(false)}>
                    <div className="bg-white dark:bg-dark-secondary rounded-2xl shadow-xl w-full max-w-md animate-fade-in" onClick={e => e.stopPropagation()}>
                        <form onSubmit={handleSubmit}>
                            <div className="p-6 border-b dark:border-gray-700 flex justify-between items-center">
                                <h2 className="text-xl font-bold">{editingTask ? "Edit Task" : t('reminders.newTaskTitle')}</h2>
                                <button type="button" onClick={() => setIsAddEditModalOpen(false)}><XIcon className="w-5 h-5"/></button>
                            </div>
                            <div className="p-6 space-y-4">
                                <input type="text" name="text" value={currentTask.text} onChange={handleInputChange} placeholder={t('reminders.taskDescription')} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                                <input type="date" name="deadline" value={currentTask.deadline} onChange={handleInputChange} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600" required />
                                <select name="priority" value={currentTask.priority} onChange={handleInputChange} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600">
                                    <option value="High">High</option>
                                    <option value="Medium">Medium</option>
                                    <option value="Low">Low</option>
                                </select>
                            </div>
                            <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-b-2xl flex justify-end">
                                <button type="submit" className="bg-primary text-white font-semibold py-2 px-4 rounded-lg">{t('reminders.saveTask')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const AITutorPage: React.FC = () => {
  const { t, language, tutorHistory, setTutorHistory, clearTutorHistory, playSpeech, stopSpeech, speakingMessageId } = useAppContext();
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  
  const activeChat = tutorHistory.find(c => c.id === activeChatId);
  
  useEffect(() => {
    setMessages(activeChat?.messages || []);
  }, [activeChatId, tutorHistory]);


  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setInput('');
  };

  const handleLoadChat = (chatToLoad: TutorChat) => {
    setActiveChatId(chatToLoad.id);
  };

  const handleDeleteChat = (chatId: number) => {
    setTutorHistory(prev => prev.filter(c => c.id !== chatId));
    if(activeChatId === chatId){
        handleNewChat();
    }
  };

  const handleSend = async () => {
    if (input.trim() === '' || isLoading) return;
    const userMessage: ChatMessage = { sender: 'user', text: input };
    const currentInput = input;
    setInput('');

    let currentChatId = activeChatId;
    let newMessages = [...messages, userMessage];

    if (!currentChatId) {
        const newChatId = Date.now();
        const newChat: TutorChat = {
            id: newChatId,
            title: currentInput.substring(0, 40) + (currentInput.length > 40 ? '...' : ''),
            messages: newMessages,
            timestamp: new Date().toISOString()
        };
        setTutorHistory(prev => [newChat, ...prev]);
        setActiveChatId(newChatId);
        currentChatId = newChatId;
    } else {
         setTutorHistory(prev => prev.map(c => c.id === currentChatId ? { ...c, messages: newMessages } : c));
    }
    
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const aiResponseText = await generateResponse(currentInput, language);
      const aiMessage: ChatMessage = { sender: 'ai', text: aiResponseText };
      setTutorHistory(prev => prev.map(c => c.id === currentChatId ? { ...c, messages: [...newMessages, aiMessage] } : c));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      const aiErrorMessage: ChatMessage = { sender: 'ai', text: `Error: ${errorMessage}` };
      setTutorHistory(prev => prev.map(c => c.id === currentChatId ? { ...c, messages: [...newMessages, aiErrorMessage] } : c));
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="flex flex-col-reverse md:flex-row h-[calc(100vh-10rem)] md:h-[calc(100vh-8rem)] animate-fade-in gap-6">
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-white dark:bg-dark-secondary rounded-xl shadow-lg h-full">
        <div className="p-4 border-b dark:border-gray-700 flex items-center justify-between">
            <h1 className="text-xl font-bold">{t('tutor.title')}</h1>
            <button onClick={() => setIsHistoryOpen(!isHistoryOpen)} className="md:hidden p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
                <HistoryIcon className="w-6 h-6"/>
            </button>
        </div>
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center text-gray-500">
                  <BrainCircuitIcon className="w-16 h-16 mb-4 text-primary"/>
                  <p className="text-lg font-semibold">Welcome to the AI Tutor!</p>
                  <p className="mb-4">Ask me anything about your studies to get started, or try a suggestion:</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button onClick={() => setInput('Explain photosynthesis')} className="px-3 py-1 bg-gray-200 dark:bg-gray-700 rounded-full text-sm hover:bg-gray-300 dark:hover:bg-gray-600">Explain photosynthesis</button>
                    <button onClick={() => setInput('What are Newton\'s laws of motion?')} className="px-3 py-1 bg-gray-200 dark:bg-gray-700 rounded-full text-sm hover:bg-gray-300 dark:hover:bg-gray-600">Newton's laws of motion</button>
                  </div>
              </div>
          )}
          {messages.map((msg, index) => {
            const messageId = `tutor-${activeChatId}-${index}`;
            const isSpeaking = speakingMessageId === messageId;
            return (
                <div key={index} className={`flex items-start gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.sender === 'ai' && <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0 text-white"><BrainCircuitIcon className="w-5 h-5"/></div>}
                  <div className={`group relative max-w-xl px-4 py-2.5 rounded-2xl ${msg.sender === 'user' ? 'bg-primary text-white rounded-br-none' : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-bl-none'}`}>
                    <MarkdownRenderer text={msg.text} className="text-sm whitespace-pre-wrap" />
                     {msg.sender === 'ai' && !msg.text.startsWith('Error:') && (
                        <button onClick={() => isSpeaking ? stopSpeech() : playSpeech(msg.text, messageId)} className="absolute -bottom-2 -right-2 p-1 bg-white dark:bg-dark rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                            {isSpeaking ? <VolumeXIcon className="w-4 h-4 text-red-500"/> : <Volume2Icon className="w-4 h-4 text-primary"/>}
                        </button>
                     )}
                  </div>
                </div>
          )})}
          {isLoading && (
            <div className="flex items-start gap-3 justify-start">
                <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0 text-white"><BrainCircuitIcon className="w-5 h-5"/></div>
                <div className="px-4 py-2 rounded-2xl bg-gray-100 dark:bg-gray-700 rounded-bl-none">
                    <div className="flex items-center space-x-1">
                        <span className="h-2 w-2 bg-secondary rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                        <span className="h-2 w-2 bg-secondary rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                        <span className="h-2 w-2 bg-secondary rounded-full animate-bounce"></span>
                    </div>
                </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <div className="p-4 border-t border-gray-200 dark:border-gray-600">
          <div className="relative">
            <textarea
              id="ai-tutor-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                  }
              }}
              placeholder={t('tutor.placeholder')}
              className="w-full bg-gray-100 dark:bg-gray-700 rounded-2xl py-3 pl-4 pr-12 text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary resize-none transition-all duration-200"
              rows={1}
              onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = 'auto';
                  target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
              }}
              disabled={isLoading}
            />
            <button onClick={handleSend} disabled={isLoading || input.trim() === ''} className="absolute right-3 bottom-2.5 p-2 bg-primary text-white rounded-full hover:bg-primary-dark disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors">
              <SendIcon className="h-5 w-5"/>
            </button>
          </div>
        </div>
      </div>
      {/* History Sidebar */}
      <div className={`flex-col bg-white dark:bg-dark-secondary rounded-xl shadow-lg w-full md:w-80 lg:w-96 flex-shrink-0 transition-all duration-300 ${isHistoryOpen ? 'flex' : 'hidden md:flex'}`}>
        <div className="p-3 border-b dark:border-gray-700 flex justify-between items-center space-x-2">
            <h2 className="font-bold text-lg flex items-center flex-1 truncate"><HistoryIcon className="w-5 h-5 mr-2 flex-shrink-0"/> {t('tutor.historyTitle')}</h2>
            <button onClick={handleNewChat} className="flex items-center text-sm p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors">
                <FilePlusIcon className="w-5 h-5"/>
                <span className="sr-only">New Chat</span>
            </button>
            {tutorHistory.length > 0 && (
                <button onClick={clearTutorHistory} className="flex items-center text-sm p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors text-gray-500 hover:text-red-500">
                    <TrashIcon className="w-5 h-5"/>
                    <span className="sr-only">{t('tutor.clearHistory')}</span>
                </button>
            )}
        </div>
        <div className="flex-1 p-2 overflow-y-auto">
            {tutorHistory.length > 0 ? (
                <ul className="space-y-1">
                    {tutorHistory.map((chat) => (
                        <li key={chat.id} className="group relative">
                           <button onClick={() => handleLoadChat(chat)} className={`w-full text-left p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors ${activeChatId === chat.id ? 'bg-primary-light dark:bg-primary-dark' : ''}`}>
                             <p className="text-sm text-gray-700 dark:text-gray-300 font-medium truncate">
                                {chat.title}
                             </p>
                           </button>
                           <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => handleDeleteChat(chat.id)} className="p-1.5 text-gray-500 hover:text-red-500 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600" title="Delete chat">
                                    <TrashIcon className="w-4 h-4"/>
                                </button>
                           </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="flex items-center justify-center h-full text-center text-gray-500 p-4">
                    <p>{t('tutor.noHistory')}</p>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};


const StudyResourcesPage: React.FC = () => {
  const [resources] = useState(DUMMY_RESOURCES);
  const subjects = ['Mathematics', 'Science', 'Technology', 'Languages'];
  return (
    <div className="animate-slide-in-up">
      <h1 className="text-3xl font-bold mb-6">Study Resources</h1>
      <div className="space-y-8">
        {subjects.map(subject => (
          <div key={subject}>
            <h2 className="text-2xl font-semibold mb-4 text-primary dark:text-secondary">{subject}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {resources.filter(r => r.subject === subject).map(resource => (
                <a key={resource.id} href={resource.link} target="_blank" rel="noopener noreferrer" className="block bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow">
                  <span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded-full">{resource.type}</span>
                  <h3 className="font-bold text-lg mt-2">{resource.title}</h3>
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ProgressTrackerPage: React.FC = () => {
  const { tasks } = useAppContext();
  const completedTasks = tasks.filter(t => t.completed).length;
  const progress = tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0;
  
  const studyData = [
    { name: 'Mon', hours: 2 },
    { name: 'Tue', hours: 3 },
    { name: 'Wed', hours: 1.5 },
    { name: 'Thu', hours: 4 },
    { name: 'Fri', hours: 2.5 },
    { name: 'Sat', hours: 5 },
    { name: 'Sun', hours: 1 },
  ];

  return (
    <div className="animate-slide-in-up space-y-8">
      <h1 className="text-3xl font-bold">Progress Tracker</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
          <h2 className="text-xl font-semibold mb-4">Task Completion</h2>
          <div className="relative pt-1">
            <div className="flex mb-2 items-center justify-between">
              <div>
                <span className="text-xs font-semibold inline-block py-1 px-2 uppercase rounded-full text-primary-dark bg-primary-light">
                  Tasks Completed
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold inline-block text-primary-dark">
                  {Math.round(progress)}%
                </span>
              </div>
            </div>
            <div className="overflow-hidden h-3 mb-4 text-xs flex rounded bg-primary-light">
              <div style={{ width: `${progress}%` }} className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-primary transition-all duration-500"></div>
            </div>
          </div>
          <p className="text-center">{completedTasks} of {tasks.length} tasks completed.</p>
        </div>

        <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
          <h2 className="text-xl font-semibold mb-4">Study Habits (Weekly)</h2>
          <div className="h-64">
            <ChartContainer>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={studyData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} />
                        <YAxis unit="h" tickLine={false} axisLine={false} />
                        <Tooltip cursor={{fill: 'rgba(0,0,0,0.05)'}} contentStyle={{ backgroundColor: 'rgba(255,255,255,0.8)', border: 'none', borderRadius: '10px' }} />
                        <Bar dataKey="hours" fill="hsl(204, 92%, 53%)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </ChartContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

const CommunityPage: React.FC = () => {
    const [posts, setPosts] = useState(DUMMY_POSTS);
    const [newPostContent, setNewPostContent] = useState('');
    
    const handlePostSubmit = () => {
        if (newPostContent.trim()) {
            const newPost = {
                id: Date.now(),
                author: 'Student', // Replace with actual user name
                avatar: 'https://picsum.photos/seed/student/40/40',
                content: newPostContent,
                timestamp: 'Just now',
                replies: []
            };
            setPosts([newPost, ...posts]);
            setNewPostContent('');
        }
    };

    return (
        <div className="animate-slide-in-up">
            <h1 className="text-3xl font-bold mb-6">Community Hub</h1>
            <div className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
                <h2 className="text-xl font-semibold mb-4">Start a Discussion</h2>
                <div className="flex space-x-4">
                    <textarea 
                        value={newPostContent}
                        onChange={(e) => setNewPostContent(e.target.value)}
                        placeholder="Share your thoughts or ask a question..."
                        className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600"
                    />
                    <button onClick={handlePostSubmit} className="bg-primary text-white font-semibold px-6 rounded-md">Post</button>
                </div>
            </div>

            <div className="mt-8 space-y-6">
                {posts.map(post => (
                    <div key={post.id} className="bg-white dark:bg-dark-secondary p-6 rounded-xl shadow-md">
                        <div className="flex items-start space-x-4">
                            <img src={post.avatar} alt={post.author} className="w-10 h-10 rounded-full" />
                            <div>
                                <div className="flex items-center space-x-2">
                                    <p className="font-bold">{post.author}</p>
                                    <p className="text-xs text-gray-500">{post.timestamp}</p>
                                </div>
                                <p className="mt-1">{post.content}</p>
                                {/* FIX: Refactored button to use gap for spacing for better stability. */}
                                <button className="text-sm text-primary dark:text-secondary mt-2 flex items-center gap-1"><CornerUpLeftIcon className="w-4 h-4"/><span>Reply</span></button>
                            </div>
                        </div>
                        {post.replies.length > 0 && (
                            <div className="mt-4 pl-14">
                                {post.replies.map(reply => (
                                    <div key={reply.id} className="flex items-start space-x-4">
                                        <img src={reply.avatar} alt={reply.author} className="w-8 h-8 rounded-full" />
                                        <div>
                                            <p className="font-bold text-sm">{reply.author}</p>
                                            <p className="text-sm">{reply.content}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

const ProfilePage: React.FC = () => {
    const { t, theme, setTheme, language, setLanguage, profile, setProfile } = useAppContext();
    const [name, setName] = useState(profile.name);
    
    const handleSave = () => {
      setProfile({ ...profile, name });
      alert("Profile saved!");
    };

    return (
        <div className="animate-slide-in-up max-w-2xl mx-auto">
            <h1 className="text-3xl font-bold mb-6">{t('profile.title')}</h1>
            <div className="bg-white dark:bg-dark-secondary p-8 rounded-xl shadow-md space-y-6">
                 <div>
                    <label className="block text-sm font-medium mb-1">{t('profile.name')}</label>
                    <input 
                        type="text" 
                        value={name} 
                        onChange={(e) => setName(e.target.value)} 
                        className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600"
                    />
                </div>
                <div>
                    <h3 className="text-lg font-medium mb-2">{t('profile.theme')}</h3>
                    <div className="flex space-x-4">
                        <button onClick={() => setTheme('light')} className={`flex-1 p-3 rounded-lg border-2 ${theme === 'light' ? 'border-primary' : 'border-transparent'}`}>
                            <SunIcon className="w-6 h-6 mx-auto mb-1"/> {t('profile.light')}
                        </button>
                        <button onClick={() => setTheme('dark')} className={`flex-1 p-3 rounded-lg border-2 ${theme === 'dark' ? 'border-primary' : 'border-transparent'}`}>
                            <MoonIcon className="w-6 h-6 mx-auto mb-1"/> {t('profile.dark')}
                        </button>
                    </div>
                </div>
                 <div>
                    <h3 className="text-lg font-medium mb-2">{t('profile.language')}</h3>
                    <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} className="w-full p-2 border rounded-md bg-gray-50 dark:bg-gray-700 dark:border-gray-600">
                        <option value="en">English</option>
                        <option value="bm">Bahasa Melayu</option>
                    </select>
                </div>
                <button onClick={handleSave} className="w-full bg-primary text-white font-semibold py-2 px-4 rounded-lg">{t('profile.saveProfile')}</button>
            </div>
        </div>
    );
};


export default App;
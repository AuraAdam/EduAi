
import React, { useState, useEffect, useRef } from 'react';
import { Page, Language, Theme, ChatMessage } from './types';
import { generateResponse } from './services';

type Translations = { [key: string]: any };

interface NavbarProps {
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const NavIcon = ({ children }: { children: React.ReactNode }) => (
  <span className="mr-2 text-primary dark:text-primary-light">{children}</span>
);

export const Navbar: React.FC<NavbarProps> = ({ currentPage, setCurrentPage, language, setLanguage, t }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navItems: Page[] = ['Dashboard', 'Schedule', 'Notes', 'Reminders', 'AI Tutor'];

  const NavLink: React.FC<{ page: Page; isMobile?: boolean }> = ({ page, isMobile = false }) => {
    const isActive = currentPage === page;
    return (
      <button
        onClick={() => {
          setCurrentPage(page);
          if (isMobile) setIsMenuOpen(false);
        }}
        className={`w-full text-left px-4 py-2 text-sm font-medium transition-colors duration-200 ${
          isActive
            ? 'bg-primary-light text-primary-dark dark:bg-primary-dark dark:text-white'
            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-secondary'
        } rounded-md`}
      >
        {t(`nav.${page.toLowerCase().replace(' ', '_')}`)}
      </button>
    );
  };
  
  return (
    <nav className="bg-white/80 dark:bg-dark-secondary/80 backdrop-blur-sm shadow-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <button onClick={() => setCurrentPage('Home')} className="flex-shrink-0 flex items-center text-primary dark:text-secondary font-bold text-xl">
              <BrainCircuitIcon className="h-8 w-8 mr-2" />
              <span>{t('appName')}</span>
            </button>
          </div>
          <div className="hidden md:block">
            <div className="ml-10 flex items-baseline space-x-4">
              {navItems.map(page => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    currentPage === page
                      ? 'bg-primary text-white'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-primary-light dark:hover:bg-primary-dark'
                  }`}
                >
                  {t(`nav.${page.toLowerCase().replace(' ', '_')}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center">
            <button
              onClick={() => setLanguage(language === 'en' ? 'bm' : 'en')}
              className="p-2 rounded-full text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
            >
              <LanguagesIcon className="h-5 w-5" />
              <span className="sr-only">Toggle Language</span>
            </button>
            <button onClick={() => setCurrentPage('Profile')} className="ml-2 p-2 rounded-full text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-secondary">
              <SettingsIcon className="h-5 w-5" />
            </button>
            <div className="md:hidden ml-2">
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="inline-flex items-center justify-center p-2 rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-secondary"
              >
                {isMenuOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>
      </div>
      {isMenuOpen && (
        <div className="md:hidden px-2 pt-2 pb-3 space-y-1 sm:px-3 animate-fade-in">
          {navItems.map(page => <NavLink key={page} page={page} isMobile />)}
        </div>
      )}
    </nav>
  );
};

export const MarkdownRenderer: React.FC<{ text: string, className?: string }> = ({ text, className }) => {
    const toHtml = (str: string) => {
        let html = str
            .replace(/</g, '&lt;').replace(/>/g, '&gt;') // Escape HTML
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
            .replace(/\*(.*?)\*/g, '<em>$1</em>') // Italic
            .replace(/^# (.*$)/gm, '<h1 class="text-xl font-bold my-2">$1</h1>')
            .replace(/^## (.*$)/gm, '<h2 class="text-lg font-bold my-2">$1</h2>')
            .replace(/^### (.*$)/gm, '<h3 class="text-base font-bold my-2">$1</h3>');

        const lines = html.split('\n');
        let inList = ''; // '', 'ul', 'ol'
        let listHtml = '';

        for (const line of lines) {
            const ulMatch = line.match(/^(\s*)- (.*)/);
            const olMatch = line.match(/^(\s*)\d+\. (.*)/);

            if (ulMatch) {
                if (inList !== 'ul') {
                    if (inList) listHtml += `</${inList}>`;
                    listHtml += `<ul class="list-disc list-inside my-2">`;
                    inList = 'ul';
                }
                listHtml += `<li>${ulMatch[2]}</li>`;
            } else if (olMatch) {
                if (inList !== 'ol') {
                    if (inList) listHtml += `</${inList}>`;
                    listHtml += `<ol class="list-decimal list-inside my-2">`;
                    inList = 'ol';
                }
                listHtml += `<li>${olMatch[2]}</li>`;
            } else {
                if (inList) {
                    listHtml += `</${inList}>`;
                    inList = '';
                }
                listHtml += line + '<br/>';
            }
        }
        if (inList) listHtml += `</${inList}>`;
        
        return listHtml.replace(/<br\/>$/, '');
    };

    return <div className={`${className} prose dark:prose-invert max-w-none`} dangerouslySetInnerHTML={{ __html: toHtml(text) }} />;
};

interface FloatingChatProps {
    language: Language;
    t: (key: string) => string;
    playSpeech: (text: string, id: string) => void;
    stopSpeech: () => void;
    speakingMessageId: string | null;
}

export const FloatingChat: React.FC<FloatingChatProps> = ({ language, t, playSpeech, stopSpeech, speakingMessageId }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSend = async () => {
        if (input.trim() === '' || isLoading) return;

        const userMessage: ChatMessage = { sender: 'user', text: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const aiResponseText = await generateResponse(input, language);
            const aiMessage: ChatMessage = { sender: 'ai', text: aiResponseText };
            setMessages(prev => [...prev, aiMessage]);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            const aiErrorMessage: ChatMessage = { sender: 'ai', text: `Error: ${errorMessage}` };
            setMessages(prev => [...prev, aiErrorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <div className={`fixed bottom-4 right-4 z-50 transition-transform duration-300 ${isOpen ? 'scale-0' : 'scale-100'}`}>
                <button
                    onClick={() => setIsOpen(true)}
                    className="bg-primary hover:bg-primary-dark text-white rounded-full p-4 shadow-lg focus:outline-none focus:ring-2 focus:ring-primary-light"
                    aria-label="Open Chat"
                >
                    <MessageSquareIcon className="h-8 w-8" />
                </button>
            </div>
            <div className={`fixed bottom-4 right-4 w-[calc(100%-2rem)] md:w-96 h-[70%] md:h-[32rem] bg-white dark:bg-dark-secondary shadow-2xl rounded-xl z-50 flex flex-col transition-all duration-300 ease-out ${isOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}>
                <div className="flex justify-between items-center p-4 bg-primary text-white rounded-t-xl">
                    <h3 className="font-bold">{t('appName')}</h3>
                    <button onClick={() => { setIsOpen(false); stopSpeech(); }} className="hover:bg-primary-dark p-1 rounded-full">
                        <XIcon className="h-5 w-5" />
                    </button>
                </div>
                <div className="flex-1 p-4 overflow-y-auto space-y-4">
                    {messages.map((msg, index) => {
                        const messageId = `floating-${index}`;
                        const isSpeaking = speakingMessageId === messageId;
                        return (
                        <div key={index} className={`flex items-end gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {msg.sender === 'ai' && <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0"><BrainCircuitIcon className="w-5 h-5 text-white" /></div>}
                            <div className={`group relative max-w-xs md:max-w-sm px-4 py-2 rounded-2xl ${msg.sender === 'user' ? 'bg-primary text-white rounded-br-none' : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-bl-none'}`}>
                                <MarkdownRenderer text={msg.text} className="text-sm" />
                                 {msg.sender === 'ai' && (
                                     <button onClick={() => isSpeaking ? stopSpeech() : playSpeech(msg.text, messageId)} className="absolute -bottom-2 -right-2 p-1 bg-white dark:bg-dark rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                                        {isSpeaking ? <VolumeXIcon className="w-4 h-4 text-red-500"/> : <Volume2Icon className="w-4 h-4 text-primary"/>}
                                    </button>
                                 )}
                            </div>
                        </div>
                    )})}
                    {isLoading && (
                        <div className="flex items-end gap-2 justify-start">
                            <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0"><BrainCircuitIcon className="w-5 h-5 text-white" /></div>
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
                    <div className="flex items-center bg-gray-100 dark:bg-gray-700 rounded-full">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                            placeholder={t('tutor.placeholder')}
                            className="w-full bg-transparent px-4 py-2 text-sm text-gray-800 dark:text-gray-200 focus:outline-none"
                            disabled={isLoading}
                        />
                        <button onClick={handleSend} disabled={isLoading} className="p-2 text-primary dark:text-secondary disabled:text-gray-400">
                            <SendIcon className="h-5 w-5"/>
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
};


export const PomodoroTimer: React.FC<{ t: (key: string) => string }> = ({ t }) => {
    const [duration, setDuration] = useState(25);
    const [minutes, setMinutes] = useState(duration);
    const [seconds, setSeconds] = useState(0);
    const [isActive, setIsActive] = useState(false);

    useEffect(() => {
        let interval: number | undefined;
        if (isActive) {
            interval = window.setInterval(() => {
                if (seconds === 0) {
                    if (minutes === 0) {
                        alert("Time's up! Take a break.");
                        setIsActive(false);
                        setMinutes(duration);
                        setSeconds(0);
                    } else {
                        setMinutes(minutes - 1);
                        setSeconds(59);
                    }
                } else {
                    setSeconds(seconds - 1);
                }
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [isActive, seconds, minutes, duration]);
    
    useEffect(() => {
        if (!isActive) {
            setMinutes(duration);
            setSeconds(0);
        }
    }, [duration, isActive]);

    const toggle = () => setIsActive(!isActive);
    const reset = () => {
        setIsActive(false);
        setMinutes(duration);
        setSeconds(0);
    };

    const handleDurationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseInt(e.target.value, 10);
        if (!isNaN(val) && val > 0 && val <= 120) {
            setDuration(val);
        } else if (e.target.value === '') {
            setDuration(1);
        }
    };

    return (
        <div className="bg-secondary-light dark:bg-secondary-dark p-6 rounded-xl text-center shadow-lg">
            <h3 className="text-xl font-bold text-secondary-dark dark:text-secondary-light mb-2">{t('dashboard.pomodoro')}</h3>
            <div className="text-6xl font-bold text-gray-800 dark:text-white my-4 flex justify-center items-baseline">
                {isActive ? (
                     <span>{String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}</span>
                ) : (
                    <>
                        <input
                            type="number"
                            value={duration}
                            onChange={handleDurationChange}
                            className="w-28 bg-transparent text-center focus:outline-none appearance-none"
                            aria-label="Pomodoro duration in minutes"
                        />
                        <span className="text-4xl">:00</span>
                    </>
                )}
            </div>
            <div className="space-x-4">
                <button onClick={toggle} className="px-6 py-2 bg-primary text-white rounded-full font-semibold">
                    {isActive ? 'Pause' : 'Start'}
                </button>
                <button onClick={reset} className="px-6 py-2 bg-gray-300 dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded-full font-semibold">
                    Reset
                </button>
            </div>
        </div>
    );
};

export const ChartContainer = ({ children }: { children: React.ReactNode }) => {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    if (!mounted) return null;
    return <>{children}</>;
};

// SVG Icons
export const BrainCircuitIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <path d="M12 5a3 3 0 1 0-5.993 1.003c.005.04.01.08.016.12"/><path d="M12 5a3 3 0 1 1 5.993 1.003c-.005.04-.01.08-.016.12"/><path d="M15 9.01c.005.04.01.08.016.12A3 3 0 1 1 12 5"/><path d="M9 9.01c-.005.04-.01.08-.016.12A3 3 0 1 0 12 5"/><path d="M12 19a3 3 0 1 0-5.993-1.003C6.002 17.93 6 17.89 6 17.85"/><path d="M12 19a3 3 0 1 1 5.993-1.003c-.005-.04-.01-.08-.016-.12"/><path d="M15 15.01c.005-.04.01-.08.016-.12A3 3 0 1 1 12 19"/><path d="M9 15.01c-.005-.04-.01-.08-.016-.12A3 3 0 1 0 12 19"/><path d="M14 9a1 1 0 1 0 2 0 1 1 0 0 0-2 0"/><path d="M8 9a1 1 0 1 0 2 0 1 1 0 0 0-2 0"/><path d="M14 15a1 1 0 1 0 2 0 1 1 0 0 0-2 0"/><path d="M8 15a1 1 0 1 0 2 0 1 1 0 0 0-2 0"/><path d="M12 5V2"/><path d="M12 19v3"/><path d="M12 12v-1"/><path d="M12 12h-1"/><path d="M12 12v1"/><path d="M12 12h1"/><path d="m14.5 10.5 1-1"/><path d="m9.5 10.5-1-1"/><path d="m14.5 13.5 1 1"/><path d="m9.5 13.5-1 1"/></svg>
);
export const LanguagesIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>
);
export const MessageSquareIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
);
export const XIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
);
export const SendIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
);
export const MenuIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
);
export const SettingsIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 0 2.82l-.15.1a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1 0-2.82l.15-.08a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
);
export const PlusIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M5 12h14"/><path d="M12 5v14"/></svg>
);
export const SunIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
);
export const MoonIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
);
export const CheckCircleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
);
export const CircleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/></svg>
);
export const TrashIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
);
export const HistoryIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M12 8v4l2 2"/></svg>
);
export const CornerUpLeftIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
);
export const FilePlusIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M12 9v6"/><path d="M9 12h6"/></svg>
);
export const EditIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
);
export const PrinterIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>
);
export const Volume2Icon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
);
export const VolumeXIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>
);
export const AlertCircleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
);

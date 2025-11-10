
export type Language = 'en' | 'bm';
export type Theme = 'light' | 'dark' | 'blue';
export type Page = 'Home' | 'Dashboard' | 'Schedule' | 'Notes' | 'Reminders' | 'AI Tutor' | 'Resources' | 'Progress' | 'Community' | 'Profile';

export interface UserProfile {
  name: string;
  avatar: string;
}

export interface Note {
  id: number;
  subject: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface Task {
  id: number;
  text: string;
  deadline: string;
  priority: 'High' | 'Medium' | 'Low';
  completed: boolean;
}

export interface ScheduleEvent {
  id: number;
  day: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  time: string;
  subject: string;
  location: string;
}

export interface StudyResource {
  id: number;
  subject: 'Mathematics' | 'Science' | 'Technology' | 'Languages';
  title: string;
  type: 'Video' | 'PDF' | 'Guide';
  link: string;
}

export interface CommunityPost {
    id: number;
    author: string;
    avatar: string;
    content: string;
    timestamp: string;
    replies: {
        id: number;
        author: string;
        avatar: string;
        content: string;
    }[];
}

export interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
  isSpeaking?: boolean;
}

export interface TutorChat {
  id: number;
  title: string;
  messages: ChatMessage[];
  timestamp: string;
}

export interface Translations {
  [key: string]: {
    [key: string]: string | { [key: string]: string };
  };
}
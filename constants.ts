import { Translations, Note, Task, ScheduleEvent, StudyResource, CommunityPost } from './types';

export const DUMMY_NOTES: Note[] = [];

export const DUMMY_TASKS: Task[] = [];

export const DUMMY_SCHEDULE: ScheduleEvent[] = [];

export const DUMMY_RESOURCES: StudyResource[] = [
    { id: 1, subject: 'Mathematics', title: 'Calculus Basics', type: 'Video', link: '#' },
    { id: 2, subject: 'Science', title: 'Periodic Table Explained', type: 'PDF', link: '#' },
    { id: 3, subject: 'Technology', title: 'Introduction to Python', type: 'Guide', link: '#' },
    { id: 4, subject: 'Languages', title: 'Advanced Grammar', type: 'Video', link: '#' },
];

export const DUMMY_POSTS: CommunityPost[] = [
    {
        id: 1,
        author: 'Alex',
        avatar: 'https://picsum.photos/seed/alex/40/40',
        content: 'I\'m struggling with differentiation in Calculus. Any tips?',
        timestamp: '2 hours ago',
        replies: [
            { id: 1, author: 'Brenda', avatar: 'https://picsum.photos/seed/brenda/40/40', content: 'Practice is key! Khan Academy has great videos on it.' }
        ]
    }
];

export const translations: Translations = {
  en: {
    appName: 'Edu AI',
    tagline: 'Your Personal Study Assistant',
    getStarted: 'Get Started',
    nav: {
      home: 'Home',
      dashboard: 'Dashboard',
      schedule: 'Schedule',
      notes: 'Notes',
      reminders: 'Reminders',
      ai_tutor: 'AI Tutor',
      resources: 'Resources',
      progress: 'Progress',
      community: 'Community',
      profile: 'Profile'
    },
    home: {
      welcome: "Welcome to Edu AI!",
      description: "Your smart companion for a more organized and effective study life. Let's achieve your academic goals together!",
    },
    dashboard: {
      greeting: "Hello, {name}!",
      motivation: "Today's Motivation",
      quote: "Believe you can and you're halfway there.",
      scheduleTitle: "Today's Schedule",
      tasksTitle: "Pending Tasks",
      shortcuts: "Quick Access",
      pomodoro: "Focus Timer",
      noSchedules: "No events scheduled for today. Time to plan!",
      noTasks: "No pending tasks. Great job!",
    },
    notes: {
      myNotes: "My Notes",
      addNote: "Add Note",
      summarize: "AI Summarize",
      generateQuiz: "Generate Quiz",
      generateFlashcards: "Generate Flashcards",
      summary: "AI Summary",
      quiz: "Generated Quiz",
      flashcards: "Generated Flashcards",
      newNoteTitle: "Create a New Note",
      title: "Title",
      subject: "Subject",
      content: "Content...",
      saveNote: "Save Note",
      noNotes: "You haven't created any notes yet. Tap 'Add Note' to start.",
      deleteNote: "Delete Note",
      confirmDelete: "Are you sure you want to delete this note?",
    },
    reminders: {
      myTasks: "My Tasks",
      addTask: "Add Task",
      newTaskTitle: "Add a New Task",
      taskDescription: "Task Description",
      deadline: "Deadline",
      priority: "Priority",
      saveTask: "Save Task",
      noTasks: "Your task list is empty. Click 'Add Task' to get organized.",
      deleteTask: "Delete Task",
      confirmDelete: "Are you sure you want to delete this task?",
    },
    schedule: {
        addEvent: "Add Event",
        newEventTitle: "Add New Schedule Event",
        subject: "Subject",
        day: "Day",
        time: "Time",
        location: "Location",
        saveEvent: "Save Event",
        noEvents: "Your schedule is empty. Use 'Add Event' to plan your week.",
        deleteEvent: "Delete Event",
        confirmDelete: "Are you sure you want to delete this event?",
    },
    tutor: {
      title: "AI Tutor",
      placeholder: "Ask me anything about your studies...",
      historyTitle: "Question History",
      clearHistory: "Clear History",
      noHistory: "Your questions will appear here."
    },
    profile: {
        title: "Profile & Settings",
        name: "Name",
        avatar: "Avatar",
        changeAvatar: "Change Avatar",
        saveProfile: "Save Profile",
        theme: "Theme",
        language: "Language",
        light: "Light",
        dark: "Dark",
        blue: "Blue"
    }
  },
  bm: {
    appName: 'Edu AI',
    tagline: 'Pembantu Belajar Peribadi Anda',
    getStarted: 'Mulakan',
    nav: {
      home: 'Utama',
      dashboard: 'Papan Pemuka',
      schedule: 'Jadual',
      notes: 'Nota',
      reminders: 'Peringatan',
      ai_tutor: 'Tutor AI',
      resources: 'Sumber',
      progress: 'Kemajuan',
      community: 'Komuniti',
      profile: 'Profil'
    },
    home: {
      welcome: "Selamat Datang ke Edu AI!",
      description: "Rakan pintar anda untuk kehidupan belajar yang lebih teratur dan berkesan. Jom capai matlamat akademik anda bersama!",
    },
    dashboard: {
      greeting: "Helo, {name}!",
      motivation: "Motivasi Hari Ini",
      quote: "Percaya anda boleh lakukannya dan anda sudah separuh jalan.",
      scheduleTitle: "Jadual Hari Ini",
      tasksTitle: "Tugasan Belum Selesai",
      shortcuts: "Akses Pantas",
      pomodoro: "Pemasa Fokus",
      noSchedules: "Tiada acara dijadualkan untuk hari ini. Masa untuk merancang!",
      noTasks: "Tiada tugasan yang belum selesai. Syabas!",
    },
    notes: {
      myNotes: "Nota Saya",
      addNote: "Tambah Nota",
      summarize: "Ringkasan AI",
      generateQuiz: "Jana Kuiz",
      generateFlashcards: "Jana Kad Imbas",
      summary: "Ringkasan AI",
      quiz: "Kuiz Dijana",
      flashcards: "Kad Imbas Dijana",
      newNoteTitle: "Cipta Nota Baharu",
      title: "Tajuk",
      subject: "Subjek",
      content: "Kandungan...",
      saveNote: "Simpan Nota",
      noNotes: "Anda belum mencipta sebarang nota. Ketik 'Tambah Nota' untuk bermula.",
      deleteNote: "Padam Nota",
      confirmDelete: "Anda pasti mahu memadam nota ini?",
    },
    reminders: {
      myTasks: "Tugasan Saya",
      addTask: "Tambah Tugasan",
      newTaskTitle: "Tambah Tugasan Baharu",
      taskDescription: "Penerangan Tugasan",
      deadline: "Tarikh Akhir",
      priority: "Keutamaan",
      saveTask: "Simpan Tugasan",
      noTasks: "Senarai tugasan anda kosong. Klik 'Tambah Tugasan' untuk mula.",
      deleteTask: "Padam Tugasan",
      confirmDelete: "Anda pasti mahu memadam tugasan ini?",
    },
    schedule: {
        addEvent: "Tambah Acara",
        newEventTitle: "Tambah Acara Jadual Baharu",
        subject: "Subjek",
        day: "Hari",
        time: "Masa",
        location: "Lokasi",
        saveEvent: "Simpan Acara",
        noEvents: "Jadual anda kosong. Guna 'Tambah Acara' untuk merancang minggu anda.",
        deleteEvent: "Padam Acara",
        confirmDelete: "Anda pasti mahu memadam acara ini?",
    },
    tutor: {
      title: "Tutor AI",
      placeholder: "Tanya saya apa sahaja tentang pelajaran anda...",
      historyTitle: "Sejarah Soalan",
      clearHistory: "Padam Sejarah",
      noHistory: "Soalan anda akan muncul di sini."
    },
    profile: {
        title: "Profil & Tetapan",
        name: "Nama",
        avatar: "Avatar",
        changeAvatar: "Tukar Avatar",
        saveProfile: "Simpan Profil",
        theme: "Tema",
        language: "Bahasa",
        light: "Cerah",
        dark: "Gelap",
        blue: "Biru"
    }
  }
};
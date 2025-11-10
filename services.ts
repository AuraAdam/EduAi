
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Language } from "./types";

// --- IMPORTANT ---
// This key is hardcoded for local development purposes ONLY.
// For a production application, this key should be secured on a server
// and not exposed in the client-side code.
const API_KEY = 'AIzaSyDPu9eQojljCJuMqwljlNj_90CB23QEht8';

if (!API_KEY) {
    throw new Error("API_KEY is missing. Please add your Gemini API key.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const MODELS = {
  text: 'gemini-2.5-flash',
  json: 'gemini-2.5-pro',
};

const handleApiError = (error: unknown, task: string) => {
    console.error(`Error in AI task "${task}":`, error);
    const message = error instanceof Error ? error.message : "An unknown error occurred.";
    // Re-throw to be caught by the component's try/catch block
    throw new Error(message);
};

export const generateResponse = async (prompt: string, language: Language): Promise<string> => {
  try {
    const systemInstruction = language === 'bm'
      ? "Anda adalah pembantu belajar AI yang mesra, sabar dan membantu bernama Edu AI. Jawab soalan pelajar dalam Bahasa Melayu."
      : "You are a friendly, patient, and helpful AI study assistant named Edu AI. Answer the student's question in English.";
    
    const response = await ai.models.generateContent({
        model: MODELS.text,
        contents: prompt,
        config: {
            systemInstruction,
        }
    });
    return response.text;
  } catch (error) {
    handleApiError(error, 'generate');
    return ''; // Should not be reached due to throw
  }
};

export const summarizeText = async (text: string, language: Language): Promise<string> => {
  try {
    const systemInstruction = language === 'bm'
      ? "Anda adalah pembantu AI yang mahir dalam meringkaskan teks akademik untuk pelajar. Fokus pada poin utama dan konsep penting."
      : "You are an expert AI assistant specializing in summarizing academic texts for students. Focus on the main points and key concepts.";
    const userPrompt = language === 'bm'
      ? `Ringkaskan teks berikut ke dalam senarai poin-poin penting. Gunakan format Markdown:\n\n---\n${text}\n---`
      : `Summarize the following text into a list of key bullet points. Use Markdown for formatting:\n\n---\n${text}\n---`;
    
    const response = await ai.models.generateContent({
        model: MODELS.text,
        contents: userPrompt,
        config: {
            systemInstruction,
        }
    });
    return response.text;
  } catch (error) {
    handleApiError(error, 'summarize');
    return '';
  }
};

export const generateQuiz = async (text: string, language: Language, count: number): Promise<string> => {
  try {
    const systemInstruction = language === 'bm'
        ? "Anda adalah penjana kuiz AI. Cipta soalan aneka pilihan yang mencabar tetapi adil berdasarkan teks yang diberikan. Pastikan hanya ada satu jawapan yang betul. Output mesti dalam format JSON yang sah."
        : "You are an AI quiz generator. Create challenging but fair multiple-choice questions based on the provided text. Ensure there is only one correct answer. The output must be valid JSON.";
    const userPrompt = language === 'bm'
        ? `Berdasarkan teks berikut, jana ${count} soalan kuiz aneka pilihan. Setiap soalan mesti mempunyai 4 pilihan jawapan.\n\n---\n${text}\n---`
        : `Based on the following text, generate ${count} multiple-choice quiz questions. Each question must have 4 options.\n\n---\n${text}\n---`;
    
    const response = await ai.models.generateContent({
        model: MODELS.json,
        contents: userPrompt,
        config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING, description: "The quiz question." },
                  options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "An array of 4 possible answers." },
                  answer: { type: Type.STRING, description: "The correct answer, which must be one of the options." }
                },
                required: ['question', 'options', 'answer']
              }
            }
        }
    });
    return response.text;
  } catch (error) {
    handleApiError(error, 'quiz');
    return '';
  }
};

export const generateFlashcards = async (text: string, language: Language, count: number): Promise<string> => {
  try {
    const systemInstruction = language === 'bm'
        ? "Anda adalah pembantu AI yang cemerlang dalam mengenal pasti konsep utama daripada teks dan mencipta kad imbas untuk belajar. Output mesti dalam format JSON yang sah."
        : "You are an AI assistant that excels at identifying key concepts from a text and creating flashcards for studying. The output must be valid JSON.";
    const userPrompt = language === 'bm'
        ? `Berdasarkan teks berikut, jana ${count} kad imbas. Setiap kad imbas harus mempunyai 'istilah' (term) dan 'definisi' (definition).\n\n---\n${text}\n---`
        : `Based on the following text, generate ${count} flashcards. Each flashcard should have a 'term' and a 'definition'.\n\n---\n${text}\n---`;
    
    const response = await ai.models.generateContent({
        model: MODELS.json,
        contents: userPrompt,
        config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING, description: 'The key term or concept.' },
                  definition: { type: Type.STRING, description: 'The definition or explanation of the term. Keep it concise.' }
                },
                required: ['term', 'definition']
              }
            }
        }
    });
    return response.text;
  } catch (error) {
    handleApiError(error, 'flashcards');
    return '';
  }
};

export const generateSpeech = async (text: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
        throw new Error("No audio data returned from API.");
    }
    return base64Audio;
  } catch (error) {
    handleApiError(error, 'tts');
    return '';
  }
};

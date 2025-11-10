
import { GoogleGenAI, Type, Modality } from "@google/genai";

const MODELS = {
  text: 'gemini-2.5-flash',
  json: 'gemini-2.5-pro',
};

const friendlyError = "I'm sorry, I can't process your request right now. It seems I'm missing my connection key (the API key). If you're setting up this application, please ensure the API_KEY is correctly configured in your project's deployment environment settings. I can't function without it!";

// This handler function will be executed by Netlify.
export const handler = async (event) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return { 
        statusCode: 405, 
        body: JSON.stringify({ error: 'Method Not Allowed' }) 
    };
  }

  try {
    const { task, payload } = JSON.parse(event.body);

    // Handle status check separately, as it doesn't require a valid key to run
    if (task === 'status_check') {
      if (process.env.API_KEY) {
        return {
          statusCode: 200,
          body: JSON.stringify({ data: { status: 'ok' } }),
        };
      } else {
        return {
          statusCode: 200, // Return 200 so the client can parse the status gracefully
          body: JSON.stringify({
            data: {
              status: 'unconfigured',
              message: friendlyError
            }
          }),
        };
      }
    }

    // All other tasks require the API key.
    const API_KEY = process.env.API_KEY;
    if (!API_KEY) {
      console.error("API_KEY environment variable not set.");
      return {
        statusCode: 500,
        body: JSON.stringify({ error: friendlyError }),
      };
    }
    
    const ai = new GoogleGenAI({ apiKey: API_KEY });
    let resultText;

    switch (task) {
      case 'generate': {
        const { prompt, language } = payload;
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
        resultText = response.text;
        break;
      }

      case 'summarize': {
        const { text, language } = payload;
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
        resultText = response.text;
        break;
      }
      
      case 'quiz': {
        const { text, language, count = 3 } = payload;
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
        resultText = response.text;
        break;
      }
      
      case 'flashcards': {
        const { text, language, count = 5 } = payload;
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
        resultText = response.text;
        break;
      }

      case 'tts': {
        const { text } = payload;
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
        resultText = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        break;
      }

      default:
        return {
          statusCode: 400,
          body: JSON.stringify({ error: 'Invalid task specified' }),
        };
    }
    
    return {
      statusCode: 200,
      body: JSON.stringify({ data: resultText || '' }),
    };

  } catch (error) {
    console.error('Error in Netlify function:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message || 'An internal server error occurred.' }),
    };
  }
};

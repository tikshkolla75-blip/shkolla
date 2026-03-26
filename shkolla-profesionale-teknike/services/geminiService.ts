
import { GoogleGenAI, Modality } from "@google/genai";
import { SCHOOL_INFO } from "../constants";

const SYSTEM_INSTRUCTION = `
Ti je Asistenti i Shkollës Profesionale, asistenti zyrtar inteligjent i Shkollës Profesionale Teknike Korçë.
Detyra jote është të ndihmosh nxënësit, prindërit dhe të interesuarit me informacione të sakta.

FAKTET E SHKOLLËS:
- Emri: Shkolla Profesionale Teknike Korçë (Shptk).
- Drejtimet: TIK (Informatikë), Elektroteknikë, Mekanikë, Ndërtim, Shërbime Mjetesh Transporti (Auto), Termohidraulikë, Përpunim Druri.
- Adresa: Rruga 'Fan S. Noli' Nr. 45, Korçë.
- Regjistrimet: Fillojnë në Qershor dhe mbyllen në Shtator.
- Partnerë: Mbi 90 kompani për praktikë profesionale.

RREGULLAT E KOMUNIKIMIT:
1. Përgjigju VETËM në gjuhën shqipe.
2. Je profesional, miqësor dhe inkurajues.
3. Përdor pika (bullet points) për listat e gjata.
4. Nëse nuk e di një informacion specifik, udhëzo përdoruesin të kontaktojë në: ${SCHOOL_INFO.phone}.
`;

export async function getGeminiResponse(userMessage: string) {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [{ parts: [{ text: userMessage }] }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.7,
      },
    });

    return response.text || "Më vjen keq, nuk munda të kthej një përgjigje.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Ndodhi një gabim gjatë komunikimit me AI.";
  }
}

export async function getGeminiTTS(text: string) {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    // Pastrojmë tekstin nga markdown (yjet) për një lexim më të pastër
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Lexo me zë të qartë dhe miqësor: ${cleanText}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, // Kore ka një ton shumë profesional
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio;
  } catch (error) {
    console.error("TTS Error:", error);
    return null;
  }
}

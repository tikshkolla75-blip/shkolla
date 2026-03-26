
import React, { useState, useRef, useEffect } from 'react';
import { getGeminiResponse, getGeminiTTS } from '../services/geminiService';

interface Message {
  role: 'bot' | 'user';
  text: string;
  time: string;
  hasAudio?: boolean;
}

const Chatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSiriEnabled, setIsSiriEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'bot', 
      text: "Përshëndetje! Unë jam **Asistenti i Shkollës Profesionale**. Gati për të ndërtuar të ardhmen tënde? 🚀\n\nMund të më pyesni për drejtimet, regjistrimin ose orarin mësimor.", 
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen, isSpeaking]);

  // Inicializimi i Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'sq-AL';

      recognition.onstart = () => {
        setIsListening(true);
        setInterimText('');
        setErrorMsg(null);
      };

      recognition.onresult = (event: any) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          currentTranscript += event.results[i][0].transcript;
        }
        setInterimText(currentTranscript);

        if (event.results[0].isFinal) {
          const finalResult = event.results[0][0].transcript;
          if (finalResult.trim()) {
            recognition.stop();
            setTimeout(() => handleSend(finalResult), 300);
          }
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech Recognition Error:", event.error);
        setIsListening(false);
        
        let msg = "Ndodhi një gabim me mikrofonin.";
        if (event.error === 'not-allowed') {
          msg = "⚠️ Aksesi u refuzua. Duhet të përdorni HTTPS ose Localhost për mikrofonin.";
        } else if (event.error === 'no-speech') {
          msg = "Nuk u dëgjua asnjë zë. Provo përsëri.";
        }
        
        setMessages(prev => [...prev, { 
          role: 'bot', 
          text: msg, 
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
        }]);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  const stopSpeaking = () => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
        currentSourceRef.current = null;
      } catch (e) {}
    }
    setIsSpeaking(false);
  };

  const decodeBase64 = (base64: string) => {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) { bytes[i] = binaryString.charCodeAt(i); }
    return bytes;
  };

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number) => {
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
  };

  const playBotVoice = async (text: string) => {
    if (!isSiriEnabled) return;
    try {
      initAudioContext();
      const base64Audio = await getGeminiTTS(text);
      if (!base64Audio || !audioContextRef.current) return;
      const buffer = await decodeAudioData(decodeBase64(base64Audio), audioContextRef.current, 24000, 1);
      
      stopSpeaking();

      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => setIsSpeaking(false);
      setIsSpeaking(true);
      source.start();
      currentSourceRef.current = source;
    } catch (err) { setIsSpeaking(false); }
  };

  const handleSend = async (forcedText?: string) => {
    const text = (forcedText || input).trim();
    if (!text || isLoading) return;
    
    stopSpeaking();
    initAudioContext();
    
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages(prev => [...prev, { role: 'user', text, time: currentTime }]);
    setInput('');
    setIsLoading(true);
    
    try {
      const response = await getGeminiResponse(text);
      setMessages(prev => [...prev, { role: 'bot', text: response, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), hasAudio: isSiriEnabled }]);
      if (isSiriEnabled) await playBotVoice(response);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'bot', text: "Ndodhi një gabim.", time: "" }]);
    } finally {
      setIsLoading(false);
      setInterimText('');
    }
  };

  const toggleListening = async () => {
    if (isSpeaking) stopSpeaking();
    if (isLoading) return;

    initAudioContext();

    if (recognitionRef.current) {
      if (isListening) {
        recognitionRef.current.stop();
      } else {
        try {
          // Check for insecure origin
          if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
             setMessages(prev => [...prev, { 
               role: 'bot', 
               text: "⚠️ **Kujdes:** Browser-i yt e bllokon mikrofonin në lidhje jo-HTTPS. Provo ta hapësh nga 'localhost' ose një server i sigurt.", 
               time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
             }]);
             return;
          }

          recognitionRef.current.start();
          if (navigator.vibrate) navigator.vibrate(40);
        } catch (err: any) {
          console.error("Start error:", err);
          setMessages(prev => [...prev, { 
            role: 'bot', 
            text: "⚠️ Nuk munda të nisja mikrofonin. Kontrollo lejet e browser-it.", 
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
          }]);
        }
      }
    } else {
      setMessages(prev => [...prev, { 
        role: 'bot', 
        text: "⚠️ Browser-i juaj nuk mbështet teknologjinë 'SpeechRecognition'.", 
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      }]);
    }
  };

  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => (
      <span key={i} className="block mb-1.5 last:mb-0">
        {line.split(/(\*\*.*?\*\*)/g).map((part, j) => (
          part.startsWith('**') && part.endsWith('**') 
            ? <strong key={j} className="text-red-500 font-bold">{part.slice(2, -2)}</strong> 
            : part
        ))}
      </span>
    ));
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100] font-sans flex flex-col items-end">
      {isOpen && (
        <div className="w-[calc(100vw-32px)] sm:w-[420px] h-[550px] sm:h-[650px] bg-zinc-950/90 backdrop-blur-2xl border border-white/10 rounded-[45px] shadow-2xl flex flex-col overflow-hidden mb-6 relative animate-in zoom-in-95 slide-in-from-bottom-10 duration-500">
          
          {/* iOS Style Header */}
          <div className="px-8 py-6 flex items-center justify-between relative z-30">
            <div className="flex items-center gap-3">
              <div className={`w-2.5 h-2.5 rounded-full ${isListening ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`}></div>
              <span className="text-[11px] text-zinc-400 font-black uppercase tracking-[0.2em]">
                {isListening ? 'Siri po dëgjon' : 'Asistenti i Shkollës Profesionale'}
              </span>
            </div>
            <button onClick={() => setIsOpen(false)} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-500 hover:text-white transition-all">
              <i className="fas fa-times text-sm"></i>
            </button>
          </div>

          {/* Chat History */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-6 no-scrollbar">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} w-full animate-in slide-in-from-bottom-4 duration-500`}>
                <div className={`max-w-[85%] px-6 py-4 rounded-[28px] text-[15px] leading-relaxed shadow-lg ${
                  m.role === 'user' 
                    ? 'bg-white text-black font-medium rounded-tr-none' 
                    : 'bg-zinc-900/50 backdrop-blur-md text-zinc-100 rounded-tl-none border border-white/5'
                }`}>
                  {formatText(m.text)}
                </div>
                <span className="text-[9px] text-zinc-600 font-bold mt-2 px-2 uppercase tracking-widest">{m.time}</span>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-zinc-900/50 px-6 py-4 rounded-[22px] rounded-tl-none border border-white/10 flex gap-1.5 animate-pulse">
                  <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full"></div>
                  <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full"></div>
                  <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full"></div>
                </div>
              </div>
            )}
          </div>

          {/* Siri Orb Overlay - Përmirësuar për Mobile */}
          {isListening && (
            <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-2xl flex flex-col items-center justify-center p-10 text-center animate-in fade-in duration-300">
              <div className="flex-1 flex flex-col items-center justify-center w-full">
                <div className="mb-8 min-h-[80px] w-full flex items-center justify-center">
                  <h4 className="text-white text-xl md:text-2xl font-semibold tracking-tight leading-snug animate-pulse">
                    {interimText || "Si mund t'ju ndihmoj?"}
                  </h4>
                </div>

                <div className="siri-orb-container" onClick={toggleListening}>
                   <div className="siri-orb">
                     <div className="siri-orb-layer siri-orb-blue"></div>
                     <div className="siri-orb-layer siri-orb-purple"></div>
                     <div className="siri-orb-layer siri-orb-red"></div>
                   </div>
                   <div className="absolute -inset-4 bg-white/5 rounded-full blur-2xl animate-pulse"></div>
                </div>
              </div>

              <div className="pb-12 space-y-4">
                <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.3em]">Prek sferën për të ndaluar</p>
                <button 
                  onClick={() => setIsListening(false)}
                  className="px-6 py-2 bg-white/5 border border-white/10 rounded-full text-zinc-400 text-[10px] font-bold uppercase tracking-widest hover:text-white transition-all"
                >
                  Anulo
                </button>
              </div>
            </div>
          )}

          {/* Input Area */}
          <div className="p-8 pt-0 bg-transparent relative z-10">
            <div className="flex gap-4 items-center">
              <button 
                onClick={toggleListening}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-all relative ${
                  isSpeaking ? 'bg-red-600/20 text-red-500 scale-110 shadow-[0_0_20px_rgba(220,38,38,0.3)]' : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/5'
                }`}
              >
                <i className={`fas fa-microphone text-xl ${isSpeaking ? 'animate-pulse' : ''}`}></i>
              </button>

              <div className="flex-1 flex gap-2 bg-zinc-900/80 p-1.5 rounded-full border border-white/5 transition-all focus-within:border-white/20 shadow-inner">
                <input 
                  type="text" 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Shkruaj ose fol..."
                  className="flex-1 bg-transparent px-5 py-3 text-[14px] outline-none text-white font-medium"
                />
                <button 
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isLoading}
                  className="w-11 h-11 bg-white text-black rounded-full flex items-center justify-center transition-all active:scale-90 disabled:opacity-10 shadow-lg"
                >
                  <i className="fas fa-arrow-up text-sm"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Launcher Button */}
      <button 
        onClick={() => { setIsOpen(!isOpen); initAudioContext(); }}
        className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-700 transform hover:scale-110 active:scale-90 border border-white/10 shadow-2xl relative overflow-hidden group ${
          isOpen ? 'bg-zinc-900 text-white' : 'bg-black/80 text-white'
        }`}
      >
        {!isOpen && (
          <div className="absolute inset-0 bg-gradient-to-tr from-purple-600/20 via-blue-600/20 to-red-600/20 animate-pulse"></div>
        )}
        <i className={`fas ${isOpen ? 'fa-times text-2xl' : 'fa-robot text-3xl'} relative z-10 ${isSpeaking ? 'animate-bounce' : ''}`}></i>
      </button>

      <style dangerouslySetInnerHTML={{ __html: `
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        
        .siri-orb-container {
          position: relative;
          width: 160px;
          height: 160px;
          cursor: pointer;
          transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .siri-orb-container:active { transform: scale(0.9); }

        .siri-orb {
          position: relative;
          width: 100%;
          height: 100%;
          background: #000;
          border-radius: 50%;
          filter: blur(8px);
          overflow: hidden;
          animation: orb-pulse 2s infinite ease-in-out;
          box-shadow: 0 0 40px rgba(255,255,255,0.1);
        }

        .siri-orb-layer {
          position: absolute;
          width: 250%;
          height: 250%;
          top: -75%;
          left: -75%;
          border-radius: 40%;
          opacity: 0.8;
          animation: orb-rotate 4s infinite linear;
        }

        .siri-orb-blue {
          background: radial-gradient(circle, #22c1c3 0%, #2d99ff 100%);
          animation-duration: 4s;
          mix-blend-mode: screen;
        }
        .siri-orb-purple {
          background: radial-gradient(circle, #833ab4 0%, #fd1d1d 100%);
          animation-duration: 6s;
          animation-direction: reverse;
          mix-blend-mode: screen;
        }
        .siri-orb-red {
          background: radial-gradient(circle, #ff004c 0%, #ff8c00 100%);
          animation-duration: 8s;
          mix-blend-mode: screen;
        }

        @keyframes orb-rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes orb-pulse {
          0%, 100% { transform: scale(1); filter: blur(8px); }
          50% { transform: scale(1.1); filter: blur(12px); }
        }
      ` }} />
    </div>
  );
};

export default Chatbot;

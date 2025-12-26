'use client';

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Send, Loader2, Mic, MicOff } from "lucide-react";
import Navbar from "../components/Navbar";
import Orb from "./Orb";

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1">
      <style>{`
        @keyframes typing-bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-8px); }
        }
        .typing-dot {
          animation: typing-bounce 1.4s infinite;
        }
        .typing-dot:nth-child(2) { animation-delay: 0.2s; }
        .typing-dot:nth-child(3) { animation-delay: 0.4s; }
      `}</style>
      <span className="typing-dot w-2 h-2 bg-blue-400 rounded-full"></span>
      <span className="typing-dot w-2 h-2 bg-blue-400 rounded-full"></span>
      <span className="typing-dot w-2 h-2 bg-blue-400 rounded-full"></span>
    </div>
  );
}

interface OrbWrapperProps {
  speaking: boolean;
}

function OrbWrapper({ speaking }: OrbWrapperProps) {
  return (
    <div style={{ width: "100%", height: "400px", position: "relative" }}>
      <Orb
        hoverIntensity={0.5}
        rotateOnHover={true}
        hue={0}
        forceHoverState={speaking}
      />
    </div>
  );
}

function TTS({ text, onStart, onEnd }: { text: string; onStart: () => void; onEnd: () => void; }) {
  const lastSpokenRef = useRef("");

  useEffect(() => {
    if (!text || text === lastSpokenRef.current) return;
    lastSpokenRef.current = text;

    const synth = window.speechSynthesis;
    if (synth.speaking) synth.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    utter.onstart = onStart;
    utter.onend = onEnd;

    synth.speak(utter);
  }, [text, onStart, onEnd]);

  return null;
}

export default function AccountPage() {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [conversationId, setConversationId] = useState("default-session");
  const [userId, setUserId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [speaking, setSpeaking] = useState(false);
  const [speakText, setSpeakText] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    async function fetchMessages() {
      try {
        const token = localStorage.getItem("token");
        const user = localStorage.getItem("user");
        if (!token || !user) return;
        const userData = JSON.parse(user);
        setUserId(userData.user_id);

        const res = await fetch(`${API_URL}/chat`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data) && data.length > 0) {
            const msgs = data[0].messages.map((msg: any) => ({
              id: msg.messageId || Date.now(),
              role: msg.role,
              content: msg.content,
            }));
            setMessages(msgs);
          }
        }
      } catch (err) {
        console.error("Failed to fetch messages:", err);
      }
    }
    fetchMessages();
  }, [API_URL]);

  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef<string>("");
  const [listening, setListening] = useState(false);

  useEffect(() => {
    if (!("webkitSpeechRecognition" in window)) return;
    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) transcriptRef.current += event.results[i][0].transcript + " ";
      }
    };

    recognition.onend = () => {
      setListening(false);
      const finalText = transcriptRef.current.trim();
      transcriptRef.current = "";
      if (finalText) setInput(finalText);
    };

    recognitionRef.current = recognition;
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (listening) recognitionRef.current.stop();
    else {
      transcriptRef.current = "";
      recognitionRef.current.start();
      setListening(true);
    }
  };

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || isLoading || !API_URL) return;

    const content = input;
    setInput("");
    setIsLoading(true);

    const userMsg = { id: Date.now(), role: "user", content };
    const botId = Date.now() + 1;

    setMessages((p) => [...p, userMsg, { id: botId, role: "assistant", content: "__TYPING__" }]);

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: content, conversationId, user_id: userId }),
      });

      const data = await res.json();
      setSpeakText(data.answer);

      setMessages((p) =>
        p.map((m) => (m.id === botId ? { ...m, content: data.answer } : m))
      );
    } catch {
      setMessages((p) =>
        p.map((m) => (m.id === botId ? { ...m, content: "Server error." } : m))
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-screen bg-[#0f0f0f] text-white">
      <Navbar />
      <div className="h-20" />

      <div className="flex flex-1">
        
        <div className="w-1/3 flex-shrink-0 flex flex-col items-center justify-center bg-[#0f0f0f] sticky top-20 h-[calc(100vh-5rem)] z-10">
          <h1 className="text-2xl font-bold text-white mb-4">Talio AI Assistant</h1>
          <OrbWrapper speaking={speaking} />
        </div>

        <div className="flex-1 flex flex-col bg-[#0f0f0f]">
          <div className="flex-1 overflow-y-auto p-4 bg-[#0f0f0f]">
            {messages.map((msg) => (
              <div key={msg.id} className={`mb-2 flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[70%] bg-zinc-800 p-3 rounded-xl text-white">
                  {msg.content === "__TYPING__" ? <TypingIndicator /> : msg.content}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} /> 
          </div>

          <form onSubmit={sendMessage} className="sticky bottom-0 p-4 flex gap-2 bg-[#0f0f0f] border-t border-zinc-800">
            <input
              className="flex-1 bg-blue-800/30 rounded-xl px-4 py-3 text-white placeholder-zinc-500"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message..."
            />
            <button type="button" onClick={toggleListening} className="p-2 bg-blue-600 rounded-lg hover:bg-blue-700 transition">
              {listening ? <MicOff /> : <Mic />}
            </button>
            <button type="submit" className="p-2 bg-blue-600 rounded-lg hover:bg-blue-700 transition">
              {isLoading ? <Loader2 className="animate-spin" /> : <Send />}
            </button>
          </form>
        </div>
      </div>

      <TTS text={speakText} onStart={() => setSpeaking(true)} onEnd={() => setSpeaking(false)} />
    </div>
  );
}

"use client";
import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Bot, User, Loader2, Sparkles } from 'lucide-react';
import { Logo } from './brand/Logo';

interface AIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchContext: {
    homeTeam: string;
    awayTeam: string;
    prediction: string;
    probability: string;
  };
}

export function AIChatModal({ isOpen, onClose, matchContext }: AIChatModalProps) {
  const [messages, setMessages] = useState([
    { 
      role: 'assistant', 
      content: matchContext 
        ? `¡Hola! Soy tu asistente Greenbet AI. Analizando el duelo **${matchContext.homeTeam} vs ${matchContext.awayTeam}**, nuestro modelo XGBoost otorga una probabilidad de ${matchContext.probability} para ${matchContext.prediction}. ¿Qué datos específicos de H2H o estadísticas de nuestra DB te gustaría profundizar?`
        : "¡Hola! Soy tu asistente Greenbet AI. ¿En qué puedo ayudarte hoy?"
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  if (!isOpen || !matchContext) return null;

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, { role: 'user', content: userMsg }],
          matchContext
        }),
      });
      
      const data = await response.json();
      setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'assistant', content: "Lo siento, no puedo procesar tu solicitud en este momento." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg-base/95 backdrop-blur-md p-0 sm:p-4">
      <div className="bg-bg-surface border-0 sm:border border-greenbet-primary/20 w-full h-full sm:h-[80vh] sm:max-w-2xl sm:rounded-sm shadow-[0_0_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden animate-fade-in relative">
        
        {/* Decorative elements */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-greenbet-primary to-transparent opacity-50" />
        
        {/* Header */}
        <div className="bg-bg-elevated px-4 py-4 sm:px-6 sm:py-5 flex justify-between items-center border-b border-border-default">
          <div className="flex items-center gap-3 sm:gap-4">
            <Logo variant="mark" size="sm" glow={false} />
            <div>
              <h3 className="font-display text-xs sm:text-sm text-greenbet-primary tracking-widest">GREENBET AI INTELLIGENCE</h3>
              <p className="text-[9px] sm:text-[10px] font-mono text-text-tertiary uppercase tracking-tighter">{matchContext.homeTeam} VS {matchContext.awayTeam}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-tertiary hover:text-greenbet-primary transition-colors p-2">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-6 bg-[radial-gradient(circle_at_50%_50%,rgba(0,224,90,0.02),transparent)] custom-scrollbar">
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 sm:gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-sm flex items-center justify-center shrink-0 border ${msg.role === 'user' ? 'bg-bg-elevated border-border-default' : 'bg-greenbet-primary/10 border-greenbet-primary/30 text-greenbet-primary'}`}>
                {msg.role === 'user' ? <User className="w-4 h-4 sm:w-5 sm:h-5"/> : <Sparkles className="w-4 h-4 sm:w-5 sm:h-5"/>}
              </div>
              <div className={`max-w-[85%] sm:max-w-[80%] px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm leading-relaxed border transition-all ${
                msg.role === 'user' 
                  ? 'bg-bg-muted/50 text-text-primary rounded-sm border-border-subtle' 
                  : 'bg-greenbet-primary/5 text-text-secondary rounded-sm border-greenbet-primary/10'
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex gap-3 sm:gap-4">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-sm bg-greenbet-primary/10 border border-greenbet-primary/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-greenbet-primary"/>
              </div>
              <div className="bg-greenbet-primary/5 rounded-sm px-4 py-3 sm:px-5 sm:py-4 border border-greenbet-primary/10 flex items-center gap-2 sm:gap-3">
                <Loader2 className="w-3.5 h-3.5 text-greenbet-primary animate-spin" />
                <span className="text-[10px] sm:text-[11px] font-mono text-greenbet-primary uppercase tracking-widest">Analizando registros de DB...</span>
              </div>
            </div>
          )}
          <div ref={endOfMessagesRef} />
        </div>

        {/* Input Area */}
        <form onSubmit={sendMessage} className="p-4 sm:p-6 bg-bg-elevated border-t border-border-default">
          <div className="flex gap-2 sm:gap-3">
            <div className="flex-1 relative group">
              <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Pregunta sobre ${matchContext.homeTeam}...`} 
                className="w-full bg-bg-base border border-border-default rounded-sm px-4 py-3 sm:px-5 sm:py-4 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-greenbet-primary/50 transition-all placeholder:text-text-tertiary"
              />
              <div className="absolute inset-0 rounded-sm pointer-events-none group-focus-within:ring-1 group-focus-within:ring-greenbet-primary/20" />
            </div>
            <button 
              type="submit" 
              disabled={!input.trim() || isLoading}
              className="bg-greenbet-primary hover:bg-greenbet-secondary disabled:opacity-30 text-black px-4 sm:px-6 rounded-sm transition-all flex items-center justify-center shadow-[0_0_15px_rgba(0,224,90,0.2)] font-bold active:scale-95"
            >
              <Send className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
          <p className="text-[8px] sm:text-[9px] text-text-tertiary mt-3 sm:mt-4 text-center uppercase tracking-widest font-mono">
            Powered by GreenBet AI Neural Engine v3.2
          </p>
        </form>
      </div>
    </div>
  );
}

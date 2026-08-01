"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, User as UserIcon, AlertCircle, ShieldCheck } from 'lucide-react';
import { Logo } from '../../components/brand/Logo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('username', username);
      formData.append('password', password);

      const res = await fetch('http://localhost:8000/api/auth/login', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('token', data.access_token);
        const payload = JSON.parse(atob(data.access_token.split('.')[1]));
        if (payload.role === 'admin') {
          router.push('/admin');
        } else {
          router.push('/');
        }
      } else {
        const data = await res.json();
        const errorMsg = typeof data.detail === 'string' ? data.detail : (Array.isArray(data.detail) ? data.detail[0]?.msg : JSON.stringify(data.detail));
        setError(errorMsg || 'Error al iniciar sesión');
      }
    } catch (err) {
      setError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-base flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-greenbet-primary/5 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="max-w-md w-full bg-bg-surface border border-border-default rounded-sm shadow-2xl overflow-hidden relative z-10 animate-fade-in">
        {/* Accent line */}
        <div className="absolute top-0 left-0 w-full h-1 bg-greenbet-primary" />
        
        <div className="p-10 text-center border-b border-border-default bg-bg-elevated/30">
          <Logo variant="full" size="md" className="justify-center mb-8" />
          <div className="flex items-center justify-center gap-2 text-text-tertiary">
             <ShieldCheck size={14} className="text-greenbet-primary/60" />
             <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em]">SISTEMA DE ACCESO SEGURO</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="p-10 space-y-6">
          {error && (
            <div className="bg-color-danger/10 border border-color-danger/20 text-color-danger p-4 rounded-sm flex items-center gap-3 text-[11px] font-bold uppercase font-mono tracking-tighter">
              <AlertCircle className="w-5 h-5 shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] font-display font-bold text-greenbet-primary uppercase tracking-widest ml-1">Usuario</label>
            <div className="relative group">
              <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary group-focus-within:text-greenbet-primary transition-colors" />
              <Input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="pl-12"
                placeholder="USERNAME"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-display font-bold text-greenbet-primary uppercase tracking-widest ml-1">Contraseña</label>
            <div className="relative group">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary group-focus-within:text-greenbet-primary transition-colors" />
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pl-12"
                placeholder="••••••••"
              />
            </div>
          </div>

          <Button
            type="submit"
            loading={loading}
            className="w-full mt-6"
            size="lg"
          >
            INICIAR SESIÓN
          </Button>
        </form>

        <div className="p-6 bg-bg-elevated/50 border-t border-border-default text-center">
          <p className="text-[9px] text-text-tertiary font-bold uppercase tracking-[0.2em]">
            Copyright © 2026 GreenBet AI · Neural Network Solutions
          </p>
        </div>
      </div>
    </div>
  );
}

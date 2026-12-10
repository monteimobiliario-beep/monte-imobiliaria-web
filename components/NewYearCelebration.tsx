import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, PartyPopper, Calendar, Clock } from 'lucide-react';

export type SeasonalPhase = 'countdown' | 'welcome' | 'normal';

export interface NewYearState {
  phase: SeasonalPhase;
  currentYear: number;
  targetYear: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  decemberProgress: number;
}

export function computeNewYearState(now: Date = new Date()): NewYearState {
  const month = now.getMonth(); // 0 = Jan, 1 = Feb, ..., 11 = Dec
  const currentYear = now.getFullYear();

  if (month === 11) {
    // Dezembro (1 de Dezembro a 31 de Dezembro) -> Contagem regressiva
    const targetYear = currentYear + 1;
    const decStart = new Date(currentYear, 11, 1, 0, 0, 0, 0).getTime();
    const targetTime = new Date(targetYear, 0, 1, 0, 0, 0, 0).getTime();
    const nowTime = now.getTime();
    const diff = Math.max(0, targetTime - nowTime);

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const decSpan = Math.max(1, targetTime - decStart);
    const decemberProgress = Math.min(100, Math.max(0, ((nowTime - decStart) / decSpan) * 100));

    return {
      phase: 'countdown',
      currentYear,
      targetYear,
      days,
      hours,
      minutes,
      seconds,
      decemberProgress,
    };
  }

  if (month === 0) {
    // Janeiro (mês 1) -> Boas-vindas ao Ano Novo
    return {
      phase: 'welcome',
      currentYear,
      targetYear: currentYear,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      decemberProgress: 100,
    };
  }

  // Fevereiro (segundo mês, month === 1) até Novembro (month === 10) -> Estado normal
  return {
    phase: 'normal',
    currentYear,
    targetYear: currentYear + 1,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    decemberProgress: 0,
  };
}

export function useCurrentYear(): number {
  const [year, setYear] = useState<number>(() => new Date().getFullYear());

  useEffect(() => {
    const syncYear = () => {
      const y = new Date().getFullYear();
      setYear((prev) => (prev === y ? prev : y));
    };
    const timer = setInterval(syncYear, 30000);
    window.addEventListener('focus', syncYear);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', syncYear);
    };
  }, []);

  return year;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

const SPARKLE_PARTICLES = [
  { id: 1, left: '6%', top: '18%', size: 6, delay: 0, duration: 3.4 },
  { id: 2, left: '14%', top: '76%', size: 4, delay: 0.8, duration: 4.1 },
  { id: 3, left: '24%', top: '28%', size: 5, delay: 1.4, duration: 3.7 },
  { id: 4, left: '36%', top: '82%', size: 4, delay: 0.3, duration: 4.4 },
  { id: 5, left: '52%', top: '16%', size: 6, delay: 1.1, duration: 3.2 },
  { id: 6, left: '66%', top: '78%', size: 5, delay: 0.5, duration: 3.9 },
  { id: 7, left: '78%', top: '22%', size: 6, delay: 1.8, duration: 3.5 },
  { id: 8, left: '91%', top: '70%', size: 5, delay: 0.9, duration: 4.2 },
  { id: 9, left: '44%', top: '24%', size: 3, delay: 2.1, duration: 3.6 },
  { id: 10, left: '84%', top: '44%', size: 4, delay: 1.5, duration: 3.8 },
];

const AnimatedDigitBox: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div className="relative flex flex-col items-center justify-center rounded-2xl bg-white/[0.08] backdrop-blur-md border border-amber-300/25 px-3 py-3 sm:px-5 sm:py-4 min-w-[72px] sm:min-w-[92px] shadow-[0_10px_30px_rgba(0,0,0,0.28)] overflow-hidden">
    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
    <div className="h-9 sm:h-11 flex items-center justify-center overflow-hidden relative w-full">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 14, opacity: 0, scale: 0.92 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -14, opacity: 0, scale: 0.92 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="font-display font-black text-2xl sm:text-4xl text-white tabular-nums tracking-tight drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)]"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </div>
    <span className="mt-1 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.25em] text-amber-300/90">
      {label}
    </span>
  </div>
);

interface NewYearCelebrationProps {
  variant?: 'banner' | 'footer';
}

export const NewYearCelebration: React.FC<NewYearCelebrationProps> = ({ variant = 'banner' }) => {
  const [state, setState] = useState<NewYearState>(() => computeNewYearState());

  useEffect(() => {
    const tick = () => setState(computeNewYearState());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const particles = useMemo(() => SPARKLE_PARTICLES, []);

  if (state.phase === 'normal') {
    return null;
  }

  if (variant === 'footer') {
    if (state.phase === 'welcome') {
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-400/15 via-yellow-300/10 to-emerald-400/15 border border-amber-300/30 text-[10px] font-black uppercase tracking-[0.16em] text-amber-200 shadow-sm"
        >
          <motion.span
            animate={{ rotate: [0, 12, -12, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            className="text-amber-300"
          >
            <PartyPopper size={13} />
          </motion.span>
          <span>Feliz Ano Novo {state.currentYear}!</span>
        </motion.div>
      );
    }

    return (
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-400/15 to-market-blue/20 border border-amber-300/30 text-[10px] font-black uppercase tracking-[0.14em] text-amber-200 tabular-nums">
        <motion.span
          animate={{ scale: [1, 1.2, 1], opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="text-amber-300"
        >
          <Sparkles size={13} />
        </motion.span>
        <span>
          Ano Novo {state.targetYear}: {pad2(state.days)}d {pad2(state.hours)}h {pad2(state.minutes)}m {pad2(state.seconds)}s
        </span>
      </div>
    );
  }

  // Full Showcase Banner Variant (HomeView)
  if (state.phase === 'welcome') {
    return (
      <section className="px-4 sm:px-6 md:px-12 pt-8 pb-2 bg-market-bg">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="max-w-[1400px] mx-auto relative overflow-hidden rounded-[2rem] md:rounded-[2.5rem] bg-gradient-to-r from-[#071124] via-[#0f1f42] to-[#0a192f] border border-amber-300/25 shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 sm:p-8 md:p-10"
        >
          {/* Animated Ambient Aurora */}
          <motion.div
            animate={{ scale: [1, 1.15, 1], opacity: [0.22, 0.4, 0.22] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-24 -right-16 w-80 h-80 rounded-full bg-amber-400/25 blur-[90px] pointer-events-none"
          />
          <motion.div
            animate={{ scale: [1, 1.2, 1], opacity: [0.15, 0.3, 0.15] }}
            transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            className="absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-emerald-400/20 blur-[90px] pointer-events-none"
          />

          {/* Floating Sparkles */}
          {particles.map((pt) => (
            <motion.span
              key={pt.id}
              style={{ left: pt.left, top: pt.top, width: pt.size, height: pt.size }}
              animate={{ y: [0, -10, 0], opacity: [0.2, 0.95, 0.2], scale: [0.85, 1.25, 0.85] }}
              transition={{ duration: pt.duration, delay: pt.delay, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute rounded-full bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.8)] pointer-events-none"
            />
          ))}

          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8 text-center lg:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <motion.div
                animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.06, 1] }}
                transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shadow-[0_12px_32px_rgba(251,191,36,0.4)] shrink-0"
              >
                <PartyPopper size={34} />
              </motion.div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-300/15 border border-amber-300/35 text-amber-200 text-[10px] font-black uppercase tracking-[0.25em]">
                  <Sparkles size={12} className="text-amber-300" /> Feliz Ano Novo {state.currentYear}
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-black text-white tracking-tight">
                  Bem-vindo a <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400">{state.currentYear}!</span>
                </h2>
                <p className="text-sm sm:text-base text-white/75 font-medium max-w-2xl leading-relaxed">
                  A Monte Imobiliária deseja-lhe um ano próspero, seguro e repleto de grandes conquistas e novos patrimónios.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-white/[0.07] border border-amber-300/30 backdrop-blur-md shrink-0">
              <Calendar size={22} className="text-amber-300" />
              <div className="text-left">
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-300">Novo Ciclo</p>
                <p className="text-xl font-display font-black text-white leading-none mt-0.5">{state.currentYear}</p>
              </div>
            </div>
          </div>
        </motion.div>
      </section>
    );
  }

  // Countdown Banner (Dezembro 1–31)
  return (
    <section className="px-4 sm:px-6 md:px-12 pt-8 pb-2 bg-market-bg">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="max-w-[1400px] mx-auto relative overflow-hidden rounded-[2rem] md:rounded-[2.5rem] bg-gradient-to-br from-[#071124] via-market-navy to-[#131d3b] border border-amber-300/20 shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 sm:p-8 md:p-10"
      >
        {/* Subtle Animated Glows */}
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.18, 0.34, 0.18] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 -right-12 w-80 h-80 rounded-full bg-amber-400/25 blur-[95px] pointer-events-none"
        />
        <motion.div
          animate={{ scale: [1, 1.18, 1], opacity: [0.16, 0.28, 0.16] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
          className="absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-market-blue/30 blur-[95px] pointer-events-none"
        />

        {/* Twinkling Starlight Particles */}
        {particles.map((pt) => (
          <motion.span
            key={pt.id}
            style={{ left: pt.left, top: pt.top, width: pt.size, height: pt.size }}
            animate={{ y: [0, -8, 0], opacity: [0.18, 0.9, 0.18], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: pt.duration, delay: pt.delay, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute rounded-full bg-amber-200 shadow-[0_0_10px_rgba(253,230,138,0.75)] pointer-events-none"
          />
        ))}

        <div className="relative z-10 flex flex-col xl:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center xl:text-left max-w-xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-300/15 border border-amber-300/30 text-amber-200 text-[10px] font-black uppercase tracking-[0.25em]">
              <motion.span
                animate={{ rotate: [0, 18, -18, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                className="text-amber-300 inline-flex"
              >
                <Sparkles size={12} />
              </motion.span>
              <span>Contagem Regressiva de Fim de Ano</span>
            </div>

            <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-black text-white tracking-tight leading-tight">
              Falta pouco para <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400">{state.targetYear}</span>
            </h2>

            <p className="text-sm text-white/75 font-medium leading-relaxed">
              Contagem em tempo real para o novo ano. A Monte Imobiliária acompanha cada passo rumo às suas próximas conquistas.
            </p>

            {/* Progress bar across December */}
            <div className="pt-1 max-w-md mx-auto xl:mx-0">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-white/50 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Clock size={11} className="text-amber-300" /> Dezembro {state.currentYear}
                </span>
                <span className="text-amber-300">{state.decemberProgress.toFixed(0)}% concluído</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${state.decemberProgress}%` }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
                />
              </div>
            </div>
          </div>

          {/* Animated Countdown Digit Cards */}
          <div className="grid grid-cols-4 gap-2.5 sm:gap-4 shrink-0">
            <AnimatedDigitBox value={pad2(state.days)} label="Dias" />
            <AnimatedDigitBox value={pad2(state.hours)} label="Horas" />
            <AnimatedDigitBox value={pad2(state.minutes)} label="Minutos" />
            <AnimatedDigitBox value={pad2(state.seconds)} label="Segundos" />
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default NewYearCelebration;

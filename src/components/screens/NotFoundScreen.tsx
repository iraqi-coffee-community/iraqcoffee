import React from 'react';
import { Coffee, Home } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const NotFoundScreen: React.FC = () => {
  const { selectMainTab, t } = useApp();

  return (
    <section className="max-w-lg mx-auto my-8 bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-xs">
      <div className="w-16 h-16 rounded-2xl bg-[#FDF6E7] border border-[#C49A3F]/40 flex items-center justify-center mx-auto">
        <Coffee className="w-8 h-8 text-[#8E1B1B]" />
      </div>

      <div className="space-y-1.5">
        <div className="font-mono text-3xl font-extrabold text-[#8E1B1B] tracking-widest">404</div>
        <h1 className="font-heading text-xl font-bold text-[#2A1A14]">{t.notFound.title}</h1>
        <p className="text-sm text-[#7A675C] leading-relaxed">{t.notFound.description}</p>
      </div>

      <button
        type="button"
        onClick={() => selectMainTab('home')}
        className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] transition-colors"
      >
        <Home className="w-4 h-4" />
        <span>{t.notFound.backHome}</span>
      </button>
    </section>
  );
};

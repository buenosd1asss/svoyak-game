import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../utils/sound';

export const SoundToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [enabled, setEnabled] = useState(() => soundEngine.isEnabled());

  const handleToggle = () => {
    setEnabled(soundEngine.toggle());
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={enabled ? 'Отключить звук' : 'Включить звук'}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3 py-2 text-sm font-medium text-indigo-100 hover:border-amber-400/70 hover:text-amber-300 transition ${className}`}
    >
      {enabled ? <Volume2 className="h-4 w-4 text-amber-400" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
      <span className="hidden sm:inline">{enabled ? 'Звук вкл' : 'Звук выкл'}</span>
    </button>
  );
};

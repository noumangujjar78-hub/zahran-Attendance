import React from 'react';
import { Lang } from '../types';

interface Props {
  current: Lang;
  onChange: (lang: Lang) => void;
}

export const LanguageSwitcher: React.FC<Props> = ({ current, onChange }) => {
  return (
    <div className="flex bg-orange-100 rounded-lg p-1 border border-orange-200">
      <button
        onClick={() => onChange('en')}
        className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
          current === 'en' ? 'bg-orange-500 text-white shadow-sm' : 'text-orange-700 hover:bg-orange-200'
        }`}
      >
        English
      </button>
      <button
        onClick={() => onChange('ar')}
        className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
          current === 'ar' ? 'bg-orange-500 text-white shadow-sm' : 'text-orange-700 hover:bg-orange-200'
        }`}
      >
        العربية
      </button>
    </div>
  );
};

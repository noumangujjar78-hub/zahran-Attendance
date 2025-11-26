import React, { useState } from 'react';
import { Lang, User } from '../types';
import { TRANSLATIONS } from '../constants';
import { authenticateUser, saveUser } from '../services/storage';
import { MapPin, UserPlus, LogIn, AlertCircle } from 'lucide-react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

interface Props {
  onLogin: (user: User) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
}

export const Auth: React.FC<Props> = ({ onLogin, lang, setLang }) => {
  const t = TRANSLATIONS[lang];
  const isLogin = useState(true)[0]; // Force re-render fix if state logic was split
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Signup only fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [iqama, setIqama] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isLoginMode) {
      const user = authenticateUser(email, password);
      if (user) {
        onLogin(user);
      } else {
        setError(t.loginFailed);
      }
    } else {
      // Signup Validation
      if (!name || !email || !password || !phone || !iqama) {
        setError(t.fillAllFields);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.passwordsMismatch);
        return;
      }

      const newUser: User = {
        id: crypto.randomUUID(),
        name,
        email,
        password,
        role: 'staff',
        phone,
        iqamaNumber: iqama,
        jobTitle: 'Staff Member',
        avatar: `https://ui-avatars.com/api/?name=${name.replace(' ', '+')}&background=f97316&color=fff`
      };

      if (saveUser(newUser)) {
        onLogin(newUser);
      } else {
        setError(t.signupFailed);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 relative overflow-hidden" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {/* Decorative Background */}
        <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-orange-500 to-orange-600 rounded-b-[3rem] shadow-lg z-0"></div>
        
        <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 border border-orange-100">
           <div className="flex flex-col items-center mb-6">
             <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg flex items-center justify-center mb-4 rotate-3 hover:rotate-6 transition-transform">
               <MapPin className="text-white" size={32} />
             </div>
             <h1 className="text-3xl font-bold text-slate-800 tracking-tight">{t.appTitle}</h1>
             <p className="text-slate-500 mt-2">{isLoginMode ? t.login : t.createAccount}</p>
           </div>

           <form onSubmit={handleSubmit} className="space-y-4">
              
              {!isLoginMode && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">{t.fullName}</label>
                    <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">{t.phone}</label>
                    <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">{t.iqama}</label>
                    <input type="text" value={iqama} onChange={e => setIqama(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500" />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">{t.email}</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500" />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-
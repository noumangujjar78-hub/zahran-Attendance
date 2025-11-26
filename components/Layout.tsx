import React from 'react';
import { User, Lang } from '../types';
import { TRANSLATIONS } from '../constants';
import { LogOut, LayoutDashboard, Users, FileText, MapPin, Settings } from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher';

interface Props {
  children: React.ReactNode;
  user: User;
  lang: Lang;
  onLogout: () => void;
  setLang: (l: Lang) => void;
  currentView: string;
  setView: (v: string) => void;
}

export const Layout: React.FC<Props> = ({ 
  children, user, lang, onLogout, setLang, currentView, setView 
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  const NavItem = ({ id, icon: Icon, label }: { id: string, icon: any, label: string }) => (
    <button
      onClick={() => setView(id)}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
        currentView === id 
          ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30' 
          : 'text-slate-500 hover:bg-orange-50 hover:text-orange-600'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </button>
  );

  return (
    <div className={`min-h-screen bg-slate-50 flex ${isRtl ? 'flex-row-reverse' : 'flex-row'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-x border-slate-200 p-6 sticky top-0 h-screen z-10">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/30">
            <MapPin className="text-white" size={24} />
          </div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight whitespace-nowrap">{t.appTitle}</h1>
        </div>

        <nav className="flex-1 space-y-2">
          {user.role === 'admin' ? (
            <>
              <NavItem id="dashboard" icon={LayoutDashboard} label={t.dashboard} />
              <NavItem id="staff" icon={Users} label={t.employees} />
              <NavItem id="settings" icon={Settings} label={t.settings} />
            </>
          ) : (
            <>
              <NavItem id="dashboard" icon={LayoutDashboard} label={t.dashboard} />
              <NavItem id="history" icon={FileText} label={t.history} />
              <NavItem id="settings" icon={Settings} label={t.settings} />
            </>
          )}
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-100">
           <div className="mb-6 flex justify-center">
             <LanguageSwitcher current={lang} onChange={setLang} />
           </div>
           
           <div className="flex items-center gap-3 px-2 mb-4">
              <img src={user.avatar || 'https://via.placeholder.com/100'} alt={user.name} className="w-10 h-10 rounded-full object-cover border-2 border-orange-100" />
              <div className="overflow-hidden">
                <p className="text-sm font-bold text-slate-800 truncate">{user.name}</p>
                <p className="text-xs text-slate-500 truncate">{user.jobTitle || user.role}</p>
              </div>
           </div>

           <button 
            onClick={onLogout}
            className="w-full flex items-center gap-2 justify-center px-4 py-2 text-sm text-red-500 hover:bg-red-50 rounded-lg transition-colors"
           >
             <LogOut size={16} />
             <span>{t.logout}</span>
           </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Mobile Header */}
        <header className="md:hidden bg-white border-b border-slate-200 p-4 sticky top-0 z-20 flex justify-between items-center shadow-sm">
           <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                <MapPin className="text-white" size={18} />
            </div>
            <span className="font-bold text-lg text-slate-800">{t.appTitle}</span>
           </div>
           <div className="flex items-center gap-3">
             <LanguageSwitcher current={lang} onChange={setLang} />
             <button onClick={onLogout} className="text-slate-500">
               <LogOut size={20} />
             </button>
           </div>
        </header>

        <div className="p-4 md:p-8 max-w-7xl mx-auto">
           {children}
        </div>
        
        {/* Mobile Bottom Nav */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-2 flex justify-around z-30 pb-safe">
           {user.role === 'admin' ? (
             <>
               <button onClick={() => setView('dashboard')} className={`p-2 rounded-lg ${currentView === 'dashboard' ? 'text-orange-500 bg-orange-50' : 'text-slate-400'}`}><LayoutDashboard/></button>
               <button onClick={() => setView('staff')} className={`p-2 rounded-lg ${currentView === 'staff' ? 'text-orange-500 bg-orange-50' : 'text-slate-400'}`}><Users/></button>
               <button onClick={() => setView('settings')} className={`p-2 rounded-lg ${currentView === 'settings' ? 'text-orange-500 bg-orange-50' : 'text-slate-400'}`}><Settings/></button>
             </>
           ) : (
             <>
               <button onClick={() => setView('dashboard')} className={`p-2 rounded-lg ${currentView === 'dashboard' ? 'text-orange-500 bg-orange-50' : 'text-slate-400'}`}><LayoutDashboard/></button>
               <button onClick={() => setView('history')} className={`p-2 rounded-lg ${currentView === 'history' ? 'text-orange-500 bg-orange-50' : 'text-slate-400'}`}><FileText/></button>
               <button onClick={() => setView('settings')} className={`p-2 rounded-lg ${currentView === 'settings' ? 'text-orange-500 bg-orange-50' : 'text-slate-400'}`}><Settings/></button>
             </>
           )}
        </div>
      </main>
    </div>
  );
};
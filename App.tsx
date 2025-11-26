import React, { useState, useEffect } from 'react';
import { User, Lang } from './types';
import { Layout } from './components/Layout';
import { StaffDashboard } from './pages/StaffDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { Auth } from './pages/Auth';
import { getUsers } from './services/storage';

const App = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [view, setView] = useState('dashboard');

  useEffect(() => {
    // Initialize DB with mock users if empty
    getUsers();
  }, []);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setView('dashboard');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setView('dashboard');
  };

  if (!currentUser) {
    return <Auth onLogin={handleLogin} lang={lang} setLang={setLang} />;
  }

  return (
    <Layout 
      user={currentUser} 
      lang={lang} 
      onLogout={handleLogout} 
      setLang={setLang}
      currentView={view}
      setView={setView}
    >
      {currentUser.role === 'admin' ? (
        <AdminDashboard lang={lang} view={view} />
      ) : (
        <StaffDashboard user={currentUser} lang={lang} view={view} />
      )}
    </Layout>
  );
};

export default App;
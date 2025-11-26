import React, { useState, useEffect } from 'react';
import { User, Lang, AttendanceRecord } from '../types';
import { TRANSLATIONS } from '../constants';
import { saveAttendance, getStoredAttendance, getAppSettings, getOfflineQueue, saveOfflineRecord, clearOfflineQueue, updateUser } from '../services/storage';
import { MapPin, CheckCircle, AlertTriangle, Clock, Calendar, MessageSquare, WifiOff, CloudOff, RefreshCw, Wifi, Info, Download, Save, Camera, Lock } from 'lucide-react';

interface Props {
  user: User;
  lang: Lang;
  view?: string;
}

export const StaffDashboard: React.FC<Props> = ({ user, lang, view = 'dashboard' }) => {
  const t = TRANSLATIONS[lang];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [note, setNote] = useState('');
  
  // Settings State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [processingImage, setProcessingImage] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{type: 'success' | 'error', text: string} | null>(null);

  // Offline State
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    loadHistory();
    
    // Network listeners
    const handleOnline = () => {
        setIsOnline(true);
        syncOfflineData();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) {
        syncOfflineData();
    }

    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    };
  }, [user.id, view]);

  const syncOfflineData = () => {
      const queue = getOfflineQueue();
      if (queue.length === 0) return;

      setIsSyncing(true);
      setTimeout(() => {
          queue.forEach(record => {
              saveAttendance({ ...record, synced: true });
          });
          clearOfflineQueue();
          setSuccess(t.syncedSuccess);
          loadHistory();
          setIsSyncing(false);
          setTimeout(() => setSuccess(null), 3000);
      }, 1500);
  };

  const loadHistory = () => {
    const mainStorage = getStoredAttendance();
    const offlineQueue = getOfflineQueue();
    
    const all = [...offlineQueue, ...mainStorage].reduce((acc, current) => {
        const x = acc.find(item => item.id === current.id);
        if (!x) return acc.concat([current]);
        else return acc;
    }, [] as AttendanceRecord[]);

    const userLogs = all.filter(r => r.employeeId === user.id).sort((a, b) => b.timestamp - a.timestamp);
    setHistory(userLogs);

    const todayStr = new Date().toLocaleDateString('en-GB');
    const today = userLogs.find(r => r.dateStr === todayStr);
    setTodayRecord(today || null);
  };

  const handleMarkAttendance = () => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const now = new Date();
        const deviceId = navigator.userAgent.slice(0, 20) + '...';

        const settings = getAppSettings();
        const [thresholdH, thresholdM] = settings.lateThreshold.split(':').map(Number);
        const isLate = now.getHours() > thresholdH || (now.getHours() === thresholdH && now.getMinutes() > thresholdM);

        const record: AttendanceRecord = {
          id: crypto.randomUUID(),
          employeeId: user.id,
          employeeName: user.name,
          timestamp: now.getTime(),
          dateStr: now.toLocaleDateString('en-GB'),
          timeStr: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
          latitude,
          longitude,
          status: isLate ? 'late' : 'present',
          locationAccuracy: accuracy,
          deviceId,
          note: note.trim(),
          synced: isOnline
        };

        if (isOnline) {
             saveAttendance(record);
             setSuccess(t.successMarked);
        } else {
             saveOfflineRecord(record);
             setSuccess(t.youAreOffline);
        }

        loadHistory();
        setLoading(false);
      },
      (err) => {
        setError(t.locationError);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const downloadCSV = () => {
    if (history.length === 0) {
        alert(t.noData);
        return;
    }
    const headers = ['Date', 'Time', 'Status', 'Note', 'Latitude', 'Longitude'];
    const csvContent = [
      headers.join(','),
      ...history.map(row => [
        row.dateStr,
        row.timeStr,
        row.status,
        `"${row.note || ''}"`,
        row.latitude,
        row.longitude
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `my_attendance_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const compressImage = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          // Resize if too big (max 800px)
          const MAX_SIZE = 800;
          if (width > height) {
            if (width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width *= MAX_SIZE / height;
              height = MAX_SIZE;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Compress to JPEG 0.7 quality
          let dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          
          // Check size (approximate base64 length to bytes)
          // 100KB = 102400 bytes. Base64 is ~1.33x larger.
          // Safety margin, aim for < 130000 chars
          if (dataUrl.length > 130000) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.5); // Try lower quality
          }
          resolve(dataUrl);
        };
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          setProcessingImage(true);
          try {
              const compressedBase64 = await compressImage(file);
              const updatedUser = { ...user, avatar: compressedBase64 };
              updateUser(updatedUser);
              // Force reload to update context (in real app, use Context API dispatch)
              window.location.reload(); 
          } catch (err) {
              console.error(err);
              alert('Error processing image');
          } finally {
              setProcessingImage(false);
          }
      }
  };

  const handleUpdatePassword = () => {
      setSettingsMsg(null);

      // 1. Verify fields
      if (!currentPassword || !newPassword) {
          setSettingsMsg({ type: 'error', text: t.fillAllFields });
          return;
      }
      
      // 2. Verify current password
      if (currentPassword !== user.password) {
          setSettingsMsg({ type: 'error', text: t.incorrectPassword });
          return;
      }

      // 3. Validate new password
      if(newPassword.length < 3) {
          setSettingsMsg({ type: 'error', text: 'Password too short (min 3 chars)' });
          return;
      }

      // 4. Update
      const updatedUser = { ...user, password: newPassword };
      updateUser(updatedUser);
      
      setCurrentPassword('');
      setNewPassword('');
      setSettingsMsg({ type: 'success', text: t.passwordUpdatedRelogin });

      // 5. Force Re-authentication (Reload triggers logout in this architecture)
      setTimeout(() => {
          window.location.reload();
      }, 2000);
  };

  // --- VIEWS ---

  if (view === 'settings') {
      return (
          <div className="max-w-2xl mx-auto space-y-6">
              <h2 className="text-2xl font-bold text-slate-800">{t.profileSettings}</h2>
              
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 space-y-8">
                  {/* Avatar Upload */}
                  <div className="flex flex-col items-center gap-4">
                      <div className="relative group">
                          <img src={user.avatar || 'https://via.placeholder.com/150'} alt="Profile" className="w-32 h-32 rounded-full object-cover border-4 border-orange-100 shadow-md" />
                          <label className="absolute bottom-0 right-0 bg-orange-500 text-white p-2 rounded-full cursor-pointer hover:bg-orange-600 transition-colors shadow-lg">
                              <Camera size={20} />
                              <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={processingImage} />
                          </label>
                      </div>
                      <p className="text-xs text-slate-400">{t.maxSize} (Auto-compressed)</p>
                      {processingImage && <p className="text-sm text-orange-500 animate-pulse">{t.processing}</p>}
                  </div>

                  <hr className="border-slate-100" />

                  {/* Password Change */}
                  <div>
                      <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                          <Lock size={18} /> {t.changePassword}
                      </h3>
                      
                      {settingsMsg && (
                          <div className={`mb-4 p-3 rounded-xl text-sm flex items-center gap-2 ${settingsMsg.type === 'success' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                              {settingsMsg.type === 'success' ? <CheckCircle size={16}/> : <AlertTriangle size={16}/>}
                              {settingsMsg.text}
                          </div>
                      )}

                      <div className="space-y-4">
                          <div>
                              <label className="block text-sm text-slate-500 mb-1">{t.currentPassword}</label>
                              <input 
                                type="password" 
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                              />
                          </div>
                          <div>
                              <label className="block text-sm text-slate-500 mb-1">{t.newPassword}</label>
                              <input 
                                type="password" 
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                              />
                          </div>
                          <button 
                            onClick={handleUpdatePassword}
                            disabled={!newPassword || !currentPassword}
                            className="bg-slate-800 text-white px-6 py-2 rounded-xl font-bold hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                              {t.updateProfile}
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      );
  }

  if (view === 'history') {
      return (
          <div className="space-y-6">
              <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-slate-800">{t.dailyHistory}</h2>
                  <button 
                    onClick={downloadCSV}
                    className="flex items-center gap-2 bg-orange-50 text-orange-600 px-4 py-2 rounded-xl font-bold hover:bg-orange-100 transition-colors"
                  >
                      <Download size={18} />
                      {t.exportCsv}
                  </button>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                          <tr>
                              <th className="px-6 py-4">{t.date}</th>
                              <th className="px-6 py-4">{t.time}</th>
                              <th className="px-6 py-4">Status</th>
                              <th className="px-6 py-4">Note</th>
                              <th className="px-6 py-4">{t.location}</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                          {history.length === 0 ? (
                              <tr><td colSpan={5} className="p-8 text-center text-slate-400">{t.noData}</td></tr>
                          ) : (
                              history.map(record => (
                                  <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                                      <td className="px-6 py-4 font-medium text-slate-800">{record.dateStr}</td>
                                      <td className="px-6 py-4 text-slate-500">{record.timeStr}</td>
                                      <td className="px-6 py-4">
                                          <span className={`px-2 py-1 rounded text-xs font-bold ${
                                              record.status === 'present' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                          }`}>
                                              {record.status === 'present' ? t.present : t.late}
                                          </span>
                                      </td>
                                      <td className="px-6 py-4 text-slate-500 italic">{record.note || '-'}</td>
                                      <td className="px-6 py-4 text-xs font-mono text-slate-400">
                                          <div className="flex items-center gap-2">
                                              <span>{record.latitude.toFixed(4)}, {record.longitude.toFixed(4)}</span>
                                              <div className="group relative">
                                                <Info size={14} className="cursor-help text-slate-400 hover:text-orange-500 transition-colors" />
                                                <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block w-48 bg-slate-800 text-white text-[10px] p-2 rounded shadow-lg z-50 text-center leading-tight">
                                                    {t.accuracyMsg.replace('{0}', Math.round(record.locationAccuracy || 0).toString())}
                                                    <div className="absolute top-full right-2 border-4 border-transparent border-t-slate-800"></div>
                                                </div>
                                              </div>
                                          </div>
                                      </td>
                                  </tr>
                              ))
                          )}
                      </tbody>
                  </table>
              </div>
          </div>
      );
  }

  // DEFAULT DASHBOARD VIEW
  return (
    <div className="space-y-6 pb-20">
      
      {/* Offline Banner */}
      {!isOnline && (
          <div className="bg-slate-700 text-white p-3 rounded-xl flex items-center justify-between shadow-lg animate-pulse">
              <div className="flex items-center gap-2">
                  <WifiOff size={18} />
                  <span className="font-bold text-sm">{t.offlineMode}</span>
              </div>
              <span className="text-xs opacity-80">{t.youAreOffline}</span>
          </div>
      )}
      {isSyncing && (
          <div className="bg-blue-600 text-white p-3 rounded-xl flex items-center justify-center gap-2 shadow-lg">
              <RefreshCw size={18} className="animate-spin" />
              <span className="font-bold text-sm">{t.syncing}</span>
          </div>
      )}

      {/* Mark Attendance Card */}
      <div className="bg-white rounded-3xl p-8 shadow-xl shadow-orange-100 border border-orange-50 text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-orange-400 to-red-500"></div>
        
        <div className="flex justify-between items-start mb-2">
             <div></div> 
             {isOnline ? <div className="flex items-center gap-1 text-green-500 text-xs font-bold bg-green-50 px-2 py-1 rounded-full"><Wifi size={12}/> Online</div> : null}
        </div>

        <h2 className="text-2xl font-bold text-slate-800 mb-2">
          {t.welcome}, <span className="text-orange-600">{user.name}</span>
        </h2>
        <p className="text-slate-500 mb-8">{new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>

        {todayRecord ? (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-6 flex flex-col items-center animate-fade-in relative">
            {todayRecord.synced === false && (
                <div className="absolute top-3 right-3 text-orange-500 bg-orange-100 p-1 rounded-full" title={t.unsynced}>
                    <CloudOff size={16} />
                </div>
            )}
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="text-green-600" size={32} />
            </div>
            <h3 className="text-xl font-bold text-green-800 mb-1">{todayRecord.status === 'present' ? t.present : t.late}</h3>
            <p className="text-green-600 font-mono text-lg">{todayRecord.timeStr}</p>
            {todayRecord.note && (
                <p className="text-slate-500 text-sm mt-2 italic">"{todayRecord.note}"</p>
            )}
            <div className="flex items-center gap-1 text-xs text-green-500 mt-2">
              <MapPin size={12} />
              <span>{todayRecord.latitude.toFixed(4)}, {todayRecord.longitude.toFixed(4)}</span>
              <div className="group relative ml-1">
                 <Info size={12} className="cursor-help opacity-70 hover:opacity-100 transition-opacity" />
                 <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block whitespace-nowrap bg-slate-800 text-white text-[10px] px-2 py-1 rounded shadow-lg z-50">
                    {t.accuracyMsg.replace('{0}', Math.round(todayRecord.locationAccuracy || 0).toString())}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                 </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
              <div className="relative max-w-sm mx-auto">
                 <textarea
                   value={note}
                   onChange={(e) => setNote(e.target.value)}
                   placeholder={t.reasonPlaceholder}
                   className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                   rows={2}
                 />
                 <MessageSquare className="absolute top-3 right-3 text-slate-300" size={16} />
              </div>

              <button
                onClick={handleMarkAttendance}
                disabled={loading}
                className={`w-full max-w-sm mx-auto group relative flex items-center justify-center gap-3 py-4 px-8 rounded-2xl text-white font-bold text-lg shadow-lg shadow-orange-500/30 transition-all transform hover:scale-105 active:scale-95 ${
                  loading ? 'bg-slate-400 cursor-wait' : 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600'
                }`}
              >
                 {loading ? (
                   <span>{t.loading}</span>
                 ) : (
                   <>
                     <MapPin className="animate-bounce" />
                     <span>{t.markAttendance}</span>
                   </>
                 )}
              </button>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center justify-center gap-2">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}
        
        {success && (
          <div className={`mt-4 p-3 text-sm rounded-lg flex items-center justify-center gap-2 animate-pulse ${success === t.youAreOffline ? 'bg-slate-100 text-slate-600' : 'bg-green-50 text-green-600'}`}>
            <CheckCircle size={16} />
            {success}
          </div>
        )}
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 gap-4">
         <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex items-center gap-2 text-slate-500 mb-2 text-sm">
                <Calendar size={16} />
                <span>Month Days</span>
            </div>
            <p className="text-2xl font-bold text-slate-800">{history.length}</p>
         </div>
         <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex items-center gap-2 text-slate-500 mb-2 text-sm">
                <Clock size={16} />
                <span>On Time</span>
            </div>
            <p className="text-2xl font-bold text-green-600">
                {history.filter(h => h.status === 'present').length}
            </p>
         </div>
      </div>
    </div>
  );
};
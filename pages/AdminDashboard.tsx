import React, { useState, useEffect, useMemo, useRef } from 'react';
import { User, Lang, AttendanceRecord } from '../types';
import { TRANSLATIONS, MOCK_USERS } from '../constants';
import { getStoredAttendance, getAppSettings, saveAppSettings } from '../services/storage';
import { MapPin, Users, UserCheck, AlertCircle, Search, History, Calendar, Download, Clock, ChevronDown, ChevronUp, Save, ExternalLink } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import ReactMarkdown from 'react-markdown';

interface Props {
  lang: Lang;
  view?: string; // View passed from parent
}

// Real Map Component using Leaflet (loaded via CDN in index.html)
const RealMap: React.FC<{ 
    logs: AttendanceRecord[]; 
    mode: 'live' | 'route';
    selectedEmployeeId?: string;
    lang: Lang;
}> = ({ logs, mode, selectedEmployeeId, lang }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const polylineLayerRef = useRef<any>(null);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
      // Initialize Map
      if (mapContainerRef.current && !mapInstanceRef.current && (window as any).L) {
          const L = (window as any).L;
          
          // Default center (Riyadh) - will be overridden by fitBounds if data exists
          const map = L.map(mapContainerRef.current).setView([24.7136, 46.6753], 5);

          // Use Google Maps Tiles (Hybrid/Satellite style or Streets)
          // We use standard Google Maps tiles to satisfy "Google Map" visual requirement
          L.tileLayer('http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',{
              maxZoom: 20,
              subdomains:['mt0','mt1','mt2','mt3']
          }).addTo(map);

          markersLayerRef.current = L.layerGroup().addTo(map);
          polylineLayerRef.current = L.layerGroup().addTo(map);
          mapInstanceRef.current = map;
      }
  }, []);

  useEffect(() => {
      const L = (window as any).L;
      if (!mapInstanceRef.current || !L) return;

      const map = mapInstanceRef.current;
      const markersGroup = markersLayerRef.current;
      const polylineGroup = polylineLayerRef.current;

      // Clear existing layers
      markersGroup.clearLayers();
      polylineGroup.clearLayers();

      if (logs.length === 0) return;

      const bounds = L.latLngBounds();
      const points: any[] = [];

      // Sort logs for route
      const sortedLogs = [...logs].sort((a, b) => a.timestamp - b.timestamp);

      sortedLogs.forEach((log, index) => {
          // Validate coordinates
          if (!log.latitude || !log.longitude) return;

          const latLng = [log.latitude, log.longitude];
          points.push(latLng);
          bounds.extend(latLng);

          // Marker Logic
          const isLatest = index === sortedLogs.length - 1;
          
          // Custom Icon
          const iconHtml = mode === 'live' 
            ? `<div style="background-color: #f97316; width: 24px; height: 24px; border-radius: 50%; border: 2px solid white; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.3);">${log.employeeName.charAt(0)}</div>`
            : `<div style="background-color: ${isLatest ? '#f97316' : '#fff'}; width: ${isLatest ? '20px' : '12px'}; height: ${isLatest ? '20px' : '12px'}; border-radius: 50%; border: 2px solid #f97316; box-shadow: 0 2px 4px rgba(0,0,0,0.2);"></div>`;

          const customIcon = L.divIcon({
              className: 'custom-map-marker',
              html: iconHtml,
              iconSize: [24, 24],
              iconAnchor: [12, 12]
          });

          const marker = L.marker(latLng, { icon: customIcon }).addTo(markersGroup);

          // Popup content with Redirect Link
          const popupContent = `
            <div style="font-family: sans-serif; min-width: 200px; text-align: ${lang === 'ar' ? 'right' : 'left'}">
                <h3 style="margin: 0 0 5px 0; font-weight: bold; color: #334155;">${log.employeeName}</h3>
                <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">
                    <div>${log.timeStr} • <span style="color: ${log.status === 'present' ? 'green' : 'red'}">${log.status.toUpperCase()}</span></div>
                    ${log.note ? `<div style="margin-top: 4px; font-style: italic;">"${log.note}"</div>` : ''}
                </div>
                <a href="https://www.google.com/maps/search/?api=1&query=${log.latitude},${log.longitude}" 
                   target="_blank" 
                   style="display: flex; align-items: center; gap: 4px; background-color: #f97316; color: white; text-decoration: none; padding: 6px 12px; border-radius: 6px; font-size: 11px; font-weight: bold; justify-content: center;">
                   ${lang === 'ar' ? 'فتح في خرائط جوجل' : 'Open in Google Maps'} 
                   <span style="font-size: 14px;">↗</span>
                </a>
            </div>
          `;

          marker.bindPopup(popupContent);
      });

      // Draw Polyline for Route Mode
      if (mode === 'route' && points.length > 1) {
          L.polyline(points, {
              color: '#f97316',
              weight: 3,
              opacity: 0.7,
              dashArray: '5, 10'
          }).addTo(polylineGroup);
      }

      // Fit bounds
      if (points.length > 0) {
          map.fitBounds(bounds, { padding: [50, 50] });
      }

  }, [logs, mode, lang]);

  return (
    <div className="relative w-full h-[500px] bg-slate-100 rounded-2xl overflow-hidden border border-slate-300 shadow-inner z-0">
        <div ref={mapContainerRef} className="w-full h-full" style={{ zIndex: 1 }} />
        
        {/* Legend / Info Overlay */}
        <div className="absolute bottom-4 left-4 z-[500] bg-white/90 backdrop-blur px-3 py-2 rounded-lg text-xs shadow-lg border border-white/50 max-w-[200px]">
            <div className="font-bold text-slate-700 mb-1 flex items-center gap-2">
                <MapPin size={12} className="text-orange-500"/>
                {mode === 'live' ? (lang === 'ar' ? 'مواقع الموظفين' : 'Employee Locations') : (lang === 'ar' ? 'مسار الحركة' : 'Route Path')}
            </div>
            <p className="text-slate-500 text-[10px] leading-tight">
                {lang === 'ar' 
                    ? 'اضغط على العلامة لمشاهدة التفاصيل والفتح في خرائط جوجل.' 
                    : 'Click marker to view details and open in Google Maps.'}
            </p>
        </div>
    </div>
  );
};

export const AdminDashboard: React.FC<Props> = ({ lang, view = 'dashboard' }) => {
  const t = TRANSLATIONS[lang];
  const [logs, setLogs] = useState<AttendanceRecord[]>([]);
  const [todayLogs, setTodayLogs] = useState<AttendanceRecord[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);

  // Settings State
  const [lateThreshold, setLateThreshold] = useState('09:00');
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Map Controls State
  const [mapMode, setMapMode] = useState<'live' | 'route'>('live');
  const [selectedEmployeeMap, setSelectedEmployeeMap] = useState<string>('');
  const [selectedDateMap, setSelectedDateMap] = useState<string>(new Date().toISOString().split('T')[0]);

  // Staff View State
  const [expandedEmployee, setExpandedEmployee] = useState<string | null>(null);

  useEffect(() => {
    const all = getStoredAttendance();
    setLogs(all);
    const todayStr = new Date().toLocaleDateString('en-GB');
    setTodayLogs(all.filter(l => l.dateStr === todayStr));
    
    // Load settings
    const settings = getAppSettings();
    setLateThreshold(settings.lateThreshold);
  }, [view]); // Reload when view changes to refresh data

  const handleSaveSettings = () => {
    saveAppSettings({ lateThreshold });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  const generateAiReport = async () => {
    if(!process.env.API_KEY) {
        setAiAnalysis("API Key not configured.");
        return;
    }

    setAnalyzing(true);
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const presentNames = todayLogs.map(l => `${l.employeeName} (${l.timeStr} - ${l.status})`).join(', ');
        const absentCount = MOCK_USERS.length - 1 - todayLogs.length; 

        const prompt = `
          Analyze staff attendance today.
          Total Staff: ${MOCK_USERS.length - 1}
          Present: ${presentNames}
          Absent Count: ${absentCount}
          Late Threshold: ${lateThreshold}
          
          Provide a summary, identify patterns, and suggest actions. 100 words max.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });

        setAiAnalysis(response.text || "No analysis generated.");
    } catch (e) {
        console.error(e);
        setAiAnalysis("Analysis failed.");
    } finally {
        setAnalyzing(false);
    }
  };

  const mapLogs = useMemo(() => {
    if (mapMode === 'live') {
        const latestMap = new Map<string, AttendanceRecord>();
        todayLogs.forEach(log => {
            const existing = latestMap.get(log.employeeId);
            if (!existing || log.timestamp > existing.timestamp) {
                latestMap.set(log.employeeId, log);
            }
        });
        return Array.from(latestMap.values());
    } else {
        if (!selectedEmployeeMap) return [];
        // Handle Date format YYYY-MM-DD -> DD/MM/YYYY for filtering
        const [y, m, d] = selectedDateMap.split('-');
        const searchDate = `${d}/${m}/${y}`;
        return logs.filter(l => l.employeeId === selectedEmployeeMap && l.dateStr === searchDate);
    }
  }, [mapMode, logs, todayLogs, selectedEmployeeMap, selectedDateMap]);

  const downloadCSV = (data: AttendanceRecord[], filenamePrefix: string) => {
    if (data.length === 0) {
        alert(t.noData);
        return;
    }

    const headers = ['Employee ID', 'Name', 'Date', 'Time', 'Status', 'Note/Reason', 'Latitude', 'Longitude'];
    const csvContent = [
      headers.join(','),
      ...data.map(row => [
        row.employeeId,
        `"${row.employeeName}"`,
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
    link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const employees = MOCK_USERS.filter(u => u.role === 'staff');
  const stats = [
    { label: t.totalStaff, value: employees.length, icon: Users, color: 'bg-blue-500' },
    { label: t.present, value: todayLogs.length, icon: UserCheck, color: 'bg-green-500' },
    { label: t.absent, value: Math.max(0, employees.length - todayLogs.length), icon: AlertCircle, color: 'bg-red-500' },
  ];

  // --- RENDER VIEWS ---

  // 1. SETTINGS VIEW
  if (view === 'settings') {
    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold text-slate-800">{t.attendanceSettings}</h2>
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
                <div className="mb-6">
                    <label className="block text-slate-700 font-bold mb-2">{t.lateThreshold}</label>
                    <p className="text-sm text-slate-500 mb-4">{t.lateThresholdDesc}</p>
                    <div className="flex items-center gap-4">
                        <Clock className="text-orange-500" />
                        <input 
                            type="time" 
                            value={lateThreshold}
                            onChange={(e) => setLateThreshold(e.target.value)}
                            className="p-3 border border-slate-200 rounded-xl font-mono text-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                    </div>
                </div>
                <button 
                    onClick={handleSaveSettings}
                    className="flex items-center gap-2 bg-orange-500 text-white px-6 py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-lg shadow-orange-500/20"
                >
                    <Save size={20} />
                    {settingsSaved ? t.settingsSaved : t.saveSettings}
                </button>
            </div>
        </div>
    );
  }

  // 2. STAFF / EMPLOYEES VIEW
  if (view === 'staff') {
      return (
          <div className="space-y-6">
              <h2 className="text-2xl font-bold text-slate-800">{t.activeEmployees}</h2>
              <div className="space-y-4">
                  {employees.map(emp => {
                      const empLogs = logs.filter(l => l.employeeId === emp.id).sort((a,b) => b.timestamp - a.timestamp);
                      const isExpanded = expandedEmployee === emp.id;

                      return (
                          <div key={emp.id} className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden transition-all">
                              <div 
                                onClick={() => setExpandedEmployee(isExpanded ? null : emp.id)}
                                className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50"
                              >
                                  <div className="flex items-center gap-4">
                                      <img src={emp.avatar} alt={emp.name} className="w-12 h-12 rounded-full border-2 border-orange-100" />
                                      <div>
                                          <h3 className="font-bold text-slate-800">{emp.name}</h3>
                                          <p className="text-sm text-slate-500">{emp.jobTitle}</p>
                                      </div>
                                  </div>
                                  <div className="flex items-center gap-4">
                                      <div className="hidden sm:block text-right">
                                          <p className="text-xs text-slate-400">Total Entries</p>
                                          <p className="font-bold text-slate-700">{empLogs.length}</p>
                                      </div>
                                      {isExpanded ? <ChevronUp className="text-slate-400"/> : <ChevronDown className="text-slate-400"/>}
                                  </div>
                              </div>
                              
                              {isExpanded && (
                                  <div className="border-t border-slate-100 bg-slate-50 p-4">
                                      <div className="flex justify-between items-center mb-4">
                                          <h4 className="font-bold text-slate-700">{t.history}</h4>
                                          <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                downloadCSV(empLogs, `history_${emp.name.replace(/\s+/g, '_')}`);
                                            }}
                                            className="flex items-center gap-2 text-sm bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-slate-600 hover:text-orange-600 hover:border-orange-200"
                                          >
                                              <Download size={14} />
                                              {t.downloadHistory}
                                          </button>
                                      </div>
                                      
                                      <div className="overflow-x-auto">
                                          <table className="w-full text-sm text-left">
                                              <thead className="text-xs text-slate-400 uppercase bg-slate-100">
                                                  <tr>
                                                      <th className="px-4 py-2">{t.date}</th>
                                                      <th className="px-4 py-2">{t.time}</th>
                                                      <th className="px-4 py-2">Status</th>
                                                      <th className="px-4 py-2">Note</th>
                                                      <th className="px-4 py-2">Link</th>
                                                  </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-200">
                                                  {empLogs.length > 0 ? empLogs.map(log => (
                                                      <tr key={log.id} className="bg-white">
                                                          <td className="px-4 py-2 font-medium">{log.dateStr}</td>
                                                          <td className="px-4 py-2 text-slate-500">{log.timeStr}</td>
                                                          <td className="px-4 py-2">
                                                              <span className={`px-2 py-0.5 rounded text-xs font-bold ${log.status === 'present' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                                  {log.status}
                                                              </span>
                                                          </td>
                                                          <td className="px-4 py-2 text-slate-500 italic truncate max-w-[150px]">{log.note || '-'}</td>
                                                          <td className="px-4 py-2">
                                                              <a 
                                                                href={`https://www.google.com/maps/search/?api=1&query=${log.latitude},${log.longitude}`} 
                                                                target="_blank"
                                                                className="text-orange-500 hover:text-orange-600"
                                                              >
                                                                <ExternalLink size={14} />
                                                              </a>
                                                          </td>
                                                      </tr>
                                                  )) : (
                                                      <tr><td colSpan={5} className="p-4 text-center text-slate-400">{t.noData}</td></tr>
                                                  )}
                                              </tbody>
                                          </table>
                                      </div>
                                  </div>
                              )}
                          </div>
                      );
                  })}
              </div>
          </div>
      );
  }

  // 3. DEFAULT DASHBOARD VIEW
  return (
    <div className="space-y-6 pb-20">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, idx) => (
          <div key={idx} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-slate-500 font-medium mb-1">{stat.label}</p>
              <h3 className="text-3xl font-bold text-slate-800">{stat.value}</h3>
            </div>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${stat.color} shadow-lg shadow-gray-200`}>
              <stat.icon size={24} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map Section */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
             <div className="flex gap-2 bg-slate-100 p-1 rounded-lg">
                <button 
                    onClick={() => setMapMode('live')}
                    className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${mapMode === 'live' ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500 hover:text-orange-500'}`}
                >
                    {t.liveMap}
                </button>
                <button 
                    onClick={() => {
                        setMapMode('route');
                        if(!selectedEmployeeMap && employees.length > 0) setSelectedEmployeeMap(employees[0].id);
                    }}
                    className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${mapMode === 'route' ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500 hover:text-orange-500'}`}
                >
                    {t.routeHistory}
                </button>
             </div>

             <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                {mapMode === 'route' && (
                     <>
                        <div className="relative flex-1 md:flex-none">
                            <select 
                                value={selectedEmployeeMap} 
                                onChange={(e) => setSelectedEmployeeMap(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 appearance-none"
                            >
                                {employees.map(emp => (
                                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                                ))}
                            </select>
                            <Users className="absolute left-3 top-2.5 text-slate-400" size={16} />
                        </div>
                        <div className="relative flex-1 md:flex-none">
                            <input 
                                type="date"
                                value={selectedDateMap}
                                onChange={(e) => setSelectedDateMap(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                            />
                            <Calendar className="absolute left-3 top-2.5 text-slate-400" size={16} />
                        </div>
                     </>
                )}
                <button 
                    onClick={() => downloadCSV(mapMode === 'live' ? todayLogs : mapLogs, 'dashboard_export')}
                    className="flex items-center gap-2 px-3 py-2 bg-orange-50 text-orange-600 border border-orange-200 rounded-lg text-sm font-bold hover:bg-orange-100 transition-colors"
                >
                    <Download size={16} />
                    <span className="hidden sm:inline">{t.exportCsv}</span>
                </button>
             </div>
           </div>

           <RealMap 
                logs={mapLogs} 
                mode={mapMode} 
                selectedEmployeeId={selectedEmployeeMap}
                lang={lang}
           />
        </div>

        {/* Today's Logs */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col h-[600px]">
            <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                    <UserCheck className="text-purple-500" />
                    {t.todayStatus}
                </h3>
                <button 
                  onClick={generateAiReport}
                  disabled={analyzing}
                  className="text-xs bg-purple-100 text-purple-700 hover:bg-purple-200 px-3 py-1.5 rounded-lg font-bold transition-colors flex items-center gap-1"
                >
                    {analyzing ? 'Thinking...' : t.generateAiSummary}
                </button>
            </div>

            {aiAnalysis && (
                <div className="mb-6 p-4 bg-gradient-to-br from-purple-50 to-white border border-purple-100 rounded-xl shrink-0">
                    <h4 className="text-xs font-bold text-purple-500 uppercase tracking-wider mb-2">{t.aiInsight}</h4>
                    <div className="text-sm text-slate-700 prose prose-purple max-h-40 overflow-y-auto custom-scrollbar">
                        <ReactMarkdown>{aiAnalysis}</ReactMarkdown>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-auto custom-scrollbar">
                {todayLogs.length === 0 ? (
                    <div className="text-center py-10 text-slate-400">{t.noData}</div>
                ) : (
                    <div className="space-y-4">
                        {todayLogs.map(log => (
                            <div key={log.id} className="flex flex-col p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <img src={`https://picsum.photos/seed/${log.employeeId}/50`} alt="" className="w-10 h-10 rounded-full" />
                                        <div>
                                            <p className="font-bold text-slate-800 text-sm">{log.employeeName}</p>
                                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                                <span className="flex items-center gap-1"><History size={10} /> {log.timeStr}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-1 text-xs rounded font-bold ${log.status === 'present' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {log.status === 'present' ? t.present : t.late}
                                    </span>
                                </div>
                                {log.note && (
                                    <div className="mt-2 text-xs text-slate-500 italic pl-13 border-l-2 border-slate-200 pl-2 ml-2">
                                        "{log.note}"
                                    </div>
                                )}
                                <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${log.latitude},${log.longitude}`} 
                                    target="_blank"
                                    className="mt-2 text-[10px] text-orange-500 flex items-center gap-1 hover:underline ml-auto"
                                >
                                    {lang === 'ar' ? 'الموقع على الخريطة' : 'View on Map'} <ExternalLink size={10}/>
                                </a>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};
import { useState, useRef } from 'react';
import {
  ArrowLeft, Edit, Trash2, Download, Upload, Save,
  MapPin, Settings, LogOut, CheckCircle, AlertCircle, CalendarDays, FileText, Key,
  Eye, EyeOff, Info, TrendingUp, Bell, Send
} from 'lucide-react';
import {
  exportRulesToJSON, parseICS, parseCSV, exportCityToICS
} from '../utils/municipalRules';
import CalendarEditor from './CalendarEditor';
import AdminAuth from './AdminAuth';
import AdminRegister from './AdminRegister';
import AdminDashboard from './AdminDashboard';
import { supabase } from '../supabaseClient';

// ✅ Convertit n'importe quel format (tableau OU objet de dates) en chaîne lisible
function formatCollectionDays(days) {
  if (!days) return '—';
  let list = [];
  if (Array.isArray(days)) list = days;
  else if (typeof days === 'object') list = Object.keys(days);
  else list = [String(days)];

  const formatted = list
    .map((d) => {
      const s = String(d);
      const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      return m ? `${m[3]}.${m[2]}.${m[1]}` : s; // 2027-01-06 → 06.01.2027
    })
    .sort();

  return formatted.length ? formatted.join(', ') : '—';
}

// ✅ Compte le nombre de Termine quel que soit le format
function countCollectionDays(days) {
  if (!days) return 0;
  if (Array.isArray(days)) return days.length;
  if (typeof days === 'object') return Object.keys(days).length;
  return 1;
}

export default function Admin({ onBack }) {
  const [currentCity, setCurrentCity] = useState(null);
  const [editingCalendar, setEditingCalendar] = useState(null);
  const [message, setMessage] = useState(null);
  const fileInputRef = useRef(null);

  const [authMode, setAuthMode] = useState('login');
  const [showDashboard, setShowDashboard] = useState(false);

  const [pois, setPois] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [showPoiForm, setShowPoiForm] = useState(false);
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [newPoi, setNewPoi] = useState({ type: 'kleider', name: '', address: '', description: '', lat: null, lng: null });
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', message: '' });

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  
  // ✅ États pour les rappels push
  const [pushMessage, setPushMessage] = useState('');
  const [pushSent, setPushSent] = useState(false);

  const handleLogin = (city) => {
    setCurrentCity(city);
    loadCityExtras(city.id);
  };

  const handleLogout = () => {
    setCurrentCity(null);
    setPois([]);
    setAnnouncements([]);
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  const loadCityExtras = async (cityId) => {
    const { data: poisData } = await supabase.from('city_pois').select('*').eq('city_id', cityId);
    const { data: annData } = await supabase.from('city_announcements').select('*').eq('city_id', cityId).order('created_at', { ascending: false });
    setPois(poisData || []);
    setAnnouncements(annData || []);
  };

  const handleUpdateCity = async (updatedCity) => {
    const { error } = await supabase
      .from('cities')
      .upsert({
        id: currentCity.id,
        name: updatedCity.name,
        plz: updatedCity.plz,
        address: updatedCity.address || currentCity.address,
        email: currentCity.email,
        password_hash: currentCity.password_hash,
        logo: updatedCity.logo || null,
        rules: updatedCity.rules,
        collection_days: updatedCity.collectionDays || currentCity.collection_days,
        local_rules: updatedCity.local_rules || currentCity.local_rules || ''
      }, { onConflict: 'id' });

    if (error) {
      showMessage('Fehler beim Speichern: ' + error.message, 'error');
    } else {
      setCurrentCity({ ...currentCity, ...updatedCity });
      showMessage('Stadt aktualisiert – synchronisiert mit der Cloud!', 'success');
    }
  };

  const handleSaveCalendar = async (updatedCity) => {
    const { error } = await supabase
      .from('cities')
      .upsert({
        id: currentCity.id,
        name: currentCity.name,
        plz: currentCity.plz,
        address: currentCity.address,
        email: currentCity.email,
        password_hash: currentCity.password_hash,
        rules: currentCity.rules,
        collection_days: updatedCity.collectionDays,
        local_rules: currentCity.local_rules || ''
      }, { onConflict: 'id' });

    if (error) {
      showMessage('Fehler beim Speichern des Kalenders: ' + error.message, 'error');
    } else {
      setCurrentCity({ ...currentCity, collection_days: updatedCity.collectionDays });
      setEditingCalendar(null);
      showMessage('Kalender gespeichert – die Bürger sehen es sofort!', 'success');
    }
  };

  const handleDeleteCity = async () => {
    if (window.confirm('Möchten Sie Ihre Stadt und alle Daten wirklich löschen? Dies kann nicht rückgängig gemacht werden.')) {
      const { error } = await supabase.from('cities').delete().eq('id', currentCity.id);
      if (!error) {
        handleLogout();
        showMessage('Stadt gelöscht', 'success');
      }
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showMessage('Passwörter stimmen nicht überein', 'error');
      return;
    }
    if (newPassword.length < 4) {
      showMessage('Passwort muss mindestens 4 Zeichen haben', 'error');
      return;
    }

    const { error } = await supabase
      .from('cities')
      .update({ password_hash: newPassword })
      .eq('id', currentCity.id);

    if (error) {
      showMessage('Fehler beim Ändern des Passworts', 'error');
    } else {
      setCurrentCity({ ...currentCity, password_hash: newPassword });
      setNewPassword('');
      setConfirmPassword('');
      showMessage('Passwort erfolgreich geändert!', 'success');
    }
  };

  const handleAddPoi = async () => {
    if (!newPoi.name || !newPoi.address) return;
    const { error } = await supabase.from('city_pois').insert({ ...newPoi, city_id: currentCity.id });
    if (!error) {
      setNewPoi({ type: 'kleider', name: '', address: '', description: '', lat: null, lng: null });
      setShowPoiForm(false);
      loadCityExtras(currentCity.id);
      showMessage('Standort hinzugefügt', 'success');
    } else {
      showMessage('Fehler beim Hinzufügen: ' + error.message, 'error');
    }
  };

  const handleAddAnnouncement = async () => {
    if (!newAnnouncement.title || !newAnnouncement.message) return;
    const { error } = await supabase.from('city_announcements').insert({ ...newAnnouncement, city_id: currentCity.id });
    if (!error) {
      setNewAnnouncement({ title: '', message: '' });
      setShowAnnouncementForm(false);
      loadCityExtras(currentCity.id);
      showMessage('Ankündigung veröffentlicht', 'success');
    }
  };

  const handleDeletePoi = async (poiId) => {
    await supabase.from('city_pois').delete().eq('id', poiId);
    loadCityExtras(currentCity.id);
  };

  const handleDeleteAnnouncement = async (annId) => {
    await supabase.from('city_announcements').delete().eq('id', annId);
    loadCityExtras(currentCity.id);
  };

  // ✅ NOUVEAU : Envoi de la notification push via Supabase (fonctionne PC -> Téléphone)
  const handleSendPush = async () => {
    const msg = pushMessage.trim() || `Erinnerung: Sammeltag in ${currentCity.name}. Bitte Tonnen bereitstellen!`;
    const { error } = await supabase.from('city_push').insert({
      city_id: currentCity.id,
      title: '🗑️ Pfand-Scout DE',
      body: msg
    });
    if (error) {
      showMessage('Fehler beim Senden: ' + error.message, 'error');
    } else {
      setPushMessage('');
      setPushSent(true);
      setTimeout(() => setPushSent(false), 3000);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = ev.target.result;
      const name = file.name.toLowerCase();
      if (name.endsWith('.ics')) {
        const days = parseICS(text);
        const count = Object.values(days).reduce((a, m) => a + Object.keys(m).length, 0);
        if (count === 0) { showMessage('Keine Termine in ICS gefunden', 'error'); return; }
        const updatedDays = { ...(currentCity.collection_days || {}), ...days };
        await handleSaveCalendar({ collectionDays: updatedDays });
        showMessage(`${count} Abholtermine aus ICS importiert`, 'success');
      } else if (name.endsWith('.csv')) {
        const days = parseCSV(text);
        const count = Object.values(days).reduce((a, m) => a + Object.keys(m).length, 0);
        if (count === 0) { showMessage('Keine Termine in CSV gefunden', 'error'); return; }
        const updatedDays = { ...(currentCity.collection_days || {}), ...days };
        await handleSaveCalendar({ collectionDays: updatedDays });
        showMessage(`${count} Abholtermine aus CSV importiert`, 'success');
      } else {
        showMessage('Nur .ics oder .csv erlaubt', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (!currentCity) {
    if (authMode === 'register') {
      return (
        <AdminRegister
          key="register-form"
          onBack={() => setAuthMode('login')}
          onRegisterSuccess={(city) => {
            if (city) handleLogin(city);
          }}
        />
      );
    }
    return (
      <AdminAuth
        key="login-form"
        onLogin={handleLogin}
        onGoToRegister={() => setAuthMode('register')}
      />
    );
  }

  if (showDashboard) {
    return <AdminDashboard city={currentCity} onBack={() => setShowDashboard(false)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="text-pfand-green hover:text-green-700 p-2">
              <ArrowLeft size={24} />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Admin Dashboard</h1>
              <p className="text-sm text-gray-500">{currentCity.name} (PLZ: {currentCity.plz})</p>
            </div>
          </div>
          <button onClick={handleLogout} className="text-gray-500 hover:text-red-500 p-2 flex items-center gap-2" title="Abmelden">
            <LogOut size={20} /> <span className="hidden sm:inline">Abmelden</span>
          </button>
        </div>

        {message && (
          <div className={`mb-4 p-3 rounded-lg flex items-center gap-2 ${message.type === 'success' ? 'bg-green-50 border-l-4 border-green-500' : 'bg-red-50 border-l-4 border-red-500'}`}>
            {message.type === 'success' ? <CheckCircle size={20} className="text-green-500" /> : <AlertCircle size={20} className="text-red-500" />}
            <p className={`text-sm ${message.type === 'success' ? 'text-green-700' : 'text-red-700'}`}>{message.text}</p>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-6 mb-6 border-t-4 border-pfand-green">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Settings size={24} className="text-pfand-green" /> Stadteinstellungen</h2>
            <button onClick={handleDeleteCity} className="text-red-500 hover:text-red-700 text-sm flex items-center gap-1"><Trash2 size={16} /> Stadt löschen</button>
          </div>
          <CityEditor city={currentCity} onSave={handleUpdateCity} />
        </div>

        <div className="flex flex-wrap gap-3 mb-6">
          <button onClick={() => setEditingCalendar(currentCity)} className="flex-1 min-w-[200px] bg-orange-500 text-white py-3 rounded-lg flex items-center justify-center gap-2 hover:bg-orange-600 transition"><CalendarDays size={20} /> Kalender bearbeiten</button>
          <button 
            onClick={() => setShowDashboard(true)} 
            className="flex-1 min-w-[200px] bg-green-600 text-white py-3 rounded-lg flex items-center justify-center gap-2 hover:bg-green-700 transition"
          >
            <TrendingUp size={20} /> Statistiken
          </button>
          <button onClick={() => fileInputRef.current?.click()} className="bg-purple-500 text-white px-4 py-3 rounded-lg flex items-center gap-2 hover:bg-purple-600 transition"><Upload size={20} /> Import (.ics/.csv)</button>
          <input ref={fileInputRef} type="file" accept=".ics,.csv" className="hidden" onChange={handleFileUpload} />
          <button onClick={() => exportCityToICS(currentCity)} className="bg-blue-500 text-white px-4 py-3 rounded-lg flex items-center gap-2 hover:bg-blue-600 transition"><Download size={20} /> Export ICS</button>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 border-t-4 border-purple-500 mb-8">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-xl font-bold text-gray-800">📍 Standorte & 📢 Ankündigungen verwalten</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-gray-700">Standorte</h3>
                <button onClick={() => setShowPoiForm(!showPoiForm)} className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded hover:bg-purple-200 font-medium">+ Hinzufügen</button>
              </div>

              {showPoiForm && (
                <div className="bg-gray-50 p-3 rounded mb-3 space-y-2 border border-gray-200">
                  <select className="w-full p-2 border rounded text-sm" value={newPoi.type} onChange={e => setNewPoi({...newPoi, type: e.target.value})}>
                    <option value="kleider">Altkleider</option>
                    <option value="elektro">Elektroschrott</option>
                    <option value="muellsaecke">Müllsäcke beziehen</option>
                    <option value="glas">Altglas-Container</option>
                    <option value="papier">Papiertonne / Depot</option>
                  </select>
                  <input className="w-full p-2 border rounded text-sm" placeholder="Name (z.B. Rathaus)" value={newPoi.name} onChange={e => setNewPoi({...newPoi, name: e.target.value})} />
                  <input className="w-full p-2 border rounded text-sm" placeholder="Adresse" value={newPoi.address} onChange={e => setNewPoi({...newPoi, address: e.target.value})} />
                  
                  <div className="grid grid-cols-2 gap-2">
                    <input 
                      type="number" step="any" 
                      className="w-full p-2 border rounded text-sm" 
                      placeholder="Latitude (ex: 50.35)" 
                      value={newPoi.lat || ''} 
                      onChange={e => setNewPoi({...newPoi, lat: parseFloat(e.target.value)})} 
                    />
                    <input 
                      type="number" step="any" 
                      className="w-full p-2 border rounded text-sm" 
                      placeholder="Longitude (ex: 11.91)" 
                      value={newPoi.lng || ''} 
                      onChange={e => setNewPoi({...newPoi, lng: parseFloat(e.target.value)})} 
                    />
                  </div>
                  <p className="text-[10px] text-gray-500">
                    💡 Astuce: Rechtsklick auf Google Maps → "Was ist hier?" für Koordinaten.
                  </p>

                  <input className="w-full p-2 border rounded text-sm" placeholder="Beschreibung (optional)" value={newPoi.description} onChange={e => setNewPoi({...newPoi, description: e.target.value})} />
                  <button onClick={handleAddPoi} className="w-full bg-purple-500 text-white py-2 rounded text-sm font-medium hover:bg-purple-600 transition">Speichern</button>
                </div>
              )}

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {pois.map(p => (
                  <div key={p.id} className="flex justify-between items-start bg-gray-50 p-3 rounded text-sm border border-gray-100">
                    <div>
                      <span className="font-bold capitalize text-purple-700">{p.type}</span>: {p.name}
                      <p className="text-xs text-gray-500 mt-1">{p.address}</p>
                      {p.description && <p className="text-xs text-gray-600 mt-1 italic">{p.description}</p>}
                    </div>
                    <button onClick={() => handleDeletePoi(p.id)} className="text-red-500 hover:text-red-700 p-1" title="Löschen"><Trash2 size={16} /></button>
                  </div>
                ))}
                {pois.length === 0 && <p className="text-xs text-gray-400 italic">Keine Standorte hinterlegt.</p>}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-gray-700">Ankündigungen</h3>
                <button onClick={() => setShowAnnouncementForm(!showAnnouncementForm)} className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded hover:bg-orange-200 font-medium">+ Hinzufügen</button>
              </div>

              {showAnnouncementForm && (
                <div className="bg-gray-50 p-3 rounded mb-3 space-y-2 border border-gray-200">
                  <input className="w-full p-2 border rounded text-sm" placeholder="Titel" value={newAnnouncement.title} onChange={e => setNewAnnouncement({...newAnnouncement, title: e.target.value})} />
                  <textarea className="w-full p-2 border rounded text-sm" rows="3" placeholder="Nachricht" value={newAnnouncement.message} onChange={e => setNewAnnouncement({...newAnnouncement, message: e.target.value})} />
                  <button onClick={handleAddAnnouncement} className="w-full bg-orange-500 text-white py-2 rounded text-sm font-medium hover:bg-orange-600 transition">Veröffentlichen</button>
                </div>
              )}

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {announcements.map(a => (
                  <div key={a.id} className="flex justify-between items-start bg-orange-50 p-3 rounded text-sm border-l-4 border-orange-400">
                    <div>
                      <span className="font-bold text-orange-800">{a.title}</span>
                      <p className="text-xs text-gray-700 mt-1">{a.message}</p>
                    </div>
                    <button onClick={() => handleDeleteAnnouncement(a.id)} className="text-red-500 hover:text-red-700 p-1" title="Löschen"><Trash2 size={16} /></button>
                  </div>
                ))}
                {announcements.length === 0 && <p className="text-xs text-gray-400 italic">Keine aktuellen Ankündigungen.</p>}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 border-t-4 border-yellow-400 mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Key className="text-yellow-600" size={24} />
            <h2 className="text-xl font-bold text-gray-800">Sicherheit & Passwort</h2>
          </div>
          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Neues Passwort</label>
              <div className="relative">
                <input type={showNewPwd ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full p-2 pr-10 border border-gray-300 rounded" required />
                <button type="button" onClick={() => setShowNewPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showNewPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Passwort bestätigen</label>
              <div className="relative">
                <input
                  type={showConfirmPwd ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-2 pr-10 border border-gray-300 rounded"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPwd(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showConfirmPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="bg-yellow-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-yellow-600 transition font-medium">
              <Save size={18} /> Passwort ändern
            </button>
          </form>
        </div>

        {/* ✅ Panneau Push-Erinnerungen (tout en allemand, envoi via Supabase Realtime) */}
        <div className="bg-white rounded-lg shadow-sm p-6 border-t-4 border-blue-500 mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="text-blue-600" size={24} />
            <h2 className="text-xl font-bold text-gray-800">Push-Erinnerungen (Sammeltage)</h2>
          </div>

          <p className="text-sm text-gray-600 mb-4">
            Senden Sie Push-Benachrichtigungen an die Bürger von <strong>{currentCity.name}</strong> für die Sammeltage.
          </p>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
            <h3 className="font-bold text-blue-800 mb-2 text-sm">📅 Konfigurierte Sammeltage:</h3>
            {currentCity.collection_days && Object.keys(currentCity.collection_days).length > 0 ? (
              <ul className="text-sm text-blue-700 space-y-1">
                {Object.entries(currentCity.collection_days).map(([bin, days]) => (
                  <li key={bin}>
                    <strong>{bin.replace('_', ' ')}:</strong> {formatCollectionDays(days)}
                    <span className="text-[10px] text-blue-500 ml-1">
                      ({countCollectionDays(days)} Termine)
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-blue-600 italic">Keine Tage konfiguriert. Verwenden Sie „Kalender bearbeiten“, um die Tage zu definieren.</p>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Personalisierte Nachricht (optional)</label>
              <textarea
                value={pushMessage}
                onChange={(e) => setPushMessage(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded text-sm"
                rows="2"
                placeholder="z.B. Morgen ist Gelber Sack! Bitte Tonnen rausstellen."
              />
            </div>

            <button
              onClick={handleSendPush}
              className="w-full bg-blue-600 text-white py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 transition font-medium"
            >
              <Send size={18} /> Erinnerung senden
            </button>

            {pushSent && (
              <div className="bg-green-50 border-l-4 border-green-500 p-3 rounded flex items-center gap-2">
                <CheckCircle size={20} className="text-green-500" />
                <p className="text-sm text-green-700">Erinnerung erfolgreich gesendet!</p>
              </div>
            )}
          </div>
        </div>

        {editingCalendar && (
          <CalendarEditor city={currentCity} onSave={handleSaveCalendar} onCancel={() => setEditingCalendar(null)} />
        )}
      </div>
    </div>
  );
}

// ✅ Composant CityEditor AVEC le champ "Lokale Regeln" et la Vorschau du Quiz
function CityEditor({ city, onSave }) {
  const [formData, setFormData] = useState({ ...city });
  const handleRuleChange = (key, value) => setFormData({ ...formData, rules: { ...formData.rules, [key]: value } });
  const handleSubmit = (e) => { e.preventDefault(); onSave(formData); };

  const QUIZ_MATERIALS = [
    { id: 'kunststoff', label: 'Kunststoff / Plastik', icon: '🥤', wasteKey: 'gelber_sack' },
    { id: 'metall',     label: 'Metall / Aluminium',   icon: '🥫', wasteKey: 'gelber_sack' },
    { id: 'papier',     label: 'Papier / Pappe',        icon: '📰', wasteKey: 'papiermuell' },
    { id: 'glas',       label: 'Glas',                  icon: '🍾', wasteKey: 'glas' },
    { id: 'bio',        label: 'Bio / Organisch',       icon: '🍎', wasteKey: 'biomuell' },
    { id: 'rest',       label: 'Restmüll',              icon: '🗑️', wasteKey: 'restmuell' },
  ];

  const binNameFor = (wasteKey) => {
    const defaults = {
      gelber_sack: 'Gelber Sack', papiermuell: 'Papiertonne',
      biomuell: 'Biotonne', restmuell: 'Restmüll', glas: 'Altglas-Container'
    };
    return formData.rules?.[wasteKey] || defaults[wasteKey] || wasteKey;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Stadtname</label>
          <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full p-2 border border-gray-300 rounded" required />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">PLZ</label>
          <input type="text" value={formData.plz} onChange={(e) => setFormData({ ...formData, plz: e.target.value })} className="w-full p-2 border border-gray-300 rounded" required />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Adresse (Rathaus)</label>
          <input type="text" value={formData.address || ''} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className="w-full p-2 border border-gray-300 rounded" />
        </div>
      </div>

      <div>
        <h4 className="font-medium text-gray-800 mb-2">Müllregeln (Namen anpassen)</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {Object.entries(formData.rules || {}).map(([key, value]) => (
            <div key={key} className="flex gap-2">
              <label className="w-32 text-sm text-gray-600 flex items-center">{key.replace('_', ' ')}:</label>
              <input type="text" value={value} onChange={(e) => handleRuleChange(key, e.target.value)} className="flex-1 p-2 border border-gray-300 rounded text-sm" />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h4 className="font-medium text-gray-800 mb-1 flex items-center gap-2">
          🎮 Sortier-Quiz – {QUIZ_MATERIALS.length} Materialien
        </h4>
        <p className="text-xs text-gray-500 mb-3">
          So sieht der Bürger das Quiz. Kunststoff &amp; Metall teilen sich den Gelben Sack (gesetzlich).
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {QUIZ_MATERIALS.map((m) => (
            <div key={m.id} className="flex items-center gap-2 bg-white border border-gray-200 rounded p-2 text-sm">
              <span className="text-xl">{m.icon}</span>
              <span className="font-medium text-gray-700">{m.label}</span>
              <span className="text-gray-400 mx-1">→</span>
              <span className="font-bold text-pfand-green">{binNameFor(m.wasteKey)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          <Info size={14} className="inline mr-1 text-pfand-green" />
          📋 Lokale Regeln (optional)
        </label>
        <textarea
          value={formData.local_rules || ''}
          onChange={(e) => setFormData({ ...formData, local_rules: e.target.value })}
          className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-pfand-green"
          rows="3"
          placeholder="z.B. In Hof werden kompostierbare Tüten in der Biotonne akzeptiert. Keine Abholung am 3. Oktober."
        />
        <p className="text-xs text-gray-500 mt-1">
          Diese Regeln werden oben im Abfall-Ratgeber der Bürger angezeigt.
        </p>
      </div>

      <div className="flex gap-2 pt-4 border-t">
        <button type="submit" className="flex-1 bg-pfand-green text-white py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-green-700 transition"><Save size={18} /> Speichern</button>
      </div>
    </form>
  );
}
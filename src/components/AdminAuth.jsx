import { useState } from 'react';
import { ArrowLeft, LogIn, Eye, EyeOff, Mail, Key } from 'lucide-react';
import { getAdminPassword } from '../utils/municipalRules';
import { supabase } from '../supabaseClient';

export default function AdminAuth({ onLogin, onGoToRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [adminAccounts, setAdminAccounts] = useState([]);

const handleSubmit = async (e) => {
  e.preventDefault();
  setError('');
  setLoading(true);

  // ✅ Utiliser .ilike() au lieu de .eq() pour ignorer la casse
  const { data, error: supabaseError } = await supabase
    .from('cities')
    .select('id, name, plz, address, email, password_hash, logo, rules, collection_days')
    .ilike('email', email.trim())
    .single();

  setLoading(false);

  if (supabaseError || !data) {
    setError('E-Mail oder Passwort falsch');
    return;
  }

  if (data.password_hash !== password) {
    setError('E-Mail oder Passwort falsch');
    return;
  }

  onLogin(data);
};

  const handleRecoverCredentials = async () => {
    const { data, error: queryError } = await supabase
      .from('cities')
      .select('name, email, password_hash')
      .not('email', 'is', null);

    if (queryError || !data || data.length === 0) {
      alert(`Keine Admin-Konten in der Datenbank gefunden.\n\nStandard-Passwort (Demo): ${getAdminPassword()}`);
      return;
    }
    setAdminAccounts(data);
    setShowRecovery(true);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
        <div className="flex items-center mb-6">
          {/* ✅ Flèche → page d'enregistrement mairie */}
          <button
            onClick={onGoToRegister}
            className="text-pfand-green hover:text-green-700 p-2 -ml-2"
            title="Neues Konto registrieren"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-2xl font-bold text-gray-800 text-center flex-1">Admin-Login</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">E-Mail</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green focus:border-transparent" placeholder="admin@stadt.de" required />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Passwort</label>
            <div className="relative">
              <input type={showPwd ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-3 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green focus:border-transparent" placeholder="Ihr Passwort" required />
              <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {showPwd ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <button type="submit" disabled={loading} className="w-full bg-pfand-green text-white py-3 rounded-lg font-medium hover:bg-green-700 transition disabled:opacity-50 flex items-center justify-center gap-2">
            <LogIn size={20} />
            {loading ? 'Anmeldung...' : 'Anmelden'}
          </button>

          <button type="button" onClick={handleRecoverCredentials} className="mt-1 w-full text-sm text-gray-500 hover:text-pfand-green transition text-center flex items-center justify-center gap-1">
            <Key size={14} /> Passwort oder E-Mail vergessen?
          </button>

          {/* ✅ Lien explicite vers l'inscription */}
          <button type="button" onClick={onGoToRegister} className="w-full text-sm text-pfand-green hover:underline transition text-center">
            Noch kein Konto? Jetzt registrieren
          </button>
        </form>

        {showRecovery && (
          <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-blue-800 flex items-center gap-2"><Mail size={18} /> Ihre Admin-Konten</h3>
              <button onClick={() => setShowRecovery(false)} className="text-blue-600 hover:text-blue-800 text-sm">✕ Schließen</button>
            </div>
            <p className="text-xs text-blue-700 mb-3">Demo-Hinweis: In Produktion würden diese Daten per E-Mail gesendet.</p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {adminAccounts.map((acc, idx) => (
                <div key={idx} className="bg-white p-3 rounded border border-blue-100 text-sm">
                  <p className="font-bold text-gray-800">{acc.name}</p>
                  <p className="text-xs text-gray-600">📧 {acc.email}</p>
                  <p className="text-xs text-gray-600">🔑 {acc.password_hash}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
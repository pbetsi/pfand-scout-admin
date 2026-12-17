import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, UserPlus, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../supabaseClient';

export default function AdminRegister({ onBack, onRegisterSuccess }) {
  const [form, setForm] = useState({
    name: '', plz: '', address: '', email: '', password: '', confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwörter stimmen nicht überein');
      return;
    }
    if (form.password.length < 4) {
      setError('Passwort muss mindestens 4 Zeichen haben');
      return;
    }
    if (!form.name || !form.plz || !form.email) {
      setError('Bitte füllen Sie alle Pflichtfelder aus');
      return;
    }

    setLoading(true);

    try {
      // ✅ PRÉ-CHECK : l'e-mail existe-t-il déjà ? (évite le 409)
 // ✅ PRÉ-CHECK : l'e-mail existe-t-il déjà ? (insensible à la casse)
const { data: existing } = await supabase
  .from('cities')
  .select('id, name')
  .ilike('email', form.email.trim())
  .maybeSingle();

      if (existing) {
        if (mountedRef.current) {
          setError('Diese E-Mail-Adresse wird bereits verwendet. Bitte melden Sie sich an.');
          setLoading(false);
          // Petit délai pour laisser lire le message, puis retour au login
          setTimeout(() => { if (mountedRef.current) onBack(); }, 2500);
        }
        return;
      }

      // ✅ INSERT (pas de .single() → plus de 406 ; tableau via .select())
      const newId = form.name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now();

      const { data, error: insertError } = await supabase
        .from('cities')
        .insert([{
          id: newId,
          name: form.name,
          plz: form.plz,
          address: form.address,
          email: form.email.toLowerCase(),
          password_hash: form.password,
          logo: null,
          rules: {
            gelber_sack: 'Gelber Sack',
            papiermuell: 'Papiertonne',
            biomuell: 'Biotonne',
            restmuell: 'Restmüll',
            glas: 'Altglas-Container'
          },
          collection_days: {}
        }])
        .select();

      if (insertError) {
        if (mountedRef.current) {
          const msg = (insertError.code === '23505' || insertError.status === 409)
            ? 'Diese E-Mail-Adresse wird bereits verwendet. Bitte melden Sie sich an.'
            : 'Fehler beim Erstellen: ' + (insertError.message || 'unbekannt');
          setError(msg);
          setLoading(false);
        }
        return;
      }

      // ✅ SUCCÈS : pas de setLoading ici (le parent démonte ce composant)
      const created = Array.isArray(data) ? data[0] : data;
      onRegisterSuccess(created);

    } catch (err) {
      // Filet de sécurité : le bouton ne reste JAMAIS bloqué
      if (mountedRef.current) {
        setError('Unerwarteter Fehler: ' + (err?.message || err));
        setLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
        <div className="flex items-center mb-6">
          <button onClick={onBack} className="text-pfand-green hover:text-green-700 p-2 -ml-2" title="Zurück zum Login">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-2xl font-bold text-gray-800 text-center flex-1">Kommune registrieren</h1>
        </div>

        <p className="text-sm text-gray-500 mb-6 text-center">
          Erstellen Sie Ihr Verwaltungskonto für {form.name || 'Ihre Stadt'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Stadtname *</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">PLZ *</label>
              <input type="text" value={form.plz} onChange={(e) => setForm({ ...form, plz: e.target.value })} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green" required />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Adresse (Rathaus)</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">E-Mail *</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Passwort *</label>
              <input type={showPwd ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green" required minLength={4} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Bestätigen *</label>
              <div className="relative">
                <input type={showPwd ? 'text' : 'password'} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} className="w-full p-2 pr-9 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pfand-green" required />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

         <button 
  type="submit" 
  disabled={loading} 
  className="w-full bg-pfand-green text-white py-3 rounded-lg font-medium hover:bg-green-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
>
  <span>{loading ? '⏳ Wird erstellt...' : 'Konto erstellen'}</span>
</button>

          <button type="button" onClick={onBack} className="w-full text-sm text-gray-500 hover:text-pfand-green transition text-center">
            ← Zurück zum Login
          </button>
        </form>
      </div>
    </div>
  );
}
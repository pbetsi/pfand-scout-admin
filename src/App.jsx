import { useState } from 'react';
import Admin from './components/Admin';
import Logo from './components/Logo';
import { Shield } from 'lucide-react';

function App() {
  // ⚙️ WHITE-LABEL : logo de la mairie (ex: 'https://www.hof.de/logo.png')
  const MUNICIPAL_LOGO = null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Barre de navigation ADMIN (différente de l'app citoyen) */}
      <div className="fixed top-0 left-0 right-0 bg-gray-900 shadow-sm py-2 px-4 flex justify-between items-center z-50 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <Logo size={28} municipalLogo={MUNICIPAL_LOGO} />
          <h1 className="text-lg font-bold text-white tracking-tight">
            Pfand-Scout DE
          </h1>
          <span className="ml-2 text-xs bg-yellow-500 text-gray-900 px-2 py-0.5 rounded-full font-bold">
            ADMIN
          </span>
        </div>
        <div className="flex items-center gap-2 text-gray-300 text-sm">
          <Shield size={16} />
          <span>Kommunen-Portal</span>
        </div>
      </div>

      <div className="pt-16">
        {/* Le composant Admin gère lui-même le login + le dashboard */}
        <Admin onBack={() => {}} />
      </div>
    </div>
  );
}

export default App;
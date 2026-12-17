import { useState, useEffect } from 'react';
import { ArrowLeft, TrendingUp, Users, Scan, Award, DollarSign } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement } from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { supabase } from '../supabaseClient';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement);

export default function AdminDashboard({ city, onBack }) {
  const [stats, setStats] = useState(null);
  const [scansByDay, setScansByDay] = useState([]);
  const [topWaste, setTopWaste] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, [city.id]);

  const loadStats = async () => {
    setLoading(true);
    
    // 1. Stats globales de la ville
    const { data: statsData } = await supabase
      .from('city_stats')
      .select('*')
      .eq('city_id', city.id)
      .single();
    
    // 2. Scans par jour (7 derniers jours)
    const { data: dailyScans } = await supabase
      .from('scan_logs')
      .select('created_at')
      .eq('city_id', city.id)
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
      .order('created_at', { ascending: true });
    
    // 3. Top déchets (erreurs fréquentes)
    const { data: topWasteData } = await supabase
      .from('scan_logs')
      .select('waste_type, bin_name')
      .eq('city_id', city.id)
      .limit(100);

    if (statsData) setStats(statsData);
    
    // Agréger les scans par jour
    if (dailyScans) {
      const byDay = {};
      for (let i = 6; i >= 0; i--) {
        const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const key = date.toLocaleDateString('de-DE', { weekday: 'short' });
        byDay[key] = 0;
      }
      dailyScans.forEach(scan => {
        const date = new Date(scan.created_at);
        const key = date.toLocaleDateString('de-DE', { weekday: 'short' });
        if (byDay[key] !== undefined) byDay[key]++;
      });
      setScansByDay(byDay);
    }

    // Top déchets
    if (topWasteData) {
      const counts = {};
      topWasteData.forEach(s => {
        const key = s.bin_name || s.waste_type;
        counts[key] = (counts[key] || 0) + 1;
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
      setTopWaste(sorted);
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Statistiken werden geladen...</p>
      </div>
    );
  }

  // Données pour les graphiques
  const barData = {
    labels: Object.keys(scansByDay),
    datasets: [{
      label: 'Scans par jour',
      data: Object.values(scansByDay),
      backgroundColor: '#10b981',
    }]
  };

  const doughnutData = {
    labels: topWaste.map(w => w[0]),
    datasets: [{
      data: topWaste.map(w => w[1]),
      backgroundColor: ['#fbbf24', '#60a5fa', '#a78bfa', '#f87171', '#34d399'],
    }]
  };

  const participationRate = stats?.total_citizens > 0 
    ? ((stats.active_citizens / stats.total_citizens) * 100).toFixed(1) 
    : 0;

  const estimatedSavings = stats?.total_scans * 0.15; // 0.15€ économisé par scan

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center mb-6">
          <button onClick={onBack} className="text-pfand-green hover:text-green-700 p-2">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-2xl font-bold text-gray-800 ml-3">Dashboard Statistiken</h1>
          <span className="ml-3 text-sm text-gray-500">{city.name}</span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg shadow-sm border-l-4 border-blue-500">
            <Users className="text-blue-500 mb-2" size={24} />
            <p className="text-2xl font-bold text-gray-800">{stats?.total_citizens || 0}</p>
            <p className="text-xs text-gray-500">Bürger registriert</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border-l-4 border-green-500">
            <Scan className="text-green-500 mb-2" size={24} />
            <p className="text-2xl font-bold text-gray-800">{stats?.total_scans || 0}</p>
            <p className="text-xs text-gray-500">Gesamt-Scans</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border-l-4 border-purple-500">
            <TrendingUp className="text-purple-500 mb-2" size={24} />
            <p className="text-2xl font-bold text-gray-800">{participationRate}%</p>
            <p className="text-xs text-gray-500">Aktive Bürger</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border-l-4 border-yellow-500">
            <DollarSign className="text-yellow-500 mb-2" size={24} />
            <p className="text-2xl font-bold text-gray-800">{estimatedSavings.toFixed(0)}€</p>
            <p className="text-xs text-gray-500">Geschätzte Ersparnis</p>
          </div>
        </div>

        {/* Graphiques */}
        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <div className="bg-white p-6 rounded-lg shadow-sm">
            <h3 className="font-bold text-gray-800 mb-4">Scans der letzten 7 Tage</h3>
            <Bar data={barData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
          </div>
          <div className="bg-white p-6 rounded-lg shadow-sm">
            <h3 className="font-bold text-gray-800 mb-4">Top 5 Abfallarten</h3>
            <Doughnut data={doughnutData} options={{ responsive: true }} />
          </div>
        </div>

        {/* Détails */}
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <h3 className="font-bold text-gray-800 mb-4">Detaillierte Statistiken</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Scans letzte 7 Tage</p>
              <p className="text-xl font-bold text-gray-800">{stats?.scans_last_7_days || 0}</p>
            </div>
            <div>
              <p className="text-gray-500">Scans letzte 30 Tage</p>
              <p className="text-xl font-bold text-gray-800">{stats?.scans_last_30_days || 0}</p>
            </div>
            <div>
              <p className="text-gray-500">Ø Punkte pro Scan</p>
              <p className="text-xl font-bold text-gray-800">{stats?.avg_points_per_scan?.toFixed(1) || 0}</p>
            </div>
            <div>
              <p className="text-gray-500">Aktive Bürger (30T)</p>
              <p className="text-xl font-bold text-gray-800">{stats?.active_citizens || 0}</p>
            </div>
            <div>
              <p className="text-gray-500">Gesamtpunkte verteilt</p>
              <p className="text-xl font-bold text-gray-800">{stats?.total_points_distributed || 0}</p>
            </div>
            <div>
              <p className="text-gray-500">CO₂ geschätzt gespart</p>
              <p className="text-xl font-bold text-green-600">{(stats?.total_scans * 0.05).toFixed(1)} kg</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
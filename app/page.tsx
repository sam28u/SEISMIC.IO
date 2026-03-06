'use client'

import dynamic from 'next/dynamic'
import { useState, useEffect, useCallback, useMemo } from 'react'

interface Earthquake {
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    url: string;
  };
  geometry: {
    coordinates: [number, number, number]; 
  };
}

interface WeatherData {
  main: { temp: number; humidity: number };
  weather: Array<{ description: string; icon: string }>;
  wind: { speed: number };
}

const Map = dynamic(() => import('@/components/Map'), {
  ssr: false,
  loading: () => (
    <div className="h-125 w-full bg-slate-900/40 animate-pulse rounded-2xl border border-white/5 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Syncing Satellite Data</p>
      </div>
    </div>
  )
});

const API_KEY = process.env.NEXT_PUBLIC_WEATHER_KEY ;

export default function SeismicDashboard() {
  const [mounted, setMounted] = useState(false);
  const [quakes, setQuakes] = useState<Earthquake[]>([]);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [localWeather, setLocalWeather] = useState<WeatherData | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<Earthquake | null>(null);
  const [pointWeather, setPointWeather] = useState<WeatherData | null>(null);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);

  const fetchWeather = useCallback(async (lat: number, lon: number): Promise<WeatherData | null> => {
    try {
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`
      );
      if (!res.ok) throw new Error('Weather fetch failed');
      return await res.json();
    } catch (e) {
      console.error(e);
      return null;
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const quakeRes = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
      const quakeData = await quakeRes.json();
      setQuakes(quakeData.features);

      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(async (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLoc(coords);
          const weather = await fetchWeather(coords.lat, coords.lng);
          setLocalWeather(weather);
        }, (err) => console.warn("Location blocked by user"));
      }
    };
    init();
  }, [fetchWeather]);

  const handlePointSelect = useCallback(async (quake: Earthquake) => {
    setSelectedPoint(quake);
    setPointWeather(null);
    setIsWeatherLoading(true);

    const [lng, lat] = quake.geometry.coordinates;
    const weather = await fetchWeather(lat, lng);
    setPointWeather(weather);
    setIsWeatherLoading(false);
  }, [fetchWeather]);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <main className="min-h-screen bg-[#020617] text-slate-100 p-4 lg:p-10 selection:bg-cyan-500/30">
      <div className="max-w-400 mx-auto grid grid-cols-1 lg:grid-cols-4 gap-10">

        <section className="lg:col-span-3 space-y-8">
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/5 pb-6">
            <div className="space-y-1">
              <h1 className="text-5xl font-black tracking-tighter italic bg-linear-to-br from-white via-slate-400 to-slate-700 bg-clip-text text-transparent">
                SEISMIC.IO
              </h1>
              <p className="text-slate-500 text-xs font-bold uppercase tracking-[0.3em]">Advanced Tectonic Surveillance</p>
            </div>
            <div className="flex items-center gap-6 text-xs font-black uppercase tracking-widest">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                <span className="text-emerald-500">System Nominal</span>
              </div>
              <div className="px-4 py-2 rounded-lg bg-white/5 border border-white/10">
                {mounted ? new Date().toLocaleDateString() : 'Loading...'}
              </div>
            </div>
          </header>

          <Map earthquakes={quakes} userLocation={userLoc} onSelectPoint={handlePointSelect} />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <BentoCard
              label="Active Nodes"
              value={quakes.length}
              subValue="Global Sensors Reporting"
              accent="amber"
            />
            <BentoCard
              label="Atmosphere"
              value={localWeather ? `${Math.round(localWeather.main.temp)}°C` : '--'}
              subValue={localWeather?.weather[0].description || "Waiting for signal..."}
              accent="cyan"
            />
            <BentoCard
              label="Your Vector"
              value={userLoc ? `${userLoc.lat.toFixed(2)}, ${userLoc.lng.toFixed(2)}` : 'Searching...'}
              subValue="Global Position System"
              accent="slate"
            />
          </div>
        </section>

        <aside className="relative">
          <div className="sticky top-10 space-y-6">
            <div className="bg-white/2 backdrop-blur-3xl border border-white/10 rounded-4xl p-8 min-h-175 flex flex-col shadow-2xl">
              <div className="flex items-center justify-between mb-10">
                <h2 className="text-lg font-black uppercase tracking-tighter">Telemetry</h2>
                <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-[10px]">01</div>
              </div>

              {selectedPoint ? (
                <div className="flex-1 space-y-10 animate-in fade-in slide-in-from-right-8 duration-700">
                  <div className="space-y-4">
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Location Identity</p>
                      <h3 className="text-xl font-bold leading-tight">{selectedPoint.properties.place}</h3>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <StatBlock label="Magnitude" value={selectedPoint.properties.mag} highlight="rose" />
                      <StatBlock label="Depth" value={`${selectedPoint.geometry.coordinates[2]}km`} />
                    </div>
                  </div>

                  <div className="space-y-6">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Environment Sync</p>
                    {isWeatherLoading ? (
                      <div className="space-y-4">
                        <div className="h-24 bg-white/5 rounded-2xl animate-pulse" />
                        <div className="grid grid-cols-2 gap-4">
                          <div className="h-20 bg-white/5 rounded-2xl animate-pulse" />
                          <div className="h-20 bg-white/5 rounded-2xl animate-pulse" />
                        </div>
                      </div>
                    ) : pointWeather ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-6 bg-cyan-500/5 border border-cyan-500/10 rounded-2xl group">
                          <span className="text-5xl font-black">{Math.round(pointWeather.main.temp)}°C</span>
                          <img
                            src={`https://openweathermap.org/img/wn/${pointWeather.weather[0].icon}@4x.png`}
                            alt="weather"
                            className="w-20 h-20 group-hover:scale-110 transition-transform"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <StatBlock label="Humidity" value={`${pointWeather.main.humidity}%`} />
                          <StatBlock label="Wind" value={`${pointWeather.wind.speed}m/s`} />
                        </div>
                      </div>
                    ) : (
                      <p className="text-slate-600 text-xs italic">Awaiting atmospheric handshake...</p>
                    )}
                  </div>

                  <button
                    onClick={() => setSelectedPoint(null)}
                    className="mt-auto w-full py-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 text-[10px] font-black uppercase tracking-[0.2em] transition-all"
                  >
                    Clear Feed
                  </button>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                  <div className="w-24 h-24 rounded-full border border-dashed border-slate-800 flex items-center justify-center animate-[spin_20s_linear_infinite] mb-6">
                    <div className="w-2 h-2 rounded-full bg-slate-800" />
                  </div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-2">No Active Point</p>
                  <p className="text-slate-600 text-xs leading-relaxed">Select a seismic node on the primary display to initialize satellite deep-scan.</p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </main>
  )
}

function BentoCard({ label, value, subValue, accent }: { label: string, value: string | number, subValue: string, accent: string }) {
  const accentColors: any = {
    amber: 'text-amber-500',
    cyan: 'text-cyan-400',
    slate: 'text-slate-300'
  };

  return (
    <div className="group bg-white/2 border border-white/10 p-8 rounded-4xl hover:bg-white/4 hover:border-white/20 transition-all duration-500">
      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 group-hover:text-slate-300 transition-colors">{label}</p>
      <div className="flex flex-col gap-1">
        <span className={`text-4xl font-black tracking-tighter ${accentColors[accent]}`}>{value}</span>
        <span className="text-[10px] text-slate-600 font-bold uppercase">{subValue}</span>
      </div>
    </div>
  )
}

function StatBlock({ label, value, highlight }: { label: string, value: string | number, highlight?: string }) {
  return (
    <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">{label}</p>
      <p className={`text-2xl font-black tracking-tight ${highlight === 'rose' ? 'text-rose-500' : 'text-white'}`}>
        {value}
      </p>
    </div>
  )
}
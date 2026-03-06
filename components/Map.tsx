"use client";

import { useMemo, useEffect, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { useTheme } from "next-themes";
import "leaflet/dist/leaflet.css";

interface MapProps {
  earthquakes: any[];
  userLocation: { lat: number; lng: number } | null;
  onSelectPoint: (quake: any) => void;
}

const fixLeafletIcons = () => {
  if (typeof window !== "undefined") {
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
      iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
    });
  }
};

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  const hasCentered = useRef(false);

  useEffect(() => {
    if (center && center[0] !== 0 && !hasCentered.current) {
      map.flyTo(center, 5, { duration: 1.5 });
      hasCentered.current = true; 
    }
  }, [center, map]);

  return null;
}

export default function Map({ earthquakes, userLocation, onSelectPoint }: MapProps) {
  const { theme } = useTheme();

  useEffect(() => {
    fixLeafletIcons();
  }, []);

  const tileUrl = useMemo(() => 
    theme === "dark" 
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
  , [theme]);

  const canvasRenderer = useMemo(() => {
    if (typeof window !== "undefined") return L.canvas({ padding: 0.5 });
    return null;
  }, []);

  const markers = useMemo(() => {
    return earthquakes.map((quake) => {
      const { mag, place, time } = quake.properties;
      const [lng, lat] = quake.geometry.coordinates;
      const isSignificant = mag > 5;
      
      const color = isSignificant ? "#f43f5e" : (theme === "dark" ? "#fbbf24" : "#d97706");
      const date = new Date(time).toLocaleTimeString();

      return (
        <CircleMarker
          key={quake.id}
          center={[lat, lng]}
          radius={mag * 3}
          pathOptions={{
            color: color,
            fillColor: color,
            fillOpacity: 0.6,
            weight: 1,
          }}
          eventHandlers={{
            click: (e) => {
              L.DomEvent.stopPropagation(e);
              onSelectPoint(quake);
            },
            mouseover: (e) => e.target.openPopup(),
            mouseout: (e) => e.target.closePopup(),
          }}
        >
          <Popup closeButton={false} autoPan={false}>
             <div className="p-1 font-sans text-slate-800">
              <div className="flex items-center justify-between mb-1 gap-4">
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${isSignificant ? 'bg-rose-500 text-white' : 'bg-amber-400 text-slate-900'}`}>
                  MAG {mag.toFixed(1)}
                </span>
                <span className="text-[9px] text-slate-400 font-bold">{date}</span>
              </div>
              <p className="text-[11px] font-bold leading-tight">{place}</p>
            </div>
          </Popup>
        </CircleMarker>
      );
    });
  }, [earthquakes, onSelectPoint, theme]);

  return (
    <div className="h-125 w-full rounded-[2.5rem] overflow-hidden border border-black/5 dark:border-white/10 shadow-2xl relative z-0">
      <MapContainer
        center={[20, 0]}
        zoom={2}
        minZoom={2}
        maxBounds={[[-90, -180], [90, 180]]}
        worldCopyJump={true}
        className="h-full w-full"
        zoomSnap={0.5}
      >
        <TileLayer 
          attribution='&copy; CartoDB' 
          url={tileUrl} 
          key={tileUrl} 
        />
        {userLocation && <ChangeView center={[userLocation.lat, userLocation.lng]} />}
        {markers}
      </MapContainer>
    </div>
  );
}
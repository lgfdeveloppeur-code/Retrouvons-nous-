import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Lock, MapPin, Navigation, ShieldCheck, ShieldOff } from 'lucide-react';
import { type LivePlayerLocation } from '../lib/locationService';
import { getInitials } from './AvatarPicker';

interface MapViewProps {
  players: LivePlayerLocation[];
  viewerId: string;
  isAdminMode?: boolean;
  viewerAuthorized?: boolean;
  geoStatus: 'idle' | 'watching' | 'denied' | 'unsupported';
  roomCode?: string | null;
  onRequestLocation: () => void;
  onToggleAuthorizePlayer?: (playerId: string, enabled: boolean) => void;
  onToggleAuthorizeRoom?: (roomCode: string, enabled: boolean) => void;
  authorizedRoomCodes?: string[];
  onBackHome?: () => void;
}

function escapeHtml(raw: string): string {
  return String(raw || '').replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

function formatAgo(ts: number): string {
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 10) return 'à l’instant';
  if (sec < 60) return `il y a ${sec} s`;
  const min = Math.round(sec / 60);
  if (min < 60) return `il y a ${min} min`;
  return `il y a ${Math.round(min / 60)} h`;
}

export const MapView: React.FC<MapViewProps> = ({
  players,
  viewerId,
  isAdminMode = false,
  viewerAuthorized = false,
  geoStatus,
  roomCode = null,
  onRequestLocation,
  onToggleAuthorizePlayer,
  onToggleAuthorizeRoom,
  authorizedRoomCodes = [],
  onBackHome,
}) => {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const didFitRef = useRef(false);

  // Initialize Leaflet with free public OpenStreetMap tiles (zero API key required)
  useEffect(() => {
    if (!mapElRef.current || mapInstanceRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [48.8566, 2.3522],
      zoom: 5,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      didFitRef.current = false;
    };
  }, []);

  // Update markers, accuracy circles, and movement trails dynamically
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const coords: Array<[number, number]> = [];
    for (const p of players) {
      coords.push([p.lat, p.lng]);

      // Movement trail polyline
      if (p.trail && p.trail.length >= 2) {
        L.polyline(
          p.trail.map((pt) => [pt.lat, pt.lng] as [number, number]),
          {
            color: p.id === viewerId ? '#7C223D' : '#2E5A46',
            weight: 3,
            opacity: 0.55,
            dashArray: '6 6',
          },
        ).addTo(group);
      }

      // Accuracy circle
      if (p.accuracy && p.accuracy > 0 && p.accuracy < 2500) {
        L.circle([p.lat, p.lng], {
          radius: p.accuracy,
          color: p.id === viewerId ? '#7C223D' : '#2E5A46',
          fillColor: p.id === viewerId ? '#7C223D' : '#2E5A46',
          fillOpacity: 0.08,
          weight: 1,
        }).addTo(group);
      }

      const ringColor = p.id === viewerId ? '#7C223D' : p.authorized ? '#2E5A46' : '#B88A44';
      const innerHtml = p.avatarDataUrl
        ? `<img src="${escapeHtml(p.avatarDataUrl)}" alt="" style="width:36px;height:36px;border-radius:9999px;object-fit:cover;display:block;" />`
        : `<div style="width:36px;height:36px;border-radius:9999px;background:#EFE6DC;color:#7C223D;font-family:Georgia,serif;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;">${escapeHtml(getInitials(p.name))}</div>`;

      const icon = L.divIcon({
        className: 'rn-map-marker',
        html: `<div style="width:42px;height:42px;border-radius:9999px;padding:2px;background:${ringColor};box-shadow:0 4px 14px rgba(30,24,33,0.28);display:flex;align-items:center;justify-content:center;">${innerHtml}</div>`,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });

      const marker = L.marker([p.lat, p.lng], { icon }).addTo(group);
      marker.bindPopup(
        `<div style="font-family:system-ui,sans-serif;font-size:12px;line-height:1.4;min-width:140px;">
          <strong style="color:#1E1821;">${escapeHtml(p.name)}</strong><br/>
          ${p.roomCode ? `Salon : <b>${escapeHtml(p.roomCode)}</b><br/>` : ''}
          <span>Mis à jour ${escapeHtml(formatAgo(p.updatedAtMs))}</span>
          ${p.accuracy ? `<br/><span>Précision : ~${Math.round(p.accuracy)} m</span>` : ''}
        </div>`,
      );
    }

    if (coords.length > 0 && !didFitRef.current) {
      didFitRef.current = true;
      if (coords.length === 1) {
        map.setView(coords[0], 13);
      } else {
        map.fitBounds(L.latLngBounds(coords), { padding: [48, 48], maxZoom: 15 });
      }
    }
  }, [players, viewerId]);

  const roomIsAuth = Boolean(roomCode && authorizedRoomCodes.includes(roomCode));

  return (
    <div className={isAdminMode ? 'space-y-5' : 'max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-24 space-y-6'}>
      {!isAdminMode && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#2E5A46] mb-1.5 inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Carte en direct · OpenStreetMap</span>
            </p>
            <h1 className="font-serif text-4xl font-medium text-[#1E1821]">
              Partage de position
            </h1>
            <p className="text-sm text-[#6A5F69] mt-1">
              Visualisez votre position et — uniquement si l’espace pro l’autorise — celle de votre partenaire ou de votre groupe.
            </p>
          </div>
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="px-4 py-2.5 min-h-[40px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821]"
            >
              Retour
            </button>
          )}
        </div>
      )}

      {/* Privacy & Geolocation Status Bar */}
      <div className="rounded-2xl bg-white border border-[#E6DFD5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 text-xs sm:text-sm">
          {isAdminMode || viewerAuthorized ? (
            <ShieldCheck className="w-5 h-5 text-[#2E5A46] shrink-0" aria-hidden="true" />
          ) : (
            <Lock className="w-5 h-5 text-[#B88A44] shrink-0" aria-hidden="true" />
          )}
          <div>
            <div className="font-medium text-[#1E1821]">
              {isAdminMode
                ? `Supervision dynamique : ${players.length} joueur(s) géolocalisé(s)`
                : viewerAuthorized
                  ? 'Partage entre joueurs autorisé par l’espace pro'
                  : 'En attente d’autorisation de l’espace pro pour voir les autres joueurs'}
            </div>
            <div className="text-xs text-[#6A5F69]">
              {geoStatus === 'watching'
                ? 'Localisation GPS active en temps réel.'
                : geoStatus === 'denied'
                  ? 'Localisation refusée dans le navigateur. Autorisez-la dans les paramètres du site.'
                  : geoStatus === 'unsupported'
                    ? 'Ce navigateur ne prend pas en charge la géolocalisation.'
                    : 'Cliquez sur « Activer ma position » pour apparaître sur la carte.'}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdminMode && roomCode && onToggleAuthorizeRoom && (
            <button
              type="button"
              onClick={() => onToggleAuthorizeRoom(roomCode, !roomIsAuth)}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-medium border ${
                roomIsAuth
                  ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
                  : 'bg-[#FAF8F5] border-[#E6DFD5] text-[#1E1821]'
              }`}
            >
              {roomIsAuth ? `Salon ${roomCode} autorisé` : `Autoriser salon ${roomCode}`}
            </button>
          )}
          {!isAdminMode && (
            <button
              type="button"
              onClick={onRequestLocation}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#7C223D] text-white text-xs font-medium hover:bg-[#641B31]"
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{geoStatus === 'watching' ? 'Actualiser ma position' : 'Activer ma position'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Leaflet Map Container */}
      <div className="rounded-2xl overflow-hidden border border-[#E6DFD5] bg-[#EFE9E1] relative">
        <div ref={mapElRef} className="w-full h-[380px] sm:h-[460px] z-0" />
        {players.length === 0 && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-xl bg-white/95 border border-[#E6DFD5] px-4 py-3 text-xs text-[#6A5F69] text-center shadow-sm">
            Aucune position active reçue pour le moment. Les marqueurs et tracés apparaîtront automatiquement dès qu’un joueur active sa localisation.
          </div>
        )}
      </div>

      {/* Player List & Pro Authorization Controls */}
      {players.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {players.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white border border-[#E6DFD5] p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="font-medium text-sm text-[#1E1821] truncate">
                  {p.name} {p.id === viewerId ? '(vous)' : ''}
                </div>
                <div className="text-[11px] text-[#6A5F69] lining-nums tabular-nums">
                  {p.roomCode ? `Salon ${p.roomCode} · ` : ''}
                  {formatAgo(p.updatedAtMs)}
                  {p.trail.length > 1 ? ` · ${p.trail.length} pts` : ''}
                </div>
                <div className="text-[11px] text-[#6A5F69]/80 font-mono">
                  {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                </div>
              </div>
              {isAdminMode && onToggleAuthorizePlayer && (
                <button
                  type="button"
                  onClick={() => onToggleAuthorizePlayer(p.id, !p.authorized)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] font-medium border shrink-0 ${
                    p.authorized
                      ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
                      : 'bg-[#FAF8F5] border-[#E6DFD5] text-[#8E1C2E]'
                  }`}
                >
                  {p.authorized ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Autorisé</span>
                    </>
                  ) : (
                    <>
                      <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Autoriser</span>
                    </>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

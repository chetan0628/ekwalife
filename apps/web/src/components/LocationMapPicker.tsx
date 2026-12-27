import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Default map center over Karnataka, India: [latitude, longitude]
export const KARNATAKA_CENTER: [number, number] = [14.5204, 75.7224];
export const KARNATAKA_DEFAULT_ZOOM = 7;

export interface NamedCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Converts named API coordinates to Leaflet's [latitude, longitude] tuple.
 */
export function toLeafletLatLng(coords: NamedCoordinates): [number, number] {
  return [coords.latitude, coords.longitude];
}

/**
 * Converts Leaflet's { lat, lng } object back to named API coordinates.
 */
export function fromLeafletLatLng(latLng: { lat: number; lng: number }): NamedCoordinates {
  return {
    latitude: Number(latLng.lat.toFixed(6)),
    longitude: Number(latLng.lng.toFixed(6)),
  };
}

export interface LocationMapPickerProps {
  latitude: string;
  longitude: string;
  onSelectLocation: (coords: NamedCoordinates) => void;
  tileErrorText?: string;
}

const pinIcon = L.divIcon({
  className: 'ekwalife-map-pin',
  html: '<div style="width:22px;height:22px;border-radius:9999px;background:#1b5e3a;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

/**
 * Interactive OpenStreetMap picker (lazy-loaded) synced two-way with latitude/longitude inputs.
 */
export default function LocationMapPicker({
  latitude,
  longitude,
  onSelectLocation,
  tileErrorText = 'Map tiles could not load. You can still enter latitude and longitude manually below.',
}: LocationMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [tileFailed, setTileFailed] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KARNATAKA_CENTER,
      zoom: KARNATAKA_DEFAULT_ZOOM,
    });

    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });

    tiles.on('tileerror', () => {
      setTileFailed(true);
    });
    tiles.addTo(map);

    const placeOrMoveMarker = (latLng: L.LatLng) => {
      const named = fromLeafletLatLng(latLng);
      if (!markerRef.current) {
        const marker = L.marker(toLeafletLatLng(named), {
          draggable: true,
          icon: pinIcon,
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onSelectRef.current(fromLeafletLatLng(pos));
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng(toLeafletLatLng(named));
      }
      onSelectRef.current(named);
    };

    map.on('click', (e: L.LeafletMouseEvent) => {
      placeOrMoveMarker(e.latlng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Sync manual latitude/longitude input changes back to the map pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const lat = Number(latitude.trim());
    const lng = Number(longitude.trim());
    const validLat = latitude.trim() !== '' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
    const validLng = longitude.trim() !== '' && Number.isFinite(lng) && lng >= -180 && lng <= 180;

    if (!validLat || !validLng) return;

    const target = toLeafletLatLng({ latitude: lat, longitude: lng });
    if (!markerRef.current) {
      const marker = L.marker(target, { draggable: true, icon: pinIcon }).addTo(map);
      marker.on('dragend', () => {
        onSelectRef.current(fromLeafletLatLng(marker.getLatLng()));
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(target);
    }

    map.setView(target, Math.max(map.getZoom(), 14));
  }, [latitude, longitude]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="w-full h-64 rounded-xl border-2 border-slate-300 overflow-hidden bg-slate-100"
        aria-label="Map picker for animal location"
      />
      {tileFailed && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
          {tileErrorText}
        </p>
      )}
    </div>
  );
}

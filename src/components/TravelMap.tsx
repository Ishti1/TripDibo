"use client";
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Globe2, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Trip } from '@/store/useTripStore';
import { tripStatus } from '@/lib/travel';
import {
  BANGLADESH_PATH,
  BD_REFERENCE_CITIES,
  projectBangladesh,
  projectWorld,
  resolveDestinationCoords,
  WORLD_PATHS,
  type GeoPoint,
} from '@/lib/geoCoords';

type MapMode = 'world' | 'bangladesh';
type PinFilter = 'all' | 'planned' | 'visited';

type MappedTrip = {
  trip: Trip;
  point: GeoPoint;
  status: 'Upcoming' | 'Ongoing' | 'Past';
};

const GEO_CACHE_KEY = 'tripdibo-geo-cache-v1';

function readGeoCache(): Record<string, GeoPoint> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(GEO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GeoPoint>) : {};
  } catch {
    return {};
  }
}

function writeGeoCache(cache: Record<string, GeoPoint>) {
  try {
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

export default function TravelMap({ trips }: { trips: Trip[] }) {
  const [geoCache, setGeoCache] = useState<Record<string, GeoPoint>>(() => readGeoCache());
  const [mode, setMode] = useState<MapMode | null>(null);
  const [pinFilter, setPinFilter] = useState<PinFilter>('all');
  const [zoom, setZoom] = useState(1);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

  // Resolve any unknown destinations in the background via OpenStreetMap Nominatim
  useEffect(() => {
    const missing = Array.from(
      new Set(
        trips
          .map((t) => t.destination.trim())
          .filter((dest) => dest && !resolveDestinationCoords(dest) && !geoCache[dest.toLowerCase()])
      )
    );
    if (!missing.length) return;

    let cancelled = false;
    (async () => {
      const updates: Record<string, GeoPoint> = {};
      for (const dest of missing.slice(0, 5)) {
        if (cancelled) break;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&q=${encodeURIComponent(dest)}`
          );
          if (!res.ok) continue;
          const rows = (await res.json()) as Array<{
            lat: string;
            lon: string;
            address?: { country?: string; country_code?: string };
          }>;
          if (rows[0]) {
            const lat = Number(rows[0].lat);
            const lng = Number(rows[0].lon);
            if (Number.isFinite(lat) && Number.isFinite(lng)) {
              const country = rows[0].address?.country || dest;
              const isBangladesh =
                rows[0].address?.country_code?.toLowerCase() === 'bd' ||
                country.toLowerCase().includes('bangladesh');
              updates[dest.toLowerCase()] = { lat, lng, country, isBangladesh };
            }
          }
        } catch {
          // ignore network errors offline
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setGeoCache((prev) => {
          const next = { ...prev, ...updates };
          writeGeoCache(next);
          return next;
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [trips, geoCache]);

  const mappedTrips: MappedTrip[] = useMemo(() => {
    const results: MappedTrip[] = [];
    for (const trip of trips) {
      const point =
        resolveDestinationCoords(trip.destination) ||
        geoCache[trip.destination.trim().toLowerCase()] ||
        null;
      if (!point) continue;
      results.push({ trip, point, status: tripStatus(trip) });
    }
    return results;
  }, [trips, geoCache]);

  const bdCount = mappedTrips.filter((m) => m.point.isBangladesh).length;
  const intlCount = mappedTrips.filter((m) => !m.point.isBangladesh).length;
  const activeMode: MapMode = mode ?? (bdCount > 0 && intlCount === 0 ? 'bangladesh' : 'world');

  const filteredPins = mappedTrips.filter((m) => {
    if (activeMode === 'bangladesh' && !m.point.isBangladesh) return false;
    if (pinFilter === 'visited') return m.status === 'Past';
    if (pinFilter === 'planned') return m.status !== 'Past';
    return true;
  });

  const visitedCount = mappedTrips.filter((m) => m.status === 'Past').length;
  const plannedCount = mappedTrips.filter((m) => m.status !== 'Past').length;
  const countryCount = new Set(mappedTrips.map((m) => m.point.country)).size;

  const selected =
    filteredPins.find((m) => m.trip.id === selectedTripId) ||
    mappedTrips.find((m) => m.trip.id === selectedTripId) ||
    null;

  const pinColor = (status: MappedTrip['status']) =>
    status === 'Past' ? '#2f7d5b' : status === 'Ongoing' ? '#2563eb' : 'var(--accent)';

  const svgWidth = activeMode === 'bangladesh' ? 500 : 1000;
  const svgHeight = activeMode === 'bangladesh' ? 560 : 500;
  const vbWidth = svgWidth / zoom;
  const vbHeight = svgHeight / zoom;
  // Center zoom around Bangladesh/South Asia when in World view if user has mostly BD/Asia trips
  const focusX = activeMode === 'world' && zoom > 1 ? 740 : svgWidth / 2;
  const focusY = activeMode === 'world' && zoom > 1 ? 195 : svgHeight / 2;
  const vbX = Math.max(0, Math.min(svgWidth - vbWidth, focusX - vbWidth / 2));
  const vbY = Math.max(0, Math.min(svgHeight - vbHeight, focusY - vbHeight / 2));

  return (
    <section className="travel-map-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR JOURNEY AT A GLANCE</span>
          <h2>Travel Map</h2>
          <p>
            {mappedTrips.length
              ? `${visitedCount} visited · ${plannedCount} planned · ${countryCount} ${countryCount === 1 ? 'country' : 'countries'}`
              : 'Add trips to pin your Bangladesh and international adventures.'}
          </p>
        </div>
        <div className="travel-map-controls">
          <div className="map-toggle" role="tablist" aria-label="Map region">
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'world'}
              className={activeMode === 'world' ? 'active' : ''}
              onClick={() => { setMode('world'); setZoom(1); }}
            >
              <Globe2 size={13} /> World ({mappedTrips.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'bangladesh'}
              className={activeMode === 'bangladesh' ? 'active' : ''}
              onClick={() => { setMode('bangladesh'); setZoom(1); }}
            >
              <MapPin size={13} /> Bangladesh ({bdCount})
            </button>
          </div>
        </div>
      </div>

      <div className="travel-map-toolbar">
        <div className="filter-tabs">
          {[
            { key: 'all' as const, label: 'All pins' },
            { key: 'planned' as const, label: `Planned (${plannedCount})` },
            { key: 'visited' as const, label: `Visited (${visitedCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={pinFilter === tab.key ? 'active' : ''}
              onClick={() => setPinFilter(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="map-legend">
          <span><i style={{ background: 'var(--accent)' }} /> Planned</span>
          <span><i style={{ background: '#2563eb' }} /> Ongoing</span>
          <span><i style={{ background: '#2f7d5b' }} /> Visited</span>
        </div>
      </div>

      <div className={`travel-map-frame ${activeMode}`}>
        <div className="map-zoom-controls">
          <button
            type="button"
            className="icon-button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.6, Math.round((z + 0.4) * 10) / 10))}
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.4) * 10) / 10))}
          >
            <Minus size={14} />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              className="icon-button"
              aria-label="Reset zoom"
              onClick={() => setZoom(1)}
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>

        <svg
          viewBox={`${vbX} ${vbY} ${vbWidth} ${vbHeight}`}
          className="travel-map-svg"
          role="img"
          aria-label={activeMode === 'bangladesh' ? 'Bangladesh travel map' : 'World travel map'}
          onClick={() => setSelectedTripId(null)}
        >
          {/* Subtle lat/lng grid lines */}
          {activeMode === 'world' ? (
            <>
              {[125, 250, 375].map((y) => (
                <line key={`h-${y}`} x1={0} y1={y} x2={1000} y2={y} className="map-grid-line" />
              ))}
              {[200, 400, 600, 800].map((x) => (
                <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={500} className="map-grid-line" />
              ))}
              {WORLD_PATHS.map((d, i) => (
                <path key={i} d={d} className="map-land" />
              ))}
            </>
          ) : (
            <>
              {[140, 280, 420].map((y) => (
                <line key={`h-${y}`} x1={0} y1={y} x2={500} y2={y} className="map-grid-line" />
              ))}
              {[125, 250, 375].map((x) => (
                <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={560} className="map-grid-line" />
              ))}
              <path d={BANGLADESH_PATH} className="map-land map-land-bd" />
              {BD_REFERENCE_CITIES.map((city) => {
                const [cx, cy] = projectBangladesh(city.lat, city.lng);
                return (
                  <g key={city.name} className="map-ref-city">
                    <circle cx={cx} cy={cy} r={2.2} />
                    <text x={cx + 6} y={cy + 3}>{city.name}</text>
                  </g>
                );
              })}
            </>
          )}

          {/* Trip Pins */}
          {filteredPins.map((item, index) => {
            const [rawX, rawY] =
              activeMode === 'bangladesh'
                ? projectBangladesh(item.point.lat, item.point.lng)
                : projectWorld(item.point.lat, item.point.lng);
            // Slight deterministic offset if multiple trips share identical coords
            const sameSpotIdx = filteredPins
              .slice(0, index)
              .filter((other) => other.point.lat === item.point.lat && other.point.lng === item.point.lng).length;
            const offsetAngle = sameSpotIdx * 1.4;
            const offsetDist = sameSpotIdx ? (activeMode === 'bangladesh' ? 9 : 11) / zoom : 0;
            const cx = rawX + Math.cos(offsetAngle) * offsetDist;
            const cy = rawY + Math.sin(offsetAngle) * offsetDist;
            const isSelected = selectedTripId === item.trip.id;
            const color = pinColor(item.status);
            const r = (activeMode === 'bangladesh' ? 7 : 6.5) / Math.sqrt(zoom);

            return (
              <g
                key={item.trip.id}
                className={`map-pin ${isSelected ? 'selected' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedTripId(isSelected ? null : item.trip.id);
                }}
              >
                <title>{`${item.trip.title} — ${item.trip.destination} (${item.status})`}</title>
                {item.status !== 'Past' && (
                  <circle cx={cx} cy={cy} r={r * 2} fill={color} className="map-pin-pulse" />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? r * 1.35 : r}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth={2 / Math.sqrt(zoom)}
                />
              </g>
            );
          })}
        </svg>

        {selected && (
          <div className="map-pin-popup" role="dialog" aria-label={selected.trip.title}>
            <div
              className="map-popup-thumb"
              style={{ backgroundImage: `url(${selected.trip.image})` }}
            />
            <div className="map-popup-body">
              <span
                className="map-popup-badge"
                style={{ color: pinColor(selected.status) }}
              >
                {selected.status === 'Past' ? 'Visited' : selected.status}
              </span>
              <strong>{selected.trip.title}</strong>
              <small>
                <MapPin size={11} /> {selected.trip.destination} · {selected.trip.dates}
              </small>
            </div>
            <Link href={`/trip/${selected.trip.id}`} className="button primary map-popup-cta">
              Open <ArrowUpRight size={14} />
            </Link>
          </div>
        )}

        {filteredPins.length === 0 && (
          <div className="map-empty-overlay">
            <span>
              {activeMode === 'bangladesh' && bdCount === 0
                ? 'No Bangladesh trips pinned yet.'
                : 'No trips match this filter yet.'}
            </span>
          </div>
        )}
      </div>

      {filteredPins.length > 0 && (
        <div className="map-pin-chips">
          {filteredPins.map((item) => (
            <button
              key={item.trip.id}
              type="button"
              className={`map-chip ${selectedTripId === item.trip.id ? 'active' : ''}`}
              onClick={() => setSelectedTripId(item.trip.id)}
            >
              <i style={{ background: pinColor(item.status) }} />
              <span>{item.trip.destination}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

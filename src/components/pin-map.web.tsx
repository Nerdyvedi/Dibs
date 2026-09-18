import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import { useEffect, useRef } from 'react';

import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  PINNED_MAP_ZOOM,
} from '@/constants/maps';
import { Colors } from '@/constants/theme';
import type { LatLng } from '@/lib/geocode';

export type PinMapProps = {
  /** Where the pin sits, or null to start from the centre of the city. */
  value: LatLng | null;
  onChange: (next: LatLng) => void;
  /** Recentre when a ZIP resolves, without moving a pin already placed. */
  center?: LatLng | null;
  height?: number;
};

/**
 * "Is the pin in the right spot?" — a map the host drags to their own door.
 *
 * The pin is placed by hand rather than looked up, which is the point: no
 * street address is sent anywhere, and the host is the only one who knows
 * which of four doors on the corner is theirs. What lands in Firestore is a
 * coordinate they confirmed, not a guess we made.
 *
 * Leaflet is imported inside the effect rather than at the top of the file.
 * `expo export` prerenders every route in Node to produce the static HTML, and
 * Leaflet reads `window` while it is being evaluated — a module-level import
 * fails the build outright. The effect only ever runs in a browser, and the
 * side benefit is that the library stays out of the initial bundle for the
 * pages that never show a map.
 *
 * The stylesheet import above is safe at module scope: Metro turns it into a
 * stylesheet rather than code, so there is nothing to execute during a
 * prerender.
 */
export function PinMap({ value, onChange, center, height = 260 }: PinMapProps) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const marker = useRef<Leaflet.Marker | null>(null);
  // Kept in a ref so the map is built once: rebinding on every render would
  // tear the map down mid-drag.
  const report = useRef(onChange);
  report.current = onChange;
  // Read inside an async effect, where a later render's value would be stale.
  const initial = useRef({ value, center });
  initial.current = { value, center };

  useEffect(() => {
    let cancelled = false;

    async function build() {
      const L = await import('leaflet');
      if (cancelled || !holder.current || map.current) return;

      const { value: pinned, center: around } = initial.current;
      const start = pinned ?? around ?? DEFAULT_MAP_CENTER;

      const instance = L.map(holder.current, {
        center: [start.lat, start.lng],
        zoom: pinned || around ? PINNED_MAP_ZOOM : DEFAULT_MAP_ZOOM,
        // Scroll belongs to the page here; the map sits inside a long form and
        // hijacking the wheel would trap someone scrolling past it.
        scrollWheelZoom: false,
      });

      L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(instance);

      /**
       * Our own pin, drawn rather than loaded.
       *
       * Leaflet's default marker is a PNG referenced relatively from its
       * stylesheet, which the static export does not carry across — the icon
       * 404s and the pin vanishes, on the one step whose entire job is placing
       * a pin. A divIcon has no asset to lose, and it gets to look like the
       * rest of the app instead of like Leaflet.
       */
      const icon = L.divIcon({
        className: '',
        html: `<div style="
          width: 26px;
          height: 26px;
          border-radius: 999px;
          background: ${Colors.accent};
          border: 2px solid ${Colors.ink};
          box-shadow: 2px 2px 0 ${Colors.ink};
        "></div>`,
        iconSize: [26, 26],
        // Centred on the point, since the shape is a dot not a teardrop.
        iconAnchor: [13, 13],
      });

      const pin = L.marker([start.lat, start.lng], {
        draggable: true,
        icon,
        alt: 'Your door. Drag to move it.',
        keyboard: true,
      }).addTo(instance);

      pin.on('dragend', () => {
        const { lat, lng } = pin.getLatLng();
        report.current({ lat, lng });
      });

      // Tapping the map moves the pin too — dragging a small marker is fiddly
      // on a touchscreen.
      instance.on('click', (event: Leaflet.LeafletMouseEvent) => {
        pin.setLatLng(event.latlng);
        report.current({ lat: event.latlng.lat, lng: event.latlng.lng });
      });

      map.current = instance;
      marker.current = pin;
    }

    build();

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // Built once on mount; later moves are handled by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A ZIP resolving should reframe the map, but never overrule a pin the host
  // has already put down.
  useEffect(() => {
    if (!map.current || !marker.current || !center || value) return;
    map.current.setView([center.lat, center.lng], PINNED_MAP_ZOOM);
    marker.current.setLatLng([center.lat, center.lng]);
  }, [center, value]);

  // Keep the marker honest when the value changes from outside — an existing
  // listing's saved pin arrives after the map has mounted.
  useEffect(() => {
    if (!map.current || !marker.current || !value) return;
    const current = marker.current.getLatLng();
    if (current.lat === value.lat && current.lng === value.lng) return;
    marker.current.setLatLng([value.lat, value.lng]);
    map.current.setView([value.lat, value.lng], PINNED_MAP_ZOOM);
  }, [value]);

  return <div ref={holder} style={{ height, width: '100%' }} />;
}

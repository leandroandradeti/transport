import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getPlanningShiftColor } from '../utils/routePlanning';

export default function PlanningMap({ routes, destination }) {
  const mapElement = useRef(null);

  useEffect(() => {
    if (!mapElement.current) return undefined;

    const map = L.map(mapElement.current, {
      scrollWheelZoom: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const locations = [L.latLng(destination.latitude, destination.longitude)];
    routes.forEach((route) => {
      const color = getPlanningShiftColor(route.shift);
      route.stops.forEach((stop) => {
        const location = L.latLng(stop.latitude, stop.longitude);
        locations.push(location);
        L.circleMarker(location, {
          radius: 5,
          color: '#ffffff',
          weight: 1,
          fillColor: color,
          fillOpacity: 0.85,
        })
          .bindTooltip(`${stop.name} · ${route.name} · Turno ${route.shift}`)
          .addTo(map);
      });
    });

    L.circleMarker([destination.latitude, destination.longitude], {
      radius: 9,
      color: '#78350f',
      weight: 2,
      fillColor: '#f59e0b',
      fillOpacity: 1,
    })
      .bindTooltip(`Destino operacional · ${destination.name}`)
      .addTo(map);

    map.fitBounds(L.latLngBounds(locations), {
      padding: [28, 28],
      maxZoom: 12,
    });

    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(mapElement.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
    };
  }, [routes, destination]);

  return (
    <div
      ref={mapElement}
      role="application"
      aria-label="Mapa de planejamento logístico de Sorocaba"
      className="h-80 w-full rounded-lg bg-gray-100 sm:h-96"
    />
  );
}

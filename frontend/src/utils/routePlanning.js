export const PLANNING_DESTINATION = {
  name: 'Parque das Águas do Abaeté, Sorocaba',
  latitude: -23.4701745,
  longitude: -47.447245,
};

export const PLANNING_VEHICLE_CAPACITY = 46;

const PLANNING_SHIFT_COLORS = {
  '1ºT': '#2563eb',
  '2º': '#7c3aed',
  '2ºTA': '#ea580c',
  '2ºTB': '#059669',
  '3ºT': '#dc2626',
  ADM: '#0891b2',
};

const SYNTHETIC_ZONE_COUNT = 24;
const SIMULATED_ROAD_FACTOR = 1.3;
const SIMULATED_SPEED_KMH = 25;
const SIMULATED_STOP_MINUTES = 1.5;

export function getPlanningShiftColor(shift) {
  return PLANNING_SHIFT_COLORS[shift] || '#475569';
}

function createRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function distanceKm(first, second) {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const firstLatitude = toRadians(first.latitude);
  const secondLatitude = toRadians(second.latitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function createSyntheticZones(destination, random) {
  return Array.from({ length: SYNTHETIC_ZONE_COUNT }, (_, index) => {
    const bearing = random() * Math.PI * 2;
    const radiusKm = 1.5 + random() * 10;
    const latitude = destination.latitude + (radiusKm * Math.cos(bearing)) / 111.32;
    const longitude = destination.longitude
      + (radiusKm * Math.sin(bearing)) / (111.32 * Math.cos(destination.latitude * Math.PI / 180));
    return {
      id: index + 1,
      name: `Setor simulado ${String(index + 1).padStart(2, '0')}`,
      latitude,
      longitude,
    };
  });
}

function createSyntheticPassenger(index, shift, zones, random) {
  const zone = zones[Math.floor(random() * zones.length)];
  const angle = random() * Math.PI * 2;
  const radiusKm = Math.sqrt(random()) * 0.65;
  return {
    id: `reference-${index}`,
    registration: `REF-${String(index).padStart(4, '0')}`,
    name: `Passageiro de referência ${String(index).padStart(4, '0')}`,
    shift,
    neighborhood: zone.name,
    latitude: zone.latitude + (radiusKm * Math.cos(angle)) / 111.32,
    longitude: zone.longitude
      + (radiusKm * Math.sin(angle)) / (111.32 * Math.cos(zone.latitude * Math.PI / 180)),
  };
}

function orderStops(stops, destination) {
  const remaining = [...stops];
  if (!remaining.length) return [];

  const firstStop = remaining.reduce((farthest, stop) => (
    distanceKm(stop, destination) > distanceKm(farthest, destination) ? stop : farthest
  ));
  const ordered = [firstStop];
  remaining.splice(remaining.findIndex((stop) => stop.id === firstStop.id), 1);

  while (remaining.length) {
    const previous = ordered[ordered.length - 1];
    const nearestIndex = remaining.reduce((bestIndex, stop, index) => (
      distanceKm(stop, previous) < distanceKm(remaining[bestIndex], previous) ? index : bestIndex
    ), 0);
    ordered.push(remaining.splice(nearestIndex, 1)[0]);
  }

  return ordered;
}

export function generatePlanningRoutes(shiftCodes, seed = Date.now()) {
  const random = createRandom(seed);
  const zones = createSyntheticZones(PLANNING_DESTINATION, random);
  const shifts = new Map();

  shiftCodes.forEach((code) => {
    const shift = code || 'Sem turno';
    shifts.set(shift, (shifts.get(shift) || 0) + 1);
  });

  const passengers = [];
  [...shifts.entries()]
    .sort(([first], [second]) => first.localeCompare(second, 'pt-BR', { numeric: true }))
    .forEach(([shift, count]) => {
      for (let index = 0; index < count; index += 1) {
        passengers.push(createSyntheticPassenger(passengers.length + 1, shift, zones, random));
      }
    });

  const byShift = new Map();
  passengers.forEach((passenger) => {
    if (!byShift.has(passenger.shift)) byShift.set(passenger.shift, []);
    byShift.get(passenger.shift).push(passenger);
  });

  const routes = [];
  for (const [shift, shiftPassengers] of byShift) {
    const bearing = (passenger) => {
      const latitudeDelta = passenger.latitude - PLANNING_DESTINATION.latitude;
      const longitudeDelta = (passenger.longitude - PLANNING_DESTINATION.longitude)
        * Math.cos(PLANNING_DESTINATION.latitude * Math.PI / 180);
      return (Math.atan2(longitudeDelta, latitudeDelta) + Math.PI * 2) % (Math.PI * 2);
    };
    const angularOrder = [...shiftPassengers].sort((first, second) => bearing(first) - bearing(second));
    let largestGapIndex = 0;
    let largestGap = -1;
    angularOrder.forEach((passenger, index) => {
      const next = angularOrder[(index + 1) % angularOrder.length];
      const gap = (bearing(next) - bearing(passenger) + Math.PI * 2) % (Math.PI * 2);
      if (gap > largestGap) {
        largestGap = gap;
        largestGapIndex = (index + 1) % angularOrder.length;
      }
    });
    const spatialOrder = [
      ...angularOrder.slice(largestGapIndex),
      ...angularOrder.slice(0, largestGapIndex),
    ];

    for (let start = 0; start < spatialOrder.length; start += PLANNING_VEHICLE_CAPACITY) {
      const stops = orderStops(spatialOrder.slice(start, start + PLANNING_VEHICLE_CAPACITY), PLANNING_DESTINATION);
      const directDistanceKm = stops.reduce((total, stop, index) => (
        index === 0 ? total : total + distanceKm(stop, stops[index - 1])
      ), 0) + distanceKm(stops[stops.length - 1], PLANNING_DESTINATION);
      const routeNumber = routes.length + 1;
      routes.push({
        id: `planning-route-${routeNumber}`,
        name: `Linha calculada ${String(routeNumber).padStart(2, '0')}`,
        shift,
        capacity: PLANNING_VEHICLE_CAPACITY,
        stops: stops.map((stop, index) => ({ ...stop, sequence: index + 1 })),
        neighborhoods: [...new Set(stops.map((stop) => stop.neighborhood))].sort(),
        estimatedDistanceKm: directDistanceKm * SIMULATED_ROAD_FACTOR,
        estimatedDurationMinutes: Math.round(
          (directDistanceKm * SIMULATED_ROAD_FACTOR / SIMULATED_SPEED_KMH) * 60
          + stops.length * SIMULATED_STOP_MINUTES,
        ),
      });
    }
  }

  return routes;
}

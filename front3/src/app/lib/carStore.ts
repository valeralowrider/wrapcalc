import { mockCars, type Car } from '../data/mockData';

const STORAGE_KEY = 'wrapcalc_cars_state';

function cloneCars(cars: Car[]): Car[] {
  return cars.map((car) => ({
    ...car,
    zones: car.zones.map((zone) => ({ ...zone })),
  }));
}

export function getCars(): Car[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = cloneCars(mockCars);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return cloneCars(mockCars);
    return parsed as Car[];
  } catch {
    return cloneCars(mockCars);
  }
}

export function saveCars(cars: Car[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cars));
  } catch {
    // ignore storage issues in demo mode
  }
}

export function findCarById(id: string): Car | undefined {
  return getCars().find((car) => car.id === id);
}

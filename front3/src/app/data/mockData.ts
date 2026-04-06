export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  created: string;
  ordersCount: number;
  totalSpent: number;
}

export interface Car {
  id: string;
  clientId?: string;
  brand: string;
  model: string;
  year: string;
  plateNumber?: string;
  notes: string;
  zones: CarZone[];
  totalConsumption?: number; // Общий расход пленки для полной оклейки (м²)
}

export interface CarZone {
  id: string;
  name: string;
  area: number;
  consumptionWithTemplate?: number; // Расход с лекалами
  consumptionWithoutTemplate?: number; // Расход без лекал
}

export interface Film {
  id: string;
  name: string;
  type: 'vinyl' | 'ppf';
  manufacturer: string;
  pricePerSqm: number;
  article: string;
  notes: string;
}

export interface OrderZone {
  id: string;
  name: string;
  area: number;
  pricePerSqm: number;
  enabled: boolean;
}

export interface AdditionalExpense {
  id: string;
  description: string;
  amount: number;
}

export interface ProjectPhoto {
  url: string;
  description?: string;
}

export interface OrderComment {
  id: string;
  text: string;
  createdAt: string;
}

export interface OrderExecutorAssignment {
  id: string;
  executorId: string;
  executorName: string;
  task: string;
  salary: number;
}

export interface Order {
  id: string;
  orderNumber?: string;
  clientId: string;
  carId: string;
  filmId: string;
  photos?: ProjectPhoto[];
  comments?: OrderComment[];
  executors?: OrderExecutorAssignment[];
  executorId?: string;
  executorName?: string;
  executorTask?: string;
  executorSalary?: number;
  currency?: 'RUB' | 'USD' | 'AMD';
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  zones: string[];
  totalPrice: number;
  notes: string;
  createdAt: string; // Дата создания заказа
  dueDate: string; // Дата сдачи заказа
}

export const mockClients: Client[] = [
  {
    id: '1',
    name: 'Иванов Алексей Иванович',
    phone: '+7 (900) 123-45-67',
    email: 'ivanov@mail.ru',
    notes: 'Предпочитает глянцевые плёнки',
    created: '2025-03-12',
    ordersCount: 7,
    totalSpent: 124500,
  },
  {
    id: '2',
    name: 'Петров Сергей',
    phone: '+7 (901) 234-56-78',
    email: 'petrov@mail.ru',
    notes: '',
    created: '2025-11-15',
    ordersCount: 3,
    totalSpent: 45800,
  },
  {
    id: '3',
    name: 'Сидорова Мария',
    phone: '+7 (902) 345-67-89',
    email: 'sidorova@mail.ru',
    notes: 'Постоянный клиент',
    created: '2024-08-20',
    ordersCount: 12,
    totalSpent: 285600,
  },
];

export const mockCars: Car[] = [
  {
    id: '1',
    clientId: '1',
    brand: 'Toyota',
    model: 'Camry',
    year: '2020',
    plateNumber: 'А123БВ777',
    notes: '',
    zones: [
      { id: 'z1', name: 'Капот', area: 2.4, consumptionWithoutTemplate: 2.9, consumptionWithTemplate: 2.5 },
      { id: 'z2', name: 'Крыша', area: 3.1, consumptionWithoutTemplate: 3.7, consumptionWithTemplate: 3.1 },
      { id: 'z3', name: 'Бампер передний', area: 1.8, consumptionWithoutTemplate: 2.2, consumptionWithTemplate: 1.9 },
      { id: 'z4', name: 'Бампер задний', area: 1.6, consumptionWithoutTemplate: 1.9, consumptionWithTemplate: 1.6 },
      { id: 'z5', name: 'Зеркала (пара)', area: 0.4, consumptionWithoutTemplate: 0.5, consumptionWithTemplate: 0.4 },
      { id: 'z6', name: 'Крылья передние', area: 2.8, consumptionWithoutTemplate: 3.4, consumptionWithTemplate: 2.9 },
      { id: 'z7', name: 'Крылья задние', area: 2.6, consumptionWithoutTemplate: 3.1, consumptionWithTemplate: 2.6 },
      { id: 'z8', name: 'Двери передние', area: 3.2, consumptionWithoutTemplate: 3.8, consumptionWithTemplate: 3.2 },
      { id: 'z9', name: 'Двери задние', area: 3.0, consumptionWithoutTemplate: 3.6, consumptionWithTemplate: 3.0 },
    ],
    totalConsumption: 25.2, // Без лекал
  },
  {
    id: '2',
    clientId: '2',
    brand: 'BMW',
    model: 'X5',
    year: '2022',
    plateNumber: 'В456ГД199',
    notes: '',
    zones: [
      { id: 'z1', name: 'Капот', area: 2.6, consumptionWithoutTemplate: 3.1, consumptionWithTemplate: 2.6 },
      { id: 'z2', name: 'Крыша', area: 3.4, consumptionWithoutTemplate: 4.1, consumptionWithTemplate: 3.5 },
      { id: 'z3', name: 'Бампер передний', area: 2.0, consumptionWithoutTemplate: 2.4, consumptionWithTemplate: 2.0 },
      { id: 'z4', name: 'Бампер задний', area: 1.8, consumptionWithoutTemplate: 2.2, consumptionWithTemplate: 1.8 },
      { id: 'z5', name: 'Зеркала (пара)', area: 0.5, consumptionWithoutTemplate: 0.6, consumptionWithTemplate: 0.5 },
      { id: 'z6', name: 'Крылья передние', area: 3.0, consumptionWithoutTemplate: 3.6, consumptionWithTemplate: 3.0 },
      { id: 'z7', name: 'Крылья задние', area: 2.8, consumptionWithoutTemplate: 3.4, consumptionWithTemplate: 2.8 },
      { id: 'z8', name: 'Двери передние', area: 3.4, consumptionWithoutTemplate: 4.1, consumptionWithTemplate: 3.4 },
      { id: 'z9', name: 'Двери задние', area: 3.2, consumptionWithoutTemplate: 3.8, consumptionWithTemplate: 3.2 },
    ],
    totalConsumption: 27.3,
  },
  {
    id: '3',
    clientId: '3',
    brand: 'Kia',
    model: 'Rio',
    year: '2019',
    plateNumber: 'Е789ЖЗ50',
    notes: '',
    zones: [
      { id: 'z1', name: 'Капот', area: 2.0, consumptionWithoutTemplate: 2.4, consumptionWithTemplate: 2.0 },
      { id: 'z2', name: 'Крыша', area: 2.8, consumptionWithoutTemplate: 3.4, consumptionWithTemplate: 2.8 },
      { id: 'z3', name: 'Бампер передний', area: 1.6, consumptionWithoutTemplate: 1.9, consumptionWithTemplate: 1.6 },
      { id: 'z4', name: 'Бампер задний', area: 1.4, consumptionWithoutTemplate: 1.7, consumptionWithTemplate: 1.4 },
      { id: 'z5', name: 'Зеркала (пара)', area: 0.3, consumptionWithoutTemplate: 0.4, consumptionWithTemplate: 0.3 },
      { id: 'z6', name: 'Крылья передние', area: 2.2, consumptionWithoutTemplate: 2.6, consumptionWithTemplate: 2.2 },
      { id: 'z7', name: 'Крылья задние', area: 2.0, consumptionWithoutTemplate: 2.4, consumptionWithTemplate: 2.0 },
    ],
    totalConsumption: 17.2,
  },
];

export const mockFilms: Film[] = [
  {
    id: '1',
    name: '3M 1080 Gloss Black',
    type: 'vinyl',
    manufacturer: '3M',
    pricePerSqm: 1200,
    article: 'GP12',
    notes: '',
  },
  {
    id: '2',
    name: 'XPEL Ultimate Plus',
    type: 'ppf',
    manufacturer: 'XPEL',
    pricePerSqm: 3500,
    article: 'UP-001',
    notes: '',
  },
  {
    id: '3',
    name: 'Avery Dennison Matte Black',
    type: 'vinyl',
    manufacturer: 'Avery Dennison',
    pricePerSqm: 1400,
    article: 'SW900-M',
    notes: '',
  },
  {
    id: '4',
    name: 'SunTek Ultra',
    type: 'ppf',
    manufacturer: 'SunTek',
    pricePerSqm: 3200,
    article: 'STU-100',
    notes: '',
  },
];

export const mockOrders: Order[] = [
  {
    id: '1',
    orderNumber: '001',
    clientId: '1',
    carId: '1',
    filmId: '1',
    status: 'in-progress',
    zones: ['z1', 'z2'],
    totalPrice: 10200,
    notes: '',
    createdAt: '2026-04-01',
    dueDate: '2026-04-15',
  },
  {
    id: '2',
    orderNumber: '002',
    clientId: '2',
    carId: '2',
    filmId: '2',
    status: 'pending',
    zones: ['z1', 'z3'],
    totalPrice: 18550,
    notes: 'Срочный заказ',
    createdAt: '2026-04-03',
    dueDate: '2026-04-10',
  },
  {
    id: '3',
    orderNumber: '003',
    clientId: '3',
    carId: '3',
    filmId: '3',
    status: 'completed',
    zones: ['z1', 'z2'],
    totalPrice: 7700,
    notes: '',
    createdAt: '2026-03-28',
    dueDate: '2026-04-05',
  },
];

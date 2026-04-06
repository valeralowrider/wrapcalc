import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { X, Plus, Trash2, Pencil, NotebookText, Search, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Combobox } from '../components/ui/Combobox';
import { Textarea } from '../components/ui/Textarea';
import { CreateClientDialog } from '../components/CreateClientDialog';
import { CreateCarDialog } from '../components/CreateCarDialog';
import { CreateFilmDialog } from '../components/CreateFilmDialog';
import { mockClients, mockFilms, mockOrders, type Car, type Order, type ProjectPhoto, type OrderExecutorAssignment } from '../data/mockData';
import { clsx } from 'clsx';
import { getCars } from '../lib/carStore';
import {
  CURRENCY_RATES,
  CURRENCY_SYMBOL,
  type CurrencyCode,
  getGlobalCurrency,
  setGlobalCurrency,
} from '../lib/currency';

interface QuickZone {
  id: string;
  name: string;
  area: number;
  enabled: boolean;
}

interface AdditionalService {
  id: string;
  name: string;
  price: number;
}

interface UploadedPhoto {
  file: File;
  previewUrl: string;
  description: string;
}

interface RiskPreset {
  id: string;
  name: string;
  zoneNames: string[];
}

interface Executor {
  id: string;
  name: string;
}

interface ExecutorAssignment {
  id: string;
  executorId: string;
  task: string;
  salary: number;
}

// Быстрые зоны
const quickZonePresets = [
  { id: 'quick-hood', name: 'Капот', area: 2.4 },
  { id: 'quick-roof', name: 'Крыша', area: 3.1 },
  { id: 'quick-bumper-f', name: 'Бампер передний', area: 1.8 },
  { id: 'quick-bumper-r', name: 'Бампер задний', area: 1.6 },
  { id: 'quick-fenders', name: 'Крылья (пара)', area: 2.8 },
  { id: 'quick-doors', name: 'Двери (4 шт)', area: 5.2 },
  { id: 'quick-mirrors', name: 'Зеркала (пара)', area: 0.4 },
];

// Дополнительные зоны
const additionalZoneOptions = [
  'Пороги',
  'Стойки',
  'Рейлинги',
  'Ручки',
  'Решётка радиатора',
  'Оптика',
  'Багажник',
  'Спойлер',
  'Диффузор',
];

const DEFAULT_RISK_PRESETS: RiskPreset[] = [
  { id: 'risk-1', name: 'Стандарт', zoneNames: ['Капот', 'Бампер передний', 'Зеркала (пара)'] },
  { id: 'risk-2', name: 'Трасса', zoneNames: ['Капот', 'Бампер передний', 'Крылья передние', 'Зеркала (пара)', 'Пороги'] },
];

const DEFAULT_EXECUTORS: Executor[] = [
  { id: 'exec-1', name: 'Исполнитель 1' },
  { id: 'exec-2', name: 'Исполнитель 2' },
];
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

export function QuickOrderPage() {
  const navigate = useNavigate();
  const [clientId, setClientId] = useState(mockClients[0].id);
  const [cars] = useState<Car[]>(() => getCars());
  const [carId, setCarId] = useState(cars[0]?.id ?? '');
  const [filmId, setFilmId] = useState(mockFilms[0].id);
  const [zones, setZones] = useState<QuickZone[]>([]);
  const [laborType, setLaborType] = useState<'fixed' | 'percent'>('fixed');
  const [laborValue, setLaborValue] = useState(3000);
  const [customZoneName, setCustomZoneName] = useState('');
  const [filmPriceOverride, setFilmPriceOverride] = useState<number | undefined>();
  const [useTemplates, setUseTemplates] = useState(false); // Использовать лекала
  const [coverageMode, setCoverageMode] = useState<'full' | 'risk'>('full');
  const [additionalServices, setAdditionalServices] = useState<AdditionalService[]>([]);
  const [projectPhotos, setProjectPhotos] = useState<UploadedPhoto[]>([]);
  const [initialComment, setInitialComment] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(() => getGlobalCurrency());
  const [executors, setExecutors] = useState<Executor[]>(() => {
    try {
      const raw = sessionStorage.getItem('wrapcalc_executors');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) && parsed.length ? (parsed as Executor[]) : DEFAULT_EXECUTORS;
    } catch {
      return DEFAULT_EXECUTORS;
    }
  });
  const [executorAssignments, setExecutorAssignments] = useState<ExecutorAssignment[]>([]);
  const [isExecutorDialogOpen, setIsExecutorDialogOpen] = useState(false);
  const [newExecutorName, setNewExecutorName] = useState('');
  const [editingExecutorId, setEditingExecutorId] = useState('');
  
  // Даты заказа
  const today = new Date().toISOString().split('T')[0];
  const defaultDueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // +7 дней
  const [startDate, setStartDate] = useState(today);
  const [dueDate, setDueDate] = useState(defaultDueDate);
  
  // Dialog states
  const [isClientDialogOpen, setIsClientDialogOpen] = useState(false);
  const [isCarDialogOpen, setIsCarDialogOpen] = useState(false);
  const [isFilmDialogOpen, setIsFilmDialogOpen] = useState(false);
  const [filmTypeFilter, setFilmTypeFilter] = useState<'vinyl' | 'ppf'>('vinyl');
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState(0);
  const [isAdditionalServicesDialogOpen, setIsAdditionalServicesDialogOpen] = useState(false);
  const [isClientListOpen, setIsClientListOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [riskPresets, setRiskPresets] = useState<RiskPreset[]>(() => {
    try {
      const raw = sessionStorage.getItem('wrapcalc_risk_presets');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) && parsed.length ? (parsed as RiskPreset[]) : DEFAULT_RISK_PRESETS;
    } catch {
      return DEFAULT_RISK_PRESETS;
    }
  });
  const [selectedRiskPresetId, setSelectedRiskPresetId] = useState('');
  const [riskPresetName, setRiskPresetName] = useState('');
  const [isEditingRiskPreset, setIsEditingRiskPreset] = useState(false);

  const getNextOrderNumber = () => {
    const parseNumeric = (value: string | undefined) => {
      if (!value) return 0;
      const digits = value.replace(/\D/g, '');
      return digits ? parseInt(digits, 10) : 0;
    };

    let extraOrders: Order[] = [];
    try {
      const raw = sessionStorage.getItem('wrapcalc_extra_orders');
      const parsed = raw ? JSON.parse(raw) : [];
      extraOrders = Array.isArray(parsed) ? (parsed as Order[]) : [];
    } catch {
      extraOrders = [];
    }

    let maxNumber = 0;

    for (const order of [...mockOrders, ...extraOrders]) {
      const n = parseNumeric(order.orderNumber ?? order.id);
      if (n > maxNumber) maxNumber = n;
    }

    return String(maxNumber + 1).padStart(3, '0');
  };
  const [orderNumber, setOrderNumber] = useState(() => getNextOrderNumber());

  const film = mockFilms.find(f => f.id === filmId);
  const filteredFilms = mockFilms.filter(f => f.type === filmTypeFilter);
  const filmPrice = filmPriceOverride ?? film?.pricePerSqm ?? 0;
  const selectedCar = cars.find(c => c.id === carId);
  const selectedClient = mockClients.find(c => c.id === clientId);
  const filteredClientList = mockClients.filter((c) =>
    c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
    c.phone.toLowerCase().includes(clientSearch.toLowerCase()) ||
    c.email.toLowerCase().includes(clientSearch.toLowerCase())
  );

  const persistRiskPresets = (next: RiskPreset[]) => {
    setRiskPresets(next);
    try {
      sessionStorage.setItem('wrapcalc_risk_presets', JSON.stringify(next));
    } catch {
      // ignore storage issues in demo mode
    }
  };

  const normalizeZoneName = (name: string) => name.trim().toLowerCase();

  const zoneConsumption = (zone: QuickZone) => {
    const match = selectedCar?.zones.find(
      (carZone) => carZone.id === zone.id || normalizeZoneName(carZone.name) === normalizeZoneName(zone.name)
    );
    if (!match) return zone.area;
    if (useTemplates) return match.consumptionWithTemplate ?? match.area ?? zone.area;
    return match.consumptionWithoutTemplate ?? match.area ?? zone.area;
  };

  const calculateTotals = () => {
    const totalArea = zones.filter(z => z.enabled).reduce((sum, z) => sum + zoneConsumption(z), 0);
    const materialTotal = zones.filter(z => z.enabled).reduce((sum, z) => sum + zoneConsumption(z) * filmPrice, 0);
    const laborCost = laborType === 'fixed' 
      ? laborValue 
      : (materialTotal * laborValue) / 100;
    const addonsTotal = additionalServices.reduce((sum, s) => sum + s.price, 0);
    const executorSalaryRub = executorAssignments.reduce((sum, assignment) => {
      const amount = assignment.salary || 0;
      return sum + (currency === 'RUB' ? amount : amount / CURRENCY_RATES[currency]);
    }, 0);
    const total = materialTotal + laborCost + addonsTotal + executorSalaryRub;

    return { materialTotal, laborCost, addonsTotal, executorSalaryRub, total };
  };

  const { materialTotal, laborCost, addonsTotal, executorSalaryRub, total } = calculateTotals();
  const formatMoney = (amountRub: number) => {
    const converted = amountRub * CURRENCY_RATES[currency];
    const digits = currency === 'RUB' ? 0 : 2;
    return `${converted.toLocaleString('ru-RU', { maximumFractionDigits: digits })} ${CURRENCY_SYMBOL[currency]}`;
  };

  const toggleZone = (zoneId: string) => {
    setZones(zones.map(z => 
      z.id === zoneId ? { ...z, enabled: !z.enabled } : z
    ));
  };

  const upsertZone = (nextZone: QuickZone) => {
    setZones((prev) => {
      const idx = prev.findIndex((z) => normalizeZoneName(z.name) === normalizeZoneName(nextZone.name));
      if (idx === -1) return [...prev, nextZone];
      const next = [...prev];
      next[idx] = { ...next[idx], ...nextZone, enabled: true };
      return next;
    });
  };

  const updateZoneArea = (zoneId: string, area: number) => {
    setZones(zones.map(z => 
      z.id === zoneId ? { ...z, area } : z
    ));
  };

  const removeZone = (zoneId: string) => {
    setZones(zones.filter(z => z.id !== zoneId));
  };

  const addQuickZone = (zone: typeof quickZonePresets[0]) => {
    const newZone: QuickZone = {
      id: zone.id,
      name: zone.name,
      area: zone.area,
      enabled: true,
    };
    upsertZone(newZone);
    toast.success('Зона добавлена', { description: zone.name });
  };

  const addCustomZone = (zoneName: string) => {
    if (!zoneName.trim()) return;
    const carZone = selectedCar?.zones.find((z) => normalizeZoneName(z.name) === normalizeZoneName(zoneName));
    const newZone: QuickZone = {
      id: carZone?.id ?? `zone-${Date.now()}`,
      name: zoneName.trim(),
      area: carZone?.area ?? 1.0,
      enabled: true,
    };
    upsertZone(newZone);
    setCustomZoneName('');
    toast.success('Зона добавлена', { description: zoneName });
  };

  const applyFullWrap = () => {
    if (!selectedCar?.zones?.length) {
      toast.error('Для авто не настроены зоны');
      return;
    }
    setCoverageMode('full');
    setZones(
      selectedCar.zones.map((z) => ({
        id: z.id,
        name: z.name,
        area: z.area,
        enabled: true,
      }))
    );
  };

  const applyRiskPreset = (presetId: string) => {
    const preset = riskPresets.find((x) => x.id === presetId);
    if (!preset) return;
    setCoverageMode('risk');
    setSelectedRiskPresetId(preset.id);
    const sourceZones = selectedCar?.zones ?? [];
    if (!sourceZones.length) {
      toast.error('Для авто не настроены зоны');
      return;
    }
    const selectedNames = new Set(preset.zoneNames.map(normalizeZoneName));
    const next = sourceZones.map((z) => ({
      id: z.id,
      name: z.name,
      area: z.area,
      enabled: selectedNames.has(normalizeZoneName(z.name)),
    }));
    setZones(next);
  };

  const addRiskPreset = () => {
    const currentNames = zones.filter((z) => z.enabled).map((z) => z.name);
    if (!currentNames.length) {
      toast.error('Сначала выберите зоны для пресета');
      return;
    }
    const name = riskPresetName.trim() || `Новый пресет ${riskPresets.length + 1}`;
    const nextPreset: RiskPreset = { id: `risk-${Date.now()}`, name, zoneNames: currentNames };
    const next = [...riskPresets, nextPreset];
    persistRiskPresets(next);
    setSelectedRiskPresetId(nextPreset.id);
    setRiskPresetName('');
    setIsEditingRiskPreset(false);
    toast.success('Пресет создан');
  };

  const saveRiskPreset = () => {
    if (!selectedRiskPresetId) return;
    const currentNames = zones.filter((z) => z.enabled).map((z) => z.name);
    const next = riskPresets.map((preset) =>
      preset.id === selectedRiskPresetId
        ? {
            ...preset,
            name: riskPresetName.trim() || preset.name,
            zoneNames: currentNames.length ? currentNames : preset.zoneNames,
          }
        : preset
    );
    persistRiskPresets(next);
    setIsEditingRiskPreset(false);
    toast.success('Пресет обновлён');
  };

  const handleCarChange = (nextCarId: string) => {
    setCarId(nextCarId);
    const nextCar = cars.find((car) => car.id === nextCarId);
    if (!nextCar?.zones?.length) return;
    if (coverageMode === 'full') {
      setZones(
        nextCar.zones.map((z) => ({
          id: z.id,
          name: z.name,
          area: z.area,
          enabled: true,
        }))
      );
      return;
    }
    if (coverageMode === 'risk' && selectedRiskPresetId) {
      const preset = riskPresets.find((x) => x.id === selectedRiskPresetId);
      if (!preset) return;
      const selectedNames = new Set(preset.zoneNames.map(normalizeZoneName));
      setZones(
        nextCar.zones.map((z) => ({
          id: z.id,
          name: z.name,
          area: z.area,
          enabled: selectedNames.has(normalizeZoneName(z.name)),
        }))
      );
    }
  };

  const handleCreate = async () => {
    const newId = String(Date.now());
    const nextOrderNumber = orderNumber.trim() || getNextOrderNumber();
    const executorsPayload = buildExecutorsPayload();
    const projectPayload = {
      id: newId,
      orderNumber: nextOrderNumber,
      name: `Заказ №${nextOrderNumber}`,
      clientId,
      carId,
      filmId,
      zones: zones.filter((z) => z.enabled),
      additionalServices,
      executors: executorsPayload.executors,
      executorId: executorsPayload.executorId,
      executorName: executorsPayload.executorName,
      executorTask: executorsPayload.executorTask,
      executorSalary: executorsPayload.executorSalary,
      currency,
      comments: initialComment.trim()
        ? [{ id: `comment-${Date.now()}`, text: initialComment.trim(), createdAt: new Date().toISOString() }]
        : [],
      totalPrice: Math.round(total * CURRENCY_RATES[currency]),
      createdAt: startDate,
      dueDate,
    };

    let savedPhotos: ProjectPhoto[] = [];
    try {
      const saved = await saveProjectToBackend(projectPayload, projectPhotos);
      const photos = Array.isArray(saved?.photos) ? saved.photos : [];
      savedPhotos = photos
        .map((photo: { url?: string }, index: number) => {
          const url = String(photo?.url || '');
          if (!url) return '';
          const photoUrl = url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
          return {
            url: photoUrl,
            description: projectPhotos[index]?.description || '',
          };
        })
        .filter(Boolean) as ProjectPhoto[];
    } catch {
      toast.warning('Проект сохранён локально', {
        description: 'Backend недоступен. Фото останутся только в текущем браузере.',
      });
      savedPhotos = projectPhotos.map((photo) => ({
        url: photo.previewUrl,
        description: photo.description,
      }));
    }

    const newOrder = {
      id: newId,
      orderNumber: nextOrderNumber,
      clientId,
      carId,
      filmId,
      photos: savedPhotos,
      executors: executorsPayload.executors,
      executorId: executorsPayload.executorId,
      executorName: executorsPayload.executorName,
      executorTask: executorsPayload.executorTask,
      executorSalary: executorsPayload.executorSalary,
      currency,
      comments: initialComment.trim()
        ? [{ id: `comment-${Date.now()}`, text: initialComment.trim(), createdAt: new Date().toISOString() }]
        : [],
      status: 'pending' as const,
      zones: zones.filter((z) => z.enabled).map((z) => z.id),
      totalPrice: Math.round(total * CURRENCY_RATES[currency]),
      notes: initialComment.trim(),
      createdAt: startDate,
      dueDate,
    };

    try {
      const raw = sessionStorage.getItem('wrapcalc_extra_orders');
      const list = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(list) ? [...list, newOrder] : [newOrder];
      sessionStorage.setItem('wrapcalc_extra_orders', JSON.stringify(next));
    } catch {
      // ignore storage issues in demo mode
    }

    const client = mockClients.find((c) => c.id === clientId);
    const car = cars.find((c) => c.id === carId);
    toast.success('Заказ успешно создан', {
      description: 'Заказ для ' + (client?.name ?? 'клиента') + ' на ' + (car ? car.brand + ' ' + car.model : 'авто'),
    });

    navigate('/orders/' + newId);
  };

  const handleSaveDraft = () => {
    toast.info('Черновик сохранен', {
      description: 'Вы можете вернуться к нему позже',
    });
  };

  const handleSaveClient = (client: { name: string; phone: string; email: string; notes?: string }) => {
    // In real app, this would save to backend
    console.log('New client:', client);
    // Mock: add to list and select
  };

  const handleSaveCar = (car: { brand: string; model: string; year: number; plateNumber?: string }) => {
    // In real app, this would save to backend
    console.log('New car:', car);
    // Mock: add to list and select
  };

  const handleSaveFilm = (film: { name: string; brand: string; type: 'vinyl' | 'ppf'; pricePerSqm: number; color?: string }) => {
    // In real app, this would save to backend
    console.log('New film:', film);
    // Mock: add to list and select
  };

  const addAdditionalService = () => {
    if (!newServiceName.trim() || newServicePrice <= 0) return;
    const newService: AdditionalService = {
      id: `service-${Date.now()}`,
      name: newServiceName,
      price: newServicePrice,
    };
    setAdditionalServices([...additionalServices, newService]);
    setNewServiceName('');
    setNewServicePrice(0);
    toast.success('Дополнительная услуга добавлена', { description: newServiceName });
  };

  const removeAdditionalService = (serviceId: string) => {
    setAdditionalServices(additionalServices.filter(s => s.id !== serviceId));
  };

  const addPhotos = (files: FileList | null) => {
    if (!files?.length) return;
    const next = Array.from(files)
      .filter((file) => file.type.startsWith('image/'))
      .map((file) => ({ file, previewUrl: URL.createObjectURL(file), description: '' }));
    setProjectPhotos((prev) => [...prev, ...next]);
  };

  const removePhoto = (index: number) => {
    setProjectPhotos((prev) => {
      const item = prev[index];
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const persistExecutors = (next: Executor[]) => {
    setExecutors(next);
    try {
      sessionStorage.setItem('wrapcalc_executors', JSON.stringify(next));
    } catch {
      // ignore storage issues in demo mode
    }
  };

  const addExecutor = () => {
    if (!newExecutorName.trim()) return;
    const nextExecutor: Executor = { id: `exec-${Date.now()}`, name: newExecutorName.trim() };
    const next = [...executors, nextExecutor];
    persistExecutors(next);
    setNewExecutorName('');
    setEditingExecutorId('');
  };

  const addExecutorAssignment = () => {
    setExecutorAssignments((prev) => [
      ...prev,
      { id: `assignment-${Date.now()}-${prev.length}`, executorId: '', task: '', salary: 0 },
    ]);
  };

  const updateExecutorAssignment = (assignmentId: string, patch: Partial<ExecutorAssignment>) => {
    setExecutorAssignments((prev) =>
      prev.map((assignment) => (assignment.id === assignmentId ? { ...assignment, ...patch } : assignment))
    );
  };

  const removeExecutorAssignment = (assignmentId: string) => {
    setExecutorAssignments((prev) => prev.filter((assignment) => assignment.id !== assignmentId));
  };

  const buildExecutorsPayload = (): {
    executors: OrderExecutorAssignment[];
    executorId?: string;
    executorName?: string;
    executorTask?: string;
    executorSalary?: number;
  } => {
    const normalized = executorAssignments
      .filter((assignment) => assignment.executorId || assignment.task.trim() || assignment.salary > 0)
      .map((assignment) => {
        const executor = executors.find((item) => item.id === assignment.executorId);
        return {
          id: assignment.id,
          executorId: assignment.executorId,
          executorName: executor?.name || 'Без имени',
          task: assignment.task,
          salary: assignment.salary || 0,
        };
      });

    const primary = normalized[0];
    return {
      executors: normalized,
      executorId: primary?.executorId || undefined,
      executorName: primary?.executorName,
      executorTask: primary?.task,
      executorSalary: primary?.salary,
    };
  };

  const saveProjectToBackend = async (payload: Record<string, unknown>, photos: UploadedPhoto[]) => {
    const formData = new FormData();
    formData.append('payload', JSON.stringify(payload));
    photos.forEach((photo) => {
      formData.append('photos', photo.file);
    });

    const response = await fetch(`${API_BASE_URL}/api/projects/save`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  };

  return (
    <div className="p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 style={{ fontFamily: 'DM Sans' }}>Новый заказ</h1>
          <button 
            onClick={() => navigate(-1)}
            className="text-text-secondary hover:text-text-primary"
          >
            <X size={24} />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-6">
          {/* Form */}
          <div className="col-span-3 space-y-6">
            <Card>
              <h2 className="mb-4" style={{ fontFamily: 'DM Sans' }}>Клиент и автомобиль</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-text-secondary block mb-1.5">Клиент</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsClientDialogOpen(true)}
                      className="h-10 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary flex items-center justify-between hover:bg-surface-2 transition-colors"
                    >
                      <span className="truncate">{selectedClient?.name ?? 'Выберите клиента'}</span>
                      <Pencil size={15} className="text-text-muted" />
                    </button>
                    <button
                      onClick={() => setIsClientListOpen((prev) => !prev)}
                      className="h-10 w-10 rounded-lg border border-border bg-surface flex items-center justify-center hover:bg-surface-2 transition-colors"
                      title="Список клиентов"
                    >
                      <NotebookText size={16} className="text-text-secondary" />
                    </button>
                  </div>
                  {isClientListOpen && (
                    <div className="mt-2 rounded-lg border border-border bg-surface overflow-hidden">
                      <div className="p-2 border-b border-border relative">
                        <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
                        <input
                          value={clientSearch}
                          onChange={(e) => setClientSearch(e.target.value)}
                          placeholder="Поиск клиента..."
                          className="h-9 w-full rounded-md border border-border bg-surface pl-8 pr-2 text-sm outline-none focus:border-border-strong"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto p-1">
                        {filteredClientList.length ? (
                          filteredClientList.map((c) => (
                            <button
                              key={c.id}
                              onClick={() => {
                                setClientId(c.id);
                                setIsClientListOpen(false);
                              }}
                              className={clsx(
                                'h-9 w-full rounded-md px-2 text-left text-sm transition-colors',
                                c.id === clientId
                                  ? 'bg-surface-2 text-text-primary'
                                  : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
                              )}
                            >
                              {c.name}
                            </button>
                          ))
                        ) : (
                          <div className="px-2 py-3 text-sm text-text-muted">Клиенты не найдены</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <Combobox
                    label="Автомобиль"
                    options={cars.map(c => ({ 
                      value: c.id, 
                      label: `${c.brand} ${c.model} ${c.year}` 
                    }))}
                    value={carId}
                    onChange={handleCarChange}
                    placeholder="Выберите автомобиль"
                    searchPlaceholder="Поиск автомобиля..."
                  />
                  <button
                    onClick={() => setIsCarDialogOpen(true)}
                    className="mt-2 text-sm text-accent hover:text-accent-hover flex items-center gap-1"
                  >
                    <Plus size={14} />
                    Добавить новый автомобиль
                  </button>
                </div>
              </div>
            </Card>

            <Card>
              <h2 className="mb-4" style={{ fontFamily: 'DM Sans' }}>Исполнители</h2>
              <div className="space-y-3">
                <button
                  onClick={() => setIsExecutorDialogOpen(true)}
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary flex items-center justify-between hover:bg-surface-2 transition-colors"
                >
                  <span className="truncate">Справочник исполнителей</span>
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    <Plus size={13} />
                    <Pencil size={13} />
                  </span>
                </button>
                {executorAssignments.length ? (
                  <div className="space-y-3">
                    {executorAssignments.map((assignment, index) => (
                      <div key={assignment.id} className="rounded-lg border border-border p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm text-text-secondary">Исполнитель #{index + 1}</span>
                          <button
                            onClick={() => removeExecutorAssignment(assignment.id)}
                            className="h-7 w-7 rounded-md border border-border bg-surface text-danger hover:text-danger flex items-center justify-center"
                            title="Удалить назначение"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <Select
                          value={assignment.executorId}
                          onChange={(e) => updateExecutorAssignment(assignment.id, { executorId: e.target.value })}
                          options={[
                            { value: '', label: 'Выберите исполнителя' },
                            ...executors.map((executor) => ({ value: executor.id, label: executor.name })),
                          ]}
                        />
                        <Input
                          label="Задача"
                          value={assignment.task}
                          onChange={(e) => updateExecutorAssignment(assignment.id, { task: e.target.value })}
                          placeholder="Что нужно сделать по заказу"
                        />
                        <Input
                          label="Зарплата"
                          type="number"
                          value={assignment.salary}
                          onChange={(e) => updateExecutorAssignment(assignment.id, { salary: parseFloat(e.target.value) || 0 })}
                          suffix={CURRENCY_SYMBOL[currency]}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-text-secondary">Исполнители пока не назначены</div>
                )}
                <Button variant="secondary" onClick={addExecutorAssignment}>
                  <Plus size={16} />
                  Назначить исполнителя
                </Button>
              </div>
            </Card>

            <Card>
              <h2 className="mb-4" style={{ fontFamily: 'DM Sans' }}>Плёнка</h2>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setFilmTypeFilter('vinyl')}
                    className={clsx(
                      'flex-1 h-9 rounded-lg border transition-colors',
                      filmTypeFilter === 'vinyl' 
                        ? 'bg-accent text-white border-accent' 
                        : 'bg-surface border-border hover:bg-surface-2'
                    )}
                  >
                    Виниловая
                  </button>
                  <button 
                    onClick={() => setFilmTypeFilter('ppf')}
                    className={clsx(
                      'flex-1 h-9 rounded-lg border transition-colors',
                      filmTypeFilter === 'ppf' 
                        ? 'bg-accent text-white border-accent' 
                        : 'bg-surface border-border hover:bg-surface-2'
                    )}
                  >
                    PPF
                  </button>
                </div>
                <div>
                  <Combobox
                    label="Выберите плёнку"
                    options={filteredFilms.map(f => ({ value: f.id, label: f.name }))}
                    value={filteredFilms.some(f => f.id === filmId) ? filmId : filteredFilms[0]?.id || ''}
                    onChange={(value) => setFilmId(value)}
                    placeholder="Выберите плёнку"
                    searchPlaceholder="Поиск плёнки..."
                  />
                  <button
                    onClick={() => setIsFilmDialogOpen(true)}
                    className="mt-2 text-sm text-accent hover:text-accent-hover flex items-center gap-1"
                  >
                    <Plus size={14} />
                    Добавить новую плёнку
                  </button>
                </div>
                <Input
                  label="Цена за м²"
                  type="number"
                  value={filmPrice}
                  onChange={(e) => setFilmPriceOverride(parseFloat(e.target.value) || undefined)}
                  suffix={CURRENCY_SYMBOL[currency]}
                />

                {/* Лекала Toggle */}
                <div className="flex items-center justify-between p-3 bg-surface-2 rounded-lg">
                  <div>
                    <div className="font-medium text-sm">Использовать лекала</div>
                    <div className="text-xs text-text-secondary">
                      Расход берётся из параметров автомобиля
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useTemplates}
                      onChange={(e) => setUseTemplates(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent"></div>
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-medium text-text-secondary">Покрытие</div>
                  <div className="flex gap-2">
                    <Button
                      variant={coverageMode === 'full' ? 'primary' : 'secondary'}
                      className="flex-1"
                      onClick={applyFullWrap}
                    >
                      Полная оклейка
                    </Button>
                    <Button
                      variant={coverageMode === 'risk' ? 'primary' : 'secondary'}
                      className="flex-1"
                      onClick={() => setCoverageMode('risk')}
                    >
                      Зоны риска
                    </Button>
                  </div>
                </div>

                {coverageMode === 'risk' ? (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <div className="flex gap-2">
                      <Select
                        className="flex-1"
                        options={[
                          { value: '', label: 'Выберите пресет' },
                          ...riskPresets.map((preset) => ({ value: preset.id, label: preset.name })),
                        ]}
                        value={selectedRiskPresetId}
                        onChange={(e) => applyRiskPreset(e.target.value)}
                      />
                      <Button
                        variant="secondary"
                        className="h-10 w-10 px-0"
                        onClick={() => {
                          setIsEditingRiskPreset(false);
                          setRiskPresetName('');
                        }}
                        title="Новый пресет"
                      >
                        <Plus size={16} />
                      </Button>
                      <Button
                        variant="secondary"
                        className="h-10 w-10 px-0"
                        onClick={() => {
                          if (!selectedRiskPresetId) return;
                          const current = riskPresets.find((x) => x.id === selectedRiskPresetId);
                          setRiskPresetName(current?.name ?? '');
                          setIsEditingRiskPreset(true);
                        }}
                        title="Редактировать пресет"
                      >
                        <Pencil size={16} />
                      </Button>
                    </div>

                    <div className="flex gap-2">
                      <Input
                        placeholder="Название пресета"
                        value={riskPresetName}
                        onChange={(e) => setRiskPresetName(e.target.value)}
                      />
                      {isEditingRiskPreset ? (
                        <Button variant="secondary" className="h-10" onClick={saveRiskPreset}>
                          <Check size={16} />
                        </Button>
                      ) : (
                        <Button variant="secondary" className="h-10" onClick={addRiskPreset}>
                          <Plus size={16} />
                        </Button>
                      )}
                    </div>
                    <div className="text-xs text-text-secondary">
                      Галочки по зонам ниже — состав пресета.
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 style={{ fontFamily: 'DM Sans' }}>Зоны оклейки</h2>
                <div className="text-sm text-text-secondary">
                  {coverageMode === 'full' ? 'Режим: полная оклейка' : 'Режим: зоны риска'}
                </div>
              </div>

              {/* Quick Zones */}
              <div className="mb-4">
                <div className="text-sm font-medium text-text-secondary mb-2">Быстрые зоны:</div>
                <div className="flex flex-wrap gap-2">
                  {quickZonePresets.map(zone => (
                    <button
                      key={zone.id}
                      onClick={() => addQuickZone(zone)}
                      className="px-3 py-1.5 text-sm border border-border rounded-lg hover:border-accent hover:bg-accent/5 transition-colors"
                    >
                      + {zone.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Additional Zones Dropdown */}
              <div className="mb-4">
                <Select
                  label="Или выберите из списка"
                  options={[
                    { value: '', label: 'Выберите зону' },
                    ...additionalZoneOptions.map(z => ({ value: z, label: z }))
                  ]}
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      addCustomZone(e.target.value);
                    }
                  }}
                />
              </div>

              {/* Custom Zone Input */}
              <div className="mb-4 flex gap-2">
                <Input
                  placeholder="Своя зона..."
                  value={customZoneName}
                  onChange={(e) => setCustomZoneName(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      addCustomZone(customZoneName);
                    }
                  }}
                />
                <Button
                  variant="secondary"
                  onClick={() => addCustomZone(customZoneName)}
                  disabled={!customZoneName.trim()}
                >
                  Добавить
                </Button>
              </div>

              {/* Selected Zones */}
              {zones.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex gap-2 mb-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setZones((prev) => prev.map((zone) => ({ ...zone, enabled: true })))}
                    >
                      Выбрать все
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setZones((prev) => prev.map((zone) => ({ ...zone, enabled: false })))}
                    >
                      Снять все
                    </Button>
                  </div>
                  {zones.map((zone) => (
                    <div
                      key={zone.id}
                      className="flex items-center gap-3 p-3 border border-border rounded-lg"
                    >
                      <input
                        type="checkbox"
                        checked={zone.enabled}
                        onChange={() => toggleZone(zone.id)}
                        className="w-4 h-4 rounded border-border"
                      />
                      <span className={clsx(
                        'flex-1 text-sm',
                        !zone.enabled && 'text-text-muted line-through'
                      )}>
                        {zone.name}
                        <span className="ml-2 text-xs text-text-muted">
                          Расход: {zoneConsumption(zone).toFixed(1)} м²
                        </span>
                      </span>
                      <input
                        type="number"
                        value={zone.area}
                        onChange={(e) => updateZoneArea(zone.id, parseFloat(e.target.value) || 0)}
                        className="w-20 h-8 px-2 rounded border border-border text-right tabular-nums text-sm"
                        step="0.1"
                      />
                      <span className="text-text-secondary text-sm">м²</span>
                      <button
                        onClick={() => removeZone(zone.id)}
                        className="text-text-muted hover:text-danger"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-text-secondary text-sm">
                  Выберите зоны для оклейки
                </div>
              )}
            </Card>

            <Card>
              <h2 className="mb-4" style={{ fontFamily: 'DM Sans' }}>Дополнительные услуги</h2>
              <button
                onClick={() => setIsAdditionalServicesDialogOpen(true)}
                className="w-full h-11 px-3 border border-border rounded-lg bg-surface hover:bg-surface-2 transition-colors flex items-center justify-between"
              >
                <span className="flex items-center gap-2 text-sm text-text-secondary">
                  Дополнительные услуги
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    <Plus size={13} />
                    <Pencil size={13} />
                    <Trash2 size={13} />
                  </span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(addonsTotal)}
                </span>
              </button>
            </Card>

            <Card>
              <h2 className="mb-4" style={{ fontFamily: 'DM Sans' }}>Комментарий</h2>
              <Textarea
                value={initialComment}
                onChange={(e) => setInitialComment(e.target.value)}
                placeholder="Добавьте комментарий к заказу..."
                className="min-h-24 rounded-lg border-border bg-surface text-sm"
              />
            </Card>

            <Card>
              <h2 className="mb-4" style={{ fontFamily: 'DM Sans' }}>Добавить фото</h2>
              <div className="space-y-3">
                <label className="h-12 px-4 rounded-lg border border-border bg-surface hover:bg-surface-2 transition-colors flex items-center justify-center text-sm cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      addPhotos(e.target.files);
                      e.currentTarget.value = '';
                    }}
                  />
                  Добавить фото
                </label>
                {projectPhotos.length ? (
                  <div className="grid grid-cols-3 gap-2">
                    {projectPhotos.map((item, idx) => (
                      <div key={`${item.file.name}-${idx}`} className="relative border border-border rounded-lg overflow-hidden bg-surface-2">
                        <img src={item.previewUrl} alt={item.file.name} className="w-full h-24 object-cover" />
                        <button
                          onClick={() => removePhoto(idx)}
                          className="absolute top-1 right-1 h-6 w-6 rounded-md bg-black/60 text-white flex items-center justify-center"
                        >
                          <Trash2 size={14} />
                        </button>
                        <div className="p-2">
                          <input
                            value={item.description}
                            onChange={(e) =>
                              setProjectPhotos((prev) =>
                                prev.map((photo, photoIdx) =>
                                  photoIdx === idx ? { ...photo, description: e.target.value } : photo
                                )
                              )
                            }
                            placeholder="Описание фото..."
                            className="h-8 w-full rounded-md border border-border bg-surface px-2 text-xs outline-none focus:border-border-strong"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-text-secondary">Фото пока не добавлены</div>
                )}
              </div>
            </Card>
          </div>

          {/* Summary */}
          <div className="col-span-2">
            <div className="sticky top-8">
              <Card>
                <h2 className="text-center mb-6" style={{ fontFamily: 'DM Sans' }}>
                  Заказ № {orderNumber || 'новый'}
                </h2>

                <Input
                  label="Номер заказа"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="Например: 004"
                  containerClassName="mb-4"
                />

                <Select
                  label="Валюта"
                  options={[
                    { value: 'RUB', label: 'RUB (₽)' },
                    { value: 'USD', label: 'USD ($)' },
                    { value: 'AMD', label: 'AMD (֏)' },
                  ]}
                  value={currency}
                  onChange={(e) => {
                    const nextCurrency = e.target.value as CurrencyCode;
                    setCurrency(nextCurrency);
                    setGlobalCurrency(nextCurrency);
                  }}
                  className="mb-4"
                />

                {/* Даты */}
                <div className="mb-4">
                  <label className="text-sm font-medium text-text-secondary mb-2 block">
                    Дата начала:
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div className="mb-4">
                  <label className="text-sm font-medium text-text-secondary mb-2 block">
                    Дата сдачи:
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div className="space-y-3 pb-4 border-b border-border">
                  <div className="flex justify-between text-sm">
                    <span className="text-text-secondary">Плёнка:</span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(materialTotal)}
                    </span>
                  </div>
                  {additionalServices.length > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Допы:</span>
                      <span className="font-medium tabular-nums">
                        {formatMoney(addonsTotal)}
                      </span>
                    </div>
                  )}
                  {executorSalaryRub > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Исполнители:</span>
                      <span className="font-medium tabular-nums">
                        {formatMoney(executorSalaryRub)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="py-4 space-y-3">
                  <div className="text-sm font-medium text-text-secondary mb-2">Работа:</div>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="radio"
                      checked={laborType === 'fixed'}
                      onChange={() => setLaborType('fixed')}
                      className="w-4 h-4"
                    />
                    <span>Фиксированная</span>
                  </label>
                  {laborType === 'fixed' && (
                    <Input
                      type="number"
                      value={laborValue}
                      onChange={(e) => setLaborValue(parseFloat(e.target.value) || 0)}
                      suffix={CURRENCY_SYMBOL[currency]}
                    />
                  )}

                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="radio"
                      checked={laborType === 'percent'}
                      onChange={() => setLaborType('percent')}
                      className="w-4 h-4"
                    />
                    <span>Процент</span>
                  </label>
                  {laborType === 'percent' && (
                    <div className="space-y-2">
                      <Input
                        type="number"
                        value={laborValue}
                        onChange={(e) => setLaborValue(parseFloat(e.target.value) || 0)}
                        suffix="%"
                      />
                      <div className="text-sm text-right text-text-secondary">
                        = {formatMoney(laborCost)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="py-4 border-t border-border border-b">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold" style={{ fontFamily: 'DM Sans' }}>
                      ИТОГО:
                    </span>
                    <span className="text-2xl font-bold tabular-nums" style={{ fontFamily: 'DM Sans' }}>
                      {formatMoney(total)}
                    </span>
                  </div>
                </div>

                <div className="pt-4 space-y-2">
                  <Button variant="primary" className="w-full" onClick={handleCreate}>
                    Создать заказ
                  </Button>
                  <Button variant="secondary" className="w-full" onClick={handleSaveDraft}>
                    Сохранить черновик
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <CreateClientDialog
        isOpen={isClientDialogOpen}
        onClose={() => setIsClientDialogOpen(false)}
        onSave={handleSaveClient}
      />
      <CreateCarDialog
        isOpen={isCarDialogOpen}
        onClose={() => setIsCarDialogOpen(false)}
        onSave={handleSaveCar}
      />
      <CreateFilmDialog
        isOpen={isFilmDialogOpen}
        onClose={() => setIsFilmDialogOpen(false)}
        onSave={handleSaveFilm}
        defaultType={filmTypeFilter}
      />

      {isExecutorDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsExecutorDialogOpen(false)} />
          <div className="relative w-full max-w-xl rounded-2xl border border-border bg-surface p-6 shadow-2xl">
            <h2 className="text-xl font-semibold mb-4">Исполнители</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto mb-4">
              {executors.map((executor) => (
                <div key={executor.id} className="flex items-center gap-2 border border-border rounded-lg p-2">
                  <div
                    className={clsx(
                      'h-8 flex-1 rounded-md border px-2 text-left text-sm flex items-center',
                      executorAssignments.some((assignment) => assignment.executorId === executor.id)
                        ? 'border-accent bg-accent/5'
                        : 'border-border bg-surface'
                    )}
                  >
                    {executor.name}
                  </div>
                  {editingExecutorId === executor.id ? (
                    <input
                      value={newExecutorName}
                      onChange={(e) => setNewExecutorName(e.target.value)}
                      onBlur={() => {
                        if (!newExecutorName.trim()) {
                          setEditingExecutorId('');
                          return;
                        }
                        const next = executors.map((item) =>
                          item.id === executor.id ? { ...item, name: newExecutorName.trim() } : item
                        );
                        persistExecutors(next);
                        setEditingExecutorId('');
                        setNewExecutorName('');
                      }}
                      autoFocus
                      className="h-8 w-40 rounded-md border border-border bg-surface px-2 text-sm"
                    />
                  ) : (
                    <button
                      className="h-8 w-8 rounded-md border border-border flex items-center justify-center"
                      onClick={() => {
                        setEditingExecutorId(executor.id);
                        setNewExecutorName(executor.name);
                      }}
                      title="Редактировать"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  <button
                    className="h-8 w-8 rounded-md border border-border flex items-center justify-center text-danger"
                    onClick={() => {
                      const next = executors.filter((item) => item.id !== executor.id);
                      persistExecutors(next.length ? next : DEFAULT_EXECUTORS);
                      setExecutorAssignments((prev) =>
                        prev.map((assignment) =>
                          assignment.executorId === executor.id ? { ...assignment, executorId: '' } : assignment
                        )
                      );
                    }}
                    title="Удалить"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newExecutorName}
                onChange={(e) => setNewExecutorName(e.target.value)}
                placeholder="Новый исполнитель"
              />
              <Button variant="secondary" onClick={addExecutor} disabled={!newExecutorName.trim()}>
                <Plus size={16} />
              </Button>
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="primary" onClick={() => setIsExecutorDialogOpen(false)}>Готово</Button>
            </div>
          </div>
        </div>
      ) : null}

      {isAdditionalServicesDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsAdditionalServicesDialogOpen(false)} />
          <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 shadow-2xl">
            <h2 className="text-xl font-semibold mb-4">Дополнительные услуги</h2>
            <div className="flex gap-2 mb-4">
              <Input
                placeholder="Название услуги..."
                value={newServiceName}
                onChange={(e) => setNewServiceName(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Цена..."
                value={newServicePrice}
                onChange={(e) => setNewServicePrice(parseFloat(e.target.value) || 0)}
                suffix={CURRENCY_SYMBOL[currency]}
              />
              <Button
                variant="secondary"
                onClick={addAdditionalService}
                disabled={!newServiceName.trim() || newServicePrice <= 0}
              >
                <Plus size={16} />
              </Button>
            </div>
            {additionalServices.length ? (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {additionalServices.map((service) => (
                  <div key={service.id} className="flex items-center gap-2 border border-border rounded-lg p-2">
                    <input
                      value={service.name}
                      onChange={(e) =>
                        setAdditionalServices((prev) =>
                          prev.map((item) => (item.id === service.id ? { ...item, name: e.target.value } : item))
                        )
                      }
                      className="h-8 flex-1 rounded-md border border-border bg-surface px-2 text-sm"
                    />
                    <input
                      type="number"
                      value={service.price}
                      onChange={(e) =>
                        setAdditionalServices((prev) =>
                          prev.map((item) => (item.id === service.id ? { ...item, price: parseFloat(e.target.value) || 0 } : item))
                        )
                      }
                      className="h-8 w-32 rounded-md border border-border bg-surface px-2 text-right text-sm"
                    />
                    <button onClick={() => removeAdditionalService(service.id)} className="h-8 w-8 rounded-md border border-border flex items-center justify-center text-danger">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-text-secondary py-8 text-center">Добавьте дополнительные услуги</div>
            )}
            <div className="mt-4 flex justify-end">
              <Button variant="primary" onClick={() => setIsAdditionalServicesDialogOpen(false)}>Готово</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { X, Plus, Printer, Trash2, Pencil, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Select } from '../components/ui/Select';
import { Input } from '../components/ui/Input';
import { mockOrders, mockClients, mockCars, mockFilms, type Order, type ProjectPhoto, type OrderComment, type OrderExecutorAssignment } from '../data/mockData';
import { clsx } from 'clsx';
import {
  CURRENCY_RATES,
  CURRENCY_SYMBOL,
  type CurrencyCode,
  getGlobalCurrency,
  setGlobalCurrency,
} from '../lib/currency';

type DetailStatus = 'pending' | 'in-progress' | 'completed' | 'draft';
type LaborType = 'fixed' | 'percent';

interface DetailZone {
  id: string;
  name: string;
  area: number;
  pricePerSqm: number;
  enabled: boolean;
}

interface ExpenseCatalogItem {
  id: string;
  name: string;
  defaultAmount: number;
}

interface ExtraExpense {
  id: string;
  catalogId?: string;
  name: string;
  amount: number;
}

interface EditablePhoto extends ProjectPhoto {
  id: string;
  isEditing?: boolean;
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

const quickZoneTags = ['Капот', 'Крыша', 'Бампер пер.', 'Бампер зад.', 'Зеркала', 'Пороги', 'Стойки', 'Арки'];
const defaultExpenseCatalog: ExpenseCatalogItem[] = [
  { id: 'exp-tint', name: 'Тонировка', defaultAmount: 6500 },
  { id: 'exp-detail', name: 'Детейлинг', defaultAmount: 4500 },
  { id: 'exp-polish', name: 'Полировка', defaultAmount: 7000 },
  { id: 'exp-salon', name: 'Оклейка салона', defaultAmount: 9000 },
];

const DEFAULT_EXECUTORS: Executor[] = [
  { id: 'exec-1', name: 'Исполнитель 1' },
  { id: 'exec-2', name: 'Исполнитель 2' },
];

function readExtraOrders(): Order[] {
  try {
    const raw = sessionStorage.getItem('wrapcalc_extra_orders');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Order[]) : [];
  } catch {
    return [];
  }
}

function writeExtraOrders(next: Order[]) {
  try {
    sessionStorage.setItem('wrapcalc_extra_orders', JSON.stringify(next));
  } catch {
    // ignore storage issues in demo mode
  }
}

function statusBadge(status: DetailStatus) {
  if (status === 'pending') return <Badge variant="new">Новый</Badge>;
  if (status === 'in-progress') return <Badge variant="progress">В работе</Badge>;
  if (status === 'completed') return <Badge variant="done">Выполнен</Badge>;
  return <Badge variant="draft">Черновик</Badge>;
}

export function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const allOrders = [...mockOrders, ...readExtraOrders()];
  const order = allOrders.find((o) => o.id === id);
  const [isCompleteDialogOpen, setIsCompleteDialogOpen] = useState(false);

  const [clientId, setClientId] = useState(order?.clientId ?? mockClients[0]?.id ?? '');
  const [carId, setCarId] = useState(order?.carId ?? mockCars[0]?.id ?? '');
  const [orderNumber, setOrderNumber] = useState(() => {
    if (!order) return '';
    return order.orderNumber?.trim() ? order.orderNumber : String(order.id).padStart(3, '0');
  });
  const [status, setStatus] = useState<DetailStatus>((order?.status as DetailStatus) ?? 'pending');
  const [startDate, setStartDate] = useState(order?.createdAt ?? new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(order?.dueDate ?? new Date().toISOString().split('T')[0]);
  const [filmType, setFilmType] = useState<'vinyl' | 'ppf'>(() => {
    const f = mockFilms.find((x) => x.id === order?.filmId);
    return f?.type ?? 'vinyl';
  });
  const [filmId, setFilmId] = useState(order?.filmId ?? mockFilms[0]?.id ?? '');
  const [pricePerSqm, setPricePerSqm] = useState(() => {
    const f = mockFilms.find((x) => x.id === order?.filmId);
    return f?.pricePerSqm ?? 0;
  });
  const [laborType, setLaborType] = useState<LaborType>('fixed');
  const [laborValue, setLaborValue] = useState(3000);
  const [currency, setCurrency] = useState<CurrencyCode>(
    () => ((order?.currency as CurrencyCode) || getGlobalCurrency())
  );
  const [executors, setExecutors] = useState<Executor[]>(() => {
    try {
      const raw = sessionStorage.getItem('wrapcalc_executors');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) && parsed.length ? (parsed as Executor[]) : DEFAULT_EXECUTORS;
    } catch {
      return DEFAULT_EXECUTORS;
    }
  });
  const [executorAssignments, setExecutorAssignments] = useState<ExecutorAssignment[]>(() => {
    if (order?.executors?.length) {
      return order.executors.map((assignment) => ({
        id: assignment.id || `assignment-${Date.now()}-${assignment.executorId || 'x'}`,
        executorId: assignment.executorId || '',
        task: assignment.task || '',
        salary: assignment.salary || 0,
      }));
    }
    if (order?.executorId || order?.executorTask || order?.executorSalary) {
      return [
        {
          id: `assignment-legacy-${Date.now()}`,
          executorId: order.executorId || '',
          task: order.executorTask || '',
          salary: order.executorSalary || 0,
        },
      ];
    }
    return [];
  });
  const [isExecutorDialogOpen, setIsExecutorDialogOpen] = useState(false);
  const [newExecutorName, setNewExecutorName] = useState('');
  const [editingExecutorId, setEditingExecutorId] = useState('');
  const [isExpensesDialogOpen, setIsExpensesDialogOpen] = useState(false);
  const [expenseCatalog, setExpenseCatalog] = useState<ExpenseCatalogItem[]>(defaultExpenseCatalog);
  const [expenseSearch, setExpenseSearch] = useState('');
  const [selectedExpenseCatalogId, setSelectedExpenseCatalogId] = useState('');
  const [newCatalogName, setNewCatalogName] = useState('');
  const [newCatalogAmount, setNewCatalogAmount] = useState(0);
  const [editingCatalogId, setEditingCatalogId] = useState('');
  const [extraExpenses, setExtraExpenses] = useState<ExtraExpense[]>([]);
  const [comments, setComments] = useState<OrderComment[]>(() => {
    if (order?.comments?.length) return order.comments;
    if (order?.notes?.trim()) {
      return [{ id: `comment-seed-${order.id}`, text: order.notes.trim(), createdAt: order.createdAt }];
    }
    return [];
  });
  const [commentDraft, setCommentDraft] = useState('');
  const [editingCommentId, setEditingCommentId] = useState('');
  const [orderPhotos, setOrderPhotos] = useState<EditablePhoto[]>(() =>
    (order?.photos ?? []).map((photo, index) => ({
      id: `photo-${index + 1}-${Date.now()}`,
      url: typeof photo === 'string' ? photo : photo.url,
      description: typeof photo === 'string' ? '' : (photo.description ?? ''),
      isEditing: false,
    }))
  );
  const [zones, setZones] = useState<DetailZone[]>(() => {
    const selectedCar = mockCars.find((c) => c.id === (order?.carId ?? mockCars[0]?.id));
    const selectedIds = new Set(order?.zones ?? []);
    const base = (selectedCar?.zones ?? []).map((z) => ({
      id: z.id,
      name: z.name,
      area: z.area,
      pricePerSqm: pricePerSqm || (mockFilms.find((f) => f.id === order?.filmId)?.pricePerSqm ?? 0),
      enabled: selectedIds.size ? selectedIds.has(z.id) : true,
    }));
    return base;
  });

  if (!order) {
    return (
      <div className="p-8">
        <h2 className="text-xl font-semibold mb-4">Заказ не найден</h2>
        <Button variant="secondary" onClick={() => navigate('/orders')}>Вернуться к списку</Button>
      </div>
    );
  }

  const selectedClient = mockClients.find((c) => c.id === clientId);
  const selectedCar = mockCars.find((c) => c.id === carId);

  const filmsByType = mockFilms.filter((f) => f.type === filmType);

  const totalArea = useMemo(
    () => zones.filter((z) => z.enabled).reduce((sum, z) => sum + z.area, 0),
    [zones]
  );
  const materialTotal = useMemo(
    () => zones.filter((z) => z.enabled).reduce((sum, z) => sum + z.area * z.pricePerSqm, 0),
    [zones]
  );
  const laborTotal = laborType === 'fixed' ? laborValue : (materialTotal * laborValue) / 100;
  const executorSalaryRub = useMemo(
    () =>
      executorAssignments.reduce((sum, assignment) => {
        const amount = assignment.salary || 0;
        return sum + (currency === 'RUB' ? amount : amount / CURRENCY_RATES[currency]);
      }, 0),
    [executorAssignments, currency]
  );
  const extraExpensesTotal = useMemo(
    () => extraExpenses.reduce((sum, item) => sum + (item.amount || 0), 0),
    [extraExpenses]
  );
  const filteredCatalog = expenseCatalog.filter((item) =>
    item.name.toLowerCase().includes(expenseSearch.toLowerCase())
  );
  const total = materialTotal + laborTotal + extraExpensesTotal + executorSalaryRub;
  const isLocked = status === 'completed';
  const formatMoney = (amountRub: number) => {
    const converted = amountRub * CURRENCY_RATES[currency];
    const digits = currency === 'RUB' ? 0 : 2;
    return `${converted.toLocaleString('ru-RU', { maximumFractionDigits: digits })} ${CURRENCY_SYMBOL[currency]}`;
  };

  const persistExtraOrderPatch = (patch: Partial<Order>) => {
    const extraOrders = readExtraOrders();
    const idx = extraOrders.findIndex((x) => x.id === order.id);
    if (idx < 0) return;
    const next = [...extraOrders];
    next[idx] = { ...next[idx], ...patch };
    writeExtraOrders(next);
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

  const addZoneTag = (name: string) => {
    setZones((prev) => {
      const existing = prev.find((z) => z.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        return prev.map((z) => (z.id === existing.id ? { ...z, enabled: true } : z));
      }
      return [
        ...prev,
        {
          id: `zone-${Date.now()}`,
          name,
          area: 0,
          pricePerSqm,
          enabled: true,
        },
      ];
    });
  };

  const saveOrder = () => {
    const executorsPayload = buildExecutorsPayload();
    persistExtraOrderPatch({
      orderNumber: orderNumber.trim() || order.orderNumber || String(order.id).padStart(3, '0'),
      status: status as Order['status'],
      createdAt: startDate,
      dueDate,
      executors: executorsPayload.executors,
      executorId: executorsPayload.executorId,
      executorName: executorsPayload.executorName,
      executorTask: executorsPayload.executorTask,
      executorSalary: executorsPayload.executorSalary,
      currency,
      totalPrice: Math.round(total * CURRENCY_RATES[currency]),
      photos: orderPhotos.map((photo) => ({ url: photo.url, description: photo.description || '' })),
      comments,
      notes: comments.map((x) => x.text).join('\n'),
    });
    toast.success('Заказ сохранён');
  };

  const completeOrder = () => {
    setStatus('completed');
    const executorsPayload = buildExecutorsPayload();
    persistExtraOrderPatch({
      orderNumber: orderNumber.trim() || order.orderNumber || String(order.id).padStart(3, '0'),
      status: 'completed',
      createdAt: startDate,
      dueDate,
      executors: executorsPayload.executors,
      executorId: executorsPayload.executorId,
      executorName: executorsPayload.executorName,
      executorTask: executorsPayload.executorTask,
      executorSalary: executorsPayload.executorSalary,
      currency,
      totalPrice: Math.round(total * CURRENCY_RATES[currency]),
      comments,
      notes: comments.map((x) => x.text).join('\n'),
    });
    setIsCompleteDialogOpen(false);
    toast.success('Заказ завершён');
  };

  const shareOrder = async () => {
    const text = `Заказ #${order.id}\nКлиент: ${selectedClient?.name ?? '—'}\nАвто: ${selectedCar?.brand ?? ''} ${selectedCar?.model ?? ''}\nИтого: ${formatMoney(total)}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Текст сметы скопирован');
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  const addExpenseFromCatalog = () => {
    if (!selectedExpenseCatalogId) return;
    const item = expenseCatalog.find((x) => x.id === selectedExpenseCatalogId);
    if (!item) return;
    setExtraExpenses((prev) => [
      ...prev,
      {
        id: `extra-${Date.now()}`,
        catalogId: item.id,
        name: item.name,
        amount: item.defaultAmount,
      },
    ]);
    setSelectedExpenseCatalogId('');
  };

  const addCatalogItem = () => {
    if (!newCatalogName.trim() || newCatalogAmount <= 0) return;
    const item: ExpenseCatalogItem = {
      id: `catalog-${Date.now()}`,
      name: newCatalogName.trim(),
      defaultAmount: newCatalogAmount,
    };
    setExpenseCatalog((prev) => [...prev, item]);
    setNewCatalogName('');
    setNewCatalogAmount(0);
  };

  const saveCatalogEdit = () => {
    if (!editingCatalogId || !newCatalogName.trim() || newCatalogAmount <= 0) return;
    setExpenseCatalog((prev) =>
      prev.map((item) =>
        item.id === editingCatalogId
          ? { ...item, name: newCatalogName.trim(), defaultAmount: newCatalogAmount }
          : item
      )
    );
    setEditingCatalogId('');
    setNewCatalogName('');
    setNewCatalogAmount(0);
  };

  const addOrderPhotos = (files: FileList | null) => {
    if (!files?.length) return;
    const next = Array.from(files)
      .filter((file) => file.type.startsWith('image/'))
      .map((file, index) => ({
        id: `photo-${Date.now()}-${index}`,
        url: URL.createObjectURL(file),
        description: '',
        isEditing: true,
      }));
    setOrderPhotos((prev) => [...prev, ...next]);
  };

  const removeOrderPhoto = (photoId: string) => {
    setOrderPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
  };

  const addComment = () => {
    const text = commentDraft.trim();
    if (!text) return;
    const next: OrderComment[] = [
      ...comments,
      { id: `comment-${Date.now()}`, text, createdAt: new Date().toISOString() },
    ];
    setComments(next);
    setCommentDraft('');
    persistExtraOrderPatch({ comments: next, notes: next.map((x) => x.text).join('\n') });
  };

  const updateComment = (commentId: string, text: string) => {
    const next = comments.map((item) => (item.id === commentId ? { ...item, text } : item));
    setComments(next);
    persistExtraOrderPatch({ comments: next, notes: next.map((x) => x.text).join('\n') });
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

  return (
    <div className="p-4 md:p-6 xl:p-8 space-y-3 md:space-y-4">
      <div className="hidden md:block text-sm text-text-secondary">
        <button className="hover:text-text-primary" onClick={() => navigate('/orders')}>Заказы</button>
        <span className="mx-2">/</span>
        <span>#{orderNumber || order.id} — {selectedClient?.name ?? 'Клиент'}</span>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-[30px] md:text-[28px] font-semibold">Edit Order</h1>
          {statusBadge(status)}
        </div>
        <div className="flex items-center gap-2">
          {status !== 'completed' ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCompleteDialogOpen(true)}
              className="hidden md:inline-flex"
            >
              Завершить заказ
            </Button>
          ) : null}
          <button className="h-10 w-10 rounded-lg border border-border bg-surface flex items-center justify-center" onClick={() => navigate('/orders')}>
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 xl:gap-6">
        <div className="xl:col-span-3 space-y-4 md:space-y-6">
          <Card>
            <h2 className="text-xl font-semibold mb-4">Клиент и авто</h2>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Номер заказа"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="Например: 004"
                disabled={isLocked}
              />
              <Input
                label="Дата начала"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={isLocked}
              />
              <Input
                label="Дата сдачи"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isLocked}
              />
              <Select
                label="Валюта"
                value={currency}
                onChange={(e) => {
                  const nextCurrency = e.target.value as CurrencyCode;
                  setCurrency(nextCurrency);
                  setGlobalCurrency(nextCurrency);
                }}
                options={[
                  { value: 'RUB', label: 'RUB (₽)' },
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'AMD', label: 'AMD (֏)' },
                ]}
                disabled={isLocked}
              />
              <Select
                label="Клиент"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                options={mockClients.map((c) => ({ value: c.id, label: c.name }))}
                disabled={isLocked}
              />
              <Select
                label="Авто"
                value={carId}
                onChange={(e) => {
                  const nextCarId = e.target.value;
                  setCarId(nextCarId);
                  const car = mockCars.find((c) => c.id === nextCarId);
                  if (car) {
                    setZones(
                      car.zones.map((z) => ({
                        id: z.id,
                        name: z.name,
                        area: z.area,
                        pricePerSqm,
                        enabled: true,
                      }))
                    );
                  }
                }}
                options={mockCars.filter((c) => c.clientId === clientId || !c.clientId).map((c) => ({ value: c.id, label: `${c.brand} ${c.model} ${c.year}` }))}
                disabled={isLocked}
              />
              <Select
                label="Статус"
                value={status}
                onChange={(e) => setStatus(e.target.value as DetailStatus)}
                options={[
                  { value: 'pending', label: 'Новый' },
                  { value: 'in-progress', label: 'В работе' },
                  { value: 'completed', label: 'Выполнен' },
                  { value: 'draft', label: 'Черновик' },
                ]}
                disabled={isLocked}
              />
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold mb-4">Исполнители</h2>
            <div className="space-y-3">
              <button
                onClick={() => setIsExecutorDialogOpen(true)}
                disabled={isLocked}
                className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary flex items-center justify-between hover:bg-surface-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                          className="h-7 w-7 rounded-md border border-border bg-surface text-danger hover:text-danger flex items-center justify-center disabled:opacity-50"
                          title="Удалить назначение"
                          disabled={isLocked}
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
                        disabled={isLocked}
                      />
                      <Input
                        label="Задача"
                        value={assignment.task}
                        onChange={(e) => updateExecutorAssignment(assignment.id, { task: e.target.value })}
                        placeholder="Опишите задачу"
                        disabled={isLocked}
                      />
                      <Input
                        label="Зарплата"
                        type="number"
                        value={assignment.salary}
                        onChange={(e) => updateExecutorAssignment(assignment.id, { salary: parseFloat(e.target.value) || 0 })}
                        suffix={CURRENCY_SYMBOL[currency]}
                        disabled={isLocked}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-text-secondary">Исполнители пока не назначены</div>
              )}
              <Button variant="secondary" onClick={addExecutorAssignment} disabled={isLocked}>
                <Plus size={16} />
                Назначить исполнителя
              </Button>
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold mb-4">Плёнка</h2>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Button variant={filmType === 'vinyl' ? 'primary' : 'secondary'} className="flex-1" onClick={() => setFilmType('vinyl')} disabled={isLocked}>Виниловая</Button>
                <Button variant={filmType === 'ppf' ? 'primary' : 'secondary'} className="flex-1" onClick={() => setFilmType('ppf')} disabled={isLocked}>PPF</Button>
              </div>
              <Select
                label="Плёнка"
                value={filmId}
                onChange={(e) => {
                  setFilmId(e.target.value);
                  const film = mockFilms.find((f) => f.id === e.target.value);
                  if (film) {
                    setPricePerSqm(film.pricePerSqm);
                    setZones((prev) => prev.map((z) => ({ ...z, pricePerSqm: film.pricePerSqm })));
                  }
                }}
                options={filmsByType.map((f) => ({ value: f.id, label: f.name }))}
                disabled={isLocked}
              />
              <Input label="Цена/м²" type="number" value={pricePerSqm} onChange={(e) => {
                const next = parseFloat(e.target.value) || 0;
                setPricePerSqm(next);
                setZones((prev) => prev.map((z) => ({ ...z, pricePerSqm: next })));
              }} suffix={CURRENCY_SYMBOL[currency]} disabled={isLocked} />
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold mb-4">Добавить фото</h2>
            <div className="space-y-3">
              <label className="h-10 px-4 rounded-lg border border-border bg-surface hover:bg-surface-2 transition-colors flex items-center justify-center text-sm cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={isLocked}
                  onChange={(e) => {
                    addOrderPhotos(e.target.files);
                    e.currentTarget.value = '';
                  }}
                />
                Добавить фото
              </label>
              {orderPhotos.length ? (
                <div className="grid grid-cols-3 gap-2">
                  {orderPhotos.map((photo, idx) => (
                    <div key={photo.id} className="border border-border rounded-lg overflow-hidden bg-surface-2">
                      <a href={photo.url} target="_blank" rel="noreferrer" className="block">
                        <img src={photo.url} alt={`Фото ${idx + 1}`} className="w-full h-24 object-cover" />
                      </a>
                      <div className="p-2 space-y-2">
                        {photo.isEditing ? (
                          <input
                            value={photo.description ?? ''}
                            disabled={isLocked}
                            onChange={(e) =>
                              setOrderPhotos((prev) =>
                                prev.map((item) =>
                                  item.id === photo.id ? { ...item, description: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Описание фото..."
                            className="h-8 w-full rounded-md border border-border bg-surface px-2 text-xs outline-none focus:border-border-strong"
                          />
                        ) : (
                          <div className="text-xs text-text-secondary min-h-4 truncate">
                            {photo.description || 'Без описания'}
                          </div>
                        )}
                        <div className="flex items-center justify-end gap-1">
                          <button
                            className="h-7 w-7 rounded-md border border-border bg-surface flex items-center justify-center"
                            onClick={() =>
                              setOrderPhotos((prev) =>
                                prev.map((item) =>
                                  item.id === photo.id ? { ...item, isEditing: !item.isEditing } : item
                                )
                              )
                            }
                            disabled={isLocked}
                            title="Редактировать"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="h-7 w-7 rounded-md border border-border bg-surface text-danger hover:text-danger flex items-center justify-center"
                            onClick={() => removeOrderPhoto(photo.id)}
                            disabled={isLocked}
                            title="Удалить"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-text-secondary">Фото не добавлены</div>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Зоны оклейки</h2>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setIsExpensesDialogOpen(true)} disabled={isLocked}>
                  Дополнительные услуги
                </Button>
                <Button variant="secondary" size="sm" onClick={() => addZoneTag('Новая зона')} disabled={isLocked}>
                  <Plus size={16} />
                  Добавить зону
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {quickZoneTags.map((name) => (
                <Button key={name} size="sm" variant="secondary" onClick={() => addZoneTag(name)} disabled={isLocked}>
                  {name}
                </Button>
              ))}
            </div>

            <div className="flex gap-2 mb-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={isLocked}
                onClick={() => setZones((prev) => prev.map((zone) => ({ ...zone, enabled: true })))}
              >
                Выбрать все
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isLocked}
                onClick={() => setZones((prev) => prev.map((zone) => ({ ...zone, enabled: false })))}
              >
                Снять все
              </Button>
            </div>

            <div className="overflow-x-auto">
              <div className="border border-border rounded-xl overflow-hidden min-w-[620px]">
                <div className="grid grid-cols-[40px_1fr_100px_100px_120px_40px] gap-3 px-4 h-11 items-center bg-surface-2 border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
                  <div></div>
                  <div>Зона</div>
                  <div className="text-right">м²</div>
                  <div className="text-right">{CURRENCY_SYMBOL[currency]}/м²</div>
                  <div className="text-right">Сумма</div>
                  <div></div>
                </div>

                {zones.map((zone) => (
                  <div key={zone.id} className="grid grid-cols-[40px_1fr_100px_100px_120px_40px] gap-3 px-4 h-12 items-center border-b border-border last:border-b-0">
                    <input
                      type="checkbox"
                      checked={zone.enabled}
                      onChange={() => setZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, enabled: !z.enabled } : z)))}
                      className="w-4 h-4"
                      disabled={isLocked}
                    />
                    <div className={zone.enabled ? '' : 'text-text-muted'}>{zone.name}</div>
                    <input
                      type="number"
                      step="0.1"
                      value={zone.area}
                      onChange={(e) => setZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, area: parseFloat(e.target.value) || 0 } : z)))}
                      className="h-8 rounded-lg border border-border px-2 text-right text-sm"
                      disabled={isLocked}
                    />
                    <input
                      type="number"
                      value={zone.pricePerSqm}
                      onChange={(e) => setZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, pricePerSqm: parseFloat(e.target.value) || 0 } : z)))}
                      className="h-8 rounded-lg border border-border px-2 text-right text-sm"
                      disabled={isLocked}
                    />
                    <div className="text-right tabular-nums">{zone.enabled ? formatMoney(zone.area * zone.pricePerSqm) : '—'}</div>
                    <button className="text-text-muted hover:text-danger" onClick={() => setZones((prev) => prev.filter((z) => z.id !== zone.id))} disabled={isLocked}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Дополнительные услуги</h2>
              <Button variant="secondary" size="sm" onClick={() => setIsExpensesDialogOpen(true)} disabled={isLocked}>
                Добавить
              </Button>
            </div>
            <button
              onClick={() => setIsExpensesDialogOpen(true)}
              disabled={isLocked}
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
              <span className="font-medium tabular-nums">{formatMoney(extraExpensesTotal)}</span>
            </button>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold mb-4">Комментарии</h2>
            <div className="flex gap-2 mb-3">
              <Input
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Новый комментарий..."
              />
              <Button variant="secondary" onClick={addComment} disabled={!commentDraft.trim()}>
                <Plus size={16} />
              </Button>
            </div>
            {comments.length ? (
              <div className="space-y-2">
                {comments.map((comment) => (
                  <div key={comment.id} className="border border-border rounded-lg p-2">
                    {editingCommentId === comment.id ? (
                      <Input
                        value={comment.text}
                        onChange={(e) => updateComment(comment.id, e.target.value)}
                        onBlur={() => setEditingCommentId('')}
                        autoFocus
                      />
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm">{comment.text}</div>
                          <div className="text-xs text-text-muted mt-1">{new Date(comment.createdAt).toLocaleString('ru-RU')}</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            className="h-7 w-7 rounded-md border border-border bg-surface flex items-center justify-center"
                            onClick={() => setEditingCommentId(comment.id)}
                            title="Редактировать"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="h-7 w-7 rounded-md border border-border bg-surface text-danger hover:text-danger flex items-center justify-center"
                            onClick={() => {
                              const next = comments.filter((item) => item.id !== comment.id);
                              setComments(next);
                              persistExtraOrderPatch({ comments: next, notes: next.map((x) => x.text).join('\n') });
                            }}
                            title="Удалить"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-text-secondary">Комментариев пока нет</div>
            )}
          </Card>
        </div>

        <div className="xl:col-span-2">
          <div className="xl:sticky xl:top-8">
            <Card>
              <h2 className="text-xl font-semibold text-center mb-5">ИТОГО</h2>

              <div className="space-y-3 pb-4 border-b border-border">
                <div className="flex justify-between text-sm">
                  <span className="text-text-secondary">Метраж:</span>
                  <span className="font-medium tabular-nums">{totalArea.toFixed(1)} м²</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-text-secondary">Плёнка:</span>
                  <span className="font-medium tabular-nums">{formatMoney(materialTotal)}</span>
                </div>
                <button
                  className="w-full flex items-center justify-between text-sm hover:text-text-primary transition-colors rounded-md px-1"
                  onClick={() => setIsExpensesDialogOpen(true)}
                  disabled={isLocked}
                >
                  <span className="text-text-secondary flex items-center gap-2">
                    Дополнительные расходы
                    <span className="inline-flex items-center gap-1 text-text-muted">
                      <Plus size={13} />
                      <Pencil size={13} />
                      <Trash2 size={13} />
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{formatMoney(extraExpensesTotal)}</span>
                </button>
                {executorSalaryRub > 0 ? (
                  <div className="flex justify-between text-sm">
                    <span className="text-text-secondary">Исполнители:</span>
                    <span className="font-medium tabular-nums">{formatMoney(executorSalaryRub)}</span>
                  </div>
                ) : null}
              </div>

              <div className="py-4 space-y-2">
                <div className="text-sm font-medium text-text-secondary mb-1">Стоимость работы:</div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" checked={laborType === 'fixed'} onChange={() => setLaborType('fixed')} disabled={isLocked} />
                  <span>Фиксированная</span>
                </label>
                {laborType === 'fixed' ? <Input type="number" value={laborValue} onChange={(e) => setLaborValue(parseFloat(e.target.value) || 0)} suffix={CURRENCY_SYMBOL[currency]} disabled={isLocked} /> : null}

                <label className="flex items-center gap-2 text-sm mt-2">
                  <input type="radio" checked={laborType === 'percent'} onChange={() => setLaborType('percent')} disabled={isLocked} />
                  <span>Процент</span>
                </label>
                {laborType === 'percent' ? (
                  <div className="space-y-1">
                    <Input type="number" value={laborValue} onChange={(e) => setLaborValue(parseFloat(e.target.value) || 0)} suffix="%" disabled={isLocked} />
                    <div className="text-sm text-right text-text-secondary">= {formatMoney(laborTotal)}</div>
                  </div>
                ) : null}
              </div>

              <div className="py-4 border-t border-border border-b mb-4">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold">ИТОГО:</span>
                  <span className="text-2xl font-bold tabular-nums">{formatMoney(total)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Button variant="primary" className="w-full" onClick={saveOrder} disabled={isLocked}>Сохранить заказ</Button>
                <Button variant="secondary" className="w-full" onClick={() => window.print()}>
                  <Printer size={16} />
                  Распечатать смету
                </Button>
                <Button variant="ghost" className="w-full" onClick={shareOrder}>Поделиться</Button>
              </div>
            </Card>
          </div>
        </div>
      </div>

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

      {isExpensesDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsExpensesDialogOpen(false)} />
          <div className="relative w-full max-w-3xl rounded-2xl border border-border bg-surface p-6 shadow-2xl">
            <h2 className="text-xl font-semibold mb-4">Дополнительные расходы</h2>

            <div className="grid grid-cols-[1fr_150px_48px_48px_48px] gap-2 mb-3">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  value={expenseSearch}
                  onChange={(e) => setExpenseSearch(e.target.value)}
                  placeholder="Поиск расхода..."
                  className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-border-strong"
                />
              </div>
              <select
                value={selectedExpenseCatalogId}
                onChange={(e) => setSelectedExpenseCatalogId(e.target.value)}
                className="h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none"
              >
                <option value="">Выберите</option>
                {filteredCatalog.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <Button variant="secondary" className="h-10 px-0" onClick={addExpenseFromCatalog} title="Добавить">
                <Plus size={16} />
              </Button>
              <Button
                variant="secondary"
                className="h-10 px-0"
                onClick={() => {
                  const item = expenseCatalog.find((x) => x.id === selectedExpenseCatalogId);
                  if (!item) return;
                  setEditingCatalogId(item.id);
                  setNewCatalogName(item.name);
                  setNewCatalogAmount(item.defaultAmount);
                }}
                title="Редактировать"
              >
                <Pencil size={16} />
              </Button>
              <Button
                variant="secondary"
                className="h-10 px-0 text-danger hover:text-danger"
                onClick={() => {
                  if (!selectedExpenseCatalogId) return;
                  setExpenseCatalog((prev) => prev.filter((x) => x.id !== selectedExpenseCatalogId));
                  setSelectedExpenseCatalogId('');
                }}
                title="Удалить"
              >
                <Trash2 size={16} />
              </Button>
            </div>

            <div className="grid grid-cols-[1fr_150px_120px] gap-2 mb-4">
              <Input
                placeholder="Название расхода"
                value={newCatalogName}
                onChange={(e) => setNewCatalogName(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Сумма"
                value={newCatalogAmount}
                onChange={(e) => setNewCatalogAmount(parseFloat(e.target.value) || 0)}
              />
              {editingCatalogId ? (
                <Button variant="secondary" onClick={saveCatalogEdit}>Сохранить</Button>
              ) : (
                <Button variant="secondary" onClick={addCatalogItem}>+ Новый</Button>
              )}
            </div>

            <div className="rounded-xl border border-border overflow-hidden">
              <div className="grid grid-cols-[1fr_160px_60px] gap-3 px-4 h-10 items-center bg-surface-2 border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
                <div>Расход</div>
                <div className="text-right">Сумма</div>
                <div></div>
              </div>
              {extraExpenses.length ? (
                extraExpenses.map((item) => (
                  <div key={item.id} className="grid grid-cols-[1fr_160px_60px] gap-3 px-4 h-11 items-center border-b border-border last:border-b-0">
                    <div>{item.name}</div>
                    <input
                      type="number"
                      value={item.amount}
                      onChange={(e) =>
                        setExtraExpenses((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, amount: parseFloat(e.target.value) || 0 } : x))
                        )
                      }
                      className="h-8 rounded-lg border border-border px-2 text-right text-sm"
                    />
                    <button
                      className="text-text-muted hover:text-danger"
                      onClick={() => setExtraExpenses((prev) => prev.filter((x) => x.id !== item.id))}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-sm text-text-secondary text-center">Расходы не добавлены</div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm text-text-secondary">
                Итого доп. расходов: <span className="font-medium text-text-primary tabular-nums">{formatMoney(extraExpensesTotal)}</span>
              </div>
              <Button variant="primary" onClick={() => setIsExpensesDialogOpen(false)}>Готово</Button>
            </div>
          </div>
        </div>
      ) : null}

      {isCompleteDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsCompleteDialogOpen(false)} />
          <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 shadow-2xl">
            <h2 className="text-xl font-semibold mb-4">Завершить заказ #{orderNumber || order.id}</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Клиент</span>
                <span className="text-right">{selectedClient?.name ?? '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Автомобиль</span>
                <span className="text-right">{selectedCar ? `${selectedCar.brand} ${selectedCar.model} ${selectedCar.year}` : '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Плёнка</span>
                <span className="text-right">{mockFilms.find((f) => f.id === filmId)?.name ?? '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Дата создания</span>
                <span className="text-right">{new Date(startDate).toLocaleDateString('ru-RU')}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Дата сдачи</span>
                <span className="text-right">{new Date(dueDate).toLocaleDateString('ru-RU')}</span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <div className="rounded-xl border border-border overflow-hidden min-w-[420px]">
                <div className="grid grid-cols-[1fr_88px_120px] gap-3 px-4 h-10 items-center bg-surface-2 border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
                  <div>Зона</div>
                  <div className="text-right">м²</div>
                  <div className="text-right">Сумма</div>
                </div>
                {zones.filter((z) => z.enabled).map((zone) => (
                  <div key={zone.id} className="grid grid-cols-[1fr_88px_120px] gap-3 px-4 h-10 items-center border-b border-border last:border-b-0">
                    <div>{zone.name}</div>
                    <div className="text-right tabular-nums">{zone.area.toFixed(1)}</div>
                    <div className="text-right tabular-nums">{formatMoney(zone.area * zone.pricePerSqm)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-text-secondary">Материалы</span>
                <span className="tabular-nums">{formatMoney(materialTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Работа</span>
                <span className="tabular-nums">{formatMoney(laborTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Доп. расходы</span>
                <span className="tabular-nums">{formatMoney(extraExpensesTotal)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold pt-2 border-t border-border">
                <span>Итого</span>
                <span className="tabular-nums">{formatMoney(total)}</span>
              </div>
            </div>

            <div className="mt-6 flex gap-2 justify-end">
              <Button variant="secondary" onClick={() => setIsCompleteDialogOpen(false)}>Отмена</Button>
              <Button variant="primary" onClick={completeOrder}>Подтвердить завершение</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

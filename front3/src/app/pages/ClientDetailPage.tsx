import React, { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router';
import { Edit, Phone, Mail, FileText } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { EditClientDialog } from '../components/EditClientDialog';
import { mockClients, mockOrders, mockCars, mockFilms, type Client } from '../data/mockData';
import { toast } from 'sonner';
import { CURRENCY_SYMBOL, type CurrencyCode, formatMoneyFromRub, getGlobalCurrency } from '../lib/currency';

type TabKey = 'orders' | 'cars' | 'notes';

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function statusBadge(status: string) {
  if (status === 'pending') return <Badge variant="new">Новый</Badge>;
  if (status === 'in-progress') return <Badge variant="progress">В работе</Badge>;
  if (status === 'completed') return <Badge variant="done">Выполнен</Badge>;
  return <Badge variant="draft">Черновик</Badge>;
}

export function ClientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currency = getGlobalCurrency();

  const baseClient = mockClients.find((c) => c.id === id);
  const [client, setClient] = useState(baseClient ?? null);
  const [activeTab, setActiveTab] = useState<TabKey>('orders');
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState(baseClient?.notes ?? '');

  if (!client) {
    return (
      <div className="p-8">
        <div className="text-center">
          <h2 className="text-xl font-semibold">Клиент не найден</h2>
          <Link to="/clients">
            <Button variant="secondary" className="mt-4">Вернуться к списку</Button>
          </Link>
        </div>
      </div>
    );
  }

  const clientOrders = useMemo(() => mockOrders.filter((o) => o.clientId === id), [id]);
  const clientCars = useMemo(() => mockCars.filter((c) => c.clientId === id), [id]);
  const totalSpent = clientOrders.reduce((sum, o) => sum + o.totalPrice, 0);

  const initials = client.name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSaveClient = (updated: Partial<Client>) => {
    setClient((prev) => (prev ? { ...prev, ...updated } : prev));
    toast.success('Клиент обновлён');
  };

  const saveNotes = () => {
    if (notesDraft === client.notes) return;
    setClient({ ...client, notes: notesDraft });
    toast.success('Заметки сохранены');
  };

  return (
    <div className="p-8">
      <div className="text-sm text-text-secondary mb-4">
        <Link to="/clients" className="hover:text-text-primary">Клиенты</Link>
        <span className="mx-2">/</span>
        <span>{client.name}</span>
      </div>

      <div className="grid grid-cols-[300px_1fr] gap-6">
        <Card className="h-fit sticky top-8">
          <div className="flex items-start justify-between mb-5">
            <div className="w-14 h-14 rounded-full bg-accent text-white flex items-center justify-center text-xl font-semibold">
              {initials}
            </div>
            <Button variant="secondary" size="sm" onClick={() => setIsEditDialogOpen(true)}>
              <Edit size={16} />
              Редактировать
            </Button>
          </div>

          <div className="text-lg font-semibold mb-4">{client.name}</div>

          <div className="space-y-3 pb-4 border-b border-border">
            <div className="flex items-start gap-2 text-sm">
              <Phone size={16} className="mt-0.5 text-text-muted" />
              <span>{client.phone || '—'}</span>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <Mail size={16} className="mt-0.5 text-text-muted" />
              <span>{client.email || '—'}</span>
            </div>
            <div className="flex items-start gap-2 text-sm text-text-secondary">
              <FileText size={16} className="mt-0.5" />
              <span>Заметки: {client.notes || '—'}</span>
            </div>
          </div>

          <div className="space-y-2 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-text-secondary">Клиент с:</span>
              <span className="font-medium">{formatDate(client.created)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Заказов:</span>
              <span className="font-medium tabular-nums">{clientOrders.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Потрачено:</span>
              <span className="font-medium tabular-nums">{formatMoneyFromRub(totalSpent, currency)}</span>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Button variant={activeTab === 'orders' ? 'primary' : 'secondary'} size="sm" onClick={() => setActiveTab('orders')}>
              История заказов
            </Button>
            <Button variant={activeTab === 'cars' ? 'primary' : 'secondary'} size="sm" onClick={() => setActiveTab('cars')}>
              Автомобили
            </Button>
            <Button variant={activeTab === 'notes' ? 'primary' : 'secondary'} size="sm" onClick={() => setActiveTab('notes')}>
              Заметки
            </Button>
          </div>

          {activeTab === 'orders' ? (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">История заказов</h2>
                <Button variant="primary" size="sm" onClick={() => navigate('/orders/new')}>
                  Добавить проект
                </Button>
              </div>

              {clientOrders.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Дата</TableHead>
                      <TableHead>Авто</TableHead>
                      <TableHead>Плёнка</TableHead>
                      <TableHead>Зоны</TableHead>
                      <TableHead align="right">Сумма</TableHead>
                      <TableHead>Статус</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clientOrders.map((order) => {
                      const car = mockCars.find((c) => c.id === order.carId);
                      const film = mockFilms.find((f) => f.id === order.filmId);
                      return (
                        <TableRow key={order.id} onClick={() => navigate(`/orders/${order.id}`)}>
                          <TableCell className="text-text-secondary">{formatDate(order.createdAt)}</TableCell>
                          <TableCell>{car ? `${car.brand} ${car.model}` : '—'}</TableCell>
                          <TableCell className="text-text-secondary">{film?.name ?? '—'}</TableCell>
                          <TableCell className="text-text-secondary">{order.zones.length}</TableCell>
                          <TableCell align="right" className="font-medium tabular-nums">
                            {order.totalPrice.toLocaleString('ru-RU')} {CURRENCY_SYMBOL[(order.currency as CurrencyCode) || currency]}
                          </TableCell>
                          <TableCell>{statusBadge(order.status)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-10">
                  <p className="text-text-secondary mb-3">Нет заказов — создайте первый</p>
                  <Button variant="primary" onClick={() => navigate('/orders/new')}>Добавить проект</Button>
                </div>
              )}
            </Card>
          ) : null}

          {activeTab === 'cars' ? (
            <Card>
              <h2 className="text-xl font-semibold mb-4">Автомобили</h2>
              {clientCars.length ? (
                <div className="grid grid-cols-2 gap-3">
                  {clientCars.map((car) => (
                    <button
                      key={car.id}
                      onClick={() => navigate(`/cars/${car.id}`)}
                      className="text-left p-4 border border-border rounded-xl hover:border-border-strong transition-colors"
                    >
                      <div className="font-medium">{car.brand} {car.model}</div>
                      <div className="text-sm text-text-secondary mt-1">{car.year}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-text-secondary text-center py-10">Нет авто</div>
              )}
            </Card>
          ) : null}

          {activeTab === 'notes' ? (
            <Card>
              <h2 className="text-xl font-semibold mb-4">Заметки</h2>              <textarea
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                onBlur={saveNotes}
                className="w-full min-h-[180px] rounded-xl border border-border bg-surface p-3 text-sm outline-none focus:border-border-strong"
                placeholder="Добавьте заметки по клиенту"
              />
            </Card>
          ) : null}
        </div>
      </div>

      <EditClientDialog
        isOpen={isEditDialogOpen}
        onClose={() => setIsEditDialogOpen(false)}
        onSave={handleSaveClient}
        client={client}
      />
    </div>
  );
}

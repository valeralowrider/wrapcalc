import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { CalendarDays, List, Plus } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { SearchInput } from '../components/SearchInput';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { mockOrders, mockClients, mockCars, mockFilms, type Order } from '../data/mockData';
import { CURRENCY_SYMBOL, type CurrencyCode, getGlobalCurrency } from '../lib/currency';

type UiStatus = 'all' | 'pending' | 'in-progress' | 'completed' | 'draft';

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function readExtraOrders(): Order[] {
  try {
    const raw = sessionStorage.getItem('wrapcalc_extra_orders');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Order[];
  } catch {
    return [];
  }
}

function statusBadge(status: Order['status']) {
  if (status === 'pending') return <Badge variant="new">Новый</Badge>;
  if (status === 'in-progress') return <Badge variant="progress">В работе</Badge>;
  if (status === 'completed') return <Badge variant="done">Выполнен</Badge>;
  return <Badge variant="draft">Черновик</Badge>;
}

export function OrdersPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<UiStatus>('all');
  const globalCurrency = getGlobalCurrency();

  const allOrders = useMemo(() => [...mockOrders, ...readExtraOrders()], []);

  const filteredOrders = allOrders.filter((order) => {
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;

    if (!searchQuery.trim()) return true;
    const client = mockClients.find((c) => c.id === order.clientId);
    const car = mockCars.find((c) => c.id === order.carId);
    const film = mockFilms.find((f) => f.id === order.filmId);

    const q = searchQuery.toLowerCase();
    return (
      order.id.toLowerCase().includes(q) ||
      (order.orderNumber ?? '').toLowerCase().includes(q) ||
      (client?.name ?? '').toLowerCase().includes(q) ||
      `${car?.brand ?? ''} ${car?.model ?? ''}`.toLowerCase().includes(q) ||
      (film?.name ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-4 md:mb-6">
        <h1 className="text-[32px] md:text-[28px] font-semibold">Заказы</h1>
        <div className="flex items-center gap-2">
          <button className="h-10 w-10 rounded-xl border border-border bg-accent text-white flex items-center justify-center md:hidden">
            <List size={18} />
          </button>
          <button className="h-10 w-10 rounded-xl border border-border bg-surface flex items-center justify-center text-text-secondary md:hidden">
            <CalendarDays size={18} />
          </button>
          <Button variant="primary" onClick={() => navigate('/orders/new')} className="hidden md:inline-flex">
            <Plus size={18} />
            Новый заказ
          </Button>
        </div>
      </div>

      <SearchInput
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Search orders..."
        className="w-full md:w-80 mb-3 md:mb-6"
      />

      <div className="flex gap-2 mb-4 md:mb-6 overflow-x-auto pb-1">
        <Button variant={statusFilter === 'all' ? 'primary' : 'secondary'} size="sm" onClick={() => setStatusFilter('all')}>
          Все
        </Button>
        <Button variant={statusFilter === 'pending' ? 'primary' : 'secondary'} size="sm" onClick={() => setStatusFilter('pending')}>
          Новый
        </Button>
        <Button variant={statusFilter === 'in-progress' ? 'primary' : 'secondary'} size="sm" onClick={() => setStatusFilter('in-progress')}>
          В работе
        </Button>
        <Button variant={statusFilter === 'completed' ? 'primary' : 'secondary'} size="sm" onClick={() => setStatusFilter('completed')}>
          Выполнен
        </Button>
        <Button variant={statusFilter === 'draft' ? 'primary' : 'secondary'} size="sm" onClick={() => setStatusFilter('draft')}>
          Черновик
        </Button>
      </div>

      <Card className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead>
              <TableHead>Клиент</TableHead>
              <TableHead>Авто</TableHead>
              <TableHead>Плёнка</TableHead>
              <TableHead>Тип</TableHead>
              <TableHead align="right">Сумма</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead>Дата</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOrders.map((order) => {
              const client = mockClients.find((c) => c.id === order.clientId);
              const car = mockCars.find((c) => c.id === order.carId);
              const film = mockFilms.find((f) => f.id === order.filmId);

              return (
                <TableRow key={order.id} onClick={() => navigate(`/orders/${order.id}`)}>
                  <TableCell className="font-medium">#{order.orderNumber || order.id}</TableCell>
                  <TableCell>{client?.name ?? '—'}</TableCell>
                  <TableCell className="text-text-secondary">{car ? `${car.brand} ${car.model}` : '—'}</TableCell>
                  <TableCell className="text-text-secondary">{film?.name ?? '—'}</TableCell>
                  <TableCell>{film?.type === 'ppf' ? <Badge variant="ppf">PPF</Badge> : <Badge variant="vinyl">VINYL</Badge>}</TableCell>
                  <TableCell align="right" className="font-medium tabular-nums">
                    {order.totalPrice.toLocaleString('ru-RU')} {CURRENCY_SYMBOL[(order.currency as CurrencyCode) || globalCurrency]}
                  </TableCell>
                  <TableCell>{statusBadge(order.status)}</TableCell>
                  <TableCell className="text-text-secondary">{formatDate(order.createdAt)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {filteredOrders.length === 0 ? (
          <div className="text-center py-12 text-text-secondary">Заказы не найдены</div>
        ) : null}
      </Card>

      <div className="md:hidden space-y-3">
        {filteredOrders.length === 0 ? (
          <Card>
            <div className="text-center py-10 text-text-secondary">Заказы не найдены</div>
          </Card>
        ) : (
          filteredOrders.map((order) => {
            const client = mockClients.find((c) => c.id === order.clientId);
            const car = mockCars.find((c) => c.id === order.carId);
            const film = mockFilms.find((f) => f.id === order.filmId);
            return (
              <Card key={order.id} className="p-4" onClick={() => navigate(`/orders/${order.id}`)}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-lg leading-tight truncate">{car ? `${car.brand} ${car.model}` : `Заказ #${order.id}`}</div>
                    <div className="text-text-secondary mt-0.5 truncate">{client?.name ?? '—'}</div>
                  </div>
                  {statusBadge(order.status)}
                </div>
                <div className="text-text-secondary mt-2 line-clamp-1">{order.notes || 'Без описания'}</div>
                <div className="mt-3 flex items-center justify-between text-sm text-text-secondary">
                  <span>{film?.type === 'ppf' ? 'PPF' : 'Vinyl'}</span>
                  <span className="font-medium tabular-nums text-text-primary">
                    {order.totalPrice.toLocaleString('ru-RU')} {CURRENCY_SYMBOL[(order.currency as CurrencyCode) || globalCurrency]}
                  </span>
                  <span>{formatDate(order.createdAt)}</span>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, TrendingUp, Calendar as CalendarIcon } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverTrigger, PopoverContent } from '../components/ui/popover';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { mockOrders, mockClients, mockCars, mockFilms } from '../data/mockData';
import { format, isWithinInterval, startOfMonth, endOfMonth } from 'date-fns';
import { ru } from 'date-fns/locale';
import { formatMoneyFromRub, getGlobalCurrency } from '../lib/currency';

function MetricCard({ label, value, delta }: { label: string; value: string; delta?: string }) {
  return (
    <Card>
      <div className="text-[11px] font-medium text-text-muted uppercase tracking-wider mb-2">
        {label}
      </div>
      <div className="text-[28px] font-semibold tabular-nums font-heading" >
        {value}
      </div>
      {delta && (
        <div className="text-sm text-text-muted mt-1 flex items-center gap-1">
          <TrendingUp size={14} />
          {delta}
        </div>
      )}
    </Card>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const currency = getGlobalCurrency();
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  const [calendarOpen, setCalendarOpen] = useState(false);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="new">Новый</Badge>;
      case 'in-progress':
        return <Badge variant="progress">В работе</Badge>;
      case 'completed':
        return <Badge variant="done">Выполнен</Badge>;
      case 'cancelled':
        return <Badge variant="cancelled">Отменён</Badge>;
      default:
        return <Badge variant="draft">Черновик</Badge>;
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  };

  const calculateOrderTotal = (order: typeof mockOrders[0]) => {
    // Новая структура заказов - используем totalPrice
    return order.totalPrice;
  };

  // Filter orders by date range
  const filteredOrders = mockOrders.filter(order => {
    if (!dateRange.from || !dateRange.to) return true;
    const orderDate = new Date(order.createdAt);
    if (isNaN(orderDate.getTime())) return false;
    return isWithinInterval(orderDate, { start: dateRange.from, end: dateRange.to });
  });

  const activeOrders = filteredOrders.filter(o => o.status === 'in-progress' || o.status === 'pending');
  
  // Calculate metrics for the selected period
  const totalRevenue = filteredOrders.reduce((sum, order) => sum + calculateOrderTotal(order), 0);
  const completedOrders = filteredOrders.filter(o => o.status === 'completed').length;
  const uniqueClients = new Set(filteredOrders.map(o => o.clientId)).size;
  const averageCheck = filteredOrders.length > 0 ? totalRevenue / filteredOrders.length : 0;

  return (
    <div className="p-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-heading text-[28px] font-semibold">Дашборд</h1>
        </div>
        <div className="flex gap-2">
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button variant="secondary">
                <CalendarIcon size={18} />
                {dateRange.from && dateRange.to ? (
                  <>
                    {format(dateRange.from, 'd MMM', { locale: ru })} -{' '}
                    {format(dateRange.to, 'd MMM yyyy', { locale: ru })}
                  </>
                ) : (
                  'Выбрать период'
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="range"
                selected={{ from: dateRange.from, to: dateRange.to }}
                onSelect={(range) => {
                  if (range?.from) {
                    setDateRange({ from: range.from, to: range.to });
                  }
                  if (range?.from && range?.to) {
                    setCalendarOpen(false);
                  }
                }}
                numberOfMonths={2}
                locale={ru}
              />
            </PopoverContent>
          </Popover>
          <Link to="/orders/new">
            <Button variant="primary">
              <Plus size={18} />
              Новый заказ
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <MetricCard 
          label="Заказов за период" 
          value={filteredOrders.length.toString()} 
          delta={completedOrders > 0 ? `${completedOrders} завершено` : undefined} 
        />
        <MetricCard 
          label="Выручка" 
          value={formatMoneyFromRub(totalRevenue, currency)}
          delta={filteredOrders.length > 0 ? `${filteredOrders.length} заказов` : undefined} 
        />
        <MetricCard 
          label="Клиентов" 
          value={uniqueClients.toString()} 
          delta={`${filteredOrders.length} заказов`} 
        />
        <MetricCard 
          label="Средний чек" 
          value={formatMoneyFromRub(Math.round(averageCheck), currency)}
        />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-3 gap-6">
        {/* Recent Orders */}
        <div className="col-span-2">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-[28px] font-semibold">Последние заказы</h2>
              <Link to="/orders" className="text-sm text-text-secondary hover:text-text-primary">
                Все заказы →
              </Link>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Клиент</TableHead>
                  <TableHead>Авто</TableHead>
                  <TableHead>Плёнка</TableHead>
                  <TableHead align="right">Сумма</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Дата</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mockOrders.slice(0, 5).map((order) => {
                  const client = mockClients.find(c => c.id === order.clientId);
                  const car = mockCars.find(c => c.id === order.carId);
                  const film = mockFilms.find(f => f.id === order.filmId);
                  const total = calculateOrderTotal(order);

                  return (
                    <TableRow 
                      key={order.id}
                      onClick={() => navigate(`/orders/${order.id}`)}
                    >
                      <TableCell>{client?.name}</TableCell>
                      <TableCell className="text-text-secondary">
                        {car?.brand} {car?.model}
                      </TableCell>
                      <TableCell className="text-text-secondary text-sm">
                        {film?.name}
                      </TableCell>
                      <TableCell align="right" className="font-medium">
                        {formatMoneyFromRub(total, currency)}
                      </TableCell>
                      <TableCell>{getStatusBadge(order.status)}</TableCell>
                      <TableCell className="text-text-secondary">
                        {formatDate(order.createdAt)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </div>

        {/* Active Orders */}
        <div>
          <Card>
            <h2 className="mb-4 font-heading text-[28px] font-semibold">Активные заказы</h2>
            <div className="space-y-3">
              {activeOrders.map((order) => {
                const client = mockClients.find(c => c.id === order.clientId);
                const car = mockCars.find(c => c.id === order.carId);
                const film = mockFilms.find(f => f.id === order.filmId);
                const total = calculateOrderTotal(order);

                return (
                  <div 
                    key={order.id}
                    className="p-4 border border-border rounded-lg hover:border-border-strong transition-colors cursor-pointer"
                    onClick={() => navigate(`/orders/${order.id}`)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="font-medium text-sm">{client?.name}</div>
                      {getStatusBadge(order.status)}
                    </div>
                    <div className="text-sm text-text-secondary mb-1">
                      {car?.brand} {car?.model}
                    </div>
                    <div className="text-sm text-text-secondary mb-3">
                      {film?.name}
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-border">
                      <div className="font-medium tabular-nums">
                        {formatMoneyFromRub(total, currency)}
                      </div>
                      <div className="text-sm text-text-secondary">
                        → Открыть
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

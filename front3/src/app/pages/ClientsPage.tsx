import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/SearchInput';
import { CreateClientDialog } from '../components/CreateClientDialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { mockClients } from '../data/mockData';
import { formatMoneyFromRub, getGlobalCurrency } from '../lib/currency';

export function ClientsPage() {
  const navigate = useNavigate();
  const currency = getGlobalCurrency();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const filteredClients = mockClients.filter(client =>
    client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.phone.includes(searchQuery) ||
    client.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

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

  const handleSaveClient = (client: { name: string; phone: string; email: string; notes?: string }) => {
    // In real app, this would save to backend
    console.log('New client:', client);
  };

  return (
    <div className="p-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-6">
        <h1 style={{ fontFamily: 'DM Sans' }}>Клиенты</h1>
        <div className="flex items-center gap-3">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Поиск клиентов..."
            className="w-80"
          />
          <Button variant="primary" onClick={() => setIsCreateDialogOpen(true)}>
            <Plus size={18} />
            Новый клиент
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6">
        <button className="h-8 px-3 rounded-full bg-accent text-white text-sm font-medium">
          Все
        </button>
        <button className="h-8 px-3 rounded-full bg-surface border border-border text-sm font-medium hover:bg-surface-2">
          Активные
        </button>
        <button className="h-8 px-3 rounded-full bg-surface border border-border text-sm font-medium hover:bg-surface-2">
          Новые за месяц
        </button>
      </div>

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Имя</TableHead>
              <TableHead>Телефон</TableHead>
              <TableHead>Email</TableHead>
              <TableHead align="right">Заказов</TableHead>
              <TableHead>Последний заказ</TableHead>
              <TableHead align="right">Сумма всего</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredClients.map((client) => (
              <TableRow 
                key={client.id}
                onClick={() => navigate(`/clients/${client.id}`)}
              >
                <TableCell className="font-medium">{client.name}</TableCell>
                <TableCell className="text-text-secondary">{client.phone}</TableCell>
                <TableCell className="text-text-secondary">{client.email}</TableCell>
                <TableCell align="right">{client.ordersCount}</TableCell>
                <TableCell className="text-text-secondary">
                  {formatDate(client.created)}
                </TableCell>
                <TableCell align="right" className="font-medium">
                  {formatMoneyFromRub(client.totalSpent, currency)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {filteredClients.length === 0 && (
          <div className="text-center py-12">
            <div className="text-text-muted mb-2">Клиенты не найдены</div>
            <div className="text-sm text-text-secondary">
              Попробуйте изменить параметры поиска
            </div>
          </div>
        )}
      </Card>

      {/* Create Dialog */}
      <CreateClientDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onSave={handleSaveClient}
      />
    </div>
  );
}

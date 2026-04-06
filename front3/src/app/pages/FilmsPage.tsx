import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { SearchInput } from '../components/SearchInput';
import { CreateFilmDialog } from '../components/CreateFilmDialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { mockFilms } from '../data/mockData';
import { formatMoneyFromRub, getGlobalCurrency } from '../lib/currency';

export function FilmsPage() {
  const currency = getGlobalCurrency();
  const [filter, setFilter] = useState<'all' | 'vinyl' | 'ppf'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const filteredFilms = mockFilms.filter(film => {
    const matchesFilter = filter === 'all' || film.type === filter;
    const matchesSearch = searchQuery === '' || 
      film.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      film.manufacturer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      film.article.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const handleSaveFilm = (film: { 
    name: string; 
    brand: string; 
    type: 'vinyl' | 'ppf'; 
    pricePerSqm: number;
    color?: string;
  }) => {
    // In real app, this would save to backend
    console.log('New film:', film);
  };

  return (
    <div className="p-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-6">
        <h1 style={{ fontFamily: 'DM Sans' }}>Плёнки</h1>
        <div className="flex gap-3">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Поиск плёнок..."
            className="w-80"
          />
          <Button variant="primary" onClick={() => setIsCreateDialogOpen(true)}>
            <Plus size={18} />
            Добавить плёнку
          </Button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6">
        <button 
          onClick={() => setFilter('all')}
          className={`h-8 px-3 rounded-full text-sm font-medium transition-colors ${
            filter === 'all'
              ? 'bg-accent text-white'
              : 'bg-surface border border-border hover:bg-surface-2'
          }`}
        >
          Все ({mockFilms.length})
        </button>
        <button 
          onClick={() => setFilter('vinyl')}
          className={`h-8 px-3 rounded-full text-sm font-medium transition-colors ${
            filter === 'vinyl'
              ? 'bg-accent text-white'
              : 'bg-surface border border-border hover:bg-surface-2'
          }`}
        >
          Виниловые ({mockFilms.filter(f => f.type === 'vinyl').length})
        </button>
        <button 
          onClick={() => setFilter('ppf')}
          className={`h-8 px-3 rounded-full text-sm font-medium transition-colors ${
            filter === 'ppf'
              ? 'bg-accent text-white'
              : 'bg-surface border border-border hover:bg-surface-2'
          }`}
        >
          PPF ({mockFilms.filter(f => f.type === 'ppf').length})
        </button>
      </div>

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Название</TableHead>
              <TableHead>Тип</TableHead>
              <TableHead>Производитель</TableHead>
              <TableHead align="right">Цена/м²</TableHead>
              <TableHead>Артикул</TableHead>
              <TableHead align="right">Действия</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredFilms.map((film) => (
              <TableRow key={film.id}>
                <TableCell className="font-medium">{film.name}</TableCell>
                <TableCell>
                  {film.type === 'vinyl' ? (
                    <Badge variant="vinyl">VINYL</Badge>
                  ) : (
                    <Badge variant="ppf">PPF</Badge>
                  )}
                </TableCell>
                <TableCell className="text-text-secondary">
                  {film.manufacturer}
                </TableCell>
                <TableCell align="right" className="font-medium">
                  {formatMoneyFromRub(film.pricePerSqm, currency)}
                </TableCell>
                <TableCell className="text-text-secondary">
                  {film.article}
                </TableCell>
                <TableCell align="right">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm">
                      Ред.
                    </Button>
                    <Button variant="ghost" size="sm" className="text-danger hover:text-danger">
                      Удалить
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Create Dialog */}
      <CreateFilmDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onSave={handleSaveFilm}
        defaultType={filter === 'all' ? 'vinyl' : filter}
      />
    </div>
  );
}

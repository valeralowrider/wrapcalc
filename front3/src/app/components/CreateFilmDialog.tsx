import React, { useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Combobox } from './ui/Combobox';
import { clsx } from 'clsx';
import { CURRENCY_SYMBOL, getGlobalCurrency } from '../lib/currency';

interface CreateFilmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (film: { 
    name: string; 
    brand: string; 
    type: 'vinyl' | 'ppf'; 
    pricePerSqm: number;
    color?: string;
  }) => void;
  defaultType?: 'vinyl' | 'ppf';
}

const filmBrands = [
  '3M', 'Avery Dennison', 'Hexis', 'Oracal', 'KPMF', 
  'Arlon', 'Suntek', 'XPEL', 'LLumar', 'SunTek'
];

export function CreateFilmDialog({ isOpen, onClose, onSave, defaultType = 'vinyl' }: CreateFilmDialogProps) {
  const currency = getGlobalCurrency();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [type, setType] = useState<'vinyl' | 'ppf'>(defaultType);
  const [pricePerSqm, setPricePerSqm] = useState('');
  const [color, setColor] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalBrand = brand === 'custom' ? customBrand : brand;
    if (name && finalBrand && pricePerSqm) {
      onSave({ 
        name, 
        brand: finalBrand, 
        type, 
        pricePerSqm: parseFloat(pricePerSqm),
        color: color || undefined
      });
      toast.success('Плёнка успешно добавлена', {
        description: `${finalBrand} ${name} - ${pricePerSqm} ${CURRENCY_SYMBOL[currency]}/м²`,
      });
      setName('');
      setBrand('');
      setCustomBrand('');
      setType(defaultType);
      setPricePerSqm('');
      setColor('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      
      {/* Dialog */}
      <div className="relative bg-surface border border-border rounded-2xl shadow-2xl w-full max-w-md p-6 m-4">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold" style={{ fontFamily: 'DM Sans' }}>
            Новая плёнка
          </h2>
          <button
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Тип плёнки *</label>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => setType('vinyl')}
                className={clsx(
                  'flex-1 h-10 rounded-lg border transition-colors font-medium',
                  type === 'vinyl' 
                    ? 'bg-accent text-white border-accent' 
                    : 'bg-surface border-border hover:bg-surface-2'
                )}
              >
                Виниловая
              </button>
              <button 
                type="button"
                onClick={() => setType('ppf')}
                className={clsx(
                  'flex-1 h-10 rounded-lg border transition-colors font-medium',
                  type === 'ppf' 
                    ? 'bg-accent text-white border-accent' 
                    : 'bg-surface border-border hover:bg-surface-2'
                )}
              >
                PPF
              </button>
            </div>
          </div>

          <Combobox
            label="Бренд *"
            options={[
              ...filmBrands.map(b => ({ value: b, label: b })),
              { value: 'custom', label: 'Другой (ввести свой)' }
            ]}
            value={brand}
            onChange={(value) => {
              setBrand(value);
              if (value !== 'custom') {
                setCustomBrand('');
              }
            }}
            placeholder="Выберите бренд"
            searchPlaceholder="Поиск бренда..."
          />

          {brand === 'custom' && (
            <Input
              label="Введите название бренда *"
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              placeholder="Название бренда"
              required
            />
          )}

          <Input
            label="Название *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Gloss Black, Satin White..."
            required
          />

          <Input
            label="Цвет"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            placeholder="Черный глянец, Белый матовый..."
          />

          <Input
            label="Цена за м² *"
            type="number"
            value={pricePerSqm}
            onChange={(e) => setPricePerSqm(e.target.value)}
            placeholder="1500"
            suffix={CURRENCY_SYMBOL[currency]}
            required
            min="0"
            step="1"
          />

          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={onClose}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="flex-1"
            >
              Добавить плёнку
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

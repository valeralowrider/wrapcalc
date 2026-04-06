import React, { useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Combobox } from './ui/Combobox';
import { Select } from './ui/Select';

interface CreateCarDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (car: { brand: string; model: string; year: number; plateNumber?: string }) => void;
}

const popularBrands = [
  'Audi', 'BMW', 'Mercedes-Benz', 'Volkswagen', 'Toyota', 
  'Honda', 'Lexus', 'Nissan', 'Mazda', 'Hyundai', 
  'Kia', 'Ford', 'Chevrolet', 'Porsche', 'Tesla'
];

export function CreateCarDialog({ isOpen, onClose, onSave }: CreateCarDialogProps) {
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [plateNumber, setPlateNumber] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (brand && model && year) {
      onSave({ 
        brand, 
        model, 
        year, 
        plateNumber: plateNumber || undefined 
      });
      toast.success('Автомобиль успешно добавлен', {
        description: `${brand} ${model} ${year}`,
      });
      setBrand('');
      setModel('');
      setYear(new Date().getFullYear());
      setPlateNumber('');
      onClose();
    }
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 50 }, (_, i) => currentYear - i);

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
            Новый автомобиль
          </h2>
          <button
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Combobox
            label="Марка *"
            options={popularBrands.map(b => ({ value: b, label: b }))}
            value={brand}
            onChange={(value) => setBrand(value)}
            placeholder="Выберите марку"
            searchPlaceholder="Поиск марки..."
          />

          <Input
            label="Модель *"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="A4, X5, Camry..."
            required
          />

          <Select
            label="Год выпуска *"
            options={years.map(y => ({ value: y.toString(), label: y.toString() }))}
            value={year.toString()}
            onChange={(e) => setYear(parseInt(e.target.value))}
            required
          />

          <Input
            label="Гос. номер"
            value={plateNumber}
            onChange={(e) => setPlateNumber(e.target.value)}
            placeholder="А123БВ777"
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
              Добавить авто
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
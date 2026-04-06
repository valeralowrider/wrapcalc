import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus, Trash2 } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/SearchInput';
import { CreateCarDialog } from '../components/CreateCarDialog';
import { type Car } from '../data/mockData';
import { getCars, saveCars } from '../lib/carStore';

export function CarsPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [cars, setCars] = useState<Car[]>(() => getCars());

  const filteredCars = useMemo(
    () =>
      cars.filter(
        (car) =>
          car.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
          car.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
          car.year.includes(searchQuery)
      ),
    [cars, searchQuery]
  );

  const handleSaveCar = (car: { brand: string; model: string; year: number; plateNumber?: string }) => {
    const nextCar: Car = {
      id: String(Date.now()),
      brand: car.brand,
      model: car.model,
      year: String(car.year),
      plateNumber: car.plateNumber,
      notes: '',
      zones: [],
    };
    const next = [...cars, nextCar];
    setCars(next);
    saveCars(next);
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-[28px] font-semibold">Автомобили</h1>
        <div className="flex gap-3">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Поиск автомобилей..."
            className="w-80"
          />
          <Button variant="primary" onClick={() => setIsCreateDialogOpen(true)}>
            <Plus size={18} />
            Добавить авто
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {filteredCars.map((car) => {
          const zonesCount = car.zones.length;
          const totalArea = car.zones.reduce((sum, zone) => sum + (zone.area || 0), 0);

          return (
            <Card key={car.id} className="min-h-[200px]">
              <div className="text-lg font-semibold">{car.brand}</div>
              <div className="text-text-secondary mt-1">
                {car.model} · {car.year}
              </div>

              <div className="h-px bg-border my-4" />

              <div className="text-sm text-text-secondary">
                <span className="font-medium text-text-primary">{zonesCount} зон</span> · {totalArea.toFixed(1)} м² суммарно
              </div>

              <div className="mt-6 flex gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => navigate(`/cars/${car.id}`)}>
                  Детали
                </Button>
                <Button variant="ghost" size="sm" className="text-danger hover:text-danger">
                  <Trash2 size={16} />
                  Удалить
                </Button>
              </div>
            </Card>
          );
        })}

        <button
          onClick={() => setIsCreateDialogOpen(true)}
          className="min-h-[200px] border-2 border-dashed border-border rounded-2xl hover:border-border-strong hover:bg-surface-2 transition-all flex flex-col items-center justify-center gap-3 text-text-secondary"
        >
          <Plus size={28} />
          <span className="font-medium">Добавить автомобиль</span>
        </button>
      </div>

      <CreateCarDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onSave={handleSaveCar}
      />
    </div>
  );
}

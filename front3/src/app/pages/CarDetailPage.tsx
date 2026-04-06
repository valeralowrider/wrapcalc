import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Trash2, Plus } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { type CarZone } from '../data/mockData';
import { findCarById, getCars, saveCars } from '../lib/carStore';
import { toast } from 'sonner';

const quickZones = [
  'Капот', 'Крыша', 'Багажник', 'Бампер пер.', 'Бампер зад.', 'Зеркала', 'Стойки A', 'Стойки B',
  'Пороги', 'Дверь вод.', 'Дверь пасс.', 'Зад. дверь лев.', 'Зад. дверь пр.', 'Арки', 'Полный кузов'
];

export function CarDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const carData = id ? findCarById(id) : undefined;

  const [brand, setBrand] = useState(carData?.brand ?? '');
  const [model, setModel] = useState(carData?.model ?? '');
  const [year, setYear] = useState(carData?.year ?? '');
  const [notes, setNotes] = useState(carData?.notes ?? '');
  const [zones, setZones] = useState((carData?.zones ?? []).map((z) => ({ ...z })));
  const [manualZoneName, setManualZoneName] = useState('');
  const [manualZoneArea, setManualZoneArea] = useState('0');

  const totalArea = useMemo(() => zones.reduce((sum, z) => sum + (z.area || 0), 0), [zones]);

  if (!carData) {
    return (
      <div className="p-8">
        <h2 className="text-xl font-semibold mb-4">Автомобиль не найден</h2>
        <Button variant="secondary" onClick={() => navigate('/cars')}>Назад к списку</Button>
      </div>
    );
  }

  const addZone = (name: string, area = 0) => {
    if (!name.trim()) return;
    setZones((prev) => {
      if (prev.some((z) => z.name.toLowerCase() === name.toLowerCase())) return prev;
      return [
        ...prev,
        {
          id: `z-${Date.now()}`,
          name,
          area,
          consumptionWithoutTemplate: area,
          consumptionWithTemplate: area,
        },
      ];
    });
  };

  const updateZoneArea = (zoneId: string, area: number) => {
    setZones((prev) => prev.map((z) => (z.id === zoneId ? { ...z, area } : z)));
  };

  const updateZoneConsumption = (
    zoneId: string,
    field: 'consumptionWithoutTemplate' | 'consumptionWithTemplate',
    value: number
  ) => {
    setZones((prev) =>
      prev.map((z) =>
        z.id === zoneId
          ? {
              ...z,
              [field]: value,
            }
          : z
      )
    );
  };

  const removeZone = (zoneId: string) => {
    setZones((prev) => prev.filter((z) => z.id !== zoneId));
  };

  const saveCar = () => {
    if (!carData) return;
    const cars = getCars();
    const next = cars.map((car) =>
      car.id === carData.id
        ? {
            ...car,
            brand,
            model,
            year,
            notes,
            zones: zones as CarZone[],
          }
        : car
    );
    saveCars(next);
    toast.success('Изменения автомобиля сохранены');
  };

  const saveZones = () => {
    if (!carData) return;
    const cars = getCars();
    const next = cars.map((car) =>
      car.id === carData.id
        ? {
            ...car,
            zones: zones as CarZone[],
          }
        : car
    );
    saveCars(next);
    toast.success('Зоны сохранены');
  };

  return (
    <div className="p-8 space-y-4">
      <div className="text-sm text-text-secondary">
        <button className="hover:text-text-primary" onClick={() => navigate('/cars')}>Автомобили</button>
        <span className="mx-2">/</span>
        <span>{brand} {model}</span>
      </div>

      <div className="grid grid-cols-[35%_1fr] gap-6">
        <Card className="h-fit">
          <h2 className="text-xl font-semibold mb-4">Данные авто</h2>
          <div className="space-y-3">
            <Input label="Марка" value={brand} onChange={(e) => setBrand(e.target.value)} />
            <Input label="Модель" value={model} onChange={(e) => setModel(e.target.value)} />
            <Input label="Год" value={year} onChange={(e) => setYear(e.target.value)} />
            <div className="space-y-1.5">
              <label className="text-sm text-text-secondary">Заметки</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[120px] rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-border-strong"
              />
            </div>
            <Button variant="primary" className="w-full" onClick={saveCar}>Сохранить изменения</Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Зоны оклейки</h2>
            <Button variant="secondary" size="sm" onClick={() => addZone('Новая зона', 0)}>
              <Plus size={16} />
              Добавить зону
            </Button>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {quickZones.map((name) => (
              <Button key={name} variant="secondary" size="sm" onClick={() => addZone(name, 0)}>
                {name}
              </Button>
            ))}
          </div>

          <div className="border border-border rounded-xl overflow-hidden">
            <div className="grid grid-cols-[1fr_100px_140px_140px_70px] gap-3 px-4 h-11 items-center bg-surface-2 border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
              <div>Зона</div>
              <div className="text-right">м²</div>
              <div className="text-right">Без лекал</div>
              <div className="text-right">С лекалами</div>
              <div className="text-right">Действия</div>
            </div>

            {zones.map((zone) => (
              <div key={zone.id} className="grid grid-cols-[1fr_100px_140px_140px_70px] gap-3 px-4 h-12 items-center border-b border-border last:border-b-0">
                <div>{zone.name}</div>
                <input
                  type="number"
                  step="0.1"
                  value={zone.area}
                  onChange={(e) => updateZoneArea(zone.id, parseFloat(e.target.value) || 0)}
                  className="h-8 rounded-lg border border-border px-2 text-right text-sm"
                />
                <input
                  type="number"
                  step="0.1"
                  value={zone.consumptionWithoutTemplate ?? zone.area}
                  onChange={(e) => updateZoneConsumption(zone.id, 'consumptionWithoutTemplate', parseFloat(e.target.value) || 0)}
                  className="h-8 rounded-lg border border-border px-2 text-right text-sm"
                />
                <input
                  type="number"
                  step="0.1"
                  value={zone.consumptionWithTemplate ?? zone.area}
                  onChange={(e) => updateZoneConsumption(zone.id, 'consumptionWithTemplate', parseFloat(e.target.value) || 0)}
                  className="h-8 rounded-lg border border-border px-2 text-right text-sm"
                />
                <div className="flex justify-end">
                  <button onClick={() => removeZone(zone.id)} className="text-text-muted hover:text-danger">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2 mt-4">
            <Input
              placeholder="Название зоны"
              value={manualZoneName}
              onChange={(e) => setManualZoneName(e.target.value)}
              containerClassName="flex-1"
            />
            <Input
              type="number"
              placeholder="м²"
              value={manualZoneArea}
              onChange={(e) => setManualZoneArea(e.target.value)}
              className="w-28"
            />
            <Button
              variant="secondary"
              onClick={() => {
                addZone(manualZoneName, parseFloat(manualZoneArea) || 0);
                setManualZoneName('');
                setManualZoneArea('0');
              }}
            >
              <Plus size={16} />
            </Button>
          </div>

          <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
            <div className="text-sm text-text-secondary">Суммарная площадь: <span className="font-medium text-text-primary">{totalArea.toFixed(1)} м²</span></div>
            <Button variant="primary" onClick={saveZones}>Сохранить зоны</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

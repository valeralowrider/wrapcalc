import React, { useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { CURRENCY_SYMBOL, type CurrencyCode, getGlobalCurrency, setGlobalCurrency } from '../lib/currency';

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState('workshop');
  const [currency, setCurrency] = useState<CurrencyCode>(() => getGlobalCurrency());

  const saveWorkshopSettings = () => {
    setGlobalCurrency(currency);
    toast.success('Настройки сохранены');
  };

  return (
    <div className="p-8">
      {/* Top Bar */}
      <div className="mb-6">
        <h1 style={{ fontFamily: 'DM Sans' }}>Настройки</h1>
      </div>

      <div className="flex gap-6">
        {/* Sidebar */}
        <div className="w-48">
          <div className="space-y-1">
            <button
              onClick={() => setActiveTab('workshop')}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                activeTab === 'workshop'
                  ? 'bg-surface-2 text-text-primary font-medium'
                  : 'text-text-secondary hover:bg-surface-2'
              }`}
            >
              Мастерская
            </button>
            <button
              onClick={() => setActiveTab('pricing')}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                activeTab === 'pricing'
                  ? 'bg-surface-2 text-text-primary font-medium'
                  : 'text-text-secondary hover:bg-surface-2'
              }`}
            >
              Цены
            </button>
            <button
              onClick={() => setActiveTab('account')}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                activeTab === 'account'
                  ? 'bg-surface-2 text-text-primary font-medium'
                  : 'text-text-secondary hover:bg-surface-2'
              }`}
            >
              Аккаунт
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1">
          {activeTab === 'workshop' && (
            <Card>
              <h2 className="mb-6" style={{ fontFamily: 'DM Sans' }}>
                Настройки мастерской
              </h2>
              <div className="space-y-4 max-w-md">
                <Input
                  label="Название мастерской"
                  defaultValue="WRAP STUDIO"
                  placeholder="Введите название"
                />
                <Select
                  label="Валюта"
                  options={[
                    { value: 'RUB', label: '₽ Российский рубль' },
                    { value: 'USD', label: '$ Доллар США' },
                    { value: 'AMD', label: '֏ Армянский драм' },
                  ]}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                />
                <div className="pt-4">
                  <Button variant="primary" onClick={saveWorkshopSettings}>Сохранить изменения</Button>
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'pricing' && (
            <Card>
              <h2 className="mb-6" style={{ fontFamily: 'DM Sans' }}>
                Стоимость работы по умолчанию
              </h2>
              <div className="space-y-4 max-w-md">
                <label className="flex items-center gap-3 p-4 border border-border rounded-lg cursor-pointer hover:border-border-strong">
                  <input
                    type="radio"
                    name="laborType"
                    className="w-4 h-4"
                    defaultChecked
                  />
                  <div className="flex-1">
                    <div className="font-medium mb-1">Фиксированная</div>
                    <Input
                      type="number"
                      placeholder="3000"
                      suffix={CURRENCY_SYMBOL[currency]}
                    />
                  </div>
                </label>

                <label className="flex items-center gap-3 p-4 border border-border rounded-lg cursor-pointer hover:border-border-strong">
                  <input
                    type="radio"
                    name="laborType"
                    className="w-4 h-4"
                  />
                  <div className="flex-1">
                    <div className="font-medium mb-1">Процент от материала</div>
                    <Input
                      type="number"
                      placeholder="15"
                      suffix="%"
                    />
                  </div>
                </label>

                <div className="pt-4">
                  <Button variant="primary">Сохранить изменения</Button>
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'account' && (
            <Card>
              <h2 className="mb-6" style={{ fontFamily: 'DM Sans' }}>
                Настройки аккаунта
              </h2>
              <div className="space-y-6 max-w-md">
                <div>
                  <label className="block text-sm text-text-secondary mb-2">
                    Логин
                  </label>
                  <div className="text-sm font-medium">admin</div>
                  <div className="text-xs text-text-muted mt-1">
                    Логин нельзя изменить
                  </div>
                </div>

                <div className="pt-4 border-t border-border">
                  <div className="mb-4">
                    <h3 className="font-medium mb-1">Изменить пароль</h3>
                    <p className="text-sm text-text-secondary">
                      Оставьте поля пустыми, если не хотите менять пароль
                    </p>
                  </div>
                  <div className="space-y-3">
                    <Input
                      label="Текущий пароль"
                      type="password"
                      placeholder="••••••••"
                    />
                    <Input
                      label="Новый пароль"
                      type="password"
                      placeholder="••••••••"
                    />
                    <Input
                      label="Подтвердите новый пароль"
                      type="password"
                      placeholder="••••••••"
                    />
                  </div>
                  <div className="pt-4">
                    <Button variant="primary">Из��енить пароль</Button>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

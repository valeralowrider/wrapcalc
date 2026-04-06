import React from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router';
import { Home, Users, ClipboardList, Car, Palette, Settings, LogOut, Plus, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/Button';

const navItems = [
  { icon: Home, label: 'Дашборд', path: '/dashboard' },
];

const mainItems = [
  { icon: Users, label: 'Клиенты', path: '/clients' },
  { icon: ClipboardList, label: 'Заказы', path: '/orders' },
];

const dataItems = [
  { icon: Car, label: 'Автомобили', path: '/cars' },
  { icon: Palette, label: 'Плёнки', path: '/films' },
];

interface SidebarItemProps {
  icon: React.ElementType;
  label: string;
  path: string;
  collapsed?: boolean;
}

function SidebarItem({ icon: Icon, label, path, collapsed = false }: SidebarItemProps) {
  const location = useLocation();
  const isActive = location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <Link
      to={path}
      className={clsx(
        'flex items-center h-[34px] px-3 rounded-lg transition-colors text-sm',
        collapsed ? 'justify-center' : 'gap-3',
        {
          'bg-accent text-white': isActive,
          'text-text-secondary hover:bg-surface-2 hover:text-text-primary': !isActive,
        }
      )}
    >
      <Icon size={18} />
      {!collapsed ? <span>{label}</span> : null}
    </Link>
  );
}

export function Layout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = React.useState(() => localStorage.getItem('sidebarCollapsed') === 'true');

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sidebarCollapsed', String(next));
      return next;
    });
  };

  const mobileNavItems = [
    { icon: Home, label: 'Домой', path: '/dashboard' },
    { icon: ClipboardList, label: 'Заказы', path: '/orders' },
    { icon: Users, label: 'Клиенты', path: '/clients' },
    { icon: Settings, label: 'Настройки', path: '/settings' },
  ];

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className={clsx('hidden md:flex bg-surface border-r border-border flex-col transition-all', collapsed ? 'w-[72px]' : 'w-[220px]')}>
        {/* Logo */}
        <div className={clsx('border-b border-border', collapsed ? 'p-3' : 'p-5')}>
          <div className={clsx('flex items-center', collapsed ? 'justify-center' : 'justify-between')}>
            {!collapsed ? (
              <div className="font-heading font-bold text-lg">
                WrapCalc
              </div>
            ) : (
              <div className="font-heading font-bold text-base">W</div>
            )}
            {!collapsed ? (
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 rounded-lg border border-border bg-surface flex items-center justify-center hover:bg-surface-2"
                title="Скрыть меню"
              >
                <PanelLeftClose size={16} />
              </button>
            ) : null}
          </div>
          {!collapsed ? <div className="text-[12px] text-text-muted mt-0.5">Мастерская оклейки</div> : null}
          {collapsed ? (
            <button
              onClick={toggleSidebar}
              className="h-8 w-8 mt-2 mx-auto rounded-lg border border-border bg-surface flex items-center justify-center hover:bg-surface-2"
              title="Показать меню"
            >
              <PanelLeftOpen size={16} />
            </button>
          ) : null}
        </div>

        {/* New Order Button */}
        <div className="p-3">
          <Link to="/orders/new">
            <Button variant="primary" className={clsx('w-full', collapsed ? 'px-0' : '')} title="Новый заказ">
              <Plus size={18} />
              {!collapsed ? 'Новый заказ' : null}
            </Button>
          </Link>
        </div>

        {/* Navigation */}
        <nav className={clsx('flex-1 overflow-y-auto', collapsed ? 'px-2 space-y-3' : 'px-3 space-y-6')}>
          <div className="space-y-1">
            {navItems.map((item) => (
              <SidebarItem key={item.path} {...item} collapsed={collapsed} />
            ))}
          </div>

          <div className="space-y-1">
            {!collapsed ? (
              <div className="text-[11px] font-medium text-text-muted uppercase tracking-wider px-3 mb-2">
                Основное
              </div>
            ) : null}
            {mainItems.map((item) => (
              <SidebarItem key={item.path} {...item} collapsed={collapsed} />
            ))}
          </div>

          <div className="space-y-1">
            {!collapsed ? (
              <div className="text-[11px] font-medium text-text-muted uppercase tracking-wider px-3 mb-2">
                Справочники
              </div>
            ) : null}
            {dataItems.map((item) => (
              <SidebarItem key={item.path} {...item} collapsed={collapsed} />
            ))}
          </div>

          <div className="space-y-1">
            <SidebarItem icon={Settings} label="Настройки" path="/settings" collapsed={collapsed} />
          </div>
        </nav>

        {/* User Profile */}
        <div className="p-3 border-t border-border">
          <div className={clsx('flex items-center', collapsed ? 'justify-center' : 'gap-3')}>
            <div className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center text-sm font-medium">
              А
            </div>
            {!collapsed ? (
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-text-primary truncate">admin</div>
              </div>
            ) : null}
            <button
              onClick={handleLogout}
              className="text-text-secondary hover:text-text-primary transition-colors"
              title="Выйти"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto pb-20 md:pb-0">
        <div className="md:hidden sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
          <div className="h-16 px-4 flex items-center justify-between">
            <div>
              <div className="font-heading font-bold text-xl leading-none">WrapManager</div>
              <div className="text-xs text-text-muted">mobile workspace</div>
            </div>
            <Link to="/orders/new">
              <Button variant="primary" size="sm" title="Новый заказ">
                <Plus size={16} />
              </Button>
            </Link>
          </div>
        </div>
        <Outlet />
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
        <div className="h-16 px-2 grid grid-cols-4">
          {mobileNavItems.map((item) => {
            const isActive = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={clsx(
                  'flex flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                  isActive ? 'text-accent' : 'text-text-muted'
                )}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

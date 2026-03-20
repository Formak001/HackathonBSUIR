import { Outlet, Link, useLocation } from 'react-router';
import appIcon from '../../../../icon.png';
import { Button } from '../ui/button';

export function MainLayout() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-primary/15 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <img src={appIcon} alt="DocHub icon" className="h-10 w-auto shrink-0 object-contain" />
            <h1 className="text-base font-bold text-slate-900">
              Doc<span className="text-primary">Hub</span>
            </h1>
          </Link>

          <nav>
            <Link to="/">
              <Button
                variant={location.pathname === '/' ? 'default' : 'ghost'}
                size="sm"
                className="gap-2"
              >
                Репозитории
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

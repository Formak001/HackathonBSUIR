import { Outlet, Link, useLocation } from 'react-router';
import { FileText, History, Scale } from 'lucide-react';
import { Button } from '../ui/button';

export function MainLayout() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Scale className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-slate-900">LegalCompare AI</h1>
                <p className="text-xs text-slate-500">Ассистент для сравнения НПА</p>
              </div>
            </Link>

            <nav className="flex items-center gap-2">
              <Link to="/">
                <Button
                  variant={location.pathname === '/' ? 'default' : 'ghost'}
                  size="sm"
                  className="gap-2"
                >
                  <FileText className="w-4 h-4" />
                  Новое сравнение
                </Button>
              </Link>
              <Link to="/history">
                <Button
                  variant={location.pathname === '/history' ? 'default' : 'ghost'}
                  size="sm"
                  className="gap-2"
                >
                  <History className="w-4 h-4" />
                  История
                </Button>
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-slate-500">
            <p>© 2026 LegalCompare AI. Все права защищены.</p>
            <p className="mt-1">Разработано для автоматизации работы юристов Республики Беларусь</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { HomeView } from './components/HomeView';
import { MasterAdminPortal } from './components/MasterAdminPortal';
import { Navbar } from './components/Navbar';
import { PersonalAccessView } from './components/PersonalAccessView';
import { Snowfall } from './components/Snowfall';
import { SupabaseSetupModal } from './components/SupabaseSetupModal';

type RouteState =
  | { view: 'home' }
  | { view: 'admin' }
  | { view: 'personal'; accessCode: string };

function syncUrl(route: RouteState) {
  const url = new URL(window.location.href);
  url.search = '';
  if (route.view === 'admin') {
    url.searchParams.set('admin', '1');
  } else if (route.view === 'personal') {
    url.searchParams.set('token', route.accessCode);
  }
  window.history.replaceState({}, '', url.toString());
}

export function App() {
  const [route, setRoute] = useState<RouteState>({ view: 'home' });
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [adminSession, setAdminSession] = useState<{
    password: string;
    adminName: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isAdmin = params.get('admin') === '1';
    const token = params.get('token')?.trim();

    if (isAdmin) {
      setRoute({ view: 'admin' });
    } else if (token) {
      setRoute({ view: 'personal', accessCode: token });
    }
  }, []);

  const navigate = (next: RouteState) => {
    setRoute(next);
    syncUrl(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <Snowfall enabled={snowEnabled} />

      <Navbar
        isAdminRoute={route.view === 'admin'}
        adminName={adminSession?.adminName || null}
        snowEnabled={snowEnabled}
        onToggleSnow={() => setSnowEnabled((v) => !v)}
        onGoHome={() => navigate({ view: 'home' })}
        onOpenAdmin={() => navigate({ view: 'admin' })}
      />

      <div className="relative z-10 flex-1">
        {route.view === 'home' && (
          <HomeView
            onOpenPersonalAccess={(accessCode) =>
              navigate({ view: 'personal', accessCode })
            }
            onOpenAdmin={() => navigate({ view: 'admin' })}
          />
        )}

        {route.view === 'admin' && (
          <MasterAdminPortal
            adminSession={adminSession}
            onLoginSuccess={(password, adminName) =>
              setAdminSession({ password, adminName })
            }
            onLogout={() => {
              setAdminSession(null);
              navigate({ view: 'home' });
            }}
            onBackHome={() => navigate({ view: 'home' })}
            onOpenSetupModal={() => setShowSetupModal(true)}
          />
        )}

        {route.view === 'personal' && (
          <PersonalAccessView
            accessCode={route.accessCode}
            onBackHome={() => navigate({ view: 'home' })}
          />
        )}
      </div>

      <footer className="relative z-10 mt-12 border-t border-[#E8B85A]/15 bg-[#071C15]/75 py-6 text-center text-xs text-[#B8CBC1] backdrop-blur-sm">
        <p>
          🎄 <strong className="text-[#F5D799]">Amigo Secreto Navideño</strong> · Portal familiar privado con cuestionario de regalo & postre y acceso por clave o enlace único.
        </p>
      </footer>

      <SupabaseSetupModal
        isOpen={showSetupModal}
        onClose={() => setShowSetupModal(false)}
      />
    </div>
  );
}

export default App;

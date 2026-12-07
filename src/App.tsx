import { useEffect, useState } from 'react';
import { HomeView } from './components/HomeView';
import { ListDetailView } from './components/ListDetailView';
import { MasterAdminPortal } from './components/MasterAdminPortal';
import { Navbar, type ChristmasFontId } from './components/Navbar';
import { PersonalAccessView } from './components/PersonalAccessView';
import { QuestionnaireWizard } from './components/QuestionnaireWizard';
import { Snowfall } from './components/Snowfall';
import { SupabaseSetupModal } from './components/SupabaseSetupModal';
import { santaService } from './lib/santaService';
import type { PublicListDetail } from './types/santa';

type RouteState =
  | { view: 'home' }
  | { view: 'admin' }
  | { view: 'list'; slug: string }
  | { view: 'join'; detail: PublicListDetail }
  | { view: 'personal'; slug: string; accessCode: string };

function syncUrl(route: RouteState) {
  const url = new URL(window.location.href);
  url.search = '';
  if (route.view === 'admin') {
    url.searchParams.set('admin', '1');
  } else if (route.view === 'list') {
    url.searchParams.set('list', route.slug);
  } else if (route.view === 'join') {
    url.searchParams.set('list', route.detail.list.slug);
    url.searchParams.set('action', 'join');
  } else if (route.view === 'personal') {
    url.searchParams.set('list', route.slug);
    url.searchParams.set('token', route.accessCode);
  }
  window.history.replaceState({}, '', url.toString());
}

export function App() {
  const [route, setRoute] = useState<RouteState>({ view: 'home' });
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [christmasFont, setChristmasFont] = useState<ChristmasFontId>(() => {
    const saved = localStorage.getItem('christmas_font_preference') as ChristmasFontId | null;
    return saved || 'elsie';
  });
  const [showSetupModal, setShowSetupModal] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-christmas-font', christmasFont);
    localStorage.setItem('christmas_font_preference', christmasFont);
  }, [christmasFont]);
  const [adminSession, setAdminSession] = useState<{
    password: string;
    adminName: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isAdmin = params.get('admin') === '1';
    const listSlug = params.get('list')?.trim();
    const token = params.get('token')?.trim();
    const action = params.get('action')?.trim();

    if (isAdmin) {
      setRoute({ view: 'admin' });
    } else if (listSlug && token) {
      setRoute({ view: 'personal', slug: listSlug, accessCode: token });
    } else if (listSlug && action === 'join') {
      santaService
        .getListPublic(listSlug)
        .then((detail) => setRoute({ view: 'join', detail }))
        .catch(() => setRoute({ view: 'list', slug: listSlug }));
    } else if (listSlug) {
      setRoute({ view: 'list', slug: listSlug });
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
        christmasFont={christmasFont}
        onChangeFont={setChristmasFont}
        onGoHome={() => navigate({ view: 'home' })}
        onOpenAdmin={() => navigate({ view: 'admin' })}
        onOpenSetupModal={() => setShowSetupModal(true)}
      />

      <div className="relative z-10 flex-1">
        {route.view === 'home' && (
          <HomeView
            onSelectList={(slug) => navigate({ view: 'list', slug })}
            onOpenPersonalAccess={(slug, accessCode) =>
              navigate({ view: 'personal', slug, accessCode })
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
            onPreviewAsFamily={(slug) => navigate({ view: 'list', slug })}
          />
        )}

        {route.view === 'list' && (
          <ListDetailView
            slug={route.slug}
            onBackHome={() => navigate({ view: 'home' })}
            onStartJoin={(detail) => navigate({ view: 'join', detail })}
            onOpenPersonalAccess={(slug, accessCode) =>
              navigate({ view: 'personal', slug, accessCode })
            }
          />
        )}

        {route.view === 'join' && (
          <QuestionnaireWizard
            list={route.detail.list}
            existingHouseholds={route.detail.participants.map((p) => p.household)}
            mode="register"
            onCancel={() => navigate({ view: 'list', slug: route.detail.list.slug })}
            onOpenPersonalSpace={(slug, accessToken) =>
              navigate({ view: 'personal', slug, accessCode: accessToken })
            }
          />
        )}

        {route.view === 'personal' && (
          <PersonalAccessView
            slug={route.slug}
            accessCode={route.accessCode}
            onBackToList={(slug) => navigate({ view: 'list', slug })}
          />
        )}
      </div>

      <footer className="relative z-10 mt-12 border-t border-[#E8B85A]/15 bg-[#071C15]/75 py-6 text-center text-xs text-[#B8CBC1] backdrop-blur-sm">
        <p>
          🎄 <strong className="text-[#F5D799]">Amigo Secreto Navideño</strong> · Portal familiar privado con cuestionario de regalo & postre y acceso secreto por enlace o PIN.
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

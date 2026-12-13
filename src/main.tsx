import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GuestPage } from './invitation/GuestPage';
import { GuestNotice } from './invitation/GuestNotice';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/vietnamese-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/vietnamese-600.css';
import '@fontsource/bricolage-grotesque/latin-400.css';
import '@fontsource/bricolage-grotesque/vietnamese-400.css';
import '@fontsource/bricolage-grotesque/latin-700.css';
import '@fontsource/bricolage-grotesque/vietnamese-700.css';
import './global.css';

const Admin = lazy(() => import('./admin/Admin'));
const AssetPreview = import.meta.env.DEV ? lazy(() => import('./dev/AssetPreview')) : null;

function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const sync = () => setHash(location.hash);
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  if (hash.startsWith('#/admin'))
    return (
      <Suspense fallback={<GuestNotice busy title="Đang mở trang quản trị" />}>
        <Admin />
      </Suspense>
    );
  if (hash === '#/assets' && AssetPreview)
    return (
      <Suspense fallback={<GuestNotice busy title="Đang tải tài nguyên" />}>
        <AssetPreview />
      </Suspense>
    );
  return <GuestPage />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

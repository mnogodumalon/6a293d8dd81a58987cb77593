import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import { WorkflowPlaceholders } from '@/components/WorkflowPlaceholders';
import AdminPage from '@/pages/AdminPage';
import BeitragsplanungPage from '@/pages/BeitragsplanungPage';
import BeitragsplanungDetailPage from '@/pages/BeitragsplanungDetailPage';
import KanaelePage from '@/pages/KanaelePage';
import KanaeleDetailPage from '@/pages/KanaeleDetailPage';
import PublicFormBeitragsplanung from '@/pages/public/PublicForm_Beitragsplanung';
import PublicFormKanaele from '@/pages/public/PublicForm_Kanaele';
// <public:imports>
// </public:imports>
// <custom:imports>
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a293d80ecf328cb2f2d70f6" element={<PublicFormBeitragsplanung />} />
              <Route path="public/6a293d7da97df956f42598ca" element={<PublicFormKanaele />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<><div className="mb-8"><WorkflowPlaceholders /></div><DashboardOverview /></>} />
                <Route path="beitragsplanung" element={<BeitragsplanungPage />} />
                <Route path="beitragsplanung/:id" element={<BeitragsplanungDetailPage />} />
                <Route path="kanaele" element={<KanaelePage />} />
                <Route path="kanaele/:id" element={<KanaeleDetailPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}

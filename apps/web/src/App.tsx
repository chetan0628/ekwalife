import { Route, Routes } from 'react-router-dom';
import { PageShell } from './components/PageShell';
import { AdminPage } from './pages/AdminPage';
import { FindHelpPage } from './pages/FindHelpPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ReportPage } from './pages/ReportPage';
import { ResponderPage } from './pages/ResponderPage';
import { TrackPage } from './pages/TrackPage';

/**
 * Root application router wrapped in the shared PageShell layout.
 */
export function App() {
  return (
    <PageShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/find-help" element={<FindHelpPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/responder" element={<ResponderPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </PageShell>
  );
}

export default App;

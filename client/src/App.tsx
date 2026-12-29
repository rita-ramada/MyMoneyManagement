import { Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import Import from './pages/Import';
import Investments from './pages/Investments';
import NetWorth from './pages/NetWorth';
import Settings from './pages/Settings';
import Spending from './pages/Spending';
import Transactions from './pages/Transactions';
import { ImportDraftProvider } from './pages/import/ImportDraft';
import { AppLayout } from './ui/AppLayout';

export default function App() {
  return (
    <ImportDraftProvider>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/spending" element={<Spending />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/import" element={<Import />} />
          <Route path="/investments" element={<Investments />} />
          <Route path="/net-worth" element={<NetWorth />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </AppLayout>
    </ImportDraftProvider>
  );
}

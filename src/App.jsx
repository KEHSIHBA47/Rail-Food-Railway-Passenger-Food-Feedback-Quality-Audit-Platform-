import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import ConfigWarning from './components/common/ConfigWarning.jsx';
import { isSupabaseConfigured } from './lib/supabaseClient.js';

// App.jsx only wires providers together. All pages live in src/pages,
// all routes in src/routes/AppRoutes.jsx, all data access in src/services.
export default function App() {
  return (
    <AuthProvider>
      {!isSupabaseConfigured && <ConfigWarning />}
      <AppRoutes />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: { borderRadius: '10px', fontSize: '14px' },
        }}
      />
    </AuthProvider>
  );
}

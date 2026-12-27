import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';

export default function App() {
  const { session, profile, assignments, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading WEB TRACK...
      </div>
    );
  }

  if (!session || !profile) {
    return <LoginPage />;
  }

  const roles = assignments.map((a) => a.role).join(', ') || 'No active role';

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">WEB TRACK</h1>
            <p className="text-xs text-slate-500">Authenticated Session Active</p>
          </div>
          <button
            onClick={signOut}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
          >
            Sign Out
          </button>
        </div>

        <div className="space-y-2 text-sm text-slate-700">
          <p><span className="font-medium text-slate-900">WATV ID:</span> {profile.watv_id}</p>
          <p><span className="font-medium text-slate-900">Name:</span> {profile.full_name}</p>
          <p><span className="font-medium text-slate-900">Role:</span> {roles}</p>
          <p><span className="font-medium text-slate-900">Status:</span> {profile.is_active ? 'Active' : 'Inactive'}</p>
        </div>
      </div>
    </div>
  );
}
import { Info } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';

export default function ModeBanner() {
  if (isFirebaseConfigured) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <Info className="h-3.5 w-3.5 shrink-0 text-amber-700" />
        <span>
          <strong>Demo/Simulation Mode:</strong> Firebase environment variables are not configured.
          Changes are persisted locally in this browser for evaluation. Add your Firebase keys to{' '}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">.env</code> for
          live Firestore &amp; Storage.
        </span>
      </div>
    </div>
  );
}

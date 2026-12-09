import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, ShieldAlert, Home, BookOpen, Loader2 } from 'lucide-react';
import { unsubscribeNewsletter } from '../lib/api';

export default function UnsubscribePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const id = searchParams.get('id') || '';
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token && !id) {
      setState('error');
      setMessage('Invalid or missing subscription identifier.');
      return;
    }

    unsubscribeNewsletter(token ? { token } : { id })
      .then((res) => {
        setState(res.success ? 'success' : 'error');
        setMessage(res.message);
      })
      .catch((err) => {
        setState('error');
        setMessage(err instanceof Error ? err.message : 'Unable to process unsubscribe request.');
      });
  }, [token, id]);

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-4 py-20">
      <div className="w-full max-w-md surface-deep rounded-3xl p-8 text-center space-y-6">
        {state === 'loading' && (
          <div className="flex flex-col items-center gap-3 py-6">
            <Loader2 className="w-8 h-8 animate-spin text-brand-violet" />
            <p className="text-sm text-zinc-400">Processing your unsubscribe request...</p>
          </div>
        )}

        {state === 'success' && (
          <>
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-white">Unsubscribed</h1>
              <p className="text-sm text-zinc-400 mt-2 leading-relaxed">{message}</p>
            </div>
          </>
        )}

        {state === 'error' && (
          <>
            <div className="w-14 h-14 mx-auto rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-white">Unsubscribe Failed</h1>
              <p className="text-sm text-zinc-400 mt-2 leading-relaxed">{message}</p>
            </div>
          </>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            to="/"
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-semibold text-zinc-200 bg-white/5 hover:bg-white/10 border border-white/10"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
          <Link
            to="/blog"
            className="flex-1 btn-template-cta inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-semibold text-white"
          >
            <BookOpen className="w-4 h-4" />
            Blog
          </Link>
        </div>
      </div>
    </main>
  );
}

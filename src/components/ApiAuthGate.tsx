import { useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/schema';
import { Icon } from './Icon';
import { Button } from './tremor/Button';
import { Input } from './tremor/Input';

interface ApiAuthGateProps {
  initialApiUrl: string;
  initialError?: string | null;
  onConnect: (apiUrl: string, token: string) => Promise<string | null>;
  onEnterDemo: () => void;
}

export function ApiAuthGate({
  initialApiUrl,
  initialError,
  onConnect,
  onEnterDemo
}: ApiAuthGateProps) {
  const [apiUrl, setApiUrl] = useState(initialApiUrl);
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const cleanUrl = apiUrl.trim();
    const cleanToken = token.trim();
    if (!cleanUrl || !/^https:\/\/script\.google\.com\/macros\/s\/.+\/(exec|dev)$/i.test(cleanUrl)) {
      setErrorMsg('Masukkan URL Web App GAS yang valid (akhiran /exec atau /dev).');
      return;
    }
    if (cleanToken.length < 8) {
      setErrorMsg('Masukkan Access Token Admin atau Viewer dari Script Properties GAS.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const err = await onConnect(cleanUrl, cleanToken);
      if (err) {
        setErrorMsg(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-[#090E1A]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-[#0F1623]">
        <div className="flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}worksense-icon.png`}
            alt="WorkSense Command"
            className="h-11 w-11 shrink-0 rounded-xl bg-slate-50 object-contain p-1 ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700"
          />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-slate-950 dark:text-white">
              {APP_CONFIG.appName}
            </h1>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">
              {APP_CONFIG.subtitle}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Hubungkan frontend GitHub Pages ini ke backend JSON API Google Apps Script menggunakan Access Token (Admin untuk baca/tulis atau Viewer untuk baca saja).
        </p>

        {errorMsg ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="ws-api-url"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              GAS Web App API URL (/exec)
            </label>
            <Input
              id="ws-api-url"
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              autoComplete="url"
              required
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="ws-api-token"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Access Token (Admin / Viewer)
              </label>
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                className="cursor-pointer text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                {showToken ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>
            <Input
              id="ws-api-token"
              type={showToken ? 'text' : 'password'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Tempel OPS_ADMIN_TOKEN atau OPS_VIEWER_TOKEN"
              autoComplete="current-password"
              required
            />
          </div>

          <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
            <Icon name="command" size={15} />
            {submitting ? 'Memverifikasi Koneksi GAS...' : 'Masuk ke WorkSense Command'}
          </Button>
        </form>

        <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onEnterDemo}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Icon name="activity" size={14} />
            Preview Mode Demo (Offline)
          </button>
          <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
            Token tersimpan secara lokal di browser Anda dan diverifikasi oleh ScriptProperties GAS.
          </p>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/schema';
import { Icon } from './Icon';
import { Badge } from './tremor/Badge';
import { Button } from './tremor/Button';
import { Input } from './tremor/Input';

interface ApiAuthGateProps {
  initialApiUrl: string;
  initialError?: string | null;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onConnect: (apiUrl: string, token: string) => Promise<string | null>;
  onEnterDemo: () => void;
}

const GAS_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/.+\/(exec|dev)$/i;

function extractEndpointBadge(url: string): { valid: boolean; env: 'EXEC' | 'DEV' | null; shortId: string } {
  const clean = url.trim();
  if (!GAS_URL_RE.test(clean)) {
    return { valid: false, env: null, shortId: '' };
  }
  const env: 'EXEC' | 'DEV' = /\/dev$/i.test(clean) ? 'DEV' : 'EXEC';
  const match = clean.match(/\/macros\/s\/([^/]+)\//i);
  const rawId = match?.[1] ?? '';
  const shortId =
    rawId.length > 14 ? `${rawId.slice(0, 6)}...${rawId.slice(-4)}` : rawId;
  return { valid: true, env, shortId };
}

function detectTokenHint(rawToken: string): { label: string; variant: 'success' | 'default' | 'warning' } | null {
  const t = rawToken.trim();
  if (!t) return null;
  if (t.startsWith('ws_adm_')) {
    return { label: 'Admin (Baca & Tulis)', variant: 'success' };
  }
  if (t.startsWith('ws_vwr_')) {
    return { label: 'Viewer (Baca Saja)', variant: 'default' };
  }
  if (t.length >= 8) {
    return { label: 'Format Kustom', variant: 'warning' };
  }
  return null;
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
        <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
        <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
        <path d="m2 2 20 20" />
      </svg>
    );
  }
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export function ApiAuthGate({
  initialApiUrl,
  initialError,
  theme = 'light',
  onToggleTheme,
  onConnect,
  onEnterDemo
}: ApiAuthGateProps) {
  const initialEndpoint = useMemo(() => extractEndpointBadge(initialApiUrl), [initialApiUrl]);
  const [apiUrl, setApiUrl] = useState(initialApiUrl);
  const [showUrlEditor, setShowUrlEditor] = useState(!initialEndpoint.valid);
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);
  const [errorField, setErrorField] = useState<'url' | 'token' | 'auth' | null>(
    initialError ? 'auth' : null
  );
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const tokenInputRef = useRef<HTMLInputElement | null>(null);

  const endpoint = useMemo(() => extractEndpointBadge(apiUrl), [apiUrl]);
  const tokenHint = useMemo(() => detectTokenHint(token), [token]);

  const handlePasteToken = async () => {
    setPasteFeedback(null);
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      setPasteFeedback('Gunakan Ctrl+V pada kolom token.');
      tokenInputRef.current?.focus();
      return;
    }
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setPasteFeedback('Clipboard kosong.');
        tokenInputRef.current?.focus();
        return;
      }
      setToken(clip);
      setErrorMsg(null);
      setErrorField(null);
      setPasteFeedback('Token ditempel.');
      window.setTimeout(() => setPasteFeedback(null), 2000);
      tokenInputRef.current?.focus();
    } catch {
      setPasteFeedback('Izin clipboard ditolak. Gunakan Ctrl+V.');
      tokenInputRef.current?.focus();
    }
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const cleanUrl = apiUrl.trim();
    const cleanToken = token.trim();
    if (!GAS_URL_RE.test(cleanUrl)) {
      setShowUrlEditor(true);
      setErrorField('url');
      setErrorMsg('Alamat server GAS tidak valid. Pastikan berakhiran /exec atau /dev.');
      return;
    }
    if (cleanToken.length < 8) {
      setErrorField('token');
      setErrorMsg('Masukkan Access Token Admin atau Viewer yang valid.');
      tokenInputRef.current?.focus();
      return;
    }
    setErrorMsg(null);
    setErrorField(null);
    setSubmitting(true);
    try {
      const err = await onConnect(cleanUrl, cleanToken);
      if (err) {
        setErrorField('auth');
        setErrorMsg(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-[#090E1A]">
      <div className="w-full max-w-[420px] rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-[#0F1623]">
        {/* Brand Header + Theme Toggle */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}worksense-icon.png`}
              alt="WorkSense Command"
              className="h-10 w-10 shrink-0 rounded-lg bg-slate-50 object-contain p-1 ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-slate-950 dark:text-white">
                {APP_CONFIG.appName}
              </h1>
              <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                {APP_CONFIG.subtitle}
              </p>
            </div>
          </div>

          {onToggleTheme ? (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 md:h-9 md:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            </button>
          ) : null}
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          Masukkan Access Token untuk membuka sesi Admin (baca/tulis) atau Viewer (baca saja).
        </p>

        {errorMsg ? (
          <div
            id="ws-auth-error"
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-rose-700 dark:text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Primary Field: Access Token with Paste + Show/Hide + Prefix Role Hint */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="ws-api-token"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Access Token
              </label>
              {tokenHint ? (
                <Badge variant={tokenHint.variant} dot>
                  {tokenHint.label}
                </Badge>
              ) : null}
            </div>

            <div className="relative flex items-center">
              <input
                ref={tokenInputRef}
                id="ws-api-token"
                type={showToken ? 'text' : 'password'}
                value={token}
                autoFocus={endpoint.valid}
                onChange={(e) => {
                  setToken(e.target.value);
                  if (errorField === 'token' || errorField === 'auth') {
                    setErrorMsg(null);
                    setErrorField(null);
                  }
                }}
                placeholder="ws_adm_... atau ws_vwr_..."
                autoComplete="current-password"
                spellCheck={false}
                aria-invalid={errorField === 'token' || errorField === 'auth'}
                aria-describedby={errorMsg ? 'ws-auth-error' : 'ws-token-help'}
                required
                className={[
                  'min-h-[44px] w-full rounded-lg border bg-white py-2 pl-3 pr-[104px] text-base text-slate-900 shadow-xs outline-none transition placeholder:text-slate-500 md:h-10 md:pr-[84px] md:text-xs',
                  'dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-400',
                  errorField === 'token' || errorField === 'auth'
                    ? 'border-rose-500 ring-2 ring-rose-200 dark:border-rose-600 dark:ring-rose-700/30'
                    : 'border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 dark:border-slate-700 dark:focus:border-blue-500 dark:focus:ring-blue-700/40'
                ].join(' ')}
              />
              <div className="absolute right-1.5 flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => void handlePasteToken()}
                  title="Tempel token dari clipboard"
                  aria-label="Tempel token dari clipboard"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 md:h-8 md:w-8 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <ClipboardIcon />
                </button>
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  title={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
                  aria-label={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 md:h-8 md:w-8 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <EyeIcon open={showToken} />
                </button>
              </div>
            </div>

            {pasteFeedback ? (
              <p
                id="ws-token-help"
                className="mt-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
              >
                {pasteFeedback}
              </p>
            ) : (
              <span id="ws-token-help" className="sr-only">
                Tekan Enter setelah menempel token untuk masuk.
              </span>
            )}
          </div>

          {/* Server Endpoint: Compact summary when prefilled & valid, expandable when needed */}
          {!showUrlEditor && endpoint.valid ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                    Server API GAS
                  </span>
                  <Badge variant={endpoint.env === 'EXEC' ? 'success' : 'warning'}>
                    /{endpoint.env === 'EXEC' ? 'exec' : 'dev'}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                  {endpoint.shortId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUrlEditor(true)}
                className="shrink-0 cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60"
              >
                Ubah
              </button>
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="ws-api-url"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Alamat Server GAS (/exec)
                </label>
                {endpoint.valid ? (
                  <button
                    type="button"
                    onClick={() => setShowUrlEditor(false)}
                    className="cursor-pointer text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Tutup
                  </button>
                ) : null}
              </div>
              <Input
                id="ws-api-url"
                type="url"
                value={apiUrl}
                onChange={(e) => {
                  setApiUrl(e.target.value);
                  if (errorField === 'url') {
                    setErrorMsg(null);
                    setErrorField(null);
                  }
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                autoComplete="url"
                hasError={errorField === 'url'}
                aria-invalid={errorField === 'url'}
                aria-describedby={errorField === 'url' ? 'ws-auth-error' : undefined}
                required
              />
            </div>
          )}

          <Button
            type="submit"
            variant="accent"
            size="md"
            className="min-h-[44px] w-full rounded-lg text-xs font-semibold md:h-10"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <SpinnerIcon />
                Memverifikasi akses...
              </>
            ) : (
              'Masuk'
            )}
          </Button>
        </form>

        <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onEnterDemo}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-950 md:h-10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Icon name="activity" size={14} />
            Lihat Mode Demo (Offline)
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
            Token disimpan lokal di browser dan diverifikasi langsung oleh backend GAS.
          </p>
        </div>
      </div>
    </div>
  );
}

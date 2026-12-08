import { useEffect, useRef, useState, type FormEvent } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import { Lock } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

interface UnlockDialogProps {
  user: User | null;
  onUnlock: (signedInUser: User) => void;
  onClose: () => void;
}

function getTodayPassword(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  return `${dd}${mm}${yyyy}`;
}

export function UnlockDialog({ user, onUnlock, onClose }: UnlockDialogProps) {
  const [step, setStep] = useState<'password' | 'auth'>('password');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (step !== 'password') return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(id);
  }, [step]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password.trim() !== getTodayPassword()) {
      setError('Incorrect password.');
      setPassword('');
      inputRef.current?.focus();
      return;
    }

    setError('');
    if (user && user.emailVerified) {
      onUnlock(user);
      return;
    }
    setStep('auth');
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user && cred.user.emailVerified) {
        onUnlock(cred.user);
      } else {
        setError('Please sign in with a verified Google account.');
      }
    } catch {
      setError('Sign-in was cancelled. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-dialog-title"
    >
      <div className="ios-glass w-full max-w-[360px] rounded-[28px] p-6 text-[var(--fg)] shadow-[0_24px_64px_rgba(0,0,0,0.35)]">
        {step === 'password' ? (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-full bg-[var(--court-soft)] text-[var(--court)] grid place-items-center">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2
                id="unlock-dialog-title"
                className="font-display font-bold text-[21px] tracking-[-0.02em] text-[var(--fg)]"
              >
                Unlock Editing
              </h2>
              <p className="text-[13.5px] text-[var(--muted)]">
                Enter password to unlock changes.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="unlock-password" className="sr-only">
                Password
              </label>
              <input
                ref={inputRef}
                id="unlock-password"
                type="password"
                value={password}
                autoComplete="off"
                placeholder="Password"
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                className="ios-input w-full min-h-[46px] px-4 py-2.5 rounded-[14px] text-[15px] font-medium text-center tracking-[0.14em] text-[var(--fg)] placeholder:tracking-normal placeholder:text-[var(--muted)]"
              />

              {error && (
                <p
                  role="alert"
                  className="text-[13px] font-semibold text-center text-[var(--danger)] pt-0.5"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="ios-pill-btn min-h-[44px] px-4 py-2 rounded-full text-[14px] font-semibold text-[var(--fg)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-full text-[14px] font-semibold bg-[var(--court)] text-[var(--court-ink)] shadow-sm hover:opacity-92 active:scale-[0.97] transition-all"
              >
                Unlock
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-full bg-[var(--court-soft)] text-[var(--court)] grid place-items-center">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2
                id="unlock-dialog-title"
                className="font-display font-bold text-[21px] tracking-[-0.02em] text-[var(--fg)]"
              >
                Sign in to Sync
              </h2>
              <p className="text-[13.5px] text-[var(--muted)]">
                Sign in with Google so your edits sync live across all devices.
              </p>
            </div>

            {error && (
              <p role="alert" className="text-[13px] font-semibold text-center text-[var(--danger)]">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="min-h-[46px] px-4 py-2 rounded-full text-[14.5px] font-semibold bg-[var(--court)] text-[var(--court-ink)] shadow-sm hover:opacity-92 active:scale-[0.97] disabled:opacity-60 transition-all"
              >
                {signingIn ? 'Signing in…' : 'Continue with Google'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="ios-pill-btn min-h-[42px] px-4 py-2 rounded-full text-[14px] font-semibold text-[var(--fg)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

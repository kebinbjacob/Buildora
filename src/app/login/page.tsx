'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Google_Sans } from 'next/font/google';
import { UserRound, LockKeyhole, Eye, EyeOff, ArrowRight, LoaderCircle } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { BuildoraLogo } from '@/components/ui/BuildoraLogo';
import styles from './login.module.css';
import type { BuildingSceneHandle } from './BuildingScene';

// Three.js loads only in the browser, after the form is already usable.
const BuildingScene = dynamic(() => import('./BuildingScene'), { ssr: false });

const googleSans = Google_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const REMEMBER_KEY = 'buildora.rememberedEmail';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [use3D, setUse3D] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const sceneRef = useRef<BuildingSceneHandle | null>(null);
  const { login } = useAuth();

  // Browser-only setup after mount (reading storage/media queries during render would break hydration).
  useEffect(() => {
    const saved = window.localStorage.getItem(REMEMBER_KEY);
    if (saved) {
      setEmail(saved);
      setRememberMe(true);
    }
    // 3D only on wide screens for people who haven't asked for reduced motion; others keep the photo.
    const wide = window.matchMedia('(min-width: 861px)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setUse3D(wide && !calm);
  }, []);

  const playExitAnimation = async () => {
    const scene = sceneRef.current;
    if (!scene || !sceneReady) return;
    // Never hold the user longer than the animation needs.
    await Promise.race([scene.flyover(), new Promise((r) => setTimeout(r, 2500))]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const identifier = email.trim();
    if (!identifier) return;

    setNotice('');
    setError('');

    if (!identifier.includes('@')) {
      setError('Username sign-in is not enabled yet. Please use your email address.');
      return;
    }

    setIsSubmitting(true);

    if (rememberMe) {
      window.localStorage.setItem(REMEMBER_KEY, identifier);
    } else {
      window.localStorage.removeItem(REMEMBER_KEY);
    }

    try {
      await login(identifier, password, { beforeRedirect: playExitAnimation });
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'Failed to sign in.');
      setIsSubmitting(false);
    }
  };

  const showNotice = (message: string) => {
    setError('');
    setNotice(message);
  };

  return (
    <div className={`${styles.page} ${googleSans.className}`}>
      <div className={styles.photo} aria-hidden="true" />
      {use3D && (
        <BuildingScene
          className={`${styles.scene} ${sceneReady ? styles.sceneReady : ''}`}
          beamCount={password.length}
          handleRef={sceneRef}
          onReady={() => setSceneReady(true)}
          onError={() => setUse3D(false)}
        />
      )}

      <section className={styles.hero}>
        <h2 className={styles.heroTitle}>
          Streamline
          <br />
          your <span className={styles.heroAccent}>projects</span>
        </h2>
        <span className={styles.heroRule} aria-hidden="true" />
        <p className={styles.heroTagline}>
          Plan <span className={styles.dot}>•</span> Manage <span className={styles.dot}>•</span> Deliver
        </p>
      </section>

      <section className={styles.card}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <BuildoraLogo size={36} variant="light" />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 700, letterSpacing: '0.06em', color: '#0f172a' }}>
              BUILDORA
            </span>
            <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.04em', color: '#d97706' }}>
              by AppMatix Solutions
            </span>
          </div>
        </div>
        <h1 className={styles.title}>
          Welcome <span className={styles.titleAccent}>Back</span>
        </h1>
        <p className={styles.subtitle}>Sign in to continue</p>

        {error && (
          <div className={styles.errorBox} role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className={styles.noticeBox} role="status">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.inputWrap}>
            <UserRound size={22} strokeWidth={1.7} className={styles.inputIcon} aria-hidden="true" />
            <input
              id="email"
              type="text"
              inputMode="email"
              required
              autoComplete="username"
              aria-label="Username or Email"
              placeholder="Username or Email"
              className={styles.input}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className={styles.inputWrap}>
            <LockKeyhole size={22} strokeWidth={1.7} className={styles.inputIcon} aria-hidden="true" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              aria-label="Password"
              placeholder="Password"
              className={`${styles.input} ${styles.inputWithToggle}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
            />
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <Eye size={22} strokeWidth={1.7} /> : <EyeOff size={22} strokeWidth={1.7} />}
            </button>
          </div>

          <div className={styles.optionsRow}>
            <label className={styles.remember}>
              <input
                type="checkbox"
                className={styles.checkbox}
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember Me
            </label>
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => showNotice('To reset your password, please contact your administrator.')}
            >
              Forgot Password?
            </button>
          </div>

          <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <LoaderCircle size={20} className={styles.spin} /> Signing In…
              </>
            ) : (
              <>
                Sign In <ArrowRight size={20} strokeWidth={2} />
              </>
            )}
          </button>
        </form>

        <div className={styles.divider}>
          <span>or</span>
        </div>

        <p className={styles.registerText}>
          Don&apos;t have an account yet?{' '}
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => showNotice('Accounts are created by your administrator. Please ask them to invite you.')}
          >
            Register for free
          </button>
        </p>
      </section>
    </div>
  );
}

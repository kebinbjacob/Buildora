'use client';

import Link from 'next/link';
import { Menu, Search, Sparkles, Bell } from 'lucide-react';
import styles from './Navbar.module.css';
import { useAuth } from '@/lib/context/AuthContext';

export function Navbar({ onMenuClick }: { onMenuClick?: () => void }) {
  const { user } = useAuth();

  const displayName = user?.employees?.name || user?.email?.split('@')[0] || 'User';
  const displayRole = user?.role || 'Staff';
  const avatarUrl = user?.employees?.avatar_url || user?.avatar_url || null;

  const initials = displayName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className={styles.navbar}>
      <button type="button" className={styles.hamburgerBtn} onClick={onMenuClick} aria-label="Toggle Menu">
        <Menu size={20} />
      </button>

      <div className={styles.searchContainer}>
        <span className={styles.searchIcon}>
          <Search size={15} />
        </span>
        <input
          type="text"
          placeholder="Search projects, BOQ items, POs, employees..."
          className={styles.searchInput}
        />
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Ask AI Assistant"
          title="Ask AI Assistant (Ctrl+K)"
          onClick={() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
          }}
        >
          <Sparkles size={17} />
        </button>
        <button type="button" className={styles.iconButton} aria-label="Notifications">
          <Bell size={17} />
          <span className={styles.badge}>3</span>
        </button>

        <Link href="/profile" className={styles.profile}>
          <div className={styles.avatar} style={{ overflow: 'hidden' }} suppressHydrationWarning>
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              initials
            )}
          </div>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{displayName}</span>
            <span className={styles.userRole}>{displayRole}</span>
          </div>
        </Link>
      </div>
    </header>
  );
}

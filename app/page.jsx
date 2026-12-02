'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';

export default function Home() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isLocal =
      params.get('local') === '1' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      Capacitor.isNativePlatform();

    const target = isLocal
      ? `/dashboard${Capacitor.isNativePlatform() ? '/index.html' : ''}?local=1`
      : '/dashboard';

    window.location.replace(target);
  }, []);

  return (
    <main className="landing-loading oxm-loading">
      <img className="landing-loading-logo" src="/priorityos-logo.png" alt="OXM OS" />
    </main>
  );
}

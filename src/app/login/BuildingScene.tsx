'use client';

import { useEffect, useRef } from 'react';
import { createBuildingScene, type BuildingSceneApi } from './towerScene';

export interface BuildingSceneHandle {
  flyover: () => Promise<void>;
}

interface Props {
  beamCount: number;
  handleRef: React.RefObject<BuildingSceneHandle | null>;
  onReady: () => void;
  onError: () => void;
  className?: string;
}

/** Mounts the Three.js tower scene. Loaded with next/dynamic (ssr: false) from the login page. */
export default function BuildingScene({ beamCount, handleRef, onReady, onError, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<BuildingSceneApi | null>(null);
  const callbacks = useRef({ onReady, onError, beamCount });

  useEffect(() => {
    callbacks.current = { onReady, onError, beamCount };
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let api: BuildingSceneApi;
    try {
      api = createBuildingScene(
        el,
        () => callbacks.current.onReady(),
        () => callbacks.current.onError(),
      );
    } catch (err) {
      console.warn('3D login background unavailable, using photo instead.', err);
      callbacks.current.onError();
      return;
    }
    api.setBeamCount(callbacks.current.beamCount);
    apiRef.current = api;
    handleRef.current = { flyover: () => api.flyover() };
    return () => {
      handleRef.current = null;
      apiRef.current = null;
      api.dispose();
    };
  }, [handleRef]);

  useEffect(() => {
    apiRef.current?.setBeamCount(beamCount);
  }, [beamCount]);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
}

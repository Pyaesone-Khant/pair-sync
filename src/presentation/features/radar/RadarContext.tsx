import React, { createContext, use, useCallback, useMemo } from 'react';
import { useRouter } from 'expo-router';
import { useInitiateCall } from '@/presentation/hooks/useInitiateCall';
import {
  RadarSyncActions,
  RadarSyncMeta,
  RadarSyncState,
  useRadarSyncEngine,
} from '@/presentation/features/radar/useRadarSyncEngine';

/**
 * Combined Radar UI action callbacks (camera controls, boundary dismissal, calls, navigation).
 */
export interface RadarViewActions extends RadarSyncActions {
  initiateAudioCall: () => void;
  openPlaces: () => void;
  openChat: () => void;
  openPair: () => void;
}

/**
 * Dependency-inverted Radar compound component context contract (`state / actions / meta`).
 */
export interface RadarContextValue {
  state: RadarSyncState;
  actions: RadarViewActions;
  meta: RadarSyncMeta;
}

const RadarContext = createContext<RadarContextValue | null>(null);

/**
 * Provides Radar telemetry synchronization, signaling, audio calling, and navigation
 * state cleanly to compound child slots without prop drilling.
 */
export function RadarViewProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { state, actions: syncActions, meta } = useRadarSyncEngine();
  const { initiateAudioCall } = useInitiateCall();

  const openPlaces = useCallback(() => {
    router.push('/places');
  }, [router]);

  const openChat = useCallback(() => {
    router.push('/chat');
  }, [router]);

  const openPair = useCallback(() => {
    router.push('/pair');
  }, [router]);

  const handleAudioCall = useCallback(() => {
    initiateAudioCall();
  }, [initiateAudioCall]);

  const value = useMemo<RadarContextValue>(
    () => ({
      state,
      actions: {
        ...syncActions,
        initiateAudioCall: handleAudioCall,
        openPlaces,
        openChat,
        openPair,
      },
      meta,
    }),
    [state, syncActions, handleAudioCall, openPlaces, openChat, openPair, meta]
  );

  return <RadarContext value={value}>{children}</RadarContext>;
}

/**
 * Reads Radar compound view state, actions, and map references from the nearest {@link RadarViewProvider}.
 */
export function useRadarView(): RadarContextValue {
  const context = use(RadarContext);
  if (!context) {
    throw new Error('useRadarView must be used within a RadarView.Provider');
  }
  return context;
}

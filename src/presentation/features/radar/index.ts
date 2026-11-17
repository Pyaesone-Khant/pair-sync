import { RadarBottomDeck } from '@/presentation/features/radar/RadarBottomDeck';
import { RadarViewProvider, useRadarView } from '@/presentation/features/radar/RadarContext';
import { RadarHudOverlay } from '@/presentation/features/radar/RadarHudOverlay';
import { RadarMapCanvas } from '@/presentation/features/radar/RadarMapCanvas';
import { UnbondedPromptCard } from '@/presentation/features/radar/UnbondedPromptCard';

export {
  RadarBottomDeck,
  RadarHudOverlay,
  RadarMapCanvas,
  RadarViewProvider,
  UnbondedPromptCard,
  useRadarView,
};

export { useRadarSyncEngine } from '@/presentation/features/radar/useRadarSyncEngine';
export type {
  RadarPlaceItem,
  RadarSyncActions,
  RadarSyncEngineResult,
  RadarSyncMeta,
  RadarSyncState,
} from '@/presentation/features/radar/useRadarSyncEngine';

/**
 * Compound namespace for composing the PairSync Radar screen.
 */
export const RadarView = {
  Provider: RadarViewProvider,
  Canvas: RadarMapCanvas,
  Hud: RadarHudOverlay,
  BottomDeck: RadarBottomDeck,
  UnbondedCard: UnbondedPromptCard,
};

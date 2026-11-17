import {
  PairingCeremonyProvider,
  usePairingCeremony,
} from '@/presentation/features/pairing/PairingContext';
import { PairingHeader } from '@/presentation/features/pairing/PairingHeader';
import { PairingMyCodeView } from '@/presentation/features/pairing/PairingMyCodeView';
import { PairingScannerView } from '@/presentation/features/pairing/PairingScannerView';
import { PairingTabSwitcher } from '@/presentation/features/pairing/PairingTabSwitcher';

export {
  PairingCeremonyProvider,
  PairingHeader,
  PairingMyCodeView,
  PairingScannerView,
  PairingTabSwitcher,
  usePairingCeremony,
};

export * from '@/presentation/features/pairing/pairing-utils';
export * from '@/presentation/features/pairing/useRemoteQrImporter';

/**
 * Compound namespace for composing the PairSync Pairing Ceremony workflow.
 */
export const PairingCeremony = {
  Provider: PairingCeremonyProvider,
  Header: PairingHeader,
  TabSwitcher: PairingTabSwitcher,
  MyCodeView: PairingMyCodeView,
  ScannerView: PairingScannerView,
};

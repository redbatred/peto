/**
 * Wires React Query's onlineManager to device connectivity (NetInfo) so queries
 * pause while offline and auto-refetch on reconnect. Imported for its side effect
 * from app/_layout.tsx.
 *
 * Guarded: NetInfo is a native module, so if this JS ever lands (via OTA) on a
 * build that predates the dependency, the require throws and we no-op rather than
 * crash startup. Connectivity handling then simply isn't active until the next
 * native build.
 */
import { onlineManager } from '@tanstack/react-query';

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const NetInfo = require('@react-native-community/netinfo').default;
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state: { isConnected: boolean | null }) =>
      setOnline(state.isConnected ?? false),
    ),
  );
} catch {
  /* @react-native-community/netinfo native module absent (OTA to an older build) */
}

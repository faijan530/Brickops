import { getNetworkStateAsync, useNetworkState } from 'expo-network';

export type ConnectivityState = {
  isConnected: boolean;
  isInternetReachable: boolean | null;
};

export function useConnectivity(): ConnectivityState {
  const network = useNetworkState();
  return {
    isConnected: Boolean(network.isConnected),
    isInternetReachable: network.isInternetReachable ?? null
  };
}

export async function getConnectivitySnapshot(): Promise<ConnectivityState> {
  const network = await getNetworkStateAsync();
  return {
    isConnected: Boolean(network.isConnected),
    isInternetReachable: network.isInternetReachable ?? null
  };
}

export function isProbablyOnline(state: ConnectivityState): boolean {
  return state.isConnected && state.isInternetReachable !== false;
}

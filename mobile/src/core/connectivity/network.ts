import { useNetworkState } from 'expo-network';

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

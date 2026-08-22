export type TelemetryEvent = {
  name: string;
  durationMs?: number;
  outcome?: 'success' | 'failure';
  category?: string;
};

export interface Telemetry {
  track(event: TelemetryEvent): void;
  captureError(error: unknown, context?: string): void;
}

export const telemetry: Telemetry = {
  track: () => undefined,
  captureError: () => undefined
};

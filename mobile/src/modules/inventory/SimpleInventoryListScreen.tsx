import React from 'react';
import { MaterialLedgerScreen } from './MaterialLedgerScreen';
import { LowStockScreen } from './LowStockScreen';

export function SimpleInventoryListScreen({ kind }: { kind: 'ledger' | 'low' }) {
  if (kind === 'ledger') {
    return <MaterialLedgerScreen />;
  }
  return <LowStockScreen />;
}

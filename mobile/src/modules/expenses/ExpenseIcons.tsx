import React from 'react';
import {
  Banknote,
  Building2,
  Coffee,
  Droplets,
  FileCheck2,
  FileText,
  Fuel,
  HardHat,
  Landmark,
  Layers,
  Package,
  QrCode,
  Receipt,
  Truck,
  Utensils,
  Wrench,
  Zap,
} from 'lucide-react-native';
import type { CategoryIconName, PaymentMethodIconName } from './model';

export function CategoryLucideIcon({
  iconName,
  size = 18,
  color = '#0D8A58',
  strokeWidth = 2,
}: {
  iconName: CategoryIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  switch (iconName) {
    case 'Fuel':
      return <Fuel size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Zap':
      return <Zap size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Wrench':
      return <Wrench size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Utensils':
      return <Utensils size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Coffee':
      return <Coffee size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Truck':
      return <Truck size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Package':
      return <Package size={size} color={color} strokeWidth={strokeWidth} />;
    case 'HardHat':
      return <HardHat size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Building2':
      return <Building2 size={size} color={color} strokeWidth={strokeWidth} />;
    case 'FileText':
      return <FileText size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Layers':
      return <Layers size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Droplets':
      return <Droplets size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Receipt':
    default:
      return <Receipt size={size} color={color} strokeWidth={strokeWidth} />;
  }
}

export function PaymentMethodLucideIcon({
  iconName,
  size = 16,
  color = '#64748B',
  strokeWidth = 2,
}: {
  iconName: PaymentMethodIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  switch (iconName) {
    case 'QrCode':
      return <QrCode size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Landmark':
      return <Landmark size={size} color={color} strokeWidth={strokeWidth} />;
    case 'FileCheck2':
      return <FileCheck2 size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Banknote':
    default:
      return <Banknote size={size} color={color} strokeWidth={strokeWidth} />;
  }
}

export function validateLogin(identifier: string, password: string): string | null {
  if (identifier.trim().length < 3) return 'IDENTIFIER_REQUIRED';
  if (password.length < 8) return 'PASSWORD_SHORT';
  return null;
}

export function validateRegistration(input: {
  businessName: string;
  ownerName: string;
  mobile: string;
  password: string;
  email?: string;
  gstin?: string;
}): string | null {
  if (input.businessName.trim().length < 2) return 'BUSINESS_REQUIRED';
  if (input.ownerName.trim().length < 2) return 'OWNER_REQUIRED';
  if (!/^[6-9]\d{9}$/.test(input.mobile)) return 'MOBILE_INVALID';
  if (input.password.length < 8) return 'PASSWORD_SHORT';
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return 'EMAIL_INVALID';
  if (input.gstin && !/^[0-9A-Z]{15}$/.test(input.gstin.toUpperCase())) return 'GSTIN_INVALID';
  return null;
}

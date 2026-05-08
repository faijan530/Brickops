export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string;
}

export interface UserDto {
  id: string;
  tenantId: string;
  fullName: string;
  email: string;
  mobile: string;
  role: { id: string; name: string };
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export interface PlantDto {
  id: string;
  name: string;
  address: string;
  state: string;
  district: string;
  isActive: boolean;
}
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string;
  error?: ApiErrorPayload;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  userMessage: string;
  field?: string;
  statusCode: number;
}

export interface OnboardingStatus {
  plantSetupCompleted: boolean;
  masterSetupCompleted: boolean;
  completed: boolean;
  nextStep: "PLANT_SETUP" | "MASTER_SETUP" | "COMPLETED";
}

export interface LoginUserDto {
  id: string;
  tenantId: string;
  fullName: string;
  email?: string | null;
  mobile: string;
  role: { id: string; name: string };
}

export interface PlantDto {
  id: string;
  name: string;
  address: string;
  state: string;
  district: string;
  mobile?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string | null;
  isDefault: boolean;
  status?: "ACTIVE" | "INACTIVE";
  responsibleUserId?: string | null;
  responsibleUser?: {
    id: string;
    fullName: string;
    status: "ACTIVE" | "INACTIVE";
    role: { id: string; name: string };
  } | null;
}

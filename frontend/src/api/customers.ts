export interface CustomerCreatePayload {
  name: string;
  phone: string;
  email?: string;
  age_range?: string;
  preferred_language: string;
  skin_goals: string[];
  hair_goals: string[];
  known_sensitivities: string[];
  consent_photo_processing: boolean;
  consent_photo_storage: boolean;
  retention_days?: number | null;
}

export interface CustomerResponse {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  age_range: string | null;
  preferred_language: string;
  skin_goals: string[];
  hair_goals: string[];
  known_sensitivities: string[];
  consent_photo_processing: boolean;
  consent_photo_storage: boolean;
  retention_days: number | null;
  consented_at: string;
  created_at: string;
  updated_at: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export async function createCustomer(payload: CustomerCreatePayload): Promise<CustomerResponse> {
  const response = await fetch(`${API_BASE_URL}/customers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData.detail || "Unable to save customer profile.";
    throw new Error(message);
  }

  return response.json();
}

export async function getCustomer(customerId: string): Promise<CustomerResponse> {
  const response = await fetch(`${API_BASE_URL}/customers/${customerId}`);

  if (!response.ok) {
    throw new Error("Customer profile not found.");
  }

  return response.json();
}
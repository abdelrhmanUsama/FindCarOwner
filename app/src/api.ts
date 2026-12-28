import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type Alert = {
  id: number;
  carId: number;
  label: string;
  urgent: boolean;
  createdAt: number;
  seenAt: number | null;
};
export type Car = { id: number; make: string; model: string; color: string; plate: string };
export type CarDetails = Car & { scanUrl: string; qrSvg: string; alerts: Alert[] };
export type Home = { cars: Car[]; alerts: Alert[] };
export type Owner = { name: string; email: string; phone: string; address: string };

// During development the server runs on the same computer as Expo, so its
// address is taken from there. Set EXPO_PUBLIC_API_URL for a real server.
const devHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
// The built web version is hosted by the server itself, so it always calls the address it came from.
const API_URL =
  Platform.OS === 'web' && !__DEV__
    ? window.location.origin
    : (process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost}:3000`);

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T = void>(
  token: string | null,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: object,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json();
    if (!response.ok) throw new ApiError(response.status, data.error);
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, `Can't reach the server at ${API_URL}. Check your connection and try again.`);
  } finally {
    clearTimeout(timer);
  }
}

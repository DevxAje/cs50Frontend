
import axios, { AxiosInstance } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.api.interceptors.request.use((config) => {
      const token = localStorage.getItem('jwt_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('jwt_token');
          localStorage.removeItem('user');
          window.location.hash = '#/auth';
        }
        return Promise.reject(error);
      }
    );
  }

  async login(credentials: any) {
    const response = await this.api.post('/auth/login', credentials);
    return response.data;
  }

  async signup(data: any) {
    const response = await this.api.post('/auth/signup', data);
    return response.data;
  }

  async getPlan() {
    const response = await this.api.get('/user/plan');
    return response.data;
  }

  async getActiveSession() {
    try {
      // This requires the backend route: GET /api/workouts/sessions/active
      const response = await this.api.get('/workouts/sessions/active');
      return response.data;
    } catch (err) {
      return { success: false };
    }
  }

  async getCompletionHistory() {
    try {
      // This requires the backend route: GET /api/workouts/history/today
      const response = await this.api.get('/workouts/history/today');
      return response.data;
    } catch (err) {
      return { success: false, completedIds: [] };
    }
  }

  // NEW: Fetch specific session details to recover progress in new windows
  async getWorkoutSession(sessionId: string) {
    const response = await this.api.get(`/workouts/sessions/${sessionId}`);
    return response.data;
  }

  async startSession(userWorkoutSplitId: string) {
    const response = await this.api.post('/workouts/sessions', { userWorkoutSplitId });
    return response.data;
  }

  async recordSet(sessionId: string, record: any) {
    const response = await this.api.post(`/workouts/sessions/${sessionId}/set-record`, record);
    return response.data;
  }

  async completeSession(sessionId: string, notes: string) {
    const response = await this.api.post(`/workouts/sessions/${sessionId}/complete`, { notes });
    return response.data;
  }
}

export const apiService = new ApiService();

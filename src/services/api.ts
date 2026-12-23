// Safe local development default; production/staging must provide VITE_API_URL explicitly
const LOCAL_DEV_API_URL = 'http://localhost:5005/api';

const getBaseUrl = (): string => {
  const envUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\/$/, '');

  if (envUrl) {
    return envUrl;
  }

  if (import.meta.env.DEV) {
    return LOCAL_DEV_API_URL;
  }

  throw new Error('VITE_API_URL is not configured. Set VITE_API_URL before running in non-development environments.');
};

interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, string | number>;
  body?: any;
  isMultipart?: boolean;
}

const buildUrlForBase = (baseUrl: string, endpoint: string, params?: Record<string, string | number>): string => {
  const formattedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  
  let url: string;
  if (baseUrl.endsWith('/api') && formattedEndpoint.startsWith('/api/')) {
    url = `${baseUrl}${formattedEndpoint.substring(4)}`;
  } else {
    url = `${baseUrl}${formattedEndpoint}`;
  }

  if (!params) return url;
  
  const query = Object.entries(params)
    .filter(([_, val]) => val !== undefined && val !== null)
    .map(([key, val]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(val))}`)
    .join('&');
  
  return query ? `${url}?${query}` : url;
};

const buildUrl = (endpoint: string, params?: Record<string, string | number>): string => {
  return buildUrlForBase(getBaseUrl(), endpoint, params);
};

const getHeaders = (isMultipart = false): Record<string, string> => {
  const token = localStorage.getItem('jwt_token');
  const headers: Record<string, string> = {};
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }
  
  return headers;
};

const handleResponse = async (response: Response): Promise<any> => {
  if (response.status === 401) {
    // Only redirect if an invalid session exists and we are not on login page
    const hadToken = !!localStorage.getItem('jwt_token');
    localStorage.removeItem('jwt_token');
    if (hadToken && window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  const contentType = response.headers.get('content-type');
  let data: any = {};
  
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = { success: response.ok };
  }

  if (!response.ok) {
    // Don't throw fatal on 404 for optional resources
    if (response.status === 404) {
      return { success: false, status: 404, error: data.error || 'Resource not found' };
    }
    throw new Error(data.error || data.message || `Request failed with status ${response.status}`);
  }

  return data;
};

// Direct fetch against the configured primary backend without silent secondary fallback
const fetchPrimary = async (
  endpoint: string,
  options: RequestInit,
  params?: Record<string, string | number>
): Promise<Response> => {
  const primaryUrl = buildUrl(endpoint, params);
  return fetch(primaryUrl, options);
};

export const api = {
  get: async (endpoint: string, params?: Record<string, string | number>): Promise<any> => {
    const response = await fetchPrimary(endpoint, {
      method: 'GET',
      headers: getHeaders()
    }, params);
    return handleResponse(response);
  },

  post: async (endpoint: string, body: any, isMultipart = false): Promise<any> => {
    const response = await fetchPrimary(endpoint, {
      method: 'POST',
      headers: getHeaders(isMultipart),
      body: isMultipart ? body : JSON.stringify(body)
    });
    return handleResponse(response);
  },

  put: async (endpoint: string, body: any): Promise<any> => {
    const response = await fetchPrimary(endpoint, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    return handleResponse(response);
  },

  patch: async (endpoint: string, body: any): Promise<any> => {
    const response = await fetchPrimary(endpoint, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    return handleResponse(response);
  },

  delete: async (endpoint: string): Promise<any> => {
    const response = await fetchPrimary(endpoint, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(response);
  }
};

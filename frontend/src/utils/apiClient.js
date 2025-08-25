import API_ENDPOINTS from './api';

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
  };
};

const handleResponse = async (response) => {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'An error occurred' }));
    throw new ApiError(
      error.detail || `HTTP Error ${response.status}`,
      response.status,
      error
    );
  }
  return response.json();
};

export const apiRequest = async (url, options = {}) => {
  const config = {
    headers: getAuthHeaders(),
    ...options,
    ...(options.body && { body: JSON.stringify(options.body) }),
  };

  try {
    const response = await fetch(url, config);
    return await handleResponse(response);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError('Network error occurred', 0, error);
  }
};

// Specific API methods
export const api = {
  // Auth
  login: (credentials) => apiRequest(API_ENDPOINTS.AUTH.LOGIN, {
    method: 'POST',
    body: credentials,
  }),
  
  register: (userData) => apiRequest(API_ENDPOINTS.AUTH.REGISTER, {
    method: 'POST',
    body: userData,
  }),
  
  getCurrentUser: () => apiRequest(API_ENDPOINTS.AUTH.ME),
  
  // Projects
  getProjects: () => apiRequest(API_ENDPOINTS.PROJECTS.LIST),
  
  getProject: (id) => apiRequest(API_ENDPOINTS.PROJECTS.BY_ID(id)),
  
  createProject: (projectData) => apiRequest(API_ENDPOINTS.PROJECTS.CREATE, {
    method: 'POST',
    body: projectData,
  }),
  
  updateProject: (id, projectData) => apiRequest(API_ENDPOINTS.PROJECTS.BY_ID(id), {
    method: 'PUT',
    body: projectData,
  }),
  
  deleteProject: (id) => apiRequest(API_ENDPOINTS.PROJECTS.BY_ID(id), {
    method: 'DELETE',
  }),
  
  // Tasks
  getTasks: (params) => {
    const searchParams = new URLSearchParams(params);
    return apiRequest(`${API_ENDPOINTS.TASKS.LIST}?${searchParams}`);
  },
  
  getKanbanBoard: (projectId) => apiRequest(API_ENDPOINTS.TASKS.KANBAN(projectId)),
  
  createTask: (taskData) => apiRequest(API_ENDPOINTS.TASKS.CREATE, {
    method: 'POST',
    body: taskData,
  }),
  
  updateTask: (id, taskData) => apiRequest(API_ENDPOINTS.TASKS.BY_ID(id), {
    method: 'PUT',
    body: taskData,
  }),
  
  updateTaskStatus: (id, status) => apiRequest(API_ENDPOINTS.TASKS.UPDATE_STATUS(id), {
    method: 'PATCH',
    body: { status },
  }),
  
  deleteTask: (id) => apiRequest(API_ENDPOINTS.TASKS.BY_ID(id), {
    method: 'DELETE',
  }),
  
  // Users
  getUsers: () => apiRequest(API_ENDPOINTS.USERS.LIST),
  
  updateUserProfile: (userData) => apiRequest(API_ENDPOINTS.USERS.ME, {
    method: 'PUT',
    body: userData,
  }),
};

export default api;
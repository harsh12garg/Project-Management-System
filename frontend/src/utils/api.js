const API_BASE_URL = 'http://localhost:8000';

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${API_BASE_URL}/api/auth/login`,
    REGISTER: `${API_BASE_URL}/api/auth/register`,
    ME: `${API_BASE_URL}/api/auth/me`,
    VERIFY_TOKEN: `${API_BASE_URL}/api/auth/verify-token`,
    TOKEN: `${API_BASE_URL}/api/auth/token`,
  },
  USERS: {
    LIST: `${API_BASE_URL}/api/users`,
    CREATE: `${API_BASE_URL}/api/users`,
    ME: `${API_BASE_URL}/api/users/me`,
    BY_ID: (id) => `${API_BASE_URL}/api/users/${id}`,
  },
  PROJECTS: {
    LIST: `${API_BASE_URL}/api/projects`,
    CREATE: `${API_BASE_URL}/api/projects`,
    BY_ID: (id) => `${API_BASE_URL}/api/projects/${id}`,
    MEMBERS: (projectId) => `${API_BASE_URL}/api/projects/${projectId}/members`,
    ADD_MEMBER: (projectId, userId) => `${API_BASE_URL}/api/projects/${projectId}/members/${userId}`,
    REMOVE_MEMBER: (projectId, userId) => `${API_BASE_URL}/api/projects/${projectId}/members/${userId}`,
    STATS: (projectId) => `${API_BASE_URL}/api/projects/${projectId}/stats`,
  },
  TASKS: {
    LIST: `${API_BASE_URL}/api/tasks`,
    CREATE: `${API_BASE_URL}/api/tasks`,
    BY_ID: (id) => `${API_BASE_URL}/api/tasks/${id}`,
    KANBAN: (projectId) => `${API_BASE_URL}/api/tasks/kanban/${projectId}`,
    UPDATE_STATUS: (id) => `${API_BASE_URL}/api/tasks/${id}/status`,
    COMMENTS: (id) => `${API_BASE_URL}/api/tasks/${id}/comments`,
    HISTORY: (id) => `${API_BASE_URL}/api/tasks/${id}/history`,
  },
  WEBSOCKET: `ws://localhost:8000/ws`,
};

// Enhanced API client with better error handling and request methods
class ApiClient {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
    };
  }

  async handleResponse(response) {
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'An error occurred' }));
      
      // Handle FastAPI validation errors (422)
      if (response.status === 422 && error.detail && Array.isArray(error.detail)) {
        const validationErrors = error.detail.map(err => `${err.loc.join('.')}: ${err.msg}`).join(', ');
        throw new Error(`Validation error: ${validationErrors}`);
      }
      
      throw new Error(error.detail || `HTTP Error ${response.status}`);
    }
    return response.json();
  }

  async request(url, options = {}) {
    const config = {
      headers: this.getAuthHeaders(),
      ...options,
      ...(options.body && typeof options.body === 'object' && { 
        body: JSON.stringify(options.body) 
      }),
    };

    try {
      const response = await fetch(url, config);
      return await this.handleResponse(response);
    } catch (error) {
      console.error('API Request failed:', error);
      throw error;
    }
  }

  // Auth methods
  async login(credentials) {
    return this.request(API_ENDPOINTS.AUTH.LOGIN, {
      method: 'POST',
      body: credentials,
    });
  }

  async register(userData) {
    return this.request(API_ENDPOINTS.AUTH.REGISTER, {
      method: 'POST',
      body: userData,
    });
  }

  async getCurrentUser() {
    return this.request(API_ENDPOINTS.AUTH.ME);
  }

  async verifyToken() {
    return this.request(API_ENDPOINTS.AUTH.VERIFY_TOKEN);
  }

  // Project methods
  async getProjects(params = {}) {
    const searchParams = new URLSearchParams(params);
    return this.request(`${API_ENDPOINTS.PROJECTS.LIST}?${searchParams}`);
  }

  async getProject(id) {
    return this.request(API_ENDPOINTS.PROJECTS.BY_ID(id));
  }

  async createProject(projectData) {
    return this.request(API_ENDPOINTS.PROJECTS.CREATE, {
      method: 'POST',
      body: projectData,
    });
  }

  async updateProject(id, projectData) {
    return this.request(API_ENDPOINTS.PROJECTS.BY_ID(id), {
      method: 'PUT',
      body: projectData,
    });
  }

  async deleteProject(id) {
    return this.request(API_ENDPOINTS.PROJECTS.BY_ID(id), {
      method: 'DELETE',
    });
  }

  async getProjectMembers(projectId) {
    return this.request(API_ENDPOINTS.PROJECTS.MEMBERS(projectId));
  }

  async addProjectMember(projectId, userId) {
    return this.request(API_ENDPOINTS.PROJECTS.ADD_MEMBER(projectId, userId), {
      method: 'POST',
    });
  }

  async removeProjectMember(projectId, userId) {
    return this.request(API_ENDPOINTS.PROJECTS.REMOVE_MEMBER(projectId, userId), {
      method: 'DELETE',
    });
  }

  async getProjectStats(projectId) {
    return this.request(API_ENDPOINTS.PROJECTS.STATS(projectId));
  }

  // Task methods
  async getTasks(params = {}) {
    const searchParams = new URLSearchParams(params);
    return this.request(`${API_ENDPOINTS.TASKS.LIST}?${searchParams}`);
  }

  async getTask(id) {
    return this.request(API_ENDPOINTS.TASKS.BY_ID(id));
  }

  async createTask(taskData) {
    return this.request(API_ENDPOINTS.TASKS.CREATE, {
      method: 'POST',
      body: taskData,
    });
  }

  async updateTask(id, taskData) {
    return this.request(API_ENDPOINTS.TASKS.BY_ID(id), {
      method: 'PUT',
      body: taskData,
    });
  }

  async updateTaskStatus(id, status) {
    return this.request(API_ENDPOINTS.TASKS.UPDATE_STATUS(id), {
      method: 'PATCH',
      body: { status },
    });
  }

  async deleteTask(id) {
    return this.request(API_ENDPOINTS.TASKS.BY_ID(id), {
      method: 'DELETE',
    });
  }

  async getKanbanBoard(projectId) {
    return this.request(API_ENDPOINTS.TASKS.KANBAN(projectId));
  }

  async getTaskComments(taskId) {
    return this.request(API_ENDPOINTS.TASKS.COMMENTS(taskId));
  }

  async createTaskComment(taskId, content) {
    return this.request(API_ENDPOINTS.TASKS.COMMENTS(taskId), {
      method: 'POST',
      body: { content },
    });
  }

  async getTaskHistory(taskId) {
    return this.request(API_ENDPOINTS.TASKS.HISTORY(taskId));
  }

  // User methods
  async getUsers(params = {}) {
    const searchParams = new URLSearchParams(params);
    return this.request(`${API_ENDPOINTS.USERS.LIST}?${searchParams}`);
  }

  async getUser(id) {
    return this.request(API_ENDPOINTS.USERS.BY_ID(id));
  }

  async updateUserProfile(userData) {
    return this.request(API_ENDPOINTS.USERS.ME, {
      method: 'PUT',
      body: userData,
    });
  }

  async createUser(userData) {
    return this.request(API_ENDPOINTS.USERS.CREATE, {
      method: 'POST',
      body: userData,
    });
  }

  async deleteUser(id) {
    return this.request(API_ENDPOINTS.USERS.BY_ID(id), {
      method: 'DELETE',
    });
  }
}

// Create and export a singleton instance
export const apiClient = new ApiClient();

export default API_ENDPOINTS;
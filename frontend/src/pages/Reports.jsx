import { useState, useEffect } from 'react';
import {
  ChartBarIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { apiClient } from '../utils/api';
import { useNotifications } from '../contexts/NotificationContext';
import { useAuth } from '../contexts/AuthContext';

export default function Reports() {
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState({
    projectProgress: [],
    tasksByStatus: { todo: 0, in_progress: 0, review: 0, done: 0 },
    tasksByPriority: { urgent: 0, high: 0, medium: 0, low: 0 },
    teamPerformance: [],
  });
  const [loading, setLoading] = useState(true);
  const { addNotification } = useNotifications();
  const { user: currentUser } = useAuth();

  useEffect(() => {
    if (currentUser) {
      fetchReportsData();
    }
  }, [currentUser]);

  const fetchReportsData = async () => {
    try {
      setLoading(true);
      
      // Fetch projects and tasks data - always available
      const promises = [
        apiClient.getProjects(),
        apiClient.getTasks()
      ];
      
      // Only fetch users if user has permission (admin/manager)
      if (currentUser?.role === 'admin' || currentUser?.role === 'manager') {
        promises.push(apiClient.getUsers());
      }
      
      const responses = await Promise.all(promises);
      const [projectsResponse, tasksResponse, usersResponse] = responses;

      // Calculate project progress
      const projectProgress = projectsResponse.map(project => {
        const projectTasks = tasksResponse.filter(task => task.project_id === project.id);
        const completedTasks = projectTasks.filter(task => task.status === 'done').length;
        const progress = projectTasks.length > 0 ? Math.round((completedTasks / projectTasks.length) * 100) : 0;
        
        return {
          name: project.name,
          progress,
          total_tasks: projectTasks.length,
          completed_tasks: completedTasks
        };
      });

      // Calculate tasks by status
      const tasksByStatus = tasksResponse.reduce((acc, task) => {
        acc[task.status] = (acc[task.status] || 0) + 1;
        return acc;
      }, { todo: 0, in_progress: 0, review: 0, done: 0 });

      // Calculate tasks by priority
      const tasksByPriority = tasksResponse.reduce((acc, task) => {
        acc[task.priority] = (acc[task.priority] || 0) + 1;
        return acc;
      }, { urgent: 0, high: 0, medium: 0, low: 0 });

      // Calculate team performance (only if user data is available)
      let teamPerformance = [];
      if (usersResponse && (currentUser?.role === 'admin' || currentUser?.role === 'manager')) {
        teamPerformance = usersResponse.map(user => {
          const userTasks = tasksResponse.filter(task => task.assigned_to === user.id);
          const completedTasks = userTasks.filter(task => task.status === 'done').length;
          const efficiency = userTasks.length > 0 ? Math.round((completedTasks / userTasks.length) * 100) : 0;
          
          return {
            name: `${user.first_name} ${user.last_name}`,
            completed_tasks: completedTasks,
            total_tasks: userTasks.length,
            efficiency
          };
        }).filter(user => user.total_tasks > 0); // Only show users with tasks
      }

      setData({
        projectProgress,
        tasksByStatus,
        tasksByPriority,
        teamPerformance
      });
    } catch (error) {
      console.error('Failed to fetch reports data:', error);
      addNotification({
        title: 'Error',
        message: 'Failed to load reports data. Please try again.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'overview', name: 'Overview', icon: ChartBarIcon },
    { id: 'projects', name: 'Projects', icon: CheckCircleIcon },
    { id: 'tasks', name: 'Tasks', icon: ClockIcon },
    ...(currentUser?.role === 'admin' || currentUser?.role === 'manager' 
      ? [{ id: 'team', name: 'Team Performance', icon: ExclamationTriangleIcon }] 
      : []),
  ];

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-500';
      case 'high':
        return 'bg-orange-500';
      case 'medium':
        return 'bg-yellow-500';
      case 'low':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'todo':
        return 'bg-gray-500';
      case 'in_progress':
        return 'bg-blue-500';
      case 'review':
        return 'bg-purple-500';
      case 'done':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </div>
    );
  }

  const renderOverview = () => (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ChartBarIcon className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Active Projects
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {data.projectProgress.length}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ClockIcon className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Total Tasks
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {Object.values(data.tasksByStatus).reduce((a, b) => a + b, 0)}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <CheckCircleIcon className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    Completed Tasks
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {data.tasksByStatus.done}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ExclamationTriangleIcon className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    High Priority
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {data.tasksByPriority.urgent + data.tasksByPriority.high}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Tasks by Status</h3>
          <div className="space-y-3">
            {Object.entries(data.tasksByStatus).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded ${getStatusColor(status)}`}></div>
                  <span className="text-sm text-gray-700 capitalize">
                    {status.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-sm font-medium text-gray-900">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Tasks by Priority</h3>
          <div className="space-y-3">
            {Object.entries(data.tasksByPriority).map(([priority, count]) => (
              <div key={priority} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded ${getPriorityColor(priority)}`}></div>
                  <span className="text-sm text-gray-700 capitalize">{priority}</span>
                </div>
                <span className="text-sm font-medium text-gray-900">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderProjects = () => (
    <div className="bg-white shadow rounded-lg">
      <div className="px-6 py-4 border-b border-gray-200">
        <h3 className="text-lg font-medium text-gray-900">Project Progress</h3>
      </div>
      <div className="p-6">
        <div className="space-y-6">
          {data.projectProgress.map((project, index) => (
            <div key={index} className="space-y-2">
              <div className="flex justify-between items-center">
                <h4 className="text-sm font-medium text-gray-900">{project.name}</h4>
                <span className="text-sm text-gray-600">
                  {project.completed_tasks}/{project.total_tasks} tasks
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${project.progress}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>{project.progress}% complete</span>
                <span>{project.total_tasks - project.completed_tasks} remaining</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderTeam = () => (
    <div className="bg-white shadow rounded-lg">
      <div className="px-6 py-4 border-b border-gray-200">
        <h3 className="text-lg font-medium text-gray-900">Team Performance</h3>
      </div>
      <div className="p-6">
        {data.teamPerformance.length > 0 ? (
          <div className="space-y-6">
            {data.teamPerformance.map((member, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="h-10 w-10 rounded-full bg-primary-500 text-white flex items-center justify-center text-sm font-medium">
                    {member.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-gray-900">{member.name}</h4>
                    <p className="text-sm text-gray-600">
                      {member.completed_tasks}/{member.total_tasks} tasks completed
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-semibold text-gray-900">
                    {member.efficiency}%
                  </div>
                  <div className="text-sm text-gray-500">Efficiency</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No Team Data Available</h3>
            <p className="mt-1 text-sm text-gray-500">
              {currentUser?.role === 'admin' || currentUser?.role === 'manager' 
                ? 'No team members with assigned tasks found.'
                : 'You need admin or manager permissions to view team performance.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return renderOverview();
      case 'projects':
        return renderProjects();
      case 'tasks':
        return renderOverview(); // For now, same as overview
      case 'team':
        return renderTeam();
      default:
        return renderOverview();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="mt-2 text-sm text-gray-700">
          Track project progress and team performance with detailed reports.
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-8">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="mr-2 h-5 w-5" />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      {renderContent()}
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import { PlusIcon, ClockIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useWebSocketContext } from '../contexts/WebSocketContext';
import { apiClient } from '../utils/api';
import TaskCard from './TaskCard';
import CreateTaskModal from './CreateTaskModal';

const columns = [
  { id: 'todo', title: 'To Do', color: 'bg-gray-100' },
  { id: 'in_progress', title: 'In Progress', color: 'bg-blue-100' },
  { id: 'review', title: 'Review', color: 'bg-purple-100' },
  { id: 'done', title: 'Done', color: 'bg-green-100' },
];

export default function KanbanBoard({ projectId }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [taskData, setTaskData] = useState({ todo: [], in_progress: [], review: [], done: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { user } = useAuth();
  const { addNotification } = useNotifications();
  const { sendMessage } = useWebSocketContext();

  useEffect(() => {
    if (projectId) {
      fetchKanbanData();
    }
  }, [projectId]);

  const fetchKanbanData = async () => {
    try {
      setLoading(true);
      setError(null);
      const kanbanData = await apiClient.getKanbanBoard(projectId);
      setTaskData(kanbanData);
    } catch (err) {
      console.error('Failed to fetch kanban data:', err);
      setError(err.message);
      addNotification({
        title: 'Error',
        message: 'Failed to load kanban board data.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const updateTaskStatus = async (taskId, newStatus) => {
    try {
      const updatedTask = await apiClient.updateTaskStatus(taskId, newStatus);
      
      // Send WebSocket message for real-time updates
      if (sendMessage) {
        sendMessage({
          type: 'task_updated',
          data: updatedTask,
          user_id: user?.id,
        });
      }

      addNotification({
        title: 'Task Updated',
        message: 'Task status updated successfully',
        type: 'success',
      });

      // Refresh the kanban board
      fetchKanbanData();
    } catch (err) {
      console.error('Failed to update task status:', err);
      addNotification({
        title: 'Update Failed',
        message: 'Failed to update task status',
        type: 'error',
      });
      // Revert the optimistic update
      fetchKanbanData();
    }
  };

  const handleTaskStatusChange = async (taskId, newStatus) => {
    // Optimistic update
    const newTaskData = { ...taskData };
    let movedTask = null;
    
    // Find and remove the task from its current column
    for (const columnId of Object.keys(newTaskData)) {
      const taskIndex = newTaskData[columnId].findIndex(task => task.id === taskId);
      if (taskIndex !== -1) {
        [movedTask] = newTaskData[columnId].splice(taskIndex, 1);
        break;
      }
    }
    
    // Add the task to the new column
    if (movedTask) {
      movedTask.status = newStatus;
      newTaskData[newStatus].push(movedTask);
      setTaskData(newTaskData);
      
      // Update on server
      await updateTaskStatus(taskId, newStatus);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">Error loading tasks</h3>
        <p className="mt-1 text-sm text-gray-500">Failed to load kanban board data.</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {columns.map((column) => (
          <div key={column.id} className="bg-white rounded-lg shadow">
            {/* Column Header */}
            <div className={`px-4 py-3 ${column.color} rounded-t-lg border-b`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-gray-900">{column.title}</h3>
                <span className="text-sm text-gray-600">{taskData[column.id]?.length || 0}</span>
              </div>
            </div>

            {/* Column Content */}
            <div className="p-4 space-y-3 min-h-[400px]">
              {taskData[column.id]?.map((task) => (
                <TaskCard 
                  key={task.id} 
                  task={task} 
                  onStatusChange={handleTaskStatusChange}
                />
              ))}

              {/* Add Task Button */}
              <button
                onClick={() => setShowCreateModal(true)}
                className="w-full border-2 border-dashed border-gray-300 rounded-lg p-4 text-gray-500 hover:border-primary-500 hover:text-primary-500 transition-colors duration-200"
              >
                <PlusIcon className="h-5 w-5 mx-auto mb-1" />
                <span className="text-sm">Add task</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Task Modal */}
      {showCreateModal && (
        <CreateTaskModal
          projectId={projectId}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchKanbanData();
          }}
        />
      )}
    </>
  );
}

import React from 'react';
import { CalendarIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline';

export default function TaskCard({ task }) {
  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent':
        return 'text-red-600 bg-red-100 border-red-200';
      case 'high':
        return 'text-orange-600 bg-orange-100 border-orange-200';
      case 'medium':
        return 'text-yellow-600 bg-yellow-100 border-yellow-200';
      case 'low':
        return 'text-green-600 bg-green-100 border-green-200';
      default:
        return 'text-gray-600 bg-gray-100 border-gray-200';
    }
  };

  const isOverdue = (dueDate) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date() && task.status !== 'done';
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-all duration-200 cursor-grab active:cursor-grabbing">
      {/* Priority and Overdue Indicator */}
      <div className="flex items-center justify-between mb-3">
        <span
          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${
            getPriorityColor(task.priority)
          }`}
        >
          {task.priority}
        </span>
        {isOverdue(task.due_date) && (
          <span className="text-xs text-red-600 font-medium bg-red-50 px-2 py-1 rounded">
            Overdue
          </span>
        )}
      </div>

      {/* Task Title */}
      <h4 className="text-sm font-medium text-gray-900 mb-2 line-clamp-2">
        {task.title}
      </h4>

      {/* Task Description */}
      {task.description && (
        <p className="text-xs text-gray-600 mb-3 line-clamp-2">
          {task.description}
        </p>
      )}

      {/* Project Info */}
      {task.project_name && (
        <div className="text-xs text-gray-500 mb-3">
          <span className="font-medium">Project:</span> {task.project_name}
        </div>
      )}

      {/* Due Date */}
      {task.due_date && (
        <div className="flex items-center text-xs text-gray-500 mb-3">
          <CalendarIcon className="h-3 w-3 mr-1" />
          <span className={isOverdue(task.due_date) ? 'text-red-600 font-medium' : ''}>
            {formatDate(task.due_date)}
          </span>
        </div>
      )}

      {/* Bottom Section */}
      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
        {/* Assignee */}
        <div className="flex items-center space-x-2">
          {task.assignee ? (
            <>
              <div className="h-6 w-6 rounded-full bg-primary-500 text-white text-xs flex items-center justify-center">
                {task.assignee.first_name[0]}{task.assignee.last_name[0]}
              </div>
              <span className="text-xs text-gray-600">
                {task.assignee.first_name} {task.assignee.last_name}
              </span>
            </>
          ) : (
            <span className="text-xs text-gray-400 italic">Unassigned</span>
          )}
        </div>

        {/* Comments Count */}
        {task.comment_count > 0 && (
          <div className="flex items-center text-xs text-gray-500">
            <ChatBubbleLeftIcon className="h-3 w-3 mr-1" />
            <span>{task.comment_count}</span>
          </div>
        )}
      </div>
    </div>
  );
}
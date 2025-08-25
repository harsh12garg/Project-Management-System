import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import API_ENDPOINTS from '../utils/api';

export function useWebSocket() {
  const { user, isAuthenticated } = useAuth();
  const { addNotification } = useNotifications();
  const [isConnected, setIsConnected] = useState(false);
  const ws = useRef(null);
  const reconnectTimeout = useRef(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;

  const connect = useCallback(() => {
    if (!isAuthenticated || !user?.id) {
      return;
    }

    try {
      const wsUrl = `${API_ENDPOINTS.WEBSOCKET}/${user.id}`;
      ws.current = new WebSocket(wsUrl);

      ws.current.onopen = () => {
        console.log('WebSocket connected');
        reconnectAttempts.current = 0;
        setIsConnected(true);
      };

      ws.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          handleWebSocketMessage(message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      ws.current.onclose = (event) => {
        console.log('WebSocket disconnected:', event.reason);
        setIsConnected(false);
        
        // Attempt to reconnect if not a normal closure
        if (event.code !== 1000 && reconnectAttempts.current < maxReconnectAttempts) {
          const delay = Math.pow(2, reconnectAttempts.current) * 1000; // Exponential backoff
          
          reconnectTimeout.current = setTimeout(() => {
            reconnectAttempts.current++;
            console.log(`Attempting to reconnect... (${reconnectAttempts.current}/${maxReconnectAttempts})`);
            connect();
          }, delay);
        }
      };

      ws.current.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

    } catch (error) {
      console.error('Error creating WebSocket connection:', error);
    }
  }, [isAuthenticated, user?.id]);

  const handleWebSocketMessage = useCallback((message) => {
    const { type, data, user_id } = message;

    switch (type) {
      case 'task_updated':
        // Show notification if it's not from the current user
        if (user_id !== user?.id) {
          addNotification({
            title: 'Task Updated',
            message: `Task "${data.title}" was updated`,
            type: 'info',
          });
        }
        break;

      case 'task_created':
        if (user_id !== user?.id) {
          addNotification({
            title: 'New Task',
            message: `New task "${data.title}" was created`,
            type: 'success',
          });
        }
        break;

      case 'task_assigned':
        // If this user was assigned to the task
        if (data.assigned_to === user?.id) {
          addNotification({
            title: 'Task Assigned',
            message: `You were assigned to task "${data.title}"`,
            type: 'info',
          });
        }
        break;

      case 'project_updated':
        if (user_id !== user?.id) {
          addNotification({
            title: 'Project Updated',
            message: `Project "${data.name}" was updated`,
            type: 'info',
          });
        }
        break;

      case 'comment_added':
        if (user_id !== user?.id) {
          addNotification({
            title: 'New Comment',
            message: `New comment on task "${data.task_title}"`,
            type: 'info',
          });
        }
        break;

      default:
        console.log('Unknown WebSocket message type:', type);
    }
  }, [user?.id, addNotification]);

  const sendMessage = useCallback((message) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
    }
  }, []);

  const disconnect = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
    }
    
    if (ws.current) {
      ws.current.close(1000, 'User disconnected');
      ws.current = null;
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [isAuthenticated, user?.id, connect, disconnect]);

  return {
    sendMessage,
    disconnect,
    isConnected,
  };
}
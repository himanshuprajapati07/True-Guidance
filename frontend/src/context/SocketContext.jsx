import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(new Set());
  const socketRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated && token) {
      const socketTarget =
        import.meta.env.VITE_SOCKET_URL ||
        (import.meta.env.VITE_API_URL && !import.meta.env.VITE_API_URL.startsWith('/')
          ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
          : window.location.origin);

      const socketInstance = io(socketTarget, {
        auth: { token },
        transports: ['polling', 'websocket'],
        reconnection: true,
      });

      socketRef.current = socketInstance;
      setSocket(socketInstance);

      socketInstance.on('connect', () => {
        setConnected(true);
      });

      socketInstance.on('disconnect', () => { setConnected(false); setOnlineUserIds(new Set()); });
      socketInstance.on('online_users', (ids) => setOnlineUserIds(new Set(ids)));
      socketInstance.on('user_status_changed', ({ userId, isOnline }) => {
        setOnlineUserIds((prev) => {
          const updated = new Set(prev);
          if (isOnline) {
            updated.add(userId);
          } else {
            updated.delete(userId);
          }
          return updated;
        });
      });

      socketInstance.on('connect_error', (err) => {
        setConnected(false);
        console.warn('Socket connection error:', err.message);
      });

      return () => {
        socketInstance.disconnect();
        socketRef.current = null;
        setSocket(null);
        setConnected(false);
        setOnlineUserIds(new Set());
      };
    } else {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
        setConnected(false);
        setOnlineUserIds(new Set());
      }
    }
  }, [isAuthenticated, token]);

  const isUserOnline = (userId) => {
    if (!userId) return false;
    return onlineUserIds.has(userId.toString());
  };

  return (
    <SocketContext.Provider value={{ socket, connected, isUserOnline, onlineUserIds }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  return context || { socket: null, connected: false, isUserOnline: () => false, onlineUserIds: new Set() };
};

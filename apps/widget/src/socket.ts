/**
 * Socket Client - WebSocket connection manager
 * Handles connection, reconnection, and event management
 */

import { io, Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@packages/shared';

export interface SocketClientConfig {
  url: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: any) => void;
}

export class SocketClient {
  private socket: Socket | null = null;
  private config: SocketClientConfig;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  constructor(config: SocketClientConfig) {
    this.config = config;
    this.connect();
  }

  /**
   * Connect to Socket.IO server
   */
  private connect() {
    try {
      this.socket = io(this.config.url, {
        path: '/api/socket',
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: this.reconnectDelay,
        reconnectionAttempts: this.maxReconnectAttempts,
      });

      this.socket.on('connect', () => {
        console.log('Socket: Connected');
        this.reconnectAttempts = 0;
        this.config.onConnect?.();
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Socket: Disconnected', reason);
        this.config.onDisconnect?.();
      });

      this.socket.on('connect_error', (error) => {
        console.error('Socket: Connection error', error);
        this.reconnectAttempts++;
        this.config.onError?.(error);
      });

      this.socket.on('error', (error) => {
        console.error('Socket: Error', error);
        this.config.onError?.(error);
      });
    } catch (error) {
      console.error('Socket: Failed to connect', error);
      this.config.onError?.(error);
    }
  }

  /**
   * Emit an event
   */
  public emit(event: string, data: any) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn('Socket: Not connected, queuing event', event);
      // Queue for when connection is restored
      setTimeout(() => {
        if (this.socket?.connected) {
          this.socket.emit(event, data);
        }
      }, 1000);
    }
  }

  /**
   * Listen to an event
   */
  public on(event: string, callback: (data: any) => void) {
    this.socket?.on(event, callback);
  }

  /**
   * Remove event listener
   */
  public off(event: string, callback?: (data: any) => void) {
    this.socket?.off(event, callback);
  }

  /**
   * Disconnect socket
   */
  public disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  /**
   * Check if connected
   */
  public isConnected(): boolean {
    return this.socket?.connected || false;
  }
}






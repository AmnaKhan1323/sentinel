import WebSocket, { WebSocketServer } from 'ws';
import { Server } from 'http';
import { logger } from '../utils/logger';
import { WebSocketMessage } from '../models/types';

interface ExtendedWebSocket extends WebSocket {
  isAlive: boolean;
  subscriptions: Set<string>;
  clientId: string;
}

let wss: WebSocketServer | null = null;
const clients: Map<string, ExtendedWebSocket> = new Map();
let clientCounter = 0;

export function initWebSocketServer(server: Server): WebSocketServer {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    const extWs = ws as ExtendedWebSocket;
    clientCounter++;
    extWs.clientId = `client-${clientCounter}`;
    extWs.isAlive = true;
    extWs.subscriptions = new Set(['global']);

    clients.set(extWs.clientId, extWs);

    logger.info('WebSocket client connected', {
      clientId: extWs.clientId,
      totalClients: clients.size,
    });

    // Send welcome message
    extWs.send(
      JSON.stringify({
        type: 'connected',
        payload: { clientId: extWs.clientId, message: 'Connected to Sentinel WebSocket' },
        timestamp: new Date().toISOString(),
      })
    );

    extWs.on('pong', () => {
      extWs.isAlive = true;
    });

    extWs.on('message', (data: WebSocket.Data) => {
      try {
        const message = JSON.parse(data.toString());
        handleClientMessage(extWs, message);
      } catch (error) {
        extWs.send(
          JSON.stringify({
            type: 'error',
            payload: { message: 'Invalid message format' },
            timestamp: new Date().toISOString(),
          })
        );
      }
    });

    extWs.on('close', () => {
      clients.delete(extWs.clientId);
      logger.info('WebSocket client disconnected', {
        clientId: extWs.clientId,
        totalClients: clients.size,
      });
    });

    extWs.on('error', (error) => {
      logger.error('WebSocket client error', {
        clientId: extWs.clientId,
        error: error.message,
      });
      clients.delete(extWs.clientId);
    });
  });

  // Heartbeat interval to detect stale connections
  const heartbeatInterval = setInterval(() => {
    wss?.clients.forEach((ws) => {
      const extWs = ws as ExtendedWebSocket;
      if (!extWs.isAlive) {
        clients.delete(extWs.clientId);
        extWs.terminate();
        return;
      }
      extWs.isAlive = false;
      extWs.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  logger.info('WebSocket server initialized');
  return wss;
}

function handleClientMessage(ws: ExtendedWebSocket, message: any): void {
  switch (message.type) {
    case 'subscribe':
      if (message.channel) {
        ws.subscriptions.add(message.channel);
        if (message.service_id) {
          ws.subscriptions.add(`service:${message.service_id}`);
        }
        ws.send(
          JSON.stringify({
            type: 'subscribed',
            payload: { channel: message.channel, service_id: message.service_id },
            timestamp: new Date().toISOString(),
          })
        );
        logger.debug('Client subscribed', {
          clientId: ws.clientId,
          channel: message.channel,
        });
      }
      break;

    case 'unsubscribe':
      if (message.channel) {
        ws.subscriptions.delete(message.channel);
        if (message.service_id) {
          ws.subscriptions.delete(`service:${message.service_id}`);
        }
        ws.send(
          JSON.stringify({
            type: 'unsubscribed',
            payload: { channel: message.channel },
            timestamp: new Date().toISOString(),
          })
        );
      }
      break;

    case 'ping':
      ws.send(
        JSON.stringify({
          type: 'pong',
          payload: {},
          timestamp: new Date().toISOString(),
        })
      );
      break;

    default:
      ws.send(
        JSON.stringify({
          type: 'error',
          payload: { message: `Unknown message type: ${message.type}` },
          timestamp: new Date().toISOString(),
        })
      );
  }
}

export function broadcastMessage(message: WebSocketMessage, channel?: string): void {
  if (!wss) return;

  const data = JSON.stringify(message);
  let sent = 0;

  clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    // If channel specified, only send to subscribed clients
    if (channel && !ws.subscriptions.has(channel) && !ws.subscriptions.has('global')) {
      return;
    }

    try {
      ws.send(data);
      sent++;
    } catch (error) {
      logger.debug('Failed to send to client', { clientId: ws.clientId });
    }
  });

  if (sent > 0) {
    logger.debug(`Broadcast ${message.type} to ${sent} clients`);
  }
}

export function broadcastToService(serviceId: string, message: WebSocketMessage): void {
  broadcastMessage(message, `service:${serviceId}`);
}

export function getConnectedClients(): number {
  return clients.size;
}

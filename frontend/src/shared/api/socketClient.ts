import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

function resolveWsUrl(): string | undefined {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured !== undefined) {
    const trimmed = configured.trim();
    // Si se configura como '/' o vacío explícito en Docker/Nginx, conecta al mismo origin
    if (trimmed === '' || trimmed === '/') {
      return undefined;
    }
    return trimmed;
  }
  return 'http://localhost:3000';
}

export function getSocket(): Socket {
  if (!socketInstance) {
    const wsUrl = resolveWsUrl();
    socketInstance = wsUrl
      ? io(wsUrl, {
          transports: ['websocket', 'polling'],
          autoConnect: true,
          reconnection: true,
        })
      : io({
          transports: ['websocket', 'polling'],
          autoConnect: true,
          reconnection: true,
        });
  }
  return socketInstance;
}

const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

const rooms = new Map();

wss.on('connection', (ws) => {
  ws.roomCode = null;
  ws.playerId = 'p_' + Math.random().toString(36).slice(2, 8);

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === 'join') {
      const code = String(data.room || '').trim().toUpperCase();
      if (!code) return;

      ws.roomCode = code;
      if (!rooms.has(code)) {
        rooms.set(code, new Set());
      }
      rooms.get(code).add(ws);

      ws.send(JSON.stringify({
        type: 'joined',
        room: code,
        id: ws.playerId
      }));

      broadcastToRoom(code, ws, {
        type: 'player_joined',
        id: ws.playerId,
        name: data.name || 'Friend',
        team: data.team || 'blue'
      });
      return;
    }

    if (ws.roomCode && ['state', 'shoot', 'ctf'].includes(data.type)) {
      broadcastToRoom(ws.roomCode, ws, {
        ...data,
        id: ws.playerId
      });
    }
  });

  ws.on('close', () => {
    const code = ws.roomCode;
    if (code && rooms.has(code)) {
      rooms.get(code).delete(ws);
      broadcastToRoom(code, ws, {
        type: 'player_left',
        id: ws.playerId
      });
      if (rooms.get(code).size === 0) {
        rooms.delete(code);
      }
    }
  });
});

function broadcastToRoom(code, sender, payload) {
  const peers = rooms.get(code);
  if (!peers) return;
  const msg = JSON.stringify(payload);
  for (const client of peers) {
    if (client !== sender && client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

console.log(`Server running on port ${PORT}`);
        

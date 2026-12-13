import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json({ limit: '2mb' }));

const PORT = 3000;

function hasValidGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

const blueprintSchema = {
  type: Type.OBJECT,
  properties: {
    theme: {
      type: Type.STRING,
      description:
        'Must be one of: neon_city, cosmic, emerald_island, volcano, arctic',
    },
    category: {
      type: Type.STRING,
      description: 'Must be one of: Parkur, Qaçış, Toplama, Arena',
    },
    aiSummary: {
      type: Type.STRING,
      description:
        'Short 1-2 sentence Azerbaijani summary describing the created 3D game.',
    },
    playerConfig: {
      type: Type.OBJECT,
      properties: {
        speed: { type: Type.NUMBER },
        jumpForce: { type: Type.NUMBER },
        gravity: { type: Type.NUMBER },
        maxLives: { type: Type.INTEGER },
        fallLimitY: { type: Type.NUMBER },
      },
      required: ['speed', 'jumpForce', 'gravity', 'maxLives', 'fallLimitY'],
    },
    winCondition: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          description: 'Must be one of: collect_all, reach_goal, collect_count',
        },
        targetCount: { type: Type.INTEGER },
      },
      required: ['type'],
    },
    spawn: {
      type: Type.ARRAY,
      items: { type: Type.NUMBER },
      description: '3 numbers [x, y, z] right above the starting platform.',
    },
    platforms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          position: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          size: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          color: { type: Type.STRING },
          style: { type: Type.STRING },
          moveAxis: { type: Type.STRING },
          moveRange: { type: Type.NUMBER },
          moveSpeed: { type: Type.NUMBER },
        },
        required: ['id', 'position', 'size', 'color'],
      },
    },
    collectibles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          position: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          kind: { type: Type.STRING },
          color: { type: Type.STRING },
          points: { type: Type.INTEGER },
        },
        required: ['id', 'position', 'kind', 'color', 'points'],
      },
    },
    hazards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          position: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          size: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          kind: { type: Type.STRING },
          color: { type: Type.STRING },
          spinSpeed: { type: Type.NUMBER },
          moveAxis: { type: Type.STRING },
          moveRange: { type: Type.NUMBER },
          moveSpeed: { type: Type.NUMBER },
        },
        required: ['id', 'position', 'size', 'kind', 'color'],
      },
    },
    bouncePads: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          position: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          size: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          boost: { type: Type.NUMBER },
          color: { type: Type.STRING },
        },
        required: ['id', 'position', 'size', 'boost', 'color'],
      },
    },
    decorations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          position: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          kind: { type: Type.STRING },
          color: { type: Type.STRING },
          scale: { type: Type.NUMBER },
        },
        required: ['id', 'position', 'kind', 'color'],
      },
    },
    goalPortal: {
      type: Type.OBJECT,
      properties: {
        position: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        color: { type: Type.STRING },
      },
      required: ['position', 'color'],
    },
  },
  required: [
    'theme',
    'category',
    'aiSummary',
    'playerConfig',
    'winCondition',
    'spawn',
    'platforms',
    'collectibles',
    'hazards',
    'bouncePads',
    'decorations',
  ],
};

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, geminiAvailable: hasValidGeminiKey() });
});

app.post('/api/ai/generate-game', async (req, res) => {
  const { prompt, currentBlueprint } = req.body as {
    prompt?: string;
    currentBlueprint?: unknown;
  };

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Oyun təsviri boş ola bilməz.' });
  }

  if (!hasValidGeminiKey()) {
    return res.json({
      source: 'local_fallback',
      reason: 'no_api_key',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `Sən Roblox tərzi 3D blok oyun səviyyəsi dizaynerisən.
İstifadəçinin Azərbaycan dilində yazdığı oyun istəyini tam oynanıla bilən 3D oyun xəritəsinə (JSON) çevir.
Qaydalar:
1. Bütün koordinatlar real və oynanıla bilən olmalıdır:
   - Başlanğıc platforması mütləq [0, 0, 0] ətrafında geniş olmalıdır (məsələn size: [8, 1.5, 8]).
   - "spawn" koordinatı başlanğıc platformasının üstündə olmalıdır (məsələn [0, 2.5, 0]).
   - Oyunçunun standart sürəti 8-12, tullanma gücü (jumpForce) 13-17, qravitasiya 32-38 arası olur. Ona görə platformalar arasındakı məsafə maksimum 4-7 vahid, hündürlük fərqi isə maksimum 2.5 vahid olsun (və ya daha yüksək yerlər üçün bouncePads qoy).
   - 7-14 arası platforma, 5-12 arası toplanacaq obyekt (collectibles: kind "crystal" | "coin" | "star"), 2-6 arası maneə/təhlükə (hazards: kind "lava" | "spinner" | "laser" | "spike"), 1-3 arası tramplin (bouncePads) və dekorasiya (decorations: kind "tree" | "pillar" | "crystal_spire" | "arch") yarat.
   - Rənglər hex formatında olmalıdır (məsələn "#ef4444", "#22c55e", "#3b82f6", "#f59e0b").
   - "theme" yalnız bunlardan biri ola bilər: "neon_city", "cosmic", "emerald_island", "volcano", "arctic".
   - "category" yalnız bunlardan biri ola bilər: "Parkur", "Qaçış", "Toplama", "Arena".
   - "winCondition.type": "collect_all" (bütün kristalları/sikkələri yığanda qalib gəl), "reach_goal" (portal/finişə çatanda qalib gəl — bu halda mütləq goalPortal təyin et), və ya "collect_count".
   - Əgər istifadəçiyə mövcud blueprint verilibsə, onun istədiyi dəyişiklikləri tətbiq edib yenilənmiş versiyanı qaytar.
   - "aiSummary" sahəsini Azərbaycan dilində yaz.`;

    const contents = currentBlueprint
      ? `Mövcud oyun xəritəsi:\n${JSON.stringify(currentBlueprint)}\n\nİstifadəçinin yeni əmri: ${prompt}`
      : `İstifadəçinin oyun istəyi: ${prompt}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: blueprintSchema,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return res.json({ source: 'local_fallback', reason: 'empty_response' });
    }

    const parsed = JSON.parse(rawText);
    return res.json({
      source: 'gemini',
      blueprint: parsed,
    });
  } catch (err) {
    console.error('Gemini game generation failed, falling back:', err);
    return res.json({
      source: 'local_fallback',
      reason: 'gemini_error',
    });
  }
});

interface ServerPresence {
  username: string;
  avatarConfig: unknown;
  status: 'menu' | 'studio' | 'playing' | 'offline';
  statusLabel: string;
  gameId?: string;
  gameTitle?: string;
  roomId?: string;
  gameSnapshot?: unknown;
  updatedAt: number;
}

interface ServerPlayerState {
  username: string;
  avatarConfig: unknown;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedNorm: number;
  grounded: boolean;
  score: number;
  reaction?: { text: string; at: number };
}

interface ServerRoom {
  roomId: string;
  game: unknown;
  players: Map<string, ServerPlayerState>;
  collectedIds: Set<string>;
  chat: Array<{ id: string; username: string; text: string; createdAt: number }>;
}

interface SocketMeta {
  usernameKey?: string;
  username?: string;
  roomId?: string;
}

function attachRealtimeServer(server: http.Server): void {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const presenceMap = new Map<string, ServerPresence>();
  const socketsByUser = new Map<string, Set<WebSocket>>();
  const rooms = new Map<string, ServerRoom>();
  const socketMeta = new WeakMap<WebSocket, SocketMeta>();

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastAll = (payload: unknown) => {
    const raw = JSON.stringify(payload);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    });
  };

  const broadcastRoom = (roomId: string, payload: unknown) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const raw = JSON.stringify(payload);
    room.players.forEach((_player, userKey) => {
      const sockets = socketsByUser.get(userKey);
      sockets?.forEach((sock) => {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(raw);
        }
      });
    });
  };

  const sendToUser = (username: string, payload: unknown) => {
    const key = username.trim().toLowerCase();
    const sockets = socketsByUser.get(key);
    sockets?.forEach((sock) => sendJson(sock, payload));
  };

  const broadcastPresenceList = () => {
    broadcastAll({
      type: 'presence:list',
      list: Array.from(presenceMap.values()),
    });
  };

  const removeFromRoom = (ws: WebSocket) => {
    const meta = socketMeta.get(ws);
    if (!meta?.roomId || !meta.usernameKey) return;
    const room = rooms.get(meta.roomId);
    if (room) {
      room.players.delete(meta.usernameKey);
      if (room.players.size === 0) {
        rooms.delete(meta.roomId);
      } else {
        broadcastRoom(meta.roomId, {
          type: 'room:players',
          roomId: meta.roomId,
          players: Array.from(room.players.values()),
        });
      }
    }
    meta.roomId = undefined;
  };

  wss.on('connection', (ws) => {
    socketMeta.set(ws, {});
    sendJson(ws, {
      type: 'presence:list',
      list: Array.from(presenceMap.values()),
    });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      const meta = socketMeta.get(ws) || {};

      if (type === 'presence:update') {
        const presence = msg.presence as ServerPresence | undefined;
        if (!presence?.username) return;
        const key = presence.username.trim().toLowerCase();

        if (meta.usernameKey && meta.usernameKey !== key) {
          socketsByUser.get(meta.usernameKey)?.delete(ws);
        }
        meta.usernameKey = key;
        meta.username = presence.username;
        socketMeta.set(ws, meta);

        if (!socketsByUser.has(key)) socketsByUser.set(key, new Set());
        socketsByUser.get(key)!.add(ws);

        presenceMap.set(key, { ...presence, updatedAt: Date.now() });
        broadcastPresenceList();
        return;
      }

      if (type === 'friend:request') {
        const request = msg.request as { toUsername?: string } | undefined;
        if (request?.toUsername) {
          sendToUser(request.toUsername, { type: 'friend:request', request });
        }
        return;
      }

      if (type === 'friend:accept') {
        const toUsername = String(msg.toUsername || '');
        const fromUser = msg.fromUser;
        if (toUsername && fromUser) {
          sendToUser(toUsername, { type: 'friend:accept', fromUser });
        }
        return;
      }

      if (type === 'invite:send') {
        const invite = msg.invite as { toUsername?: string } | undefined;
        if (invite?.toUsername) {
          sendToUser(invite.toUsername, { type: 'invite:received', invite });
        }
        return;
      }

      if (type === 'room:lookup') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const requestId = String(msg.requestId || '');
        const room = rooms.get(roomId);
        sendJson(ws, {
          type: 'room:lookup_result',
          requestId,
          roomId,
          game: room?.game ?? null,
        });
        return;
      }

      if (type === 'room:join') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const player = msg.player as ServerPlayerState | undefined;
        const game = msg.game;
        if (!roomId || !player?.username) return;

        if (meta.roomId && meta.roomId !== roomId) {
          removeFromRoom(ws);
        }

        const key = player.username.trim().toLowerCase();
        meta.usernameKey = key;
        meta.username = player.username;
        meta.roomId = roomId;
        socketMeta.set(ws, meta);
        if (!socketsByUser.has(key)) socketsByUser.set(key, new Set());
        socketsByUser.get(key)!.add(ws);

        let room = rooms.get(roomId);
        if (!room) {
          room = {
            roomId,
            game,
            players: new Map(),
            collectedIds: new Set(),
            chat: [],
          };
          rooms.set(roomId, room);
        } else if (!room.game && game) {
          room.game = game;
        }

        room.players.set(key, player);

        sendJson(ws, {
          type: 'room:state',
          roomId,
          game: room.game,
          players: Array.from(room.players.values()),
          collectedIds: Array.from(room.collectedIds),
          chat: room.chat.slice(-20),
        });

        broadcastRoom(roomId, {
          type: 'room:players',
          roomId,
          players: Array.from(room.players.values()),
        });
        return;
      }

      if (type === 'room:move') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const player = msg.player as ServerPlayerState | undefined;
        if (!roomId || !player?.username) return;
        const room = rooms.get(roomId);
        if (!room) return;
        const key = player.username.trim().toLowerCase();
        const existing = room.players.get(key);
        room.players.set(key, {
          ...player,
          reaction: existing?.reaction,
        });
        broadcastRoom(roomId, {
          type: 'room:players',
          roomId,
          players: Array.from(room.players.values()),
        });
        return;
      }

      if (type === 'room:collect') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const itemId = String(msg.itemId || '');
        const byUsername = String(msg.username || '');
        const room = rooms.get(roomId);
        if (!room || !itemId || room.collectedIds.has(itemId)) return;
        room.collectedIds.add(itemId);
        broadcastRoom(roomId, {
          type: 'room:collected',
          roomId,
          itemId,
          username: byUsername,
        });
        return;
      }

      if (type === 'room:reaction') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const username = String(msg.username || '');
        const text = String(msg.text || '').slice(0, 60);
        const room = rooms.get(roomId);
        if (!room || !username || !text) return;
        const key = username.trim().toLowerCase();
        const now = Date.now();
        const player = room.players.get(key);
        if (player) {
          player.reaction = { text, at: now };
        }
        const chatMsg = {
          id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
          username,
          text,
          createdAt: now,
        };
        room.chat.push(chatMsg);
        if (room.chat.length > 30) room.chat.shift();

        broadcastRoom(roomId, {
          type: 'room:reaction',
          roomId,
          message: chatMsg,
          players: Array.from(room.players.values()),
        });
        return;
      }

      if (type === 'room:leave') {
        removeFromRoom(ws);
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      removeFromRoom(ws);
      if (meta?.usernameKey) {
        const set = socketsByUser.get(meta.usernameKey);
        set?.delete(ws);
        if (!set || set.size === 0) {
          socketsByUser.delete(meta.usernameKey);
          const prev = presenceMap.get(meta.usernameKey);
          if (prev) {
            presenceMap.set(meta.usernameKey, {
              ...prev,
              status: 'offline',
              statusLabel: 'Oflayn',
              roomId: undefined,
              gameId: undefined,
              gameTitle: undefined,
              updatedAt: Date.now(),
            });
            broadcastPresenceList();
          }
        }
      }
    });
  });
}

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachRealtimeServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Poblox server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();

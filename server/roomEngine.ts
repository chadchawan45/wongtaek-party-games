import os from 'node:os';
import type { WebSocket } from 'ws';
import {
  CARD_RANKS,
  createStandardDeck,
  DEFAULT_OHANA_RULES,
  OHANA_DUEL_PROMPTS,
  OHANA_MINIGAME_TOPICS,
  OHANA_TEN_ACTIONS,
} from '../src/data/ohanaData.ts';
import { SPYFALL_LOCATIONS } from '../src/data/spyfallData.ts';
import { DEFAULT_TRUTH_OR_DARE } from '../src/data/truthOrDareData.ts';
import { DEFAULT_NEVER_PROMPTS } from '../src/data/neverHaveIEverData.ts';
import { MOST_LIKELY_PROMPTS } from '../src/data/mostLikelyData.ts';
import { TIME_BOMB_CATEGORIES } from '../src/data/timeBombData.ts';
import { DEFAULT_PUNISHMENT_SLICES, WHEEL_COLORS } from '../src/data/wheelData.ts';
import { createId, pickRandom, shuffleArray } from '../src/utils/shuffle.ts';
import {
  buildMostLikelyPool,
  buildNeverPool,
  buildTimeBombPool,
  buildTruthOrDarePool,
  mapAdminToMostLikely,
  mapAdminToNever,
  mapAdminToTimeBomb,
  mapAdminToTruthOrDare,
} from '../src/utils/promptQuota.ts';
import type { LiveRoomSummary } from '../src/types/admin.ts';
import { adminStore } from './adminStore.ts';
import type {
  CardRank,
  MostLikelyPrompt,
  NeverPrompt,
  OhanaCardRule,
  PlayingCard,
  SpyfallLocation,
  TruthOrDarePrompt,
  WheelSlice,
} from '../src/types/party.ts';
import type {
  BombSpeed,
  ClientMessage,
  RoomMember,
  RoomPublicState,
  ServerMessage,
  SpyfallSecretPayload,
} from '../src/types/room.ts';

interface InternalRoom {
  state: RoomPublicState;
  sockets: Map<string, WebSocket>; // memberId -> active WebSocket
  // Hidden server-only decks & secrets
  ohanaDeck: PlayingCard[];
  spyfallSecretLocation: SpyfallLocation | null;
  spyfallSecrets: Map<string, SpyfallSecretPayload>;
  todCustomPrompts: TruthOrDarePrompt[];
  todUsedIds: Set<string>;
  todCircleIdx: number;
  neverCustomPrompts: NeverPrompt[];
  neverDeck: NeverPrompt[];
  neverIdx: number;
  likelyDeck: MostLikelyPrompt[];
  likelyIdx: number;
  bombExplodeTimer: ReturnType<typeof setTimeout> | null;
  bombTickTimer: ReturnType<typeof setTimeout> | null;
  bombExplodeAt: number;
  bombDurationMs: number;
  wheelSpinTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

const BOMB_SPEED_RANGES: Record<BombSpeed, { minSec: number; maxSec: number }> = {
  short: { minSec: 12, maxSec: 24 },
  normal: { minSec: 20, maxSec: 40 },
  long: { minSec: 32, maxSec: 58 },
};

export function getLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const scored: { address: string; priority: number }[] = [];
  for (const [ifaceName, group] of Object.entries(nets)) {
    if (!group) continue;
    const lower = ifaceName.toLowerCase();
    for (const info of group) {
      if (info.family === 'IPv4' && !info.internal) {
        let priority = 50;
        if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('wlan') || lower === 'en0') {
          priority = 10;
        } else if (
          lower.includes('virtual') ||
          lower.includes('vbox') ||
          lower.includes('vmware') ||
          lower.includes('wsl') ||
          lower.includes('docker') ||
          info.address.startsWith('192.168.56.')
        ) {
          priority = 90;
        }
        scored.push({ address: info.address, priority });
      }
    }
  }
  scored.sort((a, b) => a.priority - b.priority);
  return scored.map((item) => item.address);
}

function cloneDefaultOhanaRules(): Record<CardRank, OhanaCardRule> {
  const out = {} as Record<CardRank, OhanaCardRule>;
  for (const rank of CARD_RANKS) {
    out[rank] = { ...DEFAULT_OHANA_RULES[rank] };
  }
  return out;
}

export class RoomEngine {
  private rooms = new Map<string, InternalRoom>();
  private socketMeta = new Map<WebSocket, { roomCode: string; memberId: string }>();
  private cleanupInterval: ReturnType<typeof setInterval>;

  constructor() {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [code, room] of this.rooms.entries()) {
        const anyConnected = room.state.members.some((m) => m.connected);
        if (!anyConnected && now - room.lastActivityAt > 1000 * 60 * 30) {
          this.clearRoomTimers(room);
          this.rooms.delete(code);
        }
      }
    }, 1000 * 60 * 5);
  }

  public destroy(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rooms.clear();
  }

  private getAllTruthOrDare(): TruthOrDarePrompt[] {
    return [...mapAdminToTruthOrDare(adminStore.getPrompts()), ...DEFAULT_TRUTH_OR_DARE];
  }

  private getAllNever(): NeverPrompt[] {
    return [...mapAdminToNever(adminStore.getPrompts()), ...DEFAULT_NEVER_PROMPTS];
  }

  private getAllMostLikely(): MostLikelyPrompt[] {
    return [...mapAdminToMostLikely(adminStore.getPrompts()), ...MOST_LIKELY_PROMPTS];
  }

  private getAllTimeBomb(): string[] {
    return [...mapAdminToTimeBomb(adminStore.getPrompts()), ...TIME_BOMB_CATEGORIES];
  }

  private getRoomQuota(isVip: boolean): { maxMembers: number; questionLimit: number } {
    const cfg = adminStore.getConfig();
    return {
      maxMembers: isVip ? cfg.vipMaxPlayers : cfg.freeMaxPlayers,
      questionLimit: isVip ? cfg.vipQuestionLimit : cfg.freeQuestionLimit,
    };
  }

  public getLiveRoomsSummary(): LiveRoomSummary[] {
    const out: LiveRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const host = room.state.members.find((m) => m.id === room.state.hostId);
      out.push({
        code: room.state.code,
        activeGame: room.state.activeGame,
        isVip: room.state.isVip,
        memberCount: room.state.members.length,
        connectedCount: room.state.members.filter((m) => m.connected).length,
        maxMembers: room.state.maxMembers,
        hostName: host?.name ?? room.state.members[0]?.name ?? 'ไม่ระบุ',
        lastActivityAt: room.lastActivityAt,
      });
    }
    return out.sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  }

  public closeRoomByAdmin(code: string): boolean {
    const room = this.rooms.get(code.trim());
    if (!room) return false;
    for (const sock of room.sockets.values()) {
      this.send(sock, { type: 'kicked', reason: 'ห้องนี้ถูกปิดโดยผู้ดูแลระบบ' });
      this.socketMeta.delete(sock);
    }
    room.sockets.clear();
    this.clearRoomTimers(room);
    this.rooms.delete(code.trim());
    return true;
  }

  public setRoomVipByAdmin(code: string, isVip: boolean): boolean {
    const room = this.rooms.get(code.trim());
    if (!room) return false;
    this.applyRoomVipState(room, isVip);
    return true;
  }

  public syncConfigToRooms(): void {
    for (const room of this.rooms.values()) {
      const { maxMembers, questionLimit } = this.getRoomQuota(room.state.isVip);
      room.state.maxMembers = maxMembers;
      room.state.questionLimit = questionLimit;
      room.state.truthOrDare.poolCount = this.getTodPool(room).length;
      this.broadcast(room);
    }
  }

  private applyRoomVipState(room: InternalRoom, nextVip: boolean): void {
    room.state.isVip = nextVip;
    const { maxMembers, questionLimit } = this.getRoomQuota(nextVip);
    room.state.maxMembers = maxMembers;
    room.state.questionLimit = questionLimit;
    room.state.truthOrDare.poolCount = this.getTodPool(room).length;

    if (nextVip) {
      const existingNeverIds = new Set(room.neverDeck.map((p) => p.id));
      const extraNever = shuffleArray(
        buildNeverPool(
          this.getAllNever(),
          room.neverCustomPrompts,
          room.state.neverHaveIEver.category,
          true,
          questionLimit
        ).filter((p) => !existingNeverIds.has(p.id))
      );
      room.neverDeck = [...room.neverDeck, ...extraNever];
      room.state.neverHaveIEver.totalCount = room.neverDeck.length;

      const existingLikelyIds = new Set(room.likelyDeck.map((p) => p.id));
      const extraLikely = shuffleArray(
        buildMostLikelyPool(
          this.getAllMostLikely(),
          room.state.mostLikely.category,
          true,
          questionLimit
        ).filter((p) => !existingLikelyIds.has(p.id))
      );
      room.likelyDeck = [...room.likelyDeck, ...extraLikely];
      room.state.mostLikely.totalCount = room.likelyDeck.length;
    } else {
      this.resetNeverDeck(room);
      const pool = buildMostLikelyPool(
        this.getAllMostLikely(),
        room.state.mostLikely.category,
        false,
        questionLimit
      );
      room.likelyDeck = shuffleArray(pool);
      room.likelyIdx = 0;
      room.state.mostLikely.currentPrompt = room.likelyDeck[0] ?? null;
      room.state.mostLikely.cardNumber = 1;
      room.state.mostLikely.totalCount = room.likelyDeck.length;
    }
    this.broadcast(room, nextVip ? 'room_vip_upgraded' : undefined);
  }

  public handleConnection(ws: WebSocket): void {
    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(String(raw)) as ClientMessage;
        this.handleMessage(ws, parsed);
      } catch {
        this.send(ws, { type: 'error', message: 'รูปแบบคำสั่งไม่ถูกต้อง' });
      }
    });

    ws.on('close', () => {
      this.handleDisconnect(ws);
    });
  }

  private send(ws: WebSocket | undefined, msg: ServerMessage): void {
    if (!ws || ws.readyState !== 1) return;
    ws.send(JSON.stringify(msg));
  }

  private broadcast(room: InternalRoom, event?: string): void {
    room.lastActivityAt = Date.now();
    const payload = JSON.stringify({
      type: 'room_state',
      state: room.state,
      event,
    } satisfies ServerMessage);

    for (const ws of room.sockets.values()) {
      if (ws.readyState === 1) {
        ws.send(payload);
      }
    }
  }

  private clearBombTimers(room: InternalRoom): void {
    if (room.bombExplodeTimer) {
      clearTimeout(room.bombExplodeTimer);
      room.bombExplodeTimer = null;
    }
    if (room.bombTickTimer) {
      clearTimeout(room.bombTickTimer);
      room.bombTickTimer = null;
    }
  }

  private clearRoomTimers(room: InternalRoom): void {
    this.clearBombTimers(room);
    if (room.wheelSpinTimer) {
      clearTimeout(room.wheelSpinTimer);
      room.wheelSpinTimer = null;
    }
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!this.rooms.has(code)) return code;
    }
    return String(Math.floor(10000 + Math.random() * 90000));
  }

  private createInitialRoom(code: string, host: RoomMember, isVip = false): InternalRoom {
    const { maxMembers, questionLimit } = this.getRoomQuota(isVip);
    const neverDeck = shuffleArray(
      buildNeverPool(this.getAllNever(), [], 'all', isVip, questionLimit)
    );
    const likelyDeck = shuffleArray(
      buildMostLikelyPool(this.getAllMostLikely(), 'all', isVip, questionLimit)
    );
    const initialTodPool = buildTruthOrDarePool(
      this.getAllTruthOrDare(),
      [],
      ['chill', 'party'],
      isVip,
      questionLimit
    );
    const initialBombPool = buildTimeBombPool(this.getAllTimeBomb(), isVip, questionLimit);

    const state: RoomPublicState = {
      code,
      hostId: host.id,
      isVip,
      maxMembers,
      questionLimit,
      members: [host],
      punishment: { preset: 'drink', customText: '' },
      noPointingRule: true,
      activeGame: 'lobby',
      ohana: {
        remainingCount: 52,
        currentCard: null,
        flipSeq: 0,
        turnIndex: 0,
        lastDrawerId: null,
        history: [],
        queenHolder: null,
        jackHolder: null,
        kingRules: [],
        kingsDrawn: 0,
        duelPrompt: pickRandom(OHANA_DUEL_PROMPTS),
        minigameTopic: pickRandom(OHANA_MINIGAME_TOPICS),
        tenAction: pickRandom(OHANA_TEN_ACTIONS),
        rules: cloneDefaultOhanaRules(),
      },
      spyfall: {
        phase: 'setup',
        packId: 'all',
        spyCount: 1,
        durationMinutes: 7,
        endsAt: null,
        pausedRemainingSec: null,
        firstQuestionerName: '',
        roundSeq: 0,
        reveal: null,
      },
      truthOrDare: {
        selectedLevels: ['chill', 'party'],
        turnMode: 'random',
        targetMemberId: host.id,
        activePrompt: null,
        promptSeq: 0,
        questionsPlayed: 0,
        lastOutcome: null,
        poolCount: initialTodPool.length,
      },
      neverHaveIEver: {
        category: 'all',
        currentPrompt: neverDeck[0] ?? null,
        cardNumber: 1,
        totalCount: neverDeck.length,
        responses: {},
      },
      mostLikely: {
        category: 'all',
        currentPrompt: likelyDeck[0] ?? null,
        cardNumber: 1,
        totalCount: likelyDeck.length,
        votes: {},
        revealed: false,
      },
      timeBomb: {
        speed: 'normal',
        phase: 'ready',
        category: pickRandom(initialBombPool),
        holderId: host.id,
        passes: 0,
        urgency: 0,
        explodedHolderId: null,
        roundSeq: 0,
      },
      partyWheel: {
        mode: 'punishment',
        customSlices: [
          { id: 'cw-1', label: 'หมดแก้ว 1 ที', color: WHEEL_COLORS[0] },
          { id: 'cw-2', label: 'เล่าความลับ', color: WHEEL_COLORS[1] },
          { id: 'cw-3', label: 'ร้องเพลง 1 ท่อน', color: WHEEL_COLORS[2] },
          { id: 'cw-4', label: 'รอดตัว!', color: WHEEL_COLORS[4] },
        ],
        spinSeq: 0,
        targetRotation: 0,
        winnerLabel: null,
        spinning: false,
      },
    };

    return {
      state,
      sockets: new Map(),
      ohanaDeck: shuffleArray(createStandardDeck()),
      spyfallSecretLocation: null,
      spyfallSecrets: new Map(),
      todCustomPrompts: [],
      todUsedIds: new Set(),
      todCircleIdx: 0,
      neverCustomPrompts: [],
      neverDeck,
      neverIdx: 0,
      likelyDeck,
      likelyIdx: 0,
      bombExplodeTimer: null,
      bombTickTimer: null,
      bombExplodeAt: 0,
      bombDurationMs: 30000,
      wheelSpinTimer: null,
      lastActivityAt: Date.now(),
    };
  }

  private getActiveRoomAndMember(ws: WebSocket): { room: InternalRoom; memberId: string } | null {
    const meta = this.socketMeta.get(ws);
    if (!meta) return null;
    const room = this.rooms.get(meta.roomCode);
    if (!room) return null;
    return { room, memberId: meta.memberId };
  }

  private handleDisconnect(ws: WebSocket): void {
    const meta = this.socketMeta.get(ws);
    if (!meta) return;
    this.socketMeta.delete(ws);

    const room = this.rooms.get(meta.roomCode);
    if (!room) return;

    if (room.sockets.get(meta.memberId) === ws) {
      room.sockets.delete(meta.memberId);
      const member = room.state.members.find((m) => m.id === meta.memberId);
      if (member) {
        member.connected = false;
      }
      // Migrate host if host disconnected and another member is connected
      if (room.state.hostId === meta.memberId) {
        const nextHost = room.state.members.find((m) => m.connected && m.id !== meta.memberId);
        if (nextHost) {
          room.state.hostId = nextHost.id;
        }
      }
      this.broadcast(room, 'member_disconnected');
    }
  }

  private removeMemberFromRoom(room: InternalRoom, memberId: string): void {
    const sock = room.sockets.get(memberId);
    if (sock) {
      this.socketMeta.delete(sock);
      room.sockets.delete(memberId);
    }
    room.state.members = room.state.members.filter((m) => m.id !== memberId);

    if (room.state.members.length === 0) {
      this.clearRoomTimers(room);
      this.rooms.delete(room.state.code);
      return;
    }

    if (room.state.hostId === memberId) {
      const nextHost =
        room.state.members.find((m) => m.connected) ?? room.state.members[0];
      room.state.hostId = nextHost.id;
    }

    if (room.state.ohana.turnIndex >= room.state.members.length) {
      room.state.ohana.turnIndex = 0;
    }

    this.broadcast(room, 'member_left');
  }

  private handleMessage(ws: WebSocket, msg: ClientMessage): void {
    // ==================== SESSION LIFECYCLE ====================
    if (msg.type === 'create_room') {
      const name = msg.name.trim().slice(0, 24);
      if (!name) {
        this.send(ws, { type: 'error', message: 'กรุณาพิมพ์ชื่อเล่นก่อนสร้างห้อง' });
        return;
      }
      const code = this.generateRoomCode();
      const host: RoomMember = {
        id: createId('m'),
        name,
        avatar: msg.avatar || 'crown',
        penalties: 0,
        connected: true,
      };
      const room = this.createInitialRoom(code, host, Boolean(msg.isVip));
      room.sockets.set(host.id, ws);
      this.rooms.set(code, room);
      this.socketMeta.set(ws, { roomCode: code, memberId: host.id });
      this.send(ws, { type: 'session_joined', memberId: host.id, state: room.state });
      return;
    }

    if (msg.type === 'join_room') {
      const code = msg.code.trim();
      const name = msg.name.trim().slice(0, 24);
      if (!code || !name) {
        this.send(ws, { type: 'error', message: 'กรุณาใส่เลขห้อง 4 หลักและชื่อเล่นให้ครบ' });
        return;
      }
      const room = this.rooms.get(code);
      if (!room) {
        this.send(ws, { type: 'error', message: `ไม่พบห้องหมายเลข ${code} ลองเช็กเลขห้องอีกครั้งนะ` });
        return;
      }
      if (room.state.members.length >= room.state.maxMembers) {
        const cfg = adminStore.getConfig();
        this.send(ws, {
          type: 'error',
          message: room.state.isVip
            ? `ห้องนี้เต็มแล้ว (สูงสุด ${room.state.maxMembers} คน)`
            : `ห้องฟรีรองรับสูงสุด ${room.state.maxMembers} คน (ให้หัวห้องปลดล็อก VIP เพื่อเพิ่มได้ถึง ${cfg.vipMaxPlayers} คน)`,
        });
        return;
      }
      const member: RoomMember = {
        id: createId('m'),
        name,
        avatar: msg.avatar || 'cat',
        penalties: 0,
        connected: true,
      };
      room.state.members.push(member);
      room.sockets.set(member.id, ws);
      this.socketMeta.set(ws, { roomCode: code, memberId: member.id });
      this.send(ws, { type: 'session_joined', memberId: member.id, state: room.state });
      this.broadcast(room, 'member_joined');
      return;
    }

    if (msg.type === 'reconnect_room') {
      const room = this.rooms.get(msg.code.trim());
      if (!room) {
        this.send(ws, { type: 'error', message: 'ห้องเดิมปิดไปแล้ว' });
        return;
      }
      const member = room.state.members.find((m) => m.id === msg.memberId);
      if (!member) {
        this.send(ws, { type: 'error', message: 'ไม่พบชื่อผู้เล่นเดิมในห้องนี้' });
        return;
      }
      member.connected = true;
      room.sockets.set(member.id, ws);
      this.socketMeta.set(ws, { roomCode: room.state.code, memberId: member.id });
      // If no connected host, reclaim host
      const currentHost = room.state.members.find((m) => m.id === room.state.hostId);
      if (!currentHost || !currentHost.connected) {
        room.state.hostId = member.id;
      }
      this.send(ws, { type: 'session_joined', memberId: member.id, state: room.state });
      // Resend Spyfall secret if a round is active
      if (room.state.spyfall.phase === 'play') {
        const secret = room.spyfallSecrets.get(member.id) ?? null;
        this.send(ws, { type: 'spyfall_secret', secret });
      }
      this.broadcast(room, 'member_reconnected');
      return;
    }

    const ctx = this.getActiveRoomAndMember(ws);
    if (!ctx) {
      this.send(ws, { type: 'error', message: 'ยังไม่ได้เข้าร่วมห้อง กรุณาเข้าห้องใหม่' });
      return;
    }
    const { room, memberId } = ctx;
    const isHost = room.state.hostId === memberId;
    const actor = room.state.members.find((m) => m.id === memberId);

    switch (msg.type) {
      case 'leave_room': {
        this.removeMemberFromRoom(room, memberId);
        return;
      }

      case 'upgrade_room_vip': {
        if (!room.state.isVip) {
          this.applyRoomVipState(room, true);
        }
        return;
      }

      case 'kick_member': {
        if (!isHost || msg.targetMemberId === memberId) return;
        const targetSock = room.sockets.get(msg.targetMemberId);
        this.send(targetSock, { type: 'kicked', reason: 'หัวห้องนำคุณออกจากห้องแล้ว' });
        this.removeMemberFromRoom(room, msg.targetMemberId);
        return;
      }

      case 'select_game': {
        if (!isHost) return;
        this.clearBombTimers(room);
        if (room.state.timeBomb.phase === 'running') {
          room.state.timeBomb.phase = 'ready';
        }
        room.state.activeGame = msg.game;
        // Initialize target player cleanly when entering games
        if (msg.game === 'truth-or-dare' && !room.state.truthOrDare.targetMemberId) {
          room.state.truthOrDare.targetMemberId = room.state.members[0]?.id ?? null;
        }
        if (msg.game === 'time-bomb' && !room.state.timeBomb.holderId) {
          room.state.timeBomb.holderId = room.state.members[0]?.id ?? null;
        }
        this.broadcast(room, 'game_changed');
        return;
      }

      case 'update_punishment': {
        room.state.punishment = {
          preset: msg.preset,
          customText: msg.customText ?? room.state.punishment.customText,
        };
        this.broadcast(room, 'punishment_updated');
        return;
      }

      case 'toggle_no_pointing': {
        room.state.noPointingRule = !room.state.noPointingRule;
        this.broadcast(room, 'rules_updated');
        return;
      }

      case 'add_penalty': {
        const target = room.state.members.find((m) => m.id === msg.targetMemberId);
        if (!target) return;
        target.penalties = Math.max(0, target.penalties + (msg.amount ?? 1));
        this.broadcast(room, 'penalty_added');
        return;
      }

      case 'reset_penalties': {
        if (!isHost) return;
        for (const m of room.state.members) {
          m.penalties = 0;
        }
        this.broadcast(room, 'penalties_reset');
        return;
      }

      // ==================== OHANA CARD GAME ====================
      case 'ohana_draw': {
        const memberCount = room.state.members.length;
        if (memberCount === 0 || room.ohanaDeck.length === 0) return;
        const turnIdx = room.state.ohana.turnIndex % memberCount;
        const expectedDrawer = room.state.members[turnIdx];
        // Allow current turn player OR host override (in case someone AFK)
        if (!isHost && expectedDrawer?.id !== memberId) return;

        const drawn = room.ohanaDeck.shift()!;
        const drawer = expectedDrawer ?? actor ?? room.state.members[0];

        room.state.ohana.remainingCount = room.ohanaDeck.length;
        room.state.ohana.currentCard = drawn;
        room.state.ohana.flipSeq += 1;
        room.state.ohana.lastDrawerId = drawer.id;
        room.state.ohana.turnIndex = (turnIdx + 1) % memberCount;
        room.state.ohana.history = [
          { card: drawn, playerName: drawer.name },
          ...room.state.ohana.history.slice(0, 51),
        ];

        if (drawn.rank === '7') {
          room.state.ohana.duelPrompt = pickRandom(OHANA_DUEL_PROMPTS, room.state.ohana.duelPrompt);
        } else if (drawn.rank === '9') {
          room.state.ohana.minigameTopic = pickRandom(
            OHANA_MINIGAME_TOPICS,
            room.state.ohana.minigameTopic
          );
        } else if (drawn.rank === '10') {
          room.state.ohana.tenAction = pickRandom(OHANA_TEN_ACTIONS, room.state.ohana.tenAction);
        } else if (drawn.rank === 'Q') {
          room.state.ohana.queenHolder = drawer.name;
        } else if (drawn.rank === 'J') {
          room.state.ohana.jackHolder = drawer.name;
        } else if (drawn.rank === 'K') {
          room.state.ohana.kingsDrawn += 1;
        }

        this.broadcast(room, 'ohana_card_drawn');
        return;
      }

      case 'ohana_shuffle': {
        if (!isHost && room.ohanaDeck.length > 0) return;
        room.ohanaDeck = shuffleArray(createStandardDeck());
        room.state.ohana.remainingCount = 52;
        room.state.ohana.currentCard = null;
        room.state.ohana.lastDrawerId = null;
        room.state.ohana.history = [];
        room.state.ohana.queenHolder = null;
        room.state.ohana.jackHolder = null;
        room.state.ohana.kingRules = [];
        room.state.ohana.kingsDrawn = 0;
        room.state.ohana.flipSeq += 1;
        this.broadcast(room, 'ohana_shuffled');
        return;
      }

      case 'ohana_roll_helper': {
        if (msg.helper === 'duel') {
          room.state.ohana.duelPrompt = pickRandom(OHANA_DUEL_PROMPTS, room.state.ohana.duelPrompt);
        } else if (msg.helper === 'minigame') {
          room.state.ohana.minigameTopic = pickRandom(
            OHANA_MINIGAME_TOPICS,
            room.state.ohana.minigameTopic
          );
        } else {
          room.state.ohana.tenAction = pickRandom(OHANA_TEN_ACTIONS, room.state.ohana.tenAction);
        }
        this.broadcast(room, 'ohana_helper_rolled');
        return;
      }

      case 'ohana_add_king_rule': {
        const text = msg.text.trim().slice(0, 120);
        if (!text) return;
        room.state.ohana.kingRules = [
          { id: createId('kr'), text, author: actor?.name ?? 'ราชา' },
          ...room.state.ohana.kingRules,
        ];
        this.broadcast(room, 'ohana_king_rule_added');
        return;
      }

      case 'ohana_remove_king_rule': {
        room.state.ohana.kingRules = room.state.ohana.kingRules.filter(
          (r) => r.id !== msg.ruleId
        );
        this.broadcast(room);
        return;
      }

      case 'ohana_update_rule': {
        const existing = room.state.ohana.rules[msg.rank];
        if (!existing) return;
        room.state.ohana.rules[msg.rank] = {
          ...existing,
          title: msg.title.trim() || existing.title,
          description: msg.description.trim() || existing.description,
        };
        this.broadcast(room);
        return;
      }

      case 'ohana_reset_rules': {
        room.state.ohana.rules = cloneDefaultOhanaRules();
        this.broadcast(room);
        return;
      }

      // ==================== SPYFALL (TRUE PRIVATE PHONES) ====================
      case 'spyfall_config': {
        if (!isHost) return;
        if (msg.packId) room.state.spyfall.packId = msg.packId;
        if (msg.spyCount) room.state.spyfall.spyCount = msg.spyCount;
        if (msg.durationMinutes) room.state.spyfall.durationMinutes = msg.durationMinutes;
        this.broadcast(room);
        return;
      }

      case 'spyfall_start': {
        if (!isHost) return;
        if (room.state.members.length < 3) {
          this.send(ws, { type: 'error', message: 'สายลับในวงต้องมีผู้เล่นในห้องอย่างน้อย 3 คน' });
          return;
        }
        const pool =
          room.state.spyfall.packId === 'all'
            ? SPYFALL_LOCATIONS
            : SPYFALL_LOCATIONS.filter((l) => l.pack === room.state.spyfall.packId);
        const location = pickRandom(pool);
        const effectiveSpies = room.state.members.length >= 6 ? room.state.spyfall.spyCount : 1;
        const shuffledIdx = shuffleArray(room.state.members.map((_, idx) => idx));
        const spyIndices = new Set(shuffledIdx.slice(0, effectiveSpies));
        const shuffledRoles = shuffleArray(location.roles);

        room.spyfallSecretLocation = location;
        room.spyfallSecrets.clear();
        const nextRoundSeq = room.state.spyfall.roundSeq + 1;
        let roleCursor = 0;

        room.state.members.forEach((m, idx) => {
          const isSpy = spyIndices.has(idx);
          const secret: SpyfallSecretPayload = {
            roundSeq: nextRoundSeq,
            isSpy,
            location: isSpy ? null : location,
            roleTitle: isSpy ? 'สายลับ (SPY)' : shuffledRoles[roleCursor++ % shuffledRoles.length],
          };
          room.spyfallSecrets.set(m.id, secret);
          this.send(room.sockets.get(m.id), { type: 'spyfall_secret', secret });
        });

        const starter = pickRandom(room.state.members);
        room.state.spyfall.phase = 'play';
        room.state.spyfall.roundSeq = nextRoundSeq;
        room.state.spyfall.firstQuestionerName = starter.name;
        room.state.spyfall.endsAt = Date.now() + room.state.spyfall.durationMinutes * 60 * 1000;
        room.state.spyfall.pausedRemainingSec = null;
        room.state.spyfall.reveal = null;

        this.broadcast(room, 'spyfall_started');
        return;
      }

      case 'spyfall_toggle_pause': {
        if (!isHost || room.state.spyfall.phase !== 'play') return;
        if (room.state.spyfall.pausedRemainingSec !== null) {
          room.state.spyfall.endsAt = Date.now() + room.state.spyfall.pausedRemainingSec * 1000;
          room.state.spyfall.pausedRemainingSec = null;
        } else if (room.state.spyfall.endsAt !== null) {
          room.state.spyfall.pausedRemainingSec = Math.max(
            0,
            Math.ceil((room.state.spyfall.endsAt - Date.now()) / 1000)
          );
          room.state.spyfall.endsAt = null;
        }
        this.broadcast(room);
        return;
      }

      case 'spyfall_add_minute': {
        if (!isHost || room.state.spyfall.phase !== 'play') return;
        if (room.state.spyfall.pausedRemainingSec !== null) {
          room.state.spyfall.pausedRemainingSec += 60;
        } else if (room.state.spyfall.endsAt !== null) {
          room.state.spyfall.endsAt = Math.max(Date.now(), room.state.spyfall.endsAt) + 60_000;
        }
        this.broadcast(room);
        return;
      }

      case 'spyfall_spy_guess': {
        if (room.state.spyfall.phase !== 'play' || !room.spyfallSecretLocation) return;
        const secret = room.spyfallSecrets.get(memberId);
        if (!isHost && !secret?.isSpy) return;
        this.revealSpyfall(room, msg.locationId);
        return;
      }

      case 'spyfall_reveal': {
        if (!isHost || room.state.spyfall.phase !== 'play') return;
        this.revealSpyfall(room, null);
        return;
      }

      case 'spyfall_back_setup': {
        if (!isHost) return;
        room.state.spyfall.phase = 'setup';
        room.state.spyfall.endsAt = null;
        room.state.spyfall.pausedRemainingSec = null;
        room.state.spyfall.reveal = null;
        this.broadcast(room);
        return;
      }

      // ==================== TRUTH OR DARE ====================
      case 'tod_toggle_level': {
        if (!isHost) return;
        const lvls = room.state.truthOrDare.selectedLevels;
        if (lvls.includes(msg.level)) {
          if (lvls.length > 1) {
            room.state.truthOrDare.selectedLevels = lvls.filter((l) => l !== msg.level);
          }
        } else {
          room.state.truthOrDare.selectedLevels = [...lvls, msg.level];
        }
        room.state.truthOrDare.poolCount = this.getTodPool(room).length;
        this.broadcast(room);
        return;
      }

      case 'tod_set_turn_mode': {
        if (!isHost) return;
        room.state.truthOrDare.turnMode = msg.turnMode;
        this.broadcast(room);
        return;
      }

      case 'tod_next_player': {
        this.advanceTodPlayer(room);
        this.broadcast(room, 'tod_player_picked');
        return;
      }

      case 'tod_choose': {
        const targetId = room.state.truthOrDare.targetMemberId;
        if (!isHost && targetId && targetId !== memberId) return;
        if (room.state.truthOrDare.questionsPlayed >= room.state.questionLimit) return;
        const chosenType =
          msg.choice === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : msg.choice;
        const matching = this.getTodPool(room).filter((p) => p.type === chosenType);
        let candidates = matching.filter((p) => !room.todUsedIds.has(p.id));
        if (candidates.length === 0) {
          candidates = matching;
          room.todUsedIds.clear();
        }
        if (candidates.length === 0) return;
        const picked = pickRandom(candidates, room.state.truthOrDare.activePrompt ?? undefined);
        room.todUsedIds.add(picked.id);
        room.state.truthOrDare.activePrompt = picked;
        room.state.truthOrDare.promptSeq += 1;
        room.state.truthOrDare.questionsPlayed += 1;
        room.state.truthOrDare.lastOutcome = null;
        this.broadcast(room, 'tod_prompt_drawn');
        return;
      }

      case 'tod_reset_round': {
        if (!isHost) return;
        room.todUsedIds.clear();
        room.state.truthOrDare.questionsPlayed = 0;
        room.state.truthOrDare.activePrompt = null;
        room.state.truthOrDare.lastOutcome = null;
        this.broadcast(room, 'tod_round_reset');
        return;
      }

      case 'tod_complete': {
        const target = room.state.members.find(
          (m) => m.id === room.state.truthOrDare.targetMemberId
        );
        if (!isHost && target && target.id !== memberId) return;
        if (target && !msg.accepted) {
          target.penalties += 1;
        }
        room.state.truthOrDare.lastOutcome = target
          ? { playerName: target.name, accepted: msg.accepted }
          : null;
        this.advanceTodPlayer(room);
        this.broadcast(room, msg.accepted ? 'tod_accepted' : 'penalty_added');
        return;
      }

      case 'tod_add_custom': {
        if (!room.state.isVip) return;
        const text = msg.text.trim().slice(0, 200);
        if (!text) return;
        room.todCustomPrompts.unshift({
          id: createId('tod'),
          type: msg.promptType,
          level: msg.level,
          text,
          isCustom: true,
        });
        room.state.truthOrDare.poolCount = this.getTodPool(room).length;
        this.broadcast(room, 'custom_prompt_added');
        return;
      }

      // ==================== NEVER HAVE I EVER ====================
      case 'never_set_category': {
        if (!isHost) return;
        room.state.neverHaveIEver.category = msg.category;
        this.resetNeverDeck(room);
        this.broadcast(room);
        return;
      }

      case 'never_shuffle': {
        if (!isHost) return;
        this.resetNeverDeck(room);
        this.broadcast(room, 'never_shuffled');
        return;
      }

      case 'never_next': {
        if (!isHost) return;
        const maxCount = Math.min(room.neverDeck.length, room.state.questionLimit);
        if (room.neverIdx + 1 < maxCount) {
          room.neverIdx += 1;
        } else {
          this.resetNeverDeck(room);
        }
        room.state.neverHaveIEver.currentPrompt = room.neverDeck[room.neverIdx] ?? null;
        room.state.neverHaveIEver.cardNumber = room.neverIdx + 1;
        room.state.neverHaveIEver.totalCount = Math.min(
          room.neverDeck.length,
          room.state.questionLimit
        );
        room.state.neverHaveIEver.responses = {};
        this.broadcast(room, 'never_next_card');
        return;
      }

      case 'never_respond': {
        const prev = room.state.neverHaveIEver.responses[memberId];
        room.state.neverHaveIEver.responses[memberId] = msg.answer;
        if (actor && msg.answer === 'did' && prev !== 'did') {
          actor.penalties += 1;
        } else if (actor && msg.answer === 'never' && prev === 'did') {
          actor.penalties = Math.max(0, actor.penalties - 1);
        }
        this.broadcast(room, msg.answer === 'did' ? 'penalty_added' : undefined);
        return;
      }

      case 'never_add_custom': {
        if (!room.state.isVip) return;
        const raw = msg.text.trim().slice(0, 200);
        if (!raw) return;
        const text = raw.startsWith('ฉันไม่เคย') ? raw : `ฉันไม่เคย... ${raw}`;
        const item: NeverPrompt = {
          id: createId('nh'),
          category: msg.category,
          text,
          isCustom: true,
        };
        room.neverCustomPrompts.unshift(item);
        room.neverDeck.splice(room.neverIdx + 1, 0, item);
        room.state.neverHaveIEver.totalCount = Math.min(
          room.neverDeck.length,
          room.state.questionLimit
        );
        this.broadcast(room, 'custom_prompt_added');
        return;
      }

      // ==================== MOST LIKELY (SECRET LIVE VOTE) ====================
      case 'likely_set_category': {
        if (!isHost) return;
        room.state.mostLikely.category = msg.category;
        const pool = buildMostLikelyPool(
          this.getAllMostLikely(),
          msg.category,
          room.state.isVip,
          room.state.questionLimit
        );
        room.likelyDeck = shuffleArray(pool);
        room.likelyIdx = 0;
        room.state.mostLikely.currentPrompt = room.likelyDeck[0] ?? null;
        room.state.mostLikely.cardNumber = 1;
        room.state.mostLikely.totalCount = room.likelyDeck.length;
        room.state.mostLikely.votes = {};
        room.state.mostLikely.revealed = false;
        this.broadcast(room);
        return;
      }

      case 'likely_vote': {
        if (room.state.mostLikely.revealed) return;
        const targetExists = room.state.members.some((m) => m.id === msg.targetMemberId);
        if (!targetExists) return;
        room.state.mostLikely.votes[memberId] = msg.targetMemberId;

        // Auto-reveal if every connected member has voted
        const connectedIds = room.state.members.filter((m) => m.connected).map((m) => m.id);
        const allVoted =
          connectedIds.length > 0 &&
          connectedIds.every((id) => Boolean(room.state.mostLikely.votes[id]));
        if (allVoted) {
          this.revealMostLikely(room);
          return;
        }
        this.broadcast(room, 'likely_voted');
        return;
      }

      case 'likely_reveal': {
        if (!isHost || room.state.mostLikely.revealed) return;
        this.revealMostLikely(room);
        return;
      }

      case 'likely_next': {
        if (!isHost) return;
        if (room.likelyIdx + 1 < room.likelyDeck.length) {
          room.likelyIdx += 1;
        } else {
          const pool = buildMostLikelyPool(
            this.getAllMostLikely(),
            room.state.mostLikely.category,
            room.state.isVip,
            room.state.questionLimit
          );
          room.likelyDeck = shuffleArray(pool);
          room.likelyIdx = 0;
        }
        room.state.mostLikely.currentPrompt = room.likelyDeck[room.likelyIdx] ?? null;
        room.state.mostLikely.cardNumber = room.likelyIdx + 1;
        room.state.mostLikely.totalCount = room.likelyDeck.length;
        room.state.mostLikely.votes = {};
        room.state.mostLikely.revealed = false;
        this.broadcast(room, 'likely_next_card');
        return;
      }

      // ==================== TIME BOMB (PHONE-TO-PHONE HOT POTATO) ====================
      case 'bomb_set_speed': {
        if (!isHost || room.state.timeBomb.phase === 'running') return;
        room.state.timeBomb.speed = msg.speed;
        this.broadcast(room);
        return;
      }

      case 'bomb_new_category': {
        if (room.state.timeBomb.phase === 'running') return;
        room.state.timeBomb.category = pickRandom(
          buildTimeBombPool(this.getAllTimeBomb(), room.state.isVip, room.state.questionLimit),
          room.state.timeBomb.category
        );
        this.broadcast(room);
        return;
      }

      case 'bomb_start': {
        if (!isHost || room.state.members.length === 0) return;
        this.clearBombTimers(room);
        const range = BOMB_SPEED_RANGES[room.state.timeBomb.speed];
        const durationMs = Math.round(
          (range.minSec + Math.random() * (range.maxSec - range.minSec)) * 1000
        );
        room.bombDurationMs = durationMs;
        room.bombExplodeAt = Date.now() + durationMs;

        const connected = room.state.members.filter((m) => m.connected);
        const starter = pickRandom(connected.length > 0 ? connected : room.state.members);

        room.state.timeBomb.phase = 'running';
        room.state.timeBomb.holderId = starter.id;
        room.state.timeBomb.explodedHolderId = null;
        room.state.timeBomb.passes = 0;
        room.state.timeBomb.urgency = 0;
        room.state.timeBomb.roundSeq += 1;

        this.broadcast(room, 'bomb_started');

        const scheduleTick = () => {
          if (room.state.timeBomb.phase !== 'running') return;
          const remaining = room.bombExplodeAt - Date.now();
          if (remaining <= 0) {
            this.explodeBomb(room);
            return;
          }
          const urgency = Math.min(1, Math.max(0, 1 - remaining / room.bombDurationMs));
          room.state.timeBomb.urgency = Number(urgency.toFixed(2));
          const tickMsg = JSON.stringify({
            type: 'bomb_tick',
            urgency: room.state.timeBomb.urgency,
            holderId: room.state.timeBomb.holderId,
          } satisfies ServerMessage);
          for (const sock of room.sockets.values()) {
            if (sock.readyState === 1) sock.send(tickMsg);
          }
          const nextDelay = Math.max(240, Math.round(850 - urgency * 610));
          room.bombTickTimer = setTimeout(scheduleTick, Math.min(nextDelay, remaining));
        };

        room.bombExplodeTimer = setTimeout(() => this.explodeBomb(room), durationMs);
        scheduleTick();
        return;
      }

      case 'bomb_pass': {
        if (room.state.timeBomb.phase !== 'running') return;
        if (!isHost && room.state.timeBomb.holderId !== memberId) return;
        const members = room.state.members;
        if (members.length === 0) return;
        const curIdx = members.findIndex((m) => m.id === room.state.timeBomb.holderId);
        // Move to next connected player in circle order
        let nextMember = members[(curIdx + 1) % members.length];
        for (let step = 1; step <= members.length; step++) {
          const candidate = members[(curIdx + step) % members.length];
          if (candidate.connected) {
            nextMember = candidate;
            break;
          }
        }
        room.state.timeBomb.holderId = nextMember.id;
        room.state.timeBomb.passes += 1;
        this.broadcast(room, 'bomb_passed');
        return;
      }

      case 'bomb_reset': {
        if (!isHost) return;
        this.clearBombTimers(room);
        room.state.timeBomb.phase = 'ready';
        room.state.timeBomb.passes = 0;
        room.state.timeBomb.urgency = 0;
        room.state.timeBomb.explodedHolderId = null;
        room.state.timeBomb.category = pickRandom(
          buildTimeBombPool(this.getAllTimeBomb(), room.state.isVip, room.state.questionLimit),
          room.state.timeBomb.category
        );
        this.broadcast(room);
        return;
      }

      // ==================== PARTY WHEEL (SYNCED SPIN) ====================
      case 'wheel_set_mode': {
        if (!isHost || room.state.partyWheel.spinning) return;
        room.state.partyWheel.mode = msg.mode;
        room.state.partyWheel.winnerLabel = null;
        this.broadcast(room);
        return;
      }

      case 'wheel_add_slice': {
        if (room.state.partyWheel.spinning) return;
        const label = msg.label.trim().slice(0, 28);
        if (!label || room.state.partyWheel.customSlices.length >= 14) return;
        room.state.partyWheel.customSlices.push({
          id: createId('sl'),
          label,
          color: WHEEL_COLORS[room.state.partyWheel.customSlices.length % WHEEL_COLORS.length],
        });
        this.broadcast(room);
        return;
      }

      case 'wheel_remove_slice': {
        if (room.state.partyWheel.spinning || room.state.partyWheel.customSlices.length <= 2) {
          return;
        }
        room.state.partyWheel.customSlices = room.state.partyWheel.customSlices.filter(
          (s) => s.id !== msg.sliceId
        );
        this.broadcast(room);
        return;
      }

      case 'wheel_spin': {
        if (room.state.partyWheel.spinning) return;
        const slices = this.getActiveWheelSlices(room);
        if (slices.length < 2) return;

        const sliceAngle = (Math.PI * 2) / slices.length;
        const startRot = room.state.partyWheel.targetRotation;
        const extra = (5 + Math.random() * 3) * Math.PI * 2;
        const nextRot = startRot + extra;
        const normalized = ((Math.PI * 2 - (nextRot % (Math.PI * 2))) + Math.PI * 2) % (Math.PI * 2);
        const winnerIdx = Math.floor(normalized / sliceAngle) % slices.length;
        const winner = slices[winnerIdx];

        room.state.partyWheel.spinning = true;
        room.state.partyWheel.spinSeq += 1;
        room.state.partyWheel.targetRotation = nextRot;
        room.state.partyWheel.winnerLabel = null;
        this.broadcast(room, 'wheel_spun');

        if (room.wheelSpinTimer) clearTimeout(room.wheelSpinTimer);
        room.wheelSpinTimer = setTimeout(() => {
          room.state.partyWheel.spinning = false;
          room.state.partyWheel.winnerLabel = winner.label;
          this.broadcast(room, 'wheel_landed');
        }, 4250);
        return;
      }
    }
  }

  private revealSpyfall(room: InternalRoom, spyGuessedLocationId: string | null): void {
    const location = room.spyfallSecretLocation;
    if (!location) return;
    const assignments = room.state.members.map((m) => {
      const s = room.spyfallSecrets.get(m.id);
      return {
        memberId: m.id,
        name: m.name,
        avatar: m.avatar,
        isSpy: Boolean(s?.isSpy),
        roleTitle: s?.roleTitle ?? 'ผู้ร่วมวง',
      };
    });

    room.state.spyfall.phase = 'reveal';
    room.state.spyfall.endsAt = null;
    room.state.spyfall.pausedRemainingSec = null;
    room.state.spyfall.reveal = {
      location,
      assignments,
      spyGuessedLocationId,
      spyGuessedCorrectly:
        spyGuessedLocationId !== null ? spyGuessedLocationId === location.id : null,
    };
    this.broadcast(room, 'spyfall_revealed');
  }

  private getTodPool(room: InternalRoom): TruthOrDarePrompt[] {
    return buildTruthOrDarePool(
      this.getAllTruthOrDare(),
      room.todCustomPrompts,
      room.state.truthOrDare.selectedLevels,
      room.state.isVip,
      room.state.questionLimit
    );
  }

  private advanceTodPlayer(room: InternalRoom): void {
    const members = room.state.members;
    if (members.length === 0) return;
    room.state.truthOrDare.activePrompt = null;
    if (room.state.truthOrDare.turnMode === 'circle') {
      room.todCircleIdx = (room.todCircleIdx + 1) % members.length;
      room.state.truthOrDare.targetMemberId = members[room.todCircleIdx].id;
    } else {
      const others = members.filter((m) => m.id !== room.state.truthOrDare.targetMemberId);
      const picked = pickRandom(others.length > 0 ? others : members);
      room.state.truthOrDare.targetMemberId = picked.id;
    }
  }

  private resetNeverDeck(room: InternalRoom): void {
    const pool = buildNeverPool(
      this.getAllNever(),
      room.neverCustomPrompts,
      room.state.neverHaveIEver.category,
      room.state.isVip,
      room.state.questionLimit
    );
    room.neverDeck = shuffleArray(pool);
    room.neverIdx = 0;
    room.state.neverHaveIEver.currentPrompt = room.neverDeck[0] ?? null;
    room.state.neverHaveIEver.cardNumber = 1;
    room.state.neverHaveIEver.totalCount = room.neverDeck.length;
    room.state.neverHaveIEver.responses = {};
  }

  private revealMostLikely(room: InternalRoom): void {
    room.state.mostLikely.revealed = true;
    // Tallies highest voted member and automatically logs +1 penalty if at least 1 vote
    const tally = new Map<string, number>();
    for (const targetId of Object.values(room.state.mostLikely.votes)) {
      tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
    }
    let maxVotes = 0;
    for (const count of tally.values()) {
      if (count > maxVotes) maxVotes = count;
    }
    if (maxVotes > 0) {
      for (const [targetId, count] of tally.entries()) {
        if (count === maxVotes) {
          const m = room.state.members.find((member) => member.id === targetId);
          if (m) m.penalties += 1;
        }
      }
    }
    this.broadcast(room, 'likely_revealed');
  }

  private explodeBomb(room: InternalRoom): void {
    this.clearBombTimers(room);
    if (room.state.timeBomb.phase !== 'running') return;
    room.state.timeBomb.phase = 'exploded';
    room.state.timeBomb.explodedHolderId = room.state.timeBomb.holderId;
    room.state.timeBomb.urgency = 1;
    const loser = room.state.members.find((m) => m.id === room.state.timeBomb.holderId);
    if (loser) {
      loser.penalties += 1;
    }
    this.broadcast(room, 'bomb_exploded');
  }

  private getActiveWheelSlices(room: InternalRoom): WheelSlice[] {
    const mode = room.state.partyWheel.mode;
    if (mode === 'punishment') return DEFAULT_PUNISHMENT_SLICES;
    if (mode === 'players') {
      return room.state.members.map((m, idx) => ({
        id: m.id,
        label: m.name,
        color: WHEEL_COLORS[idx % WHEEL_COLORS.length],
      }));
    }
    return room.state.partyWheel.customSlices;
  }
}

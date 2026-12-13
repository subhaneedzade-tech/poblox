export type AvatarStyle = 'klassik' | 'robot' | 'kesfiyyatci' | 'ninja';

export type AvatarHeadStyle =
  | 'noob'
  | 'kepka'
  | 'robot_visor'
  | 'ninja_band'
  | 'explorer_hat'
  | 'crown'
  | 'headset'
  | 'space_helmet';

export interface AvatarConfig {
  skinColor: string;
  torsoColor: string;
  pantsColor: string;
  headStyle: AvatarHeadStyle;
  outfitName: string;
}

export type DeviceMode = 'desktop' | 'mobile';

export type GenderOption = 'kişi' | 'qadın' | 'digər';

export interface UserProfile {
  id: string;
  username: string;
  age: number;
  gender: GenderOption;
  avatarColor: string;
  avatarStyle: AvatarStyle;
  avatarConfig: AvatarConfig;
  coins: number;
  isGuest: boolean;
  createdAt: string;
}

export interface StoredAccountRecord {
  profile: UserProfile;
  usernameNormalized: string;
  passwordSalt: string;
  passwordHash: string;
}

export type GameTheme =
  | 'neon_city'
  | 'cosmic'
  | 'emerald_island'
  | 'volcano'
  | 'arctic';

export type GameCategory = 'Parkur' | 'Qaçış' | 'Toplama' | 'Arena';

export interface PlatformSpec {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  style?: 'stud' | 'neon' | 'ice' | 'stone';
  moveAxis?: 'x' | 'y' | 'z';
  moveRange?: number;
  moveSpeed?: number;
}

export interface CollectibleSpec {
  id: string;
  position: [number, number, number];
  kind: 'crystal' | 'coin' | 'star';
  color: string;
  points: number;
}

export interface HazardSpec {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  kind: 'lava' | 'spinner' | 'laser' | 'spike';
  color: string;
  spinSpeed?: number;
  moveAxis?: 'x' | 'z';
  moveRange?: number;
  moveSpeed?: number;
}

export interface BouncePadSpec {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  boost: number;
  color: string;
}

export interface DecorationSpec {
  id: string;
  position: [number, number, number];
  kind: 'tree' | 'pillar' | 'crystal_spire' | 'arch';
  color: string;
  scale?: number;
}

export interface GoalPortalSpec {
  position: [number, number, number];
  color: string;
}

export interface GameBlueprint {
  theme: GameTheme;
  category: GameCategory;
  playerConfig: {
    speed: number;
    jumpForce: number;
    gravity: number;
    maxLives: number;
    fallLimitY: number;
  };
  winCondition: {
    type: 'collect_all' | 'reach_goal' | 'collect_count';
    targetCount?: number;
  };
  spawn: [number, number, number];
  platforms: PlatformSpec[];
  collectibles: CollectibleSpec[];
  hazards: HazardSpec[];
  bouncePads: BouncePadSpec[];
  decorations: DecorationSpec[];
  goalPortal?: GoalPortalSpec;
  aiSummary?: string;
}

export interface PublishedGame {
  id: string;
  shareCode: string;
  title: string;
  description: string;
  creatorId?: string;
  creatorName: string;
  creatorColor: string;
  importedBy?: string[];
  category: GameCategory;
  theme: GameTheme;
  plays: number;
  likes: number;
  likedByMe?: boolean;
  isBuiltIn?: boolean;
  createdAt: string;
  blueprint: GameBlueprint;
}

export interface GameHudState {
  status: 'playing' | 'won' | 'lost';
  score: number;
  collected: number;
  totalCollectibles: number;
  targetCollectibles: number;
  lives: number;
  maxLives: number;
  elapsedSeconds: number;
  message?: string;
}

export type PresenceStatus = 'menu' | 'studio' | 'playing' | 'offline';

export interface UserPresence {
  username: string;
  avatarConfig: AvatarConfig;
  status: PresenceStatus;
  statusLabel: string;
  gameId?: string;
  gameTitle?: string;
  roomId?: string;
  gameSnapshot?: PublishedGame;
  updatedAt: number;
}

export interface FriendRecord {
  username: string;
  avatarConfig: AvatarConfig;
  isSimulated?: boolean;
  addedAt: string;
}

export interface FriendRequest {
  id: string;
  fromUsername: string;
  fromAvatar: AvatarConfig;
  toUsername: string;
  createdAt: number;
}

export interface GameInvite {
  id: string;
  fromUsername: string;
  fromAvatar: AvatarConfig;
  toUsername: string;
  roomId: string;
  game: PublishedGame;
  createdAt: number;
}

export interface RemotePlayerState {
  username: string;
  avatarConfig: AvatarConfig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedNorm: number;
  grounded: boolean;
  score: number;
  reaction?: {
    text: string;
    at: number;
  };
}

export interface RoomChatMessage {
  id: string;
  username: string;
  text: string;
  createdAt: number;
}

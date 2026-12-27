export interface DbCounts {
  items: number;
  ingredients: number;
  recipes: number;
  sets: number;
  atree: boolean;
}
export interface EngineInfo {
  version: string | null;
  commit: string | null;
  syncedAt: string | null;
  repaired?: string[];
  files?: number;
}
export interface DbStatusData {
  lastUpdated: string | null;
  counts: DbCounts;
  dataVersion?: string | null;
  engine?: EngineInfo | null;
}
export interface DbStatusResponse {
  success: boolean;
  data: DbStatusData;
  error?: string;
}
export interface UpdateCheckData {
  checkedAt: string;
  upToDate: boolean;
  neverUpdated: boolean;
  dataUpToDate: boolean;
  engineUpToDate: boolean;
  complete: boolean;
  local: {
    dataVersion: string | null;
    commit: string | null;
    syncedAt: string | null;
    lastUpdated: string | null;
    counts: DbCounts | null;
    missingFiles: string[];
  };
  remote: {
    commit: string;
    committedAt: string | null;
    dataVersion: string;
  };
  changes: string[];
}
export interface UpdateCheckResponse {
  success: boolean;
  data?: UpdateCheckData;
  error?: string;
}
export interface DbFileInfo {
  key: string;
  filename: string;
  exists: boolean;
  size: number;
  count: number;
}
export interface BackupManifest {
  app: "wynncraft-toolbox";
  format: "toolbox-full-backup";
  version: number;
  createdAt: string;
  appVersion?: string;
  includesProfiles: false;
  fileCount: number;
  engineFiles: number;
  totalBytes: number;
  dataVersion: string | null;
  engine: EngineInfo | null;
  lastUpdated: string | null;
  counts: DbCounts | null;
}
export interface BackupScopeData {
  fileCount: number;
  totalBytes: number;
  engineFiles: number;
  engineBytes: number;
  dbFiles: number;
  dbBytes: number;
  dataVersion: string | null;
  engine: EngineInfo | null;
  lastUpdated: string | null;
  enginePresent: boolean;
}
export interface Theme {
  primaryColor: string;
  bgImage: string;
  bgBlur: number;
  style?: "glass" | "flat";
  /** Whole-app UI scale in percent (100 = native). Applied via webFrame zoom. */
  uiScale?: number;
}
export type MountSpecies = "Horse" | "Wyvern" | "Adasaur";
export interface MountStat {
  level: number;
  limit: number;
  max: number;
}
export interface SavedMount {
  id: string;
  name: string;
  species: MountSpecies;
  stats: Record<string, MountStat>;
  createdAt: string;
}
export interface ApiPlayerData {
  username: string;
  fetchedAt: string;
  main: any;
  characters: Record<string, any> | null;
  charactersNote?: string | null;
}
export interface GuildSrRecord {
  rank: number;
  sr: number;
  completions: number;
  gambits: number;
}
export interface GuildSrData {
  fetchedAt: string;
  total: GuildSrRecord | null;
  raids: Record<string, GuildSrRecord>;
  season: {
    number: number;
    srPerWar: number;
    territoryHoldingSrPerHour: number;
    rating: number | null;
  } | null;
}
export interface ApiGuildData {
  name: string;
  fetchedAt: string;
  data: any;
  sr?: GuildSrData | null;
}
export interface AuthStatus {
  success: boolean;
  hasToken: boolean;
  username: string | null;
  uuid: string | null;
  savedAt: string | null;
  verifiedAt?: string | null;
  lastError: string | null;
  encrypted: boolean;
  dashboardUrl: string;
  error?: string;
}
// ---------------------------------------------------------------------------
// MAP MODULE (official Wynncraft API v3)
// ---------------------------------------------------------------------------
export interface TerritoryResource {
  type: string;
  generation: number;
  baseGeneration: number;
  stored: number;
  limit: number;
}
export interface TerritoryRecord {
  name: string;
  guild: string;
  prefix: string;
  guildUuid: string | null;
  guildHq: string | null;
  hq: boolean;
  acquired: string | null;
  treasury: string | null;
  defences: string | null;
  links: string[];
  resources: TerritoryResource[];
  x1: number;
  x2: number;
  z1: number;
  z2: number;
}
export interface TerritoryListData {
  fetchedAt: string;
  territories: TerritoryRecord[];
}
export interface TerritoryListResponse {
  success: boolean;
  data?: TerritoryListData;
  error?: string;
}
export type LiveGroup = "self" | "party" | "friends" | "guild" | "other";
export interface LivePlayer {
  uuid: string | null;
  name: string;
  nickname: string | null;
  character: string | null;
  server: string | null;
  x: number;
  y: number;
  z: number;
  group: LiveGroup;
}
export interface PlayerLocationsData {
  fetchedAt: string;
  world: string | null;
  self: LivePlayer | null;
  players: LivePlayer[];
  count?: number;
}
export interface PlayerLocationsResponse {
  success: boolean;
  data?: PlayerLocationsData;
  error?: string;
  needsAuth?: boolean;
  restricted?: boolean;
  status?: number;
  route?: string;
  raw?: any;
  bodyPreview?: string;
}
export interface MapMarker {
  name: string;
  icon: string;
  x: number;
  y: number;
  z: number;
}
export interface MapMarkersData {
  fetchedAt: string;
  markers: MapMarker[];
}
export interface MapMarkersResponse {
  success: boolean;
  data?: MapMarkersData;
  error?: string;
}
export interface WorldEventPoint {
  x: number;
  z: number;
}
export interface WorldEventInfo {
  name: string;
  internalName: string;
  difficulty: string | null;
  level: number | null;
  length: string | null;
  schedule: string | null;
  points: WorldEventPoint[];
}
export interface WorldEventsData {
  fetchedAt: string;
  events: WorldEventInfo[];
}
export interface WorldEventsResponse {
  success: boolean;
  data?: WorldEventsData;
  error?: string;
}
export interface PresenceMember {
  name: string;
  rank: string;
  rankKey: string;
  online: boolean;
  server: string | null;
  uuid: string | null;
  contributed: number;
}
export interface PresenceFriend {
  name: string;
  online: boolean;
  server: string | null;
  uuid: string | null;
  guild: string | null;
  error: boolean;
  note?: string;
}
export interface MapPresenceData {
  fetchedAt: string;
  guildName: string | null;
  guildPrefix: string | null;
  guildLevel: number | null;
  guildOnline: number;
  guildData: any;
  members: PresenceMember[];
  friends: PresenceFriend[];
  errors: string[];
  resolvedGuildFrom: "profile" | "identity" | null;
}
export interface MapPresenceResponse {
  success: boolean;
  data?: MapPresenceData;
  error?: string;
}
export interface MapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
export interface MapPin {
  id: string;
  name: string;
  x: number;
  z: number;
  note?: string;
  icon?: string;
  color?: string;
  at: string;
  source?: "self" | "shared" | "manual";
}
export interface PlayerProfile {
  id: string;
  name: string;
  profilePic: string;
  theme: Theme;
  builds?: any[];
  mounts?: SavedMount[];
  wynndle?: any;
  notes?: any[];
  apiPlayer?: ApiPlayerData | null;
  apiGuild?: ApiGuildData | null;
  accountLock?: boolean;
  guildLock?: boolean;
  skins?: any[];
  capes?: any[];
  banners?: any[];
  mapPins?: MapPin[];
  mapFriends?: string[];
  mapBounds?: MapBounds;
  mapLayers?: any;
}
export interface StoragePathInfo {
  success: boolean;
  path: string;
  isCustom: boolean;
}
export interface SavedBuild {
  id: string;
  name: string;
  category: string;
  build: Record<string, any | null>;
  powders: Record<string, string[]>;
  skillpoints: {
    str: number;
    dex: number;
    int: number;
    def: number;
    agi: number;
  };
  level: number;
  aspects: [string, number][];
  atree: number[];
  createdAt: string;
}
declare global {
  interface Window {
    wynnApi: {
      splashProgress: (pct: number, label: string) => Promise<boolean>;
      appReady: () => Promise<boolean>;
      restartApp: () => Promise<boolean>;
      updateDatabases: () => Promise<DbStatusResponse>;
      checkForUpdates: () => Promise<UpdateCheckResponse>;
      getDbStatus: () => Promise<DbStatusResponse>;
      loadDatabases: () => Promise<{
        success: boolean;
        data?: any;
        error?: string;
      }>;
      exportDatabase: () => Promise<{
        success: boolean;
        data?: string;
        error?: string;
      }>;
      importDatabase: (data: any) => Promise<DbStatusResponse>;
      exportDbFile: (
        fileKey: string,
      ) => Promise<{
        success: boolean;
        data?: string;
        filename?: string;
        error?: string;
      }>;
      importDbFile: (
        fileKey: string,
        dataObj: any,
      ) => Promise<{ success: boolean; error?: string }>;
      getDbFileList: () => Promise<{
        success: boolean;
        data?: DbFileInfo[];
        error?: string;
      }>;
      backupScope: () => Promise<{
        success: boolean;
        data?: BackupScopeData;
        error?: string;
      }>;
      backupCreate: () => Promise<{
        success: boolean;
        path?: string;
        manifest?: BackupManifest;
        zipBytes?: number;
        canceled?: boolean;
        error?: string;
      }>;
      backupInspect: () => Promise<{
        success: boolean;
        manifest?: BackupManifest;
        path?: string;
        canceled?: boolean;
        error?: string;
      }>;
      backupApply: () => Promise<{
        success: boolean;
        manifest?: BackupManifest;
        written?: number;
        error?: string;
      }>;
      backupCancel: () => Promise<{ success: boolean }>;
      loadProfiles: () => Promise<{ success: boolean; data: any }>;
      saveProfiles: (
        data: any,
      ) => Promise<{ success: boolean; error?: string }>;
      getStoragePathInfo: () => Promise<StoragePathInfo>;
      openStorageFolder: () => Promise<{ success: boolean; error?: string }>;
      changeStoragePath: () => Promise<{
        success: boolean;
        path?: string;
        canceled?: boolean;
        error?: string;
      }>;
      resetStoragePath: () => Promise<{
        success: boolean;
        path?: string;
        error?: string;
      }>;
      loadSavedBuilds: () => Promise<{
        success: boolean;
        data?: SavedBuild[];
        error?: string;
      }>;
      saveBuildFile: (
        buildData: SavedBuild,
      ) => Promise<{ success: boolean; error?: string }>;
      deleteBuildFile: (
        buildId: string,
        buildName: string,
      ) => Promise<{ success: boolean; error?: string }>;
      saveBuildToCustomPath: (
        buildData: SavedBuild,
      ) => Promise<{
        success: boolean;
        path?: string;
        canceled?: boolean;
        error?: string;
      }>;
      fetchPlayer: (
        username: string,
      ) => Promise<{ success: boolean; data?: ApiPlayerData; error?: string }>;
      fetchGuild: (
        guildName: string,
      ) => Promise<{ success: boolean; data?: ApiGuildData; error?: string }>;
      mapTerritories: () => Promise<TerritoryListResponse>;
      mapPlayers: () => Promise<PlayerLocationsResponse>;
      mapMarkers: () => Promise<MapMarkersResponse>;
      mapEvents: () => Promise<WorldEventsResponse>;
      mapPresence: (opts: {
        guild?: string;
        friends?: string[];
      }) => Promise<MapPresenceResponse>;
      authStatus: () => Promise<AuthStatus>;
      authSetToken: (token: string) => Promise<AuthStatus>;
      authLogout: () => Promise<AuthStatus>;
      authVerify: () => Promise<AuthStatus>;
      setUiScale: (factor: number) => number;
      getUiScale: () => number;
    };
  }
}

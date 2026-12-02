// src/types/wynncraft.d.ts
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
  app: 'wynncraft-toolbox';
  format: 'toolbox-full-backup';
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
}

export type MountSpecies = 'Horse' | 'Wyvern' | 'Adasaur';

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

// Wynncraft access-token login state (kept on this machine, never in profiles).
export interface AuthStatus {
  success: boolean;
  hasToken: boolean;
  username: string | null;
  uuid: string | null;
  savedAt: string | null;
  lastError: string | null;
  encrypted: boolean;
  dashboardUrl: string;
  error?: string;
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
  skillpoints: { str: number; dex: number; int: number; def: number; agi: number };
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
      loadDatabases: () => Promise<{ success: boolean; data?: any; error?: string }>;
      exportDatabase: () => Promise<{ success: boolean; data?: string; error?: string }>;
      importDatabase: (data: any) => Promise<DbStatusResponse>;
      exportDbFile: (fileKey: string) => Promise<{ success: boolean; data?: string; filename?: string; error?: string }>;
      importDbFile: (fileKey: string, dataObj: any) => Promise<{ success: boolean; error?: string }>;
      getDbFileList: () => Promise<{ success: boolean; data?: DbFileInfo[]; error?: string }>;
      backupScope: () => Promise<{ success: boolean; data?: BackupScopeData; error?: string }>;
      backupCreate: () => Promise<{ success: boolean; path?: string; manifest?: BackupManifest; zipBytes?: number; canceled?: boolean; error?: string }>;
      backupInspect: () => Promise<{ success: boolean; manifest?: BackupManifest; path?: string; canceled?: boolean; error?: string }>;
      backupApply: () => Promise<{ success: boolean; manifest?: BackupManifest; written?: number; error?: string }>;
      backupCancel: () => Promise<{ success: boolean }>;
      loadProfiles: () => Promise<{ success: boolean; data: any }>;
      saveProfiles: (data: any) => Promise<{ success: boolean; error?: string }>;
      getStoragePathInfo: () => Promise<StoragePathInfo>;
      openStorageFolder: () => Promise<{ success: boolean; error?: string }>;
      changeStoragePath: () => Promise<{ success: boolean; path?: string; canceled?: boolean; error?: string }>;
      resetStoragePath: () => Promise<{ success: boolean; path?: string; error?: string }>;
      loadSavedBuilds: () => Promise<{ success: boolean; data?: SavedBuild[]; error?: string }>;
      saveBuildFile: (buildData: SavedBuild) => Promise<{ success: boolean; error?: string }>;
      deleteBuildFile: (buildId: string, buildName: string) => Promise<{ success: boolean; error?: string }>;
      saveBuildToCustomPath: (buildData: SavedBuild) => Promise<{ success: boolean; path?: string; canceled?: boolean; error?: string }>;
      fetchPlayer: (username: string) => Promise<{ success: boolean; data?: ApiPlayerData; error?: string }>;
      fetchGuild: (guildName: string) => Promise<{ success: boolean; data?: ApiGuildData; error?: string }>;
      authStatus: () => Promise<AuthStatus>;
      authSetToken: (token: string) => Promise<AuthStatus>;
      authLogout: () => Promise<AuthStatus>;
      authVerify: () => Promise<AuthStatus>;
    };
  }
}
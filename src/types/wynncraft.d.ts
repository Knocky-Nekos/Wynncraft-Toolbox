export interface DbCounts {
  items: number;
  ingredients: number;
  recipes: number;
  sets: number;
  atree: boolean;
}

export interface DbStatusData {
  lastUpdated: string | null;
  counts: DbCounts;
}

export interface DbStatusResponse {
  success: boolean;
  data: DbStatusData;
  error?: string;
}

export interface DbFileInfo {
  key: string;
  filename: string;
  exists: boolean;
  size: number;
  count: number;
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

export interface PlayerProfile {
  id: string;
  name: string;
  profilePic: string;
  theme: Theme;
  builds?: any[];
  mounts?: SavedMount[];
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
      updateDatabases: () => Promise<DbStatusResponse>;
      getDbStatus: () => Promise<DbStatusResponse>;
      loadDatabases: () => Promise<{ success: boolean; data?: any; error?: string }>;

      exportDatabase: () => Promise<{ success: boolean; data?: string; error?: string }>;
      importDatabase: (data: any) => Promise<DbStatusResponse>;

      exportDbFile: (fileKey: string) => Promise<{ success: boolean; data?: string; filename?: string; error?: string }>;
      importDbFile: (fileKey: string, dataObj: any) => Promise<{ success: boolean; error?: string }>;
      getDbFileList: () => Promise<{ success: boolean; data?: DbFileInfo[]; error?: string }>;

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
    };
  }
}
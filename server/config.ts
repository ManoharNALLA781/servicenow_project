import path from 'node:path';

export interface ServerConfig {
  port: number;
  sessionSecret: string;
  dbPath: string;
  serviceNow: {
    instanceUrl: string;
    tableName: string;
    username: string;
    password: string;
    oauthToken: string;
  };
  externalAi: {
    endpoint: string;
    apiKey: string;
  };
  campusGeo: {
    campusLabel: string;
    lat: number | null;
    lng: number | null;
    satelliteTileUrl: string;
    satelliteAttribution: string;
  };
}

function parseOptionalCoord(raw: string | undefined): number | null {
  if (!raw || !raw.trim()) return null;
  const n = Number(raw.trim());
  return Number.isFinite(n) ? n : null;
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const port = overrides.port ?? Number(process.env.PORT || 3001);
  const sessionSecret = overrides.sessionSecret ?? (process.env.SESSION_SECRET || 'campus-assist-demo-secret-change-in-prod');
  const dbPath = overrides.dbPath ?? (process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'campus-triage-db.json'));

  return {
    port,
    sessionSecret,
    dbPath,
    serviceNow: overrides.serviceNow ?? {
      instanceUrl: (process.env.SERVICENOW_INSTANCE_URL || '').trim().replace(/\/+$/, ''),
      tableName: (process.env.SERVICENOW_TABLE_NAME || 'u_student_request').trim(),
      username: (process.env.SERVICENOW_USERNAME || '').trim(),
      password: (process.env.SERVICENOW_PASSWORD || '').trim(),
      oauthToken: (process.env.SERVICENOW_OAUTH_TOKEN || '').trim(),
    },
    externalAi: overrides.externalAi ?? {
      endpoint: (process.env.EXTERNAL_AI_ENDPOINT || '').trim(),
      apiKey: (process.env.EXTERNAL_AI_KEY || '').trim(),
    },
    campusGeo: overrides.campusGeo ?? {
      campusLabel: (process.env.CAMPUS_NAME || 'Sample University Campus').trim(),
      lat: parseOptionalCoord(process.env.CAMPUS_LAT),
      lng: parseOptionalCoord(process.env.CAMPUS_LNG),
      satelliteTileUrl: (process.env.SATELLITE_TILE_URL || '').trim(),
      satelliteAttribution: (process.env.SATELLITE_ATTRIBUTION || '').trim(),
    },
  };
}

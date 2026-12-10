import type { ServiceNowStatus, SupportRequest } from '../../src/types';
import type { ServerConfig } from '../config';
import {
  FIELD_MAPPINGS,
  FLOW_BLUEPRINTS,
  mapRequestToServiceNow,
  PRIORITY_TO_SERVICENOW,
  STATUS_TO_SERVICENOW,
} from './mapper';

export class ServiceNowAdapter {
  private readonly cfg: ServerConfig['serviceNow'];

  constructor(cfg: ServerConfig['serviceNow']) {
    this.cfg = cfg;
  }

  isConfigured(): boolean {
    const hasUrl = Boolean(this.cfg.instanceUrl);
    const hasAuth = Boolean(this.cfg.oauthToken || (this.cfg.username && this.cfg.password));
    return hasUrl && hasAuth;
  }

  getAuthMethod(): 'none' | 'basic' | 'oauth' {
    if (this.cfg.oauthToken) return 'oauth';
    if (this.cfg.username && this.cfg.password) return 'basic';
    return 'none';
  }

  getStatus(requests: SupportRequest[]): ServiceNowStatus {
    const configured = this.isConfigured();
    return {
      mode: configured ? 'connected' : 'local-demo',
      configured,
      instanceUrlConfigured: Boolean(this.cfg.instanceUrl),
      tableName: this.cfg.tableName,
      authMethod: this.getAuthMethod(),
      syncedCount: requests.filter((r) => r.serviceNow?.synced).length,
      lastCheckedAt: new Date().toISOString(),
      notice: configured
        ? `Connected to ServiceNow instance (${this.cfg.tableName}) via backend credentials.`
        : 'Local Demo Mode — ServiceNow credentials are not configured in backend environment variables. Preview payloads and Flow Designer blueprints are ready for instance connection.',
      fieldMappings: FIELD_MAPPINGS,
      priorityMappings: (Object.keys(PRIORITY_TO_SERVICENOW) as Array<keyof typeof PRIORITY_TO_SERVICENOW>).map((k) => ({
        local: k,
        snowValue: PRIORITY_TO_SERVICENOW[k].value,
        snowLabel: PRIORITY_TO_SERVICENOW[k].label,
      })),
      stateMappings: (Object.keys(STATUS_TO_SERVICENOW) as Array<keyof typeof STATUS_TO_SERVICENOW>).map((k) => ({
        local: k,
        snowState: STATUS_TO_SERVICENOW[k].state,
        snowLabel: STATUS_TO_SERVICENOW[k].label,
      })),
      flowBlueprints: FLOW_BLUEPRINTS,
    };
  }

  previewPayload(req: SupportRequest) {
    return mapRequestToServiceNow(req, this.cfg.tableName);
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (this.cfg.oauthToken) {
      headers.Authorization = `Bearer ${this.cfg.oauthToken}`;
    } else if (this.cfg.username && this.cfg.password) {
      headers.Authorization = `Basic ${Buffer.from(`${this.cfg.username}:${this.cfg.password}`).toString('base64')}`;
    }
    return headers;
  }

  async syncRequest(req: SupportRequest): Promise<{ ok: boolean; mode: 'local-demo' | 'connected'; message: string; payload: ReturnType<typeof mapRequestToServiceNow> }> {
    const mapped = mapRequestToServiceNow(req, this.cfg.tableName);
    if (!this.isConfigured()) {
      return {
        ok: false,
        mode: 'local-demo',
        message: 'ServiceNow instance is not configured. Running in Local Demo Mode; no remote record was created.',
        payload: mapped,
      };
    }

    const isUpdate = Boolean(req.serviceNow?.sysId);
    const url = isUpdate
      ? `${this.cfg.instanceUrl}/api/now/table/${encodeURIComponent(this.cfg.tableName)}/${encodeURIComponent(req.serviceNow!.sysId!)}`
      : `${this.cfg.instanceUrl}/api/now/table/${encodeURIComponent(this.cfg.tableName)}`;

    try {
      const response = await fetch(url, {
        method: isUpdate ? 'PATCH' : 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(mapped.payload),
      });
      if (!response.ok) {
        const errText = await response.text();
        req.serviceNow = {
          synced: false,
          mode: 'connected',
          table: this.cfg.tableName,
          lastError: `HTTP ${response.status}: ${errText.slice(0, 180)}`,
        };
        return { ok: false, mode: 'connected', message: req.serviceNow.lastError!, payload: mapped };
      }
      const data = (await response.json()) as { result?: { sys_id?: string; number?: string } };
      const sysId = data.result?.sys_id || req.serviceNow?.sysId;
      const number = data.result?.number || req.externalRef || sysId;
      req.externalRef = number;
      req.serviceNow = {
        synced: true,
        mode: 'connected',
        table: this.cfg.tableName,
        sysId,
        number,
        lastSyncedAt: new Date().toISOString(),
      };
      return {
        ok: true,
        mode: 'connected',
        message: `Synced with ServiceNow record ${number || sysId}.`,
        payload: mapped,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error connecting to ServiceNow';
      req.serviceNow = {
        synced: false,
        mode: 'connected',
        table: this.cfg.tableName,
        lastError: msg,
      };
      return { ok: false, mode: 'connected', message: msg, payload: mapped };
    }
  }
}

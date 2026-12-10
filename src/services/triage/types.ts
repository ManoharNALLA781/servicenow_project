import type { TriageResult } from '../../types';

/** Swap point for ServiceNow: implement this with a Now Assist / AI Agent REST call
 *  (e.g. POST /api/now/table/... or a Scripted REST API) and register it in index.ts. */
export interface TriageProvider {
  readonly name: string;
  classify(message: string): Promise<TriageResult>;
}

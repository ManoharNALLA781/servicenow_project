export interface Point { x: number; y: number }

export type BuildingCategory = 'administration' | 'academic' | 'residential' | 'services' | 'recreation' | 'gate';

export interface FloorDef { level: number; label: string }

export interface Building {
  id: string;
  name: string;
  shortName: string;
  category: BuildingCategory;
  description: string;
  /** Map footprint in map units (viewBox 1000 × 700). */
  shape: { x: number; y: number; w: number; h: number };
  floors: FloorDef[];
  /** Graph node where the building's main door meets the walkable network. */
  entranceNodeId: string;
  services: string[];
  openHours: string;
  accessibility: string[];
  /** Optional configured lat/lng coordinates (only populated when configured in environment/admin). */
  lat?: number;
  lng?: number;
  /** Optional relative satellite overlay position (%) for prototype aerial fallback layout. */
  satellitePos?: { xPct: number; yPct: number };
}

export interface CampusConfigResponse {
  campusLabel: string;
  coordinatesConfigured: boolean;
  lat: number | null;
  lng: number | null;
  satelliteConfigured: boolean;
  satelliteTileUrl: string;
  satelliteAttribution: string;
  buildingOverrides: Record<string, Partial<Pick<Building, 'name' | 'shortName' | 'description' | 'openHours' | 'services' | 'accessibility'>>>;
}

export interface GraphNode extends Point { id: string }

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  name: string;
  /** false = contains steps / slope; excluded from step-free routes. */
  stepFree: boolean;
  kind: 'road' | 'path';
}

export interface IndoorStep {
  text: string;
  /** Horizontal walking distance inside the building. */
  meters?: number;
  /** Number of floors climbed / descended. */
  floors?: number;
  via?: 'stairs' | 'lift';
}

/** Indoor connections exist only for departments listed in campus.indoorRoutes. */
export interface IndoorRoute { steps: IndoorStep[] }

export interface DecorItem {
  kind: 'lawn' | 'pond' | 'parking' | 'plaza' | 'tree';
  x: number; y: number; w?: number; h?: number; r?: number; label?: string;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildings as baseBuildings, CAMPUS_NAME } from '../data/campus';
import { apiFetch, hasBackendRuntime } from '../services/api';
import type { Building, CampusConfigResponse } from '../types/campus';

interface CampusContextValue {
  campusLabel: string;
  buildings: Building[];
  coordinatesConfigured: boolean;
  lat: number | null;
  lng: number | null;
  satelliteConfigured: boolean;
  satelliteTileUrl: string;
  satelliteAttribution: string;
  refreshConfig: () => Promise<void>;
  updateBuilding: (id: string, patch: Partial<Pick<Building, 'name' | 'shortName' | 'description' | 'openHours' | 'services' | 'accessibility'>>) => Promise<void>;
  getBuildingById: (id: string) => Building | undefined;
}

const CampusContext = createContext<CampusContextValue | null>(null);

export function CampusProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<CampusConfigResponse>({
    campusLabel: CAMPUS_NAME,
    coordinatesConfigured: false,
    lat: null,
    lng: null,
    satelliteConfigured: false,
    satelliteTileUrl: '',
    satelliteAttribution: '',
    buildingOverrides: {},
  });

  const refreshConfig = useCallback(async () => {
    if (!hasBackendRuntime()) return;
    try {
      const res = await apiFetch<CampusConfigResponse>('/api/campus/config');
      setConfig(res);
    } catch {
      // keep default prototype config
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
  }, [refreshConfig]);

  const mergedBuildings = useMemo(() => {
    return baseBuildings.map((b) => {
      const ov = config.buildingOverrides[b.id];
      return ov ? { ...b, ...ov } : b;
    });
  }, [config.buildingOverrides]);

  const updateBuilding = useCallback(
    async (id: string, patch: Partial<Pick<Building, 'name' | 'shortName' | 'description' | 'openHours' | 'services' | 'accessibility'>>) => {
      await apiFetch(`/api/campus/buildings/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await refreshConfig();
    },
    [refreshConfig],
  );

  const getBuildingById = useCallback(
    (id: string) => mergedBuildings.find((b) => b.id === id),
    [mergedBuildings],
  );

  return (
    <CampusContext.Provider
      value={{
        campusLabel: config.campusLabel,
        buildings: mergedBuildings,
        coordinatesConfigured: config.coordinatesConfigured,
        lat: config.lat,
        lng: config.lng,
        satelliteConfigured: config.satelliteConfigured,
        satelliteTileUrl: config.satelliteTileUrl,
        satelliteAttribution: config.satelliteAttribution,
        refreshConfig,
        updateBuilding,
        getBuildingById,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) {
    return {
      campusLabel: CAMPUS_NAME,
      buildings: baseBuildings,
      coordinatesConfigured: false,
      lat: null,
      lng: null,
      satelliteConfigured: false,
      satelliteTileUrl: '',
      satelliteAttribution: '',
      refreshConfig: async () => {},
      updateBuilding: async () => {},
      getBuildingById: (id: string) => baseBuildings.find((b) => b.id === id),
    };
  }
  return ctx;
}

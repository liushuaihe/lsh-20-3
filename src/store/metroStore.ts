import { create } from 'zustand';
import type { RouteResult, RouteStrategy, TimePeriod, Incident, IncidentLevel } from '@/types/metro';
import { findAllRoutes, findAllRoutesWithDetourAnalysis } from '@/lib/pathfinding';
import { getStationById } from '@/data/metroNetwork';

function getLevelLabel(level: IncidentLevel): string {
  const labels: Record<IncidentLevel, string> = {
    minor: '轻微',
    moderate: '中等',
    severe: '严重',
    critical: '紧急',
  };
  return labels[level];
}

interface MetroState {
  startStationId: string | null;
  endStationId: string | null;
  selectedStrategy: RouteStrategy;
  timePeriod: TimePeriod;
  blockedStations: string[];
  incidents: Incident[];
  routeResults: Map<RouteStrategy, RouteResult | null>;
  highlightedRoute: RouteResult | null;
  isCalculating: boolean;
  error: string | null;
  incidentSetupMode: { active: boolean; level: IncidentLevel; duration: number } | null;

  setStartStation: (id: string | null) => void;
  setEndStation: (id: string | null) => void;
  setSelectedStrategy: (strategy: RouteStrategy) => void;
  setTimePeriod: (period: TimePeriod) => void;
  toggleBlockedStation: (id: string) => void;
  clearBlockedStations: () => void;
  addIncident: (stationId: string, level: IncidentLevel, duration: number, description?: string) => void;
  removeIncident: (incidentId: string) => void;
  clearIncidents: () => void;
  setIncidentSetupMode: (mode: { level: IncidentLevel; duration: number } | null) => void;
  calculateRoutes: () => void;
  setHighlightedRoute: (route: RouteResult | null) => void;
  resetAll: () => void;
}

export const useMetroStore = create<MetroState>((set, get) => ({
  startStationId: null,
  endStationId: null,
  selectedStrategy: 'shortest-time',
  timePeriod: 'off-peak',
  blockedStations: [],
  incidents: [],
  routeResults: new Map(),
  highlightedRoute: null,
  isCalculating: false,
  error: null,
  incidentSetupMode: null,

  setStartStation: (id) => {
    set({ startStationId: id, routeResults: new Map(), highlightedRoute: null, error: null });
  },

  setEndStation: (id) => {
    set({ endStationId: id, routeResults: new Map(), highlightedRoute: null, error: null });
  },

  setSelectedStrategy: (strategy) => {
    set({ selectedStrategy: strategy });
    const results = get().routeResults;
    const route = results.get(strategy) ?? null;
    set({ highlightedRoute: route });
  },

  setTimePeriod: (period) => {
    set({ timePeriod: period, routeResults: new Map(), highlightedRoute: null });
  },

  toggleBlockedStation: (id) => {
    const { blockedStations } = get();
    const exists = blockedStations.includes(id);
    const newBlocked = exists
      ? blockedStations.filter((s) => s !== id)
      : [...blockedStations, id];
    set({ blockedStations: newBlocked, routeResults: new Map(), highlightedRoute: null });
  },

  clearBlockedStations: () => {
    set({ blockedStations: [], routeResults: new Map(), highlightedRoute: null });
  },

  addIncident: (stationId, level, duration, description) => {
    const station = getStationById(stationId);
    const incident: Incident = {
      id: `incident-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      stationId,
      level,
      blockDuration: duration,
      createdAt: Date.now(),
      description: description || `${station?.name || stationId}发生${getLevelLabel(level)}事故`,
    };
    const { incidents } = get();
    const newIncidents = [...incidents.filter((i) => i.stationId !== stationId), incident];
    const blockedFromIncidents = newIncidents
      .filter((i) => i.level === 'severe' || i.level === 'critical')
      .map((i) => i.stationId);
    const { blockedStations } = get();
    const mergedBlocked = [...new Set([...blockedStations, ...blockedFromIncidents])];
    set({
      incidents: newIncidents,
      blockedStations: mergedBlocked,
      routeResults: new Map(),
      highlightedRoute: null,
      incidentSetupMode: null,
    });
  },

  removeIncident: (incidentId) => {
    const { incidents, blockedStations } = get();
    const incident = incidents.find((i) => i.id === incidentId);
    const newIncidents = incidents.filter((i) => i.id !== incidentId);
    if (incident && (incident.level === 'severe' || incident.level === 'critical')) {
      const stillBlockedByOther = newIncidents
        .filter((i) => i.level === 'severe' || i.level === 'critical')
        .map((i) => i.stationId);
      const newBlocked = blockedStations.filter(
        (s) => s !== incident.stationId || stillBlockedByOther.includes(s),
      );
      set({
        incidents: newIncidents,
        blockedStations: newBlocked,
        routeResults: new Map(),
        highlightedRoute: null,
      });
    } else {
      set({
        incidents: newIncidents,
        routeResults: new Map(),
        highlightedRoute: null,
      });
    }
  },

  clearIncidents: () => {
    const { blockedStations, incidents } = get();
    const incidentBlocked = incidents
      .filter((i) => i.level === 'severe' || i.level === 'critical')
      .map((i) => i.stationId);
    const newBlocked = blockedStations.filter((s) => !incidentBlocked.includes(s));
    set({
      incidents: [],
      blockedStations: newBlocked,
      routeResults: new Map(),
      highlightedRoute: null,
    });
  },

  setIncidentSetupMode: (mode) => {
    set({
      incidentSetupMode: mode ? { active: true, level: mode.level, duration: mode.duration } : null,
    });
  },

  calculateRoutes: () => {
    const { startStationId, endStationId, blockedStations, incidents, timePeriod, selectedStrategy } = get();

    if (!startStationId || !endStationId) {
      set({ error: '请先选择起点和终点' });
      return;
    }

    if (startStationId === endStationId) {
      set({ error: '起点和终点不能相同' });
      return;
    }

    set({ isCalculating: true, error: null });

    try {
      const results = findAllRoutesWithDetourAnalysis(
        startStationId,
        endStationId,
        blockedStations,
        incidents,
        timePeriod,
      );

      const hasAnyResult = Array.from(results.values()).some((r) => r !== null);

      if (!hasAnyResult) {
        set({
          isCalculating: false,
          error: '无法找到可用路线，可能存在站点封锁或事故导致路径中断',
          routeResults: new Map(),
          highlightedRoute: null,
        });
        return;
      }

      const highlighted = results.get(selectedStrategy) ?? null;

      set({
        isCalculating: false,
        routeResults: results,
        highlightedRoute: highlighted,
      });
    } catch (e) {
      set({
        isCalculating: false,
        error: '路线计算出错，请重试',
      });
    }
  },

  setHighlightedRoute: (route) => {
    set({ highlightedRoute: route });
  },

  resetAll: () => {
    set({
      startStationId: null,
      endStationId: null,
      selectedStrategy: 'shortest-time',
      timePeriod: 'off-peak',
      blockedStations: [],
      incidents: [],
      routeResults: new Map(),
      highlightedRoute: null,
      isCalculating: false,
      error: null,
      incidentSetupMode: null,
    });
  },
}));

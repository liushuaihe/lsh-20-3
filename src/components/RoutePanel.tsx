import { MapPin, Clock, Repeat, DollarSign, Lock, RotateCcw, Search, Sun, Sunset, Moon, X, AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react';
import { stations, getStationById } from '@/data/metroNetwork';
import { useMetroStore } from '@/store/metroStore';
import type { RouteStrategy, TimePeriod, IncidentLevel } from '@/types/metro';
import { cn } from '@/lib/utils';
import { useState } from 'react';

const strategies: { value: RouteStrategy; label: string; icon: typeof Clock; desc: string }[] = [
  { value: 'shortest-time', label: '最短时间', icon: Clock, desc: '优先总耗时最少' },
  { value: 'min-transfers', label: '最少换乘', icon: Repeat, desc: '尽量减少换乘次数' },
  { value: 'lowest-fare', label: '最低票价', icon: DollarSign, desc: '优先费用最低' },
  { value: 'safe-evacuation', label: '避险疏散', icon: ShieldAlert, desc: '避开事故+少换乘' },
];

const incidentLevels: { value: IncidentLevel; label: string; color: string; desc: string }[] = [
  { value: 'minor', label: '轻微', color: 'bg-amber-500', desc: '小故障，可减速通过' },
  { value: 'moderate', label: '中等', color: 'bg-orange-500', desc: '设备故障，需减速' },
  { value: 'severe', label: '严重', color: 'bg-red-500', desc: '站点封锁，禁止通行' },
  { value: 'critical', label: '紧急', color: 'bg-red-700', desc: '紧急疏散，周边封锁' },
];

const durationOptions = [
  { value: 15, label: '15分钟' },
  { value: 30, label: '30分钟' },
  { value: 60, label: '1小时' },
  { value: 120, label: '2小时' },
];

const timePeriods: { value: TimePeriod; label: string; icon: typeof Sun; color: string }[] = [
  { value: 'morning-peak', label: '早高峰', icon: Sun, color: 'text-orange-500' },
  { value: 'off-peak', label: '平峰', icon: Moon, color: 'text-blue-400' },
  { value: 'evening-peak', label: '晚高峰', icon: Sunset, color: 'text-rose-500' },
];

export default function RoutePanel() {
  const {
    startStationId,
    endStationId,
    selectedStrategy,
    timePeriod,
    blockedStations,
    incidents,
    isCalculating,
    error,
    setStartStation,
    setEndStation,
    setSelectedStrategy,
    setTimePeriod,
    toggleBlockedStation,
    clearBlockedStations,
    addIncident,
    removeIncident,
    clearIncidents,
    setIncidentSetupMode,
    calculateRoutes,
    resetAll,
  } = useMetroStore();

  const [newIncidentLevel, setNewIncidentLevel] = useState<IncidentLevel>('severe');
  const [newIncidentDuration, setNewIncidentDuration] = useState(30);
  const [newIncidentStation, setNewIncidentStation] = useState('');
  const [showIncidentForm, setShowIncidentForm] = useState(false);

  const startStation = startStationId ? getStationById(startStationId) : null;
  const endStation = endStationId ? getStationById(endStationId) : null;

  const handleAddIncident = () => {
    if (!newIncidentStation) return;
    addIncident(newIncidentStation, newIncidentLevel, newIncidentDuration);
    setNewIncidentStation('');
    setShowIncidentForm(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <MapPin size={18} className="text-indigo-500" />
          行程设置
        </h3>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">起点</label>
            <select
              value={startStationId ?? ''}
              onChange={(e) => setStartStation(e.target.value || null)}
              className="w-full px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent"
            >
              <option value="">-- 选择起点站 --</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isHub && '★'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">终点</label>
            <select
              value={endStationId ?? ''}
              onChange={(e) => setEndStation(e.target.value || null)}
              className="w-full px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent"
            >
              <option value="">-- 选择终点站 --</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isHub && '★'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500 mb-2 block">时间段</label>
            <div className="grid grid-cols-3 gap-2">
              {timePeriods.map((tp) => (
                <button
                  key={tp.value}
                  onClick={() => setTimePeriod(tp.value)}
                  className={cn(
                    'flex flex-col items-center gap-1 px-2 py-2 rounded-lg border text-xs font-medium transition-all',
                    timePeriod === tp.value
                      ? 'border-indigo-400 bg-indigo-50 text-indigo-700 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  <tp.icon size={16} className={tp.color} />
                  {tp.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              高峰时段票价上浮30%，行程及换乘时间延长
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Search size={18} className="text-indigo-500" />
          策略选择
        </h3>
        <div className="space-y-2">
          {strategies.map((st) => {
            const Icon = st.icon;
            const active = selectedStrategy === st.value;
            return (
              <button
                key={st.value}
                onClick={() => setSelectedStrategy(st.value)}
                className={cn(
                  'w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-all',
                  active
                    ? 'border-indigo-400 bg-indigo-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50',
                )}
              >
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                    active ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500',
                  )}
                >
                  <Icon size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className={cn(
                      'text-sm font-semibold',
                      active ? 'text-indigo-700' : 'text-slate-700',
                    )}
                  >
                    {st.label}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{st.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Lock size={18} className="text-slate-500" />
            站点封锁
          </h3>
          {blockedStations.length > 0 && (
            <button
              onClick={clearBlockedStations}
              className="text-xs text-slate-500 hover:text-rose-500 flex items-center gap-1"
            >
              <X size={12} />
              全部清除
            </button>
          )}
        </div>
        {blockedStations.length === 0 ? (
          <p className="text-xs text-slate-400">暂无封锁站点，点击地图"封锁站点"按钮或下方站点进行封锁</p>
        ) : (
          <div className="flex flex-wrap gap-2 mb-2">
            {blockedStations.map((sid) => {
              const s = getStationById(sid);
              return (
                <button
                  key={sid}
                  onClick={() => toggleBlockedStation(sid)}
                  className="flex items-center gap-1 px-2 py-1 bg-slate-800 text-white text-xs rounded-md hover:bg-rose-600 transition-colors"
                >
                  <Lock size={10} />
                  {s?.name}
                  <X size={10} />
                </button>
              );
            })}
          </div>
        )}
        <div className="mt-2 max-h-32 overflow-y-auto">
          <div className="grid grid-cols-2 gap-1">
            {stations.map((s) => (
              <button
                key={s.id}
                onClick={() => toggleBlockedStation(s.id)}
                className={cn(
                  'text-left px-2 py-1.5 text-xs rounded-md transition-colors',
                  blockedStations.includes(s.id)
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100',
                )}
              >
                {s.name} {s.isHub && '★'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <AlertTriangle size={18} className="text-orange-500" />
            突发疏散演练
          </h3>
          {incidents.length > 0 && (
            <button
              onClick={clearIncidents}
              className="text-xs text-slate-500 hover:text-rose-500 flex items-center gap-1"
            >
              <Trash2 size={12} />
              清除全部
            </button>
          )}
        </div>

        {incidents.length === 0 ? (
          <p className="text-xs text-slate-400 mb-3">暂无演练事故，点击地图"疏散演练"按钮或下方添加事故</p>
        ) : (
          <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
            {incidents.map((incident) => {
              const s = getStationById(incident.stationId);
              const levelInfo = incidentLevels.find((l) => l.value === incident.level);
              return (
                <div key={incident.id} className="flex items-center justify-between bg-orange-50 border border-orange-100 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${levelInfo?.color}`} />
                    <div>
                      <span className="text-sm font-medium text-slate-700">{s?.name}</span>
                      <span className="ml-2 text-xs text-orange-600 font-medium">
                        {levelInfo?.label} · {incident.blockDuration}分钟
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => removeIncident(incident.id)}
                    className="text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {showIncidentForm ? (
          <div className="space-y-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">事故站点</label>
              <select
                value={newIncidentStation}
                onChange={(e) => setNewIncidentStation(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
              >
                <option value="">-- 选择站点 --</option>
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.isHub && '★'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">事故等级</label>
              <div className="grid grid-cols-2 gap-2">
                {incidentLevels.map((level) => (
                  <button
                    key={level.value}
                    onClick={() => setNewIncidentLevel(level.value)}
                    className={cn(
                      'flex items-center gap-2 px-2 py-1.5 rounded-lg border text-xs font-medium transition-all',
                      newIncidentLevel === level.value
                        ? `${level.color} text-white border-transparent`
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${level.color}`} />
                    {level.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                {incidentLevels.find((l) => l.value === newIncidentLevel)?.desc}
              </p>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">封锁时长</label>
              <div className="grid grid-cols-4 gap-2">
                {durationOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setNewIncidentDuration(opt.value)}
                    className={cn(
                      'px-2 py-1.5 rounded-lg border text-xs font-medium transition-all',
                      newIncidentDuration === opt.value
                        ? 'bg-orange-500 text-white border-transparent'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleAddIncident}
                disabled={!newIncidentStation}
                className="flex-1 px-3 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                添加事故
              </button>
              <button
                onClick={() => setShowIncidentForm(false)}
                className="px-3 py-2 bg-white border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowIncidentForm(true);
                setIncidentSetupMode(null);
              }}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-orange-50 border border-orange-200 text-orange-600 text-sm font-medium rounded-lg hover:bg-orange-100 transition-colors"
            >
              <AlertTriangle size={14} />
              手动添加事故
            </button>
            <button
              onClick={() => {
                setIncidentSetupMode({ level: newIncidentLevel, duration: newIncidentDuration });
                setShowIncidentForm(false);
              }}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-600 text-sm font-medium rounded-lg hover:bg-indigo-100 transition-colors"
            >
              <MapPin size={14} />
              地图点选
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={calculateRoutes}
          disabled={isCalculating || !startStation || !endStation}
          className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold rounded-xl shadow-lg shadow-indigo-200 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <Search size={18} />
          {isCalculating ? '计算中...' : '查询路线'}
        </button>
        <button
          onClick={resetAll}
          className="flex items-center justify-center gap-2 px-4 py-3 bg-white border border-slate-200 text-slate-700 font-medium rounded-xl hover:bg-slate-50 transition-colors"
        >
          <RotateCcw size={18} />
          重置
        </button>
      </div>
    </div>
  );
}

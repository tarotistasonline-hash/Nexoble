import { useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { GattLogEntry } from '../types/bluetooth';

interface GattLogTableProps {
  logs: GattLogEntry[];
  onClearLogs: () => void;
}

export function GattLogTable({ logs, onClearLogs }: GattLogTableProps) {
  const [filterDir, setFilterDir] = useState<'ALL' | 'TX' | 'RX' | 'AI_SYNC'>('ALL');
  const [query, setQuery] = useState('');

  const filtered = logs.filter((entry) => {
    const matchDir = filterDir === 'ALL' || entry.direction === filterDir;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      entry.deviceName.toLowerCase().includes(q) ||
      entry.summary.toLowerCase().includes(q) ||
      entry.characteristic.toLowerCase().includes(q);
    return matchDir && matchQuery;
  });

  const directionLabels: Record<'ALL' | 'TX' | 'RX' | 'AI_SYNC', string> = {
    ALL: 'Todos',
    TX: 'Enviados',
    RX: 'Recibidos',
    AI_SYNC: 'IA ↔ IA',
  };

  const rowDirectionLabels: Record<'TX' | 'RX' | 'AI_SYNC', string> = {
    TX: 'Enviado',
    RX: 'Recibido',
    AI_SYNC: 'IA ↔ IA',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Registro de actividad
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Historial automático de todo lo que ocurre con tus dispositivos y diálogos entre IAs
          </p>
        </div>

        <button
          type="button"
          onClick={onClearLogs}
          disabled={logs.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0e1219] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Limpiar registro</span>
        </button>
      </div>

      <div className="bg-[#090c11] border border-white/[0.08] rounded-xl px-5 py-3.5 text-xs text-slate-300 leading-relaxed text-justify">
        <span className="font-medium text-white">¿Para qué sirve esta sección?</span>{' '}
        Funciona como una libreta o comprobante automático: guarda la hora exacta de cada ajuste aplicado (como cambios de sonido, modo de imagen u optimizaciones), las respuestas que devuelve cada equipo y las charlas de <span className="text-blue-300 font-medium">Diálogo IA ↔ IA</span>. No necesitas configurar nada aquí — en Bluetooth técnico esto se llama <em>GATT</em>, pero solo sirve para consultar qué ocurrió y cuándo.
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0e1219] border border-white/[0.08] rounded-lg self-start overflow-x-auto max-w-full">
          {(['ALL', 'TX', 'RX', 'AI_SYNC'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => setFilterDir(dir)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                filterDir === dir ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {directionLabels[dir]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por dispositivo o lo que ocurrió..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.08] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl overflow-hidden shadow-xl shadow-black/20">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Todavía no hay actividad registrada. Aquí aparecerá cada cambio o diálogo que hagas con tus dispositivos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.07] bg-[#090c11] text-xs font-medium text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Hora</th>
                  <th className="py-3 px-4 whitespace-nowrap">Movimiento</th>
                  <th className="py-3 px-4 whitespace-nowrap">Dispositivo</th>
                  <th className="py-3 px-4 whitespace-nowrap">Medio de conexión</th>
                  <th className="py-3 px-4 whitespace-nowrap">Código técnico</th>
                  <th className="py-3 px-4">Qué ocurrió</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-4 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                      {row.timestamp}
                    </td>
                    <td className="py-2.5 px-4 font-medium whitespace-nowrap">
                      <span
                        className={
                          row.direction === 'TX'
                            ? 'text-blue-400'
                            : row.direction === 'RX'
                              ? 'text-emerald-400'
                              : 'text-slate-200'
                        }
                      >
                        {rowDirectionLabels[row.direction]}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-100 whitespace-nowrap">{row.deviceName}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-400 whitespace-nowrap">{row.characteristic}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-400 max-w-[200px] truncate">{row.payload}</td>
                    <td className="py-2.5 px-4 text-slate-200">{row.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

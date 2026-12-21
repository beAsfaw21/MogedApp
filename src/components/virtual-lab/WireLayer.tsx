import { Trash2 } from 'lucide-react';
import { getComponentDefinition } from '../../content/virtualLab/componentRegistry';
import {
  buildWirePath,
  getTerminalWorldPosition,
} from '../../features/virtual-lab/circuitGraph';
import type {
  PendingConnectionDraft,
  TerminalSignalDomain,
  VirtualComponentInstance,
  VirtualComponentPosition,
  VirtualConnection,
} from '../../types/virtualLab';

interface WireLayerProps {
  components: VirtualComponentInstance[];
  connections: VirtualConnection[];
  selectedConnectionId: string | null;
  cycleConnectionIds: Set<string>;
  pendingConnection: PendingConnectionDraft | null;
  previewEndWorld: VirtualComponentPosition | null;
  previewStatus: 'neutral' | 'valid' | 'invalid';
  onSelectConnection: (connectionId: string) => void;
  onDeleteConnection: (connectionId: string) => void;
}

const DOMAIN_STROKE: Record<TerminalSignalDomain, string> = {
  baseband: 'var(--ml-accent)',
  passband: 'var(--ml-indigo)',
  any: 'var(--ml-text-body)',
  control: '#d97706',
};

const CYCLE_STROKE = '#e11d48';

export function WireLayer({
  components,
  connections,
  selectedConnectionId,
  cycleConnectionIds,
  pendingConnection,
  previewEndWorld,
  previewStatus,
  onSelectConnection,
  onDeleteConnection,
}: WireLayerProps) {
  const componentMap = new Map(components.map((c) => [c.id, c]));

  // Track sibling wires sharing the same source terminal to spread paths gently
  const sourceFanCount = new Map<string, number>();

  const renderedWires = connections
    .map((conn) => {
      const sourceComp = componentMap.get(conn.sourceComponentId);
      const targetComp = componentMap.get(conn.targetComponentId);
      if (!sourceComp || !targetComp) return null;

      const sourceDef = getComponentDefinition(sourceComp.definitionType);
      const targetDef = getComponentDefinition(targetComp.definitionType);
      if (!sourceDef || !targetDef) return null;

      const start = getTerminalWorldPosition(sourceComp, sourceDef, conn.sourceTerminalId);
      const end = getTerminalWorldPosition(targetComp, targetDef, conn.targetTerminalId);
      if (!start || !end) return null;

      const key = `${conn.sourceComponentId}:${conn.sourceTerminalId}`;
      const laneIdx = sourceFanCount.get(key) ?? 0;
      sourceFanCount.set(key, laneIdx + 1);
      const laneOffset = laneIdx === 0 ? 0 : laneIdx % 2 === 1 ? Math.ceil(laneIdx / 2) : -laneIdx / 2;

      const route = buildWirePath(start, end, laneOffset);
      const isSelected = conn.id === selectedConnectionId;
      const inCycle = cycleConnectionIds.has(conn.id);
      const strokeColor = inCycle ? CYCLE_STROKE : DOMAIN_STROKE[conn.signalDomain];

      return {
        conn,
        start,
        end,
        route,
        isSelected,
        inCycle,
        strokeColor,
        sourceName: sourceComp.displayName,
        targetName: targetComp.displayName,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Selected wire floating delete trigger rendered cleanly inside world layer
  const selectedWire = renderedWires.find((w) => w.isSelected) ?? null;

  // Live preview wire when connecting
  let previewRoute: { d: string; end: VirtualComponentPosition } | null = null;
  if (pendingConnection && previewEndWorld) {
    const sourceComp = componentMap.get(pendingConnection.sourceComponentId);
    const sourceDef = sourceComp
      ? getComponentDefinition(sourceComp.definitionType)
      : undefined;
    const start =
      sourceComp && sourceDef
        ? getTerminalWorldPosition(
            sourceComp,
            sourceDef,
            pendingConnection.sourceTerminalId
          )
        : null;
    if (start) {
      const route = buildWirePath(start, previewEndWorld, 0);
      previewRoute = { d: route.d, end: previewEndWorld };
    }
  }

  const previewStroke =
    previewStatus === 'valid'
      ? '#059669'
      : previewStatus === 'invalid'
      ? '#e11d48'
      : 'var(--ml-accent)';

  return (
    <>
      <svg
        aria-label="Circuit connections layer"
        className="pointer-events-none absolute left-0 top-0 overflow-visible z-[5]"
        width="1"
        height="1"
      >
        <defs>
          <marker
            id="vlab-arrow-baseband"
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--ml-accent)" />
          </marker>
          <marker
            id="vlab-arrow-passband"
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--ml-indigo)" />
          </marker>
          <marker
            id="vlab-arrow-any"
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--ml-text-body)" />
          </marker>
          <marker
            id="vlab-arrow-control"
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#d97706" />
          </marker>
          <marker
            id="vlab-arrow-cycle"
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill={CYCLE_STROKE} />
          </marker>
        </defs>

        {renderedWires.map((wire) => {
          const markerId = wire.inCycle
            ? 'url(#vlab-arrow-cycle)'
            : `url(#vlab-arrow-${wire.conn.signalDomain})`;

          return (
            <g key={wire.conn.id} data-connection-id={wire.conn.id}>
              {/* Selection halo */}
              {wire.isSelected && (
                <path
                  d={wire.route.d}
                  fill="none"
                  stroke={wire.strokeColor}
                  strokeWidth={7.5}
                  strokeOpacity={0.22}
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
              )}

              {/* Visible signal wire */}
              <path
                d={wire.route.d}
                fill="none"
                stroke={wire.strokeColor}
                strokeWidth={wire.isSelected ? 2.75 : wire.inCycle ? 2.4 : 2}
                strokeDasharray={wire.inCycle ? '6 4' : undefined}
                strokeLinecap="round"
                markerEnd={markerId}
                className="pointer-events-none transition-[stroke-width] duration-100"
              />

              {/* Source anchor dot */}
              <circle
                cx={wire.start.x}
                cy={wire.start.y}
                r={wire.isSelected ? 3.5 : 2.5}
                fill={wire.strokeColor}
                className="pointer-events-none"
              />

              {/* Generous invisible hit path so clicking/tapping wires is effortless */}
              <path
                d={wire.route.d}
                fill="none"
                stroke="transparent"
                strokeWidth={14}
                strokeLinecap="round"
                role="button"
                tabIndex={0}
                aria-label={`Wire from ${wire.sourceName} to ${wire.targetName} (${wire.conn.signalDomain})${wire.inCycle ? ', unsupported feedback loop' : ''}`}
                aria-pressed={wire.isSelected}
                style={{ pointerEvents: 'stroke' }}
                className="cursor-pointer focus:outline-none"
                onPointerDown={(e) => {
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectConnection(wire.conn.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectConnection(wire.conn.id);
                  } else if (e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    e.stopPropagation();
                    onDeleteConnection(wire.conn.id);
                  }
                }}
              />
            </g>
          );
        })}

        {/* Active wire preview while connecting */}
        {previewRoute && (
          <g className="pointer-events-none">
            <path
              d={previewRoute.d}
              fill="none"
              stroke={previewStroke}
              strokeWidth={2.25}
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
            <circle
              cx={previewRoute.end.x}
              cy={previewRoute.end.y}
              r={4}
              fill={previewStroke}
            />
          </g>
        )}
      </svg>

      {/* Floating delete action at midpoint of selected wire */}
      {selectedWire && (
        <button
          type="button"
          data-wire-action="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onDeleteConnection(selectedWire.conn.id);
          }}
          style={{
            left: `${selectedWire.route.midX}px`,
            top: `${selectedWire.route.midY}px`,
            transform: 'translate(-50%, -50%)',
          }}
          title="Delete selected wire (Delete)"
          aria-label={`Delete wire from ${selectedWire.sourceName} to ${selectedWire.targetName}`}
          className="pointer-events-auto absolute z-30 inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/50 bg-[var(--ml-bg-surface)] text-rose-600 dark:text-rose-400 shadow-md hover:bg-rose-500/12 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </>
  );
}

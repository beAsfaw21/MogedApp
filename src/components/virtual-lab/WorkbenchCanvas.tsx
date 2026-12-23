import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Grid,
  Hand,
  LocateFixed,
  Maximize2,
  MousePointer2,
  Plus,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getCategoryMeta,
  getComponentDefinition,
} from '../../content/virtualLab/componentRegistry';
import {
  getTerminalConnectionCount,
  getTerminalWorldPosition,
  validateConnection,
  type CandidateConnection,
} from '../../features/virtual-lab/circuitGraph';
import {
  WORKBENCH_GRID_SIZE,
  WORKBENCH_MAX_ZOOM,
  WORKBENCH_MIN_ZOOM,
  WORKBENCH_ZOOM_STEP,
  computeFitViewport,
  computeZoomAtPoint,
  screenToWorld,
  snapPositionToGrid,
} from '../../features/virtual-lab/virtualLabState';
import type {
  CircuitGraphAnalysis,
  PendingConnectionDraft,
  VirtualComponentInstance,
  VirtualComponentPosition,
  VirtualConnection,
  VirtualLabViewport,
} from '../../types/virtualLab';
import { CATEGORY_ACCENT_STYLES, ComponentSymbol } from './ComponentSymbol';
import { VIRTUAL_LAB_DRAG_MIME } from './ComponentLibraryPanel';
import { WireLayer } from './WireLayer';

interface WorkbenchCanvasProps {
  components: VirtualComponentInstance[];
  connections: VirtualConnection[];
  selectedComponentId: string | null;
  selectedConnectionId: string | null;
  pendingConnection: PendingConnectionDraft | null;
  graphAnalysis: CircuitGraphAnalysis;
  viewport: VirtualLabViewport;
  gridSnapEnabled: boolean;
  activeDragType?: string | null;
  onDragTypeChange?: (definitionType: string | null) => void;
  onSelectComponent: (id: string | null) => void;
  onSelectConnection: (id: string | null) => void;
  onStartConnection: (draft: PendingConnectionDraft) => void;
  onCancelConnection: () => void;
  onCreateConnection: (candidate: CandidateConnection) => void;
  onDeleteConnection: (id: string) => void;
  onAddComponentAt: (definitionType: string, position: VirtualComponentPosition) => void;
  onMoveComponent: (id: string, position: VirtualComponentPosition, snap?: boolean) => void;
  onDuplicateComponent: (id: string) => void;
  onDeleteComponent: (id: string) => void;
  onChangeViewport: (viewport: Partial<VirtualLabViewport>) => void;
  onResetViewport: () => void;
  onToggleGridSnap: () => void;
  onQuickAddStarter: (definitionType: string) => void;
  onOpenExperiments?: () => void;
  isRfToolsOpen?: boolean;
}

type PointerDragState =
  | {
      kind: 'component';
      componentId: string;
      pointerId: number;
      startScreenX: number;
      startScreenY: number;
      startWorldX: number;
      startWorldY: number;
    }
  | {
      kind: 'pan';
      pointerId: number;
      startScreenX: number;
      startScreenY: number;
      startPanX: number;
      startPanY: number;
    };

export function WorkbenchCanvas({
  components,
  connections,
  selectedComponentId,
  selectedConnectionId,
  pendingConnection,
  graphAnalysis,
  viewport,
  gridSnapEnabled,
  activeDragType = null,
  onDragTypeChange,
  onSelectComponent,
  onSelectConnection,
  onStartConnection,
  onCancelConnection,
  onCreateConnection,
  onDeleteConnection,
  onAddComponentAt,
  onMoveComponent,
  onDuplicateComponent,
  onDeleteComponent,
  onChangeViewport,
  onResetViewport,
  onToggleGridSnap,
  onQuickAddStarter,
  onOpenExperiments,
  isRfToolsOpen = false,
}: WorkbenchCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<PointerDragState | null>(null);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const [toolMode, setToolMode] = useState<'select' | 'pan'>('select');
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isDropActive, setIsDropActive] = useState(false);
  const [dropPreview, setDropPreview] = useState<{
    definitionType: string;
    position: VirtualComponentPosition;
  } | null>(null);
  const [cursorWorld, setCursorWorld] = useState<VirtualComponentPosition | null>(null);
  const [hoveredTerminal, setHoveredTerminal] = useState<{
    componentId: string;
    terminalId: string;
  } | null>(null);
  const [introDismissed, setIntroDismissed] = useState(false);

  useEffect(() => {
    if (components.length > 0) {
      setIntroDismissed(false);
    }
  }, [components.length]);

  useEffect(() => {
    if (!activeDragType) {
      setIsDropActive(false);
      setDropPreview(null);
    }
  }, [activeDragType]);

  const selectedComponent =
    components.find((c) => c.id === selectedComponentId) ?? null;

  const cycleComponentIds = useMemo(
    () => new Set(graphAnalysis.cycles.flatMap((c) => c.componentIds)),
    [graphAnalysis.cycles]
  );
  const cycleConnectionIds = useMemo(
    () => new Set(graphAnalysis.cycles.flatMap((c) => c.connectionIds)),
    [graphAnalysis.cycles]
  );
  const missingRequiredSet = useMemo(
    () =>
      new Set(
        graphAnalysis.incompleteRequiredInputs.map(
          (item) => `${item.componentId}:${item.terminalId}`
        )
      ),
    [graphAnalysis.incompleteRequiredInputs]
  );

  // Pending wire hover validation & snapped preview target
  const wirePreview = useMemo(() => {
    if (!pendingConnection) {
      return {
        endWorld: null as VirtualComponentPosition | null,
        status: 'neutral' as 'neutral' | 'valid' | 'invalid',
        feedbackText: null as string | null,
      };
    }

    const sourceComp = components.find((c) => c.id === pendingConnection.sourceComponentId);
    const sourceDef = sourceComp
      ? getComponentDefinition(sourceComp.definitionType)
      : undefined;
    const sourceTerm = sourceDef?.terminals.find(
      (t) => t.id === pendingConnection.sourceTerminalId
    );
    const baseText =
      sourceComp && sourceTerm
        ? `Wiring from ${sourceComp.displayName} (${sourceTerm.name} · ${sourceTerm.domain}) — select a highlighted input`
        : 'Select a compatible input terminal to finish wiring';

    if (hoveredTerminal) {
      const targetComp = components.find((c) => c.id === hoveredTerminal.componentId);
      const targetDef = targetComp
        ? getComponentDefinition(targetComp.definitionType)
        : undefined;
      const targetPos =
        targetComp && targetDef
          ? getTerminalWorldPosition(targetComp, targetDef, hoveredTerminal.terminalId)
          : null;

      if (
        hoveredTerminal.componentId === pendingConnection.sourceComponentId &&
        hoveredTerminal.terminalId === pendingConnection.sourceTerminalId
      ) {
        return {
          endWorld: cursorWorld,
          status: 'neutral' as const,
          feedbackText: baseText,
        };
      }

      const check = validateConnection(
        { components, connections },
        {
          sourceComponentId: pendingConnection.sourceComponentId,
          sourceTerminalId: pendingConnection.sourceTerminalId,
          targetComponentId: hoveredTerminal.componentId,
          targetTerminalId: hoveredTerminal.terminalId,
        }
      );

      if (check.valid) {
        const targetTerm = targetDef?.terminals.find(
          (t) => t.id === hoveredTerminal.terminalId
        );
        return {
          endWorld: targetPos ?? cursorWorld,
          status: 'valid' as const,
          feedbackText:
            sourceComp && sourceTerm && targetComp && targetTerm
              ? `Connect ${sourceComp.displayName} (${sourceTerm.name}) → ${targetComp.displayName} (${targetTerm.name})`
              : 'Click to connect',
        };
      }

      return {
        endWorld: targetPos ?? cursorWorld,
        status: 'invalid' as const,
        feedbackText: check.reason ?? 'Terminals are not compatible.',
      };
    }

    return {
      endWorld: cursorWorld,
      status: 'neutral' as const,
      feedbackText: baseText,
    };
  }, [components, connections, cursorWorld, hoveredTerminal, pendingConnection]);

  // Non-passive wheel listener for smooth zoom centered at pointer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const anchorX = e.clientX - rect.left;
      const anchorY = e.clientY - rect.top;

      // Trackpad pinch (ctrlKey) or mouse wheel zoom
      const deltaFactor = e.ctrlKey ? -e.deltaY * 0.01 : -Math.sign(e.deltaY) * 0.1;
      const current = viewportRef.current;
      const next = computeZoomAtPoint(
        current,
        current.zoom + deltaFactor,
        anchorX,
        anchorY,
        rect.width,
        rect.height
      );
      onChangeViewport(next);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onChangeViewport]);

  // Keyboard shortcuts when canvas or a node is focused
  useEffect(() => {
    const isEditableElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      if (e.code === 'Space' && !spacePressed) {
        setSpacePressed(true);
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedConnectionId) {
          e.preventDefault();
          onDeleteConnection(selectedConnectionId);
        } else if (selectedComponentId) {
          e.preventDefault();
          onDeleteComponent(selectedComponentId);
        }
      } else if (e.key === 'Escape') {
        if (pendingConnection) {
          onCancelConnection();
        } else if (selectedConnectionId) {
          onSelectConnection(null);
        } else if (selectedComponentId) {
          onSelectComponent(null);
        }
      } else if (
        selectedComponent &&
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? WORKBENCH_GRID_SIZE * 2 : gridSnapEnabled ? WORKBENCH_GRID_SIZE : 4;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        onMoveComponent(
          selectedComponent.id,
          {
            x: selectedComponent.position.x + dx,
            y: selectedComponent.position.y + dy,
          },
          gridSnapEnabled
        );
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    const handleBlur = () => {
      setSpacePressed(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [
    gridSnapEnabled,
    onCancelConnection,
    onDeleteComponent,
    onDeleteConnection,
    onMoveComponent,
    onSelectComponent,
    onSelectConnection,
    pendingConnection,
    selectedComponent,
    selectedComponentId,
    selectedConnectionId,
    spacePressed,
  ]);

  const handleBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isMiddleButton = e.button === 1;
    const isLeftButton = e.button === 0;
    if (!isMiddleButton && !isLeftButton) return;

    // Clicking empty background cancels active wiring or clears selection
    if (isLeftButton && toolMode === 'select' && !spacePressed) {
      if (pendingConnection) {
        onCancelConnection();
        return;
      }
      if (selectedConnectionId) {
        onSelectConnection(null);
      } else {
        onSelectComponent(null);
      }
    }

    const el = containerRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);

    dragRef.current = {
      kind: 'pan',
      pointerId: e.pointerId,
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      startPanX: viewport.panX,
      startPanY: viewport.panY,
    };
    setIsPanning(true);
  };

  const handleComponentPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    comp: VirtualComponentInstance
  ) => {
    if (toolMode === 'pan' || spacePressed || e.button === 1) {
      // Let event bubble to start canvas panning instead of moving component
      return;
    }
    if (e.button !== 0) return;

    // Prevent component dragging while clicking terminals or node action buttons
    if (
      (e.target as HTMLElement).closest(
        'button[data-node-action="true"], button[data-terminal-button="true"]'
      )
    ) {
      return;
    }

    // Do not accidentally drag nodes while actively drawing a wire
    if (pendingConnection) {
      e.stopPropagation();
      return;
    }

    e.stopPropagation();
    onSelectComponent(comp.id);

    const el = containerRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);

    dragRef.current = {
      kind: 'component',
      componentId: comp.id,
      pointerId: e.pointerId,
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      startWorldX: comp.position.x,
      startWorldY: comp.position.y,
    };
    setDraggingId(comp.id);
  };

  const handleTerminalClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    componentId: string,
    terminalId: string,
    direction: 'input' | 'output'
  ) => {
    e.stopPropagation();
    if (spacePressed || toolMode === 'pan') return;

    if (!pendingConnection) {
      onStartConnection({ sourceComponentId: componentId, sourceTerminalId: terminalId });
      return;
    }

    // Clicking the active source terminal again cancels wiring
    if (
      pendingConnection.sourceComponentId === componentId &&
      pendingConnection.sourceTerminalId === terminalId
    ) {
      onCancelConnection();
      return;
    }

    // Clicking a different output terminal switches wiring source seamlessly
    if (direction === 'output') {
      onStartConnection({ sourceComponentId: componentId, sourceTerminalId: terminalId });
      return;
    }

    // Completing connection on an input terminal (validation enforced in reducer)
    onCreateConnection({
      sourceComponentId: pendingConnection.sourceComponentId,
      sourceTerminalId: pendingConnection.sourceTerminalId,
      targetComponentId: componentId,
      targetTerminalId: terminalId,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const world = screenToWorld(
        e.clientX - rect.left,
        e.clientY - rect.top,
        viewport,
        rect.width,
        rect.height
      );
      setCursorWorld({ x: Math.round(world.x), y: Math.round(world.y) });
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startScreenX;
    const dy = e.clientY - drag.startScreenY;

    if (drag.kind === 'pan') {
      onChangeViewport({
        panX: drag.startPanX + dx,
        panY: drag.startPanY + dy,
      });
    } else if (drag.kind === 'component') {
      const nextX = drag.startWorldX + dx / viewport.zoom;
      const nextY = drag.startWorldY + dy / viewport.zoom;
      onMoveComponent(drag.componentId, { x: nextX, y: nextY }, gridSnapEnabled);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const el = containerRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsPanning(false);
    setDraggingId(null);
  };

  const computeSnappedDropPosition = (
    clientX: number,
    clientY: number,
    definitionType: string
  ): VirtualComponentPosition | null => {
    const def = getComponentDefinition(definitionType);
    const el = containerRef.current;
    if (!def || !el) return null;

    const rect = el.getBoundingClientRect();
    const world = screenToWorld(
      clientX - rect.left,
      clientY - rect.top,
      viewport,
      rect.width,
      rect.height
    );
    setCursorWorld({ x: Math.round(world.x), y: Math.round(world.y) });
    return snapPositionToGrid(
      {
        x: world.x - def.defaultDimensions.width / 2,
        y: world.y - def.defaultDimensions.height / 2,
      },
      gridSnapEnabled
    );
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const hasComponentMime =
      e.dataTransfer.types.includes(VIRTUAL_LAB_DRAG_MIME) ||
      e.dataTransfer.types.includes('text/plain') ||
      Boolean(activeDragType);
    if (!hasComponentMime) return;

    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDropActive) setIsDropActive(true);

    if (activeDragType) {
      const snapped = computeSnappedDropPosition(e.clientX, e.clientY, activeDragType);
      if (snapped) {
        setDropPreview({ definitionType: activeDragType, position: snapped });
      }
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDropActive(false);
    setDropPreview(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const defType =
      e.dataTransfer.getData(VIRTUAL_LAB_DRAG_MIME) ||
      e.dataTransfer.getData('text/plain') ||
      activeDragType;

    setIsDropActive(false);
    const cachedPreview = dropPreview;
    setDropPreview(null);
    onDragTypeChange?.(null);

    if (!defType) return;
    const def = getComponentDefinition(defType);
    if (!def) return;

    const dropPos =
      cachedPreview && cachedPreview.definitionType === defType
        ? cachedPreview.position
        : computeSnappedDropPosition(e.clientX, e.clientY, defType);
    if (!dropPos) return;

    onAddComponentAt(defType, dropPos);
  };

  const handleZoomBy = (delta: number) => {
    const el = containerRef.current;
    if (!el) {
      onChangeViewport({ zoom: viewport.zoom + delta });
      return;
    }
    const rect = el.getBoundingClientRect();
    const next = computeZoomAtPoint(
      viewport,
      viewport.zoom + delta,
      rect.width / 2,
      rect.height / 2,
      rect.width,
      rect.height
    );
    onChangeViewport(next);
  };

  const handleFitView = () => {
    const el = containerRef.current;
    if (!el) {
      onResetViewport();
      return;
    }
    const rect = el.getBoundingClientRect();
    onChangeViewport(computeFitViewport(components, rect.width, rect.height));
  };

  // Scaled dot grid pattern synced with viewport pan/zoom
  const gridStep = WORKBENCH_GRID_SIZE * viewport.zoom;
  const gridOffsetX = `calc(50% + ${viewport.panX}px)`;
  const gridOffsetY = `calc(50% + ${viewport.panY}px)`;

  const canvasCursorClass = isPanning
    ? 'cursor-grabbing'
    : pendingConnection
    ? 'cursor-crosshair'
    : toolMode === 'pan' || spacePressed
    ? 'cursor-grab'
    : 'cursor-default';

  return (
    <div className="relative flex flex-1 min-w-0 min-h-[380px] sm:min-h-[440px] lg:min-h-0 flex-col overflow-hidden bg-[var(--ml-bg-plot)]">
      {/* Main interactive viewport */}
      <div
        ref={containerRef}
        role="region"
        aria-label="Virtual Lab interactive workbench canvas"
        tabIndex={0}
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={() => {
          if (!dragRef.current) setCursorWorld(null);
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex-1 overflow-hidden touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ml-accent)] ${canvasCursorClass} ${
          isDropActive ? 'ring-2 ring-inset ring-[var(--ml-accent)]/70' : ''
        }`}
        style={{
          backgroundImage:
            'radial-gradient(circle, color-mix(in srgb, var(--ml-border-strong) 82%, transparent) 1px, transparent 1px)',
          backgroundSize: `${gridStep}px ${gridStep}px`,
          backgroundPosition: `${gridOffsetX} ${gridOffsetY}`,
        }}
      >
        {/* Subtle world origin crosshair */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            left: `calc(50% + ${viewport.panX}px)`,
            top: `calc(50% + ${viewport.panY}px)`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div className="h-5 w-px bg-[var(--ml-accent)]/35 mx-auto" />
          <div className="h-px w-5 bg-[var(--ml-accent)]/35 -mt-[10.5px]" />
        </div>

        {/* Transformed world layer */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 origin-top-left"
          style={{
            transform: `translate3d(${viewport.panX}px, ${viewport.panY}px, 0) scale(${viewport.zoom})`,
          }}
        >
          {/* Circuit connection wires + live preview */}
          <WireLayer
            components={components}
            connections={connections}
            selectedConnectionId={selectedConnectionId}
            cycleConnectionIds={cycleConnectionIds}
            pendingConnection={pendingConnection}
            previewEndWorld={wirePreview.endWorld}
            previewStatus={wirePreview.status}
            onSelectConnection={onSelectConnection}
            onDeleteConnection={onDeleteConnection}
          />

          {/* Placed component nodes */}
          {components.map((comp) => {
            const def = getComponentDefinition(comp.definitionType);
            if (!def) return null;

            const isSelected = comp.id === selectedComponentId;
            const isDragging = comp.id === draggingId;
            const inCycle = cycleComponentIds.has(comp.id);
            const accent = CATEGORY_ACCENT_STYLES[def.category];
            const inputs = def.terminals.filter((t) => t.direction === 'input');
            const outputs = def.terminals.filter((t) => t.direction === 'output');

            return (
              <div
                key={comp.id}
                role="button"
                tabIndex={0}
                aria-label={`${comp.displayName}, ${getCategoryMeta(def.category).label}, at coordinates ${comp.position.x}, ${comp.position.y}`}
                aria-pressed={isSelected}
                onPointerDown={(e) => handleComponentPointerDown(e, comp)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (pendingConnection) return;
                  if (!spacePressed && toolMode === 'select') {
                    onSelectComponent(comp.id);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectComponent(comp.id);
                  }
                }}
                style={{
                  transform: `translate3d(${comp.position.x}px, ${comp.position.y}px, 0)`,
                  width: `${comp.dimensions.width}px`,
                  height: `${comp.dimensions.height}px`,
                }}
                className={`pointer-events-auto absolute left-0 top-0 flex flex-col justify-between rounded-xl border bg-[var(--ml-bg-surface)] px-3 py-2.5 transition-shadow duration-150 ${
                  isSelected
                    ? 'border-[var(--ml-accent)] ring-2 ring-[var(--ml-accent)]/30 shadow-lg z-20'
                    : inCycle
                    ? 'border-rose-500/75 ring-1 ring-rose-500/30 shadow-sm z-10'
                    : 'border-[var(--ml-border-strong)] shadow-sm hover:border-[var(--ml-accent)]/60 z-10'
                } ${
                  isDragging
                    ? 'cursor-grabbing'
                    : pendingConnection
                    ? 'cursor-default'
                    : toolMode === 'pan' || spacePressed
                    ? 'cursor-grab'
                    : 'cursor-move'
                } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]`}
              >
                {/* Floating quick actions for selected component */}
                {isSelected && (
                  <div className="absolute -top-9 right-0 flex items-center gap-0.5 rounded-lg border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] p-0.5 shadow-md">
                    <button
                      type="button"
                      data-node-action="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateComponent(comp.id);
                      }}
                      title="Duplicate component"
                      aria-label={`Duplicate ${comp.displayName}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-node-action="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteComponent(comp.id);
                      }}
                      title="Delete component (Delete)"
                      aria-label={`Delete ${comp.displayName}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* Input terminals (left side) */}
                {inputs.map((term, idx) => {
                  const pct = ((idx + 1) / (inputs.length + 1)) * 100;
                  const connCount = getTerminalConnectionCount(
                    connections,
                    comp.id,
                    term.id,
                    'input'
                  );
                  const isConnected = connCount > 0;
                  const isMissingReq = missingRequiredSet.has(`${comp.id}:${term.id}`);

                  let compatState: 'idle' | 'valid' | 'invalid' = 'idle';
                  let title = `${term.name} (input · ${term.domain}${term.required ? ', required' : ', optional'})`;
                  if (pendingConnection) {
                    const check = validateConnection(
                      { components, connections },
                      {
                        sourceComponentId: pendingConnection.sourceComponentId,
                        sourceTerminalId: pendingConnection.sourceTerminalId,
                        targetComponentId: comp.id,
                        targetTerminalId: term.id,
                      }
                    );
                    compatState = check.valid ? 'valid' : 'invalid';
                    title = check.valid
                      ? `Connect to ${comp.displayName} (${term.name})`
                      : check.reason ?? title;
                  } else if (isConnected) {
                    title += ' — connected';
                  }

                  const dotClass =
                    compatState === 'valid'
                      ? 'border-emerald-600 bg-emerald-500 ring-4 ring-emerald-500/25 scale-115'
                      : compatState === 'invalid'
                      ? 'border-rose-500/50 bg-[var(--ml-bg-plot)] opacity-55'
                      : isConnected
                      ? term.domain === 'passband'
                        ? 'border-[var(--ml-indigo)] bg-[var(--ml-indigo)]'
                        : 'border-[var(--ml-accent)] bg-[var(--ml-accent)]'
                      : isMissingReq
                      ? 'border-amber-600/80 bg-[var(--ml-bg-plot)]'
                      : 'border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] group-hover/term:border-[var(--ml-accent)]';

                  return (
                    <button
                      key={term.id}
                      type="button"
                      data-terminal-button="true"
                      style={{ top: `${pct}%` }}
                      title={title}
                      aria-label={`${comp.displayName} ${term.name} input (${term.domain})`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                      }}
                      onPointerEnter={() =>
                        setHoveredTerminal({ componentId: comp.id, terminalId: term.id })
                      }
                      onPointerLeave={() =>
                        setHoveredTerminal((prev) =>
                          prev &&
                          prev.componentId === comp.id &&
                          prev.terminalId === term.id
                            ? null
                            : prev
                        )
                      }
                      onClick={(e) => handleTerminalClick(e, comp.id, term.id, 'input')}
                      className="group/term absolute -left-[12px] -translate-y-1/2 flex h-6 items-center pl-[5px] cursor-crosshair focus-visible:outline-none"
                    >
                      <span
                        className={`h-3.5 w-3.5 rounded-full border-2 transition-all duration-120 group-focus-visible/term:ring-2 group-focus-visible/term:ring-[var(--ml-accent)] ${dotClass}`}
                      />
                      <span className="ml-1.5 font-mono text-[9.5px] leading-none text-[var(--ml-text-muted)] pointer-events-none">
                        {term.name}
                        {term.required && !isConnected ? '*' : ''}
                      </span>
                    </button>
                  );
                })}

                {/* Output terminals (right side) */}
                {outputs.map((term, idx) => {
                  const pct = ((idx + 1) / (outputs.length + 1)) * 100;
                  const connCount = getTerminalConnectionCount(
                    connections,
                    comp.id,
                    term.id,
                    'output'
                  );
                  const isConnected = connCount > 0;
                  const isActiveSource =
                    pendingConnection?.sourceComponentId === comp.id &&
                    pendingConnection?.sourceTerminalId === term.id;

                  const title = isActiveSource
                    ? `Wiring from ${term.name} — click again or press Esc to cancel`
                    : `${term.name} (output · ${term.domain}${isConnected ? `, ${connCount} connected` : ''}) — click to wire`;

                  const dotClass = isActiveSource
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)] ring-4 ring-[var(--ml-accent)]/25 scale-115'
                    : isConnected
                    ? term.domain === 'passband'
                      ? 'border-[var(--ml-indigo)] bg-[var(--ml-indigo)]'
                      : 'border-[var(--ml-accent)] bg-[var(--ml-accent)]'
                    : term.domain === 'passband'
                    ? 'border-[var(--ml-indigo)]/80 bg-[var(--ml-bg-surface)] group-hover/term:bg-[var(--ml-indigo-soft)]'
                    : 'border-[var(--ml-accent)]/85 bg-[var(--ml-bg-surface)] group-hover/term:bg-[var(--ml-accent-soft)]';

                  return (
                    <button
                      key={term.id}
                      type="button"
                      data-terminal-button="true"
                      style={{ top: `${pct}%` }}
                      title={title}
                      aria-label={`${comp.displayName} ${term.name} output (${term.domain})`}
                      aria-pressed={isActiveSource}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                      }}
                      onPointerEnter={() =>
                        setHoveredTerminal({ componentId: comp.id, terminalId: term.id })
                      }
                      onPointerLeave={() =>
                        setHoveredTerminal((prev) =>
                          prev &&
                          prev.componentId === comp.id &&
                          prev.terminalId === term.id
                            ? null
                            : prev
                        )
                      }
                      onClick={(e) => handleTerminalClick(e, comp.id, term.id, 'output')}
                      className="group/term absolute -right-[12px] -translate-y-1/2 flex h-6 items-center pr-[5px] cursor-crosshair focus-visible:outline-none"
                    >
                      <span className="mr-1.5 font-mono text-[10.5px] leading-none text-[var(--ml-text-muted)] pointer-events-none">
                        {term.name}
                      </span>
                      <span
                        className={`h-3.5 w-3.5 rounded-full border-2 transition-all duration-120 group-focus-visible/term:ring-2 group-focus-visible/term:ring-[var(--ml-accent)] ${dotClass}`}
                      />
                    </button>
                  );
                })}

                {/* Component body */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className={`font-mono text-[10.5px] font-semibold uppercase tracking-wider ${accent.labelClass}`}>
                    {def.category === 'measurement' ? 'INST' : def.category.slice(0, 4)}
                  </span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--ml-text-muted)]">
                    {def.shortName}
                  </span>
                </div>

                <div className="flex items-center justify-center">
                  <ComponentSymbol
                    symbolCode={def.symbolCode}
                    category={def.category}
                    className="h-6.5 w-11"
                  />
                </div>

                <div className="truncate text-center text-[13px] font-semibold text-[var(--ml-text-primary)] leading-tight">
                  {comp.displayName}
                </div>
              </div>
            );
          })}

          {/* Live ghost placement preview while dragging from library */}
          {dropPreview && (() => {
            const def = getComponentDefinition(dropPreview.definitionType);
            if (!def) return null;
            const accent = CATEGORY_ACCENT_STYLES[def.category];
            const inputs = def.terminals.filter((t) => t.direction === 'input');
            const outputs = def.terminals.filter((t) => t.direction === 'output');

            return (
              <div
                aria-hidden="true"
                style={{
                  transform: `translate3d(${dropPreview.position.x}px, ${dropPreview.position.y}px, 0)`,
                  width: `${def.defaultDimensions.width}px`,
                  height: `${def.defaultDimensions.height}px`,
                }}
                className="pointer-events-none absolute left-0 top-0 z-30 flex flex-col justify-between rounded-xl border-2 border-dashed border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]/80 px-3 py-2.5 shadow-md backdrop-blur-[1px]"
              >
                {inputs.map((term, idx) => (
                  <span
                    key={term.id}
                    style={{ top: `${((idx + 1) / (inputs.length + 1)) * 100}%` }}
                    className="absolute -left-[6px] h-3 w-3 -translate-y-1/2 rounded-full border-2 border-[var(--ml-accent)] bg-[var(--ml-bg-surface)]"
                  />
                ))}
                {outputs.map((term, idx) => (
                  <span
                    key={term.id}
                    style={{ top: `${((idx + 1) / (outputs.length + 1)) * 100}%` }}
                    className="absolute -right-[6px] h-3 w-3 -translate-y-1/2 rounded-full border-2 border-[var(--ml-accent)] bg-[var(--ml-bg-surface)]"
                  />
                ))}

                <div className="flex items-center justify-between gap-2 px-1">
                  <span className={`font-mono text-[9.5px] font-semibold uppercase tracking-wider ${accent.labelClass}`}>
                    Drop
                  </span>
                  <span className="font-mono text-[9.5px] tabular-nums text-[var(--ml-accent-text)]">
                    {dropPreview.position.x}, {dropPreview.position.y}
                  </span>
                </div>
                <div className="flex items-center justify-center opacity-85">
                  <ComponentSymbol
                    symbolCode={def.symbolCode}
                    category={def.category}
                    className="h-6.5 w-11"
                  />
                </div>
                <div className="truncate text-center text-[11.5px] font-semibold text-[var(--ml-accent-text)] leading-tight">
                  {def.displayName}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Workspace-first dismissible introduction (temporarily hidden while RF Tools drawer is open) */}
        {components.length === 0 && !isDropActive && !introDismissed && !isRfToolsOpen && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-3 py-12">
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto relative w-full max-w-[520px] max-h-full overflow-y-auto rounded-2xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/92 px-5 py-5 sm:px-7 sm:py-6 text-center shadow-sm backdrop-blur-sm"
            >
              <button
                type="button"
                onClick={() => setIntroDismissed(true)}
                aria-label="Dismiss introduction"
                className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <h2 className="font-display text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-[var(--ml-text-primary)] pr-6 sm:pr-0 leading-snug">
                Build your first communication circuit
              </h2>
              <p className="mt-2 mx-auto max-w-[44ch] text-sm leading-relaxed text-[var(--ml-text-body)]">
                Place components from the Equipment Library, connect them, configure their parameters, and run your simulation.
              </p>
              <p className="mt-3 text-[13px] font-semibold tracking-wide text-[var(--ml-accent-text)]">
                Place → Connect → Configure → Run
              </p>
              {onOpenExperiments && (
                <div className="mt-4 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={onOpenExperiments}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-4 py-1.5 text-[13px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
                  >
                    <span>Need guidance?</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Active wiring feedback bar (desktop & mobile cancel control) */}
        {pendingConnection && wirePreview.feedbackText && (
          <div
            role="status"
            aria-live="polite"
            className={`absolute left-1/2 top-3 z-30 flex max-w-[calc(100%-7.5rem)] -translate-x-1/2 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-md backdrop-blur-sm ${
              wirePreview.status === 'valid'
                ? 'border-emerald-500/50 bg-[var(--ml-bg-surface)]/95 text-emerald-700 dark:text-emerald-300'
                : wirePreview.status === 'invalid'
                ? 'border-rose-500/50 bg-[var(--ml-bg-surface)]/95 text-rose-700 dark:text-rose-300'
                : 'border-[var(--ml-accent)]/50 bg-[var(--ml-bg-surface)]/95 text-[var(--ml-text-primary)]'
            }`}
          >
            <span className="truncate">{wirePreview.feedbackText}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancelConnection();
              }}
              aria-label="Cancel wiring"
              className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs font-semibold text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] shrink-0 cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Cancel</span>
            </button>
          </div>
        )}

        {/* Top-left tool switcher (Select / Pan / Grid Snap) */}
        <div
          className="absolute left-3 top-3 z-30 flex items-center gap-1 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/95 p-1 shadow-sm backdrop-blur-sm"
          role="toolbar"
          aria-label="Workbench interaction tools"
        >
          <button
            type="button"
            onClick={() => setToolMode('select')}
            aria-pressed={toolMode === 'select'}
            title="Select and move components"
            aria-label="Select tool"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
              toolMode === 'select'
                ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <MousePointer2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setToolMode('pan')}
            aria-pressed={toolMode === 'pan'}
            title="Pan canvas (or hold Space and drag)"
            aria-label="Pan tool"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
              toolMode === 'pan'
                ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <Hand className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="mx-0.5 h-5 w-px bg-[var(--ml-border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={onToggleGridSnap}
            aria-pressed={gridSnapEnabled}
            title={gridSnapEnabled ? 'Snap to 24px grid: On' : 'Snap to grid: Off'}
            aria-label="Toggle snap to grid"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
              gridSnapEnabled
                ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <Grid className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom HUD & zoom toolbar row (prevents overlap on narrow canvases) */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-30 flex items-end justify-between gap-2">
          <div className="hidden sm:flex min-w-0 shrink items-center gap-2 rounded-md border border-[var(--ml-border)]/80 bg-[var(--ml-bg-surface)]/88 px-2.5 py-1 font-mono text-xs tabular-nums text-[var(--ml-text-muted)] backdrop-blur-sm">
            <span className="truncate">
              {cursorWorld
                ? `x: ${cursorWorld.x}, y: ${cursorWorld.y}`
                : `pan: ${viewport.panX}, ${viewport.panY}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{gridSnapEnabled ? `grid ${WORKBENCH_GRID_SIZE}` : 'free move'}</span>
          </div>

          <div
            className="pointer-events-auto ml-auto flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/95 p-0.5 shadow-sm backdrop-blur-sm"
            role="toolbar"
            aria-label="Zoom controls"
          >
            <button
              type="button"
              onClick={() => handleZoomBy(-WORKBENCH_ZOOM_STEP)}
              disabled={viewport.zoom <= WORKBENCH_MIN_ZOOM}
              title="Zoom out"
              aria-label="Zoom out"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-[44px] text-center font-mono text-xs font-medium tabular-nums text-[var(--ml-text-primary)]">
              {Math.round(viewport.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoomBy(WORKBENCH_ZOOM_STEP)}
              disabled={viewport.zoom >= WORKBENCH_MAX_ZOOM}
              title="Zoom in"
              aria-label="Zoom in"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="mx-0.5 h-4 w-px bg-[var(--ml-border)]" aria-hidden="true" />
            <button
              type="button"
              onClick={handleFitView}
              disabled={components.length === 0}
              title="Fit components to view"
              aria-label="Fit components to view"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetViewport}
              title="Reset viewport to origin (100%)"
              aria-label="Reset view"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

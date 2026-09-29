import { createSignal, createMemo, createEffect, For, Show, onMount } from 'solid-js';
import { globalState, setGlobalState } from '../store/itemStore';

const CLASS_MAP: Record<string, string> = {
    bow: 'Archer',
    spear: 'Warrior',
    wand: 'Mage',
    dagger: 'Assassin',
    relik: 'Shaman',
};

export default function AbilityTree(props: { classType: string; onHover: (node: any) => void }) {
    const [nodes, setNodes] = createSignal<any[]>([]);
    const [selectedAbilities, setSelectedAbilities] = createSignal<number[]>([]);

    const classNodes = createMemo(() => {
        const atreeData = globalState.atree || {};
        const className = CLASS_MAP[props.classType?.toLowerCase()] || 'Archer';
        const cNodes = atreeData[className];
        if (cNodes && Array.isArray(cNodes)) {
            return cNodes.map((n, i) => ({ ...n, originalIdx: i }));
        }
        return [];
    });

    const archetypes = createMemo(() => {
        const archs = new Set<string>();
        nodes().forEach((n: any) => {
            if (n.archetype) archs.add(n.archetype);
        });
        return Array.from(archs);
    });

    const archetypeCounts = createMemo(() => {
        const counts: Record<string, number> = {};
        selectedAbilities().forEach(idx => {
            const node = nodes()[idx];
            if (node && node.archetype) {
                counts[node.archetype] = (counts[node.archetype] || 0) + 1;
            }
        });
        return counts;
    });

    onMount(() => {
        setNodes(classNodes());
        setSelectedAbilities([...(globalState.activeAtree as number[] || [])]);
    });

    createEffect(() => {
        const currentNodes = classNodes();
        setNodes(currentNodes);
        setSelectedAbilities([...(globalState.activeAtree as number[] || [])]);
    });

    const isReachable = (node: any, nodeIdx: number) => {
        if (selectedAbilities().includes(nodeIdx)) return true;

        if (node.blockers && node.blockers.some((bId: number) => {
            const bIdx = nodes().findIndex(x => x.id === bId);
            return selectedAbilities().includes(bIdx);
        })) return false;

        if (node.dependencies && node.dependencies.length > 0) {
            const hasAllDeps = node.dependencies.every((dId: number) => {
                const dIdx = nodes().findIndex(x => x.id === dId);
                return selectedAbilities().includes(dIdx);
            });
            if (!hasAllDeps) return false;
        }

        if (node.archetype_req) {
            const currentArchPts = archetypeCounts()[node.archetype] || 0;
            if (currentArchPts < node.archetype_req) return false;
        }

        if (!node.parents || node.parents.length === 0) return true;
        
        return node.parents.some((pId: number) => {
            const pIdx = nodes().findIndex(x => x.id === pId);
            return selectedAbilities().includes(pIdx);
        });
    };

    const toggleAbility = (nodeIdx: number) => {
        const node = nodes()[nodeIdx];
        if (!node) return;
        
        if (!isReachable(node, nodeIdx)) return;

        const current = new Set(selectedAbilities());
        
        if (current.has(nodeIdx)) {
            current.delete(nodeIdx);
            let changed = true;
            
            while(changed) {
                changed = false;
                
                const currentArchs: Record<string, number> = {};
                for (const idx of current) {
                    const n = nodes()[idx];
                    if (n && n.archetype) currentArchs[n.archetype] = (currentArchs[n.archetype] || 0) + 1;
                }

                for (const i of Array.from(current)) {
                    const n = nodes()[i];
                    if (!n) continue;
                    
                    const orphanedByParent = n.parents && n.parents.length > 0 && !n.parents.some((pId: number) => {
                        const pIdx = nodes().findIndex((x:any) => x.id === pId);
                        return current.has(pIdx);
                    });
                    
                    const orphanedByDep = n.dependencies && n.dependencies.some((dId: number) => {
                        const dIdx = nodes().findIndex((x:any) => x.id === dId);
                        return !current.has(dIdx);
                    });

                    const myArchContrib = n.archetype ? 1 : 0;
                    const availableArchPoints = (currentArchs[n.archetype] || 0) - myArchContrib;
                    const orphanedByArch = n.archetype_req && availableArchPoints < n.archetype_req;

                    if (orphanedByParent || orphanedByDep || orphanedByArch) {
                        current.delete(i);
                        changed = true;
                    }
                }
            }
        } else {
            current.add(nodeIdx);
        }
        
        const newArr = Array.from(current);
        setSelectedAbilities(newArr);
        setGlobalState('activeAtree', newArr);
    };

    const totalAP = createMemo(() => {
        let total = 0;
        selectedAbilities().forEach(idx => {
            const node = nodes()[idx];
            if (node && node.cost) total += node.cost;
        });
        return total;
    });

    const getNodeBaseColor = (node: any) => {
        const icon = node.display?.icon || '';
        if (icon.includes('archer') || icon.includes('warrior') || icon.includes('mage') || icon.includes('assassin') || icon.includes('shaman')) return '#55ff55'; 
        if (icon === 'node_0') return '#ffffff'; // White
        if (icon === 'node_1') return '#ffff55'; // Yellow
        if (icon === 'node_2') return '#ff55ff'; // Pink
        if (icon === 'node_3') return '#ff5555'; // Red
        if (icon === 'node_4') return '#55ffff'; // Cyan/Blue
        return '#aaaaaa';
    };

    const maxRow = () => Math.max(0, ...nodes().map((n: any) => n.display?.row || 0));
    const maxCol = () => Math.max(0, ...nodes().map((n: any) => n.display?.col || 0));

    // Precise Grid Measurements
    const cellW = 56;
    const cellH = 56;
    const padding = 32;
    
    const svgW = () => (maxCol() + 1) * cellW + (padding * 2);
    const svgH = () => (maxRow() + 1) * cellH + (padding * 2);

    return (
        <div class="relative w-full h-full flex flex-col bg-[#0f1115]">
            <Show when={nodes().length > 0}>
                
                <div class="absolute top-2 left-2 z-20 w-fit pointer-events-none flex flex-col gap-1">
                    <span class="text-[11px] font-bold text-white tracking-wide bg-[#111] px-2 py-1 rounded border border-[#333] shadow-md">
                        Active Abilities: <span class={totalAP() > 50 ? 'text-rose-500' : 'text-[#55ff55]'}>{totalAP()}/50AP</span>
                    </span>
                    <For each={archetypes()}>
                        {(arch) => (
                            <span class="text-[10px] font-bold text-slate-300 tracking-wide bg-[#111]/90 px-2 py-1 rounded border border-[#333] shadow-md">
                                {arch}: <span class="text-white">{archetypeCounts()[arch] || 0}</span>
                            </span>
                        )}
                    </For>
                </div>
                
                {/* SVG CONTAINER - Scales to width perfectly to prevent horizontal scrolling */}
                <div class="flex-1 overflow-y-auto overflow-x-hidden wynn-scrollbar relative" style={{"background-image": "radial-gradient(#222 1px, transparent 1px)", "background-size": "20px 20px", "background-position": "center"}}>
                    <svg viewBox={`0 0 ${svgW()} ${svgH()}`} style={{"max-width": `${svgW()}px`, width: "100%", height: "auto", display: "block", margin: "1rem auto 2.5rem auto"}} class="overflow-visible">
                        
                        {/* CONNECTIONS (Z-INDEX 0) - Orthogonal 90-degree routing */}
                        <For each={nodes()}>{(node: any, nodeIdx) => 
                            <Show when={node.parents && node.parents.length > 0 && node.display}>
                                <For each={node.parents}>{(pId: number) => {
                                    const parentIdx = nodes().findIndex(x => x.id === pId);
                                    const parent = nodes()[parentIdx];
                                    if (!parent || !parent.display) return null;
                                    
                                    const cx1 = parent.display.col * cellW + cellW/2 + padding;
                                    const cy1 = parent.display.row * cellH + cellH/2 + padding;
                                    const cx2 = node.display.col * cellW + cellW/2 + padding;
                                    const cy2 = node.display.row * cellH + cellH/2 + padding;
                                    
                                    const midY = cy1 + (cy2 - cy1) / 2;
                                    
                                    const isConnectionActive = () => selectedAbilities().includes(parentIdx) && selectedAbilities().includes(nodeIdx());
                                    
                                    // V (Vertical to Midpoint), H (Horizontal to Target X), V (Vertical to Target Y)
                                    const pathD = `M ${cx1} ${cy1} V ${midY} H ${cx2} V ${cy2}`;
                                    
                                    return <path 
                                        d={pathD} 
                                        fill="none" 
                                        stroke={isConnectionActive() ? "#55ffff" : "#333"} 
                                        stroke-width={isConnectionActive() ? "3" : "2"} 
                                        stroke-dasharray={isConnectionActive() ? "none" : "6 6"} 
                                        stroke-linejoin="round"
                                        class="transition-colors duration-300"
                                    />;
                                }}</For>
                            </Show>
                        }</For>
                        
                        {/* NODES (Z-INDEX 10) */}
                        <For each={nodes()}>{(node: any, nodeIdx) => {
                            const isSelected = () => selectedAbilities().includes(nodeIdx());
                            const isNodeReachable = () => isReachable(node, nodeIdx());
                            const color = getNodeBaseColor(node);

                            const cx = cellW/2;
                            const cy = cellH/2;
                            const r = 18; // Radius of the diamond
                            const pts = `${cx},${cy-r} ${cx+r},${cy} ${cx},${cy+r} ${cx-r},${cy}`;

                            return (
                                <Show when={node.display}>
                                    <g 
                                        transform={`translate(${node.display.col * cellW + padding}, ${node.display.row * cellH + padding})`}
                                        class={isNodeReachable() ? "cursor-pointer" : "cursor-not-allowed"}
                                        onClick={() => toggleAbility(nodeIdx())}
                                        onMouseEnter={() => {
                                            const deps = node.dependencies?.map((d: number) => nodes().find(n => n.id === d)?.display_name).filter(Boolean) || [];
                                            const blocks = node.blockers?.map((b: number) => nodes().find(n => n.id === b)?.display_name).filter(Boolean) || [];
                                            const currentArchPts = archetypeCounts()[node.archetype] || 0;
                                            props.onHover({ 
                                                ...node, 
                                                depNames: deps, 
                                                blockNames: blocks,
                                                archReq: node.archetype_req || 0,
                                                archName: node.archetype || '',
                                                archReqMet: currentArchPts >= (node.archetype_req || 0)
                                            });
                                        }}
                                    >
                                        <polygon 
                                            points={pts} 
                                            fill={isSelected() ? color : '#181a1b'} 
                                            stroke={isSelected() ? color : (isNodeReachable() ? color : '#333')} 
                                            stroke-width={isSelected() ? "3" : "2"}
                                            class="transition-colors duration-200"
                                        />
                                        
                                        <text 
                                            x={cx} 
                                            y={cy} 
                                            text-anchor="middle" 
                                            dominant-baseline="central"
                                            dy=".1em"
                                            fill={isSelected() ? '#000000' : (isNodeReachable() ? '#ffffff' : '#444444')} 
                                            font-size="10" 
                                            font-family="WynncraftFont, sans-serif"
                                            font-weight="bold"
                                            style={{"pointer-events": "none", "letter-spacing": "0.5px"}}
                                        >
                                            {node.cost || 0}AP
                                        </text>
                                    </g>
                                </Show>
                            );
                        }}</For>
                    </svg>
                </div>

            </Show>
        </div>
    );
}
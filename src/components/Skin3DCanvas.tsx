import { createMemo, createEffect, onMount, onCleanup } from 'solid-js';
import {
	buildSkinBoxes, buildCapeBoxes, buildElytraBoxes, rigAngles,
	type Box3, type ModelId, type SkinPose, type WingPose, type CapePose, type GearView, type V3
} from '../engine/skin3dRig';
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const scratch = document.createElement('canvas');
scratch.width = 64; scratch.height = 64;
const scratchX = scratch.getContext('2d')!;
export interface CamRequest { where: 'front' | 'back' | 'side' | 'top' | 'reset'; n: number }
export default function Skin3DCanvas(props: {
	skin: () => HTMLCanvasElement | null;
	gear?: () => HTMLCanvasElement | null;
	model: () => ModelId;
	showOuter?: () => boolean;
	skinPose?: () => SkinPose;
	gearView?: () => GearView;
	wingPose?: () => WingPose;
	capePose?: () => CapePose;
	ghostBody?: () => boolean;
	bodyAlpha?: () => number;
	spin: () => boolean;
	spinSpeed?: () => number;
	zoom: () => number;
	onZoom?: (z: number) => void;
	lightAngle?: () => number;
	height?: number;
	defaultYaw?: number;
	defaultPitch?: number;
	viewRequest?: () => CamRequest | null;
	highlight?: () => string | null;
	accent?: string;
	onPartClick?: (part: string) => void;
	onResetView?: () => void;
}) {
	let cv: HTMLCanvasElement | undefined;
	const defYaw = () => props.defaultYaw ?? 0.5;
	const defPitch = () => props.defaultPitch ?? 0.12;
	let yaw = defYaw(), pitch = defPitch(), yawT = defYaw(), pitchT = defPitch(), sc = 7.5;
	let drag = false, moved = 0, lx = 0, ly = 0;
	let raf = 0, lastT = 0;
	const boxes = createMemo<Box3[]>(() => {
		const gv = props.gearView?.() || 'none';
		if (gv !== 'none' && props.gear?.()) {
			const out: Box3[] = [];
			if (props.ghostBody?.() !== false) out.push(...buildSkinBoxes(props.model(), false).map(b => ({ ...b, ghost: true })));
			if (gv === 'cape' || gv === 'both') out.push(...buildCapeBoxes(gv === 'both' ? 6 : 0));
			if (gv === 'elytra' || gv === 'both') out.push(...buildElytraBoxes());
			return out;
		}
		return buildSkinBoxes(props.model(), props.showOuter?.() !== false);
	});
	const render = (t: number) => {
		raf = requestAnimationFrame(render);
		const canvas = cv;
		const wrap = canvas?.parentElement;
		if (!canvas || !wrap || !canvas.isConnected) { lastT = t; return; }
		const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
		if (props.spin() && !drag) yawT += (props.spinSpeed?.() ?? 0.55) * dt;
		yaw += (yawT - yaw) * 0.16;
		pitch += (pitchT - pitch) * 0.16;
		sc += (props.zoom() - sc) * 0.2;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const cw = wrap.clientWidth || 300, ch = props.height ?? 380;
		if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
			canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
			canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
		}
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.imageSmoothingEnabled = false;
		const skinCv = props.skin();
		const gearCv = props.gear?.() || null;
		if (!skinCv && !gearCv) return;
		const cx = canvas.width / 2, cy = canvas.height / 2 + 10 * dpr;
		const s = sc * dpr;
		const cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
		const rot = (p: V3): V3 => {
			const [x, y, z] = p;
			const x1 = x * cyaw + z * syaw, z1 = -x * syaw + z * cyaw;
			return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
		};
		const proj = (p: V3) => ({ x: cx + p[0] * s, y: cy - (p[1] - 16) * s, z: p[2] });
		// floor shadow only in skin-only mode
		if ((props.gearView?.() || 'none') === 'none' && skinCv) {
			const feetY = cy + 16 * s + 3 * dpr;
			ctx.save();
			ctx.translate(cx, feetY); ctx.scale(1, 0.28);
			const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 10 * s);
			g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
			ctx.fillStyle = g;
			ctx.beginPath(); ctx.arc(0, 0, 10 * s, 0, Math.PI * 2); ctx.fill();
			ctx.restore();
		}
		const ang = rigAngles(t / 1000, {
			mode: (props.gearView?.() || 'none') !== 'none' && gearCv ? 'gear' : 'skin',
			gearView: props.gearView?.() || 'none',
			skinPose: props.skinPose?.() || 'idle',
			wingPose: props.wingPose?.() || 'stand',
			capePose: props.capePose?.() || 'still'
		});
		const la = (props.lightAngle?.() ?? 35) * Math.PI / 180;
		const Ld: V3 = [Math.sin(la), 0.55, Math.cos(la)];
		const Ll = Math.hypot(Ld[0], Ld[1], Ld[2]); Ld[0] /= Ll; Ld[1] /= Ll; Ld[2] /= Ll;
		interface DF { box: Box3; rect: [number, number, number, number]; pts: { x: number; y: number; z: number }[]; depth: number; shade: number; back: boolean }
		const out: DF[] = [];
		for (const box of boxes()) {
			const src = box.src === 'gear' ? gearCv : skinCv;
			if (!src) continue;
			const a = ang[box.part] || { rx: 0, rz: 0 };
			const dy = a.dy || 0;
			const rotOnly = (v: V3): V3 => {
				let [x, y, z] = v;
				const doZ = () => { if (a.rz) { const c = Math.cos(a.rz), sn = Math.sin(a.rz); const nx = x * c - y * sn, ny = x * sn + y * c; x = nx; y = ny; } };
				const doX = () => { if (a.rx) { const c = Math.cos(a.rx), sn = Math.sin(a.rx); const ny = y * c - z * sn, nz = y * sn + z * c; y = ny; z = nz; } };
				if (box.order === 'xz') { doX(); doZ(); } else { doZ(); doX(); }
				return [x, y, z];
			};
			const limb = (p: V3): V3 => {
				if (!box.pivot || (!a.rx && !a.rz)) return [p[0], p[1] + dy, p[2]];
				const [px, py, pz] = box.pivot;
				const r = rotOnly([p[0] - px, p[1] - py, p[2] - pz]);
				return [r[0] + px, r[1] + py + dy, r[2] + pz];
			};
			for (const f of box.faces) {
				const n = rot(rotOnly(f.normal));
				const back = n[2] <= 0.0001;
				if (back && !box.doubleSided) continue;
				const pts = f.corners.map(c => proj(rot(limb([c[0] + box.pos[0], c[1] + box.pos[1], c[2] + box.pos[2]]))));
				const nx = back ? -n[0] : n[0], ny = back ? -n[1] : n[1], nz = back ? -n[2] : n[2];
				const dot = Math.max(0, nx * Ld[0] + ny * Ld[1] + nz * Ld[2]);
				out.push({ box, rect: f.rect, pts, depth: (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4 - (back ? 0.004 : 0), shade: 0.58 + 0.42 * dot, back });
			}
		}
		out.sort((a, b) => a.depth - b.depth);
		const hl = props.highlight?.() || null;
		const ghostA = clamp((props.bodyAlpha?.() ?? 55) / 100, 0.08, 1);
		for (const f of out) {
			const [u, v, w, h] = f.rect;
			const src = f.box.src === 'gear' ? gearCv! : skinCv!;
			scratchX.setTransform(1, 0, 0, 1, 0, 0);
			scratchX.globalCompositeOperation = 'source-over';
			scratchX.globalAlpha = 1;
			scratchX.clearRect(0, 0, 64, 64);
			scratchX.imageSmoothingEnabled = false;
			scratchX.drawImage(src, u, v, w, h, 0, 0, w, h);
			scratchX.globalCompositeOperation = 'source-atop';
			scratchX.fillStyle = `rgba(4,8,18,${(1 - f.shade) * 0.45})`;
			scratchX.fillRect(0, 0, w, h);
			scratchX.globalCompositeOperation = 'source-over';
			const p0 = f.pts[0], p1 = f.pts[1], p3 = f.pts[3];
			ctx.globalAlpha = f.box.ghost ? ghostA : 1;
			ctx.setTransform((p1.x - p0.x) / w, (p1.y - p0.y) / w, (p3.x - p0.x) / h, (p3.y - p0.y) / h, p0.x, p0.y);
			ctx.drawImage(scratch, 0, 0, w, h, 0, 0, w, h);
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.globalAlpha = 1;
			const isHit = hl && !f.box.ghost && !f.back && (
				hl === f.box.part ||
				(hl === 'elytra' && (f.box.part === 'leftWing' || f.box.part === 'rightWing')) ||
				(hl === 'skin' && f.box.layer === 'base')
			);
			if (isHit) {
				ctx.strokeStyle = props.accent || '#4f46e5';
				ctx.lineWidth = 1.5 * dpr;
				ctx.beginPath();
				ctx.moveTo(f.pts[0].x, f.pts[0].y);
				for (let i = 1; i < 4; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
				ctx.closePath(); ctx.stroke();
				ctx.lineWidth = 1;
			}
		}
		(canvas as any).__faces = out.filter(f => !f.back);
	};
	const hitPart = (cx2: number, cy2: number): string | null => {
		if (!cv) return null;
		const r = cv.getBoundingClientRect();
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const x = (cx2 - r.left) * dpr, y = (cy2 - r.top) * dpr;
		const faces: any[] = (cv as any).__faces || [];
		for (let i = faces.length - 1; i >= 0; i--) {
			const f = faces[i];
			if (f.box.ghost) continue;
			const p = f.pts;
			let inside = false;
			for (let a = 0, b = 3; a < 4; b = a++) {
				if ((p[a].y > y) !== (p[b].y > y) && x < ((p[b].x - p[a].x) * (y - p[a].y)) / (p[b].y - p[a].y) + p[a].x) inside = !inside;
			}
			if (inside) return f.box.part;
		}
		return null;
	};
	const onDown = (e: PointerEvent) => {
		cv?.setPointerCapture(e.pointerId);
		drag = true; moved = 0; lx = e.clientX; ly = e.clientY;
		if (cv) cv.style.cursor = 'grabbing';
	};
	const onMove = (e: PointerEvent) => {
		if (!drag) return;
		const dx = e.clientX - lx, dy = e.clientY - ly;
		moved += Math.abs(dx) + Math.abs(dy);
		lx = e.clientX; ly = e.clientY;
		yawT += dx * 0.011;
		pitchT = clamp(pitchT + dy * 0.011, -1.5, 1.5);
	};
	const onUp = (e: PointerEvent) => {
		try { cv?.releasePointerCapture(e.pointerId); } catch { }
		if (cv) cv.style.cursor = 'grab';
		if (drag && moved < 5 && props.onPartClick) {
			const p = hitPart(e.clientX, e.clientY);
			if (p) props.onPartClick(p);
		}
		drag = false;
	};
	const onWheel = (e: WheelEvent) => {
		e.preventDefault();
		if (props.onZoom) props.onZoom(clamp(props.zoom() * Math.exp(-e.deltaY * 0.0012), 3, 20));
	};
	const onDbl = () => {
		yawT = defYaw(); pitchT = defPitch();
		props.onResetView?.();
	};
	createEffect(() => {
		const req = props.viewRequest?.();
		if (!req) return;
		req.n;
		if (req.where === 'front') { yawT = 0; pitchT = 0.1; }
		else if (req.where === 'back') { yawT = Math.PI; pitchT = 0.1; }
		else if (req.where === 'side') { yawT = Math.PI / 2; pitchT = 0.1; }
		else if (req.where === 'top') { yawT = Math.PI; pitchT = 1.05; }
		else { yawT = defYaw(); pitchT = defPitch(); }
	});
	onMount(() => {
		yaw = yawT = defYaw();
		pitch = pitchT = defPitch();
		sc = props.zoom();
		raf = requestAnimationFrame(render);
		cv?.addEventListener('wheel', onWheel, { passive: false });
		onCleanup(() => {
			cancelAnimationFrame(raf);
			cv?.removeEventListener('wheel', onWheel);
		});
	});
	return (
		<canvas
			ref={cv}
			class="block w-full touch-none outline-none"
			style={{ cursor: 'grab', 'image-rendering': 'pixelated' }}
			onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
			onPointerLeave={onUp} onDblClick={onDbl}
			onContextMenu={e => e.preventDefault()}
		/>
	);
}
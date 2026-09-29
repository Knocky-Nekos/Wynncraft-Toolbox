// src/store/toastStore.ts
import { createSignal } from "solid-js";

export interface Toast {
	id: number;
	message: string;
	type: "success" | "error" | "info";
}

const [toasts, setToasts] = createSignal<Toast[]>([]);
let nextId = 1;

export const useToasts = () => toasts;

export const dismissToast = (id: number) => {
	setToasts((t) => t.filter((x) => x.id !== id));
};

export function showToast(message: string, type: "success" | "error" | "info" = "info") {
	const id = nextId++;
	setToasts((t) => [...t.slice(-4), { id, message, type }]); // max 5 toasts
	setTimeout(() => dismissToast(id), 3000); // auto-remove after 3 seconds
}

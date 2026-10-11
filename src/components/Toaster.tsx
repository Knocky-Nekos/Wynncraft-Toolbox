// src/components/Toaster.tsx
import { For, Show } from "solid-js";
import { CheckCircle, AlertTriangle, Info, X } from "lucide-solid";
import { useToasts, dismissToast } from "../store/toastStore";

export default function Toaster() {
	return (
		<>
			<style>
				{`
        @keyframes toast-slide-in {
          from { transform: translateX(120%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .toast-item { animation: toast-slide-in 0.25s ease-out; }
        `}
			</style>
			<div class="fixed bottom-4 right-4 z-[999] flex flex-col gap-2 pointer-events-none max-w-sm">
				<For each={useToasts()()}>
					{(t) => (
						<div
							class={`toast-item pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-lg border shadow-2xl backdrop-blur-md text-xs font-bold font-sans ${
								t.type === "success"
									? "bg-emerald-950/90 border-emerald-500/50 text-emerald-300"
									: t.type === "error"
										? "bg-rose-950/90 border-rose-500/50 text-rose-300"
										: "bg-sky-950/90 border-sky-500/50 text-sky-300"
							}`}
						>
							<span class="shrink-0 mt-0.5">
								<Show when={t.type === "success"}>
									<CheckCircle size={15} />
								</Show>
								<Show when={t.type === "error"}>
									<AlertTriangle size={15} />
								</Show>
								<Show when={t.type === "info"}>
									<Info size={15} />
								</Show>
							</span>
							<span class="flex-1 leading-relaxed break-words">{t.message}</span>
							<button onClick={() => dismissToast(t.id)} class="shrink-0 opacity-60 hover:opacity-100 transition-opacity">
								<X size={13} />
							</button>
						</div>
					)}
				</For>
			</div>
		</>
	);
}

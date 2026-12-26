// Estilos compartidos del salón del mesero (F5.3–F5.5).
/** Columna del mesero: máximo 720 px en ventanas anchas (guía de diseño). */
export const COLUMN = "mx-auto w-full max-w-[720px] px-4";
/** Deja libre la barra inferior fija de 64 px. */
export const CONTENT = `${COLUMN} flex flex-col gap-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))]`;
export const HEADER = "sticky top-0 z-10 border-b border-border bg-surface pt-[env(safe-area-inset-top)] shadow-[0_2px_6px_rgba(43,43,43,0.05)]";
export const BTN = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold disabled:opacity-60";
export const PRIMARY = `${BTN} bg-brand-strong text-white`;
// Entregas y llamados atendidos: verde de confirmación de la guía (Stitch los pinta así).
export const SUCCESS = `${BTN} bg-success text-white`;
export const SECONDARY = `${BTN} border border-border bg-surface text-ink`;
export const DIALOG = "max-w-md gap-4 rounded-card border border-border bg-surface p-6 text-ink ring-0 sm:max-w-md";
export const REASON = "w-full resize-none rounded-card border border-border bg-bg p-3 text-base font-normal text-ink";
export const CANCEL = "min-h-12 rounded-lg border border-border bg-surface text-base font-bold text-ink disabled:opacity-60";
export const DANGER = "min-h-12 rounded-lg bg-brand-strong text-base font-bold text-white disabled:opacity-60";

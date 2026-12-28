'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-obsidian px-5 text-center">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-hairline bg-surface p-6">
        <h1 className="text-base font-bold text-ink">Algo deu errado nesta tela</h1>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Seus dados continuam salvos. Tente abrir de novo.
        </p>
        <button
          type="button"
          onClick={reset}
          className="h-12 w-full rounded-full bg-mint text-sm font-bold text-obsidian"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}

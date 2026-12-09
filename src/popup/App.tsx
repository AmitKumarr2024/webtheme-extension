const modes = ["Dark", "Light", "Auto"] as const;

export default function App() {
  return (
    <main className="w-72 space-y-4 p-4 text-slate-900">
      <header>
        <h1 className="text-lg font-semibold">Hello</h1>
        <p className="text-sm text-slate-600">Appearance</p>
      </header>
      <div aria-label="Appearance mode" className="flex gap-2">
        {modes.map((mode) => (
          <button
            className="rounded border border-slate-300 px-3 py-1.5 text-sm"
            key={mode}
            type="button"
          >
            {mode}
          </button>
        ))}
      </div>
    </main>
  );
}

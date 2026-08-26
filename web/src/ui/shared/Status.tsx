interface ErrorPanelProps {
  message: string;
  onRetry: () => void;
}

export function ErrorPanel({ message, onRetry }: ErrorPanelProps) {
  return (
    <section role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
      <h2 className="font-semibold text-red-950">The catalog could not be loaded</h2>
      <p className="mt-2 text-sm text-red-800">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-md bg-red-900 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
      >
        Try again
      </button>
    </section>
  );
}

export function LoadingPanel() {
  return (
    <div className="flex min-h-64 items-center justify-center">
      <span
        className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-gray-300 border-r-gray-800 motion-reduce:animate-none"
        role="status"
        aria-label="Loading"
      />
    </div>
  );
}

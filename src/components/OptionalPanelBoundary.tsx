import { Component, Suspense, type ReactNode } from "react";

interface OptionalPanelBoundaryProps {
  name: string;
  children: ReactNode;
  fallback?: ReactNode;
}

interface OptionalPanelBoundaryState {
  error: Error | null;
}

/**
 * Fault-isolation boundary for optional heavy Studio modules (PDF.js, Harper WASM,
 * Citations, Collaboration/Yjs, KaTeX, OnlyOffice, Export).
 * Ensures an optional module or browser API limitation can NEVER crash or block the Core Editor.
 */
export class OptionalPanelBoundary extends Component<
  OptionalPanelBoundaryProps,
  OptionalPanelBoundaryState
> {
  state: OptionalPanelBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): OptionalPanelBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.warn(`[NekoFolio OptionalModule:${this.props.name}] isolated error:`, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            padding: 16,
            margin: 12,
            borderRadius: 12,
            border: "1px solid rgba(239, 68, 68, 0.28)",
            background: "rgba(254, 242, 242, 0.9)",
            color: "#7f1d1d",
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          <strong style={{ display: "block", marginBottom: 4 }}>
            {this.props.name} could not load on this browser
          </strong>
          <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 10 }}>
            {this.state.error.message || "Optional module unavailable — Core Editor remains unaffected."}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            style={{
              border: "1px solid rgba(127, 29, 29, 0.3)",
              background: "#ffffff",
              color: "#7f1d1d",
              borderRadius: 8,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            🔄 Retry {this.props.name}
          </button>
        </div>
      );
    }

    return (
      <Suspense
        fallback={
          this.props.fallback ?? (
            <div style={{ padding: 20, fontSize: 13, opacity: 0.72, textAlign: "center" }}>
              Loading {this.props.name}…
            </div>
          )
        }
      >
        {this.props.children}
      </Suspense>
    );
  }
}

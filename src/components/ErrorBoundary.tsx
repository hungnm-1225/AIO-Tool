import React from "react";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  lang?: "vi" | "en";
  onResetStorage?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends React.Component {
  declare props: ErrorBoundaryProps;
  state: ErrorBoundaryState;
  declare setState: (
    state: Partial<ErrorBoundaryState> | ((prev: ErrorBoundaryState) => Partial<ErrorBoundaryState>)
  ) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unknown runtime error",
    };
  }

  componentDidCatch(error: Error, info: { componentStack?: string }) {
    console.error("[ErrorBoundary] Module crashed:", error, info?.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isVi = this.props.lang !== "en";

    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0B0F1A]">
        <div className="max-w-lg w-full rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-[#111827] p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isVi
                  ? "Chức năng gặp sự cố bất ngờ"
                  : "This module encountered an unexpected error"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isVi
                  ? "Các công cụ khác trên thanh bên vẫn hoạt động bình thường."
                  : "Other tools in the sidebar remain unaffected."}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-100 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 p-3 text-xs font-mono text-rose-600 dark:text-rose-400 break-words max-h-32 overflow-auto">
            {this.state.errorMessage}
          </div>

          <div className="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? "Thử tải lại công cụ" : "Retry Module"}
            </button>
            {this.props.onResetStorage && (
              <button
                type="button"
                onClick={() => {
                  this.props.onResetStorage?.();
                  this.handleRetry();
                }}
                className="px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isVi ? "Khôi phục trạng thái mặc định" : "Reset Saved State"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}

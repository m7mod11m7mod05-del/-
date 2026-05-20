import { Component, ErrorInfo, ReactNode } from "react";

type Props = { children: ReactNode; resetKey?: string };
type State = { hasError: boolean; prevResetKey?: string };

class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, prevResetKey: undefined };

  static getDerivedStateFromError(_error: Error): Partial<State> {
    return { hasError: true };
  }

  // Reset the boundary automatically when the route (resetKey) changes
  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (state.hasError && props.resetKey !== state.prevResetKey) {
      return { hasError: false, prevResetKey: props.resetKey };
    }
    if (props.resetKey !== state.prevResetKey) {
      return { prevResetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log errors only in development to avoid leaking stack traces in production
    if (import.meta.env.DEV) {
      console.error("Route error boundary:", error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container mx-auto px-4 py-16 text-center">
          <h2 className="text-2xl font-bold text-foreground mb-3">حدث خطأ غير متوقع</h2>
          <p className="text-muted-foreground mb-6">يمكنك تحديث الصفحة أو العودة للرئيسية.</p>
          <a href="/" className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-primary-foreground">
            العودة للرئيسية
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;

import { Component } from "react";
import Card from "./Card";
import Button from "./Button";

/**
 * App-level error boundary.
 * Prevents a single failing screen from blanking the whole CRM: renders a
 * consistent, recoverable error card instead of an empty page.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Surface the real cause in the console for debugging.
    console.error("[CRM] Render error:", error, info);
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  handleHome = () => {
    this.setState({ error: null });
    if (typeof window !== "undefined") window.location.assign("/dashboard");
  };

  render() {
    const { error } = this.state;
    if (error) {
      return (
        <Card className="p-8 text-center">
          <h2 className="text-sm font-semibold text-rose-600">This view couldn’t be displayed</h2>
          <p className="mt-1 text-xs text-slate-500">
            {error.message ?? "An unexpected error occurred."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={this.handleReset}>
              Try again
            </Button>
            <Button type="button" variant="secondary" onClick={this.handleHome}>
              Go to Dashboard
            </Button>
          </div>
        </Card>
      );
    }
    return this.props.children;
  }
}
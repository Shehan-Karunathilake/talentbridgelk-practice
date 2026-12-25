import { Component } from "react";
import Button from "./ui/Button";
import Card from "./ui/Card";

export default class RouteErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Card className="space-y-3">
          <p role="alert" className="text-danger">Could not display this page. Reload and try again.</p>
          <Button type="button" onClick={() => window.location.reload()}>Reload page</Button>
          <Button to="/" variant="secondary">Back to home</Button>
        </Card>
      </div>
    );
  }
}

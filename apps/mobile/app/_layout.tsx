import { withErrorReporting } from "../src/lib/sentry";
import { Root } from "../src/navigation/layout";

export { ErrorBoundary } from "../src/navigation/error-boundary";
export default withErrorReporting(Root);

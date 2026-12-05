import { withErrorReporting } from "../src/lib/sentry";
import { Root } from "../src/navigation/layout";

export default withErrorReporting(Root);

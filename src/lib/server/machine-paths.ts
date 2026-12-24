/**
 * Endpoints for agents: they read an API token, and answer 401 rather than
 * redirecting to a sign-in page. A new endpoint has to be added here.
 */
export const MACHINE =
	/^\/(mcp$|api\/|llms(-full)?\.txt$|standards\.md$|context\.md$|map\.md$|todo\.md$|skills\.zip$|okf\.zip$|connect\/SKILL\.md$|connect\/memoria-sync\.sh$)|^\/e\/[^/]+(\.md$|\/SKILL\.md$|\/source\.md$|\/skill\.zip$|\/files\/)/;

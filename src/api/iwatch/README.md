# Apple Watch CMS client

Independent service configuration: `VITE_WRISTO_IWATCH_API_BASE_URL` (optional override). Development defaults to `http://localhost:8092`; production builds default to `https://iwatch-api.wristo.io`. Admin requests read the current bearer token from the Dashboard user store on each request. The service must verify administrator permission via its trusted admin probe; local test token mode is explicitly enabled only in the service local profile.

Route: `/iwatch/content`. API contract: `../../../../wristo-iwatch-api/docs/iwatch-content.md` (workspace sibling).

Do not reuse the Garmin request wrapper: catalog and Apple public APIs have a different authentication and response contract. Admin APIs continue to use `{code,msg,data}`. No content is published by merely saving the draft.

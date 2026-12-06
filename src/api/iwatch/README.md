# Apple Watch CMS client

Independent service configuration: `VITE_WRISTO_IWATCH_API_BASE_URL` (default `http://localhost:8092`). Admin requests carry the existing Dashboard bearer token. The service must verify administrator permission via its trusted admin probe; local test token mode is explicitly enabled only in the service local profile.

Route: `/iwatch/content`. API contract: `../../../../wristo-iwatch-api/docs/iwatch-content.md` (workspace sibling).

Do not reuse the Garmin request wrapper: catalog and Apple public APIs have a different authentication and response contract. Admin APIs continue to use `{code,msg,data}`. No content is published by merely saving the draft.

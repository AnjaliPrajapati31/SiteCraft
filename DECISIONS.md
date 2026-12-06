# Engineering decisions

## Key choices

| Decision | Why |
| --- | --- |
| Confirm the business identity and extracted facts before generation | Two nearby businesses can share a name. Search results remain candidates until the owner selects them. A conflicting phone number requires an explicit choice. |
| Let AI arrange confirmed content within five templates | Source IDs and validated sections keep product names, prices and contact details traceable. The owner can regenerate one section or edit its wording. |
| Publish a versioned snapshot in MySQL | The public link serves the last approved version. Revision checks protect newer edits from stale saves and slow jobs. |
| Keep PDFs and images in private storage | MySQL tracks ownership, provenance and media references. Only images included in the active publication are available to public visitors. Generated illustrations carry a visible label. |
| Use one renderer for the editor, preview and public page | A section owns its background and default text colour. Individual components can override the text colour. Draft styling is saved with the published content. |
| Generate a category-based vector logo | The same business gets a consistent mark in the editor, published header and browser tab. Bakery, restaurant, clinic and salon marks are built in. Other businesses receive initials when the name and supplied evidence do not identify a supported category. The logo works offline. |
| Run one Docker image as a web service and a separate queue worker | Upload processing and provider calls can outlast a browser request. The same image gives both processes the same PHP extensions and document tools. MySQL credentials stay in the deployment environment. |

## What I cut

- **Independent deployments and custom domains per business.** A shared application serves each publication at its own public path. This fits an interview demo on one host.
- **Unrestricted AI-generated HTML and arbitrary page layouts.** Fixed section types, structured responses and five distinct templates make validation and section regeneration predictable.
- **Scraping around social platform restrictions.** When a source is inaccessible, the owner can supply notes, a document or another link. Unverified details stay out of the generated copy.
- **Full logo design tooling and collaborative editing.** Category marks and initials cover the demo. Each workspace has one owner, with revision checks for edits from multiple tabs.

## What's next

1. Add a source-review screen that displays the original PDF page beside the extracted fact or crop, so owners can correct transcription and image bounds directly.
2. Add owner-uploaded brand marks and a logo selector for businesses with multiple specialties.
3. Add provider usage limits, per-job timing and clearer retry diagnostics before opening a shared hosted demo to more users.
4. Support durable object storage and a custom-domain publishing flow for production tenants.

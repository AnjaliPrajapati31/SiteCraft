# Interview walkthrough

## Start with a new owner

Select a template and upload a menu or price list plus a storefront photo in the same form.
Add a social profile or Google listing. Open Business matches to select the correct business,
and confirm any extracted facts. Preview the generated draft before opening the editor.
For blocked pages or unreadable content, demonstrate adding the missing detail as a note.

## Five-minute demonstration

1. **Explain the problem:** “Small businesses have incomplete and conflicting information. This app turns their evidence into a website while keeping the owner in control of what is considered true.”
2. **Open the dashboard:** use `demo@sitecraft.test` / `DemoPassword!2026`. State that all seed businesses are fictional fixtures. Show the five template designs and the counts calculated from MySQL.
3. **Show the distinguishing feature:** open Lumière Studio → Sources & facts. Filter pending facts. Compare the two phone-number sources and their evidence. Confirm one value; the other becomes rejected. Explain that the AI never chose a business or contact value silently.
4. **Show a real editor:** open Sweet Crumbs. Change the hero heading; watch the preview update. Switch to mobile preview, change the design or accent, and save. Open the current public website separately to demonstrate that the live snapshot has not changed.
5. **Publish deliberately:** click Publish, review the facts, check the owner-confirmation box and publish. Show the new immutable version in Publishing history and the updated public URL.
6. **Discuss verification:** show `tests/Feature/SitecraftTest.php` and the successful test result. Highlight cross-owner access denial, stale edits, PDF extraction, invented AI facts, and snapshot isolation.

## Extended demo with your API keys

Before the interview, configure both providers, verify quota/model access, start the queue worker and test a small request. Do not first discover key/quota problems during the interview.

- Create a new fictional bakery with a name and a custom business category.
- Upload a text-based menu PDF. Show the saved extracted text, then confirm its products and prices.
- Add a real public source that you have permission to process. Research results require explicit selection. Do not claim seeded examples were researched.
- Generate the site. Inspect the fact references and explain the constrained content schema.
- Regenerate only About. Show that other sections remain unchanged.
- Add an image, select it in Hero/Gallery, save and publish.

## Architecture explanation

```text
React + TypeScript + Inertia
        |
Laravel session authentication + CSRF + ownership checks
        |
Business onboarding -> Laravel Storage + sources
        |
Database queue jobs
  | PDF parser        | Tavily search/extract
  +-------------------+
        |
Stored extracted text -> Gemini fact extraction
        |
Exact-quote validation -> pending business facts
        |
Owner resolves matches and conflicting values
        |
Confirmed facts -> Gemini JSON -> server content validation
        |
Draft sections <-> live React editor
        |
Owner review + transaction + revision check
        |
Immutable MySQL version -> /sites/{slug}
```

## Questions to be ready for

**Why not generate HTML?** A typed schema and fixed renderer keep editing predictable and prevent model-generated scripts. React escapes text. Styling is controlled through a theme enum and a validated hex colour.

**Can you prove the AI never invents a phone number?** Model output cannot provide arbitrary contact strings. It selects confirmed fact IDs; Laravel renders stored values. Extraction independently checks that quoted values exist in the source. Owner confirmation is still needed because a source itself may be wrong.

**How do you handle duplicate businesses?** Tavily results stay untrusted candidates. The owner compares titles, URLs, snippets and location details, then selects relevant sources. We do not automatically merge similarly named businesses.

**What happens when Instagram blocks access?** The user gets a manual-upload/input fallback. The application does not bypass restrictions.

**What happens during concurrent editing?** Each mutation changes a revision. Editor saves and publication require the expected revision. Generation checks its starting revision before writing, preserving newer human edits.

**Why store snapshots?** Public requests read the immutable published version, while edits affect separate draft sections. Publishing atomically creates and selects a new version.

**What are the limits?** AI copy is intentionally constrained; scanned PDFs need manual entry; platform listings may be inaccessible; provider credentials/quotas are external dependencies. There is no custom-domain provisioning or production deployment in the supplied local setup.

**What would you improve next?** Richer approved copy options, claim-level verification, OCR, source freshness reminders, richer accessibility audits, finer-grained controller/request classes, and publication rollback as an explicit product action.

## Present it honestly

Understand every part you demonstrate. Describe the design choices and tests in your own words. If asked how AI helped build the project, explain that assistance accurately and demonstrate your understanding through a small live change or a failing-then-passing test.

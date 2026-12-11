# Conversation History & AI Prompt Transparency

This directory stores prompt transparency records for the **Eventify** assessment.

## Why No Synthetic Chat Export Is Committed Here

Because this session is still active while files inside the repository are written and committed, an automatic mid-session copy would omit the final verification summary and closing messages. In accordance with Incubyte's AI transparency guidelines, no summarized or fabricated chat transcript is committed as a complete export.

## How to Save the Complete Unedited Conversation History

Once the session finishes, export the complete unedited conversation using one of the following methods:

### Option 1: Copy the Complete Antigravity Transcript Log (Windows PowerShell)

Antigravity automatically records the full unedited session transcript locally in JSONL format. After the final agent response completes, copy it into this `prompts/` folder:

```powershell
Copy-Item `
  "C:\Users\CHARAN\.gemini\antigravity\brain\58995429-5f24-43ea-8e14-a747123f6888\.system_generated\logs\transcript_full.jsonl" `
  "C:\Users\CHARAN\.gemini\antigravity\scratch\eventify\prompts\conversation-transcript.jsonl"
```

*(Optionally also copy the compact version `transcript.jsonl` if desired.)*

### Option 2: Export via Antigravity IDE UI

1. Open the conversation panel in **Antigravity IDE**.
2. Use the conversation menu (**Export / Copy Transcript**) after the final response arrives.
3. Save the unedited file inside `prompts/` (e.g., `prompts/conversation-history.md`).

## Redaction Checklist Before Pushing to GitHub

Before committing the exported transcript to a public GitHub repository:

1. Review the file for any personal local paths, email addresses, or development secrets you prefer not to publish.
2. Redact only sensitive credentials or personal identifiers (e.g., replace with `[REDACTED]`), while keeping all prompts, tool interactions, test outputs, and responses unedited.

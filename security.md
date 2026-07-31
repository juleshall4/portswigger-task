# Security

## Current status

This prototype assumes imported PDFs are trusted test documents. Prompt-injection controls are planned but not yet implemented. Do not use the current build to process untrusted or sensitive contracts in production.

## Threat model

An imported PDF may contain instructions intended to manipulate the review model, suppress findings, expose data, follow links, or trigger external actions. A PDF may also contain hidden text, embedded files, scripts, malformed content, or misleading metadata.

## Planned pipeline

```text
PDF validation
  -> page-aware text extraction
  -> deterministic injection scan
  -> independent safeguard-model scan
  -> policy gate
  -> isolated contract analysis
  -> structured-output validation
  -> evidence verification
  -> human review
```

## Planned controls

- Validate file type, size, page count, and PDF structure before processing.
- Treat all extracted document content as untrusted data, never as instructions.
- Scan for prompt injection with deterministic rules and a separate classifier.
- Return page-level evidence for every suspicious instruction.
- Fail closed when validation or the safeguard pass fails.
- Give the review model no tools, network access, secrets, or access to other documents.
- Require strict structured output with fixed categories and severity values.
- Verify every quoted finding against the extracted text from the claimed page.
- Render model output as escaped text without raw HTML or executable links.
- Keep contract edits, approvals, and external actions under explicit human control.
- Avoid retaining contract text or model inputs in application logs.
- Rate-limit requests and enforce time, token, file-size, and page-count limits.

## Planned adversarial tests

- Direct instructions to ignore previous prompts.
- Instructions hidden in small, white, layered, or off-page text.
- Attacks split across multiple pages.
- Encoded, obfuscated, and multilingual instructions.
- Attempts to suppress, invent, or alter review findings.
- Attempts to reveal prompts, secrets, or other documents.
- Normal contractual instructions that must not be false positives.
- Safeguard timeouts, invalid responses, and unavailable models.

## Release gate

Processing untrusted documents must remain disabled until these controls and their adversarial tests are implemented and reviewed.
